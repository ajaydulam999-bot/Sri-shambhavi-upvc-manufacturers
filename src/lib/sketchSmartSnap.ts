import type { SketchShape } from './sketchTypes';

const MAJOR_SNAPS = [0, 25, 33.3, 50, 66.7, 75, 100];

function round1(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v * 10) / 10));
}

function snapCoordMajor(v: number, majorTol = 5.8, minorTol = 2.6): number {
  for (const m of MAJOR_SNAPS) {
    if (Math.abs(v - m) <= majorTol) return m;
  }
  const nearest10 = Math.round(v / 10) * 10;
  if (Math.abs(v - nearest10) <= minorTol) return nearest10;
  const nearest5 = Math.round(v / 5) * 5;
  if (Math.abs(v - nearest5) <= 1.6) return nearest5;
  return round1(v);
}

/**
 * Converts a single rough freehand polyline ([x0,y0,x1,y1,...]) into
 * a perfectly straight line or clean rectangle when it resembles one.
 */
export function recognizeRoughStroke(
  coords: number[],
  color: string,
  width = 1.6
): SketchShape {
  const n = Math.floor(coords.length / 2);
  if (n < 2) {
    return { t: 'p', d: coords, c: color, w: width };
  }

  let minX = 100;
  let maxX = 0;
  let minY = 100;
  let maxY = 0;
  let totalLen = 0;

  for (let i = 0; i < n; i++) {
    const x = coords[i * 2];
    const y = coords[i * 2 + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (i > 0) {
      totalLen += Math.hypot(x - coords[(i - 1) * 2], y - coords[(i - 1) * 2 + 1]);
    }
  }

  const startX = coords[0];
  const startY = coords[1];
  const endX = coords[(n - 1) * 2];
  const endY = coords[(n - 1) * 2 + 1];
  const endDist = Math.hypot(endX - startX, endY - startY);
  const bw = maxX - minX;
  const bh = maxY - minY;
  const perim = 2 * (bw + bh);

  // 1) Detect closed rough rectangle / box
  if (n >= 6 && bw >= 10 && bh >= 10 && endDist <= Math.max(14, perim * 0.16)) {
    let nearBorderCount = 0;
    const borderTol = Math.max(5.5, Math.min(bw, bh) * 0.24);
    for (let i = 0; i < n; i++) {
      const x = coords[i * 2];
      const y = coords[i * 2 + 1];
      const distEdge = Math.min(
        Math.abs(x - minX),
        Math.abs(maxX - x),
        Math.abs(y - minY),
        Math.abs(maxY - y)
      );
      if (distEdge <= borderTol) nearBorderCount++;
    }
    if (nearBorderCount / n >= 0.78 && totalLen >= perim * 0.65) {
      const x1 = snapCoordMajor(minX, 5.5, 2.5);
      const y1 = snapCoordMajor(minY, 5.5, 2.5);
      const x2 = snapCoordMajor(maxX, 5.5, 2.5);
      const y2 = snapCoordMajor(maxY, 5.5, 2.5);
      if (x2 - x1 >= 6 && y2 - y1 >= 6) {
        return {
          t: 'r',
          x: x1,
          y: y1,
          w: round1(x2 - x1),
          h: round1(y2 - y1),
          c: color,
          fill: 'glass',
        };
      }
    }
  }

  // 2) Detect roughly straight horizontal/vertical/diagonal line
  if (endDist >= 6 && totalLen <= endDist * 1.42) {
    // Max perpendicular deviation from chord
    const dx = endX - startX;
    const dy = endY - startY;
    const denom = Math.hypot(dx, dy) || 1;
    let maxDev = 0;
    for (let i = 1; i < n - 1; i++) {
      const px = coords[i * 2];
      const py = coords[i * 2 + 1];
      const dev = Math.abs(dy * px - dx * py + endX * startY - endY * startX) / denom;
      if (dev > maxDev) maxDev = dev;
    }

    if (maxDev <= Math.max(8, endDist * 0.16)) {
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);
      if (absDy <= absDx * 0.34) {
        // Horizontal line (auto-level + extend near edges)
        const avgY = snapCoordMajor((startY + endY) / 2, 5.5, 2.5);
        let x1 = snapCoordMajor(Math.min(startX, endX), 5.5, 2.5);
        let x2 = snapCoordMajor(Math.max(startX, endX), 5.5, 2.5);
        if (x1 <= 9) x1 = 0;
        if (x2 >= 91) x2 = 100;
        return { t: 'l', x1, y1: avgY, x2, y2: avgY, c: color, w: width };
      }
      if (absDx <= absDy * 0.34) {
        // Vertical line (auto-plumb + extend near edges)
        const avgX = snapCoordMajor((startX + endX) / 2, 5.5, 2.5);
        let y1 = snapCoordMajor(Math.min(startY, endY), 5.5, 2.5);
        let y2 = snapCoordMajor(Math.max(startY, endY), 5.5, 2.5);
        if (y1 <= 9) y1 = 0;
        if (y2 >= 91) y2 = 100;
        return { t: 'l', x1: avgX, y1, x2: avgX, y2, c: color, w: width };
      }
      return {
        t: 'l',
        x1: snapCoordMajor(startX, 4, 2),
        y1: snapCoordMajor(startY, 4, 2),
        x2: snapCoordMajor(endX, 4, 2),
        y2: snapCoordMajor(endY, 4, 2),
        c: color,
        w: width,
      };
    }
  }

  return { t: 'p', d: coords, c: color, w: width };
}

