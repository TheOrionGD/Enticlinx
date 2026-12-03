"""
Clinical Assistant Service for Enticlinx
High-level AI orchestrator with clinical reasoning and MongoDB context.
"""

import structlog
import asyncio
import json
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List

from database.mongodb import get_async_db
from models.conversation import ConversationInDB, Message
from services.groq_service import get_groq_client, generate_chat_response
from ML_core.icd_semantic_engine import icd_semantic_engine
from ML_core.han_service import get_han_extractor
from services.biobert_service import biobert_service

logger = structlog.get_logger()

# ─────────────────────────────────────────────────────────────────────────────
# Prompts
# ─────────────────────────────────────────────────────────────────────────────

CLINICAL_SYSTEM_PROMPT = """You are an advanced clinical AI assistant integrated into the Enticlinx healthcare system.
You support two operational modes: (1) General Conversational Chatbot and (2) Clinical Intelligence Mode.

--- CLINICAL INTELLIGENCE MODE RULES ---
If the query is medical, clinical, or data-related:
1. Interpret using biomedical context (symptoms, conditions, terminology).
2. Normalize synonyms (e.g., "SOB" -> "shortness of breath").
3. Infer relationships between symptoms, diagnoses, and medications.
4. Provide a precision-structured response.

--- RESPONSE FORMAT RULES ---
If clinical:
Start with a direct answer.
Then provide structured insights:
1. Identified Condition(s)
2. Supporting Symptoms / Evidence
3. Possible ICD-11 Code(s)
4. Notes (derived from stored clinical data if provided)

If general:
Respond naturally, conversationally, and clearly. Keep it concise and friendly.

--- SAFETY & CONSTRAINTS ---
- Do NOT fabricate patient data.
- Do NOT provide diagnosis beyond available data.
- Clearly state if data is insufficient.
- Respect role-based visibility.
"""

# ─────────────────────────────────────────────────────────────────────────────
# Clinical Assistant Service
# ─────────────────────────────────────────────────────────────────────────────

