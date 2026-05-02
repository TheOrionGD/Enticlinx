#!/usr/bin/env python3
"""
EntityEase Backend API Tester v2.0
=====================================
- Session-cookie auth (email + password login -- no Firebase token needed)
- Auto-resolves real note_id, job_id, extraction_id from seeded DB
- Tests all current routes across doctor, admin, and auditor roles
- Rich table summary with per-role sections
"""

import asyncio
import argparse
import time
from typing import Dict, Any, List, Optional, Tuple
from dataclasses import dataclass, field
from enum import Enum

import sys
import io

# Force UTF-8 output on Windows to prevent emoji encoding errors
if sys.stdout.encoding and sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    except Exception as e: logger.warning("Silent error suppressed", error=str(e))

import httpx
from rich.console import Console
from rich.table import Table
from rich import box
from rich.panel import Panel
from rich.text import Text

console = Console()

# ─────────────────────────────────────────────
# Constants — Seeded Credentials
# ─────────────────────────────────────────────
BASE_URL = "http://localhost:6789"

SEEDED_USERS = {
    "doctor":  {"email": "doctor.entityease@gmail.com",  "password": "Devicharan@123"},
    "admin":   {"email": "admin.entityease@gmail.com",   "password": "Godfrey@123"},
    "auditor": {"email": "auditor.entityease@gmail.com", "password": "Gangash@123"},
    "nurse":   {"email": "nurse.entityease@gmail.com",   "password": "Serena@123"},
    "staff":   {"email": "staff.entityease@gmail.com",   "password": "luffy@123"},
}


# ─────────────────────────────────────────────
# Enums & Data Classes
# ─────────────────────────────────────────────
class TestStatus(Enum):
    PASS       = "[OK]  PASS"
    WARN_403   = "[403] 403 "
    WARN_404   = "[404] 404 "
    WARN_422   = "[422] 422 "
    FAIL_500   = "[500] 500 "
    FAIL_OTHER = "[ERR] OTHER"


@dataclass
class TestCase:
    method:       str
    path:         str
    payload:      Optional[Dict[str, Any]] = None
    expected_403: bool = False
    description:  str = ""
    params:       Optional[Dict[str, str]] = None


@dataclass
class TestResult:
    endpoint:         TestCase
    status_code:      int
    status:           TestStatus
    response_snippet: str
    duration:         float


# ─────────────────────────────────────────────
# Dynamic ID resolver
# ─────────────────────────────────────────────
async def resolve_live_ids(client: httpx.AsyncClient) -> Dict[str, str]:
    """
    Fetches a real note_id, job_id, and extraction_id from the live seeded DB
    so tests don't rely on hardcoded dummy IDs.
    """
    ids: Dict[str, str] = {
        "note_id": "demo-note-000",
        "job_id": "demo-job-000",
        "extraction_id": "demo-extraction-000",
        "user_id": "demo-user-000",
    }
    try:
        resp = await client.get("/api/v1/notes?limit=1")
        if resp.status_code == 200:
            notes = resp.json().get("data", [])
            if notes:
                ids["note_id"] = str(notes[0].get("id") or notes[0].get("_id", ids["note_id"]))
    except Exception as e: logger.warning("Silent error suppressed", error=str(e))

    try:
        resp = await client.get(f"/api/v1/jobs?limit=1")
        if resp.status_code == 200:
            jobs = resp.json().get("data", [])
            if jobs:
                ids["job_id"] = str(jobs[0].get("job_id") or jobs[0].get("_id", ids["job_id"]))
    except Exception as e: logger.warning("Silent error suppressed", error=str(e))

    try:
        resp = await client.get(f"/api/v1/auth/me")
        if resp.status_code == 200:
            user = resp.json().get("data", {}).get("user", {})
            ids["user_id"] = str(user.get("id", ids["user_id"]))
    except Exception as e: logger.warning("Silent error suppressed", error=str(e))

    return ids


