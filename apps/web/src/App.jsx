import React, { createContext, useCallback, useContext, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';

export const SplashReadyContext = createContext(true);
export function useSplashReady() {
  return useContext(SplashReadyContext);
}
import ErrorBoundary from './components/ErrorBoundary';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import SplashScreen from './components/SplashScreen';
import { AmbientProvider } from './context/AmbientContext';
import { SsoCallbackHandler } from './context/AuthWrapper';
import DigitalTwinPage from './pages/DigitalTwinPage';
import HealMePage from './pages/HealMePage';
import HealingPage from './pages/HealingPage';
import { CrisisPage, PrivacyPage, TermsPage } from './pages/LegalPages';
import MethodologyPage from './pages/MethodologyPage';
import RegisterPage from './pages/RegisterPage';
import SaiChatPage from './pages/SaiChatPage';
import SettingsPage from './pages/SettingsPage';
import SoulMatrixPage from './pages/SoulMatrixPage';
import SuperchargePage from './pages/SuperchargePage';
import TravelPage from './pages/TravelPage';
import TwinChatPage from './pages/TwinChatPage';
import ConsciousnessMapPage from './pages/ConsciousnessMapPage';

function AppRoutes() {
  const { pathname } = useLocation();
  return (
    <>
      {pathname !== '/register' && <Navbar />}
      <Routes>
        <Route path="/" element={<Navigate to="/chat" replace />} />
        <Route path="/scan" element={<Navigate to="/life-on-dashboard" replace />} />
        <Route path="/aura" element={<Navigate to="/life-on-dashboard" replace />} />
        <Route path="/soul-matrix" element={<Navigate to="/life-on-dashboard" replace />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/sso-callback" element={<SsoCallbackHandler />} />
        <Route
          path="/settings"
          element={
            <ProtectedRoute requireOnboarding={false}>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/life-on-dashboard"
          element={
            <ProtectedRoute>
              <SoulMatrixPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/digital-twin"
          element={
            <ProtectedRoute>
              <DigitalTwinPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/twin-chat"
          element={
            <ProtectedRoute>
              <SaiChatPage initialMode="twin" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <SaiChatPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/chat/:sessionId"
          element={
            <ProtectedRoute>
              <SaiChatPage />
            </ProtectedRoute>
          }
        />
        <Route path="/heal-me" element={<HealMePage />} />
        <Route path="/healing" element={<HealingPage />} />
        <Route path="/travel" element={<TravelPage />} />
        <Route path="/supercharge" element={<SuperchargePage />} />
        <Route path="/methodology" element={<MethodologyPage />} />
        <Route path="/consciousness-map" element={<ConsciousnessMapPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/crisis" element={<CrisisPage />} />
        <Route path="*" element={<Navigate to="/life-on-dashboard" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window === 'undefined') return true;
    if (window.location.pathname.startsWith('/sso-callback')) return false;
    try {
      if (window.sessionStorage?.getItem('kq_skip_first_splash') === '1') {
        window.sessionStorage.removeItem('kq_skip_first_splash');
        return false;
      }
    } catch {
      // ignore
    }
    return true;
  });
  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <BrowserRouter>
      {showSplash && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999999,
            backgroundColor: '#000000',
            width: '100%',
            height: '100%',
          }}
        >
          <SplashScreen isOverlay onFinish={handleSplashFinish} />
        </div>
      )}
      <SplashReadyContext.Provider value={!showSplash}>
        <ErrorBoundary>
          <AmbientProvider>
            <AppRoutes />
          </AmbientProvider>
        </ErrorBoundary>
      </SplashReadyContext.Provider>
    </BrowserRouter>
  );
}
