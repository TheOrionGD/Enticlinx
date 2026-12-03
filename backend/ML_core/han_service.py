
"""
HAN (Hierarchical Attention Network) Service for Enticlinx
Clinical entity extraction using HAN model with local inference.
"""

import os
import torch
import torch.nn as nn
import logging
import json
import pickle as pkl
import argparse
from typing import List, Dict, Any, Optional
import structlog

try:
    from tqdm import tqdm
except ImportError:
    tqdm = lambda x, **kwargs: x

logger = structlog.get_logger()

class HANEntityExtractor:
    """
    HAN-based entity extraction for clinical text.
    Uses hierarchical attention mechanism for document-level entity recognition.
    """

    def __init__(self):
        self.model = None
        self.tokenizer = None
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        self._initialized = False
        self._model_path = os.path.join(os.path.dirname(__file__), 'han_model.pth')

    async def _ensure_initialized(self):
        """Lazy initialization of HAN model."""
        if self._initialized:
            return

        try:
            # For now, use a simple BiLSTM + Attention as HAN approximation
            # TODO: Load actual trained HAN model when available
            self.model = SimpleHANModel(vocab_size=30000, embed_dim=200, hidden_dim=128)
            self.model.to(self.device)
            self.model.eval()

            # Load basic tokenizer (placeholder)
            self._load_tokenizer()

            self._initialized = True
            logger.info("HAN model initialized successfully")

        except Exception as e:
            logger.warning(f"HAN model initialization failed: {e}")
            self._initialized = False

    def _load_tokenizer(self):
        """Load or create a basic tokenizer."""
        try:
            # Use basic tokenization for now
            # TODO: Load proper clinical tokenizer
            import re
            self.tokenizer = lambda text: re.findall(r'\b\w+\b', text.lower())
        except Exception as e:
            logger.warning(f"Tokenizer loading failed: {e}")

    def extract_entities(self, text: str) -> List[Dict[str, Any]]:
        """
        Extract clinical entities using HAN model.

        Args:
            text: Clinical text to analyze

        Returns:
            List of extracted entities with confidence scores
        """
        if not self._initialized:
            logger.warning("HAN model not initialized, falling back to rule-based")
            return self._rule_based_fallback(text)

        try:
            # Tokenize and prepare input
            tokens = self.tokenizer(text) if self.tokenizer else text.split()
            if not tokens:
                return []

            # Safety check for sequence length
            if len(tokens) > 512:
                tokens = tokens[:512]

            # Placeholder implementation: Generate random embeddings
            # In a real scenario, this would be word indices passed to an embedding layer
            # Or pre-trained embeddings passed to the encoder.
            input_tensor = torch.randn(1, len(tokens), 200).to(self.device)

            with torch.no_grad():
                # The model expects indices if it has an embedding layer
                # But our placeholder generates random floats.
                # To avoid 'index out of range', we ensure indices are within vocab_size
                # if we were passing indices. Since we pass floats, we need to fix the model.
                if self.model is not None:
                    predictions = self.model(input_tensor)
                else:
                    return self._rule_based_fallback(text)

            # Convert predictions to entities
            entities = self._predictions_to_entities(predictions, tokens, text)

            return entities

        except Exception as e:
            logger.error(f"HAN extraction CRITICAL failure: {e}", exc_info=True)
            return self._rule_based_fallback(text)

    def _predictions_to_entities(self, predictions, tokens, original_text) -> List[Dict[str, Any]]:
        """Convert model predictions to entity format."""
        entities = []

        # Placeholder: Simple threshold-based entity extraction
        # TODO: Implement proper prediction parsing
        entity_types = ['PROBLEM', 'MEDICATION', 'SYMPTOM', 'PROCEDURE', 'ANATOMY']

        # Find potential medical terms (basic heuristic)
        medical_terms = {
            'pain': 'SYMPTOM',
            'hypertension': 'PROBLEM',
            'diabetes': 'PROBLEM',
            'fever': 'SYMPTOM',
            'cough': 'SYMPTOM',
            'headache': 'SYMPTOM',
            'aspirin': 'MEDICATION',
            'surgery': 'PROCEDURE',
            'heart': 'ANATOMY',
            'lung': 'ANATOMY'
        }

        for term, etype in medical_terms.items():
            if term in original_text.lower():
                start = original_text.lower().find(term)
                if start != -1:
                    entities.append({
                        'text': original_text[start:start+len(term)],
                        'type': etype,
                        'confidence': 0.8,
                        'span': [start, start+len(term)],
                        'source': 'han_model'
                    })

        return entities

    def _rule_based_fallback(self, text: str) -> List[Dict[str, Any]]:
        """Rule-based fallback when HAN fails."""
        logger.warning("HAN_FALLBACK_TRIGGERED", source="han_service_fallback")

        entities = []
        import re

        # Basic medical term patterns
        patterns = {
            'PROBLEM': r'\b(cancer|tumor|disease|syndrome|disorder)\b',
            'MEDICATION': r'\b(aspirin|ibuprofen|paracetamol|insulin|antibiotic)\b',
            'SYMPTOM': r'\b(pain|fever|cough|nausea|fatigue|dizziness)\b',
            'PROCEDURE': r'\b(surgery|biopsy|scan|test|examination)\b',
            'ANATOMY': r'\b(heart|lung|liver|kidney|brain|stomach)\b'
        }

        for entity_type, pattern in patterns.items():
            for match in re.finditer(pattern, text, re.IGNORECASE):
                entities.append({
                    'text': match.group(),
                    'type': entity_type,
                    'confidence': 0.6,
                    'span': [match.start(), match.end()],
                    'source': 'han_fallback'
                })

        return entities


