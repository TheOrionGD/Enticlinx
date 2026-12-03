"""
ICD Service - Handles loading, caching, and searching of ICD codes.
"""

import csv
import re
from functools import lru_cache
from pathlib import Path
from typing import Optional
import logging

logger = logging.getLogger(__name__)

# Path to ICD codes CSV file
ICD_CSV_PATH = Path(__file__).parent.parent / "icd11_codes.csv"


class ICDCode:
    """Represents an ICD code entry."""
    
    def __init__(self, code: str, title: str, chapter: Optional[str] = None):
        self.code = code.strip()
        self.title = title.strip()
        self.chapter = chapter
        # Extract the base category (first 3 characters for root codes)
        self.base_category = self._extract_base_category()
    
    def _extract_base_category(self) -> str:
        """Extract base category from code (e.g., 1A00 from 1A00.0)."""
        match = re.match(r'^([A-Z0-9]+)', self.code)
        return match.group(1) if match else self.code
    
    def matches_query(self, query: str) -> bool:
        """Check if this code matches the search query."""
        query_lower = query.lower()
        # Match in code (case-insensitive)
        if query_lower in self.code.lower():
            return True
        # Match in title (case-insensitive)
        if query_lower in self.title.lower():
            return True
        return False
    
    def relevance_score(self, query: str) -> float:
        """
        Calculate relevance score for sorting.
        Higher score = more relevant.
        """
        query_lower = query.lower()
        score = 0.0
        
        # Exact code match gets highest score
        if self.code.lower() == query_lower:
            score += 100.0
        # Code starts with query
        elif self.code.lower().startswith(query_lower):
            score += 50.0
        # Code contains query
        elif query_lower in self.code.lower():
            score += 25.0
        
        # Title starts with query (very relevant)
        if self.title.lower().startswith(query_lower):
            score += 20.0
        # Title contains query
        elif query_lower in self.title.lower():
            # Bonus for shorter titles (more specific match)
            score += 10.0 * (1.0 / (len(self.title) / 100 + 1))
        
        # Shorter codes are often more relevant (parent categories)
        score += 5.0 / (len(self.code) + 1)
        
        return score
    
    def to_dict(self) -> dict:
        """Convert to dictionary for API response."""
        return {
            "code": self.code,
            "description": self.title,
        }