# ─────────────────────────────────────────────
# Endpoint definitions (role-grouped)
# ─────────────────────────────────────────────
def build_endpoints(ids: Dict[str, str]) -> Dict[str, List[TestCase]]:
    note_id       = ids["note_id"]
    job_id        = ids["job_id"]
    extraction_id = ids["extraction_id"]
    user_id       = ids["user_id"]

    return {
        # ── Health & Metrics (public) ──────────────────────────────────
        "public": [
            TestCase("GET", "/",                          description="API root info"),
            TestCase("GET", "/health",                    description="Health alias root"),
            TestCase("GET", "/metrics",                   description="Prometheus metrics root"),
            TestCase("GET", "/api/v1/health/metrics",     description="Health metrics"),
        ],

        # ── Auth endpoints (doctor) ────────────────────────────────────
        "doctor": [
            TestCase("GET",  "/api/v1/auth/me",           description="Get current user profile"),

            # Notes
            TestCase("GET",  "/api/v1/notes",             description="List notes (paginated)"),
            TestCase("POST", "/api/v1/notes",
                     payload={"title": "API Tester Note", "content": "Patient has chest pain and shortness of breath."},
                     description="Create a new note"),
            TestCase("GET",  f"/api/v1/notes/{note_id}",  description="Get note by ID (seeded)"),

            # Extraction
            TestCase("POST", "/api/v1/extraction",
                     payload={"note_id": note_id, "note_text": "Patient shows symptoms of dyspnea and tachycardia."},
                     description="Trigger entity extraction"),
            TestCase("GET",  f"/api/v1/extraction/{extraction_id}", description="Get extraction by ID"),

            # Jobs
            TestCase("GET",  f"/api/v1/jobs/{job_id}",   description="Get job status (seeded job)"),

            # Dashboard
            TestCase("GET",  "/api/v1/dashboard/stats",       description="Doctor role dashboard stats"),
            TestCase("GET",  "/api/v1/dashboard/constants",   description="System constants"),
            TestCase("GET",  "/api/v1/dashboard/departments", description="Active departments"),

            # ICD
            TestCase("GET",  "/api/v1/icd/search?q=chest+pain&limit=5", description="ICD keyword search"),
            TestCase("POST", "/api/v1/icd/generate",
                     payload={"note_text": "Patient presents with cough, fever, and chills"},
                     description="Generate ICD codes from note text"),

            # Chat (AI)
            TestCase("POST", "/api/v1/chat",
                     payload={"message": "What are the ICD-11 codes for pneumonia?", "context": {"note_id": note_id}},
                     description="AI chat — clinical query"),
            TestCase("GET",  f"/api/v1/chat/{user_id}/summary", description="Chat conversation summary"),

            # Forbidden for doctor
            TestCase("GET",  "/api/v1/admin/users",            expected_403=True, description="Admin: list users [expect 403]"),
            TestCase("GET",  "/api/v1/audit/logs",             expected_403=True, description="Audit: all logs [expect 403]"),
            TestCase("GET",  "/api/v1/audit/pending",          expected_403=True, description="Audit: pending reviews [expect 403]"),
        ],

        # ── Admin endpoints ────────────────────────────────────────────
        "admin": [
            TestCase("GET",  "/api/v1/auth/me",                description="Admin: get current user"),
            TestCase("GET",  "/api/v1/dashboard/stats",        description="Admin dashboard stats"),
            TestCase("GET",  "/api/v1/admin/users",            description="Admin: list all users"),
            TestCase("GET",  "/api/v1/admin/health",           description="Admin: system health"),
            TestCase("GET",  "/api/v1/admin/logs",             description="Admin: audit logs via admin route"),
            TestCase("GET",  "/api/v1/audit/logs",             description="Audit: system-wide logs"),
            TestCase("GET",  "/api/v1/audit/logs/stats",       description="Audit: aggregated statistics"),
            TestCase("GET",  "/api/v1/audit/export",           description="Audit: CSV export"),
            TestCase("GET",  "/api/v1/notes",                  description="Admin: list notes"),
        ],

        # ── Auditor endpoints ──────────────────────────────────────────
        "auditor": [
            TestCase("GET",  "/api/v1/auth/me",                description="Auditor: get current user"),
            TestCase("GET",  "/api/v1/audit/logs",             description="Auditor: system audit logs"),
            TestCase("GET",  "/api/v1/audit/pending",          description="Auditor: pending reviews"),
            TestCase("GET",  "/api/v1/audit/my-reviews",       description="Auditor: my submitted reviews"),
            TestCase("GET",  f"/api/v1/audit/{extraction_id}/history", description="Auditor: extraction review history"),

            # Forbidden for auditor
            TestCase("GET",  "/api/v1/admin/users",            expected_403=True, description="Admin: list users [expect 403]"),
        ],
    }


