import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppAuth } from '../context/AuthWrapper';

export function hasAuthenticatedSession() {
  return false;
}

export default function ProtectedRoute({ children, requireOnboarding = true }) {
  const { isSignedIn, isLoaded, profile } = useAppAuth();
  const location = useLocation();

  if (!isLoaded) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          backgroundColor: '#000000',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 14,
        }}
      >
        Verifying session...
      </div>
    );
  }

  if (!isSignedIn) {
    return <Navigate to="/register" state={{ from: location }} replace />;
  }

  if (requireOnboarding && profile && !profile.onboardingCompletedAt) {
    return <Navigate to="/register" state={{ from: location }} replace />;
  }

  return children;
}
