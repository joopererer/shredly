import { useEffect } from 'react';
import { getCopy } from '../domain/i18n';
import type { AppSettings, AppStats, Language } from '../domain/types';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  stats: AppStats;
  trashSupported: boolean;
  isShredding: boolean;
  audioBlockedReason: string | null;
  onClose: () => void;
  onChangeLanguage: (language: Language) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeReducedMotion: (reduced: boolean) => void;
  onResetStats: () => void;
  onTestAudio: () => void;
}

export function SettingsModal({
  open,
  settings,
  stats,
  trashSupported,
  isShredding,
  audioBlockedReason,
  onClose,
  onChangeLanguage,
  onChangeSpeed,
  onChangeReducedMotion,
  onResetStats,
  onTestAudio,
}: SettingsModalProps) {
  const copy = getCopy(settings.language);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shredly-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="settings-panel">
        <div className="settings-header">
          <h2 id="shredly-settings-title" className="settings-title">
            {copy.settingsTitle}
          </h2>
          <button
            type="button"
            className="settings-close-btn"
            onClick={onClose}
          >
            {copy.settingsCloseLabel}
          </button>
        </div>

        <div className="settings-list">
          <div className="settings-row">
            <span className="settings-label">{copy.settingsModeLabel}</span>
            <div className="settings-segmented">
              <button type="button" className="seg-btn is-selected">
                {copy.modeSimulation}
              </button>
              <button
                type="button"
                className="seg-btn"
                disabled={!trashSupported}
                title={copy.modeTrashLocked}
              >
                {copy.modeTrashLocked}
              </button>
            </div>
            <span className="settings-desc">{copy.modeSimulationDesc}</span>
          </div>

          <div className="settings-row">
            <div className="settings-row-inline">
              <label htmlFor="shredly-speed" className="settings-label">
                {copy.settingsSpeedLabel}
              </label>
              <span className="settings-desc">{settings.speed.toFixed(2)}×</span>
            </div>
            <input
              id="shredly-speed"
              type="range"
              min={0.75}
              max={1.5}
              step={0.05}
              value={settings.speed}
              onChange={(e) => {
                onChangeSpeed(Number(e.target.value));
              }}
            />
          </div>

          <div className="settings-row">
            <span className="settings-label">{copy.settingsMaterialLabel}</span>
            <span className="settings-desc">Plain Paper (0.001 · P0 Default)</span>
          </div>

          <div className="settings-row-inline">
            <label htmlFor="shredly-reduced-motion" className="settings-label">
              {copy.settingsReducedMotionLabel}
            </label>
            <input
              id="shredly-reduced-motion"
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => {
                onChangeReducedMotion(e.target.checked);
              }}
            />
          </div>

          <div className="settings-row">
            <span className="settings-label">{copy.settingsLanguageLabel}</span>
            <div className="settings-segmented">
              <button
                type="button"
                className={`seg-btn${settings.language === 'zh-CN' ? ' is-selected' : ''}`}
                onClick={() => {
                  onChangeLanguage('zh-CN');
                }}
              >
                中文
              </button>
              <button
                type="button"
                className={`seg-btn${settings.language === 'en' ? ' is-selected' : ''}`}
                onClick={() => {
                  onChangeLanguage('en');
                }}
              >
                English
              </button>
            </div>
          </div>

          <div className="settings-row-inline">
            <div>
              <div className="settings-label">{copy.settingsStatsLabel}</div>
              <div className="settings-desc">
                {copy.statusSimulated}: {stats.simulationCount} · {copy.statusRecycled}:{' '}
                {stats.recycledCount} ({stats.recycledBytes} B)
              </div>
            </div>
            <button
              type="button"
              className="settings-close-btn"
              onClick={onResetStats}
            >
              {copy.settingsResetStatsBtn}
            </button>
          </div>

          <div className="settings-row">
            <div className="settings-row-inline">
              <span className="settings-label">{copy.settingsTestAudioLabel}</span>
              <button
                type="button"
                className="settings-close-btn"
                disabled={isShredding || settings.muted}
                onClick={onTestAudio}
              >
                {copy.settingsTestAudioBtn}
              </button>
            </div>
            <span className="settings-desc">
              {audioBlockedReason ? copy.settingsAudioBlocked : copy.settingsTestAudioNote}
            </span>
          </div>

          <div className="settings-notice">{copy.settingsM3Notice}</div>
          <div className="settings-desc">{copy.keyboardHints}</div>
        </div>
      </div>
    </div>
  );
}
