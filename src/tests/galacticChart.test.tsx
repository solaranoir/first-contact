import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TERRITORIES } from '../content/index.ts';
import { createInitialState, reduceGameState, type Command, type GameState } from '../domain/index.ts';
import {
  CHART_HEIGHT,
  CHART_WIDTH,
  FIT_VIEW,
  ZOOM_MAX,
  ZOOM_MIN,
  centreOn,
  clampView,
  labelPlacement,
  panStep,
  starfield,
  territoryPoint,
  territoryStatus,
  viewBoxOf,
  zoomBy,
} from '../ui/chart/chartView.ts';
import { NavigationPanel } from '../ui/panels/NavigationPanel.tsx';

afterEach(() => cleanup());

function run(commands: Command[]): GameState {
  return commands.reduce((s, c) => {
    const res = reduceGameState(s, c);
    if (!res.ok) throw new Error(`${c.type}: ${res.reason}`);
    return res.state;
  }, createInitialState());
}
const atStart = () => run([{ type: 'START_MISSION' }]);
const readyToLeave = () =>
  run([
    { type: 'START_MISSION' },
    { type: 'IDENTIFY_SIGNAL', frequencyHz: 7_113_100 },
    { type: 'COLLECT', sourceId: 'ranch-locker-kit' },
    { type: 'COLLECT', sourceId: 'ranch-locker-fuse' },
  ]);
const byId = (id: string) => TERRITORIES.find((t) => t.id === id)!;

describe('GUG-062 chart view model', () => {
  it('fits the whole chart at zoom 1', () => {
    expect(viewBoxOf(FIT_VIEW)).toEqual({ x: 0, y: 0, width: CHART_WIDTH, height: CHART_HEIGHT });
  });

  it('zooms between 1× and 4×, keeping the focus point still', () => {
    const focus = { x: 200, y: 372 };
    const zoomed = zoomBy(FIT_VIEW, 2, focus);
    const before = viewBoxOf(FIT_VIEW);
    const after = viewBoxOf(zoomed);
    // The focus point sits at the same fraction of the window before and after.
    expect((focus.x - after.x) / after.width).toBeCloseTo((focus.x - before.x) / before.width);
    expect((focus.y - after.y) / after.height).toBeCloseTo((focus.y - before.y) / before.height);
    expect(zoomBy(zoomed, 100).zoom).toBe(ZOOM_MAX);
    expect(zoomBy(zoomed, 0.001).zoom).toBe(ZOOM_MIN);
  });

  it('never pans the window off the chart', () => {
    let v = zoomBy(FIT_VIEW, 2);
    for (let i = 0; i < 20; i++) v = panStep(v, -1, -1);
    expect(viewBoxOf(v)).toMatchObject({ x: 0, y: 0 });
    for (let i = 0; i < 40; i++) v = panStep(v, 1, 1);
    const b = viewBoxOf(v);
    expect(b.x + b.width).toBeCloseTo(CHART_WIDTH);
    expect(b.y + b.height).toBeCloseTo(CHART_HEIGHT);
    expect(clampView({ zoom: 1, cx: -500, cy: 9000 })).toEqual(FIT_VIEW);
  });

  it('centres on a point, zooming in at least as far as asked', () => {
    const v = centreOn(FIT_VIEW, { x: 440, y: 276 }, 2);
    expect(v).toEqual({ zoom: 2, cx: 440, cy: 276 });
  });

  it('places every territory inside the chart', () => {
    for (const t of TERRITORIES) {
      const p = territoryPoint(t);
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(CHART_WIDTH);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(CHART_HEIGHT);
    }
  });

  it('keeps labels off the edges and off a close neighbour below', () => {
    const points = TERRITORIES.map(territoryPoint);
    const observatory = territoryPoint(byId('redshift-observatory'));
    expect(labelPlacement(points.find((p) => p.x === observatory.x)!, points).above).toBe(true);
    expect(labelPlacement({ x: 950, y: 300 }, []).anchor).toBe('end');
    expect(labelPlacement({ x: 30, y: 300 }, []).anchor).toBe('start');
    expect(labelPlacement({ x: 500, y: 300 }, [])).toEqual({ above: false, anchor: 'middle', dx: 0 });
  });

  it('draws the same starfield every time', () => {
    expect(starfield()).toEqual(starfield());
    expect(starfield().every((s) => s.x >= 0 && s.x < CHART_WIDTH && s.y >= 0 && s.y < CHART_HEIGHT)).toBe(true);
  });

  it('gives each territory a status that follows progression', () => {
    const start = atStart();
    expect(territoryStatus(start, byId('standing-wave'))).toBe('current');
    expect(territoryStatus(start, byId('redshift-badlands'))).toBe('locked');
    expect(territoryStatus(start, byId('redshift-observatory'))).toBe('locked');
    expect(territoryStatus(start, byId('copper-meridian'))).toBe('uncharted');

    const ready = readyToLeave();
    expect(territoryStatus(ready, byId('redshift-badlands'))).toBe('open');

    const inCanyon = reduceGameState(ready, { type: 'TRAVEL', destination: 'canyon' });
    if (!inCanyon.ok) throw new Error('travel failed');
    expect(territoryStatus(inCanyon.state, byId('redshift-badlands'))).toBe('current');
    expect(territoryStatus(inCanyon.state, byId('standing-wave'))).toBe('open');
  });
});

