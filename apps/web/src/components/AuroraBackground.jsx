import React from 'react';

export default function AuroraBackground({ children, pureBlack = false }) {
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        minHeight: '100vh',
        backgroundColor: pureBlack ? '#000000' : '#050510',
        overflow: 'hidden',
      }}
    >
      {!pureBlack && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 0,
            overflow: 'hidden',
          }}
        >
          <div className="aurora-blob aurora-blob--violet" style={{ top: '-10%', left: '-10%' }} />
          <div className="aurora-blob aurora-blob--indigo" style={{ top: '30%', right: '-15%' }} />
          <div className="aurora-blob aurora-blob--gold" style={{ bottom: '-15%', left: '20%' }} />
        </div>
      )}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {children}
      </div>
    </div>
  );
}