const BOARD_LABEL_RE = /\b(BOARD|WPC|FOAM|SOLID|SHEET|PLY|ACP|PVC|PANEL|LOUVER|CLOSED|WOOD|BLANK)\b/i;
const FIXED_LABEL_RE = /\b(FIXED|FX|FIX)\b/i;

function isBoardLabel(text: string): boolean {
  return BOARD_LABEL_RE.test(text);
}

function isFixedLabel(text: string): boolean {
  return FIXED_LABEL_RE.test(text);
}

function distToRect(px: number, py: number, r: { x: number; y: number; w: number; h: number }): number {
  const dx = px < r.x ? r.x - px : px > r.x + r.w ? px - (r.x + r.w) : 0;
  const dy = py < r.y ? r.y - py : py > r.y + r.h ? py - (r.y + r.h) : 0;
  return Math.hypot(dx, dy);
}

/**
 * Clusters nearby coordinate values (within tolerance) and maps each cluster
 * to its snapped canonical coordinate so adjacent mullions and boxes align cleanly.
 */
function buildCoordSnapper(values: number[], tol = 5.5): (v: number) => number {
  if (values.length === 0) return (v) => snapCoordMajor(v);
  const sorted = [...values].sort((a, b) => a - b);
  const clusters: number[][] = [];
  for (const val of sorted) {
    const last = clusters[clusters.length - 1];
    if (last && val - last[last.length - 1] <= tol) {
      last.push(val);
    } else {
      clusters.push([val]);
    }
  }

  const map = clusters.map((group) => {
    const avg = group.reduce((s, x) => s + x, 0) / group.length;
    const snapped = snapCoordMajor(avg, 6.2, 2.8);
    return { min: group[0], max: group[group.length - 1], target: snapped };
  });

  return (v: number) => {
    for (const c of map) {
      if (v >= c.min - 0.5 && v <= c.max + 0.5) return c.target;
    }
    return snapCoordMajor(v);
  };
}

/**
 * Checks whether a sketch already consists of clean, full-frame filled panels
 * (like Quick Start templates or previously auto-perfected layouts).
 */
function isAlreadyCleanTemplate(shapes: SketchShape[]): boolean {
  const filledRects = shapes.filter(
    (s): s is Extract<SketchShape, { t: 'r' }> => s.t === 'r' && s.fill !== undefined && s.fill !== 'none'
  );
  if (filledRects.length === 0) return false;
  if (shapes.some((s) => s.t === 'p')) return false;

  let minX = 100;
  let maxX = 0;
  let minY = 100;
  let maxY = 0;
  for (const r of filledRects) {
    minX = Math.min(minX, r.x);
    maxX = Math.max(maxX, r.x + r.w);
    minY = Math.min(minY, r.y);
    maxY = Math.max(maxY, r.y + r.h);
  }
  return minX <= 1 && maxX >= 99 && minY <= 1 && maxY >= 99;
}

/**
 * Deduplicates and centers/stacks labels neatly inside their containing
 * (or closest) rectangular panel so no label sits across a mullion or overlaps.
 */