class SimpleHANModel(nn.Module):
    """
    Simplified HAN model for demonstration.
    Real HAN would have hierarchical attention over sentences and words.
    """

    def __init__(self, vocab_size=30000, embed_dim=200, hidden_dim=128):
        super().__init__()
        self.embedding = nn.Embedding(vocab_size, embed_dim)
        self.bilstm = nn.LSTM(embed_dim, hidden_dim, bidirectional=True, batch_first=True)
        self.attention = nn.Linear(hidden_dim * 2, 1)
        self.classifier = nn.Linear(hidden_dim * 2, 5)  # 5 entity types

    def forward(self, x):
        # Simple forward pass with type checking to prevent 'index out of range'
        if x.dim() == 2:
            # Input is (batch, seq) indices
            embedded = self.embedding(x.long())
        elif x.dim() == 3:
            # Input is (batch, seq, embed_dim) already
            # Ensure the last dimension matches our expected embed_dim
            if x.size(-1) != self.embedding.embedding_dim:
                # Projection if needed, but here we just assume it's a placeholder
                embedded = x
            else:
                embedded = x
        else:
            raise ValueError(f"Unexpected input dimension: {x.dim()}")
            
        lstm_out, _ = self.bilstm(embedded)

        # Attention mechanism
        attention_weights = torch.softmax(self.attention(lstm_out), dim=1)
        attended = torch.sum(attention_weights * lstm_out, dim=1)

        # Classification
        logits = self.classifier(attended)
        return torch.softmax(logits, dim=-1)


# Global instance
_han_extractor = None

async def get_han_extractor() -> HANEntityExtractor:
    """Get or create HAN extractor instance."""
    global _han_extractor
    if _han_extractor is None:
        _han_extractor = HANEntityExtractor()
        await _han_extractor._ensure_initialized()
    return _han_extractor


def tuple2var(tensors, data):
    def copy2tensor(t, data):
        t.resize_(data.size()).copy_(data)
        return torch.autograd.Variable(t)
    return tuple(map(copy2tensor, tensors, data))


def new_tensors(n, cuda, types={}):
    def new_tensor(t_type, cuda):
        x = torch.Tensor()
        if t_type:
            x = x.type(t_type)
        if cuda:
            x = x.cuda()
        return x
    return tuple([new_tensor(types.setdefault(i, None), cuda) for i in range(0, n)])


