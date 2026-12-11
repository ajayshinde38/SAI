# SAI / Kaal Quant — Phase 0 Frontend Discovery & Wiring Map

> Generated in **Phase 0** by inspecting every route, component, service, and stylesheet in `S:\NextArcher\SAI` without altering the visual design.

---

## 1. Detected Stack & How to Run

| Layer | Detected Technology | Version / Details |
|---|---|---|
| Framework | React (plain JavaScript / `.jsx`, **not TypeScript yet**) | `react` `^19.0.0`, `react-dom` `^19.0.0` |
| Router | React Router (`BrowserRouter`, `Routes`, `Route`, `Navigate`) | `react-router-dom` `^7.2.0` |
| State Management | React `useState` / `useEffect` / `useRef` + `localStorage` + React Context (`LocalAuthContext` in `src/context/AuthWrapper.jsx`) | No TanStack Query or Zustand installed yet |
| Styling & Motion | Tailwind CSS v4 (`@tailwindcss/vite`) + global stylesheet (`src/index.css`, 3,373 lines) + `framer-motion` + `lucide-react` + `canvas-confetti` | `tailwindcss` `^4.0.9`, `framer-motion` `^12.4.7`, `lucide-react` `^0.475.0` |
| Build Tool | Vite | `vite` `^6.2.0`, `@vitejs/plugin-react` `^4.3.4` |
| Package Manager | npm (`package-lock.json`) | Node ESM (`"type": "module"`) |
| Auth / DB Clients (current) | `@clerk/clerk-react` (`^5.25.0`) with local modal fallback; `@supabase/supabase-js` (`^2.49.1`) direct browser queries | Clerk inactive without `VITE_CLERK_PUBLISHABLE_KEY` |
| Face / Emotion AI | `@vladmandic/face-api` (`^1.7.14`) | Local models in `public/models/` + CDN fallbacks |
| Audio | Web Audio API (`AudioContext`, `OscillatorNode`, `GainNode`) | `src/services/audioService.js` |
| Markdown | `marked` (`^15.0.7`) | Rendered via `dangerouslySetInnerHTML` without HTML sanitizer |

### How to Run
```bash
npm install
npm run dev       # Vite dev server (http://localhost:5173)
npm run build     # Production build into dist/
npm run preview   # Preview production build
```

---

## 2. Global Chrome, Guards, & Shared Overlays

### 2.1 `SplashScreen` (`src/components/SplashScreen.jsx`, rendered in `src/App.jsx`)
- **Interactive elements**: Full-screen clickable/tappable container (`onClick`, `onTouchEnd`, `role="button"`, auto-dismisses at `2200ms`/`3200ms`).
- **Should do**: Show on initial load, then route based on auth + onboarding status (Part 4.1: unauthenticated → auth/register; authenticated without `onboarding_completed_at` → onboarding; completed → `/chat` or `/scan`).
- **API needed**: `GET /api/v1/me` (after auth check).
- **State needed**: `authLoaded`, `session`, `profile.onboardingCompletedAt`.
- **Missing states**: Auth-loading gate before routing so protected screens don't flash before redirect.

### 2.2 `Navbar` + Slide-out Navigation Drawer (`src/components/Navbar.jsx`)
Hidden on `/twin-chat` and `/chat`. Visible when `user` is truthy or on `/digital-twin` / `/soul-matrix`.
- **Interactive elements**:
  - Brand logo/title click → navigates to `/soul-matrix` (if `user`) or `/scan`.
  - Hamburger menu toggle (`aria-label="Toggle navigation menu"`) → opens/closes right drawer.
  - Drawer Close button (`✕`) & backdrop click → closes drawer.
  - `NAV_ITEMS` buttons:
    - `💬 Chat-SAI` (`/chat`) → currently redirects externally via `window.location.href = getChatAppUrl(...)`. **Needs wiring** to in-app SAI Chat (or confirmed external redirect).
    - `🤖 Chat-TWIN` (`/twin-chat`, `requiresUser: true`) → opens Twin chat if `twin_enabled` & `FEATURE_TWIN=true`, else `/digital-twin` setup.
    - `✨ Act-Scan` (`/scan`)
    - `🔮 Act-Heal Me` (`/healing`)
    - `👤 Edit-Digital Twin` (`/digital-twin`, `requiresUser: true`)
    - `🌌 View-Life on DashBoard` (`/soul-matrix`)
  - `🚪 Sign Out & Reset Session` button → currently clears all `localStorage` and writes a guest object `'Kaal'`. **Should do**: call auth sign-out, clear client query cache, redirect to `/scan` or login.
