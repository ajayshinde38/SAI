import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';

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
              to="/soul-matrix"
              className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
            >
              Return to Life Dashboard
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
                Everything shown on your Kaal Quant dashboard is a product-defined reflection inferred
                conservatively from your own conversations with SAI. It is not a medical, psychiatric,
                or scientific diagnostic instrument.
              </p>
            </div>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">1. Evidence &amp; Confidence Caps</h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Every score (0–100) carries an explicit confidence rating (0–100). When a topic was
                not discussed, SAI assigns a neutral baseline (score 50, confidence ≤ 10). Server rules
                enforce strict evidence caps: &lt;3 turns = insufficient data; 3–5 turns = max 40%
                confidence; 6–11 turns = max 60%; 12+ turns = max 85%. Scores below 40% overall
                confidence display an <strong>Early estimate</strong> badge.
              </p>
            </section>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">2. Truth, Consciousness &amp; Energy</h2>
              <ul className="text-sm text-white/80 space-y-1.5 list-disc list-inside">
                <li>
                  <strong>Truth (T)</strong>: Equal weighted blend of Inner Truth (Ti), World Truth (Tw),
                  and Knowledge Soundness (Tk).
                </li>
                <li>
                  <strong>Consciousness (C)</strong>: Equal weighted blend of Introspective Awareness (Ci),
                  Emotional Integration (Cm), and Expansive Perspective (Cx).
                </li>
                <li>
                  <strong>Energy (E)</strong>: Computed deterministically on the server as{' '}
                  <code className="text-cyan-300">round((T + C) / 2)</code>.
                </li>
              </ul>
            </section>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">3. Life Score &amp; Maslow Grouping</h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Your Life Score is computed as{' '}
                <code className="text-cyan-300">0.50 × Energy + 0.25 × World Mean + 0.25 × Maslow Mean</code>.
                Internally, SAI tracks 8 Maslow needs and groups Cognitive, Aesthetic, Self-Actualization,
                and Transcendence into the top <strong>Actualization</strong> pyramid level.
              </p>
            </section>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">4. Chakra Alignment &amp; Focus</h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Chakra scores reflect psychological themes (security → Root, emotion → Sacral, agency →
                Solar Plexus, connection → Heart, expression → Throat, clarity → Third Eye, purpose → Crown).
                Up to three chakras highlight as focus nodes only when score &lt; 45 and confidence ≥ 40.
              </p>
            </section>

            <section className="flex flex-col gap-2 border-t border-white/10 pt-5">
              <h2 className="text-base font-bold text-purple-300">5. Consent, Retries &amp; Deletion</h2>
              <p className="text-sm text-white/80 leading-relaxed">
                Telemetry runs only when your <Link to="/settings" className="text-cyan-300 underline">Chat Analysis consent</Link> is enabled.
                New analyses smoothly blend into your longitudinal baseline. Deleting any session immediately
                removes its analysis and recomputes your dashboard history.
              </p>
            </section>
          </div>
        </div>
      </div>
    </AuroraBackground>
  );
}
