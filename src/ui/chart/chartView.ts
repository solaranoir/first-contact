import type { TerritoryCard } from '../../content/schemas.ts';
import { canTravelToLocation, type GameState } from '../../domain/index.ts';

/**
 * GUG-062: the galactic chart's view model. The chart is drawn in a fixed 1000 × 600 space;
 * the view is a zoom level and the chart point at the centre of the window. Everything here is
 * pure so zoom, pan and territory status are testable without a browser.
 */
export const CHART_WIDTH = 1000;
export const CHART_HEIGHT = 600;
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 4;
/** One press of Zoom + or Zoom −. */
export const ZOOM_STEP = 1.5;
/** One arrow-key press pans a fifth of the visible window. */
export const PAN_FRACTION = 0.2;

export interface ChartView {
  zoom: number;
  cx: number;
  cy: number;
}

export interface ChartPoint {
  x: number;
  y: number;
}

export const FIT_VIEW: ChartView = { zoom: 1, cx: CHART_WIDTH / 2, cy: CHART_HEIGHT / 2 };

export function clampZoom(zoom: number): number {
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom));
}

/** Keeps the zoom in range and the window inside the chart. */
export function clampView(view: ChartView): ChartView {
  const zoom = clampZoom(view.zoom);
  const halfW = CHART_WIDTH / zoom / 2;
  const halfH = CHART_HEIGHT / zoom / 2;
  return {
    zoom,
    cx: Math.max(halfW, Math.min(CHART_WIDTH - halfW, view.cx)),
    cy: Math.max(halfH, Math.min(CHART_HEIGHT - halfH, view.cy)),
  };
}

/** The SVG viewBox for a view. */
export function viewBoxOf(view: ChartView): { x: number; y: number; width: number; height: number } {
  const v = clampView(view);
  const width = CHART_WIDTH / v.zoom;
  const height = CHART_HEIGHT / v.zoom;
  return { x: v.cx - width / 2, y: v.cy - height / 2, width, height };
}

/** Zooms by a factor, keeping `focus` (a chart point) where it is in the window. */
export function zoomBy(view: ChartView, factor: number, focus: ChartPoint = { x: view.cx, y: view.cy }): ChartView {
  const v = clampView(view);
  const zoom = clampZoom(v.zoom * factor);
  const ratio = v.zoom / zoom;
  return clampView({
    zoom,
    cx: focus.x + (v.cx - focus.x) * ratio,
    cy: focus.y + (v.cy - focus.y) * ratio,
  });
}

/** Pans by a distance in chart units. */
export function panBy(view: ChartView, dx: number, dy: number): ChartView {
  return clampView({ ...view, cx: view.cx + dx, cy: view.cy + dy });
}

/** Pans one step in a direction: a fifth of the visible window. */
export function panStep(view: ChartView, dirX: -1 | 0 | 1, dirY: -1 | 0 | 1): ChartView {
  const box = viewBoxOf(view);
  return panBy(view, dirX * box.width * PAN_FRACTION, dirY * box.height * PAN_FRACTION);
}

/** Centres the window on a point, at least at `minZoom`. */
export function centreOn(view: ChartView, point: ChartPoint, minZoom = view.zoom): ChartView {
  return clampView({ zoom: Math.max(view.zoom, minZoom), cx: point.x, cy: point.y });
}

export function territoryPoint(territory: Pick<TerritoryCard, 'mapPosition'>): ChartPoint {
  return {
    x: (territory.mapPosition.xPct / 100) * CHART_WIDTH,
    y: (territory.mapPosition.yPct / 100) * CHART_HEIGHT,
  };
}

export type TerritoryStatus = 'current' | 'open' | 'locked' | 'uncharted';

export function territoryStatus(state: GameState, territory: TerritoryCard): TerritoryStatus {
  if (territory.playableLocation === null) return 'uncharted';
  if (territory.playableLocation === state.location) return 'current';
  return canTravelToLocation(state, territory.playableLocation).allowed ? 'open' : 'locked';
}

/** Words for each status: the chart never relies on colour or shape alone. */
export const STATUS_LABEL: Record<TerritoryStatus, string> = {
  current: 'You are here',
  open: 'Ready to launch',
  locked: 'Locked',
  uncharted: 'Uncharted',
};

/** A fixed starfield, the same every visit (a small LCG, seeded). */
export function starfield(count = 140, seed = 19_721): { x: number; y: number; r: number; bright: boolean }[] {
  let s = seed;
  const next = () => {
    s = (s * 1_103_515_245 + 12_345) % 2_147_483_648;
    return s / 2_147_483_648;
  };
  return Array.from({ length: count }, () => {
    const x = next() * CHART_WIDTH;
    const y = next() * CHART_HEIGHT;
    const b = next();
    return { x, y, r: b > 0.92 ? 1.8 : b > 0.6 ? 1.1 : 0.7, bright: b > 0.92 };
  });
}

/**
 * Where a territory's label goes. Below the marker, unless another territory sits just below it
 * (then above); anchored to the inside near the chart's left and right edges so it never clips.
 */
export function labelPlacement(
  point: ChartPoint,
  others: readonly ChartPoint[],
): { above: boolean; anchor: 'start' | 'middle' | 'end'; dx: number } {
  const above = others.some(
    (o) => o !== point && o.y > point.y && o.y - point.y < 110 && Math.abs(o.x - point.x) < 160,
  );
  if (point.x > CHART_WIDTH * 0.82) return { above, anchor: 'end', dx: 14 };
  if (point.x < CHART_WIDTH * 0.12) return { above, anchor: 'start', dx: -14 };
  return { above, anchor: 'middle', dx: 0 };
}