class ICDSearchService:
    """Service for searching ICD codes with caching."""
    
    _instance: Optional['ICDSearchService'] = None
    _codes: list[ICDCode] = []
    _code_index: dict[str, list[int]] = {}  # Quick lookup by prefix
    _loaded: bool = False
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    def load_codes(self, force_reload: bool = False) -> None:
        """Load ICD codes from CSV file with caching."""
        if self._loaded and not force_reload:
            return
        
        self._codes = []
        self._code_index = {}
        
        try:
            with open(ICD_CSV_PATH, 'r', encoding='utf-8-sig') as f:
                reader = csv.reader(f)
                next(reader, None)  # Skip header row
                
                for row in reader:
                    if len(row) >= 2:
                        code = row[0].strip()
                        title = row[1].strip()
                        # Clean up title (remove extra whitespace and quotes)
                        title = re.sub(r'^\s*"+\s*|\s*"+\s*$', '', title)
                        title = ' '.join(title.split())  # Normalize whitespace
                        
                        if code and title:
                            icd_code = ICDCode(code, title)
                            self._codes.append(icd_code)
                            
                            # Build prefix index for faster lookups
                            prefix = code[:3].upper()
                            if prefix not in self._code_index:
                                self._code_index[prefix] = []
                            self._code_index[prefix].append(len(self._codes) - 1)
            
            self._loaded = True
            
        except Exception as e:
            logger.error(f"Failed to load ICD codes: {e}")
            raise
    
    def search(
        self,
        query: str,
        limit: int = 50,
        offset: int = 0,
        chapter: Optional[str] = None,
        category: Optional[str] = None
    ) -> dict:
        """
        Search ICD codes with pagination and filtering.
        
        Args:
            query: Search query (code or description)
            limit: Maximum number of results to return
            offset: Offset for pagination
            chapter: Optional chapter filter
            category: Optional category filter
            
        Returns:
            Dictionary with results, total count, and pagination info
        """
        # Ensure codes are loaded
        if not self._loaded:
            self.load_codes()
        
        query = query.strip()
        if not query:
            return {
                "results": [],
                "total": 0,
                "limit": limit,
                "offset": offset,
            }
        
        # Perform search with relevance scoring
        scored_results: list[tuple[ICDCode, float]] = []
        
        query_upper = query.upper()
        
        # Check if query looks like an ICD code pattern
        # ICD codes typically: start with digit, have pattern like 1A00, 1A00.0, XM29K4
        is_code_query = (
            query[0].isdigit() or 
            query_upper.startswith('XM') or
            '.' in query
        )
        
        # Use prefix index for code-like queries
        potential_indices: set[int]
        
        if is_code_query:
            # Try to use prefix index for faster lookup
            potential_indices = set()
            for i in range(1, min(6, len(query_upper) + 1)):
                prefix = query_upper[:i]
                if prefix in self._code_index:
                    potential_indices.update(self._code_index[prefix])
            # Fall back to full search if no prefix matches found
            if not potential_indices:
                potential_indices = set(range(len(self._codes)))
        else:
            # For text queries, search through all codes
            potential_indices = set(range(len(self._codes)))
        
        # Search through potential matches
        for idx in potential_indices:
            code = self._codes[idx]
            
            # Apply filters
            if chapter and code.chapter != chapter:
                continue
            if category and not code.code.startswith(category):
                continue
            
            # Check if matches query
            if code.matches_query(query):
                score = code.relevance_score(query)
                scored_results.append((code, score))
        
        # Sort by relevance score (descending)
        scored_results.sort(key=lambda x: x[1], reverse=True)
        
        # Apply pagination
        total = len(scored_results)
        paginated = scored_results[offset:offset + limit]
        
        return {
            "results": [code.to_dict() for code, _ in paginated],
            "total": total,
            "limit": limit,
            "offset": offset,
        }
    
    def fuzzy_search(
        self,
        query: str,
        limit: int = 50,
        offset: int = 0
    ) -> dict:
        """
        Fuzzy search for better UX - includes partial matches and typo tolerance.
        
        Args:
            query: Search query
            limit: Maximum results
            offset: Pagination offset
            
        Returns:
            Dictionary with results and pagination info
        """
        if not self._loaded:
            self.load_codes()
        
        query = query.strip()
        if not query:
            return {
                "results": [],
                "total": 0,
                "limit": limit,
                "offset": offset,
            }
        
        # For fuzzy search, we'll use a combination of:
        # 1. Exact prefix matches (highest priority)
        # 2. Contains matches
        # 3. Levenshtein-like tolerance for typos
        
        scored_results: list[tuple[ICDCode, float]] = []
        query_lower = query.lower()
        query_upper = query.upper()
        
        for code in self._codes:
            score = 0.0
            matched = False
            
            # Exact prefix match on code
            if code.code.upper().startswith(query_upper):
                score += 100.0
                matched = True
            
            # Exact prefix match on title
            if code.title.lower().startswith(query_lower):
                score += 80.0
                matched = True
            
            # Code contains query
            if query_upper in code.code.upper():
                score += 40.0
                matched = True
            
            # Title contains query
            if query_lower in code.title.lower():
                score += 20.0
                matched = True
            
            # Fuzzy character matching (simple n-gram overlap)
            code_chars = set(code.code.upper())
            query_chars = set(query_upper)
            common_chars = code_chars & query_chars
            if len(common_chars) >= len(query_chars) * 0.7:
                score += 10.0 * (len(common_chars) / len(query_chars))
                matched = True
            
            if matched:
                scored_results.append((code, score))
        
        # Sort by score
        scored_results.sort(key=lambda x: x[1], reverse=True)
        
        # Paginate
        total = len(scored_results)
        paginated = scored_results[offset:offset + limit]
        
        return {
            "results": [code.to_dict() for code, _ in paginated],
            "total": total,
            "limit": limit,
            "offset": offset,
        }


# Global instance for reuse
icd_service = ICDSearchService()
