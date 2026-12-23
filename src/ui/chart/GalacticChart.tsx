import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TERRITORIES } from '../../content/index.ts';
import type { GameState } from '../../domain/index.ts';
import {
  CHART_HEIGHT,
  CHART_WIDTH,
  FIT_VIEW,
  STATUS_LABEL,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
  centreOn,
  labelPlacement,
  panBy,
  panStep,
  starfield,
  territoryPoint,
  territoryStatus,
  viewBoxOf,
  zoomBy,
  type ChartPoint,
  type ChartView,
  type TerritoryStatus,
} from './chartView.ts';

interface GalacticChartProps {
  state: GameState;
  selectedId: string | null;
  onSelect: (territoryId: string) => void;
}

/** On-screen sizes, in CSS pixels, kept the same at every zoom. */
const MARKER_PX = 9;
const HIT_PX = 22; // a 44 px target
const NAME_PX = 13;
const STATUS_PX = 10;
const DRAG_THRESHOLD_PX = 4;
/** Below this chart width the chart opens zoomed in on the player. */
const NARROW_PX = 520;
const NARROW_ZOOM = 1.5;

const STARS = starfield();

/**
 * GUG-062: the Wayfarer's galactic navigation chart. Zoom with the buttons, + / − / 0 keys, the
 * mouse wheel or a pinch; pan with the arrow keys or a drag. Each territory is a button that says
 * its status in words. Travel itself stays on the territory list below the chart.
 */
