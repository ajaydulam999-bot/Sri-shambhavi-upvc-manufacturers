import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Eraser,
  Grid,
  Layers,
  Minus,
  PenTool,
  Redo2,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  getFrameMeta,
  getGlassMeta,
  toDisplayValue,
  type DisplayUnit,
  type FrameColor,
  type GlassType,
} from '../types';
import {
  MAX_SKETCH_JSON_LEN,
  SKETCH_COLORS,
  SKETCH_LABEL_PRESETS,
  SKETCH_TEMPLATES,
  compressPhotoForQuote,
  parseCustomSketch,
  parseCustomSketchMode,
  parseCustomSketchPhoto,
  serializeCustomSketch,
  type CustomSketchMode,
  type SketchShape,
  type SketchTool,
} from '../lib/sketchTypes';
import {
  autoPerfectSketch,
  detectPaperSketchShapes,
  recognizeRoughStroke,
} from '../lib/sketchSmartSnap';
import { WindowDesignSVG } from './WindowDesignSVG';

interface CustomSketchPadModalProps {
  open: boolean;
  initialSketch?: string;
  widthMm: number;
  heightMm: number;
  displayUnit: DisplayUnit;
  frameColor: FrameColor;
  glassType: GlassType;
  code: string;
  onClose: () => void;
  onSave: (sketchJson: string) => void;
}

const TOOL_BUTTONS: { id: SketchTool; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'pen', label: 'Pen', icon: PenTool },
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'glass', label: 'Glass', icon: Square },
  { id: 'board', label: 'Board', icon: Layers },
  { id: 'rect', label: 'Box', icon: Square },
  { id: 'arrow', label: 'Arrow', icon: ArrowRight },
  { id: 'text', label: 'Label', icon: Type },
  { id: 'eraser', label: 'Erase', icon: Eraser },
];

