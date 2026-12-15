import { invoke } from '@tauri-apps/api/core';
import type { RuntimeCapabilities } from '../domain/types';
import { BrowserSimulationBridge } from './browserSimulationBridge';

export function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    '__TAURI_INTERNALS__' in (window as unknown as Record<string, unknown>)
  );
}

/**
 * Tauri 2 desktop bridge (M0 stage).
 * Queries Rust backend for runtime capabilities while keeping file imports
 * strictly in simulation mode until M4 native job authorization is implemented.
 */
export class TauriBridge extends BrowserSimulationBridge {
  override readonly kind = 'tauri-desktop' as const;

  override async getCapabilities(): Promise<RuntimeCapabilities> {
    if (!isTauriRuntime()) {
      return super.getCapabilities();
    }
    try {
      return await invoke<RuntimeCapabilities>('get_runtime_capabilities');
    } catch {
      return {
        platform: 'tauri-fallback',
        trashModeSupported: false,
        nativeDropSupported: false,
        milestone: 'M0',
      };
    }
  }
}