function arrangeLabelsInPanels(
  labels: Extract<SketchShape, { t: 'x' }>[],
  panels: Extract<SketchShape, { t: 'r' }>[],
  arrows: Extract<SketchShape, { t: 'a' }>[]
): Extract<SketchShape, { t: 'x' }>[] {
  if (panels.length === 0 || labels.length === 0) return labels;

  const buckets: Extract<SketchShape, { t: 'x' }>[][] = panels.map(() => []);

  for (const lbl of labels) {
    // Prefer smallest containing panel; otherwise pick nearest panel (fixes labels dropped on a frame bar)
    const containing = panels
      .map((p, idx) => ({ p, idx }))
      .filter(({ p }) => lbl.x >= p.x && lbl.x <= p.x + p.w && lbl.y >= p.y && lbl.y <= p.y + p.h)
      .sort((a, b) => a.p.w * a.p.h - b.p.w * b.p.h);

    if (containing.length > 0) {
      buckets[containing[0].idx].push(lbl);
    } else {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < panels.length; i++) {
        const d = distToRect(lbl.x, lbl.y, panels[i]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      buckets[bestIdx].push(lbl);
    }
  }

  const out: Extract<SketchShape, { t: 'x' }>[] = [];
  for (let i = 0; i < panels.length; i++) {
    const p = panels[i];
    const seen = new Set<string>();
    const group = buckets[i].filter((l) => {
      const key = l.s.trim().toUpperCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (group.length === 0) continue;

    // Sort material labels (BOARD/GLASS) above action/type labels (FIXED/SLIDE)
    group.sort((a, b) => {
      const score = (s: string) =>
        isBoardLabel(s) || /\bGLASS\b/i.test(s) ? 0 : isFixedLabel(s) ? 1 : 2;
      return score(a.s) - score(b.s);
    });

    const centerX = round1(p.x + p.w / 2);
    const hasCenterArrow = arrows.some(
      (a) =>
        a.x1 >= p.x - 1 &&
        a.x1 <= p.x + p.w + 1 &&
        a.y1 >= p.y - 1 &&
        a.y1 <= p.y + p.h + 1 &&
        Math.abs(a.y1 - (p.y + p.h / 2)) < 14
    );

    const centerY = hasCenterArrow
      ? Math.max(p.y + 11, p.y + p.h * 0.34)
      : p.y + p.h / 2;

    if (group.length === 1) {
      out.push({ ...group[0], x: centerX, y: round1(centerY) });
    } else {
      const step = Math.min(13, Math.max(9.5, (p.h * 0.45) / group.length));
      const startY = centerY - ((group.length - 1) * step) / 2;
      group.forEach((lbl, k) => {
        const y = Math.max(p.y + 8, Math.min(p.y + p.h - 8, startY + k * step));
        out.push({ ...lbl, x: centerX, y: round1(y) });
      });
    }
  }

  return out;
}

/**
 * Automatically straightens, removes overhanging stubs, fits floating rough
 * drawings neatly edge-to-edge inside the outer frame, aligns dividers flush,
 * converts line-drawn compartments into crisp 3D Glass / Solid Board panels
 * based on labels, and centers/stacks labels cleanly.
 */
export function autoPerfectSketch(inputShapes: SketchShape[]): SketchShape[] {
  if (inputShapes.length === 0) return [];

  // Step 1: Convert rough freehand pen strokes into clean lines / rectangles
  const normalized: SketchShape[] = inputShapes.map((sh) => {
    if (sh.t === 'p') {
      return recognizeRoughStroke(sh.d, sh.c, sh.w);
    }
    return { ...sh };
  });

  // Fast path: preserve already-clean full-frame templates / auto-traced layouts
  if (isAlreadyCleanTemplate(normalized)) {
    const rects = normalized
      .filter((s): s is Extract<SketchShape, { t: 'r' }> => s.t === 'r')
      .map((r) => ({ ...r }));
    const lines = normalized.filter((s): s is Extract<SketchShape, { t: 'l' }> => s.t === 'l');
    const arrows = normalized.filter((s): s is Extract<SketchShape, { t: 'a' }> => s.t === 'a');
    const labels = normalized.filter((s): s is Extract<SketchShape, { t: 'x' }> => s.t === 'x');

    // Upgrade a panel's fill automatically if the user placed a BOARD label inside it
    const updatedRects = rects.map((r) => {
      const hasBoard = labels.some(
        (l) =>
          l.x >= r.x &&
          l.x <= r.x + r.w &&
          l.y >= r.y &&
          l.y <= r.y + r.h &&
          isBoardLabel(l.s)
      );
      if (hasBoard) return { ...r, fill: 'board' as const };
      if (!r.fill || r.fill === 'none') return { ...r, fill: 'glass' as const };
      return r;
    });

    const arrangedLabels = arrangeLabelsInPanels(labels, updatedRects, arrows);
    return [...updatedRects, ...lines, ...arrows, ...arrangedLabels];
  }

  // Step 2: Separate shapes & straighten tilted lines
  const rawRects: Extract<SketchShape, { t: 'r' }>[] = [];
  const hLines: Extract<SketchShape, { t: 'l' }>[] = [];
  const vLines: Extract<SketchShape, { t: 'l' }>[] = [];
  const diagLines: Extract<SketchShape, { t: 'l' }>[] = [];
  const arrows: Extract<SketchShape, { t: 'a' }>[] = [];
  const labels: Extract<SketchShape, { t: 'x' }>[] = [];
  const paths: Extract<SketchShape, { t: 'p' }>[] = [];

  for (const sh of normalized) {
    if (sh.t === 'r') {
      if (sh.w >= 4 && sh.h >= 4) rawRects.push(sh);
    } else if (sh.t === 'l') {
      const dx = Math.abs(sh.x2 - sh.x1);
      const dy = Math.abs(sh.y2 - sh.y1);
      const len = Math.hypot(dx, dy);
      if (len < 5) continue;
      if (dy <= dx * 0.36) {
        const y = (sh.y1 + sh.y2) / 2;
        hLines.push({ ...sh, x1: Math.min(sh.x1, sh.x2), y1: y, x2: Math.max(sh.x1, sh.x2), y2: y });
      } else if (dx <= dy * 0.36) {
        const x = (sh.x1 + sh.x2) / 2;
        vLines.push({ ...sh, x1: x, y1: Math.min(sh.y1, sh.y2), x2: x, y2: Math.max(sh.y1, sh.y2) });
      } else {
        diagLines.push(sh);
      }
    } else if (sh.t === 'a') {
      const dx = Math.abs(sh.x2 - sh.x1);
      const dy = Math.abs(sh.y2 - sh.y1);
      if (dx >= dy) {
        const y = round1((sh.y1 + sh.y2) / 2);
        arrows.push({ ...sh, x1: round1(sh.x1), y1: y, x2: round1(sh.x2), y2: y });
      } else {
        const x = round1((sh.x1 + sh.x2) / 2);
        arrows.push({ ...sh, x1: x, y1: round1(sh.y1), x2: x, y2: round1(sh.y2) });
      }
    } else if (sh.t === 'x') {
      labels.push({ ...sh });
    } else if (sh.t === 'p') {
      paths.push(sh);
    }
  }

  // Step 3: Detect floating rough drawing bounds & trim overhanging stub lines
  let minX = 100;
  let maxX = 0;
  let minY = 100;
  let maxY = 0;
  for (const r of rawRects) {
    minX = Math.min(minX, r.x);
    maxX = Math.max(maxX, r.x + r.w);
    minY = Math.min(minY, r.y);
    maxY = Math.max(maxY, r.y + r.h);
  }
  for (const l of hLines) {
    minX = Math.min(minX, l.x1);
    maxX = Math.max(maxX, l.x2);
    minY = Math.min(minY, l.y1);
    maxY = Math.max(maxY, l.y1);
  }
  for (const l of vLines) {
    minX = Math.min(minX, l.x1);
    maxX = Math.max(maxX, l.x1);
    minY = Math.min(minY, l.y1);
    maxY = Math.max(maxY, l.y2);
  }

  const rawW = maxX > minX ? maxX - minX : 0;
  const rawH = maxY > minY ? maxY - minY : 0;

  let leftEdge = 0;
  let rightEdge = 100;
  let topEdge = 0;
  let bottomEdge = 100;

  if (rawW >= 32) {
    const vCandidates = [
      ...vLines.filter((l) => l.y2 - l.y1 >= Math.max(20, rawH * 0.42)).map((l) => l.x1),
      ...rawRects.flatMap((r) => [r.x, r.x + r.w]),
    ].sort((a, b) => a - b);

    if (vCandidates.length >= 2) {
      const leftCand = vCandidates.find(
        (x) =>
          labels.every((lbl) => lbl.x >= x - 8) &&
          rawRects.every((r) => r.x >= x - 6)
      );
      const rightCand = [...vCandidates]
        .reverse()
        .find(
          (x) =>
            labels.every((lbl) => lbl.x <= x + 8) &&
            rawRects.every((r) => r.x + r.w <= x + 6)
        );
      if (leftCand !== undefined && rightCand !== undefined && rightCand - leftCand >= 30) {
        leftEdge = leftCand;
        rightEdge = rightCand;
      }
    }
  }

  if (rawH >= 32) {
    const hCandidates = [
      ...hLines.filter((l) => l.x2 - l.x1 >= Math.max(20, rawW * 0.38)).map((l) => l.y1),
      ...rawRects.flatMap((r) => [r.y, r.y + r.h]),
    ].sort((a, b) => a - b);

    if (hCandidates.length >= 2) {
      const topCand = hCandidates.find(
        (y) =>
          labels.every((lbl) => lbl.y >= y - 8) &&
          rawRects.every((r) => r.y >= y - 6)
      );
      const botCand = [...hCandidates]
        .reverse()
        .find(
          (y) =>
            labels.every((lbl) => lbl.y <= y + 8) &&
            rawRects.every((r) => r.y + r.h <= y + 6)
        );
      if (topCand !== undefined && botCand !== undefined && botCand - topCand >= 30) {
        topEdge = topCand;
        bottomEdge = botCand;
      }
    }
  }

  const spanX = Math.max(1, rightEdge - leftEdge);
  const spanY = Math.max(1, bottomEdge - topEdge);
  const mapX = (x: number) => round1(((x - leftEdge) / spanX) * 100);
  const mapY = (y: number) => round1(((y - topEdge) / spanY) * 100);

  // Remap all geometry to fill the full [0..100] x [0..100] frame and trim stub overhangs
  const mRects = rawRects.map((r) => {
    const x1 = mapX(r.x);
    const x2 = mapX(r.x + r.w);
    const y1 = mapY(r.y);
    const y2 = mapY(r.y + r.h);
    return { ...r, x: x1, y: y1, w: round1(Math.max(0, x2 - x1)), h: round1(Math.max(0, y2 - y1)) };
  });
  const mHLines = hLines
    .map((l) => ({
      ...l,
      x1: mapX(l.x1),
      x2: mapX(l.x2),
      y1: mapY(l.y1),
      y2: mapY(l.y1),
    }))
    .filter((l) => l.x2 - l.x1 >= 6);
  const mVLines = vLines
    .map((l) => ({
      ...l,
      x1: mapX(l.x1),
      x2: mapX(l.x1),
      y1: mapY(l.y1),
      y2: mapY(l.y2),
    }))
    .filter((l) => l.y2 - l.y1 >= 6);
  const mArrows = arrows.map((a) => ({
    ...a,
    x1: mapX(a.x1),
    y1: mapY(a.y1),
    x2: mapX(a.x2),
    y2: mapY(a.y2),
  }));
  const mLabels = labels.map((lbl) => ({
    ...lbl,
    x: mapX(lbl.x),
    y: mapY(lbl.y),
  }));
  const mDiag = diagLines.map((d) => ({
    ...d,
    x1: mapX(d.x1),
    y1: mapY(d.y1),
    x2: mapX(d.x2),
    y2: mapY(d.y2),
  }));

  // Step 4: Cluster & snap coordinates to crisp architectural proportions
  const xCoords: number[] = [];
  const yCoords: number[] = [];
  for (const r of mRects) {
    xCoords.push(r.x, r.x + r.w);
    yCoords.push(r.y, r.y + r.h);
  }
  for (const l of mHLines) {
    xCoords.push(l.x1, l.x2);
    yCoords.push(l.y1);
  }
  for (const l of mVLines) {
    xCoords.push(l.x1);
    yCoords.push(l.y1, l.y2);
  }

  const snapX = buildCoordSnapper(xCoords, 5.8);
  const snapY = buildCoordSnapper(yCoords, 5.8);

  const sRects = mRects
    .map((r) => {
      const x1 = snapX(r.x);
      const x2 = snapX(r.x + r.w);
      const y1 = snapY(r.y);
      const y2 = snapY(r.y + r.h);
      return { ...r, x: x1, y: y1, w: round1(x2 - x1), h: round1(y2 - y1) };
    })
    .filter((r) => r.w >= 4 && r.h >= 4);

  const sHLines = mHLines
    .map((l) => {
      const y = snapY(l.y1);
      let x1 = snapX(l.x1);
      let x2 = snapX(l.x2);
      if (x1 <= 10) x1 = 0;
      if (x2 >= 90) x2 = 100;
      return { ...l, x1, y1: y, x2, y2: y };
    })
    .filter((l) => l.x2 - l.x1 >= 6 && l.y1 > 2 && l.y1 < 98);

  const sVLines = mVLines
    .map((l) => {
      const x = snapX(l.x1);
      let y1 = snapY(l.y1);
      let y2 = snapY(l.y2);
      if (y1 <= 10) y1 = 0;
      if (y2 >= 90) y2 = 100;
      return { ...l, x1: x, y1, x2: x, y2 };
    })
    .filter((l) => l.y2 - l.y1 >= 6 && l.x1 > 2 && l.x1 < 98);

  // Snap T-junctions flush so slightly short internal dividers connect cleanly
  for (const h of sHLines) {
    for (const v of sVLines) {
      if (v.y1 <= h.y1 + 6 && v.y2 >= h.y1 - 6) {
        if (Math.abs(h.x1 - v.x1) <= 10) h.x1 = v.x1;
        if (Math.abs(h.x2 - v.x1) <= 10) h.x2 = v.x1;
      }
    }
  }
  for (const v of sVLines) {
    for (const h of sHLines) {
      if (h.x1 <= v.x1 + 6 && h.x2 >= v.x1 - 6) {
        if (Math.abs(v.y1 - h.y1) <= 10) v.y1 = h.y1;
        if (Math.abs(v.y2 - h.y1) <= 10) v.y2 = h.y1;
      }
    }
  }

  // Step 5: Convert filled rectangles directly if user explicitly used Glass/Board boxes
  const hasFilledRects = sRects.some((r) => r.fill === 'glass' || r.fill === 'board' || r.fill === 'fixed');
  if (hasFilledRects) {
    const outRects = sRects.map((r) => {
      const hasBoard = mLabels.some(
        (l) =>
          l.x >= r.x &&
          l.x <= r.x + r.w &&
          l.y >= r.y &&
          l.y <= r.y + r.h &&
          isBoardLabel(l.s)
      );
      if (hasBoard) return { ...r, fill: 'board' as const };
      if (!r.fill || r.fill === 'none') return { ...r, fill: 'glass' as const };
      return r;
    });

    const dedupLines: Extract<SketchShape, { t: 'l' }>[] = [];
    for (const l of [...sHLines, ...sVLines, ...mDiag]) {
      const isDup = dedupLines.some(
        (ex) =>
          Math.abs(ex.x1 - l.x1) <= 2 &&
          Math.abs(ex.y1 - l.y1) <= 2 &&
          Math.abs(ex.x2 - l.x2) <= 2 &&
          Math.abs(ex.y2 - l.y2) <= 2
      );
      if (!isDup) dedupLines.push(l);
    }

    const outLabels = arrangeLabelsInPanels(mLabels, outRects, mArrows);
    return [...outRects, ...dedupLines, ...paths, ...mArrows, ...outLabels];
  }

  // Step 6: Automatic Compartment / Cell Builder for rough line drawings!
  // Builds clean edge-to-edge 3D panels via Union-Find so zero lines poke out
  // and compartments labeled "BOARD" automatically render as solid insulated boards.
  const collectUniqueSplits = (vals: number[], minGap = 7): number[] => {
    const sorted = vals.filter((v) => v > 5 && v < 95).sort((a, b) => a - b);
    const out = [0];
    for (const v of sorted) {
      if (v - out[out.length - 1] >= minGap && 100 - v >= minGap) {
        out.push(v);
      }
    }
    out.push(100);
    return out;
  };

  // Also absorb empty rect edges (`fill: 'none'`) into line segments
  const wallV = [...sVLines];
  const wallH = [...sHLines];
  for (const r of sRects) {
    if (r.x > 4 && r.x < 96) {
      wallV.push({ t: 'l', x1: r.x, y1: r.y, x2: r.x, y2: r.y + r.h, c: r.c, w: 1.6 });
    }
    if (r.x + r.w > 4 && r.x + r.w < 96) {
      wallV.push({ t: 'l', x1: r.x + r.w, y1: r.y, x2: r.x + r.w, y2: r.y + r.h, c: r.c, w: 1.6 });
    }
    if (r.y > 4 && r.y < 96) {
      wallH.push({ t: 'l', x1: r.x, y1: r.y, x2: r.x + r.w, y2: r.y, c: r.c, w: 1.6 });
    }
    if (r.y + r.h > 4 && r.y + r.h < 96) {
      wallH.push({ t: 'l', x1: r.x, y1: r.y + r.h, x2: r.x + r.w, y2: r.y + r.h, c: r.c, w: 1.6 });
    }
  }

  const xs = collectUniqueSplits(wallV.map((l) => l.x1));
  const ys = collectUniqueSplits(wallH.map((l) => l.y1));
  const cols = xs.length - 1;
  const rows = ys.length - 1;

  const hasVerticalWall = (x: number, yStart: number, yEnd: number): boolean => {
    const segLen = Math.max(1, yEnd - yStart);
    return wallV.some((l) => {
      if (Math.abs(l.x1 - x) > 3.5) return false;
      const overlap = Math.min(l.y2, yEnd) - Math.max(l.y1, yStart);
      return overlap >= segLen * 0.62;
    });
  };

  const hasHorizontalWall = (y: number, xStart: number, xEnd: number): boolean => {
    const segLen = Math.max(1, xEnd - xStart);
    return wallH.some((l) => {
      if (Math.abs(l.y1 - y) > 3.5) return false;
      const overlap = Math.min(l.x2, xEnd) - Math.max(l.x1, xStart);
      return overlap >= segLen * 0.62;
    });
  };

  const totalCells = rows * cols;
  const parent = Array.from({ length: totalCells }, (_, i) => i);
  const find = (a: number): number => {
    let cur = a;
    while (parent[cur] !== cur) cur = parent[cur];
    return cur;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (c + 1 < cols && !hasVerticalWall(xs[c + 1], ys[r], ys[r + 1])) {
        union(idx, r * cols + (c + 1));
      }
      if (r + 1 < rows && !hasHorizontalWall(ys[r + 1], xs[c], xs[c + 1])) {
        union(idx, (r + 1) * cols + c);
      }
    }
  }

  const groups = new Map<number, { r: number; c: number }[]>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const root = find(r * cols + c);
      const list = groups.get(root) ?? [];
      list.push({ r, c });
      groups.set(root, list);
    }
  }

  const builtPanels: Extract<SketchShape, { t: 'r' }>[] = [];
  for (const cells of groups.values()) {
    const minC = Math.min(...cells.map((k) => k.c));
    const maxC = Math.max(...cells.map((k) => k.c));
    const minR = Math.min(...cells.map((k) => k.r));
    const maxR = Math.max(...cells.map((k) => k.r));
    const isRectangle = cells.length === (maxC - minC + 1) * (maxR - minR + 1);
    if (isRectangle) {
      builtPanels.push({
        t: 'r',
        x: xs[minC],
        y: ys[minR],
        w: round1(xs[maxC + 1] - xs[minC]),
        h: round1(ys[maxR + 1] - ys[minR]),
        c: '#003371',
        fill: 'glass',
      });
    } else {
      for (const cell of cells) {
        builtPanels.push({
          t: 'r',
          x: xs[cell.c],
          y: ys[cell.r],
          w: round1(xs[cell.c + 1] - xs[cell.c]),
          h: round1(ys[cell.r + 1] - ys[cell.r]),
          c: '#003371',
          fill: 'glass',
        });
      }
    }
  }

  // Assign labels to panels & automatically convert compartments labeled "BOARD" to solid insulated board
  const arrangedLabels = arrangeLabelsInPanels(mLabels, builtPanels, mArrows);
  const finalPanels = builtPanels.map((p) => {
    const pLabels = arrangedLabels.filter(
      (l) => l.x >= p.x && l.x <= p.x + p.w && l.y >= p.y && l.y <= p.y + p.h
    );
    const hasBoard = pLabels.some((l) => isBoardLabel(l.s));
    const hasFixed = pLabels.some((l) => isFixedLabel(l.s));
    return {
      ...p,
      fill: hasBoard ? ('board' as const) : hasFixed ? ('fixed' as const) : ('glass' as const),
    };
  });

  // Re-adjust text color slightly for strong readability on board/glass
  const styledLabels = arrangedLabels.map((l) => {
    const panel = finalPanels.find(
      (p) => l.x >= p.x && l.x <= p.x + p.w && l.y >= p.y && l.y <= p.y + p.h
    );
    return {
      ...l,
      c: panel?.fill === 'board' ? '#0F172A' : '#003371',
    };
  });

  return [...finalPanels, ...mDiag, ...paths, ...mArrows, ...styledLabels];
}