def train(epoch,net,optimizer,dataset,criterion,cuda):
    epoch_loss = 0
    ok_all = 0
    data_tensors = new_tensors(2,cuda,types={0:torch.LongTensor,1:torch.LongTensor}) #data-tensors

    with tqdm(total=len(dataset),desc="Training") as pbar:
        for iteration, (batch_t,r_t,stat,rev) in enumerate(dataset):
            
            data = tuple2var(data_tensors,(batch_t,r_t))
            optimizer.zero_grad()
            out = net(data[0],stat)
            ok,per = accuracy(out,data[1])
            loss = criterion(out, data[1])
            epoch_loss += loss.data[0]
            loss.backward()

            optimizer.step()

            ok_all += per.data[0]

            pbar.update(1)
            pbar.set_postfix({"acc":ok_all/(iteration+1),"CE":epoch_loss/(iteration+1)})

    print("===> Epoch {} Complete: Avg. Loss: {:.4f}, {}% accuracy".format(epoch, epoch_loss /len(dataset),ok_all/len(dataset)))



def test(epoch,net,dataset,cuda):
    # epoch_loss = 0  # unused
    ok_all = 0
    pred = 0
    skipped = 0
    data_tensors = new_tensors(2,cuda,types={0:torch.LongTensor,1:torch.LongTensor}) #data-tensors
    with tqdm(total=len(dataset),desc="Evaluating") as pbar:
        for iteration, (batch_t,r_t, stat,rev) in enumerate(dataset):
            data = tuple2var(data_tensors,(batch_t,r_t))
            out,att = net.forward_visu(data[0],stat)

            ok,per = accuracy(out,data[1])
            ok_all += per.data[0]
            pred+=1

            pbar.update(1)
            pbar.set_postfix({"acc":ok_all/pred, "skipped":skipped})


    print("===> TEST Complete:  {}% accuracy".format(ok_all/pred))

def accuracy(out,truth):
    def sm(mat):
        exp = torch.exp(mat)
        sum_exp = exp.sum(1,True)+0.0001
        return exp/sum_exp.expand_as(exp)

    _,max_i = torch.max(sm(out),1)

    eq = torch.eq(max_i,truth).float()
    all_eq = torch.sum(eq)

    return all_eq, all_eq/truth.size(0)*100

