import type { RefObject } from 'react';
import { getCopy } from '../domain/i18n';
import type { Language } from '../domain/types';

interface ToolbarProps {
  language: Language;
  volume: number;
  muted: boolean;
  settingsBtnRef?: RefObject<HTMLButtonElement | null>;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
}

export function Toolbar({
  language,
  volume,
  muted,
  settingsBtnRef,
  onVolumeChange,
  onToggleMute,
  onOpenSettings,
}: ToolbarProps) {
  const copy = getCopy(language);
  const effectiveVolume = muted ? 0 : Math.round(volume * 100);

  return (
    <div className="machine-toolbar" role="toolbar" aria-label={copy.settingsTitle}>
      <div className="volume-group">
        <button
          type="button"
          className={`hardware-icon-btn${muted ? ' is-muted' : ''}`}
          aria-label={muted ? copy.unmuteToggleLabel : copy.muteToggleLabel}
          aria-pressed={muted}
          title={muted ? copy.unmuteToggleLabel : copy.muteToggleLabel}
          onClick={onToggleMute}
        >
          {muted || volume === 0 ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 5 6 9H2v6h4l5 4V5Z" />
              <path d="m22 9-6 6" />
              <path d="m16 9 6 6" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 5 6 9H2v6h4l5 4V5Z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M18.5 5.5a9 9 0 0 1 0 13" />
            </svg>
          )}
        </button>

        <input
          type="range"
          className="volume-slider"
          min={0}
          max={100}
          step={1}
          value={effectiveVolume}
          aria-label={`${copy.volumeLabel}: ${String(effectiveVolume)}%`}
          title={`${copy.volumeLabel}: ${String(effectiveVolume)}%`}
          onChange={(e) => {
            onVolumeChange(Number(e.target.value) / 100);
          }}
        />
      </div>

      <button
        ref={settingsBtnRef}
        type="button"
        className="hardware-icon-btn"
        aria-label={copy.settingsBtnLabel}
        title={copy.settingsBtnLabel}
        onClick={onOpenSettings}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.79 1 1.44 1.07H21a2 2 0 1 1 0 4h-.09c-.65.07-1.18.47-1.51 1Z" />
        </svg>
      </button>
    </div>
  );
}
