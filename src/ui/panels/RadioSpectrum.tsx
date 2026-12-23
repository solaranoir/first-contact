import React, { useEffect, useRef } from 'react';
import { RADIO_BAND_MAX_HZ, RADIO_BAND_MIN_HZ } from '../../domain/index.ts';

/** Where the dial sits across the band, 0–1. */
function dialRatio(frequencyHz: number): number {
  return (frequencyHz - RADIO_BAND_MIN_HZ) / (RADIO_BAND_MAX_HZ - RADIO_BAND_MIN_HZ);
}

function drawNeedle(ctx: CanvasRenderingContext2D, w: number, h: number, frequencyHz: number, locked: boolean) {
  const x = Math.round(dialRatio(frequencyHz) * w);
  ctx.strokeStyle = locked ? '#929F87' : '#EADCC3';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, h);
  ctx.stroke();
}

interface ViewProps {
  frequencyHz: number;
  locked: boolean;
  label: string;
  testId: string;
}

/**
 * GUG-019: the spectrum view, one frame of magnitudes across the band, drawn as an amber trace
 * over a graticule. Clipped bins (overload) are drawn in a warning tint.
 */
export const SpectrumView: React.FC<ViewProps & { frame: readonly number[] }> = ({ frame, frequencyHz, locked, label, testId }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx || !ref.current) return;
    const { width: w, height: h } = ref.current;
    ctx.fillStyle = '#0e191f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(86, 119, 126, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (h * i) / 5);
      ctx.lineTo(w, (h * i) / 5);
      ctx.stroke();
    }
    const barW = w / frame.length;
    frame.forEach((v, i) => {
      ctx.fillStyle = v >= 1 ? 'rgba(228, 138, 111, 0.95)' : `rgba(214, 160, 80, ${0.35 + 0.6 * v})`;
      const bh = Math.max(1, v * (h - 4));
      ctx.fillRect(i * barW, h - bh, Math.max(1, barW - 1), bh);
    });
    drawNeedle(ctx, w, h, frequencyHz, locked);
  }, [frame, frequencyHz, locked]);
  return <canvas ref={ref} width={640} height={96} className="spectrum-canvas" role="img" aria-label={label} data-testid={testId} />;
};

/** GUG-019: the waterfall view, recent frames as rows, newest at the bottom. */
export const WaterfallView: React.FC<ViewProps & { rows: readonly (readonly number[])[] }> = ({ rows, frequencyHz, locked, label, testId }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx || !ref.current) return;
    const { width: w, height: h } = ref.current;
    ctx.fillStyle = '#0e191f';
    ctx.fillRect(0, 0, w, h);
    const rowH = h / rows.length;
    rows.forEach((frame, r) => {
      const barW = w / frame.length;
      frame.forEach((v, b) => {
        ctx.fillStyle = v > 0.42 ? `rgba(214, 160, 80, ${Math.min(1, v + 0.1)})` : `rgba(86, 119, 126, ${v * 0.9})`;
        ctx.fillRect(b * barW, r * rowH, Math.max(1, barW - 1), Math.max(1, rowH - 1));
      });
    });
    drawNeedle(ctx, w, h, frequencyHz, locked);
  }, [rows, frequencyHz, locked]);
  return <canvas ref={ref} width={640} height={112} className="waterfall-canvas" role="img" aria-label={label} data-testid={testId} />;
};