export const GalacticChart: React.FC<GalacticChartProps> = ({ state, selectedId, onSelect }) => {
  const territories = useMemo(
    () => TERRITORIES.map((t) => ({ territory: t, point: territoryPoint(t), status: territoryStatus(state, t) })),
    [state],
  );
  const current = territories.find((t) => t.status === 'current');
  /** Where the player is when the chart opens. */
  const openingPoint = useRef(current?.point);

  const [view, setView] = useState<ChartView>(FIT_VIEW);
  const svgRef = useRef<SVGSVGElement>(null);
  const [pxWidth, setPxWidth] = useState(CHART_WIDTH);
  const box = viewBoxOf(view);
  /** Chart units per CSS pixel at the current zoom. */
  const unitsPerPx = box.width / Math.max(1, pxWidth);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => setPxWidth(svg.clientWidth || CHART_WIDTH);
    measure();
    // On a narrow screen the whole chart is crowded: open on the player, zoomed in.
    const opening = openingPoint.current;
    if (svg.clientWidth > 0 && svg.clientWidth < NARROW_PX && opening) {
      setView(centreOn(FIT_VIEW, opening, NARROW_ZOOM));
    }
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);

  /** A client (screen) point to a chart point. */
  const toChart = useCallback(
    (clientX: number, clientY: number): ChartPoint => {
      const svg = svgRef.current;
      const rect = svg?.getBoundingClientRect();
      if (!rect || rect.width === 0) return { x: view.cx, y: view.cy };
      const b = viewBoxOf(view);
      return {
        x: b.x + ((clientX - rect.left) / rect.width) * b.width,
        y: b.y + ((clientY - rect.top) / rect.height) * b.height,
      };
    },
    [view],
  );

  // Wheel zoom needs a non-passive listener to keep the page from scrolling.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const focus = toChart(e.clientX, e.clientY);
      setView((v) => zoomBy(v, Math.exp(-e.deltaY * 0.0015), focus));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [toChart]);

  // Drag to pan; two fingers to pinch-zoom.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(false);
  const pinchDistance = useRef<number | null>(null);

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragged.current = false;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchDistance.current = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    }
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, next);
    const rect = svgRef.current?.getBoundingClientRect();
    const perPx = rect && rect.width > 0 ? viewBoxOf(view).width / rect.width : unitsPerPx;

    if (pointers.current.size >= 2 && pinchDistance.current) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const focus = toChart((a!.x + b!.x) / 2, (a!.y + b!.y) / 2);
      setView((v) => zoomBy(v, distance / pinchDistance.current!, focus));
      pinchDistance.current = distance;
      dragged.current = true;
      return;
    }
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    if (!dragged.current && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
      pointers.current.set(e.pointerId, prev); // not a drag yet: keep the start point
      return;
    }
    if (!dragged.current) svgRef.current?.setPointerCapture?.(e.pointerId);
    dragged.current = true;
    setView((v) => panBy(v, -dx * perPx, -dy * perPx));
  };
  const endPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchDistance.current = null;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const actions: Record<string, () => ChartView> = {
      ArrowLeft: () => panStep(view, -1, 0),
      ArrowRight: () => panStep(view, 1, 0),
      ArrowUp: () => panStep(view, 0, -1),
      ArrowDown: () => panStep(view, 0, 1),
      '+': () => zoomBy(view, ZOOM_STEP),
      '=': () => zoomBy(view, ZOOM_STEP),
      '-': () => zoomBy(view, 1 / ZOOM_STEP),
      _: () => zoomBy(view, 1 / ZOOM_STEP),
      '0': () => FIT_VIEW,
    };
    const action = actions[e.key];
    if (!action) return;
    e.preventDefault();
    setView(action());
  };

  const select = (id: string, point: ChartPoint) => {
    if (dragged.current) return; // the end of a drag is not a click
    onSelect(id);
    const b = viewBoxOf(view);
    const inView = point.x > b.x && point.x < b.x + b.width && point.y > b.y && point.y < b.y + b.height;
    if (!inView) setView((v) => centreOn(v, point));
  };

  /** Keyboard focus on an off-window marker brings it into the window. */
  const revealOnFocus = (point: ChartPoint) => {
    const b = viewBoxOf(view);
    const margin = 30 * unitsPerPx;
    const inView =
      point.x > b.x + margin &&
      point.x < b.x + b.width - margin &&
      point.y > b.y + margin &&
      point.y < b.y + b.height - margin;
    if (!inView) setView((v) => centreOn(v, point));
  };

  const selected = territories.find((t) => t.territory.id === selectedId);
  const zoomPercent = Math.round(view.zoom * 100);
  const u = unitsPerPx;

  return (
    <div className="galactic-chart" data-testid="galactic-chart">
      <div className="galactic-chart-toolbar" role="toolbar" aria-label="Chart controls">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setView((v) => zoomBy(v, ZOOM_STEP))}
          disabled={view.zoom >= ZOOM_MAX}
          aria-label="Zoom in"
          data-testid="chart-zoom-in"
        >
          +
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setView((v) => zoomBy(v, 1 / ZOOM_STEP))}
          disabled={view.zoom <= ZOOM_MIN}
          aria-label="Zoom out"
          data-testid="chart-zoom-out"
        >
          −
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setView(FIT_VIEW)}
          data-testid="chart-fit"
        >
          Fit Chart
        </button>
        {current && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setView((v) => centreOn(v, current.point, 2))}
            data-testid="chart-find-me"
          >
            Find My Location
          </button>
        )}
        <span className="galactic-chart-zoom" aria-live="polite" data-testid="chart-zoom-level">
          Zoom {zoomPercent}%
        </span>
      </div>

      <svg
        ref={svgRef}
        className="galactic-chart-svg"
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-roledescription="chart"
        aria-label="Galactic navigation chart. Arrow keys pan, plus and minus zoom, 0 fits the whole chart. Tab moves between territories."
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        data-testid="chart-viewport"
        data-zoom={view.zoom.toFixed(3)}
      >
        <rect x={0} y={0} width={CHART_WIDTH} height={CHART_HEIGHT} className="chart-space" />
        <defs>
          <radialGradient id="chart-nebula-sage">
            <stop offset="0" className="chart-nebula-stop chart-nebula-stop--sage" />
            <stop offset="1" className="chart-nebula-stop chart-nebula-stop--sage chart-nebula-stop--edge" />
          </radialGradient>
          <radialGradient id="chart-nebula-redshift">
            <stop offset="0" className="chart-nebula-stop chart-nebula-stop--redshift" />
            <stop offset="1" className="chart-nebula-stop chart-nebula-stop--redshift chart-nebula-stop--edge" />
          </radialGradient>
        </defs>
        <ellipse cx={330} cy={150} rx={260} ry={140} fill="url(#chart-nebula-sage)" />
        <ellipse cx={760} cy={390} rx={280} ry={170} fill="url(#chart-nebula-redshift)" />
        {Array.from({ length: 9 }, (_, i) => (
          <line key={`gx${i}`} x1={(i + 1) * 100} y1={0} x2={(i + 1) * 100} y2={CHART_HEIGHT} className="chart-grid" />
        ))}
        {Array.from({ length: 5 }, (_, i) => (
          <line key={`gy${i}`} x1={0} y1={(i + 1) * 100} x2={CHART_WIDTH} y2={(i + 1) * 100} className="chart-grid" />
        ))}
        {STARS.map((s, i) => (
          <circle
            key={i}
            cx={s.x}
            cy={s.y}
            r={s.r * Math.min(1.6, u)}
            className={s.bright ? 'chart-star is-bright' : 'chart-star'}
          />
        ))}

        <path
          d="M 60 520 Q 420 330 840 110"
          className="chart-meridian"
          strokeWidth={2 * u}
          strokeDasharray={`${8 * u} ${6 * u}`}
        />
        <text x={90} y={548} className="chart-meridian-label" fontSize={11 * u}>
          MERIDIAN LINE
        </text>

        {current && selected && selected.status === 'open' && (
          <line
            x1={current.point.x}
            y1={current.point.y}
            x2={selected.point.x}
            y2={selected.point.y}
            className="chart-course"
            strokeWidth={2.5 * u}
            strokeDasharray={`${4 * u} ${5 * u}`}
            data-testid="chart-course"
          />
        )}

        {territories.map(({ territory, point, status }) => {
          const label = labelPlacement(
            point,
            territories.map((t) => t.point),
          );
          const nameY = label.above ? point.y - 32 * u : point.y + 26 * u;
          const statusY = label.above ? point.y - 18 * u : point.y + 40 * u;
          const labelX = point.x + label.dx * u;
          return (
            <g
              key={territory.id}
              className={`chart-marker chart-marker--${status}${territory.id === selectedId ? ' is-selected' : ''}`}
              role="button"
              tabIndex={0}
              aria-label={`${territory.name}, ${STATUS_LABEL[status]}, ${territory.coordinatesLabel}`}
              aria-pressed={territory.id === selectedId}
              data-testid={`chart-marker-${territory.id}`}
              data-status={status}
              onClick={() => select(territory.id, point)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  dragged.current = false;
                  select(territory.id, point);
                }
              }}
              onFocus={() => revealOnFocus(point)}
            >
              <circle cx={point.x} cy={point.y} r={HIT_PX * u} className="chart-marker-hit" />
              {territory.id === selectedId && (
                <circle cx={point.x} cy={point.y} r={17 * u} className="chart-marker-select" strokeWidth={2 * u} />
              )}
              {status === 'current' && (
                <circle cx={point.x} cy={point.y} r={14 * u} className="chart-marker-pulse" strokeWidth={2 * u} />
              )}
              <MarkerGlyph status={status} x={point.x} y={point.y} u={u} />
              <text x={labelX} y={nameY} textAnchor={label.anchor} fontSize={NAME_PX * u} className="chart-marker-name">
                {territory.name}
              </text>
              <text
                x={labelX}
                y={statusY}
                textAnchor={label.anchor}
                fontSize={STATUS_PX * u}
                className="chart-marker-status"
              >
                {STATUS_LABEL[status].toUpperCase()}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="galactic-chart-help">
        Drag or use the arrow keys to pan. Scroll, pinch or press + and − to zoom; 0 fits the chart. Select a territory
        to find it in the list below.
      </p>
    </div>
  );
};

