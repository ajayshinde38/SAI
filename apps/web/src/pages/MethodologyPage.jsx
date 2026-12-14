import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';
import { DEFAULT_HUMAN_TRUTH_WEIGHTS, DEFAULT_HUMAN_CONSCIOUSNESS_WEIGHTS, INITIAL_WORLD_PROBLEM_SCORE } from '@sai/shared';

export default function MethodologyPage() {
  const navigate = useNavigate();

  return (
    <AuroraBackground>
      <div className="min-h-screen text-white pt-10 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <button
              onClick={() => navigate(-1)}
              className="px-4 py-2 rounded-full bg-white/5 hover:bg-white/10 text-sm text-white border border-white/10 cursor-pointer"
            >
              ← Back
            </button>
            <Link
              to="/life-on-dashboard"
              className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
            >
              Return to Life on Dashboard
            </Link>
          </div>

          <div className="bg-[#0D0A21]/85 backdrop-blur-2xl p-6 sm:p-8 rounded-3xl border border-white/10 shadow-2xl flex flex-col gap-6">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs font-semibold mb-3">
                Reflective Framework · Not Medical Advice
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold font-['Poppins'] text-white">
                Telemetry &amp; Life Score Methodology
              </h1>
              <p className="text-sm text-white/75 mt-2 leading-relaxed">
                Your dashboard combines conversation estimates, conservative starting values, and
                server-calculated scores. Energy is the base of Life Score; Truth and Consciousness
                are its factors. These product indicators are not clinical measurements.
              </p>
            </div>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">1. Evidence &amp; Confidence Caps</h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Scores and confidence are separate, both on a 0–100 scale. Most unassessed inputs
                use score 50 with zero or low confidence; My World uses the separate initial baseline
                described below. Initial confidence is capped by user message count: fewer than 3
                turns → 20%; 3–5 → 40%; 6–11 → 60%; 12+ → 85%. Instant Analysis needs at least
                3 user turns. A score with initial confidence at most 10 is normally neutralized to 50.
                Confidence is an evidence heuristic, not a probability that the estimate is correct.
              </p>
              <p className="text-sm text-white/70 leading-relaxed">
                Overall confidence is the rounded average of 20 confidences: Truth, Consciousness,
                three World areas, seven chakras, and eight Maslow levels. The Early estimate badge
                appears when that average is below 40% or required Human Energy inputs are missing.
              </p>
            </section>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">2. Truth, Consciousness &amp; Energy</h2>
              <ul className="text-sm text-white/80 space-y-1.5 list-disc list-inside">
                <li>
                  <strong>Truth (T)</strong>: αP + βW + γA, using Personal Truth, World Truth,
                  and AI-Verified Truth. Default weights: {DEFAULT_HUMAN_TRUTH_WEIGHTS.join(', ')}.
                </li>
                <li>
                  <strong>Consciousness (C)</strong>: δIₙ + εIₘ + ζEₓ + ηM + θK: Innate Intelligence,
                  Implicit Knowledge, Explicit Knowledge, Maslow Development, and Chakra Integration.
                  Provisional default weights: {DEFAULT_HUMAN_CONSCIOUSNESS_WEIGHTS.join(', ')}, respectively.
                </li>
                <li>
                  <strong>Energy (E)</strong>: Computed deterministically on the server as{' '}
                  <code className="text-cyan-300">round(100 × T × C)</code>, where T and C are
                  calculated on the 0–1 scale without intermediate rounding. Both sets of weights sum to 1.
                </li>
              </ul>
              <div className="rounded-xl border border-cyan-400/15 bg-cyan-400/5 p-3 text-xs sm:text-sm text-cyan-200 font-mono space-y-2 break-words">
                <p>T = {DEFAULT_HUMAN_TRUTH_WEIGHTS.map((weight, index) => `${weight} × ${['P', 'W', 'A'][index]}`).join(' + ')}</p>
                <p>C = {DEFAULT_HUMAN_CONSCIOUSNESS_WEIGHTS.map((weight, index) => `${weight} × ${['Iₙ', 'Iₘ', 'Eₓ', 'M', 'K'][index]}`).join(' + ')}</p>
                <p>E = T × C</p>
                <p>Energy % = round(100 × T × C)</p>
              </div>
              <p className="text-sm text-white/70 leading-relaxed">
                Inputs in these equations are divided by 100 first. For example, T = 0.8 and C = 0.7
                give Energy = 56%. Multiplication uses unrounded T and C; displayed percentages are
                rounded afterward. Each weight group is normalized to sum to 1 and can be configured
                on the server. Consciousness weights are provisional choices, not learned coefficients.
                M is the rounded average of eight Maslow scores; K is the rounded average of seven chakra scores.
              </p>
              <p className="text-sm text-white/70">This is the fixed-weight implementation of the Human Energy specification.
                It is not a learned or validated prediction model. World knowledge quizzes, independent AI claim
                checks, reasoning assessments, and behavioral tasks have not been collected here; their inputs
                remain neutral (0.5) with zero confidence. Personal reflection and reported learning provide
                provisional inputs. Maslow and chakra inputs currently summarize conversation estimates and
                have not yet been replaced by the specification’s self-report surveys. Composite T and C
                confidence uses the same weighted average of input confidences; Energy confidence is the lower of the two.</p>
            </section>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">3. My World: Conservative Problem Indicators</h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Business, Family, and Friend bars show provisional problem indicators; lower is better.
                Unassessed areas display ≈{INITIAL_WORLD_PROBLEM_SCORE}% as an initial product baseline
                with zero evidence confidence, not an inferred problem. Colors identify the areas.
                A chat-backed assessment needs confidence above 10 and a user excerpt of at least
                12 characters matched to an actual user message. Matching verifies the source;
                interpreting the excerpt and estimating severity remain AI judgments. Balance scores
                are never inverted to invent problems, and work strain is not copied to family or friends.
              </p>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs sm:text-sm text-cyan-200 font-mono space-y-2">
                <p>n = supported session/day contributions for this area</p>
                <p>Ceiling = 3 × n, when n ≤ 10</p>
                <p>Ceiling = min(100, 30 + 5 × (n − 10)), when n &gt; 10</p>
                <p>Indicator = min(reported severity estimate, ceiling)</p>
              </div>
              <p className="text-sm text-white/70 leading-relaxed">
                The first supported contribution allows at most 3/100; the tenth allows at most 30/100.
                More evidence expands the ceiling, not a requirement for the indicator to rise.
                Unrelated chats do not raise the contribution count. These intentionally conservative
                indicators are not literal severity measurements. The original severity estimate is retained separately.
              </p>
            </section>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">4. Current Life Score: Energy as the Base</h2>
              <div className="rounded-xl border border-cyan-400/15 bg-cyan-400/5 p-3 text-xs sm:text-sm text-cyan-200 font-mono space-y-2">
                <p>Assessed area load = (indicator ÷ 100) × (confidence ÷ 100)</p>
                <p>Unassessed area load = {INITIAL_WORLD_PROBLEM_SCORE / 100}</p>
                <p>Problem load = (Business load + Family load + Friend load) ÷ 3</p>
                <p>Life Score = round(Energy % × (1 − problem load))</p>
              </div>
              <p className="text-sm text-white/80 leading-relaxed">
                Truth and Consciousness already contribute through E = T × C and receive no separate
                Life Score points. Lower evidence-weighted problem load preserves more Energy.
                The unassessed {INITIAL_WORLD_PROBLEM_SCORE}% baseline is an explicit exception to
                confidence weighting: it contributes {INITIAL_WORLD_PROBLEM_SCORE / 100} load even though evidence confidence is zero.
                With all three areas unassessed and Energy = 60%, Life Score is round(60 × 0.95) = 57/100.
                Scores are clamped to 0–100. An example calculation does not establish a person’s actual wellbeing.
              </p>
            </section>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">5. Maslow Triangle &amp; Highlighted Need</h2>
              <p className="text-sm text-white/80 leading-relaxed">
                The triangle shows all eight framework levels. Only the eligible need with the highest
                confidence is highlighted, together with its Growth or Deficiency section. Other levels
                have no implied scores. Each discussed factor is estimated independently; unmentioned
                factors stay unknown. Chakra scores are never used to fill missing Maslow evidence.
              </p>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs sm:text-sm text-cyan-200 font-mono space-y-2">
                <p>Level score = round(Σ(factor score × confidence) ÷ Σ(confidence))</p>
                <p>Level confidence = round(Σ(all factor confidences) ÷ number of factors)</p>
              </div>
              <p className="text-sm text-white/70 leading-relaxed">
                The score uses only factors with confidence above 10; confidence averages all factors,
                including unknown ones. One supported factor makes a level eligible even when overall
                coverage is low; its confidence is not increased to force a highlight. With no supported
                factors, the model keeps a neutral score of 50 and does not highlight that level.
                Older readings without factor details need direct level confidence above 10.
                Confidence ties use the framework’s bottom-to-top order, not satisfaction scores.
              </p>
            </section>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">6. Chakra Alignment &amp; Focus</h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Chakra scores reflect psychological themes (security → Root, emotion → Sacral, agency →
                Solar Plexus, connection → Heart, expression → Throat, clarity → Third Eye, purpose → Crown).
                A recommended chakra highlights only when score &lt; 45 and confidence ≥ 40; the lowest qualifying score is selected.
              </p>
            </section>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">7. Trends &amp; Combining Conversations</h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Weekly (7 days), Monthly (30 days), and Quarterly (90 days) filter the time window;
                they do not average the readings. Each dot is a completed analysis with the cumulative
                scores recalculated at its timestamp. The summary cards show the selected dot, or the
                latest by default. A revised analysis replaces the same session’s contribution for
                that day, so repeated analysis does not inflate the evidence count.
              </p>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs sm:text-sm text-cyan-200 font-mono space-y-2 break-words">
                <p>Merged score = round((old score × old confidence + new score × new confidence) ÷ (old confidence + new confidence))</p>
                <p>Merged confidence = round(min(100, old confidence + 0.5 × new confidence))</p>
              </div>
              <p className="text-sm text-white/70 leading-relaxed">
                Supported inputs merge with confidence weighting, then Energy and Life Score are
                recalculated. If both confidences are zero, the generic merge uses the plain score
                average. World areas without verified evidence keep their initial baseline rather
                than accumulating confidence. The World ceiling is applied after merging the underlying
                severity estimates. Maslow levels are recalculated from their merged factors.
              </p>
            </section>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">8. Consent &amp; Saved Readings</h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Telemetry runs only when <Link to="/settings" className="text-cyan-300 underline">Update my Life Dashboard</Link> is enabled in User Profile.
                Saved readings are recalculated with the current formula when the source analyses are
                available. Old unsupported problem ratings are replaced by the initial baseline;
                running Instant Analysis on an existing conversation can add quote-backed evidence.
                Deleting a session removes its analysis and recomputes the remaining dashboard history.
                Turning analysis off stops new analysis, including saving an analysis if consent was
                withdrawn during its model request; it does not erase results already stored.
              </p>
              <p className="text-sm text-white/70 leading-relaxed">
                Messages and relevant context are processed by the configured AI provider. Ordinary
                chat may save summaries and memories; those can be reviewed, corrected, or cleared
                in User Profile. Personalisation scores are optional reflection aids, not diagnoses or
                verified facts about you. Profile photos are used for display rather than face recognition.
                Read the <Link to="/privacy" className="text-cyan-200 underline">privacy notice</Link> for
                processing purposes, service providers, retention limits, and the operator’s rights-request
                contact. The notice uses India’s DPDP framework as a reference; this methodology is not
                a legal compliance certification.
              </p>
            </section>
          </div>
        </div>
      </div>
    </AuroraBackground>
  );
}
