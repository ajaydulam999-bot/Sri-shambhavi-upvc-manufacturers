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

/**
 * Clusters nearby coordinate values (within tolerance) and maps each cluster
 * to its snapped canonical coordinate so adjacent mullions and boxes align cleanly.
 */
function buildCoordSnapper(values: number[], tol = 5.2): (v: number) => number {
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
 * Automatically straightens, aligns, snaps proportions, extends mullions flush
 * to the outer frame, removes near-duplicate dividers, and centers labels
 * so a rough finger sketch becomes a crisp, geometrically perfect 3D CAD design.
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

  // Step 2: Straighten tilted lines & collect key X/Y coordinates for edge alignment
  const xCoords: number[] = [];
  const yCoords: number[] = [];

  const straightened = normalized.map((sh) => {
    if (sh.t === 'r') {
      xCoords.push(sh.x, sh.x + sh.w);
      yCoords.push(sh.y, sh.y + sh.h);
      return sh;
    }
    if (sh.t === 'l') {
      const dx = Math.abs(sh.x2 - sh.x1);
      const dy = Math.abs(sh.y2 - sh.y1);
      if (dy <= dx * 0.34) {
        const y = (sh.y1 + sh.y2) / 2;
        yCoords.push(y);
        let x1 = Math.min(sh.x1, sh.x2);
        let x2 = Math.max(sh.x1, sh.x2);
        if (x1 <= 9) x1 = 0;
        if (x2 >= 91) x2 = 100;
        xCoords.push(x1, x2);
        return { ...sh, x1, y1: y, x2, y2: y };
      }
      if (dx <= dy * 0.34) {
        const x = (sh.x1 + sh.x2) / 2;
        xCoords.push(x);
        let y1 = Math.min(sh.y1, sh.y2);
        let y2 = Math.max(sh.y1, sh.y2);
        if (y1 <= 9) y1 = 0;
        if (y2 >= 91) y2 = 100;
        yCoords.push(y1, y2);
        return { ...sh, x1: x, y1, x2: x, y2 };
      }
      return sh;
    }
    return sh;
  });

  const snapX = buildCoordSnapper(xCoords, 5.2);
  const snapY = buildCoordSnapper(yCoords, 5.2);

  // Step 3: Apply shared edge snapping & deduplicate overlapping lines
  const outRects: Extract<SketchShape, { t: 'r' }>[] = [];
  const outLines: Extract<SketchShape, { t: 'l' }>[] = [];
  const outArrows: Extract<SketchShape, { t: 'a' }>[] = [];
  const outLabels: Extract<SketchShape, { t: 'x' }>[] = [];
  const outPaths: Extract<SketchShape, { t: 'p' }>[] = [];

  for (const sh of straightened) {
    if (sh.t === 'r') {
      const x1 = snapX(sh.x);
      const x2 = snapX(sh.x + sh.w);
      const y1 = snapY(sh.y);
      const y2 = snapY(sh.y + sh.h);
      const w = round1(x2 - x1);
      const h = round1(y2 - y1);
      if (w >= 4 && h >= 4) {
        outRects.push({ ...sh, x: x1, y: y1, w, h });
      }
    } else if (sh.t === 'l') {
      const isHoriz = Math.abs(sh.y2 - sh.y1) < 0.01;
      const isVert = Math.abs(sh.x2 - sh.x1) < 0.01;
      const line: Extract<SketchShape, { t: 'l' }> = isHoriz
        ? {
            ...sh,
            x1: snapX(Math.min(sh.x1, sh.x2)),
            x2: snapX(Math.max(sh.x1, sh.x2)),
            y1: snapY(sh.y1),
            y2: snapY(sh.y1),
          }
        : isVert
        ? {
            ...sh,
            x1: snapX(sh.x1),
            x2: snapX(sh.x1),
            y1: snapY(Math.min(sh.y1, sh.y2)),
            y2: snapY(Math.max(sh.y1, sh.y2)),
          }
        : {
            ...sh,
            x1: snapCoordMajor(sh.x1, 4, 2),
            y1: snapCoordMajor(sh.y1, 4, 2),
            x2: snapCoordMajor(sh.x2, 4, 2),
            y2: snapCoordMajor(sh.y2, 4, 2),
          };

      if (Math.hypot(line.x2 - line.x1, line.y2 - line.y1) < 4) continue;

      // Skip outer-frame duplicate lines sitting directly on edge 0 or 100
      const onOuterBorder =
        (isHoriz && (line.y1 <= 1 || line.y1 >= 99)) ||
        (isVert && (line.x1 <= 1 || line.x1 >= 99));
      if (onOuterBorder && outRects.length > 0) continue;

      // Deduplicate nearly identical lines
      const isDup = outLines.some(
        (ex) =>
          Math.abs(ex.x1 - line.x1) <= 2 &&
          Math.abs(ex.y1 - line.y1) <= 2 &&
          Math.abs(ex.x2 - line.x2) <= 2 &&
          Math.abs(ex.y2 - line.y2) <= 2
      );
      if (!isDup) outLines.push(line);
    } else if (sh.t === 'a') {
      const dx = Math.abs(sh.x2 - sh.x1);
      const dy = Math.abs(sh.y2 - sh.y1);
      if (dx >= dy) {
        const y = round1((sh.y1 + sh.y2) / 2);
        outArrows.push({
          ...sh,
          x1: round1(sh.x1),
          y1: y,
          x2: round1(sh.x2),
          y2: y,
        });
      } else {
        const x = round1((sh.x1 + sh.x2) / 2);
        outArrows.push({
          ...sh,
          x1: x,
          y1: round1(sh.y1),
          x2: x,
          y2: round1(sh.y2),
        });
      }
    } else if (sh.t === 'x') {
      // Snap label to exact center of the smallest containing panel if placed inside one
      const containers = outRects.filter(
        (r) => sh.x >= r.x && sh.x <= r.x + r.w && sh.y >= r.y && sh.y <= r.y + r.h
      );
      if (containers.length > 0) {
        const smallest = containers.sort((a, b) => a.w * a.h - b.w * b.h)[0];
        const nearArrow = outArrows.some(
          (a) =>
            a.x1 >= smallest.x &&
            a.x1 <= smallest.x + smallest.w &&
            a.y1 >= smallest.y &&
            a.y1 <= smallest.y + smallest.h &&
            Math.abs(a.y1 - (smallest.y + smallest.h / 2)) < 12
        );
        outLabels.push({
          ...sh,
          x: round1(smallest.x + smallest.w / 2),
          y: round1(
            nearArrow
              ? Math.max(smallest.y + 10, smallest.y + smallest.h * 0.36)
              : smallest.y + smallest.h / 2
          ),
        });
      } else {
        outLabels.push(sh);
      }
    } else if (sh.t === 'p') {
      outPaths.push(sh);
    }
  }

  return [...outRects, ...outLines, ...outPaths, ...outArrows, ...outLabels];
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
