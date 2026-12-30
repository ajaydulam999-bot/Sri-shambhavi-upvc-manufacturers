import anthraciteImg from '../assets/images/upvc_profile_anthracite.jpg';
import darkWalnutImg from '../assets/images/upvc_profile_dark_walnut_1798658802385.jpg';
import goldenOakImg from '../assets/images/upvc_profile_golden_oak_1798658800907.jpg';
import matteBlackImg from '../assets/images/upvc_profile_matte_black.jpg';
import pureWhiteImg from '../assets/images/upvc_profile_pure_white.jpg';

import clear5mmImg from '../assets/images/upvc_glass_clear_5mm.jpg';
import dguDoubleImg from '../assets/images/upvc_glass_dgu_double_1798658803959.jpg';
import frostedImg from '../assets/images/upvc_glass_frosted.jpg';
import tintedBlueImg from '../assets/images/upvc_glass_tinted_blue_1798658802596.jpg';
import tintedBronzeImg from '../assets/images/upvc_glass_tinted_bronze_1798658803434.jpg';
import tintedGreyImg from '../assets/images/upvc_glass_tinted_grey_1798658803374.jpg';
import toughened8mmImg from '../assets/images/upvc_glass_toughened_8mm.jpg';

import type { FrameColor, GlassType } from '../types';

export interface ProfileFinishItem {
  id: FrameColor;
  name: string;
  shortLabel: string;
  finishType: string;
  sourceLabel: string;
  swatchHex: string;
  description: string;
  imageUrl: string;
}

export interface GlassFinishItem {
  id: GlassType;
  name: string;
  shortLabel: string;
  thicknessLabel: string;
  categoryLabel: string;
  description: string;
  imageUrl: string;
}

/**
 * Real laminated profile textures sourced from ProMax uPVC color catalog
 * (Pure White, Anthracite Grey, Golden Oak, Dark Walnut, Matte Black).
 */
export const PROFILE_FINISH_CATALOG: ProfileFinishItem[] = [
  {
    id: 'white',
    name: 'Pure White',
    shortLabel: 'Pure White',
    finishType: 'Smooth Satin uPVC',
    sourceLabel: 'ProMax uPVC Standard',
    swatchHex: '#F8FAFC',
    description: 'UV-stabilized lead-free satin white extrusion engineered against yellowing in Indian climates.',
    imageUrl: pureWhiteImg,
  },
  {
    id: 'anthracite',
    name: 'Anthracite Grey',
    shortLabel: 'Anthracite',
    finishType: 'Laminated Foil Finish',
    sourceLabel: 'ProMax uPVC Laminated',
    swatchHex: '#3E4651',
    description: 'Contemporary deep slate-grey exterior-grade embossed foil finish for modern architectural facades.',
    imageUrl: anthraciteImg,
  },
  {
    id: 'golden-oak',
    name: 'Golden Oak',
    shortLabel: 'Golden Oak',
    finishType: 'Woodgrain Foil Finish',
    sourceLabel: 'ProMax uPVC Laminated',
    swatchHex: '#A96E38',
    description: 'Warm honey-amber straight woodgrain laminated foil offering classic timber beauty with zero upkeep.',
    imageUrl: goldenOakImg,
  },
  {
    id: 'dark-walnut',
    name: 'Dark Walnut',
    shortLabel: 'Dark Walnut',
    finishType: 'Woodgrain Foil Finish',
    sourceLabel: 'ProMax uPVC Laminated',
    swatchHex: '#4F3424',
    description: 'Deep espresso hardwood embossed woodgrain foil bonded with heat-cured exterior PUR lamination.',
    imageUrl: darkWalnutImg,
  },
  {
    id: 'matte-black',
    name: 'Matte Black',
    shortLabel: 'Matte Black',
    finishType: 'Laminated Foil Finish',
    sourceLabel: 'ProMax uPVC Laminated',
    swatchHex: '#1F2429',
    description: 'Bold velvety matte charcoal-black architectural foil finish built for high-contrast luxury frames.',
    imageUrl: matteBlackImg,
  },
];