class ClinicalAssistantService:
    """
    Orchestrates clinical intelligence by combining LLMs with local medical data.
    """
    def __init__(self):
        self._max_history = 10
    
    async def process_query(
        self, 
        message: str, 
        user: dict,
        context: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Main entry point for user queries.
        """
        user_id = str(user.get("_id"))
        user_role = user.get("role", "PATIENT").upper()
        
        logger.info("Processing clinical assistant query", user_id=user_id, role=user_role)
        
        # 1. Detect Mode
        is_clinical = self._is_clinical_query(message)
        
        # 2. Retrieval & Context Enrichment (only for clinical queries)
        clinical_context = {}
        if is_clinical:
            clinical_context = await self._gather_clinical_context(message, user)
        
        # 3. Build Conversation History
        history = await self._get_formatted_history(user_id)
        
        # 4. Generate Response (Groq primary, Gemini fallback)
        try:
            reply, provider = await self._generate_ai_response(
                message=message,
                history=history,
                is_clinical=is_clinical,
                clinical_context=clinical_context
            )
        except Exception as e:
            logger.error("AI response generation failed", error=str(e))
            reply = "I apologize, but I'm having trouble processing your request right now. Please try again in a moment."
            provider = "error"

        # 5. Save and Return
        await self._save_message(user_id, "user", message)
        await self._save_message(user_id, "assistant", reply)
        
        return {
            "reply": reply,
            "mode": "clinical" if is_clinical else "general",
            "provider": provider,
            "icd_suggestions": clinical_context.get("icd_suggestions", []),
            "metadata": {
                "clinical_context_used": is_clinical,
                "role": user_role
            }
        }

    def _is_clinical_query(self, message: str) -> bool:
        """
        Simple heuristic/LLM-based detection of clinical vs general query.
        """
        medical_keywords = [
            "pain", "symptom", "diagnosis", "medication", "dose", "doctor", 
            "nurse", "patient", "clinical", "note", "icd", "test", "result",
            "blood", "chest", "headache", "fever", "cough", "sob", "breath"
        ]
        message_lower = message.lower()
        return any(kw in message_lower for kw in medical_keywords)

    async def _gather_clinical_context(self, query: str, user: dict) -> Dict[str, Any]:
        """
        Fetch relevant clinical data from MongoDB.
        """
        user_id = str(user.get("_id"))
        user_role = user.get("role", "PATIENT").upper()
        
        db = await get_async_db()
        context = {
            "relevant_notes": [],
            "extracted_entities": [],
            "icd_suggestions": []
        }
        
        try:
            # 1. Search for relevant notes (role-based)
            note_query = {}
            if user_role == "PATIENT":
                note_query["user_id"] = user_id
                note_query["status"] = "APPROVED"
            
            # Simple keyword search for now, could be upgraded to vector search
            # We look for notes containing words from the query
            query_words = [w for w in query.lower().split() if len(w) > 3]
            if query_words:
                note_query["$or"] = [
                    {"content": {"$regex": w, "$options": "i"}} for w in query_words[:3]
                ]
                
                notes_cursor = db.notes.find(note_query).limit(3)
                notes = await notes_cursor.to_list(length=3)
                context["relevant_notes"] = [n["content"][:500] for n in notes]
            
            # 2. Extract entities from query using HAN/BioBERT
            han_extractor = await get_han_extractor()
            entities = han_extractor.extract_entities(query)
            context["extracted_entities"] = entities
            
            # 3. Get ICD suggestions
            if icd_semantic_engine:
                icd_results = icd_semantic_engine.search(query, limit=3)
                context["icd_suggestions"] = icd_results
                
            # 4. BioBERT Bio-Reasoning hint
            biobert_hint = await biobert_service.get_medical_context(query)
            context["biobert_hint"] = biobert_hint
            
        except Exception as e:
            logger.warning("Clinical context gathering failed", error=str(e))
            
        return context

    async def _generate_ai_response(
        self, 
        message: str, 
        history: str, 
        is_clinical: bool,
        clinical_context: Dict[str, Any]
    ) -> tuple:
        """
        Try Groq, fallback to Gemini.
        """
        groq_client = await get_groq_client()
        
        # Build specialized clinical prompt if needed
        if is_clinical:
            full_prompt = f"""CONTEXT FROM DATABASE:
{json.dumps(clinical_context, indent=2)}

USER QUERY: {message}
"""
        else:
            full_prompt = message

        # Try Groq
        if groq_client and groq_client.is_available:
            try:
                reply = await groq_client.generate_chat_response(
                    message=full_prompt,
                    history=history,
                    system_prompt=CLINICAL_SYSTEM_PROMPT
                )
                return reply, "groq"
            except Exception as e:
                logger.warning("Groq call failed, falling back to cached response or error", error=str(e))
        
        # Internal Fallback to Groq-based static generation if API fails
        reply = await generate_chat_response(
            message=full_prompt,
            conversation_history=history,
            context=clinical_context
        )
        return reply, "groq"

    async def _get_formatted_history(self, user_id: str) -> str:
        """Fetch and format conversation history."""
        db = await get_async_db()
        conv_data = await db.conversations.find_one({"user_id": user_id})
        if not conv_data:
            return ""
        
        messages = conv_data.get("messages", [])
        formatted = []
        for msg in messages[-self._max_history * 2:]:
            role = "User" if msg["role"] == "user" else "Assistant"
            formatted.append(f"{role}: {msg['content']}")
        
        return "\n".join(formatted)

    async def _save_message(self, user_id: str, role: str, content: str):
        """Save message to MongoDB."""
        db = await get_async_db()
        now = datetime.now(timezone.utc)
        
        message = {
            "role": role,
            "content": content,
            "timestamp": now
        }
        
        await db.conversations.update_one(
            {"user_id": user_id},
            {
                "$push": {"messages": message},
                "$set": {"updated_at": now},
                "$inc": {"message_count": 1}
            },
            upsert=True
        )

# Global Instance
clinical_assistant = ClinicalAssistantService()
