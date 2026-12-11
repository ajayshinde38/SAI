import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CircleCheck,
  Cpu,
  Lock,
  LogIn,
  RefreshCw,
  Shield,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';
import Modal from '../components/Modal';
import ToastBanner from '../components/ToastBanner';
import {
  AppSignInButton,
  AppSignUpButton,
  AppUserButton,
  useAppAuth,
} from '../context/AuthWrapper';
import { apiClient } from '../lib/api';
import { predictAuraFromFrames } from '../services/auraPredictor';

const CAPTURE_FRAME_TARGET = 6;
const FRAME_INTERVAL_MS = 500; // ~3 seconds across 6 throttled frames

function stopMediaStream(mediaStream) {
  if (!mediaStream) return;
  for (const track of mediaStream.getTracks()) {
    try {
      track.stop();
    } catch {
      // ignore
    }
  }
}

export default function ScanPage() {
  const navigate = useNavigate();
  const { isSignedIn, user, consents, refreshProfile } = useAppAuth();

  const hasFaceScanConsent = Boolean(consents?.face_scan?.granted);

  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [consentDismissed, setConsentDismissed] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [stream, setStream] = useState(null);
  const [cameraError, setCameraError] = useState(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [modelError, setModelError] = useState(false);
  const [scanComplete, setScanComplete] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [prediction, setPrediction] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  const [logs, setLogs] = useState(() => [
    'On-device aura reflection scanner ready.',
    isSignedIn
      ? 'Consent required before camera access.'
      : 'Sign In or Sign Up to unlock on-device scanning.',
  ]);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const scanAbortRef = useRef(false);

  const appendLog = useCallback((msg) => {
    if (msg) setLogs((prev) => [...prev.slice(-14), msg]);
  }, []);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  }, []);

  // Stop camera on unmount cleanly
  useEffect(() => {
    return () => {
      scanAbortRef.current = true;
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  // Open consent modal once signed in if consent not yet granted
  useEffect(() => {
    if (isSignedIn && !hasFaceScanConsent && !consentDismissed && !scanComplete) {
      setConsentModalOpen(true);
    } else if (hasFaceScanConsent) {
      setConsentModalOpen(false);
    }
  }, [isSignedIn, hasFaceScanConsent, consentDismissed, scanComplete]);

  // Lazy-load local /models only on this route when user consents
  useEffect(() => {
    if (!isSignedIn || !hasFaceScanConsent || modelsReady || modelError) return;
    let active = true;
    appendLog('Loading local facial expression weights from /models...');
    import('../services/faceRecognitionService')
      .then((mod) => mod.default.loadModels({ withRecognition: false }))
      .then((ok) => {
        if (!active) return;
        if (ok) {
          setModelsReady(true);
          appendLog('On-device models loaded cleanly (zero external CDN calls).');
        } else {
          setModelError(true);
          appendLog('Unable to load local neural weights. Please refresh or retry.');
        }
      })
      .catch(() => {
        if (!active) return;
        setModelError(true);
        appendLog('Model initialization failed cleanly.');
      });
    return () => {
      active = false;
    };
  }, [isSignedIn, hasFaceScanConsent, modelsReady, modelError, appendLog]);

  // Bind MediaStream to <video> element
  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [stream, cameraActive]);

  const handleGrantConsent = async () => {
    setSavingConsent(true);
    try {
      await apiClient.recordConsent({ kind: 'face_scan', version: 'v1', granted: true });
      await refreshProfile();
      setConsentModalOpen(false);
      appendLog('On-device face_scan consent saved.');
    } catch {
      showToast('Unable to save consent right now.');
    } finally {
      setSavingConsent(false);
    }
  };

  const handleEnableWebcam = async () => {
    if (!hasFaceScanConsent) {
      setConsentModalOpen(true);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera API is unavailable in this browser.');
      return;
    }
    try {
      let mediaStream = null;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
      } catch {
        mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      streamRef.current = mediaStream;
      setStream(mediaStream);
      setCameraActive(true);
      setCameraError(null);
      setScanComplete(false);
      setPrediction(null);
      appendLog('Camera active. Hold steady in good lighting for ~3 seconds...');
    } catch {
      setCameraError('Camera permission denied or unavailable.');
      appendLog('Camera permission denied.');
    }
  };

  // Multi-frame ~3s expression averaging pipeline
  useEffect(() => {
    if (!isSignedIn || !hasFaceScanConsent || !cameraActive || !stream || !modelsReady || scanComplete) {
      return undefined;
    }

    scanAbortRef.current = false;
    let active = true;

    (async () => {
      const faceService = (await import('../services/faceRecognitionService')).default;
      const frames = [];
      let noFaceCount = 0;
      let multiFaceCount = 0;
      let poorLightCount = 0;

      // Short settle delay for Safari/iOS exposure adjustment
      await new Promise((r) => setTimeout(r, 700));

      for (let attempt = 0; attempt < 10 && frames.length < CAPTURE_FRAME_TARGET; attempt += 1) {
        if (!active || scanAbortRef.current || !videoRef.current || !canvasRef.current) return;

        const frameRes = await faceService.analyzeVideoFrame(videoRef.current, canvasRef.current, {
          includeDescriptor: false,
        });

        if (frameRes.status === 'ok') {
          frames.push(frameRes.expressions);
          const pct = Math.round((frames.length / CAPTURE_FRAME_TARGET) * 100);
          setScanProgress(pct);
          appendLog(`Sampled expression frame ${frames.length}/${CAPTURE_FRAME_TARGET}...`);
        } else if (frameRes.status === 'multiple_faces') {
          multiFaceCount += 1;
        } else if (frameRes.status === 'poor_lighting') {
          poorLightCount += 1;
        } else if (frameRes.status === 'no_face') {
          noFaceCount += 1;
        }

        await new Promise((r) => setTimeout(r, FRAME_INTERVAL_MS));
      }

      if (!active || scanAbortRef.current) return;

      // Always turn camera off as soon as sampling ends
      stopMediaStream(streamRef.current);
      streamRef.current = null;
      setStream(null);
      setCameraActive(false);

      if (frames.length < 3) {
        if (multiFaceCount > 0) {
          setCameraError('Multiple faces detected. Ensure only you are in frame and retry.');
          appendLog('Multiple faces detected — scan paused.');
        } else if (poorLightCount > noFaceCount) {
          setCameraError('Lighting looks dim. Move to a brighter area and retry.');
          appendLog('Poor lighting detected — scan paused.');
        } else {
          setCameraError('No single face detected clearly. Center your face and retry.');
          appendLog('Face not clearly detected — please retry.');
        }
        setScanProgress(0);
        return;
      }

      const auraResult = predictAuraFromFrames(frames);
      setPrediction(auraResult);
      setScanComplete(true);
      setScanProgress(100);
      appendLog(`Computed ${auraResult.archetype} (${auraResult.chakraName}, ${auraResult.frequencyHz} Hz).`);

      // Store ONLY emotion vector, archetype, chakra, frequency — NEVER images or frames
      try {
        await apiClient.createAuraScan({
          emotions: auraResult.emotions,
          dominantEmotion: auraResult.dominantEmotion,
          energyBand: auraResult.energyBand,
          archetype: auraResult.archetype,
          chakra: auraResult.chakra,
          frequencyHz: auraResult.frequencyHz,
        });
        appendLog('Saved non-image emotion vector & archetype to your account.');
      } catch {
        showToast('Scan computed locally, but server save failed.');
      }
    })();

    return () => {
      active = false;
      scanAbortRef.current = true;
    };
  }, [isSignedIn, hasFaceScanConsent, cameraActive, stream, modelsReady, scanComplete, appendLog, showToast]);

  const handleRescan = () => {
    setScanComplete(false);
    setPrediction(null);
    setScanProgress(0);
    setCameraError(null);
    void handleEnableWebcam();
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

              {cameraActive && stream && !scanComplete && <div className="scanner-laser-line" />}

              <div className="hud-corner hud-top-left" />
              <div className="hud-corner hud-top-right" />
              <div className="hud-corner hud-bottom-left" />
              <div className="hud-corner hud-bottom-right" />

              <canvas
                ref={canvasRef}
                style={{ display: 'none' }}
                width="480"
                height="360"
              />

              {!isSignedIn ? (
                <div className="scanner-auth-lock-overlay">
                  <div className="scanner-lock-badge">
                    <Lock size={26} strokeWidth={1.6} color="#ffffff" />
                  </div>
                  <div className="scanner-auth-tag">AUTHENTICATION REQUIRED</div>
                  <h3 className="scanner-auth-title">Sign In to Unlock AI Scan</h3>
                  <p className="scanner-auth-subtitle">
                    Camera access and on-device expression scanning activate only after sign-in and
                    explicit consent.
                  </p>
                  <div className="scanner-auth-helper">
                    <Shield size={12} strokeWidth={2} />
                    <span>Zero photos or video frames ever leave your device</span>
                  </div>
                </div>
              ) : !hasFaceScanConsent ? (
                <div className="scanner-enable-cam-overlay">
                  <Shield size={46} strokeWidth={1.5} color="#ffffff" style={{ marginBottom: 14 }} />
                  <h3 className="scanner-cam-title">On-Device Scan Consent</h3>
                  <p className="scanner-cam-subtitle" style={{ maxWidth: 320 }}>
                    Frames stay strictly in browser memory. Only your emotion vector, archetype, and
                    chakra suggestion are saved.
                  </p>
                  <button
                    type="button"
                    className="scanner-enable-cam-btn"
                    onClick={() => setConsentModalOpen(true)}
                  >
                    <Shield size={16} strokeWidth={2} />
                    <span>Review &amp; Allow Scan</span>
                  </button>
                </div>
              ) : scanComplete && prediction ? (
                <div className="scanner-enable-cam-overlay" style={{ padding: 24 }}>
                  <Sparkles size={44} strokeWidth={1.6} color="#c084fc" style={{ marginBottom: 10 }} />
                  <div className="text-xs uppercase tracking-widest text-cyan-300 font-bold mb-1">
                    {prediction.energyBand === 'high' ? 'High Energy Band' : 'Calm / Low Energy Band'}
                  </div>
                  <h3 className="scanner-cam-title" style={{ marginBottom: 4 }}>
                    {prediction.archetype}
                  </h3>
                  <p className="scanner-cam-subtitle" style={{ marginBottom: 12 }}>
                    {prediction.chakraName} · {prediction.frequencyHz} Hz
                  </p>
                  <div style={{ width: '100%', maxWidth: 260, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {prediction.breakdown.slice(0, 4).map((b) => (
                      <div key={b.emotion} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#e5e7eb' }}>
                        <span style={{ textTransform: 'capitalize' }}>{b.emotion}</span>
                        <span style={{ fontFamily: 'monospace' }}>{b.percent}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (!cameraActive || !stream) && (
                <div className="scanner-enable-cam-overlay">
                  <Camera size={50} strokeWidth={1.5} color="#ffffff" style={{ marginBottom: 14 }} />
                  <h3 className="scanner-cam-title">
                    {cameraError
                      ? 'Camera Retry Needed'
                      : modelError
                        ? 'Model Load Error'
                        : 'Ready for On-Device Aura Scan'}
                  </h3>
                  <p className="scanner-cam-subtitle" style={{ maxWidth: 320 }}>
                    {cameraError ||
                      (modelError
                        ? 'Could not load expression models from /models.'
                        : 'Runs locally in ~3 seconds with no image uploads.')}
                  </p>
                  <button
                    type="button"
                    className="scanner-enable-cam-btn"
                    disabled={modelError}
                    onClick={() => void handleEnableWebcam()}
                  >
                    <Camera size={16} strokeWidth={2} />
                    <span>{cameraError ? 'Retry Webcam Scan' : 'Start On-Device Scan'}</span>
                  </button>
                </div>
              )}

              {cameraActive && stream && !scanComplete && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: 14,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: 'rgba(0,0,0,0.7)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    borderRadius: 999,
                    padding: '6px 14px',
                    fontSize: 11,
                    color: '#e5e7eb',
                  }}
                >
                  Scanning on-device… {scanProgress}%
                </div>
              )}

              {scanComplete && (
                <button type="button" onClick={handleRescan} className="scanner-rescan-btn">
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
                  {prediction
                    ? `${prediction.dominantEmotion.toUpperCase()} · ${prediction.energyBand.toUpperCase()} ENERGY`
                    : 'ON-DEVICE REFLECTION'}
                </span>
                <span className="scanner-badge-outline">
                  {prediction ? `${prediction.frequencyHz} Hz` : 'No Images Stored'}
                </span>
              </div>
              <h2 className="scanner-archetype-heading">
                {prediction ? prediction.archetype : 'Awaiting Scan'}
              </h2>
              <p className="scanner-archetype-desc">
                {prediction
                  ? prediction.summary
                  : 'Complete a 3-second local camera scan to view your reflective archetype and suggested Solfeggio tone.'}
              </p>

              {prediction && (
                <button
                  type="button"
                  onClick={() => navigate(`/healing?chakra=${prediction.chakra}`)}
                  className="mt-3 w-full py-2.5 px-4 rounded-xl bg-purple-600/80 hover:bg-purple-500 text-white text-xs font-bold tracking-wide cursor-pointer transition-colors"
                >
                  Start {prediction.chakraName} Healing ({prediction.frequencyHz} Hz) →
                </button>
              )}
            </div>

            <div className="scanner-card scanner-logs-card">
              <div className="scanner-logs-header">
                <Cpu size={13} strokeWidth={2} />
                <span>PRIVACY &amp; SCANNER LOGS</span>
              </div>
              <div className="scanner-logs-body">
                {logs.map((line, idx) => (
                  <div
                    key={idx}
                    className={`scanner-log-item ${idx === logs.length - 1 ? 'latest' : ''}`}
                  >
                    <span className="scanner-log-prefix">&gt;</span>
                    <span className="scanner-log-text">{line}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="scanner-card scanner-auth-card">
              <div className="scanner-section-label">
                <Shield size={13} strokeWidth={2} />
                <span>ACCOUNT AUTHENTICATION</span>
              </div>

              {isSignedIn ? (
                <div className="scanner-signedin-pill">
                  <AppUserButton afterSignOutUrl="/scan" />
                  <div className="scanner-signedin-info">
                    <div className="scanner-signedin-status">
                      <CircleCheck size={14} strokeWidth={2.2} />
                      <span>Signed In</span>
                    </div>
                    <span className="scanner-signedin-email">{activeEmailDisplay}</span>
                  </div>
                </div>
              ) : (
                <div className="scanner-auth-btn-group">
                  <AppSignInButton>
                    <button type="button" className="scanner-signin-btn">
                      <LogIn size={15} strokeWidth={2} />
                      <span>Sign In</span>
                    </button>
                  </AppSignInButton>
                  <AppSignUpButton>
                    <button type="button" className="scanner-signup-btn">
                      <UserPlus size={15} strokeWidth={2} />
                      <span>Sign Up</span>
                    </button>
                  </AppSignUpButton>
                </div>
              )}
            </div>

            <button
              type="button"
              className={`scanner-bottom-action-btn ${isSignedIn ? 'active' : 'disabled'}`}
              disabled={!isSignedIn}
              onClick={() => navigate('/chat')}
            >
              {isSignedIn ? (
                <>
                  <span>Continue to Chat</span>
                  <ArrowRight size={16} strokeWidth={2.2} />
                </>
              ) : (
                <>
                  <Lock size={15} strokeWidth={2} />
                  <span>Sign In to Begin</span>
                </>
              )}
            </button>
          </div>
        </div>

        <Modal
          isOpen={consentModalOpen}
          onClose={() => {
            setConsentDismissed(true);
            setConsentModalOpen(false);
          }}
        >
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
              <Shield size={22} strokeWidth={1.8} color="#ffffff" />
            </div>
            <h2 style={{ fontSize: 18, fontWeight: '700', marginBottom: 8, color: '#ffffff' }}>
              On-Device Aura Scan Consent
            </h2>
            <p style={{ fontSize: 13, color: '#a1a1aa', marginBottom: 18, lineHeight: 1.55 }}>
              Facial expressions are analyzed <strong>strictly on your device</strong> over ~3
              seconds. No photos or video frames are ever stored or uploaded. Only your normalized
              emotion vector, dominant emotion, archetype, and suggested chakra are recorded.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="button"
                disabled={savingConsent}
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
                }}
                onClick={() => void handleGrantConsent()}
              >
                {savingConsent ? 'Saving Consent…' : 'Allow On-Device Scan'}
              </button>
              <button
                type="button"
                style={{
                  width: '100%',
                  background: 'transparent',
                  color: '#a1a1aa',
                  padding: '10px 16px',
                  borderRadius: 12,
                  fontWeight: '600',
                  fontSize: 13,
                  cursor: 'pointer',
                  border: '1px solid rgba(255,255,255,0.14)',
                }}
                onClick={() => {
                  setConsentDismissed(true);
                  setConsentModalOpen(false);
                }}
              >
                Not Now
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </AuroraBackground>
  );
}