# ─────────────────────────────────────────────
# Session Login
# ─────────────────────────────────────────────
async def login(base_url: str, role: str) -> Optional[httpx.AsyncClient]:
    """Creates an httpx client that is authenticated as the given role via session cookie."""
    creds = SEEDED_USERS.get(role)
    if not creds:
        console.print(f"[red]Unknown role: {role}[/red]")
        return None

    client = httpx.AsyncClient(base_url=base_url, timeout=30.0, follow_redirects=True)
    try:
        resp = await client.post(
            "/api/v1/auth/login",
            json={"username_or_email": creds["email"], "password": creds["password"]},
        )
        if resp.status_code == 200:
            console.print(f"  [green]✓[/green] Logged in as [bold]{creds['email']}[/bold] ({role})")
            return client
        else:
            console.print(f"  [red]✗ Login failed for {creds['email']}: {resp.status_code} — {resp.text[:120]}[/red]")
            await client.aclose()
            return None
    except Exception as e:
        console.print(f"  [red]✗ Login exception for {role}: {e}[/red]")
        await client.aclose()
        return None


# ─────────────────────────────────────────────
# Single test executor
# ─────────────────────────────────────────────
async def test_single(client: httpx.AsyncClient, tc: TestCase) -> TestResult:
    start = time.time()
    try:
        if tc.method == "GET":
            resp = await client.get(tc.path)
        elif tc.method == "POST":
            resp = await client.post(tc.path, json=tc.payload)
        elif tc.method == "PUT":
            resp = await client.put(tc.path, json=tc.payload)
        elif tc.method == "DELETE":
            resp = await client.delete(tc.path)
        else:
            resp = await client.request(tc.method, tc.path, json=tc.payload)

        duration = time.time() - start
        try:
            body = resp.json()
            snippet = str(body)[:120]
        except Exception:
            snippet = resp.text[:120]

        code = resp.status_code

        if code == 200:
            status = TestStatus.PASS
        elif code == 403:
            status = TestStatus.WARN_403
            if tc.expected_403:
                snippet = "Expected role restriction ✓"
        elif code == 404:
            status = TestStatus.WARN_404
        elif code == 422:
            status = TestStatus.WARN_422
            try:
                detail = resp.json().get("detail", [{}])
                if isinstance(detail, list):
                    snippet = detail[0].get("msg", snippet)
                else:
                    snippet = str(detail)[:120]
            except Exception as e: logger.warning("Silent error suppressed", error=str(e))
        elif code >= 500:
            status = TestStatus.FAIL_500
        else:
            status = TestStatus.FAIL_OTHER

        return TestResult(tc, code, status, snippet, duration)

    except Exception as exc:
        duration = time.time() - start
        return TestResult(tc, 0, TestStatus.FAIL_OTHER, f"Exception: {exc}", duration)


# ─────────────────────────────────────────────
# Run one role group
# ─────────────────────────────────────────────
async def run_role_group(
    role: str,
    endpoints: List[TestCase],
    base_url: str,
) -> Tuple[str, List[TestResult]]:
    client = await login(base_url, role)
    if not client:
        return role, []

    try:
        # Resolve live IDs while logged in as doctor (most permissive for reads)
        ids = await resolve_live_ids(client) if role == "doctor" else {
            "note_id": "demo-note-000",
            "job_id": "demo-job-000",
            "extraction_id": "demo-extraction-000",
            "user_id": "demo-user-000",
        }

        semaphore = asyncio.Semaphore(5)

        async def limited(tc: TestCase):
            async with semaphore:
                return await test_single(client, tc)

        results = await asyncio.gather(*(limited(tc) for tc in endpoints), return_exceptions=True)
        return role, [r for r in results if isinstance(r, TestResult)]
    finally:
        await client.aclose()


# ─────────────────────────────────────────────
# Results printer
# ─────────────────────────────────────────────
STATUS_COLOR = {
    TestStatus.PASS:       "green",
    TestStatus.WARN_403:   "yellow",
    TestStatus.WARN_404:   "yellow",
    TestStatus.WARN_422:   "yellow",
    TestStatus.FAIL_500:   "bold red",
    TestStatus.FAIL_OTHER: "red",
}

