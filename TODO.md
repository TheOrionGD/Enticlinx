# Landing Page Error Clearing - Approved Plan (Docker Flow)

## Current Status: Identified TS Errors via Linter
Progress: 5/6 ✅ (Fixed all dynamic className template literals in Features, Security, HowItWorks. Implemented scroll progress. Fixed imports/TS errors in LandingPage. Navbar cn added.)

### 1. [ ] Fix FeaturesSection.tsx
- Resolve runtime JS error: invalid template literal in dynamic className
- Use clsx + tailwind-merge for safe gradient classes per feature.color

### 2. [ ] Implement LandingPage.tsx scroll progress bar
- Add useEffect scroll listener
- Animate progress div scale-x based on scrollY / document.height

### 3. [ ] Audit & Fix Remaining Landing Components
- Read/fix SecuritySection.tsx, FinalCTA.tsx, HowItWorks.tsx, ArchitectureHighlight.tsx, WhyEntityEase.tsx
- Check for similar template literal issues, missing deps, invalid classes

### 4. [ ] Update Frontend/TODO.md
- Mark original landing implementation complete
- Add verification notes

### 5. [ ] Lint & Type Check
- cd Frontend && npm run lint
- Fix any TS errors discovered

### 6. [ ] Docker Build & Test
- docker-compose up --build (per docker-compose.yml)
- Verify landing page at exposed port
- Test responsiveness, animations, CTAs

**Notes:** 
- Using Docker as requested for consistent testing
- Focus on confirmed JS error first
- Tailwind v4 theme confirmed working via index.css @theme vars

