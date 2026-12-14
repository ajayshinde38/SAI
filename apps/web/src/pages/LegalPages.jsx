import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';
import { LEGAL_CONTACT, PRIVACY_SOURCES } from '../config/legal';
import { INDIA_SUPPORT } from '@sai/shared';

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
            <div className="flex items-center justify-end flex-wrap gap-3 text-xs text-cyan-300">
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

function Section({ title, children }) {
  return <section className="space-y-2 border-t border-white/10 pt-4">
    <h2 className="text-base font-bold text-purple-200">{title}</h2>{children}
  </section>;
}

function PrivacyContact() {
  return <p>{LEGAL_CONTACT.operator} operates {LEGAL_CONTACT.brand}, including SAI and Digital Twin.
    For personal-data requests or grievances, email{' '}
    <a className="text-cyan-200 underline" href={'mailto:' + LEGAL_CONTACT.email}>{LEGAL_CONTACT.email}</a>.
    Describe your request and account email; do not send passwords, OTPs, identity documents, or private chat histories unless securely requested.
  </p>;
}

function OfficialPrivacySources() {
  return <p className="text-xs text-white/55">India reference framework:{' '}
    <a href={PRIVACY_SOURCES.act} target="_blank" rel="noreferrer" className="underline">DPDP Act, 2023</a>,{' '}
    <a href={PRIVACY_SOURCES.rules} target="_blank" rel="noreferrer" className="underline">DPDP Rules, 2025</a>, and{' '}
    <a href={PRIVACY_SOURCES.commencement} target="_blank" rel="noreferrer" className="underline">phased commencement notification</a>.
    Applicability depends on the provisions in force. This notice does not certify compliance.
  </p>;
}

export function TermsPage() {
  return <LegalShell badge="India-focused terms · Operator review required" title="Terms of Service">
    <p className="text-xs text-white/50">Updated {LEGAL_CONTACT.reviewed}</p>
    <PrivacyContact />
    <Section title="1. Using Kaal Quant">
      <p>The service is intended for adults aged 18 and over. It currently relies on age confirmation;
        it does not offer a parental-consent or guardian-verification workflow. Use an account you are
        authorised to control and keep sign-in credentials private.</p>
    </Section>
    <Section title="2. Reflection, not professional care">
      <p>SAI is an AI reflection companion. Digital Twin is a personalised AI representation, not a
        person, clinician, or legal agent. Dashboard scores, Maslow and chakra themes, and sound practices
        are product-defined reflections, not diagnoses, clinical measurements, or guaranteed outcomes.
        AI answers may be incomplete or wrong. Check important outputs before acting, and seek qualified
        medical, mental-health, legal, or financial advice when appropriate.</p>
    </Section>
    <Section title="3. Your content and responsible use">
      <p>You retain your rights in the content you provide. By submitting it, you authorise the processing
        needed for your requested chat, file task, or enabled feature, including using your name and
        uploaded photo for personalisation (such as your Seeker profile and Digital Twin) and service
        data usage as described in the Privacy Notice. Share only data you have permission
        to use; avoid other people’s confidential details. Do not use the service for impersonation,
        unlawful activity, harmful instructions, or unauthorised access. Review generated files and code
        before running or sharing them. Availability and usage limits may change.</p>
    </Section>
    <Section title="4. Choices, accounts, and privacy">
      <p>Optional Life Dashboard analysis and personalised Twin use have separate controls in{' '}
        <Link to="/settings" className="text-cyan-200 underline">User Profile</Link>.
        Turning them off stops new optional use; it is not a request to delete existing records.
        You can edit saved memories, download app data, and request account deletion. Deletion may be
        processed asynchronously. Read the <Link to="/privacy" className="text-cyan-200 underline">privacy notice</Link> for scope and limits.</p>
    </Section>
    <Section title="5. Safety and human support">
      <p>Chat is not an emergency service and is not continuously monitored by a human. Automated safety
        detection can miss important signals. Kaal Quant does not automatically contact emergency services
        or someone you know. If you need urgent help, use{' '}
        <Link to="/crisis" className="text-cyan-200 underline">Crisis &amp; Human Support</Link>.</p>
    </Section>
    <Section title="6. Rights and changes">
      <p>Nothing here removes protections or remedies available under applicable Indian law. Privacy requests
        and grievances can be sent to the contact above. Material changes should be reflected in the dated
        notice and, where required, a renewed choice before new processing. These terms and operational
        practices need legal review before a public compliance claim.</p>
    </Section>
    <OfficialPrivacySources />
  </LegalShell>;
}

