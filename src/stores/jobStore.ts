import { create } from 'zustand';
import type { JobErrorCode, JobView, RuntimeCapabilities } from '../domain/types';

interface JobStoreState {
  currentJob: JobView | null;
  lastErrorCode: JobErrorCode | null;
  lastErrorFile: string | null;
  capabilities: RuntimeCapabilities;
  isLoadingPreview: boolean;
  isPaused: boolean;
  binFragmentCount: number;
  setCapabilities: (capabilities: RuntimeCapabilities) => void;
  setCurrentJob: (job: JobView | null) => void;
  setLoadingPreview: (loading: boolean) => void;
  setPaused: (paused: boolean) => void;
  setBinFragmentCount: (count: number) => void;
  setError: (code: JobErrorCode | null, fileName?: string | null) => void;
  reset: () => void;
}

const DEFAULT_CAPABILITIES: RuntimeCapabilities = {
  platform: 'browser',
  trashModeSupported: false,
  nativeDropSupported: false,
  milestone: 'M1',
};

export const useJobStore = create<JobStoreState>((set) => ({
  currentJob: null,
  lastErrorCode: null,
  lastErrorFile: null,
  capabilities: DEFAULT_CAPABILITIES,
  isLoadingPreview: false,
  isPaused: false,
  binFragmentCount: 0,

  setCapabilities: (capabilities) => {
    set({ capabilities });
  },

  setCurrentJob: (currentJob) => {
    set({ currentJob });
  },

  setLoadingPreview: (isLoadingPreview) => {
    set({ isLoadingPreview });
  },

  setPaused: (isPaused) => {
    set({ isPaused });
  },

  setBinFragmentCount: (binFragmentCount) => {
    set({ binFragmentCount });
  },

  setError: (lastErrorCode, fileName = null) => {
    set({ lastErrorCode, lastErrorFile: fileName });
  },

  reset: () => {
    set({
      currentJob: null,
      lastErrorCode: null,
      lastErrorFile: null,
      isLoadingPreview: false,
      isPaused: false,
      binFragmentCount: 0,
    });
  },
}));