- **API needed**: `GET /api/v1/me`, `GET /api/v1/twin` (or profile `twin_enabled`).
- **Missing states**: Link/entry to **Settings / Privacy ("What SAI remembers", Export, Delete Account)** and **Methodology / Legal** pages (Part 4.1, 4.10).

### 2.3 `AuthProvider` / `AuthWrapper` (`src/context/AuthWrapper.jsx`) & `ProtectedRoute` (`src/components/ProtectedRoute.jsx`)
- **Interactive elements (LocalAuthProvider fallback modal)**:
  - Close (`X`) button, overlay click.
  - Sign Up mode: First Name, Last Name, Email Address, Password inputs, `Create Account & Unlock Scan` submit button.
  - Sign In mode: Email Address, Password inputs, `Sign In` submit button.
  - `Quick Continue as Demo User (kaal@kaalquant.com)` button (**must be gated behind `USE_MOCK_DATA=true` / non-production**).
  - `Sign In` / `Sign Up` mode-switch links.
- **Current issue**: `ProtectedRoute.jsx` accepts `?email=...&firstName=...` in the URL query string and creates a local authenticated session without verification — **security gap** that must be removed when real JWT auth is active.
- **Should do (Part 4.1)**: Authenticate via Supabase Auth (OTP/magic link + optional password/Google) or Clerk (pending Phase 0 decision), attach `Authorization: Bearer <token>` to every `/api/v1/*` request, handle 401 refresh/sign-out, and enforce onboarding completion guard.

---

## 3. Screen-by-Screen & Interactive Element Wiring Map

### 3.1 `/scan` — Aura Scanner (`src/pages/ScanPage.jsx`)
- **Interactive elements**:
  1. `Enable Webcam` button (overlay) & `Allow Camera Access` button (Camera Modal) + Modal close.
  2. `Rescan Aura` button (after scan completes).
  3. `Sign In` (`AppSignInButton`) / `Sign Up` (`AppSignUpButton`) / `AppUserButton` in Account Authentication card.
  4. `Continue to Chat` bottom CTA button (currently navigates externally to `getChatAppUrl()`).
  5. `Aura Sticker Studio` modal (defined in state `studioOpen`, though no trigger button currently opens it in JSX): theme selector buttons (`AURA_THEMES`), `Download PNG Sticker` button (currently only shows a toast!), `Instagram Story` button (currently only shows a toast!).
- **What it should do (Part 4.8)**:
  - Show explicit **biometric consent (`face_scan`)** modal before accessing camera, with "Not now" decline option.
  - Lazy-load `@vladmandic/face-api` models **only** from `/public/models` (remove CDN fallbacks in `faceRecognitionService.js`).
  - Average expression probabilities over ~3 seconds of frames; compute dominant emotion + `energy_band` (`high`/`low`) + deterministic 14-archetype + Chakra/Hz mapping (`auraService`).
  - Send **only** emotion vector, dominant emotion, energy band, archetype, chakra, frequency to `POST /api/v1/aura/scans` (**never store images/video frames**).
  - Optional 128-D face descriptor storage/1:1 verify only under explicit `face_descriptor` consent and `FEATURE_FACE_VERIFY=true`.
  - "Start healing" / suggested chakra action linking to `/healing?chakra=...`; `Continue to Chat` navigates to in-app `/chat`.
- **API endpoints needed**: `POST /api/v1/consents`, `POST /api/v1/aura/scans`, `GET /api/v1/aura/scans`, `POST /api/v1/aura/descriptor` (flagged), `POST /api/v1/aura/verify` (flagged).
- **State needed**: `cameraPermission`, `faceConsentGranted`, `modelsState` (`idle|loading|ready|error`), `scanProgress`, `scanResult`, `error`.
- **Missing states**: Explicit camera-denied error card with retry/skip; no-face / multiple-faces / poor-lighting recovery prompts; model-load failure state; loading spinner while saving scan; explicit `face_scan` consent prompt with decline path.

