# Face Scan / Aura Scanner Removal Inventory (Phase 1)

**Branch:** `chore/remove-face-scan`  
**Scope:** Complete, permanent discontinuation of the camera-based Face Scan / Aura Scanner feature and 1:1 face descriptor verification across frontend, backend, shared packages, database, config, assets, docs, and tests.

> **Search terms checked (case-insensitive):** `aura`, `face`, `face-api`, `faceapi`, `@vladmandic`, `tensorflow`, `tfjs`, `getUserMedia`, `camera`, `webcam`, `landmark`, `expression`, `emotion`, `archetype`, `descriptor`, `embedding`, `pgvector`, `vector(128)`, `match_aura_scan`, `face_scan`, `face_descriptor`, `FEATURE_AURA`, `FEATURE_FACE_VERIFY`, `scanner`, `/models`, plus `/scan` and `scan`.

---

## Summary of Findings

- **Matches not present in repo:** `match_aura_scan`, `webcam` (only in UI copy/handler name `handleEnableWebcam` and CSS/docs), `tensorflow`/`tfjs` as direct npm deps (bundled inside `@vladmandic/face-api`), and no `Permissions-Policy` or `Content-Security-Policy` headers currently exist in `apps/web/vercel.json`, `apps/web/index.html`, or `apps/api/src/app.ts` (so `Permissions-Policy: camera=(), microphone=(self)` should be **added** in Phase 2).
- **Primary route name:** The scanner route is `/scan` (not `/aura`).
- **Storage buckets:** Only `twin-avatars` exists in `supabase/migrations/0002_storage_and_policies.sql`. However, legacy `apps/web/src/services/supabaseService.js` (L142) attempted uploads to a bucket named `aura_scans`—verify in Supabase Dashboard whether `aura_scans` exists and purge/delete it manually if present.
- **`vector` (`pgvector`) extension:** Only `public.face_descriptors.embedding vector(128)` uses `pgvector` in `supabase/migrations/0001_init_schema.sql`. Nothing else in the repo uses `vector`.

---

## 1. Frontend (`apps/web`)

### 1.1 Files to **Remove** (belong only to face scanning)
| File | Details |
| :--- | :--- |
| `apps/web/src/pages/ScanPage.jsx` | Entire `/scan` Aura Scanner UI, `getUserMedia` camera capture, `face_scan` consent modal, lazy import of `faceRecognitionService` & `auraPredictor`, `createAuraScan` call. |
| `apps/web/src/services/faceRecognitionService.js` | `@vladmandic/face-api` dynamic import, TFJS `cpu` backend setup, `/models` loading (`tinyFaceDetector`, `faceLandmark68Net`, `faceExpressionNet`, `faceRecognitionNet`), `analyzeVideoFrame`, `extractDescriptorFromImage`. |
| `apps/web/src/services/auraPredictor.js` | `predictAuraFromFrames`, `ARCHETYPE_SUMMARIES`, `CHAKRA_TO_THEME`. |
| `apps/web/src/data/auraThemes.js` | `AURA_THEMES` static theme definitions (unused outside legacy scanner/sticker studio). |
| `apps/web/public/models/*` (8 files, ~7.35 MB) | Static face-api model manifests and `.bin` weights (see Section 6). |

