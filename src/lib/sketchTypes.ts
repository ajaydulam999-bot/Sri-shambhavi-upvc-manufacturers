export type SketchTool =
  | 'pen'
  | 'line'
  | 'rect'
  | 'glass'
  | 'board'
  | 'arrow'
  | 'text'
  | 'eraser';

export type SketchShape =
  | { t: 'p'; d: number[]; c: string; w: number }
  | { t: 'l'; x1: number; y1: number; x2: number; y2: number; c: string; w: number }
  | {
      t: 'r';
      x: number;
      y: number;
      w: number;
      h: number;
      c: string;
      fill?: 'none' | 'glass' | 'board' | 'fixed';
    }
  | { t: 'a'; x1: number; y1: number; x2: number; y2: number; c: string }
  | { t: 'x'; x: number; y: number; s: string; c: string };

export const MAX_SKETCH_JSON_LEN = 28000;

export const SKETCH_COLORS = [
  { id: 'navy', label: 'Navy', hex: '#003371' },
  { id: 'ink', label: 'Black', hex: '#0F172A' },
  { id: 'red', label: 'Red', hex: '#B91C1C' },
  { id: 'green', label: 'Green', hex: '#047857' },
] as const;

export const SKETCH_LABEL_PRESETS = [
  'FIXED',
  'SLIDE',
  'BOARD',
  'GLASS',
  'OPEN',
  'MESH',
  'EXHAUST',
  'DOOR',
] as const;

function clampCoord(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n * 10) / 10));
}

function safeColor(val: unknown): string {
  if (typeof val !== 'string') return '#003371';
  const trimmed = val.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  return '#003371';
}

export function parseCustomSketch(raw: string | undefined | null): SketchShape[] {
  if (!raw || typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw) as { v?: number; s?: unknown };
    if (!parsed || !Array.isArray(parsed.s)) return [];
    const shapes: SketchShape[] = [];
    for (const item of parsed.s) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const t = rec.t;
      if (t === 'p' && Array.isArray(rec.d) && rec.d.length >= 4) {
        const coords: number[] = [];
        for (let i = 0; i < Math.min(rec.d.length, 800); i++) {
          coords.push(clampCoord(rec.d[i]));
        }
        if (coords.length % 2 === 1) coords.pop();
        if (coords.length >= 4) {
          shapes.push({
            t: 'p',
            d: coords,
            c: safeColor(rec.c),
            w: Math.max(0.6, Math.min(4, Number(rec.w) || 1.4)),
          });
        }
      } else if (t === 'l') {
        shapes.push({
          t: 'l',
          x1: clampCoord(rec.x1),
          y1: clampCoord(rec.y1),
          x2: clampCoord(rec.x2),
          y2: clampCoord(rec.y2),
          c: safeColor(rec.c),
          w: Math.max(0.6, Math.min(4, Number(rec.w) || 1.5)),
        });
      } else if (t === 'r') {
        const fillRaw = rec.fill;
        const fill =
          fillRaw === 'glass' || fillRaw === 'board' || fillRaw === 'fixed'
            ? fillRaw
            : 'none';
        shapes.push({
          t: 'r',
          x: clampCoord(rec.x),
          y: clampCoord(rec.y),
          w: clampCoord(rec.w),
          h: clampCoord(rec.h),
          c: safeColor(rec.c),
          fill,
        });
      } else if (t === 'a') {
        shapes.push({
          t: 'a',
          x1: clampCoord(rec.x1),
          y1: clampCoord(rec.y1),
          x2: clampCoord(rec.x2),
          y2: clampCoord(rec.y2),
          c: safeColor(rec.c),
        });
      } else if (t === 'x' && typeof rec.s === 'string' && rec.s.trim()) {
        shapes.push({
          t: 'x',
          x: clampCoord(rec.x),
          y: clampCoord(rec.y),
          s: rec.s.trim().slice(0, 28),
          c: safeColor(rec.c),
        });
      }
      if (shapes.length >= 250) break;
    }
    return shapes;
  } catch {
    return [];
  }
}

export type CustomSketchMode = '3d' | '2d' | 'photo';

export function parseCustomSketchMode(raw: string | undefined | null): CustomSketchMode {
  if (!raw || typeof raw !== 'string') return '3d';
  try {
    const parsed = JSON.parse(raw) as { m?: unknown };
    if (parsed?.m === '2d') return '2d';
    if (parsed?.m === 'photo') return 'photo';
    return '3d';
  } catch {
    return '3d';
  }
}

export function parseCustomSketchPhoto(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as { img?: unknown };
    if (typeof parsed?.img !== 'string') return null;
    const img = parsed.img.trim();
    if (!/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(img)) return null;
    if (img.length > MAX_SKETCH_JSON_LEN - 100) return null;
    return img;
  } catch {
    return null;
  }
}