export function PrivacyPage() {
  return <LegalShell badge="Privacy notice · India DPDP framework" title="Privacy Notice">
    <p className="text-xs text-white/50">Updated {LEGAL_CONTACT.reviewed}</p>
    <PrivacyContact />
    <Section title="1. Data used and why">
      <ul className="list-disc pl-5 space-y-2">
        <li><strong>Account:</strong> your sign-in identifier/email, display name, profile photo, time zone,
          reply language, age confirmation, and recorded privacy choices are collected and used for sign-in,
          personalisation (including your Seeker profile, greetings, and Digital Twin), and service data usage.</li>
        <li><strong>Conversations:</strong> messages, session titles/summaries, and selected saved memories
          support chat continuity. Memory suggestions may be extracted automatically from chats;
          the User Profile page lets you review, correct, and remove saved memories.</li>
        <li><strong>Optional features:</strong> enabled Dashboard analysis uses chats to create reflection
          scores and insights. Enabled Twin use draws on your profile, memories and insights, plus text
          attachments you choose to provide. Healing activity records support the practice features you use.</li>
        <li><strong>Photos and voice:</strong> your uploaded photo and name are taken for personalisation and
          data usage across your profile and Digital Twin;
          the green Twin filter is a display effect. The app does not extract face templates or perform
          face recognition. If enabled, browser speech recognition processes voice input through the browser/provider.</li>
        <li><strong>Service records:</strong> consent history, operational jobs, usage and security records
          support reliability, account management, and troubleshooting.</li>
      </ul>
    </Section>
    <Section title="2. Choices you control">
      <p>The two optional switches in <Link to="/settings" className="text-cyan-200 underline">User Profile</Link>
        {' '}can be changed without enabling the other. Revocation stops new use of the relevant optional
        feature, subject to an already-sent model request. It does not undo earlier processing or erase
        stored results. Ordinary chat still processes messages and may save memories. Clearing memories
        removes saved facts, insights and session summaries; it does not delete the original chat messages
        or disable future memory extraction. Delete source chats or your account for broader removal.</p>
    </Section>
    <Section title="3. Providers and processing locations">
      <p>The configured service uses Clerk for sign-in, DeepSeek for AI generation, and Neon Postgres for
        hosted application data and photo storage; local development may use local storage on the server.
        Relevant messages, summaries, selected memories and attachment text may be sent to the AI provider
        to answer your request. The app does not train its own model on these conversations. Provider
        retention, model-use terms and processing countries depend on provider agreements and deployment;
        this notice does not promise provider zero retention, no provider training, or India-only storage.</p>
    </Section>
    <Section title="4. Access, correction, erasure, and grievances">
      <p>Download your JSON export for a copy of app-held data; correct your profile and saved memories
        in User Profile. You can delete chats, clear memories, or request account deletion. For data access
        questions, other corrections or erasure, withdrawal queries, a grievance, or nomination-related
        requests where applicable, contact {LEGAL_CONTACT.email}. Identity may need proportionate
        verification. Grievances should first be raised with the operator; any statutory escalation depends
        on applicable law and the official complaint mechanism. A nomination workflow is not built into the app.</p>
    </Section>
    <Section title="5. Retention, deletion, and safeguards">
      <p>App records currently remain until you remove them or account deletion is processed; an automatic
        expiry period is not configured. Account deletion removes the active account’s app records and
        uploaded avatars, and the configured sign-in account, through the deletion process. It is not
        immediate and does not guarantee instant removal of provider logs or backups. Any legally required
        retention must be limited to its lawful purpose. Access controls and signed photo URLs reduce
        exposure, but chats are not end-to-end encrypted and no service can promise zero risk.</p>
    </Section>
    <Section title="6. Children and sensitive information">
      <p>This version is intended for adults aged 18 and over and does not implement verifiable parental
        consent. Do not submit children’s personal information, identity documents, credentials, or other
        people’s private information unnecessarily. Avoid sharing more detail than your requested feature needs.</p>
    </Section>
    <Section title="7. Keeping this notice accurate">
      <p>The operator must maintain provider arrangements, security and incident-response procedures,
        retention decisions, and a working grievance channel. New purposes require an updated notice and
        the appropriate choice. Translated privacy/consent notices and formal legal review remain operational
        readiness work; changing the chat reply language does not translate this notice.</p>
    </Section>
    <OfficialPrivacySources />
  </LegalShell>;
}

export function CrisisPage() {
  return <LegalShell badge="Human support · India" title="Crisis &amp; Human Support">
    <p>If things feel overwhelming, you can reach out to someone who can help. SAI is an AI companion,
      not a crisis responder, and this chat is not continuously monitored. Automated detection may miss
      danger and does not dispatch emergency help.</p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <section className="p-5 rounded-2xl bg-rose-500/10 border border-rose-400/25 space-y-3">
        <h2 className="text-base font-bold text-rose-200">Immediate danger in India</h2>
        <p>Call emergency services or ask someone nearby to help you call. If possible, stay with a trusted person while you seek support.</p>
        <a className="inline-flex rounded-xl px-4 py-2 bg-rose-300 text-black font-semibold" href={INDIA_SUPPORT.emergencyHref}>Call {INDIA_SUPPORT.emergencyPhone}</a>
        <p className="text-xs text-white/60">Police, fire and medical emergencies.{' '}
          <a className="underline" href={INDIA_SUPPORT.emergencySource} target="_blank" rel="noreferrer">MHA emergency information</a></p>
      </section>
      <section className="p-5 rounded-2xl bg-cyan-500/10 border border-cyan-400/25 space-y-3">
        <h2 className="text-base font-bold text-cyan-200">Tele-MANAS · mental-health support</h2>
        <p>Government of India mental-health support, available 24/7 and toll-free. Speak with a trained counsellor.</p>
        <a className="inline-flex rounded-xl px-4 py-2 bg-cyan-200 text-black font-semibold" href={INDIA_SUPPORT.mentalHealthHref}>Call {INDIA_SUPPORT.mentalHealthPhone}</a>
        <p className="text-xs"><a className="text-cyan-200 underline" href={INDIA_SUPPORT.mentalHealthWebsite} target="_blank" rel="noreferrer">Official Tele-MANAS website</a></p>
      </section>
    </div>
    <Section title="Outside India">
      <p>Contact your local emergency service for immediate danger, or a qualified mental-health support
        service where you are. Indian numbers may not connect from other countries.</p>
    </Section>
    <Section title="Your privacy when seeking help">
      <p>The linked services are independent of Kaal Quant and have their own privacy practices. Calling
        or opening their sites does not send your SAI chat history from this page. You do not need to
        provide a chat transcript here to use these resources.</p>
    </Section>
    <p className="text-xs text-white/50">Resources checked {INDIA_SUPPORT.reviewed}. If a service is unavailable,
      use local emergency services or a nearby hospital and reach a trusted person.</p>
  </LegalShell>;
}