/**
 * 3D studio-rendered architectural glass color samples matching every GlassType option.
 */
export const GLASS_FINISH_CATALOG: GlassFinishItem[] = [
  {
    id: 'clear-5mm',
    name: 'Clear Float Glass (5mm)',
    shortLabel: 'Clear 5mm',
    thicknessLabel: '5mm Single Pane',
    categoryLabel: 'Clear Glazing',
    description: 'High-clarity distortion-free float glass with authentic pale green polished edge for maximum daylight.',
    imageUrl: clear5mmImg,
  },
  {
    id: 'tinted-grey',
    name: 'Grey Tinted Glass (5mm)',
    shortLabel: 'Grey Tinted',
    thicknessLabel: '5mm Heat-Control',
    categoryLabel: 'Tinted Glass',
    description: 'Smoky dark grey body-tinted architectural glass reducing harsh glare and daytime solar heat gain.',
    imageUrl: tintedGreyImg,
  },
  {
    id: 'tinted-bronze',
    name: 'Bronze Tinted Glass (5mm)',
    shortLabel: 'Bronze Tinted',
    thicknessLabel: '5mm Heat-Control',
    categoryLabel: 'Tinted Glass',
    description: 'Warm bronze-amber tinted glass complementing Golden Oak and Dark Walnut laminated window frames.',
    imageUrl: tintedBronzeImg,
  },
  {
    id: 'tinted-blue',
    name: 'Blue Reflective Glass',
    shortLabel: 'Blue Reflective',
    thicknessLabel: '5mm Solar Reflective',
    categoryLabel: 'Reflective Glass',
    description: 'Ocean sapphire solar-reflective coating delivering daytime exterior privacy and strong heat reflection.',
    imageUrl: tintedBlueImg,
  },
  {
    id: 'frosted',
    name: 'Frosted / Acid-Etched',
    shortLabel: 'Frosted',
    thicknessLabel: '5mm Privacy Glass',
    categoryLabel: 'Privacy Glass',
    description: 'Satin acid-etched translucent privacy glass softening daylight—ideal for bathrooms, kitchens, and utility areas.',
    imageUrl: frostedImg,
  },
  {
    id: 'dgu-double',
    name: 'DGU Double Glazed (18mm)',
    shortLabel: 'DGU Double',
    thicknessLabel: '5+12+5mm Insulated',
    categoryLabel: 'Acoustic & Thermal',
    description: 'Hermetically sealed twin glass unit with perforated aluminum spacer bar for superior noise and AC insulation.',
    imageUrl: dguDoubleImg,
  },
  {
    id: 'toughened-8mm',
    name: 'Toughened Safety Glass (8mm)',
    shortLabel: 'Toughened 8mm',
    thicknessLabel: '8mm Tempered Safety',
    categoryLabel: 'Safety Glazing',
    description: 'Heat-tempered thick architectural safety glass offering high impact strength for balcony doors and large spans.',
    imageUrl: toughened8mmImg,
  },
];

export function getProfileFinish(color: FrameColor): ProfileFinishItem {
  return PROFILE_FINISH_CATALOG.find((p) => p.id === color) ?? PROFILE_FINISH_CATALOG[0];
}

export function getGlassFinish(glass: GlassType): GlassFinishItem {
  return GLASS_FINISH_CATALOG.find((g) => g.id === glass) ?? GLASS_FINISH_CATALOG[0];
}

/**
 * Loads a bundled material image into a compact pure-white-backed JPEG data URL for jsPDF.
 */
export async function loadMaterialImageDataUrl(url: string): Promise<string | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => resolve(i);
      i.onerror = (err) => reject(err);
      i.src = url;
    });
    const size = 280;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = (size - dw) / 2;
    const dy = (size - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
    return canvas.toDataURL('image/jpeg', 0.9);
  } catch {
    return null;
  }
}
