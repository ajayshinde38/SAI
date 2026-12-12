import React, { useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { useAppAuth } from '../context/AuthWrapper';
import { useProfilePhoto } from '../hooks/useProfilePhoto';

export default function ProfilePhoto({ size = 40 }) {
  const { user } = useAppAuth();
  const { avatarUrl, uploadPhoto, uploading } = useProfilePhoto();
  const input = useRef(null);
  const [failedUrl, setFailedUrl] = useState(null);
  const [error, setError] = useState('');
  return <div className="relative shrink-0" style={{ width: size, height: size }}>
    <button type="button" aria-label="Change profile photo" title="Change profile photo" disabled={uploading}
      onClick={() => input.current?.click()}
      className="group relative w-full h-full rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 text-white font-bold flex items-center justify-center overflow-hidden border border-white/20 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-cyan-300">
      {avatarUrl && avatarUrl !== failedUrl
        ? <img src={avatarUrl} alt="Your profile" className="w-full h-full object-cover" onError={() => setFailedUrl(avatarUrl)} />
        : <span>{(user?.firstName || user?.fullName || 'S')[0].toUpperCase()}</span>}
      <span className={`absolute inset-0 bg-black/50 flex items-center justify-center transition-opacity ${uploading ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'}`}>
        {uploading ? <span className="text-[9px]">Saving…</span> : <Camera size={Math.min(20, size / 2)} />}
      </span>
    </button>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label="Upload profile photo"
      onChange={async (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        setError('');
        try { await uploadPhoto(file); } catch (err) { setError(err.message || 'Photo upload failed.'); }
      }} />
    {error && <p role="alert" className="absolute top-full left-0 z-50 mt-2 w-56 rounded-lg bg-[#141020] border border-red-400/30 p-2 text-xs text-red-200">{error}</p>}
  </div>;
}