### 1.2 Files to **Modify** (shared code referencing face scan / `/scan` / `aura`)
| File | Lines / Symbols | Planned Change |
| :--- | :--- | :--- |
| `apps/web/package.json` | L18 (`"@vladmandic/face-api": "^1.7.14"`) | Uninstall `@vladmandic/face-api` and regenerate `package-lock.json`. |
| `apps/web/index.html` | L7 (`<title>Kaal Quant — Thought Realisation & Aura AI</title>`) | Update `<title>` to remove `Aura AI` (e.g., `Kaal Quant — Thought Realisation & SAI`), and add/confirm `Permissions-Policy` meta or server header. |
| `apps/web/vercel.json` | L1–8 (no `headers` block yet) | Add `Permissions-Policy: camera=(), microphone=(self)` header rule so camera is blocked while microphone remains allowed for Web Speech input. |
| `apps/web/src/App.jsx` | L14 (`ScanPage`), L29 (`/` → `/scan`), L30 (`/scan`), L88 (`*` → `/scan`) | Remove `ScanPage` import/route; redirect `/`, `/scan`, `/aura`, and `*` to `/soul-matrix` (which routes unauthenticated users to `/register` via `ProtectedRoute`, or confirm 404 preference — see Section 10). |
| `apps/web/src/components/Navbar.jsx` | L10 (`{ path: '/scan', label: '✨ Act-Scan' }`), L53 (`handleSignOut` → `/scan`), L79 (logo click → `/scan` when signed out) | Remove `/scan` item from `NAV_ITEMS`; update `handleSignOut` and signed-out logo destination to `/register` (or `/soul-matrix`). |
| `apps/web/src/components/SplashScreen.jsx` | L17 (`const targetRoute = '/scan'`) | Change default `targetRoute` from `/scan` to `/soul-matrix` (or `/register`). |
| `apps/web/src/context/AuthWrapper.jsx` | L373 (`Secure Supabase Auth for SAI, Aura & Digital Twin`) | Update subtitle to remove `Aura` (`Secure Supabase Auth for SAI & Digital Twin`). |
| `apps/web/src/pages/DigitalTwinPage.jsx` | L551 (`archetype: soulCard?.archetype \|\| null`), L632 (`{soulCard?.archetype \|\| soulCard?.topChakra \|\| 'Reflective Mirror'}`) | Remove `archetype` from `shareSoulCardImage` payload and Soul Card display (display `soulCard?.topChakra || 'Reflective Mirror'`). Also see Section 10 regarding `auraIntensity` ("Aura Glow Intensity", L245–246, L474–482, L761, L781, L801). |
| `apps/web/src/utils/soulCardShare.js` | L2, L8, L43–46 (`archetype` parameter & rendering) | Remove `archetype` parameter and text block (or replace only with `topChakra` if desired; default: remove `archetype` per Phase 3). |
| `apps/web/src/pages/SettingsPage.jsx` | L24–33 (`face_scan`, `face_descriptor` in `TOGGLEABLE_CONSENTS`), L125 (`navigate('/scan')`), L130–134 (`deleteFaceDataMutation`), L380–387 (`Delete My Face Data` button) | Remove `face_scan` and `face_descriptor` toggles; remove `deleteFaceDataMutation` and button; update post-delete-account redirect from `/scan` to `/register`. |
| `apps/web/src/pages/LegalPages.jsx` | L72 (`the Aura Scanner`), L119 (`non-image Aura emotion vectors`), L125–133 (Section `2. Aura Camera & Biometric Privacy`) | Remove Aura Scanner / camera / face descriptor copy from Terms & Privacy; replace Privacy section 2 with `"SAI does not use your camera or collect facial data."` (keeping draft/legal review badge). |
| `apps/web/src/lib/api.ts` | L5–6 (`EmotionKey`, `EnergyBand`), L236–245 (`AuraScanDto`), L255 (`SoulCardDto.archetype`), L374–400 (`createAuraScan`, `listAuraScans`, `saveFaceDescriptor`, `verifyFaceDescriptor`, `deleteFaceData`) | Remove all aura/face DTOs, imports, and API methods; remove `archetype` from `SoulCardDto`. Keep `auraIntensity` on `TwinProfileDto`/`upsertTwin` unless renamed (see Section 10). |
| `apps/web/src/index.css` | L561–1182 (`/* Scanner Page */` `.scanner-*` and `.hud-*` rules) | Remove unused scanner stylesheet rules. |
| `apps/web/src/services/supabaseService.js` | L3–4, L51–66, L78, L100–297, L316, L339–347, L359, L388, L442, L467 (`face_descriptors`, `aura_scans`, `auraImage`, `spiritualize_user_aura`) | Remove all aura/face-descriptor functions and references (or remove `supabaseService.js` if `ClerkUserSync.jsx` & `storageService.js` legacy stubs are kept clean — see Section 10). |

