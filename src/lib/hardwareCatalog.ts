import dHandleImg from '../assets/images/upvc_d_handle_1798658249106.jpg';
import doubleRollerImg from '../assets/images/upvc_double_roller_1798658249430.jpg';
import espagLockImg from '../assets/images/upvc_espagnolette_lock_1798658247492.jpg';
import hingeStayImg from '../assets/images/upvc_hinge_stay_1798658249065.jpg';
import leverHandleImg from '../assets/images/upvc_lever_handle_1798658245350.jpg';
import touchLockImg from '../assets/images/upvc_touch_lock_1798658246204.jpg';

export type HardwareCategory = 'lock' | 'handle' | 'roller' | 'hinge';

export interface HardwareCatalogItem {
  id: string;
  name: string;
  shortLabel: string;
  category: HardwareCategory;
  categoryLabel: string;
  bestFor: string;
  description: string;
  imageUrl: string;
  matchKeywords: string[];
}

export const HARDWARE_CATALOG: HardwareCatalogItem[] = [
  {
    id: 'touch-lock',
    name: 'Touch Lock',
    shortLabel: 'Touch Lock',
    category: 'lock',
    categoryLabel: 'Lock',
    bestFor: 'Sliding Windows',
    description: 'Flush recessed stainless thumb latch with keeper hook for smooth sliding windows.',
    imageUrl: touchLockImg,
    matchKeywords: ['touch lock', 'touch-lock', 'crescent lock', 'sliding lock', 'flush lock'],
  },
  {
    id: 'espagnolette-lock',
    name: 'Multi-Point Espagnolette Lock',
    shortLabel: 'Multi-Point Lock',
    category: 'lock',
    categoryLabel: 'Lock',
    bestFor: 'Casement & Doors',
    description: 'Vertical stainless steel locking rod with mushroom cams for tight multi-point security.',
    imageUrl: espagLockImg,
    matchKeywords: ['espagnolette', 'multi-point', 'multipoint', 'shootbolt', 'espag lock'],
  },
  {
    id: 'lever-handle',
    name: 'Pop-Up Lever Handle',
    shortLabel: 'Lever Handle',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Casement Windows',
    description: 'Ergonomic satin metallic lever handle on slim escutcheon plate with square spindle.',
    imageUrl: leverHandleImg,
    matchKeywords: ['lever handle', 'pop-up', 'popup', 'casement handle', 'espag handle', 'window handle'],
  },
  {
    id: 'd-handle',
    name: 'D-Type Balcony Handle',
    shortLabel: 'D-Type Handle',
    category: 'handle',
    categoryLabel: 'Handle',
    bestFor: 'Balcony Sliding Doors',
    description: 'Heavy-duty brushed pull handle with integrated key lock cylinder for patio sliding doors.',
    imageUrl: dHandleImg,
    matchKeywords: ['d-type', 'd type', 'balcony handle', 'pull handle', 'sliding door handle', 'd-handle'],
  },
  {
    id: 'double-rollers',
    name: 'SS 304 Double Rollers',
    shortLabel: 'SS Double Rollers',
    category: 'roller',
    categoryLabel: 'Rollers',
    bestFor: 'Sliding Windows & Doors',
    description: 'Precision height-adjustable tandem ball-bearing roller carriage for effortless gliding.',
    imageUrl: doubleRollerImg,
    matchKeywords: ['double roller', 'ss 304 roller', 'tandem roller', 'rollers', 'roller carriage'],
  },
  {
    id: 'hinge-stay',
    name: '3D Hinges & Friction Stay',
    shortLabel: '3D Hinge / Stay',
    category: 'hinge',
    categoryLabel: 'Hinges',
    bestFor: 'Casement & Doors',
    description: '3D adjustable heavy-duty door hinge paired with stainless 4-bar casement friction stay.',
    imageUrl: hingeStayImg,
    matchKeywords: ['3d heavy-duty', '3d hinge', 'door hinge', 'friction stay', 'hinges', '4-bar'],
  },
];

export const EXTRA_HARDWARE_CHIPS = [
  '1.5mm GI Steel Reinforcement',
  '1.8mm GI Steel Reinforcement',
  'EPDM Gasket + Finned Wool Pile',
];

export function isHardwareItemSelected(
  hardwareSpec: string | undefined | null,
  item: HardwareCatalogItem
): boolean {
  const lower = (hardwareSpec || '').toLowerCase();
  if (!lower.trim()) return false;
  if (lower.includes(item.name.toLowerCase())) return true;
  return item.matchKeywords.some((kw) => lower.includes(kw));
}

export function getMatchedHardwareItems(
  hardwareSpec: string | undefined | null
): HardwareCatalogItem[] {
  if (!hardwareSpec || !hardwareSpec.trim()) return [];
  return HARDWARE_CATALOG.filter((item) => isHardwareItemSelected(hardwareSpec, item));
}

export function getRecommendedHardwareSpec(windowType: string): string {
  switch (windowType) {
    case 'sliding-2':
    case 'sliding-2-5':
    case 'sliding-3':
    case 'sliding-4':
    case 'sliding-fixed-bottom':
    case 'sliding-fixed-top':
      return 'Touch Lock · SS 304 Double Rollers';
    case 'french-door':
    case 'french-sliding-door-3':
    case 'french-sliding-door-4':
      return 'D-Type Balcony Handle · SS 304 Double Rollers';
    case 'bi-fold-door':
      return 'Multi-Point Espagnolette Lock · D-Type Balcony Handle · 3D Hinges & Friction Stay · SS 304 Double Rollers';
    case 'casement-1':
    case 'casement-2':
    case 'casement-door':
    case 'casement-double-door':
      return 'Multi-Point Espagnolette Lock · Pop-Up Lever Handle · 3D Hinges & Friction Stay';
    case 'top-hung':
      return '3D Hinges & Friction Stay';
    case 'fixed':
    case 'louver-partition':
    case 'custom-sketch':
    default:
      return '';
  }
}

export function toggleHardwareItemInSpec(
  currentSpec: string,
  item: HardwareCatalogItem
): string {
  const trimmed = currentSpec.trim();
  const isSelected = isHardwareItemSelected(trimmed, item);
  if (isSelected) {
    const parts = trimmed
      .split(/\s*[·,]\s*/)
      .map((p) => p.trim())
      .filter((p) => {
        if (!p) return false;
        const low = p.toLowerCase();
        if (low === item.name.toLowerCase()) return false;
        if (item.matchKeywords.some((kw) => low.includes(kw))) return false;
        return true;
      });
    return parts.join(' · ');
  }
  const next = trimmed ? `${trimmed} · ${item.name}` : item.name;
  return next.slice(0, 200);
}

/**
 * Loads a bundled hardware image URL into a JPEG data URL suitable for jsPDF.
 * Always draws onto a pure white canvas so studio backgrounds match cleanly.
 */
export async function loadHardwareImageDataUrl(url: string): Promise<string | null> {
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