### 3.2 `/register` — Onboarding / Registration Wizard (`src/pages/RegisterPage.jsx`)
- **Interactive elements**:
  - Step 0: `First Name`, `Last Name`, `Age`, `GenderPicker` (`Male`, `Female`, `Non-Binary`, `Other`), `Profession`, `Continue →`.
  - Step 1: `Phone Number`, `Send OTP` / `Resend OTP`, `OtpInput` (6 digits), `Verify ✓`, `← Back`.
  - Step 2: `Email Address`, `Password`, `Complete Registration →`, `← Back`.
  - Step 3 (Success): `Proceed to Life on Dashboard →` (`navigate('/soul-matrix')`).
- **What it should do (Part 4.1)**:
  - Step-by-step onboarding persisted via `PATCH /api/v1/me` and `POST /api/v1/consents`.
  - Enforce **18+ age confirmation** (currently allows age `13–120` — must require 18+ confirmation checkbox/check).
  - Capture **timezone** (auto-detected, editable) and **language preference** (`en`, `hi`, `mr`, `hinglish`).
  - Capture versioned **consents**: Terms & Privacy (required), `chat_analysis` (optional / required for dashboard).
  - Real email OTP / password auth via Auth provider instead of `otpService.js` mock `123456`.
- **API endpoints needed**: `GET /api/v1/me`, `PATCH /api/v1/me`, `POST /api/v1/consents`, `GET /api/v1/consents`.
- **State needed**: `currentStep` (persisted on resume), `formState`, `consents`, `submitting`, `error`.
- **Missing states**: Loading spinner during OTP send/verify and profile save; API error banner; 18+ checkbox, timezone, language, and consent toggles.

### 3.3 `/chat` — Core SAI Chat (`src/pages/ChatRedirectPage.jsx` → Needs In-App Screen)
- **Current state**: `ChatRedirectPage.jsx` immediately executes `window.location.href = getChatAppUrl(...)` (redirecting to `https://chat.sai.nextarcher.com`). There is **no in-app SAI chat screen** yet.
- **What it should do (Part 4.2–4.6)**:
  - Reuse the existing `TwinChatPage` visual language (dark cosmos + ambient sky `getSkyState()`, left sidebar / mobile drawer, message bubbles, input capsule, mic button, ground bar) for `kind='sai'` sessions.
  - Sidebar: New Chat, Recent Chats (paginated 20/page, infinite scroll), search input, rename/delete actions, "Chat-TWIN" switch, "End session & analyze" action.
  - Message stream: SSE token-by-token rendering (`lib/sse.ts` via `fetch` + `ReadableStream`), typing indicator before first token, **Stop** button (`AbortController`, saves `partial`), Copy message, Regenerate last reply, sanitized markdown rendering, auto-scroll pause + "Jump to latest" pill.
  - Local initial greeting (`Namaste 🙏 I'm SAI...`) without LLM call; returning users with open actions receive `GET /api/v1/me/welcome` check-in with tap-to-mark-done (`PATCH /api/v1/actions/:id`).
  - Input: Enter to send / Shift+Enter newline, 4,000 char cap + near-limit counter, Web Speech API mic (hidden if unsupported, language matched to profile).
- **API endpoints needed**: `GET /api/v1/me/welcome`, `GET /api/v1/sessions?kind=sai`, `GET /api/v1/sessions/:id`, `PATCH /api/v1/sessions/:id`, `DELETE /api/v1/sessions/:id`, `POST /api/v1/chat/stream`, `POST /api/v1/chat/regenerate`, `POST /api/v1/sessions/:id/end`, `PATCH /api/v1/actions/:id`.
- **Missing states**: Entire in-app `/chat` view; streaming cursor; Stop button; "Jump to latest"; empty/loading/error/rate-limit/offline banners; crisis support banner when `safety` event = `crisis`.

