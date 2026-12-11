import { create } from 'zustand';

interface UiState {
  drawerOpen: boolean;
  activeSessionId: string | null;
  audioPlaying: boolean;
  setDrawerOpen: (open: boolean) => void;
  setActiveSessionId: (id: string | null) => void;
  setAudioPlaying: (playing: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  drawerOpen: false,
  activeSessionId: null,
  audioPlaying: false,
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  setActiveSessionId: (activeSessionId) => set({ activeSessionId }),
  setAudioPlaying: (audioPlaying) => set({ audioPlaying }),
}));