/**
 * Finds local maxima peaks above a threshold with minimum spacing.
 */
function findProjectionPeaks(
  profile: number[],
  minThreshold: number,
  minSpacing: number
): number[] {
  const len = profile.length;
  const rawPeaks: { idx: number; val: number }[] = [];

  for (let i = 1; i < len - 1; i++) {
    const val = profile[i];
    if (val < minThreshold) continue;
    // Ignore outer frame margin zones (within 9% of left/right/top/bottom)
    const pct = (i / (len - 1)) * 100;
    if (pct < 9 || pct > 91) continue;

    // Check local maximum inside small neighborhood
    let isMax = true;
    for (let k = Math.max(0, i - 3); k <= Math.min(len - 1, i + 3); k++) {
      if (profile[k] > val) {
        isMax = false;
        break;
      }
    }
    if (isMax) {
      rawPeaks.push({ idx: i, val });
    }
  }

  // Greedy non-max suppression sorted strongest first
  rawPeaks.sort((a, b) => b.val - a.val);
  const selected: number[] = [];
  for (const p of rawPeaks) {
    if (selected.every((s) => Math.abs(s - p.idx) >= minSpacing)) {
      selected.push(p.idx);
    }
  }
  return selected.sort((a, b) => a - b);
}

/**
 * Pure client-side paper sketch photo analyzer.
 * Detects the drawn outer frame, horizontal & vertical dividers, and shaded
 * solid board vs clear glass cells, then returns crisp auto-perfected CAD shapes.
 */
