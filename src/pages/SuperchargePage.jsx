import React, { useState } from 'react';
import AuroraBackground from '../components/AuroraBackground';
import ToastBanner from '../components/ToastBanner';
import {
  FaDollarSign,
  IoFlashSharp,
  IoShieldCheckmarkOutline,
  IoSparkles,
  MdFileDownload,
  MdTrendingUp,
} from '../components/Icons';
import { getChatAppUrl } from '../utils/env';

export default function SuperchargePage() {
  const [selectedId, setSelectedId] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const redirectToChat = () => {
    let email = '';
    let firstName = '';
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw =
          window.localStorage.getItem('@spiritual_register_user') ||
          window.localStorage.getItem('@active_auth_session');
        if (raw) {
          const parsed = JSON.parse(raw);
          email = parsed.email || '';
          firstName =
            parsed.firstName ||
            parsed.first_name ||
            (parsed.full_name ? parsed.full_name.split(' ')[0] : '');
        }
      }
    } catch {
      // ignore
    }

    const params = new URLSearchParams();
    if (email) params.set('email', email);
    if (firstName) params.set('firstName', firstName);
    const qs = params.toString();
    window.location.href = getChatAppUrl(qs ? `?${qs}` : '');
  };

  const handleStartSupercharging = () => {
    showToast('✨ Supercharging your consciousness & energy field...');
    setTimeout(() => {
      redirectToChat();
    }, 1200);
  };

  const highlights = [
    {
      id: '1',
      icon: <IoFlashSharp size={24} color="#00e5ff" />,
      title: 'Under 10-Min Micro Tasks',
      desc: 'Complete quick AI tasks to build steady passive earnings.',
    },
    {
      id: '2',
      icon: <MdTrendingUp size={24} color="#ffe57f" />,
      title: 'Automated Yield',
      desc: 'Let AI optimize your free time into high-value streams.',
    },
    {
      id: '3',
      icon: <IoShieldCheckmarkOutline size={24} color="#10b981" />,
      title: 'Zero Capital Required',
      desc: '100% free entrance with instant payout setup.',
    },
  ];

  return (
    <AuroraBackground>
      <ToastBanner message={toastMsg} />
      <div className="supercharge-container">
        <div className="supercharge-header-section">
          <div className="supercharge-logo-glow">
            <img src="/logo.png" alt="Logo" className="supercharge-logo-img" />
          </div>
          <h1 className="supercharge-title">Additional Supercharge</h1>
          <p className="supercharge-subtitle">
            Get passive income with free time under 10 minutes
          </p>
        </div>

        <div className="supercharge-action-cards-grid">
          <div
            className="supercharge-circle-card"
            onClick={() => showToast('Passive income tools activated.')}
          >
            <div className="supercharge-gold-circle">
              <FaDollarSign size={34} />
            </div>
            <h3 className="supercharge-card-label">PASSIVE INCOME</h3>
            <p className="supercharge-card-subtext">&lt; 10 Mins / Day</p>
          </div>

          <div
            className="supercharge-circle-card"
            onClick={() => showToast('Downloading free supercharge pack...')}
          >
            <div className="supercharge-free-badge">FREE</div>
            <div className="supercharge-cyan-circle">
              <MdFileDownload size={38} />
            </div>
            <h3 className="supercharge-card-label">FREE DOWNLOAD</h3>
            <p className="supercharge-card-subtext">Instant Access</p>
          </div>
        </div>

        <div className="supercharge-features-section">
          <h2 className="supercharge-section-header">SUPERCHARGE HIGHLIGHTS</h2>
          <div className="supercharge-feature-grid">
            {highlights.map((item) => {
              const isSelected = selectedId === item.id;
              return (
                <div
                  key={item.id}
                  className={`supercharge-feature-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedId(isSelected ? null : item.id)}
                >
                  <div className="supercharge-feature-icon-box">{item.icon}</div>
                  <div>
                    <h3 className="supercharge-feature-title">{item.title}</h3>
                    <p className="supercharge-feature-desc">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <button className="supercharge-primary-btn" onClick={handleStartSupercharging}>
          <IoSparkles size={20} />
          <span>Start Supercharging</span>
        </button>

        <p className="supercharge-footer-text">
          I AM NOT PERFECT. LET&apos;S TRANSCEND CONSCIOUSNESS
        </p>
      </div>
    </AuroraBackground>
  );
}