### 1.3 Files / Code to **Keep** (unrelated or shared with other features)
| File / Symbol | Reason to Keep |
| :--- | :--- |
| `apps/web/src/pages/SaiChatPage.jsx` (L36, L98–100, L435–469, L1012 — `SpeechRecognition` / microphone) | Microphone input is used for speech-to-text in chat (explicitly Keep). |
| `apps/web/src/pages/TwinChatPage.jsx` (L309–330 — `SpeechRecognition` / microphone) | Microphone input is used for speech-to-text in Twin chat (explicitly Keep). |
| `apps/web/src/data/chakras.js` & `apps/web/public/chakras/*.png` | Used by `HealingPage.jsx` and `SoulMatrixPage.jsx` (Keep). (`description` mentions `emotions`/`expression` as chakra themes.) |
| `apps/web/src/services/audioService.js` | Solfeggio tone synthesis and haptic tones for Healing & Digital Twin (Keep). |
| `apps/web/src/pages/HealingPage.jsx` & `apps/web/src/pages/HealMePage.jsx` | Solfeggio frequency practice. Needs verification/fallback in Phase 3 for `weak_chakras` preselection & Heart default. |
| `apps/web/src/pages/SoulMatrixPage.jsx` | Life Dashboard (`UniversalEnergyCard`, `MaslowPyramidCard`, `MyWorldBars`, `KarmaRatingsCard`, `TelemetryTrendCard`, `pickRecommendedChakra`). Contains **no** aura-scan timeline items or cards currently; keep intact. |
| `apps/web/src/components/AuroraBackground.jsx` & `.aurora-blob` in `index.css` | Visual background gradient component named "Aurora" (decorative cosmic backdrop, unrelated to face scanning). |
| `apps/web/src/stores/uiStore.ts` | Only holds `drawerOpen`, `activeSessionId`, `audioPlaying` — zero face-scan state. |

---

## 2. Backend (`apps/api`)

### 2.1 Files to **Remove**
| File | Details |
| :--- | :--- |
| `apps/api/src/routes/aura.ts` | Router for `POST /scans`, `GET /scans`, `POST /face-descriptor`, `POST /face-verify`, `DELETE /face-data`. |
| `apps/api/src/services/auraService.ts` | `createAuraScan`, `listAuraScans`, `saveFaceDescriptor`, `verifyOwnFaceDescriptor`, `deleteAllFaceData`, `parseVector`, `FACE_VERIFY_THRESHOLD`. |

