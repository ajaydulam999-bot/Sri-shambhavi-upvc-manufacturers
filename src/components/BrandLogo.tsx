import React, { useState } from 'react';

export const BRAND_LOGO_PATH =
  '/assets/aistudio/51387260-9241-4fb6-a74b-97c8ccf3b20e_8903da1d.png';

/**
 * Pixel crop window for the 853x1844 logo PNG (measured bbox: 50,425 -> 815,1269
 * with ~13px uniform breathing margin so the emblem never clips at edges).
 */
export const BRAND_LOGO_CROP = {
  sx: 38,
  sy: 412,
  sw: 789,
  sh: 870,
  srcW: 853,
  srcH: 1844,
} as const;

interface BrandLogoProps {
  /** Height in pixels; width scales proportionally to the cropped emblem (789:870). */
  height?: number;
  className?: string;
  alt?: string;
  /** When true, blends white PNG background cleanly onto tinted light surfaces. */
  blendMultiply?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  height = 56,
  className = '',
  alt = 'Sri Shambhavi uPVC Manufacturers Logo',
  blendMultiply = true,
}) => {
  const [failed, setFailed] = useState(false);
  const width = Math.round(height * (BRAND_LOGO_CROP.sw / BRAND_LOGO_CROP.sh));

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center rounded-sm border border-[#003371]/25 bg-[#F0F4F9] text-[#003371] font-bold select-none shrink-0 ${className}`}
        style={{ width, height, fontFamily: 'var(--font-serif)' }}
        aria-label={alt}
      >
        <span style={{ fontSize: Math.max(12, Math.round(height * 0.38)) }}>SS</span>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden shrink-0 ${className}`}
      style={{ width, height }}
    >
      <img
        src={BRAND_LOGO_PATH}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`absolute max-w-none select-none pointer-events-none ${
          blendMultiply ? 'mix-blend-multiply' : ''
        }`}
        style={{
          width: `${(BRAND_LOGO_CROP.srcW / BRAND_LOGO_CROP.sw) * 100}%`,
          height: 'auto',
          left: `${-(BRAND_LOGO_CROP.sx / BRAND_LOGO_CROP.sw) * 100}%`,
          top: `${-(BRAND_LOGO_CROP.sy / BRAND_LOGO_CROP.sh) * 100}%`,
        }}
      />
    </div>
  );
};
