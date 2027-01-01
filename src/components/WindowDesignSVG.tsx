import React, { useId } from 'react';
import {
  getFrameMeta,
  getGlassMeta,
  getSeriesMeta,
  toDisplayValue,
  type DisplayUnit,
  type FrameColor,
  type GlassType,
  type OpenDirection,
  type ProfileSeries,
  type WindowType,
} from '../types';
import {
  parseCustomSketch,
  parseCustomSketchMode,
  parseCustomSketchPhoto,
} from '../lib/sketchTypes';
import { autoPerfectSketch } from '../lib/sketchSmartSnap';

export interface WindowDesignProps {
  windowType: WindowType;
  profileSeries?: ProfileSeries;
  widthMm: number;
  heightMm: number;
  displayUnit?: DisplayUnit;
  frameColor: FrameColor;
  glassType: GlassType;
  hasMesh?: boolean;
  hasGrill?: boolean;
  hasTopFixed?: boolean;
  topFixedMm?: number;
  hasBottomFixed?: boolean;
  bottomFixedMm?: number;
  hasExhaustCutout?: boolean;
  openDirection?: OpenDirection;
  customSketch?: string;
  showDimensions?: boolean;
  compact?: boolean;
  className?: string;
}

export const WindowDesignSVG: React.FC<WindowDesignProps> = ({
  windowType,
  profileSeries = '80-series',
  widthMm,
  heightMm,
  displayUnit = 'ft',
  frameColor,
  glassType,
  hasMesh = false,
  hasGrill = false,
  hasTopFixed = false,
  topFixedMm = 350,
  hasBottomFixed = false,
  bottomFixedMm = 400,
  hasExhaustCutout = false,
  openDirection = 'both',
  customSketch,
  showDimensions = true,
  compact = false,
  className = '',
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const frame = getFrameMeta(frameColor);
  const glass = getGlassMeta(glassType);
  const series = getSeriesMeta(profileSeries);

  const safeW = Math.max(250, Math.min(10000, widthMm || 1200));
  const safeH = Math.max(250, Math.min(6000, heightMm || 1200));

  // Keep drawing inside a clean bounding canvas while preserving true proportions
  const canvasW = compact ? 140 : 420;
  const canvasH = compact ? 110 : 340;
  const padTop = showDimensions ? (compact ? 12 : 42) : compact ? 8 : 16;
  const padBottom = showDimensions ? (compact ? 8 : 26) : compact ? 8 : 16;
  const padLeft = showDimensions ? (compact ? 8 : 30) : compact ? 8 : 16;
  const padRight = showDimensions ? (compact ? 12 : 66) : compact ? 8 : 16;

  const availW = canvasW - padLeft - padRight;
  const availH = canvasH - padTop - padBottom;

  const aspect = safeW / safeH;
  let drawW = availW;
  let drawH = availW / aspect;
  if (drawH > availH) {
    drawH = availH;
    drawW = availH * aspect;
  }

  // Ensure extremely thin strips remain legible
  if (drawW < (compact ? 26 : 64)) {
    drawW = compact ? 26 : 64;
  }
  if (drawH < (compact ? 24 : 56)) {
    drawH = compact ? 24 : 56;
  }

  const x0 = padLeft + (availW - drawW) / 2;
  const y0 = padTop + (availH - drawH) / 2;

  const baseOuter = compact
    ? Math.max(4, Math.min(7, drawW * 0.055))
    : Math.max(8, Math.min(14, Math.min(drawW, drawH) * 0.05));
  const outerFrameT = Math.min(compact ? 9 : 19, baseOuter * series.frameScale);
  const sashT = compact ? Math.max(2.5, baseOuter * 0.6) : Math.max(5, baseOuter * 0.68);
  const mullionT = compact ? Math.max(2.5, baseOuter * 0.55) : Math.max(5, baseOuter * 0.62);

  // Inner clear aperture
  const innerX = x0 + outerFrameT;
  const innerY = y0 + outerFrameT;
  const innerW = Math.max(10, drawW - outerFrameT * 2);
  const innerH = Math.max(10, drawH - outerFrameT * 2);

  // Transom calculations
  const showTop = hasTopFixed || windowType === 'sliding-fixed-top';
  const showBottom = hasBottomFixed || windowType === 'sliding-fixed-bottom';
  const effectiveTopRatio = showTop
    ? Math.max(0.18, Math.min(0.42, (topFixedMm || safeH * 0.26) / safeH))
    : 0;
  const effectiveBotRatio = showBottom
    ? Math.max(0.18, Math.min(0.42, (bottomFixedMm || safeH * 0.26) / safeH))
    : 0;

  let topBandH = showTop ? innerH * effectiveTopRatio : 0;
  let botBandH = showBottom ? innerH * effectiveBotRatio : 0;
  if (topBandH + botBandH > innerH * 0.68) {
    const scale = (innerH * 0.68) / (topBandH + botBandH);
    topBandH *= scale;
    botBandH *= scale;
  }

  const mainY = innerY + topBandH + (showTop ? mullionT : 0);
  const mainH = Math.max(
    12,
    innerH - topBandH - botBandH - (showTop ? mullionT : 0) - (showBottom ? mullionT : 0)
  );
  const botY = mainY + mainH + (showBottom ? mullionT : 0);

  const glassGradId = `glass-${uid}`;
  const meshPatId = `mesh-${uid}`;
  const woodPatId = `wood-${uid}`;
  const dimArrowId = `arrow-${uid}`;

  const dimStroke = '#0F4C81';
  const strokeMain = frame.border;
  const isLightFrame = frameColor === 'white';
  const symbolStroke = isLightFrame ? '#0F4C81' : '#0F172A';
  const glassSymbolColor =
    glassType === 'tinted-grey' || glassType === 'tinted-blue' || glassType === 'tinted-bronze'
      ? '#FFFFFF'
      : '#0F4C81';

  const renderGrill = (gx: number, gy: number, gw: number, gh: number) => {
    if (!hasGrill || gw < 12 || gh < 12) return null;
    const cols = gw > (compact ? 42 : 95) ? 2 : 1;
    const rows = gh > (compact ? 42 : 95) ? 2 : 1;
    const lines: React.ReactNode[] = [];
    for (let c = 1; c <= cols; c++) {
      const lx = gx + (gw / (cols + 1)) * c;
      lines.push(
        <line
          key={`gv-${c}`}
          x1={lx}
          y1={gy}
          x2={lx}
          y2={gy + gh}
          stroke={isLightFrame ? '#475569' : '#1E293B'}
          strokeWidth={compact ? 0.9 : 1.8}
          strokeOpacity={0.75}
        />
      );
    }
    for (let r = 1; r <= rows; r++) {
      const ly = gy + (gh / (rows + 1)) * r;
      lines.push(
        <line
          key={`gh-${r}`}
          x1={gx}
          y1={ly}
          x2={gx + gw}
          y2={ly}
          stroke={isLightFrame ? '#475569' : '#1E293B'}
          strokeWidth={compact ? 0.9 : 1.8}
          strokeOpacity={0.75}
        />
      );
    }
    return <g>{lines}</g>;
  };

  const renderGlassPane = (
    gx: number,
    gy: number,
    gw: number,
    gh: number,
    opts?: {
      mesh?: boolean;
      arrow?: 'left' | 'right' | 'both' | null;
      hinge?: 'left' | 'right' | 'top' | null;
      exhaust?: boolean;
      louvers?: boolean;
      label?: string;
    }
  ) => {
    const safePaneW = Math.max(2, gw);
    const safePaneH = Math.max(2, gh);
    const cx = gx + safePaneW / 2;
    const cy = gy + safePaneH / 2;

    return (
      <g>
        <rect
          x={gx}
          y={gy}
          width={safePaneW}
          height={safePaneH}
          fill={`url(#${glassGradId})`}
          stroke={glass.double ? '#475569' : '#64748B'}
          strokeWidth={compact ? 0.6 : 0.9}
        />

        {/* DGU double-glazing inner seal */}
        {glass.double && safePaneW > 12 && safePaneH > 12 && (
          <rect
            x={gx + (compact ? 1.5 : 3.5)}
            y={gy + (compact ? 1.5 : 3.5)}
            width={safePaneW - (compact ? 3 : 7)}
            height={safePaneH - (compact ? 3 : 7)}
            fill="none"
            stroke="#334155"
            strokeWidth={compact ? 0.5 : 0.9}
            strokeDasharray={compact ? '2 1.5' : '4 2'}
            strokeOpacity={0.55}
          />
        )}

        {/* Specular architectural reflection */}
        {!opts?.louvers && (
          <polygon
            points={`${gx + safePaneW * 0.14},${gy} ${gx + safePaneW * 0.34},${gy} ${gx + safePaneW * 0.08},${gy + safePaneH * 0.72} ${gx},${gy + safePaneH * 0.52}`}
            fill="#FFFFFF"
            opacity={glass.frosted ? 0.25 : 0.42}
          />
        )}
        {!opts?.louvers && (
          <polygon
            points={`${gx + safePaneW * 0.46},${gy} ${gx + safePaneW * 0.56},${gy} ${gx + safePaneW * 0.16},${gy + safePaneH} ${gx + safePaneW * 0.08},${gy + safePaneH}`}
            fill="#FFFFFF"
            opacity={glass.frosted ? 0.16 : 0.28}
          />
        )}

        {/* Frosted subtle line texture */}
        {glass.frosted && (
          <rect
            x={gx}
            y={gy}
            width={safePaneW}
            height={safePaneH}
            fill="#FFFFFF"
            opacity={0.28}
          />
        )}

        {/* Louvers */}
        {opts?.louvers && (
          <g>
            {Array.from({ length: Math.max(4, Math.floor(safePaneH / (compact ? 7 : 15))) }).map(
              (_, idx, arr) => {
                const ly = gy + (safePaneH / (arr.length + 1)) * (idx + 1);
                return (
                  <line
                    key={idx}
                    x1={gx + 2}
                    y1={ly}
                    x2={gx + safePaneW - 2}
                    y2={ly - (compact ? 1.5 : 3)}
                    stroke="#475569"
                    strokeWidth={compact ? 1 : 2}
                    strokeOpacity={0.6}
                  />
                );
              }
            )}
          </g>
        )}

        {/* Safety / Georgian grill */}
        {renderGrill(gx, gy, safePaneW, safePaneH)}

        {/* Mosquito Mesh overlay */}
        {opts?.mesh && (
          <g>
            <rect
              x={gx}
              y={gy}
              width={safePaneW}
              height={safePaneH}
              fill={`url(#${meshPatId})`}
            />
            <rect
              x={gx}
              y={gy}
              width={safePaneW}
              height={safePaneH}
              fill="#0F172A"
              opacity={0.07}
            />
          </g>
        )}

        {/* Exhaust fan circular cutout */}
        {opts?.exhaust && (
          <g>
            <circle
              cx={cx}
              cy={cy}
              r={Math.min(safePaneW, safePaneH) * 0.34}
              fill="#F8FAFC"
              stroke="#334155"
              strokeWidth={compact ? 1.2 : 2.2}
              strokeDasharray={compact ? '2 1.5' : '4 3'}
            />
            <circle
              cx={cx}
              cy={cy}
              r={Math.min(safePaneW, safePaneH) * 0.1}
              fill="#64748B"
            />
            {[0, 90, 180, 270].map((deg) => {
              const rOuter = Math.min(safePaneW, safePaneH) * 0.28;
              const rad = (deg * Math.PI) / 180;
              return (
                <line
                  key={deg}
                  x1={cx}
                  y1={cy}
                  x2={cx + Math.cos(rad) * rOuter}
                  y2={cy + Math.sin(rad) * rOuter}
                  stroke="#64748B"
                  strokeWidth={compact ? 1 : 2.4}
                  strokeLinecap="round"
                />
              );
            })}
          </g>
        )}

        {/* Sliding arrows */}
        {opts?.arrow && !opts.exhaust && (
          <g stroke={glassSymbolColor} strokeWidth={compact ? 1 : 1.7} fill="none" strokeLinecap="round" strokeLinejoin="round">
            {opts.arrow === 'right' && (
              <>
                <line x1={cx - (compact ? 6 : 16)} y1={cy} x2={cx + (compact ? 6 : 16)} y2={cy} />
                <polyline points={`${cx + (compact ? 2 : 10)},${cy - (compact ? 2.5 : 5)} ${cx + (compact ? 6 : 16)},${cy} ${cx + (compact ? 2 : 10)},${cy + (compact ? 2.5 : 5)}`} />
              </>
            )}
            {opts.arrow === 'left' && (
              <>
                <line x1={cx + (compact ? 6 : 16)} y1={cy} x2={cx - (compact ? 6 : 16)} y2={cy} />
                <polyline points={`${cx - (compact ? 2 : 10)},${cy - (compact ? 2.5 : 5)} ${cx - (compact ? 6 : 16)},${cy} ${cx - (compact ? 2 : 10)},${cy + (compact ? 2.5 : 5)}`} />
              </>
            )}
            {opts.arrow === 'both' && (
              <>
                <line x1={cx - (compact ? 7 : 18)} y1={cy} x2={cx + (compact ? 7 : 18)} y2={cy} />
                <polyline points={`${cx - (compact ? 3 : 12)},${cy - (compact ? 2.5 : 4.5)} ${cx - (compact ? 7 : 18)},${cy} ${cx - (compact ? 3 : 12)},${cy + (compact ? 2.5 : 4.5)}`} />
                <polyline points={`${cx + (compact ? 3 : 12)},${cy - (compact ? 2.5 : 4.5)} ${cx + (compact ? 7 : 18)},${cy} ${cx + (compact ? 3 : 12)},${cy + (compact ? 2.5 : 4.5)}`} />
              </>
            )}
          </g>
        )}

        {/* Casement / Top-Hung hinge dashed triangles */}
        {opts?.hinge === 'left' && (
          <polyline
            points={`${gx + 1},${gy + 1} ${gx + safePaneW - 1},${cy} ${gx + 1},${gy + safePaneH - 1}`}
            fill="none"
            stroke={glassSymbolColor}
            strokeWidth={compact ? 0.9 : 1.4}
            strokeDasharray={compact ? '2.5 2' : '5 3.5'}
            strokeOpacity={0.8}
          />
        )}
        {opts?.hinge === 'right' && (
          <polyline
            points={`${gx + safePaneW - 1},${gy + 1} ${gx + 1},${cy} ${gx + safePaneW - 1},${gy + safePaneH - 1}`}
            fill="none"
            stroke={glassSymbolColor}
            strokeWidth={compact ? 0.9 : 1.4}
            strokeDasharray={compact ? '2.5 2' : '5 3.5'}
            strokeOpacity={0.8}
          />
        )}
        {opts?.hinge === 'top' && !opts.exhaust && (
          <polyline
            points={`${gx + 1},${gy + safePaneH - 1} ${cx},${gy + 1} ${gx + safePaneW - 1},${gy + safePaneH - 1}`}
            fill="none"
            stroke={glassSymbolColor}
            strokeWidth={compact ? 0.9 : 1.4}
            strokeDasharray={compact ? '2.5 2' : '5 3.5'}
            strokeOpacity={0.8}
          />
        )}

        {/* Pane caption in full view */}
        {!compact && opts?.label && safePaneW > 46 && safePaneH > 32 && (
          <text
            x={cx}
            y={opts.arrow || opts.hinge ? gy + safePaneH - 10 : cy + 4}
            textAnchor="middle"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="600"
            fill={glassSymbolColor}
            opacity={0.9}
          >
            {opts.label}
          </text>
        )}
      </g>
    );
  };

  const renderSash = (
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    opts?: {
      mesh?: boolean;
      arrow?: 'left' | 'right' | 'both' | null;
      hinge?: 'left' | 'right' | 'top' | null;
      handle?: 'left' | 'right' | 'bottom' | null;
      exhaust?: boolean;
      louvers?: boolean;
      label?: string;
    }
  ) => {
    const hW = compact ? 1.8 : 4;
    const hH = compact ? 7 : 18;
    return (
      <g>
        <rect
          x={sx}
          y={sy}
          width={sw}
          height={sh}
          fill={frame.swatch}
          stroke={strokeMain}
          strokeWidth={compact ? 0.8 : 1.2}
        />
        {frame.isWood && (
          <rect x={sx} y={sy} width={sw} height={sh} fill={`url(#${woodPatId})`} opacity={0.35} />
        )}
        {renderGlassPane(sx + sashT, sy + sashT, sw - sashT * 2, sh - sashT * 2, opts)}

        {/* Ergonomic window/door handle */}
        {opts?.handle === 'right' && (
          <rect
            x={sx + sw - sashT * 0.72}
            y={sy + sh / 2 - hH / 2}
            width={hW}
            height={hH}
            rx={1}
            fill={isLightFrame ? '#1E293B' : '#E2E8F0'}
          />
        )}
        {opts?.handle === 'left' && (
          <rect
            x={sx + sashT * 0.25}
            y={sy + sh / 2 - hH / 2}
            width={hW}
            height={hH}
            rx={1}
            fill={isLightFrame ? '#1E293B' : '#E2E8F0'}
          />
        )}
        {opts?.handle === 'bottom' && (
          <rect
            x={sx + sw / 2 - hH / 2}
            y={sy + sh - sashT * 0.72}
            width={hH}
            height={hW}
            rx={1}
            fill={isLightFrame ? '#1E293B' : '#E2E8F0'}
          />
        )}
      </g>
    );
  };

  // Build main section sashes based on windowType
  const renderMainSection = () => {
    const overlap = compact ? 2 : 5;

    switch (windowType) {
      case 'sliding-2':
      case 'sliding-fixed-bottom':
      case 'sliding-fixed-top':
      case 'french-door': {
        const panelW = (innerW + overlap) / 2;
        const leftIsMesh = hasMesh && windowType !== 'french-door' && false;
        return (
          <g>
            {/* Left track panel */}
            {renderSash(innerX, mainY, panelW, mainH, {
              arrow: 'right',
              handle: 'left',
              mesh: leftIsMesh,
              label: windowType === 'french-door' ? 'SLIDE' : 'S1',
            })}
            {/* Right overlapping track panel */}
            {renderSash(innerX + panelW - overlap, mainY, panelW, mainH, {
              arrow: 'left',
              handle: 'right',
              label: windowType === 'french-door' ? 'SLIDE' : 'S2',
            })}
            {/* Optional mesh indicator strip on 2-track with mesh */}
            {hasMesh && !compact && (
              <rect
                x={innerX + 2}
                y={mainY + 2}
                width={innerW - 4}
                height={mainH - 4}
                fill={`url(#${meshPatId})`}
                opacity={0.45}
                pointerEvents="none"
              />
            )}
          </g>
        );
      }

      case 'sliding-2-5': {
        // Authentic 2.5-track frame: 2 full glass sliding sashes + slim rear mesh track
        const panelW = (innerW + overlap) / 2;
        const meshW = Math.max(compact ? 12 : 34, panelW * 0.56);
        return (
          <g>
            {/* Rear 0.5 mosquito mesh track sliding sash */}
            {renderSash(innerX + innerW - meshW, mainY + (compact ? 1 : 2), meshW, mainH - (compact ? 2 : 4), {
              arrow: 'left',
              mesh: true,
              label: 'MESH',
            })}
            {/* Front 2 glass sliding sashes */}
            {renderSash(innerX, mainY, panelW, mainH, {
              arrow: 'right',
              handle: 'left',
              label: 'S1',
            })}
            {renderSash(innerX + panelW - overlap, mainY, panelW * 0.88, mainH, {
              arrow: 'left',
              handle: 'right',
              label: 'S2',
            })}
          </g>
        );
      }

      case 'sliding-3': {
        const panelW = (innerW + overlap * 2) / 3;
        return (
          <g>
            {renderSash(innerX, mainY, panelW, mainH, {
              arrow: 'right',
              handle: 'left',
              label: 'GL',
            })}
            {renderSash(innerX + panelW - overlap, mainY, panelW, mainH, {
              arrow: 'both',
              mesh: true,
              label: 'MESH',
            })}
            {renderSash(innerX + (panelW - overlap) * 2, mainY, panelW, mainH, {
              arrow: 'left',
              handle: 'right',
              label: 'GL',
            })}
          </g>
        );
      }

      case 'sliding-4': {
        const panelW = (innerW + overlap * 3) / 4;
        return (
          <g>
            {renderSash(innerX, mainY, panelW, mainH, {
              arrow: null,
              label: 'FX',
            })}
            {renderSash(innerX + panelW - overlap, mainY, panelW, mainH, {
              arrow: 'left',
              handle: 'right',
              label: 'SL',
            })}
            {renderSash(innerX + (panelW - overlap) * 2, mainY, panelW, mainH, {
              arrow: 'right',
              handle: 'left',
              label: 'SL',
            })}
            {renderSash(innerX + (panelW - overlap) * 3, mainY, panelW, mainH, {
              arrow: null,
              mesh: hasMesh,
              label: hasMesh ? 'MESH' : 'FX',
            })}
          </g>
        );
      }

      case 'casement-2': {
        const panelW = (innerW - mullionT) / 2;
        return (
          <g>
            {renderSash(innerX, mainY, panelW, mainH, {
              hinge: 'left',
              handle: 'right',
              mesh: hasMesh,
              label: 'OP',
            })}
            {/* Center Mullion */}
            <rect
              x={innerX + panelW}
              y={mainY}
              width={mullionT}
              height={mainH}
              fill={frame.swatch}
              stroke={strokeMain}
              strokeWidth={compact ? 0.6 : 1}
            />
            {renderSash(innerX + panelW + mullionT, mainY, panelW, mainH, {
              hinge: 'right',
              handle: 'left',
              mesh: hasMesh,
              label: 'OP',
            })}
          </g>
        );
      }

      case 'casement-1':
      case 'casement-door': {
        const hingeSide = openDirection === 'right' ? 'right' : 'left';
        const handleSide = hingeSide === 'left' ? 'right' : 'left';
        if (windowType === 'casement-door') {
          const kickH = mainH * 0.24;
          return (
            <g>
              <rect
                x={innerX}
                y={mainY}
                width={innerW}
                height={mainH}
                fill={frame.swatch}
                stroke={strokeMain}
                strokeWidth={compact ? 0.8 : 1.2}
              />
              {frame.isWood && (
                <rect x={innerX} y={mainY} width={innerW} height={mainH} fill={`url(#${woodPatId})`} opacity={0.35} />
              )}
              {renderGlassPane(innerX + sashT, mainY + sashT, innerW - sashT * 2, mainH - kickH - sashT * 1.5, {
                hinge: hingeSide,
                mesh: hasMesh,
                label: 'DOOR',
              })}
              {/* Solid bottom insulated uPVC door panel */}
              <rect
                x={innerX + sashT}
                y={mainY + mainH - kickH}
                width={innerW - sashT * 2}
                height={kickH - sashT}
                fill={frame.accent}
                stroke={strokeMain}
                strokeWidth={compact ? 0.6 : 1}
              />
              {/* Door lever handle */}
              <rect
                x={handleSide === 'right' ? innerX + innerW - sashT * 0.85 : innerX + sashT * 0.15}
                y={mainY + mainH * 0.52}
                width={compact ? 4 : 11}
                height={compact ? 2 : 4}
                rx={1}
                fill={isLightFrame ? '#0F172A' : '#E2E8F0'}
              />
            </g>
          );
        }
        return renderSash(innerX, mainY, innerW, mainH, {
          hinge: hingeSide,
          handle: handleSide,
          mesh: hasMesh,
          label: 'OP',
        });
      }

      case 'french-sliding-door-3': {
        const panelW = (innerW + overlap * 2) / 3;
        const barColor = strokeMain;
        const renderFrenchBars = (px: number, py: number, pw: number, ph: number) => {
          const insetX = px + sashT;
          const insetY = py + sashT;
          const insetW = Math.max(4, pw - sashT * 2);
          const insetH = Math.max(8, ph - sashT * 2);
          return (
            <g stroke={barColor} strokeWidth={compact ? 0.5 : 0.85} opacity={0.55} pointerEvents="none">
              <line x1={insetX} y1={insetY + insetH * 0.34} x2={insetX + insetW} y2={insetY + insetH * 0.34} />
              <line x1={insetX} y1={insetY + insetH * 0.68} x2={insetX + insetW} y2={insetY + insetH * 0.68} />
            </g>
          );
        };
        const p0x = innerX;
        const p1x = innerX + panelW - overlap;
        const p2x = innerX + (panelW - overlap) * 2;
        return (
          <g>
            {renderSash(p0x, mainY, panelW, mainH, {
              arrow: 'right',
              handle: 'left',
              label: 'SL',
            })}
            {renderFrenchBars(p0x, mainY, panelW, mainH)}
            {renderSash(p1x, mainY, panelW, mainH, {
              arrow: 'both',
              mesh: hasMesh,
              label: hasMesh ? 'MESH' : 'SL',
            })}
            {!hasMesh && renderFrenchBars(p1x, mainY, panelW, mainH)}
            {renderSash(p2x, mainY, panelW, mainH, {
              arrow: 'left',
              handle: 'right',
              label: 'SL',
            })}
            {renderFrenchBars(p2x, mainY, panelW, mainH)}
            {/* Bottom heavy threshold track */}
            <rect
              x={innerX}
              y={mainY + mainH - (compact ? 1.5 : 3.2)}
              width={innerW}
              height={compact ? 1.5 : 3.2}
              fill={frame.accent}
              stroke={strokeMain}
              strokeWidth={compact ? 0.4 : 0.7}
            />
          </g>
        );
      }

      case 'french-sliding-door-4': {
        const panelW = (innerW + overlap * 3) / 4;
        const barColor = strokeMain;
        const renderFrenchBars = (px: number, py: number, pw: number, ph: number) => {
          const insetX = px + sashT;
          const insetY = py + sashT;
          const insetW = Math.max(4, pw - sashT * 2);
          const insetH = Math.max(8, ph - sashT * 2);
          return (
            <g stroke={barColor} strokeWidth={compact ? 0.45 : 0.8} opacity={0.55} pointerEvents="none">
              <line x1={insetX} y1={insetY + insetH * 0.34} x2={insetX + insetW} y2={insetY + insetH * 0.34} />
              <line x1={insetX} y1={insetY + insetH * 0.68} x2={insetX + insetW} y2={insetY + insetH * 0.68} />
            </g>
          );
        };
        const p0x = innerX;
        const p1x = innerX + panelW - overlap;
        const p2x = innerX + (panelW - overlap) * 2;
        const p3x = innerX + (panelW - overlap) * 3;
        return (
          <g>
            {renderSash(p0x, mainY, panelW, mainH, {
              arrow: null,
              label: 'FX',
            })}
            {renderFrenchBars(p0x, mainY, panelW, mainH)}
            {renderSash(p1x, mainY, panelW, mainH, {
              arrow: 'left',
              handle: 'right',
              label: 'SL',
            })}
            {renderFrenchBars(p1x, mainY, panelW, mainH)}
            {renderSash(p2x, mainY, panelW, mainH, {
              arrow: 'right',
              handle: 'left',
              label: 'SL',
            })}
            {renderFrenchBars(p2x, mainY, panelW, mainH)}
            {renderSash(p3x, mainY, panelW, mainH, {
              arrow: null,
              mesh: hasMesh,
              label: hasMesh ? 'MESH' : 'FX',
            })}
            {!hasMesh && renderFrenchBars(p3x, mainY, panelW, mainH)}
            {/* Center meeting interlock line */}
            <line
              x1={innerX + innerW / 2}
              y1={mainY}
              x2={innerX + innerW / 2}
              y2={mainY + mainH}
              stroke={strokeMain}
              strokeWidth={compact ? 1 : 2}
            />
            {/* Bottom heavy threshold track */}
            <rect
              x={innerX}
              y={mainY + mainH - (compact ? 1.5 : 3.2)}
              width={innerW}
              height={compact ? 1.5 : 3.2}
              fill={frame.accent}
              stroke={strokeMain}
              strokeWidth={compact ? 0.4 : 0.7}
            />
          </g>
        );
      }

      case 'casement-double-door': {
        const panelW = (innerW - mullionT) / 2;
        const kickH = mainH * 0.23;
        const renderDoorLeaf = (lx: number, hinge: 'left' | 'right', handleSide: 'left' | 'right') => (
          <g>
            <rect
              x={lx}
              y={mainY}
              width={panelW}
              height={mainH}
              fill={frame.swatch}
              stroke={strokeMain}
              strokeWidth={compact ? 0.7 : 1.1}
            />
            {frame.isWood && (
              <rect x={lx} y={mainY} width={panelW} height={mainH} fill={`url(#${woodPatId})`} opacity={0.35} />
            )}
            {renderGlassPane(lx + sashT, mainY + sashT, panelW - sashT * 2, mainH - kickH - sashT * 1.5, {
              hinge,
              mesh: hasMesh,
              label: 'DOOR',
            })}
            <rect
              x={lx + sashT}
              y={mainY + mainH - kickH}
              width={panelW - sashT * 2}
              height={kickH - sashT}
              fill={frame.accent}
              stroke={strokeMain}
              strokeWidth={compact ? 0.5 : 0.9}
            />
            {/* Paired lever handle near center meeting stile */}
            <rect
              x={handleSide === 'right' ? lx + panelW - sashT * 0.88 - (compact ? 2 : 6) : lx + sashT * 0.25}
              y={mainY + mainH * 0.52}
              width={compact ? 4 : 10}
              height={compact ? 2 : 3.8}
              rx={1}
              fill={isLightFrame ? '#0F172A' : '#E2E8F0'}
            />
          </g>
        );
        return (
          <g>
            {renderDoorLeaf(innerX, 'left', 'right')}
            <rect
              x={innerX + panelW}
              y={mainY}
              width={mullionT}
              height={mainH}
              fill={frame.swatch}
              stroke={strokeMain}
              strokeWidth={compact ? 0.6 : 1}
            />
            {renderDoorLeaf(innerX + panelW + mullionT, 'right', 'left')}
          </g>
        );
      }

      case 'bi-fold-door': {
        const panels = 4;
        const gap = compact ? 0.8 : 1.6;
        const panelW = (innerW - gap * (panels - 1)) / panels;
        const foldLineStroke = isLightFrame ? '#1E3A8A' : '#E2E8F0';
        const renderFoldPair = (startIdx: number, peakDir: 'up' | 'down') => {
          const x1 = innerX + startIdx * (panelW + gap);
          const x2 = x1 + panelW + gap;
          const xMid = x1 + panelW + gap / 2;
          const xEnd = x2 + panelW;
          const yTop = mainY + sashT + (compact ? 2 : 4);
          const yBot = mainY + mainH - sashT - (compact ? 2 : 4);
          const yApex = peakDir === 'up' ? yTop : yBot;
          const yBase = peakDir === 'up' ? yBot : yTop;
          return (
            <polyline
              points={`${x1 + sashT},${yBase} ${xMid},${yApex} ${xEnd - sashT},${yBase}`}
              fill="none"
              stroke={foldLineStroke}
              strokeWidth={compact ? 0.65 : 1.15}
              strokeDasharray={compact ? '2 1.8' : '4 3'}
              opacity={0.78}
              pointerEvents="none"
            />
          );
        };
        return (
          <g>
            {Array.from({ length: panels }).map((_, i) => {
              const px = innerX + i * (panelW + gap);
              return (
                <g key={i}>
                  {renderSash(px, mainY, panelW, mainH, {
                    arrow: null,
                    handle: i === 1 ? 'right' : i === 2 ? 'left' : null,
                    label: compact ? undefined : `F${i + 1}`,
                  })}
                  {/* Folding pivot knuckles on alternating seams */}
                  {!compact && (i === 1 || i === 3) && (
                    <>
                      <rect x={px - gap * 0.9} y={mainY + mainH * 0.22} width={gap * 1.8 + 1.5} height={5} rx={1} fill="#475569" />
                      <rect x={px - gap * 0.9} y={mainY + mainH * 0.78} width={gap * 1.8 + 1.5} height={5} rx={1} fill="#475569" />
                    </>
                  )}
                </g>
              );
            })}
            {/* Bi-parting concertina fold chevrons (2 left, 2 right) */}
            {renderFoldPair(0, 'up')}
            {renderFoldPair(2, 'up')}
            {/* Top & bottom heavy guide rails */}
            <rect
              x={innerX}
              y={mainY}
              width={innerW}
              height={compact ? 1.4 : 2.8}
              fill={frame.accent}
              stroke={strokeMain}
              strokeWidth={compact ? 0.35 : 0.6}
            />
            <rect
              x={innerX}
              y={mainY + mainH - (compact ? 1.6 : 3.2)}
              width={innerW}
              height={compact ? 1.6 : 3.2}
              fill={frame.accent}
              stroke={strokeMain}
              strokeWidth={compact ? 0.35 : 0.6}
            />
          </g>
        );
      }

      case 'top-hung': {
        return renderSash(innerX, mainY, innerW, mainH, {
          hinge: 'top',
          handle: hasExhaustCutout ? null : 'bottom',
          exhaust: hasExhaustCutout,
          mesh: hasMesh,
          label: hasExhaustCutout ? '' : 'TH',
        });
      }

      case 'louver-partition': {
        const panelW = (innerW - mullionT * 2) / 3;
        return (
          <g>
            {renderGlassPane(innerX, mainY, panelW, mainH, { label: 'FX' })}
            <rect x={innerX + panelW} y={mainY} width={mullionT} height={mainH} fill={frame.swatch} stroke={strokeMain} strokeWidth={0.8} />
            {renderGlassPane(innerX + panelW + mullionT, mainY, panelW, mainH, { louvers: true })}
            <rect x={innerX + panelW * 2 + mullionT} y={mainY} width={mullionT} height={mainH} fill={frame.swatch} stroke={strokeMain} strokeWidth={0.8} />
            {renderGlassPane(innerX + panelW * 2 + mullionT * 2, mainY, panelW, mainH, { label: 'FX' })}
          </g>
        );
      }

      case 'custom-sketch': {
        const rawShapes = parseCustomSketch(customSketch);
        const mode = parseCustomSketchMode(customSketch);
        const photoUrl = parseCustomSketchPhoto(customSketch);

        if ((mode === 'photo' && photoUrl) || (rawShapes.length === 0 && photoUrl)) {
          const sxPhoto = (vx: number) => innerX + (vx / 100) * innerW;
          const syPhoto = (vy: number) => mainY + (vy / 100) * mainH;
          const overlayLabels = rawShapes.filter((s): s is Extract<typeof s, { t: 'x' }> => s.t === 'x');
          return (
            <g>
              <rect x={innerX} y={mainY} width={innerW} height={mainH} fill="#FFFFFF" />
              <image
                href={photoUrl}
                x={innerX + 2}
                y={mainY + 2}
                width={Math.max(2, innerW - 4)}
                height={Math.max(2, mainH - 4)}
                preserveAspectRatio="xMidYMid contain"
              />
              {!compact &&
                overlayLabels.map((lbl, i) => (
                  <g key={`pl-${i}`}>
                    <rect
                      x={sxPhoto(lbl.x) - Math.max(18, lbl.s.length * 3.6)}
                      y={syPhoto(lbl.y) - 8}
                      width={Math.max(36, lbl.s.length * 7.2)}
                      height={16}
                      rx={3}
                      fill="rgba(255,255,255,0.9)"
                      stroke="rgba(0,51,113,0.35)"
                      strokeWidth={0.75}
                    />
                    <text
                      x={sxPhoto(lbl.x)}
                      y={syPhoto(lbl.y) + 3.2}
                      textAnchor="middle"
                      fontSize={9}
                      fontWeight="700"
                      fill={lbl.c}
                    >
                      {lbl.s}
                    </text>
                  </g>
                ))}
            </g>
          );
        }

        const shapes = mode === '2d' ? rawShapes : autoPerfectSketch(rawShapes);
        if (shapes.length === 0) {
          return (
            <g>
              <rect
                x={innerX}
                y={mainY}
                width={innerW}
                height={mainH}
                fill="#F8FAFC"
                stroke="#64748B"
                strokeWidth={compact ? 0.7 : 1.1}
                strokeDasharray={compact ? '2 2' : '5 3'}
              />
              <line
                x1={innerX + innerW * 0.5}
                y1={mainY}
                x2={innerX + innerW * 0.5}
                y2={mainY + mainH}
                stroke="#CBD5E1"
                strokeWidth={compact ? 0.6 : 1}
              />
              <rect
                x={innerX + innerW * 0.5}
                y={mainY + mainH * 0.55}
                width={innerW * 0.5}
                height={mainH * 0.45}
                fill={`url(#${uid}_board)`}
                opacity={0.75}
              />
              <text
                x={innerX + innerW / 2}
                y={mainY + mainH / 2 + (compact ? 2 : 4)}
                textAnchor="middle"
                fontSize={compact ? 8 : 13}
                fontWeight="700"
                fill="#003371"
                letterSpacing={compact ? 0.4 : 1}
              >
                {compact ? 'DRAW' : 'TAP DRAW CUSTOM'}
              </text>
            </g>
          );
        }

        const sx = (vx: number) => innerX + (vx / 100) * innerW;
        const sy = (vy: number) => mainY + (vy / 100) * mainH;
        const scaleStroke = compact ? 0.65 : 1.25;

        // 2D plain drafting mode (only if user explicitly picked 2D)
        if (mode === '2d') {
          return (
            <g>
              <rect x={innerX} y={mainY} width={innerW} height={mainH} fill="#FFFFFF" />
              {shapes.map((sh, i) => {
                if (sh.t === 'r') {
                  const fillVal =
                    sh.fill === 'glass'
                      ? `url(#${glassGradId})`
                      : sh.fill === 'board'
                      ? `url(#${uid}_board)`
                      : sh.fill === 'fixed'
                      ? '#EFF6FF'
                      : 'none';
                  return (
                    <rect
                      key={i}
                      x={sx(sh.x)}
                      y={sy(sh.y)}
                      width={Math.max(1, (sh.w / 100) * innerW)}
                      height={Math.max(1, (sh.h / 100) * innerH)}
                      fill={fillVal}
                      stroke={sh.c}
                      strokeWidth={compact ? 1 : 2}
                    />
                  );
                }
                if (sh.t === 'l') {
                  return (
                    <line
                      key={i}
                      x1={sx(sh.x1)}
                      y1={sy(sh.y1)}
                      x2={sx(sh.x2)}
                      y2={sy(sh.y2)}
                      stroke={sh.c}
                      strokeWidth={sh.w * scaleStroke}
                      strokeLinecap="round"
                    />
                  );
                }
                if (sh.t === 'p') {
                  const pts: string[] = [];
                  for (let k = 0; k < sh.d.length - 1; k += 2) {
                    pts.push(`${k === 0 ? 'M' : 'L'} ${sx(sh.d[k]).toFixed(1)} ${sy(sh.d[k + 1]).toFixed(1)}`);
                  }
                  return (
                    <path
                      key={i}
                      d={pts.join(' ')}
                      fill="none"
                      stroke={sh.c}
                      strokeWidth={sh.w * scaleStroke}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  );
                }
                if (sh.t === 'a') {
                  const x1 = sx(sh.x1);
                  const y1 = sy(sh.y1);
                  const x2 = sx(sh.x2);
                  const y2 = sy(sh.y2);
                  const ang = Math.atan2(y2 - y1, x2 - x1);
                  const head = compact ? 4 : 8;
                  return (
                    <g key={i}>
                      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={sh.c} strokeWidth={compact ? 1 : 1.9} strokeLinecap="round" />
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
                      key={i}
                      x={sx(sh.x)}
                      y={sy(sh.y) + (compact ? 2 : 3.5)}
                      textAnchor="middle"
                      fontSize={compact ? 5.5 : 10.5}
                      fontWeight="700"
                      fill={sh.c}
                      letterSpacing={compact ? 0.1 : 0.4}
                    >
                      {sh.s}
                    </text>
                  );
                }
                return null;
              })}
            </g>
          );
        }

        // 3D Architectural CAD Designer Conversion (default)
        const rects = shapes.filter((s): s is Extract<typeof s, { t: 'r' }> => s.t === 'r');
        const lines = shapes.filter((s): s is Extract<typeof s, { t: 'l' }> => s.t === 'l');
        const paths = shapes.filter((s): s is Extract<typeof s, { t: 'p' }> => s.t === 'p');
        const arrows = shapes.filter((s): s is Extract<typeof s, { t: 'a' }> => s.t === 'a');
        const labels = shapes.filter((s): s is Extract<typeof s, { t: 'x' }> => s.t === 'x');
        const barThick = compact ? 3.2 : Math.max(6.5, mullionT * 0.92);
        const sashPad = compact ? 1.8 : Math.max(4, sashT * 0.72);
        const lightBevel = isLightFrame ? '#FFFFFF' : 'rgba(255,255,255,0.28)';
        const darkBevel = isLightFrame ? 'rgba(15,23,42,0.22)' : 'rgba(0,0,0,0.48)';

        return (
          <g>
            {/* Base realistic glass backing inside frame so empty areas look glazed */}
            <rect x={innerX} y={mainY} width={innerW} height={mainH} fill={`url(#${glassGradId})`} />

            {/* 3D Panels (Glass, Fixed, Box, Solid Insulated Board) */}
            {rects.map((sh, i) => {
              const rx = sx(sh.x);
              const ry = sy(sh.y);
              const rw = Math.max(3, (sh.w / 100) * innerW);
              const rh = Math.max(3, (sh.h / 100) * innerH);
              const inset = Math.min(sashPad, rw * 0.16, rh * 0.16);

              if (sh.fill === 'board') {
                const plankCount = rh > (compact ? 24 : 70) ? Math.min(5, Math.floor(rh / (compact ? 9 : 24))) : 0;
                return (
                  <g key={`r-${i}`}>
                    {/* Outer solid uPVC board frame */}
                    <rect
                      x={rx}
                      y={ry}
                      width={rw}
                      height={rh}
                      fill={frame.swatch}
                      stroke={strokeMain}
                      strokeWidth={compact ? 0.8 : 1.3}
                    />
                    {frame.isWood && (
                      <rect x={rx} y={ry} width={rw} height={rh} fill={`url(#${woodPatId})`} opacity={0.38} />
                    )}
                    {/* Recessed 3D insulated infill panel */}
                    <rect
                      x={rx + inset}
                      y={ry + inset}
                      width={Math.max(1, rw - inset * 2)}
                      height={Math.max(1, rh - inset * 2)}
                      fill={frame.accent}
                      stroke={darkBevel}
                      strokeWidth={compact ? 0.5 : 1}
                      opacity={0.9}
                    />
                    {frame.isWood && (
                      <rect
                        x={rx + inset}
                        y={ry + inset}
                        width={Math.max(1, rw - inset * 2)}
                        height={Math.max(1, rh - inset * 2)}
                        fill={`url(#${woodPatId})`}
                        opacity={0.32}
                      />
                    )}
                    {/* Top-left light bevel / Bottom-right shadow bevel */}
                    <polyline
                      points={`${rx + inset},${ry + rh - inset} ${rx + inset},${ry + inset} ${rx + rw - inset},${ry + inset}`}
                      fill="none"
                      stroke={lightBevel}
                      strokeWidth={compact ? 0.5 : 1.2}
                      opacity={0.55}
                    />
                    <polyline
                      points={`${rx + rw - inset},${ry + inset} ${rx + rw - inset},${ry + rh - inset} ${rx + inset},${ry + rh - inset}`}
                      fill="none"
                      stroke={darkBevel}
                      strokeWidth={compact ? 0.5 : 1.2}
                    />
                    {/* Subtle tongue-and-groove horizontal panel seams */}
                    {!compact && plankCount > 1 && Array.from({ length: plankCount - 1 }).map((_, k) => {
                      const py = ry + inset + ((rh - inset * 2) * (k + 1)) / plankCount;
                      return (
                        <g key={k}>
                          <line x1={rx + inset + 2} y1={py} x2={rx + rw - inset - 2} y2={py} stroke={darkBevel} strokeWidth={0.75} />
                          <line x1={rx + inset + 2} y1={py + 1} x2={rx + rw - inset - 2} y2={py + 1} stroke={lightBevel} strokeWidth={0.6} opacity={0.45} />
                        </g>
                      );
                    })}
                  </g>
                );
              }

              // Glass / Fixed / Box rendered as extruded 3D uPVC sash + reflective glazing
              const gx = rx + inset;
              const gy = ry + inset;
              const gw = Math.max(1, rw - inset * 2);
              const gh = Math.max(1, rh - inset * 2);
              return (
                <g key={`r-${i}`}>
                  <rect
                    x={rx}
                    y={ry}
                    width={rw}
                    height={rh}
                    fill={frame.swatch}
                    stroke={strokeMain}
                    strokeWidth={compact ? 0.8 : 1.3}
                  />
                  {frame.isWood && (
                    <rect x={rx} y={ry} width={rw} height={rh} fill={`url(#${woodPatId})`} opacity={0.36} />
                  )}
                  <rect
                    x={gx}
                    y={gy}
                    width={gw}
                    height={gh}
                    fill={`url(#${glassGradId})`}
                    stroke={strokeMain}
                    strokeWidth={compact ? 0.45 : 0.9}
                  />
                  {/* DGU double-glazing spacer rim */}
                  {glass.double && !compact && gw > 14 && gh > 14 && (
                    <rect
                      x={gx + 3}
                      y={gy + 3}
                      width={gw - 6}
                      height={gh - 6}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={1.1}
                      opacity={0.7}
                    />
                  )}
                  {/* Frosted acid-etched finish overlay */}
                  {glass.frosted && (
                    <rect x={gx} y={gy} width={gw} height={gh} fill="#FFFFFF" opacity={0.34} />
                  )}
                  {/* Architectural diagonal glass specular reflection */}
                  <polygon
                    points={`${gx + gw * 0.12},${gy + gh} ${gx + gw * 0.34},${gy} ${gx + gw * 0.47},${gy} ${gx + gw * 0.25},${gy + gh}`}
                    fill="#FFFFFF"
                    opacity={compact ? 0.24 : 0.34}
                  />
                  <polygon
                    points={`${gx + gw * 0.56},${gy + gh} ${gx + gw * 0.72},${gy} ${gx + gw * 0.78},${gy} ${gx + gw * 0.62},${gy + gh}`}
                    fill="#FFFFFF"
                    opacity={compact ? 0.14 : 0.2}
                  />
                  {/* Inner frame highlight bevel */}
                  <line x1={rx + 1} y1={ry + 1} x2={rx + rw - 1} y2={ry + 1} stroke={lightBevel} strokeWidth={compact ? 0.4 : 1} opacity={0.6} />
                </g>
              );
            })}

            {/* Drawn Divider Lines converted into extruded 3D uPVC Mullions & Transoms */}
            {lines.map((sh, i) => {
              const x1 = sx(sh.x1);
              const y1 = sy(sh.y1);
              const x2 = sx(sh.x2);
              const y2 = sy(sh.y2);
              return (
                <g key={`l-${i}`}>
                  {/* Subtle drop shadow under mullion */}
                  <line
                    x1={x1 + (compact ? 0.4 : 1)}
                    y1={y1 + (compact ? 0.4 : 1)}
                    x2={x2 + (compact ? 0.4 : 1)}
                    y2={y2 + (compact ? 0.4 : 1)}
                    stroke="#0F172A"
                    strokeWidth={barThick + (compact ? 0.4 : 1.2)}
                    opacity={0.14}
                    strokeLinecap="butt"
                  />
                  {/* Dark outer edge */}
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={strokeMain}
                    strokeWidth={barThick + (compact ? 0.9 : 2)}
                    strokeLinecap="butt"
                  />
                  {/* Real frame color core */}
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={frame.swatch}
                    strokeWidth={barThick}
                    strokeLinecap="butt"
                  />
                  {/* Bevel highlight ridge */}
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={lightBevel}
                    strokeWidth={Math.max(0.6, barThick * 0.22)}
                    opacity={0.5}
                    strokeLinecap="butt"
                  />
                </g>
              );
            })}

            {/* Freehand Pen Strokes rendered as crisp architectural dark mark/bar */}
            {paths.map((sh, i) => {
              const pts: string[] = [];
              for (let k = 0; k < sh.d.length - 1; k += 2) {
                pts.push(`${k === 0 ? 'M' : 'L'} ${sx(sh.d[k]).toFixed(1)} ${sy(sh.d[k + 1]).toFixed(1)}`);
              }
              return (
                <path
                  key={`p-${i}`}
                  d={pts.join(' ')}
                  fill="none"
                  stroke={sh.c}
                  strokeWidth={sh.w * scaleStroke}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            })}

            {/* Slide / Open Arrows + realistic 3D sash handle bar */}
            {arrows.map((sh, i) => {
              const x1 = sx(sh.x1);
              const y1 = sy(sh.y1);
              const x2 = sx(sh.x2);
              const y2 = sy(sh.y2);
              const ang = Math.atan2(y2 - y1, x2 - x1);
              const head = compact ? 4.5 : 8.5;
              const isHoriz = Math.abs(x2 - x1) >= Math.abs(y2 - y1);
              const handleColor = isLightFrame ? '#1E293B' : '#E2E8F0';
              return (
                <g key={`a-${i}`}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={sh.c}
                    strokeWidth={compact ? 1 : 2}
                    strokeLinecap="round"
                  />
                  <polygon
                    points={`${x2},${y2} ${x2 - head * Math.cos(ang - 0.45)},${y2 - head * Math.sin(ang - 0.45)} ${x2 - head * Math.cos(ang + 0.45)},${y2 - head * Math.sin(ang + 0.45)}`}
                    fill={sh.c}
                  />
                  {!compact && isHoriz && (
                    <rect
                      x={x1 + (x1 < x2 ? -7 : 3)}
                      y={y1 - 8}
                      width={4}
                      height={16}
                      rx={1.2}
                      fill={handleColor}
                      stroke="#FFFFFF"
                      strokeWidth={0.5}
                      opacity={0.92}
                    />
                  )}
                </g>
              );
            })}

            {/* Engineering Labels inside clean translucent micro-pills */}
            {labels.map((sh, i) => {
              const lx = sx(sh.x);
              const ly = sy(sh.y);
              const fontSize = compact ? 5.2 : 9.2;
              const pillW = Math.max(compact ? 18 : 34, sh.s.length * fontSize * 0.66 + (compact ? 6 : 12));
              const pillH = compact ? 8 : 16;
              return (
                <g key={`x-${i}`}>
                  {!compact && (
                    <rect
                      x={lx - pillW / 2}
                      y={ly - pillH / 2}
                      width={pillW}
                      height={pillH}
                      rx={3}
                      fill="rgba(255,255,255,0.88)"
                      stroke="rgba(15,23,42,0.18)"
                      strokeWidth={0.75}
                    />
                  )}
                  <text
                    x={lx}
                    y={ly + (compact ? 1.8 : 3.2)}
                    textAnchor="middle"
                    fontSize={fontSize}
                    fontWeight="700"
                    fill={sh.c}
                    letterSpacing={compact ? 0.1 : 0.45}
                  >
                    {sh.s}
                  </text>
                </g>
              );
            })}
          </g>
        );
      }

      case 'fixed':
      default: {
        return renderGlassPane(innerX, mainY, innerW, mainH, { label: 'FIXED' });
      }
    }
  };

  const widthLabel = `${toDisplayValue(safeW, displayUnit)} ${displayUnit}`;
  const heightLabel = `${toDisplayValue(safeH, displayUnit)} ${displayUnit}`;

  return (
    <svg
      viewBox={`0 0 ${canvasW} ${canvasH}`}
      className={`w-full h-auto select-none ${className}`}
      role="img"
      aria-label={`${windowType} window elevation drawing, ${widthLabel} by ${heightLabel}`}
    >
      <defs>
        <linearGradient id={glassGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={glass.fillTop} />
          <stop offset="100%" stopColor={glass.fillBottom} />
        </linearGradient>

        <pattern id={meshPatId} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M 6 0 L 0 0 0 6" fill="none" stroke="#334155" strokeWidth="0.65" opacity="0.65" />
          <path d="M 0 0 L 6 6" fill="none" stroke="#64748B" strokeWidth="0.35" opacity="0.3" />
        </pattern>

        <pattern id={woodPatId} width="18" height="10" patternUnits="userSpaceOnUse">
          <path
            d="M0 3 Q 4.5 1, 9 3 T 18 3 M0 8 Q 4.5 6, 9 8 T 18 8"
            fill="none"
            stroke="#2B1B12"
            strokeWidth="0.9"
            opacity="0.45"
          />
        </pattern>

        <pattern id={`${uid}_board`} width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#E2E8F0" />
          <path d="M 0 8 L 8 0 M -2 2 L 2 -2 M 6 10 L 10 6" stroke="#94A3B8" strokeWidth="1" opacity="0.7" />
        </pattern>

        <marker
          id={dimArrowId}
          viewBox="0 0 10 10"
          refX="5"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill={dimStroke} />
        </marker>
      </defs>

      {/* Outer Frame Shadow (subtle architectural depth) */}
      {!compact && (
        <rect
          x={x0 + 4}
          y={y0 + 5}
          width={drawW}
          height={drawH}
          fill="#0F172A"
          opacity={0.07}
          rx={1}
        />
      )}

      {/* Outer uPVC Welded Frame */}
      <rect
        x={x0}
        y={y0}
        width={drawW}
        height={drawH}
        fill={frame.swatch}
        stroke={strokeMain}
        strokeWidth={compact ? 1 : 1.5}
      />
      {frame.isWood && (
        <rect x={x0} y={y0} width={drawW} height={drawH} fill={`url(#${woodPatId})`} opacity={0.35} />
      )}

      {/* Welded 45° Corner Miter Lines */}
      <g stroke={strokeMain} strokeWidth={compact ? 0.5 : 0.9} opacity={0.65}>
        <line x1={x0} y1={y0} x2={innerX} y2={innerY} />
        <line x1={x0 + drawW} y1={y0} x2={innerX + innerW} y2={innerY} />
        <line x1={x0} y1={y0 + drawH} x2={innerX} y2={innerY + innerH} />
        <line x1={x0 + drawW} y1={y0 + drawH} x2={innerX + innerW} y2={innerY + innerH} />
      </g>

      {/* Top Fixed Transom */}
      {showTop && (
        <g>
          {renderGlassPane(innerX, innerY, innerW, topBandH, { label: 'FIX' })}
          <rect
            x={innerX}
            y={innerY + topBandH}
            width={innerW}
            height={mullionT}
            fill={frame.swatch}
            stroke={strokeMain}
            strokeWidth={compact ? 0.6 : 1}
          />
        </g>
      )}

      {/* Main Window / Door Section */}
      {renderMainSection()}

      {/* Bottom Fixed Panel */}
      {showBottom && (
        <g>
          <rect
            x={innerX}
            y={mainY + mainH}
            width={innerW}
            height={mullionT}
            fill={frame.swatch}
            stroke={strokeMain}
            strokeWidth={compact ? 0.6 : 1}
          />
          {renderGlassPane(innerX, botY, innerW, botBandH, { label: 'FIX' })}
        </g>
      )}

      {/* Outer Dimension Callout Lines */}
      {showDimensions && !compact && (
        <g>
          {/* Top Width Line */}
          <line x1={x0} y1={y0 - 6} x2={x0} y2={y0 - 22} stroke={dimStroke} strokeWidth="0.9" opacity={0.55} />
          <line
            x1={x0 + drawW}
            y1={y0 - 6}
            x2={x0 + drawW}
            y2={y0 - 22}
            stroke={dimStroke}
            strokeWidth="0.9"
            opacity={0.55}
          />
          <line
            x1={x0 + 3}
            y1={y0 - 15}
            x2={x0 + drawW - 3}
            y2={y0 - 15}
            stroke={dimStroke}
            strokeWidth="1.2"
            markerStart={`url(#${dimArrowId})`}
            markerEnd={`url(#${dimArrowId})`}
          />
          <rect
            x={x0 + drawW / 2 - 34}
            y={y0 - 26}
            width="68"
            height="17"
            fill="#FFFFFF"
            opacity={0.92}
            rx={3}
          />
          <text
            x={x0 + drawW / 2}
            y={y0 - 14}
            textAnchor="middle"
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="600"
            fill={dimStroke}
          >
            {widthLabel}
          </text>

          {/* Right Height Line */}
          <line
            x1={x0 + drawW + 6}
            y1={y0}
            x2={x0 + drawW + 22}
            y2={y0}
            stroke={dimStroke}
            strokeWidth="0.9"
            opacity={0.55}
          />
          <line
            x1={x0 + drawW + 6}
            y1={y0 + drawH}
            x2={x0 + drawW + 22}
            y2={y0 + drawH}
            stroke={dimStroke}
            strokeWidth="0.9"
            opacity={0.55}
          />
          <line
            x1={x0 + drawW + 15}
            y1={y0 + 3}
            x2={x0 + drawW + 15}
            y2={y0 + drawH - 3}
            stroke={dimStroke}
            strokeWidth="1.2"
            markerStart={`url(#${dimArrowId})`}
            markerEnd={`url(#${dimArrowId})`}
          />
          <g transform={`translate(${x0 + drawW + 30}, ${y0 + drawH / 2}) rotate(90)`}>
            <rect x="-34" y="-11" width="68" height="17" fill="#FFFFFF" opacity={0.92} rx={3} />
            <text
              x="0"
              y="1"
              textAnchor="middle"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="600"
              fill={dimStroke}
            >
              {heightLabel}
            </text>
          </g>

          {/* Inside View caption */}
          <text
            x={x0 + drawW / 2}
            y={y0 + drawH + 17}
            textAnchor="middle"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
            fill="#64748B"
            letterSpacing="0.04em"
          >
            {series.shortLabel.toUpperCase()} · {Math.round(safeW)} × {Math.round(safeH)} mm
          </text>
        </g>
      )}

      {/* Subtle frame color border highlight for white frames */}
      {isLightFrame && (
        <rect
          x={x0}
          y={y0}
          width={drawW}
          height={drawH}
          fill="none"
          stroke="#64748B"
          strokeWidth={compact ? 0.6 : 0.9}
        />
      )}

      {/* Subtle dark divider stroke unused guard */}
      <title>{`${windowType} - ${symbolStroke}`}</title>
    </svg>
  );
};
