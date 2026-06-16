# 🌱 Carbon Footprint Awareness Platform
## Google Antigravity Master Prompt

---

## 🎯 PLATFORM VISION

Build a **Carbon Footprint Awareness & Action Platform** — a data-driven, AI-powered web application
that enables individuals and organizations to track, analyze, visualize, and reduce their carbon
footprint using exclusively Google services and technologies.

The platform must be production-grade: accessible, secure, testable, and maintainable by a
team over time. Every architectural and code decision should be justifiable in a design review.

---

## 🛠️ GOOGLE TECHNOLOGY STACK (Mandatory)

### Frontend
- **Angular** (latest stable) with strict TypeScript
- **Angular Material** (MDC-based components only) for accessible UI
- **Google Fonts**: Inter (body), Google Sans Display (headings)
- **Material Symbols** (outlined) for all iconography

### Backend & APIs
- **Firebase** (primary backend):
  - Firestore — real-time carbon data storage
  - Firebase Authentication — Google Sign-In + email/password
  - Firebase Hosting — CDN-deployed frontend
  - Cloud Functions (Node.js 20) — all server-side logic
  - Firebase App Check — anti-abuse/bot protection
- **Google Maps JavaScript API** — regional emissions heatmaps
- **Google Charts API** — all data visualizations (no third-party chart libs)

### AI & Machine Learning
- **Vertex AI Gemini 1.5 Pro** — personalized reduction recommendations
- **Vertex AI AutoML Tables** — emissions prediction from user patterns
- **Natural Language API** — analyze unstructured user notes/activity logs
- **Google Cloud AI Platform** — model training pipeline orchestration

### Data & Analytics
- **BigQuery** — aggregate anonymized emissions analytics
- **Google Analytics 4 (GA4)** — user behavior and funnel analytics
- **Looker Studio** — embedded admin/sustainability dashboards
- **Cloud Pub/Sub** — real-time event streaming for live dashboards

### Infrastructure & DevOps
- **Google Cloud Run** — containerized Cloud Functions (stateless, auto-scaling)
- **Cloud Build** — CI/CD pipelines
- **Artifact Registry** — container image storage
- **Cloud Armor** — WAF and DDoS protection
- **Secret Manager** — API keys and credentials (never in code)
- **Cloud Monitoring + Cloud Logging** — observability stack
- **Cloud IAM** — fine-grained access control

---

## 📋 CORE FEATURES TO BUILD

### Feature 1: Carbon Footprint Calculator
- Multi-step form: Transport → Home Energy → Diet → Shopping → Travel
- Each step saves to Firestore in real-time (autosave on field blur)
- Emission factors sourced from IPCC/EPA constants stored in Firestore
- Results screen: total CO₂e/year, category breakdown, global percentile
- Google Charts donut + bar visualizations for breakdown

### Feature 2: Personal Dashboard
- Weekly/monthly/yearly trend lines (Google Charts LineChart)
- Goal-setting: set a % reduction target with milestone tracking
- Streak tracker: consecutive days of data entry
- Google Maps heatmap showing regional average vs user average
- Real-time updates via Firestore `onSnapshot` listeners

### Feature 3: AI Reduction Advisor (Gemini-powered)
- Vertex AI Gemini 1.5 Pro analyzes user's Firestore profile
- Generates 5 ranked, personalized reduction actions with impact estimates
- Explains reasoning in plain language (not generic tips)
- User can accept/reject recommendations; feedback trains the model
- Prompt structure: include user's top 3 emission categories, lifestyle data, and local climate context

### Feature 4: Community Leaderboard & Challenges
- Monthly challenges (e.g., "No-Fly February") with Firestore leaderboards
- Team/group feature: create org/household groups
- Anonymized — display display names, never personal data publicly
- Badge system stored in Firestore subcollections

### Feature 5: Offset Marketplace (Read-Only MVP)
- Curated list of verified offset projects fetched from Firestore
- Filter by type (reforestation, renewable energy, ocean carbon)
- Google Maps pins for project locations
- Links to third-party verification (Gold Standard, Verra)

