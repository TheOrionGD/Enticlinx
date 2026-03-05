# backend/ai/icd_engine.py

import csv
import os
from difflib import get_close_matches


class ICDEngine:

    def __init__(self):
        base_dir = os.path.dirname(os.path.dirname(__file__))
        self.icd_path = os.path.join(base_dir, "icd11_codes.csv")

        self.icd_data = []
        self.descriptions = []

        self.load_icd_codes()

    def load_icd_codes(self):

        if not os.path.exists(self.icd_path):
            raise Exception(f"ICD CSV not found at {self.icd_path}")

        with open(self.icd_path, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)

            for row in reader:

                code = row.get("code") or row.get("Code")
                title = row.get("title") or row.get("Title")
                desc = row.get("description") or row.get("Description")

                entry = {
                    "code": code,
                    "title": title,
                    "description": desc
                }

                self.icd_data.append(entry)

                search_text = f"{title} {desc}".lower()
                self.descriptions.append(search_text)

        print(f"Loaded {len(self.icd_data)} ICD-11 codes")

    def search(self, query, top_k=5):

        query = query.lower()

        matches = get_close_matches(query, self.descriptions, n=top_k, cutoff=0.3)

        results = []

        for m in matches:
            idx = self.descriptions.index(m)
            results.append(self.icd_data[idx])

        return results

    def map_prediction(self, predicted_text):

        predicted_text = predicted_text.lower()

        match = get_close_matches(predicted_text, self.descriptions, n=1)

        if not match:
            return {
                "code": None,
                "title": "Unknown",
                "description": "No ICD match"
            }

        idx = self.descriptions.index(match[0])

        return self.icd_data[idx]