### 3.4 `/soul-matrix` — Life Dashboard (`src/pages/SoulMatrixPage.jsx`)
- **Interactive elements**:
  - Back button (`←`) → `navigate(-1)`.
  - View toggle tabs: `Universal Energy` ↔ `Maslow Matrix` (should sync with URL `?view=chakra|maslow`).
  - `✨ HEAL MY CHAKRA →` button → currently navigates to `/healing` with no chakra parameter; **should** pass `?chakra=<lowest_confident_weak_chakra || 'heart'>`.
  - `⚡ INSTANT AI ANALYSIS` button → calls `POST /api/v1/analysis/instant` and polls `GET /api/v1/telemetry/status` every 3s (up to 60s), instead of calling `/api/v1/chat/sai/analyze` and `window.location.reload()`.
  - `My World` range sliders (`#slider-business`, `#slider-family`, `#slider-friend`) → currently only update local React state and never persist! (Should reflect telemetry `world_balance` or specify whether manual adjustment is read-only telemetry).
- **What it should do (Part 4.7)**:
  - Fetch `GET /api/v1/telemetry/latest` + `GET /api/v1/telemetry/history?range=7d|30d|90d`.
  - Universal Energy card: 7 chakra nodes scaled by score; `weakChakras` pulse/glow; tap node → tooltip (name, theme, score, confidence, "Heal this chakra" shortcut).
  - Maslow Matrix card: 5 grouped levels (`actualization = mean(cognitive, aesthetic, self_actualization, transcendence)`); tap level → detail of underlying 8 scores.
  - Right column: Life Score `/100` (with "early estimate" badge when `overallConfidence < 40`), My World bars, Platform Karma Rating (`Truth = T`, `Consciousness = C`, `Energy = E`), growth metrics, 7d/30d/90d trend chart, `Synchronized` pill with `asOf` / `Analyzing…`.
  - Persistent disclaimer ("reflective, product-defined interpretive framework — not a medical or scientific measurement") + Methodology link.
- **API endpoints needed**: `GET /api/v1/telemetry/latest`, `GET /api/v1/telemetry/status`, `GET /api/v1/telemetry/history`, `POST /api/v1/analysis/instant`.
- **State needed**: `telemetryQuery`, `historyRange` (`7d|30d|90d`), `analysisJobStatus`, `selectedNode`, `selectedMaslowLevel`.
- **Missing states**: Loading skeleton; Empty state ("Chat a little, then end a session to see your first insights"); Early-estimate indicator; Analysis-delayed/error banner; interactive chakra tooltip & Maslow detail; trend chart; Methodology/disclaimer footer.

### 3.5 `/heal-me` (`src/pages/HealMePage.jsx`) & `/healing` (`src/pages/HealingPage.jsx`)
- **Interactive elements**:
  - `/heal-me`: Hero logo click (`universal` chakra), `ENTER HEALING EXPERIENCE` orbital button (`heart` chakra).
  - `/healing`:
    - Chakra dropdown selector (`CHAKRAS`: 7 chakras + Universal).
    - `Begin Healing` / `Stop Healing` primary button + `🔊 PLAYING SOUND` / `🔇 TAP TO HEAR` card toggle.
- **What it should do (Part 4.8)**:
  - Singleton Web Audio engine (`audioService.js`) resumed only on user gesture; fade in/out via `exponentialRampToValueAtTime(..., 0.0001)` (currently uses `linearRamp` to `0.001` on stop); disconnect nodes cleanly; `AnalyserNode` driving real audio visualizer bars (currently bars use static CSS percentage `val * 0.9`!).
  - Volume slider & session timer presets (5 / 10 / 15 min) + mandala rotation **only while playing** + optional pause on hidden tab.
  - Practice tracking: `POST /api/v1/healing/sessions` on start, `PATCH /api/v1/healing/sessions/:id` on end (`duration_seconds`, `completed`), `GET /api/v1/healing/stats` for streak & minutes per chakra ("Your practice" strip).
  - Copy update: remove "Therapy" / "Healing" health claims → "relaxation and reflection practice" + short disclaimer.
- **API endpoints needed**: `POST /api/v1/healing/sessions`, `PATCH /api/v1/healing/sessions/:id`, `GET /api/v1/healing/stats`.
- **Missing states**: Volume control, timer presets, live `AnalyserNode` bars, "Your practice" stats strip (loading/empty/error), audio-blocked error handling on iOS Safari.