export const CustomSketchPadModal: React.FC<CustomSketchPadModalProps> = ({
  open,
  initialSketch,
  widthMm,
  heightMm,
  displayUnit,
  frameColor,
  glassType,
  code,
  onClose,
  onSave,
}) => {
  const [shapes, setShapes] = useState<SketchShape[]>(() => parseCustomSketch(initialSketch));
  const [redoStack, setRedoStack] = useState<SketchShape[][]>([]);
  const [history, setHistory] = useState<SketchShape[][]>([]);
  const [tool, setTool] = useState<SketchTool>('line');
  const [color, setColor] = useState<string>('#003371');
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [labelText, setLabelText] = useState<string>('FIXED');
  const [previewShape, setPreviewShape] = useState<SketchShape | null>(null);
  const [notice, setNotice] = useState<string>('');
  const [noticeTone, setNoticeTone] = useState<'info' | 'warn'>('warn');
  const initialMode = parseCustomSketchMode(initialSketch);
  const initialPhoto = parseCustomSketchPhoto(initialSketch);
  const [viewMode, setViewMode] = useState<'draw' | '3d' | 'photo'>(() =>
    initialMode === 'photo' && initialPhoto ? 'photo' : 'draw'
  );
  const [renderStyle, setRenderStyle] = useState<CustomSketchMode>(() => initialMode);
  const [smartSnap, setSmartSnap] = useState<boolean>(true);
  const [bgPhotoUrl, setBgPhotoUrl] = useState<string | null>(() => initialPhoto);
  const [quotePhotoUrl, setQuotePhotoUrl] = useState<string | null>(() => initialPhoto);
  const [bgPhotoOpacity, setBgPhotoOpacity] = useState<number>(0.38);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const penPointsRef = useRef<number[]>([]);

  const frame = getFrameMeta(frameColor);
  const glass = getGlassMeta(glassType);

  // Match the real window aspect ratio smoothly within comfortable bounds
  const { vbW, vbH } = useMemo(() => {
    const safeW = Math.max(250, widthMm || 1800);
    const safeH = Math.max(250, heightMm || 1500);
    const aspect = safeW / safeH;
    let w = 420;
    let h = w / aspect;
    if (h > 300) {
      h = 300;
      w = h * aspect;
    }
    if (h < 150) {
      h = 150;
      w = Math.min(520, h * aspect);
    }
    if (w < 190) {
      w = 190;
    }
    return { vbW: Math.round(w), vbH: Math.round(h) };
  }, [widthMm, heightMm]);

  const pad = 16;
  const innerW = vbW - pad * 2;
  const innerH = vbH - pad * 2;

  const toNormPoint = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const sx = ((clientX - rect.left) / rect.width) * vbW;
    const sy = ((clientY - rect.top) / rect.height) * vbH;
    const nx = ((sx - pad) / innerW) * 100;
    const ny = ((sy - pad) / innerH) * 100;
    const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v * 10) / 10));
    return { x: clamp(nx), y: clamp(ny) };
  };

  const snapIfGrid = (pt: { x: number; y: number }): { x: number; y: number } => {
    if (!showGrid || tool === 'pen') return pt;
    const step = 5;
    return {
      x: Math.max(0, Math.min(100, Math.round(pt.x / step) * step)),
      y: Math.max(0, Math.min(100, Math.round(pt.y / step) * step)),
    };
  };

  const commitShapes = (next: SketchShape[], successMsg?: string) => {
    const serialized = serializeCustomSketch(next);
    if (serialized.length > MAX_SKETCH_JSON_LEN) {
      setNoticeTone('warn');
      setNotice('Sketch is full — erase a few strokes or undo before adding more.');
      return false;
    }
    setNotice(successMsg || '');
    setNoticeTone(successMsg ? 'info' : 'warn');
    setHistory((h) => [...h.slice(-29), shapes]);
    setRedoStack([]);
    setShapes(next);
    return true;
  };

  const eraseAt = (pt: { x: number; y: number }) => {
    const hitIdx = [...shapes].reverse().findIndex((sh) => {
      if (sh.t === 'r') {
        const inside =
          pt.x >= sh.x - 2 && pt.x <= sh.x + sh.w + 2 && pt.y >= sh.y - 2 && pt.y <= sh.y + sh.h + 2;
        return inside;
      }
      if (sh.t === 'x') {
        return Math.abs(pt.x - sh.x) < 11 && Math.abs(pt.y - sh.y) < 6;
      }
      if (sh.t === 'l' || sh.t === 'a') {
        const dx = sh.x2 - sh.x1;
        const dy = sh.y2 - sh.y1;
        const lenSq = dx * dx + dy * dy;
        const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((pt.x - sh.x1) * dx + (pt.y - sh.y1) * dy) / lenSq));
        const px = sh.x1 + t * dx;
        const py = sh.y1 + t * dy;
        return Math.hypot(pt.x - px, pt.y - py) < 5;
      }
      if (sh.t === 'p') {
        for (let i = 0; i < sh.d.length - 1; i += 2) {
          if (Math.hypot(pt.x - sh.d[i], pt.y - sh.d[i + 1]) < 5) return true;
        }
      }
      return false;
    });
    if (hitIdx >= 0) {
      const actualIdx = shapes.length - 1 - hitIdx;
      commitShapes(shapes.filter((_, idx) => idx !== actualIdx));
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const raw = toNormPoint(e.clientX, e.clientY);
    if (!raw) return;

    if (tool === 'eraser') {
      eraseAt(raw);
      return;
    }

    if (tool === 'text') {
      const trimmed = labelText.trim().slice(0, 28);
      if (!trimmed) {
        setNoticeTone('warn');
        setNotice('Enter or tap a label word first (for example FIXED or BOARD).');
        return;
      }
      const pt = snapIfGrid(raw);
      commitShapes([...shapes, { t: 'x', x: pt.x, y: pt.y, s: trimmed.toUpperCase(), c: color }]);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = snapIfGrid(raw);
    dragStartRef.current = pt;

    if (tool === 'pen') {
      penPointsRef.current = [raw.x, raw.y];
      setPreviewShape({ t: 'p', d: [raw.x, raw.y, raw.x, raw.y], c: color, w: 1.5 });
    } else if (tool === 'line') {
      setPreviewShape({ t: 'l', x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y, c: color, w: 1.6 });
    } else if (tool === 'arrow') {
      setPreviewShape({ t: 'a', x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y, c: color });
    } else if (tool === 'rect' || tool === 'glass' || tool === 'board') {
      setPreviewShape({
        t: 'r',
        x: pt.x,
        y: pt.y,
        w: 0,
        h: 0,
        c: color,
        fill: tool === 'glass' ? 'glass' : tool === 'board' ? 'board' : 'none',
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const raw = toNormPoint(e.clientX, e.clientY);
    if (!raw) return;

    if (tool === 'pen') {
      const pts = penPointsRef.current;
      const lastX = pts[pts.length - 2] ?? start.x;
      const lastY = pts[pts.length - 1] ?? start.y;
      if (Math.hypot(raw.x - lastX, raw.y - lastY) >= 1.4 && pts.length < 360) {
        pts.push(raw.x, raw.y);
        setPreviewShape({ t: 'p', d: [...pts], c: color, w: 1.5 });
      }
      return;
    }

    let pt = snapIfGrid(raw);
    if (tool === 'line' || tool === 'arrow') {
      // Auto-straighten lines near horizontal or vertical
      if (Math.abs(pt.y - start.y) < 3.5) pt = { x: pt.x, y: start.y };
      else if (Math.abs(pt.x - start.x) < 3.5) pt = { x: start.x, y: pt.y };

      if (tool === 'line') {
        setPreviewShape({ t: 'l', x1: start.x, y1: start.y, x2: pt.x, y2: pt.y, c: color, w: 1.6 });
      } else {
        setPreviewShape({ t: 'a', x1: start.x, y1: start.y, x2: pt.x, y2: pt.y, c: color });
      }
    } else if (tool === 'rect' || tool === 'glass' || tool === 'board') {
      const x = Math.min(start.x, pt.x);
      const y = Math.min(start.y, pt.y);
      const w = Math.abs(pt.x - start.x);
      const h = Math.abs(pt.y - start.y);
      setPreviewShape({
        t: 'r',
        x,
        y,
        w,
        h,
        c: color,
        fill: tool === 'glass' ? 'glass' : tool === 'board' ? 'board' : 'none',
      });
    }
  };

  const handlePointerUp = () => {
    if (!dragStartRef.current) return;
    dragStartRef.current = null;

    if (previewShape) {
      let nextShape: SketchShape = previewShape;
      let valid = false;

      if (previewShape.t === 'p' && previewShape.d.length >= 4) {
        valid = true;
        if (smartSnap && penPointsRef.current.length >= 4) {
          nextShape = recognizeRoughStroke(penPointsRef.current, color, 1.6);
        }
      } else if (
        (previewShape.t === 'l' || previewShape.t === 'a') &&
        Math.hypot(previewShape.x2 - previewShape.x1, previewShape.y2 - previewShape.y1) >= 2.5
      ) {
        valid = true;
      } else if (previewShape.t === 'r' && previewShape.w >= 3 && previewShape.h >= 3) {
        valid = true;
      }

      if (valid) {
        const snappedNotice =
          previewShape.t === 'p' && nextShape.t !== 'p'
            ? nextShape.t === 'r'
              ? 'Rough loop snapped into a crisp glass panel.'
              : 'Rough stroke straightened automatically.'
            : undefined;
        commitShapes([...shapes, nextShape], snappedNotice);
      }
    }
    penPointsRef.current = [];
    setPreviewShape(null);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setRedoStack((r) => [...r, shapes]);
    setShapes(prev);
    setNotice('');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setHistory((h) => [...h, shapes]);
    setShapes(next);
    setNotice('');
  };

  const handleApplyTemplate = (tplShapes: SketchShape[]) => {
    commitShapes(tplShapes.map((s) => ({ ...s })));
  };

  const clearLocalPhoto = () => {
    setBgPhotoUrl(null);
    setQuotePhotoUrl(null);
    bgImgRef.current = null;
    if (viewMode === 'photo') setViewMode('draw');
    if (renderStyle === 'photo') setRenderStyle('3d');
  };

  const handleClose = () => {
    clearLocalPhoto();
    onClose();
  };

  const handleAutoPerfect = () => {
    if (shapes.length === 0) return;
    const perfected = autoPerfectSketch(shapes);
    commitShapes(perfected, 'Straightened & aligned into clean CAD design.');
  };

  const runPhotoTrace = (img: HTMLImageElement) => {
    try {
      const result = detectPaperSketchShapes(img);
      if (result.shapes.length > 0) {
        commitShapes(
          result.shapes,
          `Detected ${result.panelCount} panel${result.panelCount === 1 ? '' : 's'}${
            result.boardCount > 0 ? ` (${result.boardCount} board)` : ''
          } from photo — adjust freely or tap 3D Design.`
        );
      } else {
        setNoticeTone('warn');
        setNotice('Photo loaded as tracing guide — trace over your lines with Line, Glass, or Board.');
      }
    } catch {
      setNoticeTone('warn');
      setNotice('Photo loaded as tracing guide — trace over your lines with Line, Glass, or Board.');
    }
  };

  const handleImportPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onerror = () => {
      setNoticeTone('warn');
      setNotice('Could not read the selected image. Please try another photo.');
    };
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) return;
      const img = new Image();
      img.onerror = () => {
        setNoticeTone('warn');
        setNotice('Unsupported image format. Please choose a JPG, PNG, or WebP photo.');
      };
      img.onload = () => {
        // Resize locally for smooth mobile tracing; never uploaded to Firestore
        const maxSide = 900;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const cw = Math.max(1, Math.round((img.naturalWidth || 600) * scale));
        const ch = Math.max(1, Math.round((img.naturalHeight || 400) * scale));
        let previewUrl = rawUrl;
        const off = document.createElement('canvas');
        off.width = cw;
        off.height = ch;
        const ctx = off.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, cw, ch);
          previewUrl = off.toDataURL('image/jpeg', 0.78);
        }
        const compactPhoto = compressPhotoForQuote(img);
        bgImgRef.current = img;
        setBgPhotoUrl(previewUrl);
        setQuotePhotoUrl(compactPhoto);
        // Show the exact imported photo inside the quote preview immediately so user can quote it directly or switch to 3D CAD
        setRenderStyle(compactPhoto ? 'photo' : '3d');
        setViewMode(compactPhoto ? 'photo' : 'draw');
        runPhotoTrace(img);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleRetracePhoto = () => {
    if (!bgImgRef.current) return;
    setViewMode('draw');
    runPhotoTrace(bgImgRef.current);
  };

  const handleSave = () => {
    if (renderStyle === 'photo' && quotePhotoUrl) {
      const json = serializeCustomSketch(shapes, 'photo', quotePhotoUrl);
      clearLocalPhoto();
      onSave(json);
      return;
    }
    const finalShapes = smartSnap ? autoPerfectSketch(shapes) : shapes;
    const json = serializeCustomSketch(
      finalShapes,
      renderStyle === 'photo' ? '3d' : renderStyle,
      quotePhotoUrl
    );
    if (!json) {
      setNoticeTone('warn');
      setNotice('Draw a layout, import a paper sketch, or tap a quick template before saving.');
      return;
    }
    clearLocalPhoto();
    onSave(json);
  };

  const displayedPreviewSketch = useMemo(() => {
    if (viewMode === 'photo' && quotePhotoUrl) {
      return serializeCustomSketch(shapes, 'photo', quotePhotoUrl);
    }
    return serializeCustomSketch(
      smartSnap ? autoPerfectSketch(shapes) : shapes,
      '3d',
      quotePhotoUrl
    );
  }, [shapes, smartSnap, viewMode, quotePhotoUrl]);

  if (!open) return null;

  const sx = (vx: number) => pad + (vx / 100) * innerW;
  const sy = (vy: number) => pad + (vy / 100) * innerH;

  const renderShape = (sh: SketchShape, key: string, isPreview = false) => {
    const op = isPreview ? 0.72 : 1;
    if (sh.t === 'r') {
      const fillVal =
        sh.fill === 'glass'
          ? 'url(#pad_glass)'
          : sh.fill === 'board'
          ? 'url(#pad_board)'
          : sh.fill === 'fixed'
          ? '#EFF6FF'
          : 'none';
      return (
        <rect
          key={key}
          x={sx(sh.x)}
          y={sy(sh.y)}
          width={Math.max(1, (sh.w / 100) * innerW)}
          height={Math.max(1, (sh.h / 100) * innerH)}
          fill={fillVal}
          stroke={sh.c}
          strokeWidth={2}
          opacity={op}
        />
      );
    }
    if (sh.t === 'l') {
      return (
        <line
          key={key}
          x1={sx(sh.x1)}
          y1={sy(sh.y1)}
          x2={sx(sh.x2)}
          y2={sy(sh.y2)}
          stroke={sh.c}
          strokeWidth={sh.w * 1.25}
          strokeLinecap="round"
          opacity={op}
        />
      );
    }
    if (sh.t === 'p') {
      const d: string[] = [];
      for (let i = 0; i < sh.d.length - 1; i += 2) {
        d.push(`${i === 0 ? 'M' : 'L'} ${sx(sh.d[i]).toFixed(1)} ${sy(sh.d[i + 1]).toFixed(1)}`);
      }
      return (
        <path
          key={key}
          d={d.join(' ')}
          fill="none"
          stroke={sh.c}
          strokeWidth={sh.w * 1.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={op}
        />
      );
    }
    if (sh.t === 'a') {
      const x1 = sx(sh.x1);
      const y1 = sy(sh.y1);
      const x2 = sx(sh.x2);
      const y2 = sy(sh.y2);
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const head = 9;
      return (
        <g key={key} opacity={op}>
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={sh.c} strokeWidth={2} strokeLinecap="round" />
          <polygon
            points={`${x2},${y2} ${x2 - head * Math.cos(ang - 0.45)},${y2 - head * Math.sin(ang - 0.45)} ${x2 - head * Math.cos(ang + 0.45)},${y2 - head * Math.sin(ang + 0.45)}`}
            fill={sh.c}
          />
        </g>
      );
    }
    if (sh.t === 'x') {
      return (
        <text
          key={key}
          x={sx(sh.x)}
          y={sy(sh.y) + 3.5}
          textAnchor="middle"
          fontSize={10.5}
          fontWeight="700"
          fill={sh.c}
          letterSpacing={0.4}
          opacity={op}
        >
          {sh.s}
        </text>
      );
    }
    return null;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Window Drawing Pad"
      onClick={handleClose}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImportPhoto}
        className="hidden"
      />
      <div
        className="bg-white rounded-xl w-full max-w-3xl max-h-[95vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#003371] text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold tracking-wide truncate">
              Custom Drawing Pad · {code}
            </h3>
            <p className="text-[11px] text-blue-100 truncate">
              Draw roughly or import a paper sketch ({toDisplayValue(widthMm, displayUnit)} × {toDisplayValue(heightMm, displayUnit)} {displayUnit}) — auto-straightens into crisp 3D CAD
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
            aria-label="Close drawing pad"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Starter Templates + Live 3D View Switch */}
        <div className="px-3 sm:px-4 py-2 bg-[#F7F9FC] border-b border-slate-200 flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap mr-1">
              Quick Start:
            </span>
            {SKETCH_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  handleApplyTemplate(tpl.shapes);
                  setViewMode('draw');
                }}
                className="px-2.5 py-1 text-[11px] font-medium text-[#003371] bg-white border border-slate-200 rounded-md hover:border-[#003371] hover:bg-[#003371]/[0.04] transition-colors whitespace-nowrap shrink-0"
              >
                {tpl.label}
              </button>
            ))}
          </div>
          <div className="inline-flex items-center p-0.5 bg-slate-200/80 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('draw')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'draw' ? 'bg-white text-[#003371] shadow-xs' : 'text-slate-600'
              }`}
            >
              Draw Pad
            </button>
            <button
              type="button"
              onClick={() => {
                setRenderStyle('3d');
                setViewMode('3d');
              }}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                viewMode === '3d' ? 'bg-[#003371] text-white shadow-xs' : 'text-slate-600'
              }`}
            >
              3D Design
            </button>
            {quotePhotoUrl && (
              <button
                type="button"
                onClick={() => {
                  setRenderStyle('photo');
                  setViewMode('photo');
                }}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'photo' ? 'bg-emerald-700 text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                Photo
              </button>
            )}
          </div>
        </div>

        {/* Drawing Tools Toolbar */}
        <div className="px-3 sm:px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-white">
          <div className="flex flex-wrap items-center gap-1">
            {TOOL_BUTTONS.map((tb) => {
              const Icon = tb.icon;
              const active = tool === tb.id;
              return (
                <button
                  key={tb.id}
                  type="button"
                  onClick={() => setTool(tb.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors ${
                    active
                      ? 'bg-[#003371] text-white border-[#003371]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tb.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {SKETCH_COLORS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => setColor(sc.hex)}
                title={sc.label}
                aria-label={`${sc.label} ink`}
                className={`w-6 h-6 rounded-full border-2 transition-transform ${
                  color === sc.hex ? 'border-[#B08E4D] scale-110' : 'border-slate-200'
                }`}
                style={{ backgroundColor: sc.hex }}
              />
            ))}
            <span className="h-4 w-px bg-slate-200 mx-0.5" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import paper sketch or downloaded image"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md border border-[#003371]/35 bg-[#003371]/[0.05] text-[#003371] hover:bg-[#003371]/[0.12] transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Photo</span>
            </button>
            <button
              type="button"
              onClick={handleAutoPerfect}
              disabled={shapes.length === 0}
              title="Straighten rough strokes and snap panels to exact proportions"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Auto-Perfect</span>
            </button>
            <button
              type="button"
              onClick={() => setSmartSnap((v) => !v)}
              title="Automatically straighten rough finger drawings"
              className={`px-2 py-1 text-[10px] font-bold rounded-md border transition-colors whitespace-nowrap ${
                smartSnap
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                  : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
              }`}
            >
              Smart Snap {smartSnap ? 'ON' : 'OFF'}
            </button>
            <span className="h-4 w-px bg-slate-200 mx-0.5" />
            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              title="Toggle snap grid"
              className={`p-1.5 rounded-md border ${
                showGrid
                  ? 'bg-[#003371]/[0.08] border-[#003371]/40 text-[#003371]'
                  : 'border-slate-200 text-slate-500'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              title="Undo"
              className="p-1.5 rounded-md border border-slate-200 text-slate-600 disabled:opacity-35 hover:bg-slate-50"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              title="Redo"
              className="p-1.5 rounded-md border border-slate-200 text-slate-600 disabled:opacity-35 hover:bg-slate-50"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => commitShapes([])}
              disabled={shapes.length === 0}
              title="Clear pad"
              className="p-1.5 rounded-md border border-slate-200 text-red-600 disabled:opacity-35 hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Local Paper Sketch Underlay Bar */}
        {bgPhotoUrl && (
          <div className="px-3 sm:px-4 py-1.5 bg-blue-50/80 border-b border-blue-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-[#003371] whitespace-nowrap">Paper Trace</span>
              <input
                type="range"
                min={0.1}
                max={0.85}
                step={0.05}
                value={bgPhotoOpacity}
                onChange={(e) => setBgPhotoOpacity(parseFloat(e.target.value))}
                aria-label="Paper photo tracing opacity"
                className="w-24 sm:w-32 accent-[#003371]"
              />
              <span className="text-slate-600 tabular-nums w-8">
                {Math.round(bgPhotoOpacity * 100)}%
              </span>
              <span className="hidden sm:inline text-slate-500">
                Stays on this device only
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleRetracePhoto}
                className="px-2 py-0.5 text-[10px] font-bold rounded border border-[#003371]/35 bg-white text-[#003371] hover:bg-blue-50"
              >
                Re-Trace
              </button>
              <button
                type="button"
                onClick={clearLocalPhoto}
                className="inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-bold rounded border border-slate-300 bg-white text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200"
              >
                <X className="w-3 h-3" />
                Remove
              </button>
            </div>
          </div>
        )}

        {/* Label Input Strip (shown when Label tool is active) */}
        {tool === 'text' && (
          <div className="px-3 sm:px-4 py-2 bg-amber-50/70 border-b border-amber-200 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={labelText}
              maxLength={28}
              onChange={(e) => setLabelText(e.target.value)}
              placeholder="Type label (e.g. BOARD, FIXED)"
              className="px-2.5 py-1 text-xs font-semibold bg-white border border-amber-300 rounded-md w-44 focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
            <div className="flex flex-wrap items-center gap-1">
              {SKETCH_LABEL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setLabelText(preset)}
                  className={`px-2 py-0.5 text-[10px] font-bold rounded border ${
                    labelText.toUpperCase() === preset
                      ? 'bg-[#003371] text-white border-[#003371]'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-amber-800">Tap inside the drawing frame to place</span>
          </div>
        )}

        {/* Drafting Canvas or Live 3D CAD View */}
        <div className="flex-1 overflow-auto blueprint-grid p-3 sm:p-5 flex items-center justify-center min-h-[260px]">
          {viewMode === '3d' || viewMode === 'photo' ? (
            <div className="w-full max-w-[460px] bg-white rounded-xl border border-slate-200 shadow-sm p-4">
              <WindowDesignSVG
                windowType="custom-sketch"
                widthMm={widthMm}
                heightMm={heightMm}
                displayUnit={displayUnit}
                frameColor={frameColor}
                glassType={glassType}
                customSketch={displayedPreviewSketch}
                showDimensions
              />
            </div>
          ) : (
            <svg
              ref={svgRef}
              viewBox={`0 0 ${vbW} ${vbH}`}
              className="w-full max-w-[540px] h-auto bg-white rounded-lg shadow-sm border border-slate-300 touch-none select-none cursor-crosshair"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <defs>
                <linearGradient id="pad_glass" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={glass.fillTop} />
                  <stop offset="100%" stopColor={glass.fillBottom} />
                </linearGradient>
                <pattern id="pad_board" width="8" height="8" patternUnits="userSpaceOnUse">
                  <rect width="8" height="8" fill="#E2E8F0" />
                  <path d="M 0 8 L 8 0 M -2 2 L 2 -2 M 6 10 L 10 6" stroke="#94A3B8" strokeWidth="1" opacity="0.7" />
                </pattern>
              </defs>

              {/* Outer uPVC Frame representation */}
              <rect
                x={4}
                y={4}
                width={vbW - 8}
                height={vbH - 8}
                fill={frame.swatch}
                stroke="#334155"
                strokeWidth={1.2}
              />
              <rect
                x={pad}
                y={pad}
                width={innerW}
                height={innerH}
                fill="#FFFFFF"
                stroke="#475569"
                strokeWidth={1}
              />

              {/* Local paper sketch photo underlay for tracing */}
              {bgPhotoUrl && (
                <image
                  href={bgPhotoUrl}
                  x={pad}
                  y={pad}
                  width={innerW}
                  height={innerH}
                  preserveAspectRatio="xMidYMid contain"
                  opacity={bgPhotoOpacity}
                  pointerEvents="none"
                />
              )}

              {/* Optional 10% drafting grid */}
              {showGrid && (
                <g stroke="#E2E8F0" strokeWidth={0.6} pointerEvents="none">
                  {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((g) => (
                    <React.Fragment key={g}>
                      <line
                        x1={sx(g)}
                        y1={pad}
                        x2={sx(g)}
                        y2={pad + innerH}
                        strokeDasharray={g === 50 ? '3 2' : undefined}
                        stroke={g === 50 ? '#CBD5E1' : '#E2E8F0'}
                      />
                      <line
                        x1={pad}
                        y1={sy(g)}
                        x2={pad + innerW}
                        y2={sy(g)}
                        strokeDasharray={g === 50 ? '3 2' : undefined}
                        stroke={g === 50 ? '#CBD5E1' : '#E2E8F0'}
                      />
                    </React.Fragment>
                  ))}
                </g>
              )}

              {/* Helper text when blank */}
              {shapes.length === 0 && !previewShape && !bgPhotoUrl && (
                <text
                  x={vbW / 2}
                  y={vbH / 2}
                  textAnchor="middle"
                  fontSize={11.5}
                  fill="#94A3B8"
                  fontWeight="600"
                  pointerEvents="none"
                >
                  Draw roughly, tap Import Photo, or pick a Quick Start layout
                </text>
              )}

              {/* Saved Shapes */}
              {shapes.map((sh, i) => renderShape(sh, `s-${i}`))}

              {/* Live Stroke Preview */}
              {previewShape && renderShape(previewShape, 'preview', true)}
            </svg>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-2">
            {notice ? (
              <span
                className={`font-medium ${
                  noticeTone === 'info' ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {notice}
              </span>
            ) : (
              <span>
                Shows as{' '}
                <strong>
                  {renderStyle === 'photo'
                    ? 'Imported Photo'
                    : renderStyle === '3d'
                    ? '3D CAD Design'
                    : '2D Sketch'}
                </strong>{' '}
                inside your quote &amp; PDF.
              </span>
            )}
            <button
              type="button"
              onClick={() =>
                setRenderStyle((s) => {
                  if (s === '3d') return '2d';
                  if (s === '2d' && quotePhotoUrl) return 'photo';
                  return '3d';
                })
              }
              className="px-2 py-0.5 text-[10px] font-bold rounded border border-slate-300 bg-white text-[#003371] hover:bg-slate-100"
            >
              Output: {renderStyle.toUpperCase()}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#003371] rounded-lg hover:bg-[#002657] transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              {renderStyle === 'photo' && quotePhotoUrl ? 'Use Photo in Quote' : 'Use 3D Design'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