export function detectPaperSketchShapes(img: HTMLImageElement): {
  shapes: SketchShape[];
  panelCount: number;
  boardCount: number;
} {
  const maxDim = 420;
  const natW = img.naturalWidth || 400;
  const natH = img.naturalHeight || 300;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(60, Math.round(natW * scale));
  const h = Math.max(60, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { shapes: [], panelCount: 0, boardCount: 0 };
  }

  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  // Compute luminance array & global mean/std for lighting-resilient ink thresholding
  const gray = new Float32Array(w * h);
  let sum = 0;
  for (let i = 0; i < w * h; i++) {
    const g = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    gray[i] = g;
    sum += g;
  }
  const mean = sum / (w * h);
  let varSum = 0;
  for (let i = 0; i < w * h; i++) {
    const d = gray[i] - mean;
    varSum += d * d;
  }
  const std = Math.sqrt(varSum / (w * h));
  const threshold = Math.min(mean - Math.max(18, std * 0.65), 185);

  const ink = new Uint8Array(w * h);
  let inkTotal = 0;
  for (let i = 0; i < w * h; i++) {
    if (gray[i] < threshold) {
      ink[i] = 1;
      inkTotal++;
    }
  }

  if (inkTotal < w * h * 0.004) {
    // Almost blank image — return empty so user can trace manually over photo
    return { shapes: [], panelCount: 0, boardCount: 0 };
  }

  // Row/col sums to crop tightly to the drawn window bounding box
  const rowCounts = new Array(h).fill(0);
  const colCounts = new Array(w).fill(0);
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      if (ink[rowOff + x]) {
        rowCounts[y]++;
        colCounts[x]++;
      }
    }
  }

  // Use strong-line thresholds so random paper dust specks don't break cropping
  const minRowInk = Math.max(4, w * 0.04);
  const minColInk = Math.max(4, h * 0.04);

  let top = 0;
  while (top < h - 1 && rowCounts[top] < minRowInk) top++;
  let bottom = h - 1;
  while (bottom > top && rowCounts[bottom] < minRowInk) bottom--;
  let left = 0;
  while (left < w - 1 && colCounts[left] < minColInk) left++;
  let right = w - 1;
  while (right > left && colCounts[right] < minColInk) right--;

  const cropW = right - left + 1;
  const cropH = bottom - top + 1;
  if (cropW < w * 0.18 || cropH < h * 0.18) {
    top = 0;
    bottom = h - 1;
    left = 0;
    right = w - 1;
  }

  const cw = Math.max(10, right - left + 1);
  const ch = Math.max(10, bottom - top + 1);

  // Build ink density projections inside cropped window region
  const xProj = new Array(cw).fill(0);
  const yProj = new Array(ch).fill(0);
  for (let y = 0; y < ch; y++) {
    const rowOff = (top + y) * w;
    for (let x = 0; x < cw; x++) {
      if (ink[rowOff + left + x]) {
        xProj[x]++;
        yProj[y]++;
      }
    }
  }

  // Smooth projection slightly so wobbly pencil lines accumulate into clean peaks
  const smooth = (arr: number[], radius = 2) =>
    arr.map((_, i) => {
      let s = 0;
      let c = 0;
      for (let k = Math.max(0, i - radius); k <= Math.min(arr.length - 1, i + radius); k++) {
        s += arr[k];
        c++;
      }
      return s / c;
    });

  const sX = smooth(xProj, Math.max(2, Math.round(cw * 0.012)));
  const sY = smooth(yProj, Math.max(2, Math.round(ch * 0.012)));

  // Divider lines typically cover >= 36% of height/width
  const vPeaks = findProjectionPeaks(sX, ch * 0.34, Math.round(cw * 0.11));
  const hPeaks = findProjectionPeaks(sY, cw * 0.34, Math.round(ch * 0.13));

  const xSplits = [
    0,
    ...vPeaks.map((p) => snapCoordMajor((p / (cw - 1)) * 100, 5.5, 2.5)),
    100,
  ];
  const ySplits = [
    0,
    ...hPeaks.map((p) => snapCoordMajor((p / (ch - 1)) * 100, 5.5, 2.5)),
    100,
  ];

  // Ensure splits are strictly increasing & well-spaced
  const cleanSplits = (arr: number[]) => {
    const res = [0];
    for (const v of arr) {
      if (v > res[res.length - 1] + 9 && v < 91) {
        res.push(v);
      }
    }
    res.push(100);
    return res;
  };

  const xs = cleanSplits(xSplits);
  const ys = cleanSplits(ySplits);

  const shapes: SketchShape[] = [];
  let boardCount = 0;
  let panelCount = 0;

  for (let r = 0; r < ys.length - 1; r++) {
    for (let c = 0; c < xs.length - 1; c++) {
      const x1 = xs[c];
      const x2 = xs[c + 1];
      const y1 = ys[r];
      const y2 = ys[r + 1];
      const pw = round1(x2 - x1);
      const ph = round1(y2 - y1);

      // Measure interior ink density (skip outer 18% near mullion lines)
      const ix0 = left + Math.round(((x1 + pw * 0.18) / 100) * (cw - 1));
      const ix1 = left + Math.round(((x2 - pw * 0.18) / 100) * (cw - 1));
      const iy0 = top + Math.round(((y1 + ph * 0.18) / 100) * (ch - 1));
      const iy1 = top + Math.round(((y2 - ph * 0.18) / 100) * (ch - 1));

      let cellInk = 0;
      let cellPixels = 0;
      for (let py = iy0; py <= iy1; py++) {
        for (let px = ix0; px <= ix1; px++) {
          if (px >= 0 && px < w && py >= 0 && py < h) {
            cellPixels++;
            if (ink[py * w + px]) cellInk++;
          }
        }
      }
      const density = cellPixels > 0 ? cellInk / cellPixels : 0;
      // Heavily shaded / cross-hatched paper cell => Solid Board; otherwise Glass
      const isBoard = density >= 0.12;
      if (isBoard) boardCount++;
      panelCount++;

      shapes.push({
        t: 'r',
        x: x1,
        y: y1,
        w: pw,
        h: ph,
        c: '#003371',
        fill: isBoard ? 'board' : 'glass',
      });
      shapes.push({
        t: 'x',
        x: round1(x1 + pw / 2),
        y: round1(y1 + ph / 2),
        s: isBoard ? 'BOARD' : 'FIXED',
        c: isBoard ? '#0F172A' : '#003371',
      });
    }
  }

  return {
    shapes: autoPerfectSketch(shapes),
    panelCount,
    boardCount,
  };
}