### 3.6 `/travel` (`src/pages/TravelPage.jsx`)
- **Interactive elements**:
  - `← Back` (`/healing`), `Proceed to Register →` (`/register`).
  - 3 active channel toggles (`Spatial Solfeggio Audio`, `Cosmic Aura Light Spectrum`, `Earth Grounding Pulse 7.83 Hz`).
  - Session duration selector (`15m`, `30m`, `45m`, `60m`, `90m`).
  - Solfeggio frequency grid (`396–963 Hz`).
  - Play/Pause toggle button (`playSolfeggioTone` / `stopSolfeggioTone`).
- **What it should do**: Wire timer countdown & optional `healing/sessions` tracking so travel sessions actually time out and log practice, and ensure channel toggles actually enable/disable audio/visuals/7.83 Hz pulse or document scope.

### 3.7 `/digital-twin` — Twin Setup & Soul Card (`src/pages/DigitalTwinPage.jsx`)
- **Interactive elements**:
  - Step 1 (`TwinSetupStep`): `Upload Photo` button (`<input type="file">`), B&W Filter buttons (`Dramatic`, `Ethereal`, `Noir`), Sacred Ring buttons (`Halo`, `Grid`, `Matrix`), `Aura Glow Intensity` range slider (`20–100`), `Synthesize & View Soul Card` button.
  - Step 2 (`SoulMatrixCardStep`): `Chat With Digital Twin 🤖` (`navigate('/twin-chat')`), `Share Soul Card` (currently only sets `copied=true` without copying or generating an image!), `Workspace` toggle (`showWorkspace`), `Edit Twin Name & Photo`.
- **What it should do (Part 4.9)**:
  - Check `twin` consent before saving/synthesizing; allow editing twin name (default `{firstName} 2.0`).
  - Upload photo to backend (`POST /api/v1/twin/avatar` → Supabase Storage `twin-avatars`, max 2 MB jpeg/png/webp, signed URL); save settings (`PUT /api/v1/twin`).
  - `POST /api/v1/twin/synthesize` computes real Soul Card from telemetry snapshots (`Intuitive Alignment`, `Neural Focus`, Life Score, top chakra, latest aura archetype, LLM tagline max 18 words) — **if telemetry missing, show "Chat with SAI first to unlock your Soul Card"** instead of hardcoded `98.4%` / `99.1%`.
  - `Share Soul Card`: generate client-side image (Twin name, archetype, 2 scores — no personal text) + Web Share API / PNG download.
  - Gated behind `FEATURE_TWIN` env flag.
- **API endpoints needed**: `GET /api/v1/twin`, `PUT /api/v1/twin`, `POST /api/v1/twin/avatar`, `POST /api/v1/twin/synthesize`, `POST /api/v1/consents`.
- **Missing states**: Consent prompt, loading state on avatar upload & synthesis, empty/locked Soul Card state when no telemetry exists, image upload validation/error toast (size/type), twin-name input field in Step 1 (currently read-only display).

### 3.8 `/twin-chat` — Twin Chat (`src/pages/TwinChatPage.jsx`)
- **Interactive elements**:
  - Desktop Sidebar / Mobile Drawer: `New Chat`, `Chat-TWIN`, `View-Life on DashBoard`, `Act-Heal Me`, Recent Chats list.
  - Header: Mobile menu button, User Profile icon (`navigate('/soul-matrix')`).
  - Notification banner & modal (`Allow Alerts` / `Enable Notifications`, `Maybe Later`, Dismiss `X`).
  - Message list: `WorksSummaryCard` expand/collapse, `file-download-card` buttons.
  - Footer: Message `<input>`, Mic button (`SpeechRecognition`), Send button.
- **What it should do (Part 4.9)**:
  - Switch from legacy `/api/v1/twin/runs` polling + browser JWT signing (`signTwinJwt` with exposed secret) + Python sandbox fake progress ticker to the unified `POST /api/v1/chat/stream` SSE pipeline with `kind: 'twin'`.
  - Twin persona prompt (Appendix H) uses user memory, insights, and Soul Card; obeys safety pre-check.
  - Sanitize rendered markdown (DOMPurify).
  - Add Stop button, Regenerate, Rename/Delete session, Jump-to-latest, 4,000-char limit.
