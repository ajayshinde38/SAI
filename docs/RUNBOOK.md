# Kaal Quant · SAI Operations Runbook

## 1. Service Topology & Health Checks
- **Frontend (`@sai/web`)**: Static SPA on Vercel (`dist/`), talking only to `VITE_API_URL` and public `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`. Zero backend secrets in frontend env.
- **API (`@sai/api`)**: Run `npm run start:api` (run >= 2 instances behind load balancer). Health probe: `GET /api/v1/health` (`200 ok`).
- **Worker (`@sai/api`)**: Run `npm run start:worker`. Processes queued `jobs` rows (`claim_job()`), runs idle-session telemetry sweeps every 5 minutes, and evaluates daily monthly spend alerts.
- **Proxies / SSE Buffering**: Confirm Cloudflare / Nginx / hosting proxy has response buffering disabled and idle request timeouts > 60s so 15s SSE `: ping` heartbeats stream uninterrupted.

---

## 2. DeepSeek Outage or `402` (Balance Depleted)
- **Expected automatic behavior**:
  - `apps/api/src/ai/deepseek.ts` treats `402` as non-retryable and opens the circuit breaker after 3 consecutive upstream errors, returning user-friendly `503 UPSTREAM_FAILED ("SAI is resting, try again soon")`.
  - Background `session_analysis` jobs retry up to 3 times (`1m`, `5m`, `15m`) and leave the last good `telemetry_snapshots` row untouched.
- **Operator steps**:
  1. Verify DeepSeek balance and API status dashboard.
  2. Top up balance or rotate `DEEPSEEK_API_KEY` (Section 3).
  3. Replay failed `session_analysis` jobs (Section 4).

---

## 3. Secret Rotation
- **`DEEPSEEK_API_KEY`**: Update secret in API and Worker environments (`Railway`/`Render`), trigger rolling restart. No downtime for client sessions.
- **`SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_JWT_SECRET`**: Update API + Worker envs simultaneously during maintenance window; verify `/api/v1/health` and authenticated `/api/v1/me`.
- Never put `DEEPSEEK_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or `SUPABASE_JWT_SECRET` in `VITE_*` variables.

---

## 4. Replaying Failed Jobs & Manual Telemetry Re-Analysis
- **Inspect failed jobs**:
  ```sql
  select id, kind, user_id, session_id, attempts, last_error, created_at
  from public.jobs
  where status = 'failed'
  order by created_at desc
  limit 50;
  ```
- **Re-queue specific failed jobs**:
  ```sql
  update public.jobs
  set status = 'queued', attempts = 0, run_at = now(), last_error = null
  where id in ('<job-uuid>');
  ```
- **Manually trigger telemetry analysis for a user's session**:
  ```sql
  insert into public.jobs (kind, user_id, session_id, status, payload)
  values ('session_analysis', '<user-uuid>', '<session-uuid>', 'queued', '{"trigger":"manual_ops"}'::jsonb);
  ```

---

## 5. Disabling Features via Feature Flags
Set in API environment and restart API + Worker:
- `FEATURE_TWIN=false`: Immediately returns `404` for `/api/v1/twin*` and `kind='twin'` chat requests.
- `FEATURE_HEALING=false`: Disables `/api/v1/healing/*` session tracking endpoints.
- `FEATURE_AURA=false`: Disables `/api/v1/aura/*` scan storage (`DELETE /api/v1/aura/face-data` remains accessible for user erasure rights).
- `FEATURE_FACE_VERIFY=false`: Disables 1:1 `face_descriptors` enrollment and verification.

---

## 6. Handling User Export & Hard Deletion Requests
- **Self-service Export**: Users click Settings → *Export My Data (JSON)* (`POST /api/v1/me/export`), or support can enqueue `build_export`. Never include `face_descriptors` vectors unless explicitly requested in a biometric extract.
- **Self-service Deletion**: Users enter `DELETE` in Settings (`DELETE /api/v1/me`), which queues `delete_account`:
  1. Removes user avatar objects from private bucket `twin-avatars`.
  2. Calls `supabase.auth.admin.deleteUser(userId)` which cascades across `profiles` and all user tables.
- **Verify zero leftovers**: Confirm `auth.users`, `profiles`, `chat_sessions`, `telemetry_snapshots`, and `storage.objects` (`twin-avatars/<userId>/`) contain zero rows for `<userId>`.

---

## 7. Monthly Spend Alert Monitoring
- Default threshold: `MONTHLY_SPEND_ALERT_USD=50`.
- `checkMonthlySpendAlert` aggregates `usage_events` (`tokens_in`, `tokens_out`) monthly and logs structured warnings (`Monthly DeepSeek spend alert threshold exceeded`).
- Lower `DAILY_MESSAGE_CAP` (default `60`) or disable `DEEPSEEK_ANALYSIS_THINKING` temporarily if runaway usage occurs.

---

## 8. Supabase Backup & Restore Rehearsal
1. Use Supabase automated daily backups / PITR (paid tier).
2. Before major schema migrations, take a manual snapshot and test migration on **Staging** first (`supabase db push --linked` / SQL review).
3. Restore rehearsal: Provision a staging branch/restore point from the latest backup, verify `auth.users` count, `profiles`, `telemetry_snapshots`, and run `npm run test:rls`.

---

## 9. Incident Contacts & Escalation
- On-call Engineering Owner: *Fill before production launch*
- Legal / Privacy Compliance Officer: *Fill before production launch*
- Crisis Safety Copy Reviewer: *Product owner approval required prior to launch*