### Feature 6: Admin & Analytics Dashboard
- Looker Studio embedded report (iFrame with auth token)
- BigQuery-backed aggregate stats: total platform CO₂ tracked, avg reduction %
- Cloud Monitoring SLO dashboard link

---

## 🏗️ ARCHITECTURE REQUIREMENTS

### Data Model (Firestore)

```
/users/{uid}
  displayName, email, createdAt, region, goals{}

/users/{uid}/entries/{entryId}
  date, transport{}, energy{}, diet{}, shopping{}, travel{}
  totalCO2e, calculatedAt

/users/{uid}/recommendations/{recId}
  source: "gemini", actions[], generatedAt, acceptedActions[]

/challenges/{challengeId}
  title, startDate, endDate, type, targetReduction

/challenges/{challengeId}/participants/{uid}
  joinedAt, currentReduction, badgesEarned[]

/offsets/{offsetId}
  name, type, location{lat,lng}, pricePerTon, verificationBody, url
```

### Security Rules (Firestore)
- Users can only read/write their own `/users/{uid}/**` subcollection
- `/challenges` and `/offsets` are public read, admin write only
- All writes validated: required fields, type checks, range limits on CO₂ values
- App Check enforced on all Firestore and Cloud Functions calls

### Cloud Functions Architecture
- `calculateFootprint(entryId)` — triggered by Firestore write, validates + recalculates
- `generateRecommendations(uid)` — callable function, invokes Vertex AI Gemini
- `aggregateToBigQuery` — scheduled function (daily), anonymizes + pushes to BigQuery
- `onUserDelete` — Auth trigger, deletes all user Firestore data (GDPR)

---

## 💻 CODE QUALITY STANDARDS

### TypeScript
- `strict: true` in tsconfig — no `any` types, no type assertions without justification
- All Firestore documents have corresponding TypeScript interfaces in `src/models/`
- All Cloud Functions inputs/outputs typed with Zod schemas for runtime validation
- ESLint with `@angular-eslint` + `@typescript-eslint/recommended` ruleset
- Prettier for formatting; enforced in CI

### Angular Architecture
- Feature modules with lazy loading (each major feature = its own module)
- Smart/Dumb component pattern: containers handle data, presentational components are pure
- All HTTP/Firestore calls in injectable Services, never in components
- `OnPush` change detection on all components
- All observables unsubscribed via `takeUntilDestroyed()` (Angular 16+)
- Angular Signals for local UI state where appropriate

### Naming Conventions
- Services: `carbon-calculator.service.ts`
- Components: `footprint-dashboard.component.ts`
- Models: `carbon-entry.model.ts`
- Cloud Functions: `camelCase` exported function names
- Firestore collections: `camelCase`, documents: `uuid v4` via `crypto.randomUUID()`

---

## 🔒 SECURITY REQUIREMENTS

### Authentication & Authorization
- Firebase Auth with Google Sign-In as primary provider
- Email/password as secondary; enforce email verification before dashboard access
- Firebase App Check with reCAPTCHA v3 (web) — required on all Firestore + Functions calls
- Session management: Firebase ID tokens refreshed automatically; no custom session handling

### Data Protection
- All Firestore Security Rules peer-reviewed and unit-tested with `@firebase/rules-unit-testing`
- PII fields (email, displayName) stored only in `/users/{uid}` — never duplicated in subcollections
- BigQuery exports: hash `uid` with SHA-256 before export; no email or name fields
- Secret Manager for all API keys; accessed via ADC in Cloud Functions
- Cloud Armor WAF on the Firebase Hosting CDN origin

### Input Validation
- All Cloud Functions validate inputs with Zod before processing
- Firestore Security Rules enforce field-level type and range constraints
- Angular Reactive Forms with built-in validators + custom validators for CO₂ ranges
- Sanitize all user-generated text with DOMPurify before rendering

### Compliance
- GDPR: `onUserDelete` Cloud Function deletes all user data within 24 hours
- Cookie consent banner using Google Consent Mode v2 before GA4 initializes
- Privacy policy and data retention policy linked from onboarding flow

---

## ⚡ PERFORMANCE & EFFICIENCY REQUIREMENTS