### 2.2 Files to **Modify**
| File | Lines / Symbols | Planned Change |
| :--- | :--- | :--- |
| `apps/api/src/app.ts` | L12 (`createAuraRouter`), L84 (`v1.use('/aura', ...)`) | Remove import and `/aura` route mount. |
| `apps/api/src/config/env.ts` | L58 (`FEATURE_AURA`), L60 (`FEATURE_FACE_VERIFY`) | Remove both env flags from `EnvSchema`. |
| `apps/api/src/config/limits.ts` | L10 (`auraHealing: { windowMs: 60_000, max: 30 }`) | Rename `auraHealing` to `healing` (and update `apps/api/src/routes/healing.ts` L20). |
| `apps/api/src/routes/healing.ts` | L20 (`...RATE_LIMITS.auraHealing`) | Update to `...RATE_LIMITS.healing`. |
| `apps/api/src/config/logger.ts` | L13 (`'req.body.embedding'`) | Remove `'req.body.embedding'` redaction path (or note if harmless; removing keeps config clean). |
| `apps/api/src/db/mockStore.ts` | L5 (`EmotionKey`), L170–187 (`MockAuraScan`, `MockFaceDescriptor`), L195 (`MockTwinSoulCard.archetype`), L225–226, L267–268, L288–289 | Remove `MockAuraScan`, `MockFaceDescriptor`, `auraScans`, `faceDescriptors`, and `archetype` from `MockTwinSoulCard`. |
| `apps/api/src/ai/analysis/analyze.ts` | L17–22 (`AuraContextSummary`), L28 (`latestAura`), L53–57 (`auraNote`) | Remove `AuraContextSummary`, `latestAura`, and `auraNote` from `formatTranscriptForPrompt`. |
| `apps/api/src/jobs/handlers/sessionAnalysis.ts` | L5 (`AuraContextSummary`), L170–191 (query `aura_scans` and pass `latestAura`) | Remove `aura_scans` query and `latestAura` argument to `analyzeSessionTranscript`. |
| `apps/api/src/ai/prompts/telemetry.ts` | L1 (`TELEMETRY_PROMPT_VERSION = 'telemetry-v1.0'`), L41 (`8. Do not include aura or sensor data unless it is explicitly provided in the input.`) | Delete rule 8 (`Do not include aura or sensor data...`) and bump `TELEMETRY_PROMPT_VERSION` to `'telemetry-v1.1'`. Leave all other prompt text unchanged. |
| `apps/api/src/services/twinService.ts` | L26 (`SoulCardDto.archetype`), L134, L147–148, L151, L166–178 (`aura_scans` query & mockStore lookup), L188, L226 | Remove `aura_scans` lookup and remove `archetype` from `SoulCardDto` and `computeSoulCard`. (See Section 10 for `auraIntensity` / `aura_intensity`.) |
| `apps/api/src/services/chatService.ts` | L126 (`twinState.soulCard.archetype ? `, Current Archetype: ${twinState.soulCard.archetype}` : ''`) | Remove `archetype` interpolation from Soul Card snapshot context string. |
| `apps/api/src/services/exportHelpers.ts` | L15–25 (`getAuraScansSafe`) | Remove `getAuraScansSafe`. |
| `apps/api/src/services/exportService.ts` | L4 (`getAuraScansSafe`), L23 (`auraScans`), L46, L62, L82, L100, L121 | Remove `auraScans` from `UserExportPayload` and export builders. |

### 2.3 Files / Code to **Keep**
| File / Symbol | Reason to Keep |
| :--- | :--- |
| `apps/api/src/ai/prompts/sai.ts`, `stateTracker.ts`, `summary.ts`, `apps/api/src/ai/stage/stateMachine.ts` | `emotion`/`emotions`/`expression` in these files refer to conversational user emotions and chakra themes in SAI chat (Keep). |
| `apps/api/src/jobs/handlers/deleteAccount.ts` | Deletes `twin-avatars` storage objects and cascades `auth.users` deletion; no direct `aura_scans` code, continues to work cleanly. |
| `apps/api/src/services/healingService.ts` & `apps/api/src/routes/healing.ts` | Solfeggio healing session tracking (Keep; only update `RATE_LIMITS` key in `healing.ts`). |

---

## 3. Shared Package (`packages/shared`)

### 3.1 Files to **Remove**
| File | Details |
| :--- | :--- |
| `packages/shared/src/constants/archetypes.ts` | `EMOTION_KEYS`, `EmotionKey`, `EnergyBand`, `ArchetypeMapping`, `ARCHETYPE_MAP` (14 emotion-band-to-archetype/chakra/frequency mappings). |
| `packages/shared/src/logic/aura.ts` | `normalizeEmotionVector`, `averageEmotionVectors`, `computeArousalScore`, `classifyEnergyBand`, `selectDominantEmotion`, `AuraClassification`, `classifyAuraFromEmotions`, `euclideanDistance128`. |

### 3.2 Files to **Modify**
| File | Lines / Symbols | Planned Change |
| :--- | :--- | :--- |
| `packages/shared/src/index.ts` | L3 (`./constants/archetypes.js`), L8 (`./logic/aura.js`) | Remove both re-exports. |
| `packages/shared/src/schemas/api.ts` | L3 (`EMOTION_KEYS` import), L12–13 (`'face_scan'`, `'face_descriptor'` in `ConsentKindSchema`), L103–118 (`AuraScanCreateSchema`, `FaceDescriptorSchema`) | Remove `'face_scan'` & `'face_descriptor'` from `ConsentKindSchema`; remove `AuraScanCreateSchema` and `FaceDescriptorSchema`. |