- **API endpoints needed**: `GET /api/v1/sessions?kind=twin`, `GET /api/v1/sessions/:id`, `PATCH /api/v1/sessions/:id`, `DELETE /api/v1/sessions/:id`, `POST /api/v1/chat/stream`, `POST /api/v1/chat/regenerate`.
- **Missing states**: SSE streaming & Stop button, error/retry banner, rate-limit countdown, empty-state when Twin is not yet configured, sanitized markdown.

### 3.9 `/supercharge` (`src/pages/SuperchargePage.jsx`)
- **Interactive elements**: `PASSIVE INCOME` card, `FREE DOWNLOAD` card, 3 highlight cards (`selectedId`), `Start Supercharging` CTA (toasts then redirects externally to `getChatAppUrl()`).
- **Status / Question**: Purely static promotional screen with fake toast messages and `fetchMicroTasks` stub in `supabaseService.js`. Needs confirmation whether to keep static/redirect to `/chat`, remove, or hide behind a flag (not mentioned in `agent.md` Part 4).

### 3.10 Missing Screens Required by `agent.md`
1. **In-App SAI Chat (`/chat` and `/chat/:sessionId`)** — Part 4.2.
2. **Settings & Privacy (`/settings`)** — Profile edit (name, timezone, language), Consents list/revoke, "What SAI remembers" (`GET/PATCH/DELETE /api/v1/memory`), "Delete my face data" (`DELETE /api/v1/aura`), Export Data (`POST /api/v1/me/export`), Delete Account (`DELETE /api/v1`, typed `"DELETE"` confirmation), Sign out everywhere — Part 4.1, 4.4, 4.10.
3. **Legal / Methodology / Crisis Pages (`/methodology`, `/terms`, `/privacy`, `/crisis`)** — Product-defined score formulas, non-medical disclaimers, draft legal docs, Tele-MANAS / 112 crisis resources — Part 2.2, 4.7, 4.10, 5.

---

## 4. Complete Inventory of Hard-Coded / Mock Data & Security Exposures

| Location | Hard-Coded / Mock Item | Action Needed |
|---|---|---|
| `src/pages/SoulMatrixPage.jsx` (L33–66, L95–102) | `INITIAL_MATRIX_DATA` (`karma_rating: 74`, Maslow `65–82`, Chakras `60–85`, World `68–78`, `user_name: 'Kaal'`) & `defaults` fallback in `MaslowPyramidCard` | Replace with `GET /api/v1/telemetry/latest` + empty/loading states; allow mock only under `USE_MOCK_DATA=true` |
| `src/pages/SoulMatrixPage.jsx` (L303) | Default prop `userName = 'Neha'` | Remove default `'Neha'`; use profile `display_name` |
| `src/pages/DigitalTwinPage.jsx` (L568–635, L649–651) | Hard-coded Soul Card scores `Intuitive Alignment: 98.4%`, `Neural Focus: 99.1%`, static `"SYNC STATUS: ONLINE"`, fake `showWorkspace` text | Compute from `GET /api/v1/twin` / `POST /api/v1/twin/synthesize`; show unlock prompt if telemetry is empty |
| `src/pages/TwinChatPage.jsx` (L1020–1064, L1277–1296, L1350–1361) | Fake 4-step progress ticker (`python_workspace_sandbox`, hardcoded `# Digital Twin workspace execution sandbox` Python snippet) & fake `WorksSummaryCard` fallback | Replace with real SSE stream (`POST /api/v1/chat/stream` with `kind: 'twin'`) |
| `src/pages/TwinChatPage.jsx` (L1532–1533) | Hard-coded `Pro Plan • Active` & `{userName} User` | Derive from real profile/plan or remove static tier label |
| `src/pages/ScanPage.jsx` (L475–487) | Fallback `94.2% Valence`, `Serene Equilibrium` shown before any scan | Show neutral empty/pre-scan prompt until scan completes |
| `src/services/auraPredictor.js` (L1–215) | Random/seed-hashed valence `61.2–99.6`, 14 archetypes mismatched with `agent.md` 4.8 table | Replace with deterministic 7-emotion × 2-energy-band 14-archetype + arousal-formula config (`packages/shared`) |
| `src/services/otpService.js` (L3–36) | Mock OTP `123456`, `777777`, `999999` | Replace with real Supabase Auth / server auth flow |
| `src/services/supabaseService.js` (L150, L300–319) | Hardcoded fallback UUID `'a0a0a0a0-8888-4444-9999-000000000001'`, hardcoded `micro_tasks` defaults, direct unauthenticated DB/Storage calls | Move all DB/Storage writes behind Express API + RLS |
| `src/utils/env.js` (L6, L54, L77–82) & `src/utils/jwt.js` | Hard-coded Railway URL `compiledchat-production.up.railway.app`, external `chat.sai.nextarcher.com`, and **client-side JWT signing secret `'twin-local-test-secret-key-32-chars-long'`** | Remove `jwt.js` & `VITE_TWIN_JWT_SECRET` entirely; use `VITE_API_URL` + auth bearer token |
| `src/context/AuthWrapper.jsx` (L160–169) | Local demo user (`kaal@kaalquant.com`) & local mock modal | Replace with real Auth provider; gate mock user behind `USE_MOCK_DATA` |
| `src/pages/HealingPage.jsx` (L159, L235–240) | Hardcoded audio visualizer bar heights `[40, 75, 55, ...]` | Drive dynamically via Web Audio `AnalyserNode` |
| `src/components/Navbar.jsx` (L446) | `SPIRITUALIZE AI v1.0` / static `System Online` | Optional health indicator from `/api/v1/health` |

