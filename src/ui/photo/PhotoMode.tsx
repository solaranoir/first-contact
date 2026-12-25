import React, { useEffect, useRef, useState } from 'react';
import {
  CAPTION_MAX,
  GUIDE_LABELS,
  GUIDE_STYLES,
  POSTCARD_LABELS,
  POSTCARD_STYLES,
  cleanCaption,
  composePostcard,
  defaultCaption,
  photoFileName,
  postcardLayout,
  type GuideStyle,
  type PostcardStyle,
} from './postcard.ts';

interface PhotoModeProps {
  locationName: string;
  hudHidden: boolean;
  onHudHiddenChange: (hidden: boolean) => void;
  /** The game's canvas, or null if it isn't there. */
  getCanvas: () => HTMLCanvasElement | null;
  onClose: () => void;
  /** Saves the picture; replaceable in tests. */
  download?: (url: string, fileName: string) => void;
}

function browserDownload(url: string, fileName: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * GUG-067: photo mode. The world is frozen (without saving), the HUD can be hidden, guides help
 * frame the shot, and Capture saves the picture as a PNG, optionally as a postcard with a caption.
 * The guides and this toolbar are never in the picture. Nothing here changes the save.
 */
export const PhotoMode: React.FC<PhotoModeProps> = ({
  locationName,
  hudHidden,
  onHudHiddenChange,
  getCanvas,
  onClose,
  download = browserDownload,
}) => {
  const [guides, setGuides] = useState<GuideStyle>('thirds');
  const [style, setStyle] = useState<PostcardStyle>('postcard');
  const fallback = defaultCaption(locationName);
  const [caption, setCaption] = useState(fallback);
  const [frame, setFrame] = useState(1);
  const [status, setStatus] = useState('');
  const captureRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<Element | null>(null);

  useEffect(() => {
    returnFocus.current = document.activeElement;
    captureRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      (returnFocus.current as HTMLElement | null)?.focus?.();
    };
  }, [onClose]);

  const capture = () => {
    const source = getCanvas();
    if (!source) {
      setStatus('The view isn’t ready yet. Try again in a moment.');
      return;
    }
    try {
      const picture = composePostcard(source, style, cleanCaption(caption, fallback), frame);
      const name = photoFileName(locationName, frame);
      download(picture.toDataURL('image/png'), name);
      const layout = postcardLayout(source.width, source.height, style);
      setStatus(`Saved ${name} (${layout.width} × ${layout.height}).`);
      setFrame((n) => n + 1);
    } catch {
      setStatus('This browser couldn’t save the picture.');
    }
  };

  return (
    <div className="photo-mode" data-testid="photo-mode" role="dialog" aria-modal="true" aria-label="Photo mode">
      {/* Composition aids over the frozen world; never part of the picture. */}
      <div className={`photo-guides photo-guides-${guides}`} aria-hidden="true" data-testid="photo-guides" data-guides={guides} />
      {style !== 'plain' && (
        <div className={`photo-frame-preview photo-frame-${style}`} aria-hidden="true" data-testid="photo-frame-preview">
          {style === 'postcard' && <span className="photo-frame-caption">{cleanCaption(caption, fallback)}</span>}
        </div>
      )}

      <div className="photo-toolbar" role="group" aria-label="Photo controls">
        <label className="photo-control">
          <input
            type="checkbox"
            checked={hudHidden}
            onChange={(e) => onHudHiddenChange(e.target.checked)}
            data-testid="photo-hide-hud"
          />
          Hide HUD
        </label>
        <label className="photo-control">
          Guides
          <select value={guides} onChange={(e) => setGuides(e.target.value as GuideStyle)} data-testid="photo-guides-select">
            {GUIDE_STYLES.map((g) => (
              <option key={g} value={g}>
                {GUIDE_LABELS[g]}
              </option>
            ))}
          </select>
        </label>
        <label className="photo-control">
          Frame
          <select value={style} onChange={(e) => setStyle(e.target.value as PostcardStyle)} data-testid="photo-style-select">
            {POSTCARD_STYLES.map((s) => (
              <option key={s} value={s}>
                {POSTCARD_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        {style !== 'plain' && (
          <label className="photo-control">
            Caption
            <input
              type="text"
              value={caption}
              maxLength={CAPTION_MAX}
              onChange={(e) => setCaption(e.target.value)}
              data-testid="photo-caption"
            />
          </label>
        )}
        <button ref={captureRef} type="button" className="btn btn-solar btn-sm" onClick={capture} data-testid="photo-capture-btn">
          Capture
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} data-testid="photo-close-btn">
          Done (Esc)
        </button>
        <p className="photo-status" role="status" aria-live="polite" data-testid="photo-status">
          {status}
        </p>
      </div>
    </div>
  );
};