### Frontend Performance
- Lighthouse score targets: Performance ≥ 90, Accessibility 100, Best Practices ≥ 95, SEO ≥ 90
- Angular lazy-loaded routes; initial bundle < 150KB gzipped
- All Google Charts loaded lazily (dynamic import on route activation)
- Images: WebP format, `srcset` for responsive sizes, `loading="lazy"` on below-fold images
- Service Worker (Angular PWA) for offline support and asset caching

### Firestore Efficiency
- Composite indexes defined in `firestore.indexes.json` for all multi-field queries
- Paginate all list queries (max 20 documents per page using `startAfter`)
- Use `select()` projections to fetch only needed fields in list views
- Batch writes for bulk operations; never loop individual `set()` calls
- Real-time listeners limited to active dashboard view; unsubscribe on route leave

### Cloud Functions
- Cold start mitigation: minimum 1 instance for `generateRecommendations`
- All functions timeout set appropriately (Calculator: 30s, Gemini: 120s)
- Use Firebase Extensions where available before writing custom functions
- BigQuery streaming inserts batched via Pub/Sub; never per-event inserts

---

## 🧪 TESTING REQUIREMENTS

### Unit Testing (Angular)
- Jest as test runner (replace Karma)
- Test coverage target: ≥ 80% lines for Services and Utils
- All Services tested with mock Firestore using `jest.mock`
- All Pipes and utility functions: 100% branch coverage
- Run: `ng test --coverage`

### Component Testing
- Angular Testing Library (`@testing-library/angular`) for component tests
- Test user interactions, not implementation details
- Accessibility tested in unit tests using `jest-axe`
- All forms: test validation states, error messages, submit behavior

### Firestore Security Rules Testing
- `@firebase/rules-unit-testing` for all security rules
- Test matrix: unauthenticated, authenticated-own, authenticated-other, admin
- Run in CI against local Firestore emulator
- 100% rule coverage required

### Cloud Functions Testing
- Jest unit tests for all function logic
- Integration tests using Firebase Emulator Suite (Auth + Firestore + Functions)
- Mock Vertex AI responses for Gemini tests
- `firebase emulators:exec --only functions,firestore "jest --testPathPattern=integration"`

### E2E Testing
- Playwright for E2E on deployed preview URLs (Cloud Build triggers)
- Critical paths covered: Sign-up → Calculator → Dashboard → Recommendations
- Accessibility E2E: `@axe-core/playwright` on all critical pages
- Run against Firebase Hosting preview channels

### CI Pipeline (Cloud Build)
```yaml
steps:
  - lint (ESLint + Prettier check)
  - unit-test (Jest with coverage gate ≥ 80%)
  - security-rules-test (Firestore emulator)
  - functions-test (Functions emulator)
  - build (ng build --configuration=production)
  - e2e (Playwright on preview channel)
  - deploy (Firebase Hosting + Cloud Functions) — main branch only
```

---

## ♿ ACCESSIBILITY REQUIREMENTS

### WCAG 2.1 AA Compliance (Mandatory)
- Color contrast: ≥ 4.5:1 for body text, ≥ 3:1 for large text and UI components
- All interactive elements keyboard-navigable with visible focus indicators
- No keyboard traps; logical tab order throughout
- Skip-to-content link as first focusable element on each page

### Semantic HTML & ARIA
- Angular Material components used correctly — their built-in ARIA is sufficient; do not add redundant ARIA
- Custom components: `role`, `aria-label`, `aria-describedby` where MDC components are not used
- All form fields: `<label>` associated via `for`/`id` or `aria-labelledby`
- Error messages linked to fields via `aria-describedby`
- Google Charts: provide data tables as accessible alternatives (hidden visually, available to screen readers)

### Screen Reader Support
- Live regions (`aria-live="polite"`) for dynamic content: calculation results, AI recommendations loading
- All loading states announced: spinners have `role="status"` and descriptive text
- Modals/dialogs: focus trap on open, return focus to trigger on close (Angular CDK `FocusTrap`)

### Motion & Sensory
- `prefers-reduced-motion` media query respected; disable transitions/animations when set
- No content conveyed by color alone; always pair with text or icon
- No flashing content above 3Hz

