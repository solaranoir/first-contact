/**
 * GUG-067: photo mode's postcard composition. Pure layout plus a canvas drawing step, so the
 * framing can be tested without a browser. Nothing here touches the save.
 */

export type PostcardStyle = 'plain' | 'postcard' | 'film';
export const POSTCARD_STYLES: readonly PostcardStyle[] = ['plain', 'postcard', 'film'];
export const POSTCARD_LABELS: Readonly<Record<PostcardStyle, string>> = {
  plain: 'Plain (no border)',
  postcard: 'Postcard (cream border and caption)',
  film: 'Film (dark border with a frame number)',
};

export type GuideStyle = 'none' | 'thirds' | 'center';
export const GUIDE_STYLES: readonly GuideStyle[] = ['none', 'thirds', 'center'];
export const GUIDE_LABELS: Readonly<Record<GuideStyle, string>> = {
  none: 'None',
  thirds: 'Rule of thirds',
  center: 'Centre cross',
};

export const CAPTION_MAX = 48;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PostcardLayout {
  width: number;
  height: number;
  /** Where the game picture goes. */
  photo: Rect;
  /** Caption baseline and size, or null for none. */
  caption: { x: number; y: number; size: number } | null;
  border: string | null;
  ink: string;
}

/** Fits the picture into the chosen frame. The picture is never cropped or stretched. */
export function postcardLayout(photoW: number, photoH: number, style: PostcardStyle): PostcardLayout {
  if (style === 'plain') {
    return { width: photoW, height: photoH, photo: { x: 0, y: 0, w: photoW, h: photoH }, caption: null, border: null, ink: '#2b1d14' };
  }
  const pad = Math.round(Math.min(photoW, photoH) * 0.05);
  const band = style === 'postcard' ? Math.round(photoH * 0.14) : pad;
  const width = photoW + pad * 2;
  const height = photoH + pad + band;
  const size = Math.max(12, Math.round((style === 'postcard' ? band : pad) * 0.42));
  return {
    width,
    height,
    photo: { x: pad, y: pad, w: photoW, h: photoH },
    caption: { x: style === 'postcard' ? width / 2 : pad, y: pad + photoH + (style === 'postcard' ? band * 0.62 : pad * 0.72), size },
    border: style === 'postcard' ? '#f3e6c8' : '#17120f',
    ink: style === 'postcard' ? '#5a3a22' : '#e8d9b8',
  };
}

/** The default caption for a place. */
export function defaultCaption(locationName: string): string {
  return `Greetings from ${locationName}`;
}

/** Trims and limits a caption; an empty one falls back to the default. */
export function cleanCaption(text: string, fallback: string): string {
  const trimmed = text.replace(/\s+/g, ' ').trim().slice(0, CAPTION_MAX);
  return trimmed || fallback;
}

/** Draws the picture into the frame on a new canvas. */
export function composePostcard(
  source: HTMLCanvasElement,
  style: PostcardStyle,
  caption: string,
  frameNumber: number,
): HTMLCanvasElement {
  const layout = postcardLayout(source.width, source.height, style);
  const out = document.createElement('canvas');
  out.width = layout.width;
  out.height = layout.height;
  const ctx = out.getContext('2d');
  if (!ctx) return out;
  if (layout.border) {
    ctx.fillStyle = layout.border;
    ctx.fillRect(0, 0, layout.width, layout.height);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, layout.photo.x, layout.photo.y, layout.photo.w, layout.photo.h);
  if (layout.caption) {
    ctx.fillStyle = layout.ink;
    ctx.font = `${style === 'postcard' ? 'italic ' : ''}${layout.caption.size}px Arvo, Georgia, serif`;
    ctx.textAlign = style === 'postcard' ? 'center' : 'left';
    const text = style === 'film' ? `${String(frameNumber).padStart(2, '0')}  ·  ${caption}` : caption;
    ctx.fillText(text, layout.caption.x, layout.caption.y);
  }
  return out;
}

/** A file name for the picture: the place, kebab-case. */
export function photoFileName(locationName: string, frameNumber: number): string {
  const slug = locationName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `giddy-up-galaxy-${slug}-${String(frameNumber).padStart(2, '0')}.png`;
}
