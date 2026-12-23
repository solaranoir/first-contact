import React from 'react';
import { RADIO_DETECTION_THRESHOLD } from '../../domain/index.ts';

/** Needle angle for a strength: -60° at 0% to +60° at 100%. */
function meterAngle(strength: number): number {
  return -60 + (Math.max(0, Math.min(100, strength)) / 100) * 120;
}

const CX = 100;
const CY = 96;
const R = 78;
const point = (deg: number, r: number) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: CX + r * Math.cos(rad), y: CY + r * Math.sin(rad) };
};
const arc = (from: number, to: number, r: number) => {
  const a = point(from, r);
  const b = point(to, r);
  return `M ${a.x} ${a.y} A ${r} ${r} 0 0 1 ${b.x} ${b.y}`;
};

/**
 * GUG-059: an analog signal-strength meter. The sage band is the lock zone (85% and above).
 * Decorative: the same reading is shown as a number beside it, so it is hidden from screen readers.
 */
export const SignalMeter: React.FC<{ strength: number; locked: boolean }> = ({ strength, locked }) => (
  <svg className="signal-meter" viewBox="0 0 200 112" aria-hidden="true" data-testid="radio-signal-meter">
    <path d={arc(-60, 60, R)} className="signal-meter-scale" />
    <path d={arc(meterAngle(RADIO_DETECTION_THRESHOLD), 60, R)} className="signal-meter-lockzone" />
    {[0, 25, 50, 75, 100].map((v) => {
      const a = point(meterAngle(v), R - 2);
      const b = point(meterAngle(v), R - 12);
      const t = point(meterAngle(v), R - 24);
      return (
        <g key={v}>
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="signal-meter-tick" />
          <text x={t.x} y={t.y + 4} className="signal-meter-num" textAnchor="middle">
            {v}
          </text>
        </g>
      );
    })}
    <g className="signal-meter-needle" style={{ transform: `rotate(${meterAngle(strength)}deg)`, transformOrigin: `${CX}px ${CY}px` }}>
      <line x1={CX} y1={CY} x2={CX} y2={CY - R + 6} className={locked ? 'is-locked' : undefined} />
    </g>
    <circle cx={CX} cy={CY} r={6} className="signal-meter-hub" />
  </svg>
);