### Internationalisation (i18n Ready)
- All user-facing strings extracted to Angular i18n `$localize` tags from day one
- Date/number formatting via Angular's `DatePipe` and `DecimalPipe` (locale-aware)
- RTL layout support: use Angular Material's built-in RTL support

---

## 📁 PROJECT STRUCTURE

```
carbon-platform/
├── .cloud-build/
│   └── cloudbuild.yaml
├── frontend/                          # Angular app
│   ├── src/
│   │   ├── app/
│   │   │   ├── core/                  # Auth, interceptors, guards
│   │   │   ├── shared/                # Shared components, pipes, directives
│   │   │   ├── features/
│   │   │   │   ├── calculator/
│   │   │   │   ├── dashboard/
│   │   │   │   ├── advisor/
│   │   │   │   ├── community/
│   │   │   │   └── offsets/
│   │   │   └── models/                # TypeScript interfaces for Firestore docs
│   │   ├── environments/
│   │   └── assets/
│   ├── firebase.json
│   ├── firestore.rules
│   ├── firestore.indexes.json
│   └── tsconfig.json (strict: true)
├── functions/                         # Cloud Functions
│   ├── src/
│   │   ├── calculator/
│   │   ├── recommendations/           # Vertex AI Gemini integration
│   │   ├── bigquery/
│   │   └── auth/
│   ├── schemas/                       # Zod schemas
│   └── test/
│       ├── unit/
│       └── integration/
└── terraform/                         # Cloud IAM, Armor, BigQuery schemas
```

---

## 🚀 IMPLEMENTATION PHASES

### Phase 1 — Foundation (Week 1–2)
Set up Firebase project, Angular scaffold with strict TS, auth flow (Google Sign-In),
Firestore security rules with tests, Cloud Build CI pipeline, App Check.
Deliverable: Authenticated shell app deployed to Firebase Hosting preview channel.

### Phase 2 — Core Calculator (Week 3–4)
Multi-step carbon calculator form, Firestore data model, calculateFootprint Cloud Function,
Google Charts breakdown visualizations.
Deliverable: End-to-end: user enters data → sees CO₂e result with chart.

### Phase 3 — Dashboard & AI (Week 5–6)
Personal trend dashboard with Google Charts, Vertex AI Gemini recommendation function,
AI Advisor UI with accept/reject feedback loop.
Deliverable: Dashboard with live Firestore data + AI-generated recommendations.

### Phase 4 — Community & Offsets (Week 7–8)
Challenges, leaderboard, groups, offset marketplace with Google Maps pins.
Deliverable: Community features live, offsets browseable.

### Phase 5 — Analytics & Polish (Week 9–10)
BigQuery pipeline, Looker Studio dashboard, GA4 integration with Consent Mode v2,
full Playwright E2E suite, Lighthouse audit pass, accessibility audit.
Deliverable: Production-ready, all quality gates passing.

---

## ✅ DEFINITION OF DONE (Per Feature)

A feature is complete only when ALL of the following are true:

- [ ] TypeScript strict mode: zero errors, zero `any`
- [ ] ESLint: zero warnings
- [ ] Unit test coverage ≥ 80% for services/utils
- [ ] Firestore security rules tested for the feature's collections
- [ ] Accessibility: `jest-axe` passes, keyboard navigation works, ARIA correct
- [ ] Lighthouse Performance ≥ 90 on preview deploy
- [ ] No API keys in source code (Secret Manager or environment variables only)
- [ ] Error states handled: loading, empty, error UI shown to user
- [ ] Responsive: tested at 375px, 768px, 1280px widths
- [ ] PR reviewed by at least one team member
- [ ] Merged to `main` only after CI pipeline passes (all steps green)

---

## 🔑 KEY CONSTRAINTS

1. **Google-only stack** — no AWS, Azure, npm packages that call non-Google cloud APIs
2. **No API keys in frontend code** — all sensitive calls proxied through Cloud Functions
3. **Firebase Emulator Suite** must work locally for full dev loop without cloud costs
4. **Accessibility is non-negotiable** — `axe` failures block the CI merge
5. **No direct BigQuery writes from frontend** — always via Cloud Functions
6. **Gemini prompts must be server-side** — never expose prompt templates to the client
7. **All Firestore queries must have corresponding indexes** declared in `firestore.indexes.json`
