import { create } from 'zustand';
import type { AppSettings, JobMode, Language, MaterialId } from '../domain/types';

const SETTINGS_STORAGE_KEY = 'shredly.settings.v1';

function detectSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function createDefaultSettings(): AppSettings {
  return {
    schemaVersion: 1,
    mode: 'simulation',
    volume: 0.5,
    muted: false,
    speed: 1,
    reducedMotion: detectSystemReducedMotion(),
    material: 'plain_paper',
    alwaysOnTop: false,
    language: 'zh-CN',
  };
}

function loadInitialSettings(): AppSettings {
  const defaults = createDefaultSettings();
  if (typeof window === 'undefined' || !('localStorage' in window)) {
    return defaults;
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return defaults;
    const candidate = parsed as Partial<AppSettings>;
    if (candidate.schemaVersion !== 1) return defaults;

    // Never auto-restore trash mode across restarts per DEVELOPMENT.md §11
    return {
      schemaVersion: 1,
      mode: 'simulation',
      volume:
        typeof candidate.volume === 'number' &&
        candidate.volume >= 0 &&
        candidate.volume <= 1
          ? candidate.volume
          : defaults.volume,
      muted: typeof candidate.muted === 'boolean' ? candidate.muted : defaults.muted,
      speed:
        typeof candidate.speed === 'number' &&
        candidate.speed >= 0.75 &&
        candidate.speed <= 1.5
          ? candidate.speed
          : defaults.speed,
      reducedMotion:
        typeof candidate.reducedMotion === 'boolean'
          ? candidate.reducedMotion
          : defaults.reducedMotion,
      material:
        candidate.material === 'plain_paper' ? candidate.material : 'plain_paper',
      alwaysOnTop: false,
      language: candidate.language === 'en' ? 'en' : 'zh-CN',
    };
  } catch {
    return defaults;
  }
}

function persistSettings(settings: AppSettings): void {
  if (typeof window === 'undefined' || !('localStorage' in window)) {
    return;
  }
  try {
    // Always persist mode as 'simulation' so restart never auto-authorizes trash mode
    const safeToSave: AppSettings = { ...settings, mode: 'simulation' };
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(safeToSave));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

interface SettingsState extends AppSettings {
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setMuted: (muted: boolean) => void;
  setSpeed: (speed: number) => void;
  setReducedMotion: (reducedMotion: boolean) => void;
  setLanguage: (language: Language) => void;
  setMode: (mode: JobMode) => void;
  setMaterial: (material: MaterialId) => void;
  resetDefaults: () => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...loadInitialSettings(),

  setVolume: (volume) => {
    const clamped = Math.min(1, Math.max(0, volume));
    set((state) => {
      const next = { ...state, volume: clamped, muted: clamped === 0 ? true : false };
      persistSettings(next);
      return { volume: next.volume, muted: next.muted };
    });
  },

  toggleMute: () => {
    const nextMuted = !get().muted;
    set((state) => {
      const next = { ...state, muted: nextMuted };
      persistSettings(next);
      return { muted: nextMuted };
    });
  },

  setMuted: (muted) => {
    set((state) => {
      const next = { ...state, muted };
      persistSettings(next);
      return { muted };
    });
  },

  setSpeed: (speed) => {
    const clamped = Math.min(1.5, Math.max(0.75, speed));
    set((state) => {
      const next = { ...state, speed: clamped };
      persistSettings(next);
      return { speed: clamped };
    });
  },

  setReducedMotion: (reducedMotion) => {
    set((state) => {
      const next = { ...state, reducedMotion };
      persistSettings(next);
      return { reducedMotion };
    });
  },

  setLanguage: (language) => {
    set((state) => {
      const next = { ...state, language };
      persistSettings(next);
      return { language };
    });
  },

  setMode: (_mode) => {
    // M0 strictly enforces simulation mode; M4 will unlock guarded trash opt-in.
    set({ mode: 'simulation' });
  },

  setMaterial: (_material) => {
    // M0 only exposes plain_paper; M6 unlocks extended materials.
    set({ material: 'plain_paper' });
  },

  resetDefaults: () => {
    const defaults = createDefaultSettings();
    persistSettings(defaults);
    set(defaults);
  },
}));
