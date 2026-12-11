# Kaal Quant · SAI Telemetry Methodology

> **Important Notice (Product Framework, Not Clinical Advice)**  
> Everything shown on the Life Dashboard — **Truth (T)**, **Consciousness (C)**, **Energy (E)**, **Maslow Matrix**, **Chakra Alignment**, **World Balance**, and **Life Score** — is a **product-defined reflective framework** inferred conservatively from what you voluntarily share in conversation with SAI. It is **not** a medical, psychological, psychiatric, or scientific measurement and never produces clinical diagnoses.

---

## 1. Evidence & Confidence Caps

Every metric carries both a `score` (`0–100`) and a `confidence` (`0–100`):

- **Neutral prior**: When there is no conversational evidence for a metric, SAI defaults to `score = 50` and `confidence <= 10`.
- **Server-enforced confidence caps** based on how many user messages were present in an analyzed session:
  - Fewer than 3 user messages: session is `insufficient_data` (confidence capped at `<= 20`)
  - 3–5 user messages: max confidence `40`
  - 6–11 user messages: max confidence `60`
  - 12+ user messages: max confidence `85`
- **Early Estimate label**: Whenever overall snapshot confidence is below `40`, the dashboard clearly marks metrics as an **Early estimate**.

---

## 2. Truth (T), Consciousness (C), and Energy (E)

- **Truth (`T`)**: Weighted average of three product-defined components (`1 : 1 : 1` default):
  - `Ti` — Inner truth (clarity and honesty about one's own emotions, motives, and patterns)
  - `Tw` — World truth (grounding in reality and external circumstances)
  - `Tk` — Knowledge truth (soundness of reasoning and beliefs expressed)
- **Consciousness (`C`)**: Weighted average of three components (`1 : 1 : 1` default):
  - `Ci` — Introspective awareness
  - `Cm` — Emotional integration & regulation
  - `Cx` — Expansive perspective, meaning & connection
- **Energy (`E`)**: Derived deterministically on the server from `T` and `C`:
  - Default formula (`sum-v1`): `round((T + C) / 2)`
  - Optional product formula (`product-v1`): `round((T * C) / 100)`
  - Confidence of `E` is `min(T.confidence, C.confidence)`.

---

## 3. Life Score

```
lifeScore = round(0.50 * E + 0.25 * worldMean + 0.25 * maslowMean)
```

- `worldMean` is the average of `Business`, `Family`, and `Friend`.
- `maslowMean` is the confidence-weighted mean across all 8 underlying Maslow dimensions.

---

## 4. Maslow 8 → 5 Pyramid Grouping

Eight Maslow dimensions are analyzed internally and grouped into five pyramid levels on the dashboard:

1. **Physiological** ← `physiological`
2. **Safety & Order** ← `safety`
3. **Belonging** ← `belonging_love`
4. **Self-Esteem** ← `esteem`
5. **Actualization** ← mean of `cognitive`, `aesthetic`, `self_actualization`, and `transcendence`

---

## 5. Chakra Alignment Derivation

Chakra nodes represent reflective themes derived strictly from the psychological patterns observed in conversation (never mystical claims):

- **Root (396 Hz)**: security, grounding, stability
- **Sacral (417 Hz)**: emotion, creativity, flow
- **Solar Plexus (528 Hz)**: agency, confidence, willpower
- **Heart (639 Hz)**: compassion, connection, forgiveness
- **Throat (741 Hz)**: expression, authenticity, voice
- **Third Eye (852 Hz)**: clarity, perspective, insight
- **Crown (963 Hz)**: meaning, purpose, reflection

A chakra is highlighted as a **weak / focus node** only when `score < 45` **and** `confidence >= 40` (up to the 3 lowest-scoring qualifying nodes). Clicking **HEAL MY CHAKRA →** pre-selects the lowest-scoring confident chakra (defaulting to Heart if none qualify).

---

## 6. Longitudinal Smoothing & Data Control

- Each new session analysis is merged into your daily snapshot (`telemetry_snapshots`) using confidence-weighted exponential smoothing so single conversations gently refine your baseline without wild swings.
- If a background analysis fails, Kaal Quant retries up to 3 times with backoff and preserves your last good snapshot.
- Deleting any chat session automatically removes its derived analysis and recomputes your snapshots.
- Telemetry analysis runs **only** when your `chat_analysis` consent is enabled in Settings.
