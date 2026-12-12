# SAI dashboard calculation methodology

## Human Energy model: fixed-weight Path A

Source: `human energy model training spec.docx`, supplied by the user on December 12, 2026.
The implementation uses fixed, configurable product weights. It does not train an LLM or
claim to have fitted or validated a predictor against real outcomes.

All input scores are stored on 0–100 and divided by 100 before calculation:

    T = alpha * P + beta * W + gamma * A
    C = delta * In + epsilon * Im + zeta * Ex + eta * M + theta * K
    E = T * C
    displayed Energy = round(100 * E)

There is no intermediate rounding of T or C in the Energy calculation. Displayed T and C
are independently rounded to 0–100. Each weight set is normalized to sum to one; invalid,
negative, nonfinite, or all-zero weights are rejected.

| Coefficients | Input order | Defaults | Origin |
| --- | --- | --- | --- |
| Truth | P, W, A | 0.4, 0.4, 0.2 | Example coefficients in the supplied specification |
| Consciousness | In, Im, Ex, M, K | 0.25, 0.25, 0.30, 0.10, 0.10 | Provisional implementation choices; not prescribed by the document |

Set `HUMAN_TRUTH_WEIGHTS` and `HUMAN_CONSCIOUSNESS_WEIGHTS` in the API environment.
The historical `ENERGY_FORMULA`, `TRUTH_WEIGHTS`, and `CONSCIOUSNESS_WEIGHTS` variables
no longer select the dashboard model. They are retained only for legacy compatibility.
The formula version is `human-energy-fixed-v1`.

## Inputs and currently available evidence

| Symbol | Meaning in the specification | Current handling |
| --- | --- | --- |
| P | Personal Truth | Conservative NLP estimate from the user's journal-like SAI reflections; older Ti estimates are compatible with this meaning |
| W | World Truth | Requires knowledge-quiz accuracy or checked facts; unavailable here, not relabelled from old Tw |
| A | AI-Verified Truth | Requires actual checked claims; unavailable here, not relabelled from old Tk |
| In | Innate Intelligence | Requires a reasoning or pattern task; unavailable, never inferred from tone or self-awareness |
| Im | Implicit Knowledge | Requires measured behavior or intuitive-choice tasks; unavailable, never relabelled from emotional regulation |
| Ex | Explicit Knowledge | Tentative estimate from concrete user-reported learning or knowledge demonstrated in conversation; not independently verified LMS evidence |
| M | Maslow Development | Interim arithmetic mean of eight Maslow level scores; conversation-derived proxy until the prescribed needs-satisfaction survey is available |
| K | Chakra Integration | Interim arithmetic mean of seven chakra scores; conversation-derived philosophical proxy until the prescribed balance survey is available |

Unavailable inputs are recorded as score 50 (normalized 0.5), confidence 0 and listed as
`missingInputs`. They keep their configured weights: the denominator is not silently
renormalized to exclude missing variables. A displayed result is consequently provisional,
not a complete assessment. M and K are also explicitly labelled as provisional conversation
proxies in the dashboard. Neutral values are not evidence that a need is half satisfied.

Input confidence is separate from the normalized value. Composite confidence is the same
weighted average of the input confidences; Energy confidence is the lower of T and C
confidence. Confidence is an application heuristic, not a calibrated probability of accuracy.

## Other dashboard matrices

The source document supplies the Human Energy equation, not replacements for Business,
Family, Friendship, the three growth indicators, Life Score, or detailed Maslow/chakra
scoring. Those remain separately labelled conversation estimates and composites:

- Business, Family, Friendship and growth indicators: conservative AI estimates from the
  user's own statements, with neutral unknown values rather than fabricated evidence.
  Raw World balance does not prove that any problem exists and is never inverted into a problem.
  A separate `world_problems` analysis must include verbatim excerpts matched to actual USER
  messages (not the assistant or summary). Missing, invented, or low-confidence evidence is
  excluded as assessments. Unassessed areas display a conservative 5% Initial estimate with
  zero evidence confidence and no invented quotations. The same 5% product baseline is used
  in Life Score; it is not a reported problem or proof that the area is problem-free.
  The prompt forbids inferring problems from a topic, aspiration,
  hypothetical, assistant suggestion or unrelated emotions. Quotation matching verifies
  source attribution; interpretation and reported severity remain AI estimates.
  Indicators are capped at 3 points per supported independent session/day contribution for
  the first ten contributions per domain (max 30), then the ceiling expands by 5 points per
  contribution up to 100. Actual severity estimates are retained separately as reportedSeverity;
  confidence is not inflated. Unrelated chats do not increase evidenceCount. The UI indicator
  is a conservative product score, not a literal severity measurement. Lower is better.