describe('GUG-062 galactic chart in the navigation console', () => {
  const renderPanel = (state: GameState) => {
    const onTravel = vi.fn(() => ({ ok: true }));
    render(<NavigationPanel state={state} onTravel={onTravel} onClose={vi.fn()} />);
    return onTravel;
  };

  it('names every territory with its status in words, not colour alone', () => {
    renderPanel(atStart());
    expect(screen.getByRole('button', { name: /^Standing Wave Ranch, You are here/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Redshift Badlands, Locked/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Copper Meridian, Uncharted/ })).toBeTruthy();
    expect(screen.getByTestId('chart-marker-redshift-badlands').getAttribute('data-status')).toBe('locked');
  });

  it('zooms by buttons and keys, and reports the zoom', () => {
    renderPanel(atStart());
    const viewport = screen.getByTestId('chart-viewport');
    const level = screen.getByTestId('chart-zoom-level');
    expect(level.textContent).toBe('Zoom 100%');
    expect((screen.getByTestId('chart-zoom-out') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('chart-zoom-in'));
    expect(level.textContent).toBe('Zoom 150%');
    fireEvent.keyDown(viewport, { key: '+' });
    expect(level.textContent).toBe('Zoom 225%');
    const before = viewport.getAttribute('viewBox');
    fireEvent.keyDown(viewport, { key: 'ArrowRight' });
    expect(viewport.getAttribute('viewBox')).not.toBe(before);
    fireEvent.keyDown(viewport, { key: '-' });
    expect(level.textContent).toBe('Zoom 150%');
    fireEvent.keyDown(viewport, { key: '0' });
    expect(level.textContent).toBe('Zoom 100%');
    expect(viewport.getAttribute('viewBox')).toBe(`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`);
  });

  it('Find My Location zooms in on the current territory', () => {
    renderPanel(atStart());
    fireEvent.click(screen.getByTestId('chart-find-me'));
    const ranch = territoryPoint(byId('standing-wave'));
    const [x, y, w, h] = screen.getByTestId('chart-viewport').getAttribute('viewBox')!.split(' ').map(Number);
    expect(screen.getByTestId('chart-zoom-level').textContent).toBe('Zoom 200%');
    expect(ranch.x).toBeGreaterThan(x!);
    expect(ranch.x).toBeLessThan(x! + w!);
    expect(ranch.y).toBeGreaterThan(y!);
    expect(ranch.y).toBeLessThan(y! + h!);
  });

  it('selecting a marker by keyboard highlights its card, and travel still goes through the card', () => {
    const onTravel = renderPanel(readyToLeave());
    const marker = screen.getByTestId('chart-marker-redshift-badlands');
    fireEvent.keyDown(marker, { key: 'Enter' });
    expect(marker.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('territory-card-redshift-badlands').className).toContain('is-selected');
    expect(screen.getByTestId('chart-course')).toBeTruthy();
    fireEvent.click(screen.getByTestId('travel-canyon'));
    expect(onTravel).toHaveBeenCalledWith('canyon');
  });

  it('draws no course to a locked territory', () => {
    renderPanel(atStart());
    fireEvent.click(screen.getByTestId('chart-marker-redshift-badlands'));
    expect(screen.queryByTestId('chart-course')).toBeNull();
  });
});
