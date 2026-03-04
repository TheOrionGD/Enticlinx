# File Tree: EntityEase
**Root Path:** `e:\PROJECTS\EntityEase`

```
├── 📁 Backend
│   ├── 📁 core
│   │   ├── 🐍 config.py
│   │   ├── 🐍 exceptions.py
│   │   ├── 🐍 response.py
│   │   ├── 🐍 roles.py
│   │   └── 🐍 security.py
│   ├── 📁 database
│   │   ├── 🐍 indexes.py
│   │   └── 🐍 mongodb.py
│   ├── 📁 middleware
│   │   ├── 🐍 auth_middleware.py
│   │   ├── 🐍 error_handler.py
│   │   ├── 🐍 rate_limiter.py
│   │   └── 🐍 request_id.py
│   ├── 📁 models
│   │   ├── 🐍 extraction.py
│   │   ├── 🐍 job.py
│   │   ├── 🐍 note.py
│   │   ├── 🐍 schemas.py
│   │   └── 🐍 user.py
│   ├── 📁 routes
│   │   ├── 🐍 admin.py
│   │   ├── 🐍 auth.py
│   │   ├── 🐍 dashboard.py
│   │   ├── 🐍 extraction.py
│   │   ├── 🐍 health.py
│   │   └── 🐍 notes.py
│   ├── 📁 services
│   │   ├── 🐍 audit_service.py
│   │   ├── 🐍 dashboard_service.py
│   │   ├── 🐍 extraction_service.py
│   │   ├── 🐍 gemini_service.py
│   │   ├── 🐍 note_service.py
│   │   └── 🐍 user_service.py
│   ├── 📁 tests
│   │   ├── 🐍 conftest.py
│   │   ├── 🐍 test_auth.py
│   │   ├── 🐍 test_extraction.py
│   │   ├── 🐍 test_notes.py
│   │   └── 🐍 test_roles.py
│   ├── 📁 utils
│   │   ├── 🐍 logger.py
│   │   ├── 🐍 metrics.py
│   │   └── 🐍 validators.py
│   ├── 📁 worker
│   │   ├── 🐍 celery_app.py
│   │   └── 🐍 tasks.py
│   ├── ⚙️ .env.example
│   ├── 🐳 Dockerfile
│   ├── ⚙️ firebase-credentials.json
│   ├── 🐍 main.py
│   └── 📄 requirements.txt
├── 📁 Docs
│   ├── 📝 Phase 0.md
│   ├── 📝 Phase 1.md
│   ├── 📝 Phase 2.md
│   ├── 📝 Phase 3.md
│   ├── 📝 Phase 4.md
│   ├── 📝 Project Report.md
│   ├── 📝 README.md
│   └── 📝 System Phases.md
├── 📁 Frontend
│   ├── 📁 src
│   │   ├── 📁 components
│   │   │   ├── 📁 entity
│   │   │   │   ├── 📄 ConfidenceMeter.tsx
│   │   │   │   ├── 📄 EntityHighlighter.tsx
│   │   │   │   └── 📄 ExplainabilityPanel.tsx
│   │   │   ├── 📁 layout
│   │   │   │   ├── 📄 ProtectedRoute.tsx
│   │   │   │   ├── 📄 RoleGuard.tsx
│   │   │   │   ├── 📄 Sidebar.tsx
│   │   │   │   └── 📄 Topbar.tsx
│   │   │   └── 📁 ui
│   │   │       ├── 📄 Badge.tsx
│   │   │       ├── 📄 Button.tsx
│   │   │       ├── 📄 Card.tsx
│   │   │       ├── 📄 EmptyState.tsx
│   │   │       ├── 📄 Input.tsx
│   │   │       └── 📄 Spinner.tsx
│   │   ├── 📁 config
│   │   │   └── 📄 constants.ts
│   │   ├── 📁 lib
│   │   │   └── 📄 utils.ts
│   │   ├── 📁 mocks
│   │   │   ├── 📄 api.ts
│   │   │   └── 📄 mockData.ts
│   │   ├── 📁 pages
│   │   │   ├── 📄 Admin.tsx
│   │   │   ├── 📄 Dashboard.tsx
│   │   │   ├── 📄 ICDBrowser.tsx
│   │   │   ├── 📄 Login.tsx
│   │   │   ├── 📄 NewNote.tsx
│   │   │   └── 📄 NoteDetails.tsx
│   │   ├── 📁 router
│   │   │   └── 📄 index.tsx
│   │   ├── 📁 services
│   │   │   └── 📄 axios.ts
│   │   ├── 📁 store
│   │   │   ├── 📄 authStore.ts
│   │   │   └── 📄 noteStore.ts
│   │   └── 📁 types
│   │       ├── 📄 api.types.ts
│   │       ├── 📄 entity.types.ts
│   │       ├── 📄 index.ts
│   │       └── 📄 user.types.ts
│   ├── ⚙️ .env.example
│   ├── ⚙️ .gitignore
│   ├── 📄 App.tsx
│   ├── 📄 LICENSE
│   ├── 📝 TechStack.md
│   ├── 🎨 index.css
│   ├── 🌐 index.html
│   ├── 📄 main.tsx
│   ├── ⚙️ metadata.json
│   ├── ⚙️ package-lock.json
│   ├── ⚙️ package.json
│   ├── 📄 structure.txt
│   ├── ⚙️ tsconfig.json
│   └── 📄 vite.config.ts
└── ⚙️ docker-compose.yml
```
