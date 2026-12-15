import type { DesktopBridge } from './bridge';
import { BrowserSimulationBridge } from './browserSimulationBridge';
import { TauriBridge, isTauriRuntime } from './tauriBridge';

export type { DesktopBridge, ImportFilesResult } from './bridge';
export { BrowserSimulationBridge } from './browserSimulationBridge';
export { TauriBridge, isTauriRuntime } from './tauriBridge';

export function createDesktopBridge(): DesktopBridge {
  if (isTauriRuntime()) {
    return new TauriBridge();
  }
  return new BrowserSimulationBridge();
}
