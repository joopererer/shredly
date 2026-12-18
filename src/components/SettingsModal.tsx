import { type RefObject, useEffect, useRef, useState } from 'react';
import { getCopy } from '../domain/i18n';
import type {
  AppSettings,
  AppStats,
  CutMode,
  JobMode,
  Language,
  MaterialPreference,
} from '../domain/types';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  stats: AppStats;
  trashSupported: boolean;
  desktopWindowSupported?: boolean;
  adapterKind?: 'simulation' | 'disabled' | 'mock' | 'native';
  appVersion?: string;
  portableMode?: boolean;
  portableReadOnly?: boolean;
  isShredding: boolean;
  audioBlockedReason: string | null;
  returnFocusTo?: HTMLElement | null;
  returnFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  onChangeMode: (mode: JobMode) => void;
  onChangeCutMode?: (cutMode: CutMode) => void;
  onChangeMaterial?: (material: MaterialPreference) => void;
  onChangeLanguage: (language: Language) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeReducedMotion: (reduced: boolean) => void;
  onChangeAlwaysOnTop?: (alwaysOnTop: boolean) => void;
  onResetStats: () => void;
  onTestAudio: () => void;
}

export function SettingsModal({
  open,
  settings,
  stats,
  trashSupported,
  desktopWindowSupported = false,
  adapterKind = 'simulation',
  appVersion = '0.2.0',
  portableMode = false,
  portableReadOnly = false,
  isShredding,
  audioBlockedReason,
  returnFocusTo = null,
  returnFocusRef,
  onClose,
  onChangeMode,
  onChangeCutMode,
  onChangeMaterial,
  onChangeLanguage,
  onChangeSpeed,
  onChangeReducedMotion,
  onChangeAlwaysOnTop,
  onResetStats,
  onTestAudio,
}: SettingsModalProps) {
  const copy = getCopy(settings.language);
  const [confirmingTrash, setConfirmingTrash] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const handleCloseModal = () => {
    setConfirmingTrash(false);
    onClose();
    const target = returnFocusRef?.current ?? returnFocusTo;
    if (target) {
      requestAnimationFrame(() => {
        target.focus();
      });
    }
  };

  useEffect(() => {
    if (!open) return undefined;
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setConfirmingTrash(false);
        onClose();
        const target = returnFocusRef?.current ?? returnFocusTo;
        if (target) {
          requestAnimationFrame(() => {
            target.focus();
          });
        }
        return;
      }

      if (event.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && active === first && last) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last && first) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, returnFocusRef, returnFocusTo]);

  if (!open) return null;

  const isMockAdapter = adapterKind === 'mock';
  const trashButtonLabel = !trashSupported
    ? copy.modeTrashLocked
    : isMockAdapter
      ? copy.modeTrashMock
      : copy.modeTrashActive;
  const modeDesc =
    settings.mode === 'trash'
      ? isMockAdapter
        ? copy.modeTrashMockDesc
        : copy.modeTrashDesc
      : copy.modeSimulationDesc;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shredly-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleCloseModal();
      }}
    >
      <div ref={panelRef} className="settings-panel">
        <div className="settings-header">
          <h2 id="shredly-settings-title" className="settings-title">
            {copy.settingsTitle}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="settings-close-btn"
            onClick={handleCloseModal}
          >
            {copy.settingsCloseLabel}
          </button>
        </div>

        <div className="settings-list">
          <div className="settings-row">
            <span className="settings-label">{copy.settingsModeLabel}</span>
            <div className="settings-segmented">
              <button
                type="button"
                className={`seg-btn${settings.mode === 'simulation' ? ' is-selected' : ''}`}
                onClick={() => {
                  setConfirmingTrash(false);
                  onChangeMode('simulation');
                }}
              >
                {copy.modeSimulation}
              </button>
              <button
                type="button"
                className={`seg-btn${settings.mode === 'trash' ? ' is-selected' : ''}`}
                disabled={!trashSupported}
                title={trashButtonLabel}
                onClick={() => {
                  if (!trashSupported || settings.mode === 'trash') return;
                  setConfirmingTrash(true);
                }}
              >
                {trashButtonLabel}
              </button>
            </div>
            <span className="settings-desc">{modeDesc}</span>

            {confirmingTrash && trashSupported ? (
              <div className="trash-confirm-card" role="alertdialog" aria-label={copy.trashConfirmTitle}>
                <div className="trash-confirm-title">{copy.trashConfirmTitle}</div>
                <p className="trash-confirm-body">{copy.trashConfirmBody}</p>
                {isMockAdapter ? (
                  <p className="trash-confirm-mock">{copy.trashConfirmMockNote}</p>
                ) : null}
                <div className="trash-confirm-actions">
                  <button
                    type="button"
                    className="settings-close-btn"
                    onClick={() => {
                      setConfirmingTrash(false);
                    }}
                  >
                    {copy.trashConfirmCancel}
                  </button>
                  <button
                    type="button"
                    className="tactile-btn primary"
                    onClick={() => {
                      setConfirmingTrash(false);
                      onChangeMode('trash');
                    }}
                  >
                    {copy.trashConfirmProceed}
                  </button>
                </div>
              </div>
            ) : null}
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
            <span className="settings-label">{copy.settingsCutModeLabel}</span>
            <div className="settings-segmented-3">
              {(['strip', 'cross', 'micro'] as const).map((cm) => {
                const active = (settings.cutMode ?? 'strip') === cm;
                return (
                  <button
                    key={cm}
                    type="button"
                    className={`seg-btn${active ? ' is-selected' : ''}`}
                    aria-pressed={active}
                    onClick={() => {
                      onChangeCutMode?.(cm);
                    }}
                  >
                    {copy.cutModes[cm].label}
                  </button>
                );
              })}
            </div>
            <span className="settings-desc">
              {copy.cutModes[settings.cutMode ?? 'strip'].desc}
            </span>
          </div>

          <div className="settings-row">
            <span className="settings-label">{copy.settingsMaterialLabel}</span>
            <div className="settings-material-grid">
              {(
                [
                  'auto',
                  'plain_paper',
                  'photo_paper',
                  'thermal_paper',
                  'kraft_paper',
                  'film',
                ] as const
              ).map((mat) => {
                const active = settings.material === mat;
                return (
                  <button
                    key={mat}
                    type="button"
                    className={`seg-btn${active ? ' is-selected' : ''}`}
                    aria-pressed={active}
                    onClick={() => {
                      onChangeMaterial?.(mat);
                    }}
                  >
                    {copy.materials[mat].label}
                  </button>
                );
              })}
            </div>
            <span className="settings-desc">
              {settings.material === 'auto'
                ? copy.settingsMaterialAutoDesc
                : copy.materials[settings.material].desc}
            </span>
            <span className="settings-desc">{copy.settingsFreezeNote}</span>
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

          <div className="settings-row-inline">
            <label htmlFor="shredly-always-on-top" className="settings-label">
              {copy.settingsAlwaysOnTopLabel}{' '}
              {!desktopWindowSupported ? (
                <span className="settings-desc">{copy.settingsAlwaysOnTopDesktopOnly}</span>
              ) : null}
            </label>
            <input
              id="shredly-always-on-top"
              type="checkbox"
              disabled={!desktopWindowSupported}
              checked={settings.alwaysOnTop}
              onChange={(e) => {
                onChangeAlwaysOnTop?.(e.target.checked);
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

          <div className="settings-notice">
            {isMockAdapter ? copy.settingsM4MockNotice : copy.settingsM3Notice}
          </div>
          {portableReadOnly ? (
            <div className="settings-notice" role="status">
              {copy.portableReadOnlyNotice}
            </div>
          ) : null}
          <div className="settings-desc">
            v{appVersion} ·{' '}
            {portableMode ? copy.settingsPortableEditionLabel : copy.settingsStandardEditionLabel}
          </div>
          <div className="settings-desc">{copy.keyboardHints}</div>
        </div>
      </div>
    </div>
  );
}