- All eight Maslow levels form a complete triangle. Only the eligible level with the highest
  direct Maslow confidence is highlighted with its Growth or Deficiency section and supported
  factors. Other levels have no implied scores. A factor with confidence above 10 makes its level eligible
  even when whole-level confidence is at most 10 because other factors were not discussed.
  Whole-level confidence is still averaged across all factors and is never inflated.
  Legacy levels without factor details need direct confidence above 10. Satisfaction scores do not rank needs, and missing levels
  are never filled from chakra scores or legacy grouped levels. Each factor has its own
  evidence and confidence. A level score is the confidence-weighted mean of factors with
  confidence greater than 10. Level confidence averages all factor confidences, including
  unknown factors. M averages the resulting eight level scores and contributes to Consciousness.
- Chakra scores represent psychological themes through a philosophical framework. K
  averages all seven scores. A recommended focus needs score below 45 and confidence at
  least 40; only the lowest qualifying chakra is emphasized for healing navigation.
- Life Score uses `round(Energy * (1 - ProblemLoad))`.
  `ProblemLoad = sum(domainIndicator/100 * domainConfidence/100) / 3`, counting only domains
  with verified user excerpts and confidence above 10. An unassessed domain instead contributes
  the fixed 0.05 baseline load, matching the displayed 5% Initial estimate. Its evidence confidence
  remains zero and never grows from repeated unrelated chats.
  Energy is the base; Truth and Consciousness factor into E = T*C and receive no additional
  Life Score points. With all three domains unassessed, Life Score is round(Energy * 0.95). The score
  remains provisional if Energy inputs are unassessed. Legacy `LIFE_SCORE_WEIGHTS` is unused.
  `lifeScoreVersion=energy-evidenced-problems-v4` triggers recalculation of latest scores and
  history. Old unsupported problem ratings are cleared without another LLM call; new explicit
  problem assessments require running Instant Analysis on the source conversation.

These are product-defined reflection estimates, not clinical or scientific measurements.

## Evidence caps, history, and versioning

Initial conversation confidence is capped by user message count: fewer than 3 -> 20;
3–5 -> 40; 6–11 -> 60; 12+ -> 85. A metric with initial confidence at most 10 is neutralized
to 50. Explanations must not infer hidden causes, intelligence, diagnoses, or verified facts.

Across independent session/day contributions, supported input scores use confidence-weighted
merging. Historical merging of P or Ex uses `(oldScore*oldConfidence + newScore*newConfidence)
/ (oldConfidence+newConfidence)`; confidence is capped at `oldConfidence + 0.5*newConfidence`,
maximum 100. M and K are recalculated from the merged matrices. T, C, E and Life Score are then
recomputed from those inputs, rather than averaging Energy values or reusing stale totals.
All results stay in 0–100. An Early estimate badge appears for overall confidence below 40
or when a required Human Energy input is missing.

Historical readings and older snapshots with stored raw analyses are recomputed under the
current formula. Older records are not reinterpreted as completed quizzes, fact checks, or
intelligence assessments. Raw conversations and analysis evidence are preserved. Trend
readings show each completed analysis including intraday changes; repeated updates to one
session on one day replace its prior contribution rather than inflate the evidence count.
Analysis requires chat-analysis consent. Deleting a session recomputes the remaining history.

## Learned-weight Path B

No learned weights are enabled. This requires collecting all eight normalized signals with
a measurable outcome label, a user-level holdout (20–30%), and comparison against the fixed
baseline on unseen users. The specification suggests roughly 80–150 labelled users as an
initial heuristic, not a guarantee of adequate statistical power. Weight fitting and validation
must be performed offline before considering a change to production coefficients.