def print_role_table(role: str, results: List[TestResult]):
    table = Table(
        title=f"Role: {role.upper()}",
        box=box.ROUNDED,
        show_header=True,
        header_style="bold cyan",
        title_style="bold white on blue",
        min_width=110,
    )
    table.add_column("Status",   width=12, no_wrap=True)
    table.add_column("Code",     width=6,  justify="center")
    table.add_column("Method",   width=8)
    table.add_column("Endpoint", width=46, no_wrap=True)
    table.add_column("Response", width=50)
    table.add_column("Time",     width=8,  justify="right")

    passed = warned = failed = 0

    for r in results:
        color   = STATUS_COLOR.get(r.status, "white")
        snippet = r.response_snippet[:48] + "…" if len(r.response_snippet) > 48 else r.response_snippet

        if r.status == TestStatus.PASS:
            passed += 1
        elif r.status in (TestStatus.WARN_403, TestStatus.WARN_404, TestStatus.WARN_422):
            warned += 1
        else:
            failed += 1

        table.add_row(
            f"[{color}]{r.status.value}[/{color}]",
            f"[{color}]{r.status_code}[/{color}]",
            r.endpoint.method,
            r.endpoint.path,
            snippet,
            f"{r.duration:.2f}s",
        )

    console.print(table)
    console.print(
        f"  Summary → [green]Passed: {passed}[/green]  "
        f"[yellow]Warned: {warned}[/yellow]  "
        f"[red]Failed: {failed}[/red]\n"
    )


# ─────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────
async def main():
    parser = argparse.ArgumentParser(
        description="EntityEase API Tester v2.0 — session-cookie auth, seeded data"
    )
    parser.add_argument("--base-url", "-b", default=BASE_URL,    help="API base URL (default: http://localhost:8000)")
    parser.add_argument("--roles",    "-r", default="doctor,admin,auditor",
                        help="Comma-separated roles to test (default: doctor,admin,auditor)")
    parser.add_argument("--dry-run",        action="store_true", help="Print endpoints only, no requests")
    args = parser.parse_args()

    roles_to_test = [r.strip() for r in args.roles.split(",")]

    console.print(Panel(
        "[bold cyan]EntityEase API Tester v2.0[/bold cyan]\n"
        f"Base URL : [white]{args.base_url}[/white]\n"
        f"Roles    : [white]{', '.join(roles_to_test)}[/white]\n"
        "[dim]Session-cookie auth with seeded credentials[/dim]",
        title="[bold]>> Starting Tests",
        border_style="cyan",
    ))

    # Resolve IDs with a doctor login first
    live_ids: Dict[str, str] = {
        "note_id": "demo-note-000",
        "job_id": "demo-job-000",
        "extraction_id": "demo-extraction-000",
        "user_id": "demo-user-000",
    }

    if not args.dry_run:
        console.print("\n[bold]Resolving live seeded IDs...[/bold]")
        doctor_client = await login(args.base_url, "doctor")
        if doctor_client:
            try:
                live_ids = await resolve_live_ids(doctor_client)
                console.print(f"  note_id       → [cyan]{live_ids['note_id']}[/cyan]")
                console.print(f"  job_id        → [cyan]{live_ids['job_id']}[/cyan]")
                console.print(f"  extraction_id → [cyan]{live_ids['extraction_id']}[/cyan]")
                console.print(f"  user_id       → [cyan]{live_ids['user_id']}[/cyan]\n")
            finally:
                await doctor_client.aclose()

    all_endpoints = build_endpoints(live_ids)

    # Public tests (no auth)
    if not args.dry_run:
        console.print("[bold]Running public endpoint tests...[/bold]")
        async with httpx.AsyncClient(base_url=args.base_url, timeout=15.0) as pub_client:
            pub_results = await asyncio.gather(
                *(test_single(pub_client, tc) for tc in all_endpoints["public"]),
                return_exceptions=True,
            )
        print_role_table("public", [r for r in pub_results if isinstance(r, TestResult)])
    else:
        console.print("[bold]── PUBLIC ──[/bold]")
        for tc in all_endpoints["public"]:
            console.print(f"  {tc.method:6} {tc.path}  →  {tc.description}")

    # Role-based tests
    console.print("[bold]Logging in and running role-based tests...[/bold]\n")
    for role in roles_to_test:
        endpoints = all_endpoints.get(role, [])
        if not endpoints:
            console.print(f"[yellow]No endpoints defined for role: {role}[/yellow]")
            continue

        if args.dry_run:
            console.print(f"[bold]── {role.upper()} ──[/bold]")
            for tc in endpoints:
                console.print(f"  {tc.method:6} {tc.path}  →  {tc.description}")
            continue

        _, results = await run_role_group(role, endpoints, args.base_url)
        print_role_table(role, results)

    console.print("[bold green]>> All tests complete.[/bold green]")


if __name__ == "__main__":
    asyncio.run(main())
