import React from 'react';
import { IoSparkles } from './Icons';

export default function ToastBanner({ message }) {
  if (!message) return null;
  return (
    <div className="toast-banner">
      <IoSparkles style={{ color: '#c084fc', fontSize: 16 }} />
      <span>{message}</span>
    </div>
  );
}
