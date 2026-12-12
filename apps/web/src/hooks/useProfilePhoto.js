import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppAuth } from '../context/AuthWrapper';
import { apiClient } from '../lib/api';
import { cropAndPrepareAvatar } from '../utils/avatarUpload';
import { resolveProfilePhoto } from '../utils/profilePhoto';

export function useProfilePhoto() {
  const { user, isSignedIn } = useAppAuth();
  const queryClient = useQueryClient();
  const key = ['profile-photo', user?.id];
  const photo = useQuery({ queryKey: key, queryFn: () => apiClient.getProfileAvatar(),
    enabled: Boolean(isSignedIn && user?.id), staleTime: 40 * 60_000,
    refetchInterval: 40 * 60_000, retry: 1 });
  const upload = useMutation({
    mutationFn: async (file) => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPEG, PNG, or WebP photo.');
      if (file.size > 4 * 1024 * 1024) throw new Error('Choose a photo smaller than 4 MB.');
      const prepared = await cropAndPrepareAvatar(file);
      return apiClient.uploadProfileAvatar({ mimeType: prepared.mimeType, base64: prepared.base64 });
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(key, { avatarUrl: saved.avatarUrl });
      void queryClient.invalidateQueries({ queryKey: ['twin'] });
      // Signal other open tabs without storing the photo or credentials in localStorage.
      try { window.localStorage.setItem('sai-profile-photo-updated', JSON.stringify({ userId: user.id, at: Date.now() })); } catch { /* optional tab sync */ }
    },
  });
  useEffect(() => {
    const refresh = (event) => {
      if (event.key !== 'sai-profile-photo-updated') return;
      try {
        if (JSON.parse(event.newValue || '{}').userId === user?.id) {
          void queryClient.invalidateQueries({ queryKey: ['profile-photo', user.id] });
          void queryClient.invalidateQueries({ queryKey: ['twin'] });
        }
      } catch { /* ignore malformed tab events */ }
    };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [user?.id, queryClient]);
  return { avatarUrl: resolveProfilePhoto(photo.data?.avatarUrl, user), uploadPhoto: upload.mutateAsync,
    uploading: upload.isPending, error: upload.error };
}