/** Each status has its own shape as well as its own colour. */
const MarkerGlyph: React.FC<{ status: TerritoryStatus; x: number; y: number; u: number }> = ({ status, x, y, u }) => {
  const r = MARKER_PX * u;
  switch (status) {
    case 'current':
      // A filled disc with the Wayfarer's chevron.
      return (
        <g className="chart-glyph">
          <circle cx={x} cy={y} r={r} />
          <path
            d={`M ${x} ${y - r * 0.6} L ${x + r * 0.5} ${y + r * 0.45} L ${x} ${y + r * 0.15} L ${x - r * 0.5} ${y + r * 0.45} Z`}
            className="chart-glyph-mark"
          />
        </g>
      );
    case 'open':
      // A filled diamond: a beacon you can fly to.
      return (
        <g className="chart-glyph">
          <path d={`M ${x} ${y - r * 1.2} L ${x + r * 1.2} ${y} L ${x} ${y + r * 1.2} L ${x - r * 1.2} ${y} Z`} />
        </g>
      );
    case 'locked':
      // A padlock.
      return (
        <g className="chart-glyph">
          <rect x={x - r * 0.85} y={y - r * 0.2} width={r * 1.7} height={r * 1.25} rx={r * 0.2} />
          <path
            d={`M ${x - r * 0.5} ${y - r * 0.2} V ${y - r * 0.6} A ${r * 0.5} ${r * 0.5} 0 0 1 ${x + r * 0.5} ${y - r * 0.6} V ${y - r * 0.2}`}
            className="chart-glyph-shackle"
            strokeWidth={r * 0.28}
          />
        </g>
      );
    case 'uncharted':
      // A dashed ring with a question mark.
      return (
        <g className="chart-glyph">
          <circle
            cx={x}
            cy={y}
            r={r}
            className="chart-glyph-ring"
            strokeWidth={1.5 * u}
            strokeDasharray={`${3 * u} ${3 * u}`}
          />
          <text x={x} y={y + r * 0.45} textAnchor="middle" fontSize={r * 1.3} className="chart-glyph-text">
            ?
          </text>
        </g>
      );
  }
};
