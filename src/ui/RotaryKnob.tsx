import React, { useRef } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** PageUp / PageDown step. Defaults to ten steps. */
  bigStep?: number;
  valueText: string;
  onChange: (value: number) => void;
  testId: string;
  /** Pixels of drag per step (pointer and touch). */
  dragPixelsPerStep?: number;
}

/** The knob's pointer sweeps 270°, from lower left (min) to lower right (max). */
const SWEEP = 270;

/**
 * GUG-059: a physical rotary control that is a real slider. Keyboard: arrows step, PageUp/Down
 * take big steps, Home/End jump to the ends. Pointer and touch: drag up or right to turn it up.
 * Its value is always also reachable through the panel's buttons and fields.
 */
export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  step,
  bigStep = step * 10,
  valueText,
  onChange,
  testId,
  dragPixelsPerStep = 10,
}) => {
  const drag = useRef<{ startX: number; startY: number; startValue: number } | null>(null);
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v / step) * step));
  const angle = -SWEEP / 2 + ((value - min) / (max - min || 1)) * SWEEP;

  const onKeyDown = (e: React.KeyboardEvent) => {
    const delta: Record<string, number> = {
      ArrowUp: step,
      ArrowRight: step,
      ArrowDown: -step,
      ArrowLeft: -step,
      PageUp: bigStep,
      PageDown: -bigStep,
    };
    let next: number | null = null;
    if (e.key in delta) next = value + delta[e.key]!;
    else if (e.key === 'Home') next = min;
    else if (e.key === 'End') next = max;
    if (next === null) return;
    e.preventDefault();
    const clamped = clamp(next);
    if (clamped !== value) onChange(clamped);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    drag.current = { startX: e.clientX, startY: e.clientY, startValue: value };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.currentTarget.focus();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const pixels = e.clientX - d.startX - (e.clientY - d.startY);
    const next = clamp(d.startValue + Math.trunc(pixels / dragPixelsPerStep) * step);
    if (next !== value) onChange(next);
  };
  const endDrag = () => {
    drag.current = null;
  };

  return (
    <div className="rotary">
      <div
        className="rotary-knob"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={valueText}
        aria-orientation="horizontal"
        data-testid={testId}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="rotary-cap" style={{ transform: `rotate(${angle}deg)` }} aria-hidden="true">
          <span className="rotary-pointer" />
        </div>
      </div>
      <div className="rotary-label" aria-hidden="true">
        {label}
      </div>
    </div>
  );
};
