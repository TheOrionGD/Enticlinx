# File Tree: EntityEase

**Generated:** 3/25/2026, 2:05:56 AM
**Root Path:** `e:\PROJECTS\EntityEase`

```
├── 📁 .claude
│   ├── 📁 agents
│   │   └── 📁 kfc
│   │       ├── 📝 spec-design.md
│   │       ├── 📝 spec-impl.md
│   │       ├── 📝 spec-judge.md
│   │       ├── 📝 spec-requirements.md
│   │       ├── 📝 spec-system-prompt-loader.md
│   │       ├── 📝 spec-tasks.md
│   │       └── 📝 spec-test.md
│   ├── 📁 settings
│   │   └── ⚙️ kfc-settings.json
│   ├── 📁 specs
│   └── 📁 system-prompts
│       └── 📝 spec-workflow-starter.md
├── 📁 Backend
│   ├── 📁 ML_core
│   │   ├── 🐍 __init__.py
│   │   ├── 🐍 han_model.py
│   │   ├── 🐍 han_preprocessor.py
│   │   ├── 🐍 han_service.py
│   │   ├── 🐍 icd_engine.py
│   │   └── 🐍 icd_semantic_engine.py
│   ├── 📁 core
│   │   ├── 🐍 config.py
│   │   ├── 🐍 env.py
│   │   ├── 🐍 exceptions.py
│   │   ├── 🐍 response.py
│   │   ├── 🐍 roles.py
│   │   └── 🐍 security.py
│   ├── 📁 database
│   │   ├── 🐍 indexes.py
│   │   └── 🐍 mongodb.py
│   ├── 📁 docs
│   ├── 📁 middleware
│   │   ├── 🐍 auth_middleware.py
│   │   ├── 🐍 error_handler.py
│   │   ├── 🐍 rate_limiter.py
│   │   ├── 🐍 request_id.py
│   │   └── 🐍 websocket_auth.py
│   ├── 📁 models
│   │   ├── 🐍 extraction.py
│   │   ├── 🐍 extraction_schema.py
│   │   ├── 🐍 job.py
│   │   ├── 🐍 note.py
│   │   ├── 🐍 schemas.py
│   │   └── 🐍 user.py
│   ├── 📁 routes
│   │   ├── 🐍 admin.py
│   │   ├── 🐍 analytics.py
│   │   ├── 🐍 audit.py
│   │   ├── 🐍 auth.py
│   │   ├── 🐍 chat.py
│   │   ├── 🐍 dashboard.py
│   │   ├── 🐍 extraction.py
│   │   ├── 🐍 health.py
│   │   ├── 🐍 icd.py
│   │   ├── 🐍 jobs.py
│   │   ├── 🐍 notes.py
│   │   └── 🐍 ws.py
│   ├── 📁 services
│   │   ├── 🐍 ai_chat_service.py
│   │   ├── 🐍 ai_pipeline.py
│   │   ├── 🐍 analytics_service.py
│   │   ├── 🐍 audit_service.py
│   │   ├── 🐍 dashboard_service.py
│   │   ├── 🐍 extraction_service.py
│   │   ├── 🐍 gemini_service.py
│   │   ├── 🐍 icd_service.py
│   │   ├── 🐍 job_service.py
│   │   ├── 🐍 llm_cache_service.py
│   │   ├── 🐍 llm_extraction_service.py
│   │   ├── 🐍 note_service.py
│   │   ├── 🐍 rate_limiter_service.py
│   │   ├── 🐍 static_data_service.py
│   │   └── 🐍 user_service.py
│   ├── 📁 tests
│   │   ├── 🐍 conftest.py
│   │   ├── 🐍 test_app_fixture.py
│   │   ├── 🐍 test_auth.py
│   │   ├── 🐍 test_auth_comprehensive.py
│   │   ├── 🐍 test_extraction.py
│   │   ├── 🐍 test_extraction_fixed.py
│   │   ├── 🐍 test_extraction_pipeline.py
│   │   ├── 🐍 test_icd_mapping.py
│   │   ├── 🐍 test_integration_api.py
│   │   ├── 🐍 test_integration_api_fixed.py
│   │   ├── 🐍 test_jobs_flow.py
│   │   ├── 🐍 test_notes.py
│   │   ├── 🐍 test_roles.py
│   │   ├── 🐍 test_roles_fixed.py
│   │   ├── 🐍 test_websocket_auth.py
│   │   └── 🐍 verify_chat_usage.py
│   ├── 📁 utils
│   │   ├── 🐍 firebase_auth.py
│   │   ├── 🐍 fix_roles.py
│   │   ├── 🐍 logger.py
│   │   ├── 🐍 metrics.py
│   │   ├── 🐍 seeder.py
│   │   ├── 🐍 test_token_generator.py
│   │   └── 🐍 validators.py
│   ├── 📁 worker
│   │   ├── 🐍 celery_app.py
│   │   └── 🐍 tasks.py
│   ├── 📁 ws
│   │   ├── 📝 README.md
│   │   ├── 🐍 __init__.py
│   │   ├── 🐍 admin.py
│   │   ├── 🐍 auditor.py
│   │   ├── 🐍 clinician.py
│   │   └── 🐍 example_integration.py
│   ├── 📝 CHECKLIST_BACKEND_FIXES.md
│   ├── 🐳 Dockerfile
│   ├── 📝 FIREBASE_AUTH_TESTING_GUIDE.md
│   ├── 📝 TODO.md
│   ├── 🐍 __init__.py
│   ├── 🐍 api_tester.py
│   ├── 🐍 debug_auth.py
│   ├── 📄 dtcjdtu.txt
│   ├── 📄 icd11_codes.csv
│   ├── 🐍 main.py
│   ├── 🐍 modeltest.py
│   ├── ⚙️ pyproject.toml
│   ├── 📄 pytest_full_report.txt
│   ├── 📄 requirements.txt
│   ├── 🐍 seed_and_verify.py
│   ├── 🐍 test.py
│   └── 📄 test_resulfdts.txt
├── 📁 Docs
│   ├── 📝 FORENSIC_AUDIT_REPORT.md
│   ├── 📝 README.md
│   └── 📝 structure.md
├── 📁 Frontend
│   ├── 📁 src
│   │   ├── 📁 api
│   │   │   ├── 📄 auditApi.ts
│   │   │   ├── 📄 authApi.ts
│   │   │   ├── 📄 chatApi.ts
│   │   │   ├── 📄 client.ts
│   │   │   ├── 📄 dashboardApi.ts
│   │   │   ├── 📄 extractionApi.ts
│   │   │   ├── 📄 icdApi.ts
│   │   │   ├── 📄 index.ts
│   │   │   ├── 📄 notesApi.ts
│   │   │   └── 📄 usersApi.ts
│   │   ├── 📁 components
│   │   │   ├── 📁 analytics
│   │   │   │   ├── 📄 DepartmentBottleneckMap.tsx
│   │   │   │   └── 📄 ExtractedEntitiesChart.tsx
│   │   │   ├── 📁 auditor
│   │   │   │   └── 📄 QualityGatewaySettings.tsx
│   │   │   ├── 📁 chat
│   │   │   │   ├── 📄 AIChatPanel.tsx
│   │   │   │   ├── 📄 SplitChatInterface.tsx
│   │   │   │   └── 📄 UserChatPanel.tsx
│   │   │   ├── 📁 clinical
│   │   │   │   └── 📄 InsightPanel.tsx
│   │   │   ├── 📁 collaboration
│   │   │   │   ├── 📄 LivePresence.tsx
│   │   │   │   └── 📄 NoteComments.tsx
│   │   │   ├── 📁 dashboard
│   │   │   │   ├── 📄 AdminDashboardView.tsx
│   │   │   │   ├── 📄 AuditorDashboardView.tsx
│   │   │   │   ├── 📄 ClinicianDashboardView.tsx
│   │   │   │   └── 📄 TimelineItem.ts
│   │   │   ├── 📁 entity
│   │   │   │   ├── 📄 ConfidenceMeter.tsx
│   │   │   │   ├── 📄 EntityHighlighter.tsx
│   │   │   │   └── 📄 ExplainabilityPanel.tsx
│   │   │   ├── 📁 landing
│   │   │   │   ├── 📄 ArchitectureHighlight.tsx
│   │   │   │   ├── 📄 FeaturesSection.tsx
│   │   │   │   ├── 📄 FinalCTA.tsx
│   │   │   │   ├── 📄 HeroSection.tsx
│   │   │   │   ├── 📄 HowItWorks.tsx
│   │   │   │   ├── 📄 LivePreview.tsx
│   │   │   │   ├── 📄 SecuritySection.tsx
│   │   │   │   ├── 📄 TestimonialSection.tsx
│   │   │   │   ├── 📄 WhyEntityEase.tsx
│   │   │   │   └── 📄 index.ts
│   │   │   ├── 📁 layout
│   │   │   │   ├── 📄 LandingFooter.tsx
│   │   │   │   ├── 📄 LandingNavbar.tsx
│   │   │   │   ├── 📄 ProtectedRoute.tsx
│   │   │   │   ├── 📄 RoleGuard.tsx
│   │   │   │   ├── 📄 Sidebar.tsx
│   │   │   │   └── 📄 Topbar.tsx
│   │   │   ├── 📁 quick-chat
│   │   │   │   ├── 📄 QuickChatContainer.tsx
│   │   │   │   ├── 📄 QuickChatPanel.tsx
│   │   │   │   ├── 📄 QuickChatToggle.tsx
│   │   │   │   ├── 📄 SplitQuickChatPanel.tsx
│   │   │   │   └── 📄 index.ts
│   │   │   ├── 📁 security
│   │   │   │   └── 📄 PhiToggle.tsx
│   │   │   └── 📁 ui
│   │   │       ├── 📄 Badge.tsx
│   │   │       ├── 📄 Button.tsx
│   │   │       ├── 📄 Card.tsx
│   │   │       ├── 📄 Chart.tsx
│   │   │       ├── 📄 DataTable.tsx
│   │   │       ├── 📄 EmptyState.tsx
│   │   │       ├── 📄 ErrorBoundary.tsx
│   │   │       ├── 📄 Input.tsx
│   │   │       ├── 📄 Spinner.tsx
│   │   │       ├── 📄 Timeline.tsx
│   │   │       └── 📄 Toast.tsx
│   │   ├── 📁 config
│   │   │   ├── 📄 constants.ts
│   │   │   ├── 📄 env.ts
│   │   │   └── 📄 firebase.ts
│   │   ├── 📁 contexts
│   │   │   └── 📄 WebSocketContext.tsx
│   │   ├── 📁 e2e
│   │   │   └── 📄 extraction-workflow.spec.ts
│   │   ├── 📁 hooks
│   │   │   └── 📄 useWebSocket.ts
│   │   ├── 📁 lib
│   │   │   └── 📄 utils.ts
│   │   ├── 📁 pages
│   │   │   ├── 📁 admin
│   │   │   │   ├── 📄 AdminDashboard.tsx
│   │   │   │   ├── 📄 AuditLogs.tsx
│   │   │   │   ├── 📄 ReportsAnalytics.tsx
│   │   │   │   ├── 📄 Settings.tsx
│   │   │   │   ├── 📄 SystemMonitoring.tsx
│   │   │   │   └── 📄 UserManagement.tsx
│   │   │   ├── 📁 auditor
│   │   │   │   ├── 📄 AuditReports.tsx
│   │   │   │   ├── 📄 AuditorDashboard.tsx
│   │   │   │   ├── 📄 ExtractionReview.tsx
│   │   │   │   ├── 📄 FlaggedCases.tsx
│   │   │   │   └── 📄 ReviewQueue.tsx
│   │   │   ├── 📁 clinician
│   │   │   │   ├── 📄 ClinicianDashboard.tsx
│   │   │   │   ├── 📄 MyNotes.tsx
│   │   │   │   └── 📄 Profile.tsx
│   │   │   ├── 📁 store
│   │   │   ├── 📄 Admin.tsx
│   │   │   ├── 📄 Chat.tsx
│   │   │   ├── 📄 Dashboard.tsx
│   │   │   ├── 📄 ICDBrowser.tsx
│   │   │   ├── 📄 LandingPage.tsx
│   │   │   ├── 📄 Login.tsx
│   │   │   ├── 📄 NewNote.tsx
│   │   │   └── 📄 NoteDetails.tsx
│   │   ├── 📁 router
│   │   │   └── 📄 index.tsx
│   │   ├── 📁 services
│   │   │   └── 📄 axios.ts
│   │   ├── 📁 store
│   │   │   ├── 📄 auditStore.ts
│   │   │   ├── 📄 authStore.ts
│   │   │   ├── 📄 dashboardStore.ts
│   │   │   ├── 📄 noteStore.ts
│   │   │   ├── 📄 quickChatStore.ts
│   │   │   └── 📄 toastStore.ts
│   │   ├── 📁 test
│   │   │   ├── 📄 Login.test.tsx
│   │   │   ├── 📄 NewNote.test.tsx
│   │   │   └── 📄 setup.ts
│   │   ├── 📁 types
│   │   │   ├── 📄 api.types.ts
│   │   │   ├── 📄 entity.types.ts
│   │   │   ├── 📄 index.ts
│   │   │   └── 📄 user.types.ts
│   │   ├── 📁 utils
│   │   │   ├── 📄 index.ts
│   │   │   └── 📄 statusMapper.ts
│   │   ├── 📁 views
│   │   │   └── 📄 AdminDashboardView.jsx
│   │   └── 🎨 index.css
│   ├── 📄 App.tsx
│   ├── 🐳 Dockerfile
│   ├── 📄 LICENSE
│   ├── 🎨 index.css
│   ├── 🌐 index.html
│   ├── 📄 main.tsx
│   ├── ⚙️ metadata.json
│   ├── ⚙️ package-lock.json
│   ├── ⚙️ package.json
│   ├── 📄 playwright.config.ts
│   ├── 📄 structure.txt
│   ├── ⚙️ tsconfig.json
│   ├── 📄 vite.config.ts
│   └── 📄 vitest.config.ts
├── 📁 monitoring
│   └── ⚙️ prometheus.yml
├── 📁 plans
│   └── 📝 quick-chat-architecture.md
├── ⚙️ .gitignore
├── ⚙️ .pyre_configuration
├── ⚙️ docker-compose.yml
├── ⚙️ package-lock.json
├── ⚙️ pyrightconfig.json
├── ⚙️ pytest.ini
└── 📄 test_resulfdts.txt
```

---
*Generated by FileTree Pro Extension*