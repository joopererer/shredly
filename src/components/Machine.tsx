import { type RefObject, useEffect, useRef } from 'react';
import { getCopy } from '../domain/i18n';
import type { Language } from '../domain/types';
import type { ShredderCanvasRenderer } from '../engine/rendering/shredderRenderer';
import { Toolbar } from './Toolbar';

export type MachineLedStatus = 'ready' | 'loaded' | 'active' | 'error';

interface MachineProps {
  language: Language;
  renderer: ShredderCanvasRenderer;
  ledStatus: MachineLedStatus;
  slotHighlighted: boolean;
  isShredding: boolean;
  reducedMotion: boolean;
  volume: number;
  muted: boolean;
  settingsBtnRef?: RefObject<HTMLButtonElement | null>;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
}

export function Machine({
  language,
  renderer,
  ledStatus,
  slotHighlighted,
  isShredding,
  reducedMotion,
  volume,
  muted,
  settingsBtnRef,
  onVolumeChange,
  onToggleMute,
  onOpenSettings,
}: MachineProps) {
  const copy = getCopy(language);
  const headRef = useRef<HTMLDivElement | null>(null);
  const rollerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    renderer.attachRollerElement?.(rollerRef.current);
    renderer.attachChassisElement?.(headRef.current);

    const updateThroatGap = () => {
      if (headRef.current) {
        const rect = headRef.current.getBoundingClientRect();
        if (rect.height > 0) {
          renderer.setThroatGapPx?.(rect.height * 0.45);
        }
      }
    };

    updateThroatGap();

    if (typeof ResizeObserver === 'function' && headRef.current) {
      const observer = new ResizeObserver(() => {
        updateThroatGap();
      });
      observer.observe(headRef.current);
      return () => {
        observer.disconnect();
        renderer.attachRollerElement?.(null);
        renderer.attachChassisElement?.(null);
      };
    }

    return () => {
      renderer.attachRollerElement?.(null);
      renderer.attachChassisElement?.(null);
    };
  }, [renderer]);

  const ledLabel =
    ledStatus === 'error'
      ? copy.statusError
      : ledStatus === 'active'
        ? copy.statusShredding
        : ledStatus === 'loaded'
          ? copy.statusPreviewLoaded
          : copy.statusReady;

  return (
    <div ref={headRef} className={`shredder-head${isShredding ? ' is-running' : ''}`}>
      <div
        className={`feed-slot-bezel${slotHighlighted ? ' is-active' : ''}`}
        aria-hidden="true"
      >
        <div className="feed-slot-throat">
          <div ref={rollerRef} className="feed-roller-teeth" />
        </div>
      </div>

      <div className="faceplate-row">
        <div className="machine-telemetry">
          <div className="led-housing" role="status" aria-label={ledLabel} title={ledLabel}>
            <span
              className={`led-diode ${ledStatus}${reducedMotion ? ' is-reduced' : ''}`}
            />
          </div>
          <span className="chassis-label">SHREDLY · MK1</span>
        </div>

        <Toolbar
          language={language}
          volume={volume}
          muted={muted}
          {...(settingsBtnRef ? { settingsBtnRef } : {})}
          onVolumeChange={onVolumeChange}
          onToggleMute={onToggleMute}
          onOpenSettings={onOpenSettings}
        />
      </div>
    </div>
  );
}