---

## 5. Minimal Data-Driven Refactors (Zero Visual Change)

1. **Workspace & TypeScript structure (Phase 1)**: Restructure into monorepo (`apps/web`, `apps/api`, `packages/shared`, `supabase/migrations`) while preserving `apps/web/src/index.css` and JSX visual trees intact. Add `tsconfig.json` allowing incremental `.ts`/`.tsx` alongside existing `.jsx` (all *new* files written in strict TypeScript).
2. **Add Data & Transport Layer (`apps/web/src/lib/`)**:
   - `lib/api.ts`: Typed `fetch` wrapper attaching auth Bearer token, handling 401/429 + standard `{ error: { code, message, requestId } }` payload.
   - `lib/sse.ts`: `fetch` + `ReadableStream` SSE parser supporting `session`, `safety`, `token`, `done`, `error` events and `AbortController`.
   - `lib/supabase.ts`: Auth-only Supabase client (no direct `supabase.from(...)` table mutations from browser).
   - Add `@tanstack/react-query` for server state (`me`, `sessions`, `telemetry`, `memory`, `healingStats`, `twin`) and a small Zustand store for UI-only state (drawer open, active session, audio state).
3. **Extract Props & Shared Constants**:
   - Move `CHAKRAS` (`src/data/chakras.js`), archetype table, Maslow 8→5 mapping, and Zod API/telemetry schemas into `packages/shared` so frontend and backend share one source of truth.
   - Refactor `SoulMatrixPage`, `DigitalTwinPage`, `HealingPage`, `ScanPage`, and `TwinChatPage` to accept data + loading/empty/error states via props/hooks instead of reading `INITIAL_MATRIX_DATA` or `localStorage` directly inside render/effects.
   - Replace `chat.sai` external redirect with an in-app `SaiChatPage` sharing the exact `TwinChatPage` layout/CSS classes.
   - Add DOMPurify sanitization inside `src/utils/markdown.js` before any `dangerouslySetInnerHTML`.
   - Load `@vladmandic/face-api` models strictly from `/models` (removing CDN URLs) and lazy-load only on `/scan`.

---

## 6. Baseline Screenshots

Captured at **1440×900** (desktop) and **390×844** (mobile) in `docs/baseline/`:
- `splash_1440x900.png` / `splash_390x844.png`
- `scan_1440x900.png` / `scan_390x844.png`
- `register_1440x900.png` / `register_390x844.png`
- `heal-me_1440x900.png` / `heal-me_390x844.png`
- `healing_1440x900.png` / `healing_390x844.png`
- `travel_1440x900.png` / `travel_390x844.png`
- `supercharge_1440x900.png` / `supercharge_390x844.png`
- `soul-matrix_1440x900.png` / `soul-matrix_390x844.png`
- `digital-twin_1440x900.png` / `digital-twin_390x844.png`
- `twin-chat_1440x900.png` / `twin-chat_390x844.png`
