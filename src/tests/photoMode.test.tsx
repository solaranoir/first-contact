import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { MutableRefObject } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useModalController } from '../app/modals/useModalController.ts';
import type { GameBridge } from '../game/bridge.ts';
import { CAPTION_MAX, cleanCaption, defaultCaption, photoFileName, postcardLayout } from '../ui/photo/postcard.ts';
import { PhotoMode } from '../ui/photo/PhotoMode.tsx';

/** GUG-067: photo mode. */

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('GUG-067 postcard layout', () => {
  it('never crops or stretches the picture', () => {
    for (const style of ['plain', 'postcard', 'film'] as const) {
      const l = postcardLayout(1280, 720, style);
      expect(l.photo.w).toBe(1280);
      expect(l.photo.h).toBe(720);
      expect(l.photo.x + l.photo.w).toBeLessThanOrEqual(l.width);
      expect(l.photo.y + l.photo.h).toBeLessThanOrEqual(l.height);
    }
  });

  it('plain is the picture alone; postcard adds a cream border with a caption band; film a dark border', () => {
    expect(postcardLayout(800, 600, 'plain')).toMatchObject({ width: 800, height: 600, caption: null, border: null });
    const card = postcardLayout(800, 600, 'postcard');
    expect(card.border).toBe('#f3e6c8');
    expect(card.height - card.photo.y - card.photo.h).toBeGreaterThan(card.photo.y);
    expect(card.caption!.y).toBeGreaterThan(card.photo.y + card.photo.h);
    expect(postcardLayout(800, 600, 'film').border).toBe('#17120f');
  });

  it('cleans captions and names files after the place', () => {
    expect(defaultCaption('Standing Wave Ranch')).toBe('Greetings from Standing Wave Ranch');
    expect(cleanCaption('   ', 'fallback')).toBe('fallback');
    expect(cleanCaption('  two   spaces ', 'x')).toBe('two spaces');
    expect(cleanCaption('a'.repeat(80), 'x')).toHaveLength(CAPTION_MAX);
    expect(photoFileName('Redshift Badlands', 3)).toBe('giddy-up-galaxy-redshift-badlands-03.png');
  });
});

describe('GUG-067 photo mode panel', () => {
  function setup() {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AA');
    const source = document.createElement('canvas');
    source.width = 640;
    source.height = 360;
    const download = vi.fn();
    const onClose = vi.fn();
    const onHud = vi.fn();
    render(
      <PhotoMode
        locationName="Standing Wave Ranch"
        hudHidden={true}
        onHudHiddenChange={onHud}
        getCanvas={() => source}
        onClose={onClose}
        download={download}
      />,
    );
    return { download, onClose, onHud };
  }

  it('captures a numbered PNG named after the place and reports its size', () => {
    const { download } = setup();
    fireEvent.click(screen.getByTestId('photo-capture-btn'));
    expect(download).toHaveBeenCalledWith('data:image/png;base64,AA', 'giddy-up-galaxy-standing-wave-ranch-01.png');
    expect(screen.getByTestId('photo-status').textContent).toMatch(/Saved giddy-up-galaxy-standing-wave-ranch-01\.png \(\d+ × \d+\)/);
    fireEvent.click(screen.getByTestId('photo-capture-btn'));
    expect(download).toHaveBeenLastCalledWith(expect.any(String), 'giddy-up-galaxy-standing-wave-ranch-02.png');
  });

  it('focuses Capture, toggles the HUD, offers guides and frames, and closes on Esc', () => {
    const { onClose, onHud } = setup();
    expect(document.activeElement).toBe(screen.getByTestId('photo-capture-btn'));
    fireEvent.click(screen.getByTestId('photo-hide-hud'));
    expect(onHud).toHaveBeenCalledWith(false);
    fireEvent.change(screen.getByTestId('photo-guides-select'), { target: { value: 'center' } });
    expect(screen.getByTestId('photo-guides').getAttribute('data-guides')).toBe('center');
    fireEvent.change(screen.getByTestId('photo-style-select'), { target: { value: 'plain' } });
    expect(screen.queryByTestId('photo-caption')).toBeNull();
    expect(screen.queryByTestId('photo-frame-preview')).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('says so when the view is not ready', () => {
    const download = vi.fn();
    render(<PhotoMode locationName="X" hudHidden onHudHiddenChange={vi.fn()} getCanvas={() => null} onClose={vi.fn()} download={download} />);
    fireEvent.click(screen.getByTestId('photo-capture-btn'));
    expect(download).not.toHaveBeenCalled();
    expect(screen.getByTestId('photo-status').textContent).toContain('isn’t ready');
  });
});

describe('GUG-067 no save change', () => {
  it('photo mode freezes the world without the pause checkpoint', () => {
    const setPaused = vi.fn();
    const ref = { current: { setPaused } as unknown as GameBridge } as MutableRefObject<GameBridge | null>;
    const { result } = renderHook(() =>
      useModalController({ playing: true, bridgeRef: ref, onToggleCamera: vi.fn(), getLocation: () => 'ranch' }),
    );
    act(() => result.current.openModal({ type: 'photo' }));
    expect(setPaused).toHaveBeenLastCalledWith(true, { checkpoint: false });
    act(() => result.current.openModal({ type: 'pause' }));
    expect(setPaused).toHaveBeenLastCalledWith(true);
    act(() => result.current.closeModal());
    expect(setPaused).toHaveBeenLastCalledWith(false);
  });
});