### 3.3 Files to **Keep**
| File / Symbol | Reason to Keep |
| :--- | :--- |
| `packages/shared/src/constants/chakras.ts` | `CHAKRA_IDS`, `CHAKRA_DEFINITIONS` (Solfeggio frequencies, themes, colors) — used by telemetry, healing, and dashboard. |
| `packages/shared/src/constants/maslow.ts`, `logic/formula.ts`, `logic/twin.ts`, `schemas/telemetry.ts`, `schemas/errors.ts` | Telemetry, Maslow, Soul Card formulas (`computeIntuitiveAlignment`, `computeNeuralFocus`), and error schemas. |

---

## 4. Database Migrations & Supabase Storage (`supabase/`)

### 4.1 Current Schema References (`supabase/migrations/0001_init_schema.sql`)
- L2: Comment mentioning `pgvector`
- L5: `create extension if not exists vector;`
- L60: `consents.kind` check constraint: `check (kind in ('terms', 'privacy', 'chat_analysis', 'face_scan', 'face_descriptor', 'twin'))`
- L211: `-- Healing & Aura` comment
- L223–233: `public.aura_scans` table (`id`, `user_id`, `emotions`, `dominant_emotion`, `energy_band`, `archetype`, `chakra`, `frequency_hz`, `created_at`)
- L235–241: `public.face_descriptors` table (`id`, `user_id`, `embedding vector(128)`, `created_at`) + `face_descriptors_embedding_idx` (HNSW index with `vector_l2_ops`)
- L249: `public.twin_profiles.aura_intensity` column (`int not null default 50`) — see Section 10 (Ambiguous).
- L285: RLS policy loop creates `"aura_scans_own_all"` and `"face_descriptors_own_all"`.

### 4.2 Planned Phase 5 Migration (`supabase/migrations/0003_remove_face_scan.sql` + rollback notes)
1. Header comment instructing backup / Supabase PITR marker and staging-first application.
2. Delete existing biometric & scan data first:
   - `delete from public.face_descriptors;`
   - `delete from public.aura_scans;`
   - `delete from public.consents where kind in ('face_scan', 'face_descriptor');`
   - Clean any cached `archetype` key inside `public.twin_profiles.soul_card` JSONB safely (`soul_card - 'archetype'` where `soul_card is not null and soul_card ? 'archetype'`).
3. Drop RLS policies (`aura_scans_own_all`, `face_descriptors_own_all`), HNSW index (`face_descriptors_embedding_idx`), and tables (`public.face_descriptors`, `public.aura_scans`). (Note: no `match_aura_scan` SQL function exists in migrations; include `drop function if exists public.match_aura_scan ...` only if needed for legacy DBs or note its absence.)
4. Update `public.consents` `kind` check constraint to `('terms', 'privacy', 'chat_analysis', 'twin')`.
5. Conditionally drop `vector` extension (`drop extension if exists vector;`) after verifying nothing else in the database uses `vector`.
6. **Storage objects:** `0002_storage_and_policies.sql` only defines `twin-avatars` (Keep). Legacy `supabaseService.js` referenced bucket `aura_scans`; provide an optional manual cleanup script to empty/remove `aura_scans` bucket if it exists in Supabase Storage.

---

## 5. NPM Packages & Lockfile

- **Uninstall (`apps/web/package.json`):** `@vladmandic/face-api` (`^1.7.14`, resolved to `1.7.15` in `package-lock.json`).
- **Transitive dependencies:** Per `package-lock.json`, `@vladmandic/face-api` bundles TensorFlow.js internally with no separate `@tensorflow/*` entries in `node_modules`. Uninstalling it and updating `package-lock.json` removes `node_modules/@vladmandic/face-api`.
- **No backend or shared face-detection packages** exist in `package.json`, `apps/api/package.json`, or `packages/shared/package.json`.

---

## 6. Static Model Files (`apps/web/public/models/`)

