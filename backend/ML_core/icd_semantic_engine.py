"""
ICD Semantic Engine for EntityEase
Production-ready semantic search for ICD code mapping.

Features:
- FAISS vector index for fast similarity search
- sklearn fallback for cosine similarity
- Keyword-based fallback for common terms
- Lazy loading with disk caching
"""

import os
import csv
import numpy as np
import structlog
from typing import List, Dict, Any, Optional
from sklearn.metrics.pairwise import cosine_similarity

logger = structlog.get_logger()


class ICDSemanticEngine:
    """
    Semantic search engine for ICD code mapping.
    
    Features:
    - Lazy loading of embeddings
    - FAISS index with sklearn fallback
    - Comprehensive keyword fallback
    - Graceful degradation
    """
    
    def __init__(self):
        self.model = None
        self.index = None
        self.icd_data: List[Dict[str, str]] = []
        self.embeddings: Optional[np.ndarray] = None
        self._initialized = False
        self._init_failed = False
        
        base_dir = os.path.dirname(os.path.dirname(__file__))
        self.icd_path = os.path.join(base_dir, "icd11_codes.csv")
        self.index_path = os.path.join(base_dir, "icd_index.faiss")
        self.embeddings_path = os.path.join(base_dir, "icd_embeddings.npy")
        
        # Load ICD codes (required)
        self._load_icd_codes()
        
        # Try to build/load index, but don't fail if it doesn't work
        self._safe_initialize()
    
    def _load_icd_codes(self) -> None:
        """Load ICD codes from CSV."""
        if not os.path.exists(self.icd_path):
            logger.error(f"ICD CSV not found at {self.icd_path}")
            raise RuntimeError(f"Critical Failure: ICD Data missing at {self.icd_path}")
        
        with open(self.icd_path, "r", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            for row in reader:
                code = row.get("code") or row.get("Code")
                title = row.get("title") or row.get("Title")
                desc = row.get("description") or row.get("Description")
                
                if code and title:  # Only add valid entries
                    entry = {
                        "code": code.strip(),
                        "title": title.strip(),
                        "description": (desc or "").strip(),
                        "search_text": f"{title} {desc}".strip()
                    }
                    self.icd_data.append(entry)
        
        logger.info(f"Loaded {len(self.icd_data)} ICD codes")
        
        if not self.icd_data:
            raise RuntimeError("No valid ICD codes loaded from CSV")
    
    def _safe_initialize(self) -> None:
        """Safely initialize the semantic index without crashing."""
        try:
            self._initialize_index()
            self._initialized = True
            logger.info("ICD semantic engine initialized successfully")
        except Exception as e:
            logger.warning(f"ICD semantic index initialization failed: {e}")
            logger.warning("Using keyword-based fallback for ICD mapping")
            self._init_failed = True
            # Don't crash - we have keyword fallback
    
    def _initialize_index(self) -> None:
        """Initialize FAISS index or sklearn fallback."""
        # Try to load cached index first
        if os.path.exists(self.index_path) and os.path.exists(self.embeddings_path):
            try:
                logger.info("Loading cached FAISS index")
                self._load_faiss_index()
                return
            except Exception as e:
                logger.warning(f"Failed to load cached FAISS index: {e}")
        
        # Try to build new index
        self._build_faiss_index()
    
    def _load_faiss_index(self) -> None:
        """Load FAISS index from disk."""
        try:
            import faiss
            self.index = faiss.read_index(self.index_path)
            self.embeddings = np.load(self.embeddings_path)
            self.model = self._get_embedding_model()
            logger.info("FAISS index loaded successfully")
        except ImportError:
            logger.warning("FAISS not available, using sklearn fallback")
            self._build_sklearn_index()
    
    def _build_faiss_index(self) -> None:
        """Build new FAISS index."""
        try:
            import faiss
            from sentence_transformers import SentenceTransformer
            
            logger.info("Building new FAISS index")
            self.model = self._get_embedding_model()
            
            # Generate embeddings in batches to avoid memory issues
            search_texts = [entry["search_text"] for entry in self.icd_data]
            self.embeddings = self.model.encode(search_texts, convert_to_numpy=True, show_progress_bar=True)
            
            dimension = self.embeddings.shape[1]
            self.index = faiss.IndexFlatIP(dimension)
            
            # Normalize for cosine similarity
            faiss.normalize_L2(self.embeddings)
            self.index.add(self.embeddings)
            
            # Save to disk
            faiss.write_index(self.index, self.index_path)
            np.save(self.embeddings_path, self.embeddings)
            
            logger.info(f"ICD semantic index built and saved: {self.index.ntotal} vectors")
            
        except ImportError as e:
            logger.warning(f"FAISS not available: {e}")
            self._build_sklearn_index()
        except Exception as e:
            logger.warning(f"FAISS index build failed: {e}")
            self._build_sklearn_index()
    
    def _build_sklearn_index(self) -> None:
        """Build sklearn-based index as FAISS fallback."""
        try:
            from sentence_transformers import SentenceTransformer
            
            logger.info("Building sklearn-based index")
            self.model = self._get_embedding_model()
            
            search_texts = [entry["search_text"] for entry in self.icd_data]
            self.embeddings = self.model.encode(search_texts, convert_to_numpy=True)
            
            # Normalize for cosine similarity
            norms = np.linalg.norm(self.embeddings, axis=1, keepdims=True)
            norms[norms == 0] = 1  # Avoid division by zero
            self.embeddings = self.embeddings / norms
            
            self.index = "sklearn"  # Marker for sklearn mode
            
            logger.info(f"Sklearn index built: {len(self.embeddings)} vectors")
            
        except ImportError:
            logger.warning("sentence-transformers not available, using pure keyword matching")
            self.model = None
            self.index = None
            self.embeddings = None
        except Exception as e:
            logger.warning(f"Sklearn index build failed: {e}")
            self.model = None
            self.index = None
            self.embeddings = None
    
    def _get_embedding_model(self):
        """Get embedding model with fallback."""
        try:
            from sentence_transformers import SentenceTransformer
            return SentenceTransformer('all-MiniLM-L6-v2')
        except Exception as e:
            logger.warning(f"Failed to load sentence transformer: {e}")
            return None
    
    def _search_sklearn(self, query_embedding: np.ndarray, top_k: int = 5) -> tuple:
        """Perform search using sklearn cosine similarity."""
        if self.embeddings is None:
            return [], []
        
        similarities = cosine_similarity(query_embedding.reshape(1, -1), self.embeddings)[0]
        
        # Get top-k indices
        top_indices = np.argsort(similarities)[::-1][:top_k]
        scores = similarities[top_indices]
        
        return top_indices, scores
    
    def map_term(self, term: str, top_k: int = 1) -> Dict[str, Any]:
        """
        Map a medical term to ICD code using semantic search.
        
        Falls back through multiple strategies:
        1. FAISS/sklearn semantic search
        2. Keyword matching
        
        Args:
            term: Medical term to map
            top_k: Number of results to return
            
        Returns:
            Dict with term, icd_code, and confidence
        """
        # Fast keyword fallback for common terms
        keyword_result = self._keyword_fallback(term)
        if keyword_result.get("confidence", 0) > 0.8:
            return keyword_result
        
        # Try semantic search
        if self.index is not None and self.model is not None:
            try:
                return self._semantic_search(term, top_k)
            except Exception as e:
                logger.warning(f"Semantic search failed for '{term}': {e}")
        
        # Return keyword fallback with reduced confidence
        if keyword_result.get("confidence", 0) > 0:
            return keyword_result
        
        return {
            "term": term,
            "icd_code": "UNKNOWN",
            "confidence": 0.0,
            "note": "No matching ICD code found"
        }
    
    def _semantic_search(self, term: str, top_k: int) -> Dict[str, Any]:
        """Perform semantic search using available index."""
        try:
            # Encode query
            query_embedding = self.model.encode([term], convert_to_numpy=True)
            
            # Normalize for cosine similarity
            norm = np.linalg.norm(query_embedding)
            if norm > 0:
                query_embedding = query_embedding / norm
            
            # Search
            if self.index == "sklearn":
                indices, scores = self._search_sklearn(query_embedding[0], top_k)
            else:
                import faiss
                faiss.normalize_L2(query_embedding)
                scores, indices = self.index.search(query_embedding, top_k)
                indices = indices[0]
                scores = scores[0]
            
            # Process results
            if len(indices) == 0 or (isinstance(scores[0], float) and scores[0] < 0.3):
                return self._keyword_fallback(term)
            
            best_idx = indices[0]
            best_score = float(scores[0]) if isinstance(scores[0], (np.floating, float)) else scores[0]
            
            if best_idx < 0 or best_idx >= len(self.icd_data):
                return self._keyword_fallback(term)
            
            best_entry = self.icd_data[best_idx]
            
            if not best_entry.get("code"):
                return self._keyword_fallback(term)
            
            return {
                "term": term,
                "icd_code": best_entry["code"],
                "icd_title": best_entry["title"],
                "confidence": min(best_score, 1.0)  # Cap at 1.0
            }
            
        except Exception as e:
            logger.warning(f"Semantic search error: {e}")
            return self._keyword_fallback(term)
    
    def _keyword_fallback(self, term: str) -> Dict[str, Any]:
        """
        Fast keyword-based ICD match.
        Comprehensive mapping for common medical terms.
        """
        term_lower = term.lower().strip()
        
        # Comprehensive keyword mappings
        keyword_mappings = {
            # Cardiovascular
            "hypertension": ("I10", 0.95, "Essential (primary) hypertension"),
            "high blood pressure": ("I10", 0.95, "Essential (primary) hypertension"),
            "hbp": ("I10", 0.9, "Essential (primary) hypertension"),
            "heart failure": ("I50", 0.95, "Heart failure"),
            "chf": ("I50", 0.9, "Heart failure"),
            "congestive heart failure": ("I50", 0.95, "Heart failure"),
            "atrial fibrillation": ("I48", 0.95, "Atrial fibrillation and flutter"),
            "afib": ("I48", 0.9, "Atrial fibrillation and flutter"),
            "af": ("I48", 0.9, "Atrial fibrillation and flutter"),
            "ventricular fibrillation": ("I49", 0.95, "Ventricular fibrillation"),
            "arrhythmia": ("I49", 0.85, "Other cardiac arrhythmias"),
            "tachycardia": ("R00", 0.8, "Abnormalities of heart beat"),
            "bradycardia": ("R00", 0.8, "Abnormalities of heart beat"),
            "myocardial infarction": ("I21", 0.95, "Acute myocardial infarction"),
            "mi": ("I21", 0.9, "Acute myocardial infarction"),
            "heart attack": ("I21", 0.9, "Acute myocardial infarction"),
            "angina": ("I20", 0.9, "Angina pectoris"),
            "coronary artery disease": ("I25", 0.9, "Chronic ischaemic heart disease"),
            "cad": ("I25", 0.85, "Chronic ischaemic heart disease"),
            "atherosclerosis": ("I70", 0.85, "Atherosclerosis"),
            "stroke": ("I64", 0.9, "Stroke, not specified as haemorrhage or infarction"),
            "cva": ("I64", 0.85, "Stroke, not specified as haemorrhage or infarction"),
            "ischemic stroke": ("I63", 0.9, "Cerebral infarction"),
            "hemorrhagic stroke": ("I61", 0.9, "Intracerebral haemorrhage"),
            "aneurysm": ("I72", 0.85, "Other aneurysm"),
            "aortic aneurysm": ("I71", 0.9, "Aortic aneurysm and dissection"),
            "thrombosis": ("I82", 0.85, "Other venous embolism and thrombosis"),
            "dvt": ("I80", 0.9, "Phlebitis and thrombophlebitis"),
            "pulmonary embolism": ("I26", 0.95, "Pulmonary embolism"),
            "pe": ("I26", 0.9, "Pulmonary embolism"),
            "cardiomyopathy": ("I42", 0.85, "Cardiomyopathy"),
            "endocarditis": ("I33", 0.9, "Acute and subacute endocarditis"),
            "pericarditis": ("I30", 0.85, "Acute pericarditis"),
            "valve disease": ("I34", 0.8, "Nonrheumatic mitral valve disorders"),
            
            # Endocrine/Metabolic
            "diabetes": ("E11", 0.95, "Type 2 diabetes mellitus"),
            "type 2 diabetes": ("E11", 0.95, "Type 2 diabetes mellitus"),
            "t2dm": ("E11", 0.9, "Type 2 diabetes mellitus"),
            "type 1 diabetes": ("E10", 0.95, "Type 1 diabetes mellitus"),
            "t1dm": ("E10", 0.9, "Type 1 diabetes mellitus"),
            "diabetic": ("E11", 0.85, "Diabetes mellitus"),
            "gestational diabetes": ("O24", 0.9, "Gestational diabetes mellitus"),
            "hypothyroidism": ("E03", 0.9, "Other hypothyroidism"),
            "hyperthyroidism": ("E05", 0.9, "Thyrotoxicosis"),
            "thyroid disorder": ("E07", 0.8, "Other disorders of thyroid"),
            "goiter": ("E04", 0.85, "Other nontoxic goitre"),
            "obesity": ("E66", 0.9, "Obesity"),
            "overweight": ("E66", 0.7, "Obesity"),
            "metabolic syndrome": ("E88", 0.85, "Other metabolic disorders"),
            "hypercholesterolemia": ("E78", 0.85, "Pure hypercholesterolaemia"),
            "hyperlipidemia": ("E78", 0.85, "Hyperlipidaemia, unspecified"),
            "dyslipidemia": ("E78", 0.85, "Hyperlipidaemia, unspecified"),
            "cushing syndrome": ("E24", 0.9, "Cushing syndrome"),
            "addison disease": ("E27", 0.9, "Other adrenal gland disorders"),
            
            # Respiratory
            "asthma": ("J45", 0.95, "Asthma"),
            "copd": ("J44", 0.95, "Other chronic obstructive pulmonary disease"),
            "chronic obstructive pulmonary disease": ("J44", 0.95, "COPD"),
            "pneumonia": ("J18", 0.9, "Pneumonia, organism unspecified"),
            "bronchitis": ("J40", 0.85, "Bronchitis, not specified as acute or chronic"),
            "chronic bronchitis": ("J42", 0.85, "Unspecified chronic bronchitis"),
            "emphysema": ("J43", 0.9, "Emphysema"),
            "lung disease": ("J98", 0.8, "Other respiratory disorders"),
            "pulmonary fibrosis": ("J84", 0.85, "Other interstitial pulmonary diseases"),
            "sarcoidosis": ("D86", 0.85, "Sarcoidosis"),
            "tuberculosis": ("A15", 0.9, "Respiratory tuberculosis"),
            "tb": ("A15", 0.85, "Respiratory tuberculosis"),
            "lung cancer": ("C34", 0.9, "Malignant neoplasm of bronchus and lung"),
            "bronchospasm": ("J98", 0.8, "Other respiratory disorders"),
            "respiratory failure": ("J96", 0.9, "Respiratory failure"),
            "ards": ("J80", 0.9, "Acute respiratory distress syndrome"),
            "pleural effusion": ("J90", 0.85, "Pleural effusion"),
            "pneumothorax": ("J93", 0.9, "Pneumothorax and air leak"),
            "covid": ("U07", 0.9, "COVID-19"),
            "covid-19": ("U07", 0.95, "COVID-19"),
            "influenza": ("J09", 0.85, "Influenza due to identified zoonotic influenza virus"),
            
            # Gastrointestinal
            "gastritis": ("K29", 0.85, "Gastritis and duodenitis"),
            "gerd": ("K21", 0.9, "Gastro-oesophageal reflux disease"),
            "gastroesophageal reflux": ("K21", 0.9, "Gastro-oesophageal reflux disease"),
            "acid reflux": ("K21", 0.85, "Gastro-oesophageal reflux disease"),
            "peptic ulcer": ("K25", 0.9, "Gastric ulcer"),
            "ulcer": ("K25", 0.8, "Gastric ulcer"),
            "hepatitis": ("K75", 0.85, "Other inflammatory liver diseases"),
            "hepatitis b": ("B16", 0.9, "Acute hepatitis B"),
            "hepatitis c": ("B17", 0.9, "Other acute viral hepatitis"),
            "cirrhosis": ("K74", 0.9, "Fibrosis and cirrhosis of liver"),
            "fatty liver": ("K76", 0.85, "Other liver diseases"),
            "nafld": ("K76", 0.85, "Non-alcoholic fatty liver disease"),
            "pancreatitis": ("K85", 0.9, "Acute pancreatitis"),
            "celiac disease": ("K90", 0.9, "Coeliac disease"),
            "crohn disease": ("K50", 0.9, "Crohn disease"),
            "crohn's": ("K50", 0.9, "Crohn disease"),
            "ulcerative colitis": ("K51", 0.9, "Ulcerative colitis"),
            "ibs": ("K58", 0.9, "Irritable bowel syndrome"),
            "irritable bowel syndrome": ("K58", 0.9, "Irritable bowel syndrome"),
            "diverticulitis": ("K57", 0.85, "Diverticular disease of intestine"),
            "appendicitis": ("K35", 0.9, "Acute appendicitis"),
            "cholecystitis": ("K81", 0.9, "Cholecystitis"),
            "gallstones": ("K80", 0.9, "Cholelithiasis"),
            "hemorrhoids": ("K64", 0.85, "Haemorrhoids and perianal venous thrombosis"),
            
            # Neurological
            "migraine": ("G43", 0.95, "Migraine"),
            "headache": ("R51", 0.8, "Headache"),
            "tension headache": ("G44", 0.85, "Tension-type headache"),
            "cluster headache": ("G44", 0.85, "Cluster headache"),
            "epilepsy": ("G40", 0.9, "Epilepsy"),
            "seizure": ("G40", 0.85, "Epilepsy"),
            "stroke": ("I64", 0.9, "Stroke"),
            "multiple sclerosis": ("G35", 0.9, "Multiple sclerosis"),
            "ms": ("G35", 0.85, "Multiple sclerosis"),
            "parkinson": ("G20", 0.9, "Parkinson disease"),
            "parkinson disease": ("G20", 0.95, "Parkinson disease"),
            "alzheimer": ("G30", 0.9, "Alzheimer disease"),
            "alzheimer disease": ("G30", 0.95, "Alzheimer disease"),
            "dementia": ("F03", 0.85, "Unspecified dementia"),
            "neuropathy": ("G60", 0.8, "Hereditary and idiopathic neuropathy"),
            "peripheral neuropathy": ("G62", 0.85, "Other polyneuropathies"),
            "polyneuropathy": ("G62", 0.85, "Other polyneuropathies"),
            "bell palsy": ("G51", 0.9, "Facial nerve disorders"),
            "guillain-barre": ("G61", 0.9, "Inflammatory polyneuropathy"),
            "als": ("G12", 0.9, "Motor neuron disease"),
            "amyotrophic lateral sclerosis": ("G12", 0.95, "Motor neuron disease"),
            "meningitis": ("G00", 0.9, "Bacterial meningitis"),
            "encephalitis": ("G04", 0.9, "Encephalitis, myelitis and encephalomyelitis"),
            "brain tumor": ("C71", 0.9, "Malignant neoplasm of brain"),
            "glioma": ("C71", 0.9, "Malignant neoplasm of brain"),
            "meningioma": ("D32", 0.85, "Benign neoplasm of meninges"),
            
            # Psychiatric
            "depression": ("F32", 0.9, "Depressive episode"),
            "major depressive disorder": ("F32", 0.95, "Major depressive disorder"),
            "mdq": ("F32", 0.9, "Major depressive disorder"),
            "anxiety": ("F41", 0.85, "Other anxiety disorders"),
            "anxiety disorder": ("F41", 0.9, "Other anxiety disorders"),
            "gad": ("F41", 0.9, "Generalized anxiety disorder"),
            "panic disorder": ("F41", 0.9, "Panic disorder"),
            "social anxiety": ("F40", 0.85, "Phobic anxiety disorders"),
            "bipolar": ("F31", 0.9, "Bipolar disorder"),
            "bipolar disorder": ("F31", 0.95, "Bipolar disorder"),
            "schizophrenia": ("F20", 0.95, "Schizophrenia"),
            "ptsd": ("F43", 0.9, "Post-traumatic stress disorder"),
            "post-traumatic stress": ("F43", 0.9, "Post-traumatic stress disorder"),
            "ocd": ("F42", 0.9, "Obsessive-compulsive disorder"),
            "obsessive compulsive": ("F42", 0.9, "Obsessive-compulsive disorder"),
            "adhd": ("F90", 0.9, "Attention-deficit hyperactivity disorders"),
            "autism": ("F84", 0.85, "Pervasive developmental disorders"),
            "asd": ("F84", 0.85, "Autism spectrum disorder"),
            "eating disorder": ("F50", 0.85, "Eating disorders"),
            "anorexia": ("F50", 0.85, "Anorexia nervosa"),
            "bulimia": ("F50", 0.85, "Bulimia nervosa"),
            "personality disorder": ("F60", 0.8, "Specific personality disorders"),
            "borderline personality": ("F60", 0.85, "Emotionally unstable personality disorder"),
            "insomnia": ("G47", 0.85, "Sleep disorders"),
            "sleep disorder": ("G47", 0.8, "Sleep disorders"),
            "narcolepsy": ("G47", 0.9, "Narcolepsy and cataplexy"),
            "substance abuse": ("F10", 0.85, "Mental and behavioural disorders due to use of alcohol"),
            "alcoholism": ("F10", 0.85, "Alcohol related disorders"),
            "drug addiction": ("F11", 0.85, "Opioid related disorders"),
            
            # Musculoskeletal
            "arthritis": ("M15", 0.85, "Polyosteoarthritis"),
            "rheumatoid arthritis": ("M05", 0.9, "Seropositive rheumatoid arthritis"),
            "ra": ("M05", 0.85, "Rheumatoid arthritis"),
            "osteoarthritis": ("M15", 0.9, "Osteoarthritis"),
            "oa": ("M15", 0.85, "Osteoarthritis"),
            "degenerative joint disease": ("M15", 0.85, "Osteoarthritis"),
            "psoriatic arthritis": ("L40", 0.85, "Psoriasis and similar disorders"),
            "gout": ("M10", 0.9, "Gout"),
            "osteoporosis": ("M80", 0.9, "Osteoporosis with pathological fracture"),
            "osteopenia": ("M85", 0.85, "Other disorders of bone density and structure"),
            "fibromyalgia": ("M79", 0.85, "Other and unspecified soft tissue disorders"),
            "chronic pain": ("R52", 0.8, "Pain, unspecified"),
            "back pain": ("M54", 0.85, "Dorsalgia"),
            "low back pain": ("M54", 0.85, "Low back pain"),
            "lbp": ("M54", 0.8, "Low back pain"),
            "sciatica": ("M54", 0.85, "Sciatica"),
            "spinal stenosis": ("M48", 0.85, "Other spondylopathies"),
            "spondylosis": ("M47", 0.85, "Spondylosis"),
            "herniated disc": ("M51", 0.85, "Thoracic, thoracolumbar, and lumbosacral intervertebral disc disorders"),
            "disc herniation": ("M51", 0.85, "Intervertebral disc disorder"),
            "tendinitis": ("M75", 0.85, "Soft tissue disorders related to use, overuse and pressure"),
            "bursitis": ("M70", 0.85, "Soft tissue disorders related to use, overuse and pressure"),
            "carpal tunnel": ("G56", 0.9, "Carpal tunnel syndrome"),
            "cts": ("G56", 0.85, "Carpal tunnel syndrome"),
            "rotator cuff": ("M75", 0.85, "Shoulder lesions"),
            "tennis elbow": ("M77", 0.85, "Enthesopathies"),
            "plantar fasciitis": ("M72", 0.85, "Plantar fasciitis"),
            "scoliosis": ("M41", 0.85, "Scoliosis"),
            "lupus": ("M32", 0.9, "Systemic lupus erythematosus"),
            "sle": ("M32", 0.9, "Systemic lupus erythematosus"),
            
            # Hematology/Oncology
            "anemia": ("D64", 0.85, "Other anaemias"),
            "iron deficiency anemia": ("D50", 0.9, "Iron deficiency anaemia"),
            "sickle cell": ("D57", 0.9, "Sickle-cell disorders"),
            "hemophilia": ("D66", 0.9, "Hereditary factor VIII deficiency"),
            "thrombocytopenia": ("D69", 0.85, "Thrombocytopenia"),
            "leukemia": ("C95", 0.9, "Leukaemia of unspecified cell type"),
            "lymphoma": ("C85", 0.9, "Other and unspecified types of non-Hodgkin lymphoma"),
            "hodgkin lymphoma": ("C81", 0.9, "Hodgkin lymphoma"),
            "myeloma": ("C90", 0.9, "Multiple myeloma and malignant plasma cell neoplasms"),
            "multiple myeloma": ("C90", 0.95, "Multiple myeloma"),
            "cancer": ("C80", 0.8, "Malignant neoplasm without specification of site"),
            "malignancy": ("C80", 0.8, "Malignant neoplasm without specification of site"),
            "carcinoma": ("C80", 0.8, "Malignant neoplasm without specification of site"),
            "tumor": ("D36", 0.7, "Benign neoplasm of other and unspecified sites"),
            "melanoma": ("C43", 0.9, "Malignant melanoma of skin"),
            
            # Infectious
            "sepsis": ("A41", 0.9, "Other septicaemia"),
            "septicemia": ("A41", 0.9, "Other septicaemia"),
            "infection": ("A49", 0.7, "Bacterial infection of unspecified site"),
            "uti": ("N39", 0.85, "Urinary tract infection, site not specified"),
            "urinary tract infection": ("N39", 0.9, "Urinary tract infection"),
            "staph": ("A49", 0.8, "Bacterial infection"),
            "mrsa": ("A49", 0.85, "Bacterial infection"),
            "strep": ("A49", 0.8, "Bacterial infection"),
            "streptococcal": ("A49", 0.8, "Bacterial infection"),
            "hiv": ("B20", 0.95, "Human immunodeficiency virus [HIV] disease"),
            "aids": ("B20", 0.95, "Human immunodeficiency virus [HIV] disease"),
            "hepatitis": ("K75", 0.85, "Other inflammatory liver diseases"),
            "malaria": ("B50", 0.9, "Plasmodium falciparum malaria"),
            "dengue": ("A97", 0.9, "Dengue"),
            "zika": ("U06", 0.9, "Zika virus disease"),
            "ebola": ("A98", 0.9, "Other viral haemorrhagic fevers"),
            "lyme disease": ("A69", 0.9, "Other spirochaetal infections"),
            "herpes": ("B00", 0.85, "Herpesviral infection"),
            "shingles": ("B02", 0.9, "Zoster [herpes zoster]"),
            "hpv": ("B97", 0.85, "Papillomavirus as cause of diseases classified elsewhere"),
            
            # Renal
            "chronic kidney disease": ("N18", 0.95, "Chronic kidney disease"),
            "ckd": ("N18", 0.9, "Chronic kidney disease"),
            "renal failure": ("N17", 0.9, "Acute kidney failure"),
            "kidney failure": ("N17", 0.9, "Acute kidney failure"),
            "kidney disease": ("N28", 0.85, "Other disorders of kidney"),
            "nephritis": ("N05", 0.85, "Unspecified nephritic syndrome"),
            "nephrotic syndrome": ("N04", 0.9, "Nephrotic syndrome"),
            "kidney stones": ("N20", 0.9, "Calculus of kidney and ureter"),
            "nephrolithiasis": ("N20", 0.9, "Calculus of kidney and ureter"),
            "glomerulonephritis": ("N05", 0.85, "Unspecified nephritic syndrome"),
            "pyelonephritis": ("N12", 0.9, "Renal tubulo-interstitial nephritis"),
            
            # Other common conditions
            "allergies": ("T78", 0.8, "Adverse reactions, not elsewhere classified"),
            "allergy": ("T78", 0.8, "Adverse reaction"),
            "anaphylaxis": ("T78", 0.9, "Anaphylactic reaction"),
            "hypothermia": ("T68", 0.9, "Hypothermia"),
            "heat stroke": ("T67", 0.9, "Effects of heat and light"),
            "dehydration": ("E86", 0.85, "Volume depletion"),
            "malnutrition": ("E43", 0.85, "Unspecified severe protein-energy malnutrition"),
            "vitamin deficiency": ("E56", 0.8, "Vitamin deficiency"),
            "edema": ("R60", 0.7, "Oedema, not elsewhere classified"),
            "ascites": ("R18", 0.85, "Malignant ascites"),
            "jaundice": ("R17", 0.85, "Unspecified jaundice"),
            "hypoxia": ("R09", 0.85, "Other symptoms and signs involving the circulatory and respiratory systems"),
            "cyanosis": ("R23", 0.85, "Cyanosis"),
            "fatigue": ("R53", 0.7, "Malaise and fatigue"),
            "fever": ("R50", 0.7, "Fever of other and unknown origin"),
            "weight loss": ("R63", 0.7, "Abnormal findings of clinical and laboratory findings"),
            "weight gain": ("R63", 0.6, "Abnormal findings"),
            "night sweats": ("R61", 0.7, "Generalized hyperhidrosis"),
            "lymphadenopathy": ("R59", 0.7, "Enlarged lymph nodes"),
        }
        
        # Direct match
        for key, (code, conf, desc) in keyword_mappings.items():
            if term_lower == key or term_lower.startswith(key + " ") or term_lower.endswith(" " + key):
                return {
                    "term": term,
                    "icd_code": code,
                    "confidence": conf
                }
        
        # Partial match
        for key, (code, conf, desc) in keyword_mappings.items():
            if key in term_lower:
                return {
                    "term": term,
                    "icd_code": code,
                    "confidence": conf * 0.8  # Reduce confidence for partial match
                }
        
        return {
            "term": term,
            "icd_code": "UNKNOWN",
            "confidence": 0.0
        }
    
    def search(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        """
        Search for ICD codes matching a query.
        
        Args:
            query: Search query
            limit: Maximum results
            
        Returns:
            List of matching ICD codes with scores
        """
        # Try semantic search first
        if self.index is not None and self.model is not None:
            try:
                return self._semantic_search(query, limit)
            except Exception:
                pass
        
        # Fall back to keyword search
        results = []
        query_lower = query.lower()
        
        for entry in self.icd_data:
            title_lower = entry.get("title", "").lower()
            desc_lower = entry.get("description", "").lower()
            
            if query_lower in title_lower or query_lower in desc_lower:
                results.append({
                    "code": entry["code"],
                    "title": entry["title"],
                    "description": entry.get("description", ""),
                    "confidence": 0.8
                })
        
        # Sort by confidence and limit
        results.sort(key=lambda x: x["confidence"], reverse=True)
        return results[:limit]


# ─────────────────────────────────────────────────────────────────────────────
# Global instance - safely initialized
# ─────────────────────────────────────────────────────────────────────────────

try:
    icd_semantic_engine = ICDSemanticEngine()
except Exception as e:
    logger.error(f"Failed to initialize ICDSemanticEngine: {e}")
    icd_semantic_engine = None  # Will use keyword-only fallback
