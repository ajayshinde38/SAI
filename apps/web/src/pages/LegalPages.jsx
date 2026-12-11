import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';

function LegalShell({ badge, title, children }) {
  const navigate = useNavigate();

  return (
    <AuroraBackground>
      <div className="min-h-screen text-white pt-10 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-4 py-2 rounded-full bg-white/5 hover:bg-white/10 text-sm text-white border border-white/10 cursor-pointer"
            >
              ← Back
            </button>
            <div className="flex items-center gap-4 text-xs text-cyan-300">
              <Link to="/methodology" className="hover:underline">
                Methodology
              </Link>
              <Link to="/privacy" className="hover:underline">
                Privacy
              </Link>
              <Link to="/terms" className="hover:underline">
                Terms
              </Link>
              <Link to="/crisis" className="hover:underline">
                Crisis Help
              </Link>
            </div>
          </div>

          <div className="bg-[#0D0A21]/85 backdrop-blur-2xl p-6 sm:p-8 rounded-3xl border border-white/10 shadow-2xl flex flex-col gap-5">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs font-semibold mb-3">
                {badge}
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold font-['Poppins'] text-white">
                {title}
              </h1>
            </div>
            <div className="text-sm text-white/80 leading-relaxed space-y-4">{children}</div>
          </div>
        </div>
      </div>
    </AuroraBackground>
  );
}

export function TermsPage() {
  return (
    <LegalShell badge="Draft — Requires Legal Review" title="Terms of Service">
      <p>
        These Terms of Service govern your use of <strong>Kaal Quant / SAI</strong> (&ldquo;the
        Service&rdquo;). This text is a draft provided for pre-launch preparation and requires
        formal legal review before public release.
      </p>
      <section className="space-y-1.5 border-t border-white/10 pt-4">
        <h2 className="text-base font-bold text-purple-300">1. Eligibility (18+)</h2>
        <p>
          You confirm that you are at least 18 years of age and legally permitted to use
          reflective digital wellbeing tools in your jurisdiction.
        </p>
      </section>
      <section className="space-y-1.5 border-t border-white/10 pt-4">
        <h2 className="text-base font-bold text-purple-300">2. Not Medical or Clinical Advice</h2>
        <p>
          SAI, the Life Dashboard (Truth, Consciousness, Energy, Maslow Matrix, Chakra Alignment),
          Solfeggio sound practice, the Aura Scanner, and Digital Twin are reflective self-inquiry
          tools. They do not provide medical, psychological, psychiatric, legal, or financial advice,
          diagnoses, or treatment.
        </p>
      </section>
      <section className="space-y-1.5 border-t border-white/10 pt-4">
        <h2 className="text-base font-bold text-purple-300">3. Safety &amp; Crisis Support</h2>
        <p>
          If you are in immediate distress or thinking about harming yourself, discontinue automated
          chat and reach trusted human support or local emergency services immediately. See our{' '}
          <Link to="/crisis" className="text-cyan-300 underline">
            Crisis Resources
          </Link>{' '}
          page.
        </p>
      </section>
      <section className="space-y-1.5 border-t border-white/10 pt-4">
        <h2 className="text-base font-bold text-purple-300">4. Your Content &amp; Fair Use</h2>
        <p>
          You retain ownership of what you write. Automated daily usage limits apply to preserve
          reliability and service availability for everyone.
        </p>
      </section>
    </LegalShell>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell badge="Draft — Requires Legal Review" title="Privacy Policy">
      <p>
        This Privacy Policy explains how <strong>Kaal Quant / SAI</strong> handles your personal
        data. This text is a draft provided for pre-launch review.
      </p>
      <section className="space-y-1.5 border-t border-white/10 pt-4">
        <h2 className="text-base font-bold text-purple-300">1. What We Collect &amp; Explicit Consent</h2>
        <ul className="list-disc list-inside space-y-1">
          <li>
            <strong>Account &amp; Preferences</strong>: Display name, timezone, preferred language,
            18+ confirmation, and consent audit records.
          </li>
          <li>
            <strong>Conversations &amp; Memory</strong>: Chat messages, rolling session summaries,
            and voluntary reflective memory facts (viewable, editable, and deletable in Settings).
          </li>
          <li>
            <strong>Optional Analytics</strong>: Session telemetry, Healing practice durations,
            non-image Aura emotion vectors, and Digital Twin configuration run only with your
            explicit consent.
          </li>
        </ul>
      </section>
      <section className="space-y-1.5 border-t border-white/10 pt-4">
        <h2 className="text-base font-bold text-purple-300">2. Aura Camera &amp; Biometric Privacy</h2>
        <p>
          Camera frames for Aura scanning are processed <strong>strictly on your device</strong> in
          browser memory. No camera images or video frames are uploaded or stored on our servers.
          Only averaged emotion percentages, energy band, archetype, and suggested chakra are stored
          when consented. Any optional 128-D face descriptor is strictly 1:1 for your own account
          and can be erased anytime via <strong>Delete My Face Data</strong> in Settings.
        </p>
      </section>
      <section className="space-y-1.5 border-t border-white/10 pt-4">
        <h2 className="text-base font-bold text-purple-300">3. Data Rights (Export &amp; Hard Delete)</h2>
        <p>
          You can download all stored account data in JSON format or permanently delete your
          account, messages, telemetry, storage avatars, and authentication record at any time from{' '}
          <Link to="/settings" className="text-cyan-300 underline">
            Settings &amp; Privacy
          </Link>
          .
        </p>
      </section>
    </LegalShell>
  );
}

export function CrisisPage() {
  return (
    <LegalShell badge="Support &amp; Helplines" title="Crisis &amp; Human Support Resources">
      <p>
        You do not have to carry heavy moments alone. SAI is an AI reflection companion and cannot
        provide crisis intervention or emergency medical care. If you or someone near you is in
        danger or thinking about self-harm, please reach out to real human help right now:
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-400/30 space-y-1">
          <div className="text-xs uppercase tracking-wider font-bold text-rose-300">India</div>
          <div className="text-base font-bold text-white">Tele-MANAS: 14416</div>
          <div className="text-xs text-white/80">Toll-free alternative: 1-800-891-4416</div>
          <div className="text-xs text-white/80">Emergency Services: 112</div>
        </div>
        <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 space-y-1">
          <div className="text-xs uppercase tracking-wider font-bold text-cyan-300">
            Outside India
          </div>
          <div className="text-base font-bold text-white">Find A Helpline</div>
          <div className="text-xs text-white/80">
            Visit{' '}
            <a
              href="https://findahelpline.com"
              target="_blank"
              rel="noreferrer"
              className="text-cyan-300 underline"
            >
              findahelpline.com
            </a>{' '}
            or call your local emergency number immediately.
          </div>
        </div>
      </div>
      <p className="text-xs text-white/65 pt-2">
        Notice: Crisis copy is awaiting final owner review prior to public launch.
      </p>
    </LegalShell>
  );
}