**Delete entire directory `apps/web/public/models/` (8 files, ~7.35 MB total):**
- `face_expression_model-weights_manifest.json` (7,039 B)
- `face_expression_model.bin` (329,468 B)
- `face_landmark_68_model-weights_manifest.json` (8,544 B)
- `face_landmark_68_model.bin` (356,840 B)
- `face_recognition_model-weights_manifest.json` (19,742 B)
- `face_recognition_model.bin` (6,444,032 B)
- `tiny_face_detector_model-weights_manifest.json` (3,248 B)
- `tiny_face_detector_model.bin` (193,321 B)

---

## 7. Environment Variables & CI

| File | Details | Classification |
| :--- | :--- | :--- |
| `.env.example` | L35 (`FEATURE_AURA=true`), L37 (`FEATURE_FACE_VERIFY=false`), L51 (`VITE_FEATURE_AURA=true`), L53 (`VITE_FEATURE_FACE_VERIFY=false`) | **Modify** — remove these 4 flags. (Note: local untracked `.env` also has these vars; remind user to clean `.env` / hosting env vars.) |
| `.github/workflows/ci.yml` | L1–33 (standard `npm ci`, `lint`, `typecheck`, `test`, `build`, `audit`, `gitleaks`) | **Keep** — no model-download steps or face-scan caches exist in CI. |

---

## 8. Documentation & Baseline Assets

| File | Matches / Details | Classification |
| :--- | :--- | :--- |
| `docs/RUNBOOK.md` | L56 (`FEATURE_AURA=false` / `/api/v1/aura/*`), L57 (`FEATURE_FACE_VERIFY=false` / `face_descriptors`), L62 (`face_descriptors` note in export) | **Modify** — remove Aura/face-verify flag sections and `face_descriptors` export note. |
| `docs/FRONTEND_WIRING_MAP.md` | L18 (`@vladmandic/face-api`), L36, L44, L50, L54, L61, L72–88 (`/scan` section), L151 (`Cosmic Aura Light Spectrum`), L165 (`archetype`), L205–208 (`ScanPage`, `auraPredictor`, `supabaseService`), L225–229 (`archetype table`, `/models`) | **Modify** — remove face-scan / Aura Scanner architecture notes and references. |
| `docs/METHODOLOGY.md` | L25, L30, L67, L70 (`emotions`, `Emotional`, `emotion`, `expression` in T/C/Chakra definitions) | **Keep** — describes conversational telemetry and chakra themes only; zero face-scan references. |
| `README.md` | Currently `# SAI` (1 line) | **Modify** (Phase 6) — document current architecture without face-scanning. |
| `docs/baseline/scan_1440x900.png`, `docs/baseline/scan_390x844.png` | Baseline visual screenshots of `/scan` | **Remove** (or archive/note as removed route in Phase 6/7). |

---

## 9. Tests

| File | Details | Classification |
| :--- | :--- | :--- |
| `packages/shared/tests/aura.test.ts` | Entire file tests `ARCHETYPE_MAP`, `averageEmotionVectors`, `classifyAuraFromEmotions`, `euclideanDistance128`. | **Remove** |
| `apps/api/tests/phase6.test.ts` | L19–20 (`FEATURE_AURA`, `FEATURE_FACE_VERIFY`), L34 (title), L87–181 (`it('enforces face_scan consent...')`) | **Modify** — keep healing tests (L39–85), remove aura/face-descriptor test & flags. |
| `apps/api/tests/phase7.test.ts` | L93, L172–190 (`mockStore.auraScans.push(...)`), L203 (`soulCard.archetype`). Also L83/L195 (`auraIntensity`). | **Modify** — remove `auraScans` seeding and `soulCard.archetype` assertion; verify Soul Card computes from telemetry alone. |
| `apps/api/tests/phase8.test.ts` | L23–24 (`FEATURE_AURA`, `FEATURE_FACE_VERIFY`), L44–50, L80–85 (`mockStore.faceDescriptors.push`), L99 (`faceDescriptors` undefined), L237–253 (`auraScans` & `faceDescriptors` seeding), L293–294 (`auraScans` & `faceDescriptors` assertions). | **Modify** — remove aura/face-descriptor seeding & references; keep export & delete-account tests and add regression assertions that export has no aura fields. |
| `apps/api/tests/rls.test.ts` | L97–109 (`aura_scans`, `face_descriptors` inserts), L156–157 (`allUserIdTables` array) | **Modify** — remove `aura_scans` and `face_descriptors` from seed and table list. |
| `apps/web/tests/utils.test.ts` | Only tests `getSkyState` and `parseSseBlock`. | **Keep** (add Phase 6 frontend regression tests in `apps/web/tests/`). |

