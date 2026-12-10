import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CircleCheck,
  Cpu,
  Lock,
  LogIn,
  RefreshCw,
  Shield,
  UserPlus,
} from 'lucide-react';
import AuroraBackground from '../components/AuroraBackground';
import Modal from '../components/Modal';
import ToastBanner from '../components/ToastBanner';
import { IoClose, IoDownloadOutline, IoLogoInstagram } from '../components/Icons';
import {
  AppSignInButton,
  AppSignUpButton,
  AppUserButton,
  useAppAuth,
} from '../context/AuthWrapper';
import { AURA_THEMES } from '../data/auraThemes';
import { auraPredictor } from '../services/auraPredictor';
import { isSupabaseConfigured, supabase, supabaseService } from '../services/supabaseService';
import { getChatAppUrl } from '../utils/env';

export default function ScanPage() {
  const { isSignedIn, user, isLoaded } = useAppAuth();

  const checkIsAuthenticated = () => {
    if (isSignedIn) return true;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const keys = ['@active_auth_session', '@spiritual_register_user', 'user_profile'];
        for (const k of keys) {
          const raw = window.localStorage.getItem(k);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.email && parsed.isGuest !== true) return true;
          }
        }
      }
    } catch {
      // ignore
    }
    return false;
  };

  const [isAuthenticated, setIsAuthenticated] = useState(checkIsAuthenticated);
  useEffect(() => {
    setIsAuthenticated(checkIsAuthenticated());
  }, [isSignedIn, user, isLoaded]);

  const [, setDbStatus] = useState({
    connected: false,
    mode: 'checking',
    message: 'Connecting to DB...',
  });
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [, setLocationReady] = useState(false);
  const [stream, setStream] = useState(null);
  const [, setCameraError] = useState(null);
  const [logs, setLogs] = useState(() =>
    checkIsAuthenticated()
      ? ['Initializing sentiment analysis scanner...', 'Awaiting camera activation...']
      : [
          'Sentiment analysis scanner initialized.',
          'Identity verification required.',
          'Please Sign In or Sign Up to unlock camera & scan.',
        ]
  );

  const appendLog = (msg) => {
    if (msg) setLogs((prev) => [...prev, msg]);
  };

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const scanCompletedRef = useRef(false);
  const scanRunningRef = useRef(false);

  const [aiReady] = useState(true);
  const [capturedImage, setCapturedImage] = useState(null);
  const [, setMatchState] = useState(null);
  const [scanComplete, setScanComplete] = useState(false);
  const [modelsReady, setModelsReady] = useState(false);
  const [prediction, setPrediction] = useState(null);

  useEffect(() => {
    if (isAuthenticated && !cameraActive && !stream && !scanComplete) {
      setCameraModalOpen(true);
    }
  }, [isAuthenticated, cameraActive, stream, scanComplete]);

  const [studioOpen, setStudioOpen] = useState(false);
  const [selectedTheme, setSelectedTheme] = useState('violet');
  const [toastMsg, setToastMsg] = useState(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  useEffect(() => {
    supabaseService.checkConnection().then(setDbStatus);
  }, []);

  useEffect(() => {
    if (isSignedIn && user) {
      const email = user.primaryEmailAddress?.emailAddress || user.email || '';
      const firstName =
        user.firstName || (user.fullName ? user.fullName.split(' ')[0] : 'Archer');
      const lastName = user.lastName || '';
      const fullName = user.fullName || `${firstName} ${lastName}`.trim();
      const sessionData = {
        firstName,
        lastName,
        fullName,
        email,
        isGuest: false,
      };
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem('@spiritual_register_user', JSON.stringify(sessionData));
          window.localStorage.setItem('@active_auth_session', JSON.stringify(sessionData));
          window.localStorage.setItem('user_profile', JSON.stringify(sessionData));
        }
      } catch {
        // ignore
      }
      appendLog(`Authenticated via Clerk as ${fullName}.`);
      if (isSupabaseConfigured && supabase && email) {
        supabase
          .from('users')
          .upsert(
            [
              {
                email,
                first_name: firstName,
                last_name: lastName,
                password_hash: '',
                updated_at: new Date().toISOString(),
              },
            ],
            { onConflict: 'email' }
          )
          .then(() => {})
          .catch(() => {});
      }
    }
  }, [isSignedIn, user]);

  useEffect(() => {
    import('../services/faceRecognitionService').then(async (mod) => {
      const service = mod.default;
      appendLog('Loading sentiment recognition AI models...');
      const ok = await service.loadModels();
      setModelsReady(ok);
      appendLog(
        ok ? 'AI models loaded. Ready for scanning.' : 'AI model loading fallback active.'
      );
    });
  }, []);

  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current
        .play()
        .catch((err) => console.log('Camera video play error:', err));
    }
  }, [stream, cameraActive]);

  useEffect(() => {
    if (
      isAuthenticated &&
      cameraActive &&
      stream &&
      aiReady &&
      modelsReady &&
      !scanCompletedRef.current &&
      !scanRunningRef.current &&
      !scanComplete
    ) {
      let mounted = true;
      scanRunningRef.current = true;

      (async () => {
        if (!mounted) return;
        appendLog('Scanning sentiment field with neural network...');
        await new Promise((r) => setTimeout(r, 1800));
        if (!mounted || !videoRef.current) {
          scanRunningRef.current = false;
          return;
        }

        const faceService = (await import('../services/faceRecognitionService')).default;
        let detection = null;
        let attempts = 0;

        while (!detection && attempts < 5 && mounted) {
          attempts++;
          appendLog(`Analyzing facial sentiment vectors... (${attempts}/5)`);
          if (videoRef.current && canvasRef.current) {
            if (faceService.drawVideoToCanvas(videoRef.current, canvasRef.current)) {
              detection = await faceService.detectFaceFromCanvas(canvasRef.current);
            }
          }
          if (!detection) {
            await new Promise((r) => setTimeout(r, 1000));
          }
        }

        if (!mounted) {
          scanRunningRef.current = false;
          return;
        }

        const aura = auraPredictor.predictAura(detection);
        setPrediction(aura);
        if (aura?.themeId && AURA_THEMES[aura.themeId]) {
          setSelectedTheme(aura.themeId);
        }

        if (detection) {
          const confidence = Math.round(detection.score * 100);
          appendLog(`Facial Emotion & Sentiment Detected (${confidence}% confidence)...`);
          await new Promise((r) => setTimeout(r, 1500));

          const signature = {
            descriptor: Array.from(detection.descriptor),
            emotion: detection.dominantEmotion,
            auraPrediction: aura,
          };

          const matchRes = await supabaseService.findMatchingAuraScan(signature);
          let compositedImg = null;
          if (canvasRef.current && videoRef.current) {
            const theme = AURA_THEMES[aura.themeId] || AURA_THEMES.violet;
            compositedImg = faceService.removeBackgroundAndCompositeAura(
              canvasRef.current,
              videoRef.current,
              detection,
              theme
            );
          }

          if (matchRes && matchRes.match) {
            setMatchState('matched');
            setCapturedImage(compositedImg);
            appendLog(`Sentiment Matched: ${aura.archetype} (${aura.frequency})`);
          } else {
            await supabaseService.saveAuraScan({
              image: compositedImg,
              signature,
              frequency: aura.frequency,
              resonanceScore: aura.resonanceScore,
            });
            setMatchState('new');
            setCapturedImage(compositedImg);
            appendLog(`Sentiment Profile Saved: ${aura.archetype} (${aura.valenceScore}% Valence)`);
          }
        } else {
          appendLog('Default sentiment profile generated.');
          setMatchState('matched');
        }

        if (mounted) {
          scanCompletedRef.current = true;
          scanRunningRef.current = false;
          setScanComplete(true);

          try {
            if (typeof window !== 'undefined' && window.localStorage) {
              const raw =
                window.localStorage.getItem('@active_auth_session') ||
                window.localStorage.getItem('@spiritual_register_user') ||
                window.localStorage.getItem('user_profile');
              let existing = {};
              try {
                if (raw) existing = JSON.parse(raw);
              } catch {
                // ignore
              }
              const email =
                existing.email || user?.primaryEmailAddress?.emailAddress || 'archer@nextarcher.com';
              const firstName = existing.firstName || user?.firstName || 'Archer';
              const lastName = existing.lastName || user?.lastName || '';
              const hydrated = {
                id: existing.id || `usr_${Date.now()}`,
                email,
                firstName,
                lastName,
                fullName: `${firstName} ${lastName}`.trim(),
                archetype: aura?.archetype || 'Serene Equilibrium',
                valence: aura?.valenceScore || 94.2,
                scanned: true,
                isGuest: false,
              };
              window.localStorage.setItem('@active_auth_session', JSON.stringify(hydrated));
              window.localStorage.setItem('@spiritual_register_user', JSON.stringify(hydrated));
              window.localStorage.setItem('user_profile', JSON.stringify(hydrated));
              window.localStorage.setItem('@aura_scan_completed', 'true');
            }
          } catch (err) {
            console.warn('Session auto-hydration on scan notice:', err);
          }
        }
      })();

      return () => {
        mounted = false;
        scanRunningRef.current = false;
      };
    }
  }, [isAuthenticated, cameraActive, stream, aiReady, modelsReady, scanComplete, user]);

  const handleRescan = () => {
    scanCompletedRef.current = false;
    scanRunningRef.current = false;
    setScanComplete(false);
    setMatchState(null);
    setCapturedImage(null);
    appendLog('Initiating fresh sentiment alignment scan...');
  };

  const handleEnableWebcam = async () => {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        let mediaStream = null;
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false,
          });
        } catch {
          mediaStream = await navigator.mediaDevices.getUserMedia({ video: true });
        }
        setCameraActive(true);
        setStream(mediaStream);
        setCameraError(null);
      } catch {
        setCameraError('Camera access required for live aura scanning.');
      }
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        () => setLocationReady(true),
        () => setLocationReady(true)
      );
    }
    setCameraModalOpen(false);
  };

  const handleContinueToChat = () => {
    let email = '';
    let firstName = '';
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw =
          window.localStorage.getItem('@active_auth_session') ||
          window.localStorage.getItem('@spiritual_register_user') ||
          window.localStorage.getItem('user_profile');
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

    if (!email) {
      email = user?.primaryEmailAddress?.emailAddress || user?.email || 'archer@nextarcher.com';
    }
    if (!firstName) {
      firstName = user?.firstName || 'Archer';
    }
    const params = new URLSearchParams();
    params.set('email', email);
    params.set('firstName', firstName);
    window.location.href = getChatAppUrl(`?${params.toString()}`);
  };

  const activeEmailDisplay =
    user?.primaryEmailAddress?.emailAddress || user?.email || user?.fullName || 'Active Session';

  return (
    <AuroraBackground pureBlack>
      <ToastBanner message={toastMsg} />
      <div className="scanner-page-container">
        <div className="scanner-main-grid">
          <div className="scanner-viewport-card">
            <div className="scanner-camera-frame">
              {cameraActive && stream && (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="scanner-video-feed"
                />
              )}

              {capturedImage && (
                <img src={capturedImage} alt="Captured Aura" className="scanner-captured-img" />
              )}

              {cameraActive && stream && !scanComplete && <div className="scanner-laser-line" />}

              <div className="hud-corner hud-top-left" />
              <div className="hud-corner hud-top-right" />
              <div className="hud-corner hud-bottom-left" />
              <div className="hud-corner hud-bottom-right" />

              <canvas
                ref={canvasRef}
                style={{ display: 'none' }}
                width="480"
                height="380"
              />

              {isAuthenticated ? (
                (!cameraActive || !stream) && (
                  <div className="scanner-enable-cam-overlay">
                    <Camera size={52} strokeWidth={1.5} color="#ffffff" style={{ marginBottom: 16 }} />
                    <h3 className="scanner-cam-title">Webcam Access Required</h3>
                    <p className="scanner-cam-subtitle">
                      Enable camera to run neural aura alignment
                    </p>
                    <button className="scanner-enable-cam-btn" onClick={handleEnableWebcam}>
                      <Camera size={16} strokeWidth={2} />
                      <span>Enable Webcam</span>
                    </button>
                  </div>
                )
              ) : (
                <div className="scanner-auth-lock-overlay">
                  <div className="scanner-lock-badge">
                    <Lock size={26} strokeWidth={1.6} color="#ffffff" />
                  </div>
                  <div className="scanner-auth-tag">AUTHENTICATION REQUIRED</div>
                  <h3 className="scanner-auth-title">Sign In to Unlock AI Scan</h3>
                  <p className="scanner-auth-subtitle">
                    Camera access and biometric sentiment scanning will activate automatically once you
                    sign in.
                  </p>
                  <div className="scanner-auth-helper">
                    <Shield size={12} strokeWidth={2} />
                    <span>Please use the account panel to Sign In or Sign Up</span>
                  </div>
                </div>
              )}

              {scanComplete && (
                <button onClick={handleRescan} className="scanner-rescan-btn">
                  <RefreshCw size={13} strokeWidth={2} />
                  <span>Rescan Aura</span>
                </button>
              )}
            </div>
          </div>

          <div className="scanner-control-panel">
            <div className="scanner-card scanner-prediction-card">
              <div className="scanner-prediction-meta">
                <span className="scanner-badge">
                  {prediction?.categoryTag?.replace(/^[+✦\s]+/, '') || 'NEURAL RESONANCE'}
                </span>
                <span className="scanner-badge-outline">
                  {prediction?.valenceScore || 94.2}% Valence
                </span>
              </div>
              <h2 className="scanner-archetype-heading">
                {prediction?.archetype || 'Serene Equilibrium'}
              </h2>
              <p className="scanner-archetype-desc">
                {prediction?.summary ||
                  'Calm, centered emotional state and crystalline mental clarity.'}
              </p>
            </div>

            <div className="scanner-card scanner-logs-card">
              <div className="scanner-logs-header">
                <Cpu size={13} strokeWidth={2} />
                <span>NEURAL SENTIMENT LOGS</span>
              </div>
              <div className="scanner-logs-body">
                {logs.map((line, idx) => (
                  <div
                    key={idx}
                    className={`scanner-log-item ${idx === logs.length - 1 ? 'latest' : ''}`}
                  >
                    <span className="scanner-log-prefix">&gt;</span>
                    <span className="scanner-log-text">
                      {line.replace(/^[✦⚡✓🔒\s]+/, '')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="scanner-card scanner-auth-card">
              <div className="scanner-section-label">
                <Shield size={13} strokeWidth={2} />
                <span>ACCOUNT AUTHENTICATION</span>
              </div>

              {isAuthenticated ? (
                <div className="scanner-signedin-pill">
                  <AppUserButton afterSignOutUrl="/scan" />
                  <div className="scanner-signedin-info">
                    <div className="scanner-signedin-status">
                      <CircleCheck size={14} strokeWidth={2.2} />
                      <span>Signed In via Clerk</span>
                    </div>
                    <span className="scanner-signedin-email">{activeEmailDisplay}</span>
                  </div>
                </div>
              ) : (
                <div className="scanner-auth-btn-group">
                  <AppSignInButton>
                    <button className="scanner-signin-btn">
                      <LogIn size={15} strokeWidth={2} />
                      <span>Sign In</span>
                    </button>
                  </AppSignInButton>
                  <AppSignUpButton>
                    <button className="scanner-signup-btn">
                      <UserPlus size={15} strokeWidth={2} />
                      <span>Sign Up</span>
                    </button>
                  </AppSignUpButton>
                </div>
              )}
            </div>

            <button
              className={`scanner-bottom-action-btn ${scanComplete ? 'active' : 'disabled'}`}
              disabled={!isAuthenticated || !scanComplete}
              onClick={handleContinueToChat}
            >
              {isAuthenticated ? (
                scanComplete ? (
                  <>
                    <span>Continue to Chat</span>
                    <ArrowRight size={16} strokeWidth={2.2} />
                  </>
                ) : (
                  <>
                    <RefreshCw size={15} strokeWidth={2} className="spin-slow" />
                    <span>Analyzing Sentiment...</span>
                  </>
                )
              ) : (
                <>
                  <Lock size={15} strokeWidth={2} />
                  <span>Sign In to Begin AI Scan</span>
                </>
              )}
            </button>
          </div>
        </div>

        <Modal isOpen={cameraModalOpen} onClose={() => setCameraModalOpen(false)}>
          <div style={{ textAlign: 'center', padding: '10px 4px' }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <Camera size={22} strokeWidth={1.8} color="#ffffff" />
            </div>
            <h2 style={{ fontSize: 18, fontWeight: '700', marginBottom: 8, color: '#ffffff' }}>
              Camera Access Required
            </h2>
            <p style={{ fontSize: 13, color: '#a1a1aa', marginBottom: 24, lineHeight: 1.5 }}>
              To calibrate biometric facial sentiment, Next Archer requests front camera access.
            </p>
            <button
              style={{
                width: '100%',
                background: '#ffffff',
                color: '#000000',
                padding: '13px 20px',
                borderRadius: 12,
                fontWeight: '700',
                fontSize: 14,
                cursor: 'pointer',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                boxShadow: '0 4px 14px rgba(255, 255, 255, 0.15)',
              }}
              onClick={handleEnableWebcam}
            >
              <Camera size={16} strokeWidth={2} />
              <span>Allow Camera Access</span>
            </button>
          </div>
        </Modal>

        <Modal isOpen={studioOpen} onClose={() => setStudioOpen(false)} maxWidth={720}>
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <h2 style={{ fontSize: 18, fontWeight: 'bold' }}>Aura Sticker Studio</h2>
              <button onClick={() => setStudioOpen(false)}>
                <IoClose size={24} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
              {Object.keys(AURA_THEMES).map((themeKey) => {
                const theme = AURA_THEMES[themeKey];
                return (
                  <button
                    key={themeKey}
                    onClick={() => setSelectedTheme(themeKey)}
                    style={{
                      padding: '6px 14px',
                      borderRadius: 12,
                      background: theme.primary,
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: 'bold',
                      border: selectedTheme === themeKey ? '2px solid #ffffff' : 'none',
                    }}
                  >
                    {theme.name}
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
              <button
                style={{
                  flex: 1,
                  background: '#ffffff',
                  color: '#000',
                  padding: 12,
                  borderRadius: 10,
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
                onClick={() => showToast('Holographic Aura Sticker downloaded!')}
              >
                <IoDownloadOutline size={18} />
                <span>Download PNG Sticker</span>
              </button>
              <button
                style={{
                  flex: 1,
                  background: '#E1306C',
                  color: '#fff',
                  padding: 12,
                  borderRadius: 10,
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
                onClick={() => showToast('Instagram Story card ready!')}
              >
                <IoLogoInstagram size={18} />
                <span>Instagram Story</span>
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </AuroraBackground>
  );
}