export function compressPhotoForQuote(
  img: HTMLImageElement,
  maxChars = MAX_SKETCH_JSON_LEN - 1200
): string | null {
  const natW = img.naturalWidth || 600;
  const natH = img.naturalHeight || 400;
  const attempts: { maxSide: number; quality: number }[] = [
    { maxSide: 520, quality: 0.68 },
    { maxSide: 440, quality: 0.58 },
    { maxSide: 380, quality: 0.48 },
    { maxSide: 320, quality: 0.40 },
    { maxSide: 260, quality: 0.34 },
  ];
  for (const { maxSide, quality } of attempts) {
    const scale = Math.min(1, maxSide / Math.max(natW, natH));
    const cw = Math.max(1, Math.round(natW * scale));
    const ch = Math.max(1, Math.round(natH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, 0, 0, cw, ch);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= maxChars) return dataUrl;
  }
  return null;
}

export function serializeCustomSketch(
  shapes: SketchShape[],
  mode: CustomSketchMode = '3d',
  photoDataUrl?: string | null
): string {
  const safePhoto =
    typeof photoDataUrl === 'string' &&
    /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(photoDataUrl)
      ? photoDataUrl
      : undefined;

  if (mode === 'photo' && safePhoto) {
    const full = JSON.stringify({ v: 1, m: 'photo', img: safePhoto, s: shapes });
    if (full.length <= MAX_SKETCH_JSON_LEN) return full;
    // If strokes push it over limit, save just the photo cleanly
    return JSON.stringify({ v: 1, m: 'photo', img: safePhoto, s: [] });
  }

  if (shapes.length === 0 && !safePhoto) return '';
  if (safePhoto) {
    const withPhoto = JSON.stringify({ v: 1, m: mode, img: safePhoto, s: shapes });
    if (withPhoto.length <= MAX_SKETCH_JSON_LEN) return withPhoto;
  }
  if (shapes.length === 0) return '';
  return JSON.stringify({ v: 1, m: mode, s: shapes });
}

export interface SketchTemplate {
  id: string;
  label: string;
  shapes: SketchShape[];
}

export const SKETCH_TEMPLATES: SketchTemplate[] = [
  {
    id: 'half-fixed-half-board',
    label: 'Half Fixed + Half Board',
    shapes: [
      { t: 'r', x: 0, y: 0, w: 50, h: 100, c: '#003371', fill: 'glass' },
      { t: 'x', x: 25, y: 50, s: 'FIXED GLASS', c: '#003371' },
      { t: 'r', x: 50, y: 0, w: 50, h: 100, c: '#003371', fill: 'board' },
      { t: 'x', x: 75, y: 50, s: 'BOARD', c: '#0F172A' },
    ],
  },
  {
    id: 'fixed-mid-window-board',
    label: 'Fixed / Window / Board',
    shapes: [
      { t: 'r', x: 0, y: 0, w: 30, h: 100, c: '#003371', fill: 'glass' },
      { t: 'x', x: 15, y: 50, s: 'FIXED', c: '#003371' },
      { t: 'r', x: 30, y: 0, w: 40, h: 100, c: '#003371', fill: 'glass' },
      { t: 'l', x1: 50, y1: 0, x2: 50, y2: 100, c: '#003371', w: 1.4 },
      { t: 'a', x1: 35, y1: 56, x2: 47, y2: 56, c: '#003371' },
      { t: 'a', x1: 65, y1: 56, x2: 53, y2: 56, c: '#003371' },
      { t: 'x', x: 50, y: 42, s: 'SLIDE', c: '#003371' },
      { t: 'r', x: 70, y: 0, w: 30, h: 100, c: '#003371', fill: 'board' },
      { t: 'x', x: 85, y: 50, s: 'BOARD', c: '#0F172A' },
    ],
  },
  {
    id: 'top-fixed-mid-win-bot-board',
    label: 'Top Fixed · Mid Win · Board',
    shapes: [
      { t: 'r', x: 0, y: 0, w: 100, h: 24, c: '#003371', fill: 'glass' },
      { t: 'x', x: 50, y: 12, s: 'TOP FIXED', c: '#003371' },
      { t: 'r', x: 0, y: 24, w: 100, h: 46, c: '#003371', fill: 'glass' },
      { t: 'l', x1: 50, y1: 24, x2: 50, y2: 70, c: '#003371', w: 1.4 },
      { t: 'a', x1: 18, y1: 47, x2: 40, y2: 47, c: '#003371' },
      { t: 'a', x1: 82, y1: 47, x2: 60, y2: 47, c: '#003371' },
      { t: 'r', x: 0, y: 70, w: 100, h: 30, c: '#003371', fill: 'board' },
      { t: 'x', x: 50, y: 85, s: 'SOLID BOARD', c: '#0F172A' },
    ],
  },
  {
    id: 'three-zone-custom',
    label: '3-Zone Partition',
    shapes: [
      { t: 'r', x: 0, y: 0, w: 33.3, h: 100, c: '#003371', fill: 'glass' },
      { t: 'r', x: 33.3, y: 0, w: 33.4, h: 100, c: '#003371', fill: 'glass' },
      { t: 'r', x: 66.7, y: 0, w: 33.3, h: 100, c: '#003371', fill: 'glass' },
      { t: 'x', x: 16.6, y: 50, s: 'FIXED', c: '#003371' },
      { t: 'x', x: 50, y: 50, s: 'OPEN', c: '#003371' },
      { t: 'x', x: 83.3, y: 50, s: 'FIXED', c: '#003371' },
    ],
  },
];