*(Note: No Playwright E2E test suite currently exists in the repository; we can add or recommend Vitest/route/UI regression tests in Phase 6.)*

---

## 10. Ambiguous Items Flagged for Your Decision

1. **`auraIntensity` / "Aura Glow Intensity" on Digital Twin (`DigitalTwinPage.jsx`, `twinService.ts`, `twin_profiles.aura_intensity`)**
   - This is a visual opacity slider (20–100%) for the monochrome border ring around the Twin avatar portrait. It has **no** connection to camera scanning or emotion detection.
   - **Recommendation:** Keep the functionality & DB column as-is (to avoid breaking Twin profiles / migrations), or optionally rename only the UI label `"Aura Glow Intensity"` → `"Ring Glow Intensity"`. Please confirm **Keep as-is** vs **Rename label**.

2. **Travel Page Channel Toggle `"Cosmic Aura Light Spectrum"` (`apps/web/src/pages/TravelPage.jsx` L16, L103–114)**
   - A decorative checkbox toggle (`channels.auraVisuals`) on the Travel Healing Sanctuary page; unrelated to face scanning.
   - **Recommendation:** Keep or rename label (e.g., `"Cosmic Light Spectrum"`). Please confirm.

3. **Destination for `/`, `/scan`, `/aura`, and `*` (`apps/web/src/App.jsx`, `SplashScreen.jsx`, `Navbar.jsx`, `SettingsPage.jsx`)**
   - Currently `/`, `*`, `SplashScreen`, and sign-out navigate to `/scan`.
   - Note that `/soul-matrix` is wrapped in `<ProtectedRoute>`, which automatically redirects unauthenticated users to `/register`.
   - **Recommendation:** Redirect `/`, `/scan`, `/aura` → `/soul-matrix` (and sign-out / post-delete-account → `/register`), and keep `*` redirecting to `/soul-matrix` (or return a 404 component for `/scan` / `*` if preferred). Please confirm **redirect to `/soul-matrix`** vs **404 page for `/scan`**.

4. **Legacy Client Files (`apps/web/src/services/supabaseService.js`, `storageService.js`, `otpService.js`, `ClerkUserSync.jsx`, `ChatRedirectPage.jsx`)**
   - `supabaseService.js` contains legacy direct-Supabase aura/face-descriptor code (`aura_scans` table & storage bucket, `face_descriptors`, `auraImage`), and `ClerkUserSync.jsx` / `storageService.js` only import `supabase`/`isSupabaseConfigured` from it.
   - **Recommendation:** Clean all aura/face-descriptor methods and references out of `supabaseService.js` (while keeping `supabase` / `isSupabaseConfigured` exports intact so `ClerkUserSync.jsx` and `storageService.js` do not break), rather than deleting those unrelated legacy files.

5. **Healing Preselection on Direct `/healing` Visits (`apps/web/src/pages/HealingPage.jsx`)**
   - On the dashboard (`SoulMatrixPage.jsx`), `HEAL MY CHAKRA` already uses `pickRecommendedChakra(snapshot)` (`weakChakras[0]` → lowest confident chakra → `'heart'`) and passes `?chakra=...` to `/healing`.
   - When a user navigates directly to `/healing` via the Navbar (`🔮 Act-Heal Me`) with no `?chakra=` query param, `HealingPage.jsx` currently hardcodes `'heart'`.
   - **Recommendation:** In Phase 3, if the user is signed in and `/healing` has no `?chakra=` query param, also read `/telemetry/latest` to preselect `weakChakras[0]` (or lowest confident chakra), falling back to `'heart'` if none exists. Please confirm.