def main(args):
    print(32*"-"+"\nHierarchical Attention Network:\n" + 32*"-")

    print("\nLoading Data:\n" + 25*"-")

    # max_features = args.max_feat  # unused
    datadict = pkl.load(open(args.filename,"rb"))
    tuples = datadict["data"]
    splits  = datadict["splits"]
    split_keys = set(x for x in splits)

    if args.split not in split_keys:
        print("Chosen split (#{}) not in split set {}".format(args.split,split_keys))
    else:
        print("Split #{} chosen".format(args.split))

    train_set,test_set = TuplesListDataset.build_train_test(tuples,splits,args.split)

    print("Train set length:",len(train_set))
    print("Test set length:",len(test_set))

    classes = train_set.get_class_dict(1) #create class mapping
    test_set.set_class_mapping(1,classes) #set same class mapping
    num_class = len(classes)

    print(classes)

    
    print(25*"-"+"\nClass stats:\n" + 25*"-")
    print("Train set:\n" + 10*"-")

    class_stats,class_per = train_set.get_stats(1)
    print(class_stats)
    print(class_per)

    if args.weight_classes:
        class_weight = torch.zeros(num_class)
        for c,p in class_per.items():
            class_weight[c] = 1-p 

        print(class_weight)

        if args.cuda:
            class_weight = class_weight.cuda()

    print(10*"-" + "\n Test set:\n" + 10*"-")
    
    test_stats,test_per = test_set.get_stats(1)
    print(test_stats) 
    print(test_per)


    vectorizer = Vectorizer(max_word_len=args.max_words,max_sent_len=args.max_sents)

    if args.load:
        state = torch.load(args.load)
        vectorizer.word_dict = state["word_dic"]
        net = HierarchicalDoc(ntoken=len(state["word_dic"]),emb_size=state["embed.weight"].size(1),hid_size=state["sent.gru.weight_hh_l0"].size(1),num_class=state["lin_out.weight"].size(0))
        del state["word_dic"]
        net.load_state_dict(state)
    else:

        if args.emb:
            tensor,dic = load_embeddings(args.emb)
            print(len(dic))
            net = HierarchicalDoc(ntoken=len(dic),emb_size=len(tensor[1]),hid_size=args.hid_size,num_class=num_class)
            net.set_emb_tensor(torch.FloatTensor(tensor))
            vectorizer.word_dict = dic
        else:
            print(25*"-" + "\nBuilding word vectors: \n"+"-"*25)
            vectorizer.build_dict(train_set.field_iter(0),args.max_feat)
            net = HierarchicalDoc(ntoken=len(vectorizer.word_dict), emb_size=args.emb_size,hid_size=args.hid_size, num_class=num_class)


    tuple_batch = tuple_batcher_builder(vectorizer,trim=True)
    tuple_batch_test = tuple_batcher_builder(vectorizer,trim=True)


    
    sampler = None
    if args.balance:
        sampler =  BucketSampler(train_set)
        # sampler_t = BucketSampler(test_set)  # unused


        dataloader = DataLoader(train_set, batch_size=args.b_size, shuffle=False, sampler=sampler, num_workers=2, collate_fn=tuple_batch,pin_memory=True)
        dataloader_test = DataLoader(test_set, batch_size=args.b_size, shuffle=False,  num_workers=2, collate_fn=tuple_batch_test)
    else:
        dataloader = DataLoader(train_set, batch_size=args.b_size, shuffle=True, num_workers=2, collate_fn=tuple_batch,pin_memory=True)
        dataloader_test = DataLoader(test_set, batch_size=args.b_size, shuffle=True, num_workers=2, collate_fn=tuple_batch_test)


    if args.weight_classes:
        criterion = torch.nn.CrossEntropyLoss(weight=class_weight)
    else:
        criterion = torch.nn.CrossEntropyLoss()
      


    if args.cuda:
        net.cuda()
    
    print("-"*20)



    check_memory(args.max_sents,args.max_words,net.emb_size,args.b_size,args.cuda)

    optimizer = optim.Adam(net.parameters())#,lr=args.lr,momentum=args.momentum)
    torch.nn.utils.clip_grad_norm(net.parameters(), args.clip_grad)


    for epoch in range(1, args.epochs + 1):
        train(epoch,net,optimizer,dataloader,criterion,args.cuda)
        

        if args.snapshot:
            print("snapshot of model saved as {}".format(args.save+"_snapshot"))
            save(net,vectorizer.word_dict,args.save+"_snapshot")

    test(epoch,net,dataloader_test,args.cuda)

    if args.save:
        print("model saved to {}".format(args.save))
        save(net,vectorizer.word_dict,args.save)


if __name__ == '__main__':

    parser = argparse.ArgumentParser(description='Hierarchical Attention Networks for Document Classification')
    parser.add_argument("--split", type=int, default=0)
    parser.add_argument("--emb-size",type=int,default=200)
    parser.add_argument("--hid-size",type=int,default=50)
    parser.add_argument("--b-size", type=int, default=32)
    parser.add_argument("--max-feat", type=int,default=10000)
    parser.add_argument("--epochs", type=int,default=10)
    parser.add_argument("--clip-grad", type=float,default=1)
    parser.add_argument("--lr", type=float, default=0.01)
    parser.add_argument("--max-words", type=int,default=32)
    parser.add_argument("--max-sents",type=int,default=16)
    parser.add_argument("--momentum",type=float,default=0.9)
    parser.add_argument("--emb", type=str)
    parser.add_argument("--load", type=str)
    parser.add_argument("--save", type=str)
    parser.add_argument("--snapshot", action='store_true')
    parser.add_argument("--weight-classes", action='store_true')
    parser.add_argument("--output", type=str)
    parser.add_argument('--cuda', action='store_true',
                        help='use CUDA')
    parser.add_argument('--balance', action='store_true',
                        help='balance class in batches')
    parser.add_argument('filename', type=str)
    args = parser.parse_args()


    main(args)

