#!/usr/bin/env python3
"""
EntityEase Backend API Tester
- Async
- Handles clinician token
- Auto-fills demo POST payloads
- Displays rich table summary
"""

import asyncio
import argparse
import time
from typing import Dict, Any, List, Optional
from dataclasses import dataclass
import httpx
from rich.console import Console
from rich.table import Table
from rich.progress import Progress, SpinnerColumn, TextColumn
from enum import Enum

console = Console()

# -----------------------------
# Enums
# -----------------------------
class TestStatus(Enum):
    PASS = "✅PASS"
    WARN_403 = "⚠️403"
    WARN_404 = "⚠️404"
    FAIL_422 = "❌422"
    FAIL_500 = "🔥500"
    FAIL_OTHER = "❌OTHER"

# -----------------------------
# Data Classes
# -----------------------------
@dataclass
class TestCase:
    method: str
    path: str
    payload: Optional[Dict[str, Any]] = None
    expected_403: bool = False
    description: str = ""
    params: Optional[Dict[str, str]] = None

@dataclass
class TestResult:
    endpoint: TestCase
    status_code: int
    status: TestStatus
    response_snippet: str
    duration: float

# -----------------------------
# Endpoints
# -----------------------------
ENDPOINTS: List[TestCase] = [
    # Health
    TestCase("GET", "/health", description="Health check"),
    TestCase("GET", "/metrics", description="Metrics root"),
    TestCase("GET", "/api/v1/metrics", description="Metrics endpoint"),
    TestCase("GET", "/api/v1/health/metrics", description="Health metrics"),
    
    # Auth
    TestCase("GET", "/api/v1/auth/me", description="Get current user profile"),
    TestCase("POST", "/api/v1/auth/sync-user",
             payload={"email": "demo@entityease.local", "uid": "clinician_demo_uid"},
             description="Sync user"),
    
    # Notes
    TestCase("POST", "/api/v1/notes",
             payload={"title": "Test Note", "content": "Patient has chest pain and fever."},
             description="Create note"),
    TestCase("GET", "/api/v1/notes", description="List notes"),
    
    # Extraction
    TestCase("POST", "/api/v1/extraction",
             payload={"note_id": "demo-note-123", "note_text": "Patient presents with chest pain and fever."},
             description="Trigger extraction"),
    
    # Jobs
    TestCase("GET", "/api/v1/jobs/demo-job-123", description="Get job status (expect 404/500)"),
    
    # Dashboard
    TestCase("GET", "/api/v1/dashboard/dashboard", description="Get dashboard"),
    TestCase("GET", "/api/v1/dashboard/constants", description="Get system constants"),
    
    # Chat
    TestCase("POST", "/api/v1/chat",
             payload={"message": "What are the symptoms of pneumonia?", "context": {"note_id": "demo-note-123"}},
             description="AI chat"),
    
    # ICD
    TestCase("POST", "/api/v1/icd/generate",
             payload={"note_text": "Patient shows symptoms of cough and fever"},
             description="Generate ICD codes"),
    TestCase("GET", "/api/v1/icd/search?q=chest+pain&limit=5", description="Search ICD codes"),
    
    # Admin / Audit (clinician expected 403)
    TestCase("GET", "/api/v1/admin/users", expected_403=True, description="List users (admin only)"),
    TestCase("GET", "/api/v1/audit/logs", expected_403=True, description="Audit logs (admin/auditor)"),
    TestCase("GET", "/api/v1/audit/my-reviews", expected_403=True, description="Audit my reviews"),
]

# -----------------------------
# Async Test Runner
# -----------------------------
async def test_single(client: httpx.AsyncClient, test_case: TestCase) -> TestResult:
    url = test_case.path
    if test_case.params:
        for k, v in test_case.params.items():
            url = url.replace(f"{{{k}}}", v)
    start = time.time()
    try:
        if test_case.method == "GET":
            resp = await client.get(url)
        elif test_case.method == "POST":
            resp = await client.post(url, json=test_case.payload)
        else:
            resp = await client.request(test_case.method, url, json=test_case.payload)
        
        duration = time.time() - start
        snippet = str(resp.json())[:100] + "..." if resp.content else ""
        
        if resp.status_code == 200:
            return TestResult(test_case, resp.status_code, TestStatus.PASS, snippet, duration)
        elif resp.status_code == 403:
            if test_case.expected_403:
                return TestResult(test_case, resp.status_code, TestStatus.WARN_403, "Expected role error", duration)
            return TestResult(test_case, resp.status_code, TestStatus.FAIL_OTHER, snippet, duration)
        elif resp.status_code == 404:
            return TestResult(test_case, resp.status_code, TestStatus.WARN_404, "No data seeded?", duration)
        elif resp.status_code == 422:
            err = resp.json().get("detail", [{}])[0].get("msg", "Validation error")
            return TestResult(test_case, resp.status_code, TestStatus.FAIL_422, f"{err}", duration)
        elif resp.status_code == 500:
            return TestResult(test_case, resp.status_code, TestStatus.FAIL_500, snippet, duration)
        else:
            return TestResult(test_case, resp.status_code, TestStatus.FAIL_OTHER, snippet, duration)
    except Exception as e:
        duration = time.time() - start
        return TestResult(test_case, 0, TestStatus.FAIL_OTHER, f"Exception: {str(e)}", duration)

async def run_tests(token: str, base_url: str = "http://localhost:8000") -> List[TestResult]:
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    async with httpx.AsyncClient(base_url=base_url, headers=headers, timeout=30.0) as client:
        semaphore = asyncio.Semaphore(10)
        async def limited_test(test_case):
            async with semaphore:
                return await test_single(client, test_case)
        results = await asyncio.gather(*(limited_test(ep) for ep in ENDPOINTS), return_exceptions=True)
        return [r for r in results if not isinstance(r, Exception)]

# -----------------------------
# Results Printer
# -----------------------------
def print_results(results: List[TestResult]):
    table = Table(title="EntityEase API Tester Results", show_header=True, header_style="bold magenta")
    table.add_column("Status", width=10)
    table.add_column("Method", width=8)
    table.add_column("Endpoint", width=45)
    table.add_column("Response", width=50)
    table.add_column("Time", justify="right", width=8)
    
    for result in results:
        snippet = result.response_snippet[:47] + "..." if len(result.response_snippet) > 47 else result.response_snippet
        table.add_row(result.status.value, result.endpoint.method, result.endpoint.path, snippet, f"{result.duration:.2f}s")
    
    console.print(table)

# -----------------------------
# Main
# -----------------------------
async def main():
    parser = argparse.ArgumentParser(description="EntityEase API Tester")
    parser.add_argument("--token", "-t", required=True, help="Clinician Firebase token (raw JWT)")
    parser.add_argument("--base-url", "-b", default="http://localhost:8000", help="API base URL")
    parser.add_argument("--dry-run", action="store_true", help="Print endpoints only")
    args = parser.parse_args()
    
    if args.dry_run:
        for ep in ENDPOINTS:
            print(f"{ep.method} {ep.path} -> {ep.description}")
        return
    
    console.print("[bold cyan]🚀 Starting EntityEase API Tester (Clinician Token)[/bold cyan]")
    console.print(f"Base URL: {args.base_url}")
    console.print(f"Endpoints: {len(ENDPOINTS)}\n")
    
    results = await run_tests(args.token, args.base_url)
    print_results(results)

if __name__ == "__main__":
    asyncio.run(main())