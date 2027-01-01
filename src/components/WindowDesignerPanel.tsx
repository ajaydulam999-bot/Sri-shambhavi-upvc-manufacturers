import React, { useMemo, useState } from 'react';
import { Check, Minus, PenTool, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  GLASS_SPEC_PRESETS,
  GLASS_TYPES,
  PROFILE_BRAND_PRESETS,
  PROFILE_SERIES,
  ROOM_PRESETS,
  WINDOW_TYPES,
  calculateItemPricing,
  formatDimensions,
  formatINR,
  fromDisplayValue,
  getFrameMeta,
  getGlassMeta,
  getSeriesMeta,
  getWindowMeta,
  makeSafeId,
  toDisplayValue,
  type CompanySettings,
  type DisplayUnit,
  type FrameColor,
  type GlassType,
  type OpenDirection,
  type ProfileSeries,
  type QuotationItem,
  type WindowType,
} from '../types';
import {
  EXTRA_HARDWARE_CHIPS,
  HARDWARE_CATALOG,
  HARDWARE_CATEGORIES,
  addCustomHardwareToSpec,
  getMatchedHardwareItems,
  getRecommendedHardwareSpec,
  isHardwareItemSelected,
  toggleHardwareItemInSpec,
  type HardwareCategory,
} from '../lib/hardwareCatalog';
import {
  GLASS_FINISH_CATALOG,
  PROFILE_FINISH_CATALOG,
  getGlassFinish,
  getProfileFinish,
} from '../lib/materialCatalog';
import { CustomSketchPadModal } from './CustomSketchPadModal';
import { WindowDesignSVG } from './WindowDesignSVG';

interface WindowDesignerPanelProps {
  quoteId: string;
  ownerId: string;
  items: QuotationItem[];
  settings: CompanySettings;
  isLocked: boolean;
  onAddOrUpdateItem: (item: QuotationItem, isEdit: boolean) => void;
  onDeleteItem: (itemId: string) => void;
  onDuplicateItem: (item: QuotationItem) => void;
}

const CATEGORIES: ('All' | 'Windows' | 'Doors' | 'Special')[] = [
  'All',
  'Windows',
  'Doors',
  'Special',
];

function getCodePrefixForType(windowType: WindowType): string {
  const meta = getWindowMeta(windowType);
  if (meta.category === 'Doors') return 'D';
  if (windowType === 'top-hung') return 'V';
  if (windowType === 'louver-partition') return 'P';
  if (windowType === 'custom-sketch') return 'C';
  return 'W';
}

function getNextWindowCode(items: QuotationItem[], windowType: WindowType): string {
  const prefix = getCodePrefixForType(windowType);
  const usedNums = items
    .map((it) => {
      const m = it.code.trim().toUpperCase().match(new RegExp(`^${prefix}(\\d+)$`));
      return m ? Number(m[1]) : 0;
    })
    .filter((n) => n > 0);
  const nextNum = usedNums.length > 0 ? Math.max(...usedNums) + 1 : 1;
  return `${prefix}${nextNum}`;
}

function createDraft(
  nextIndex: number,
  quoteId: string,
  ownerId: string,
  unit: DisplayUnit = 'ft',
  series: ProfileSeries = '80-series',
  carry?: {
    code?: string;
    windowType?: WindowType;
    profileBrand?: string;
    frameColor?: FrameColor;
    glassType?: GlassType;
    glassSpec?: string;
    hasGrill?: boolean;
    autoHardware?: boolean;
  }
): Omit<
  QuotationItem,
  'areaSqFt' | 'ratePerSqFt' | 'meshAddonSqFt' | 'grillAddonSqFt' | 'exhaustFlatCharge' | 'lineTotal'
> {
  const wt = carry?.windowType ?? 'sliding-3';
  const meta = getWindowMeta(wt);
  const gt = carry?.glassType ?? 'clear-5mm';
  return {
    id: makeSafeId('item'),
    ownerId,
    quoteId,
    sortOrder: nextIndex,
    code: carry?.code ?? `W${nextIndex + 1}`,
    location: 'Living Room',
    windowType: wt,
    profileBrand: carry?.profileBrand ?? '',
    profileSeries: series,
    widthMm: meta.defaultWidthMm,
    heightMm: meta.defaultHeightMm,
    displayUnit: unit,
    frameColor: carry?.frameColor ?? 'white',
    glassType: gt,
    glassSpec: carry?.glassSpec ?? getGlassMeta(gt).label,
    hardwareSpec: carry?.autoHardware !== false ? getRecommendedHardwareSpec(wt) : '',
    hasMesh: wt === 'sliding-3' || wt === 'sliding-2-5' ? true : meta.supportsMesh,
    hasGrill: carry?.hasGrill ?? false,
    hasTopFixed: wt === 'sliding-fixed-top',
    topFixedMm: 350,
    hasBottomFixed: wt === 'sliding-fixed-bottom',
    bottomFixedMm: 400,
    hasExhaustCutout: false,
    openDirection: meta.category === 'Doors' || wt === 'casement-1' ? 'left' : 'both',
    quantity: 1,
    remarks: '',
  };
}

export const WindowDesignerPanel: React.FC<WindowDesignerPanelProps> = ({
  quoteId,
  ownerId,
  items,
  settings,
  isLocked,
  onAddOrUpdateItem,
  onDeleteItem,
  onDuplicateItem,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Windows' | 'Doors' | 'Special'>('All');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [autoHardware, setAutoHardware] = useState<boolean>(true);
  const [customRate, setCustomRate] = useState<string>('');
  const [customMeshRate, setCustomMeshRate] = useState<string>('');
  const [customGrillRate, setCustomGrillRate] = useState<string>('');
  const [customExhaustFlat, setCustomExhaustFlat] = useState<string>('');
  const [sketchPadOpen, setSketchPadOpen] = useState<boolean>(false);
  const [hwCategory, setHwCategory] = useState<'all' | HardwareCategory>('all');
  const [customHwInput, setCustomHwInput] = useState<string>('');
  const [draft, setDraft] = useState(() => {
    const last = items[items.length - 1];
    return createDraft(
      items.length,
      quoteId,
      ownerId,
      last?.displayUnit ?? 'ft',
      last?.profileSeries ?? '80-series',
      {
        code: getNextWindowCode(items, 'sliding-3'),
        profileBrand: last?.profileBrand ?? '',
        frameColor: last?.frameColor ?? 'white',
        glassType: last?.glassType ?? 'clear-5mm',
        glassSpec: last?.glassSpec ?? getGlassMeta('clear-5mm').label,
        autoHardware: true,
      }
    );
  });
  const [widthText, setWidthText] = useState(() => toDisplayValue(1500, 'ft'));
  const [heightText, setHeightText] = useState(() => toDisplayValue(1200, 'ft'));

  const filteredTypes = useMemo(() => {
    if (categoryFilter === 'All') return WINDOW_TYPES;
    return WINDOW_TYPES.filter((t) => t.category === categoryFilter);
  }, [categoryFilter]);

  const currentMeta = getWindowMeta(draft.windowType);
  const seriesMeta = getSeriesMeta(draft.profileSeries);
  const frameMeta = getFrameMeta(draft.frameColor);
  const glassMeta = getGlassMeta(draft.glassType);

  const parseOverride = (raw: string): number | null => {
    if (raw.trim() === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };

  const pricing = useMemo(
    () =>
      calculateItemPricing(draft, settings, {
        ratePerSqFt: parseOverride(customRate),
        meshRate: parseOverride(customMeshRate),
        grillRate: parseOverride(customGrillRate),
        exhaustFlat: parseOverride(customExhaustFlat),
      }),
    [draft, settings, customRate, customMeshRate, customGrillRate, customExhaustFlat]
  );

  const syncDraftDimensions = (nextWidthMm: number, nextHeightMm: number, unit: DisplayUnit) => {
    setWidthText(toDisplayValue(nextWidthMm, unit));
    setHeightText(toDisplayValue(nextHeightMm, unit));
  };

  const handleSelectType = (type: WindowType) => {
    const meta = getWindowMeta(type);
    const nextW = editingId ? draft.widthMm : meta.defaultWidthMm;
    const nextH = editingId ? draft.heightMm : meta.defaultHeightMm;
    const nextCode = editingId ? draft.code : getNextWindowCode(items, type);

    const autoMesh =
      type === 'sliding-3' || type === 'sliding-2-5'
        ? true
        : meta.supportsMesh
        ? draft.hasMesh
        : false;
    let nextHw = !editingId && autoHardware ? getRecommendedHardwareSpec(type) : draft.hardwareSpec;
    if (!editingId && autoHardware && autoMesh && !nextHw.toLowerCase().includes('mesh roller')) {
      nextHw = addCustomHardwareToSpec(nextHw, 'Mesh Roller (Nylon/SS)');
    }

    setDraft((prev) => ({
      ...prev,
      windowType: type,
      code: nextCode,
      widthMm: nextW,
      heightMm: nextH,
      hasMesh: autoMesh,
      hasExhaustCutout: meta.supportsExhaust ? prev.hasExhaustCutout : false,
      hasTopFixed: editingId ? prev.hasTopFixed : type === 'sliding-fixed-top',
      hasBottomFixed: editingId ? prev.hasBottomFixed : type === 'sliding-fixed-bottom',
      hardwareSpec: nextHw,
    }));
    syncDraftDimensions(nextW, nextH, draft.displayUnit);
    if (type === 'custom-sketch') {
      setSketchPadOpen(true);
    }
  };

  const handleUnitChange = (unit: DisplayUnit) => {
    setDraft((prev) => ({ ...prev, displayUnit: unit }));
    syncDraftDimensions(draft.widthMm, draft.heightMm, unit);
  };

  const handleWidthInput = (raw: string) => {
    setWidthText(raw);
    const val = Number(raw);
    if (val > 0) {
      const mm = Math.max(250, Math.min(10000, fromDisplayValue(val, draft.displayUnit)));
      setDraft((prev) => ({ ...prev, widthMm: mm }));
    }
  };

  const handleHeightInput = (raw: string) => {
    setHeightText(raw);
    const val = Number(raw);
    if (val > 0) {
      const mm = Math.max(250, Math.min(6000, fromDisplayValue(val, draft.displayUnit)));
      setDraft((prev) => ({ ...prev, heightMm: mm }));
    }
  };

  const handleResetDraft = () => {
    const fresh = createDraft(items.length, quoteId, ownerId, draft.displayUnit, draft.profileSeries, {
      code: getNextWindowCode(items, draft.windowType),
      windowType: draft.windowType,
      profileBrand: draft.profileBrand,
      frameColor: draft.frameColor,
      glassType: draft.glassType,
      glassSpec: draft.glassSpec,
      hasGrill: draft.hasGrill,
      autoHardware,
    });
    setEditingId(null);
    setCustomRate('');
    setCustomMeshRate('');
    setCustomGrillRate('');
    setCustomExhaustFlat('');
    setDraft(fresh);
    syncDraftDimensions(fresh.widthMm, fresh.heightMm, fresh.displayUnit);
  };

  const handleSubmit = () => {
    if (isLocked) return;
    const itemToSave: QuotationItem = {
      ...draft,
      id: editingId ?? makeSafeId('item'),
      quoteId,
      ownerId,
      sortOrder: editingId ? draft.sortOrder : items.length,
      code: draft.code.trim() || getNextWindowCode(items, draft.windowType),
      location: draft.location.trim() || 'Room',
      areaSqFt: pricing.actualAreaSqFt,
      ratePerSqFt: pricing.ratePerSqFt,
      meshAddonSqFt: pricing.meshAddonSqFt,
      grillAddonSqFt: pricing.grillAddonSqFt,
      exhaustFlatCharge: pricing.exhaustFlatCharge,
      lineTotal: pricing.lineTotal,
    };

    onAddOrUpdateItem(itemToSave, Boolean(editingId));

    // Automatically carry forward brand, series, profile color, glass, grill & custom rates
    // to the next window so the user never has to re-enter them repeatedly!
    const projectedItems = editingId
      ? items.map((it) => (it.id === itemToSave.id ? itemToSave : it))
      : [...items, itemToSave];
    const nextDraft = createDraft(
      projectedItems.length,
      quoteId,
      ownerId,
      draft.displayUnit,
      draft.profileSeries,
      {
        code: getNextWindowCode(projectedItems, draft.windowType),
        windowType: draft.windowType,
        profileBrand: draft.profileBrand,
        frameColor: draft.frameColor,
        glassType: draft.glassType,
        glassSpec: draft.glassSpec,
        hasGrill: draft.hasGrill,
        autoHardware,
      }
    );
    setEditingId(null);
    setDraft(nextDraft);
    syncDraftDimensions(nextDraft.widthMm, nextDraft.heightMm, nextDraft.displayUnit);
  };

  const handleStartEdit = (item: QuotationItem) => {
    setEditingId(item.id);
    setDraft({
      id: item.id,
      ownerId: item.ownerId,
      quoteId: item.quoteId,
      sortOrder: item.sortOrder,
      code: item.code,
      location: item.location,
      windowType: item.windowType,
      profileBrand: item.profileBrand || '',
      profileSeries: item.profileSeries || '80-series',
      widthMm: item.widthMm,
      heightMm: item.heightMm,
      displayUnit: item.displayUnit,
      frameColor: item.frameColor,
      glassType: item.glassType,
      glassSpec: item.glassSpec || getGlassMeta(item.glassType).label,
      hardwareSpec: item.hardwareSpec || '',
      hasMesh: item.hasMesh,
      hasGrill: item.hasGrill,
      hasTopFixed: item.hasTopFixed,
      topFixedMm: item.topFixedMm,
      hasBottomFixed: item.hasBottomFixed,
      bottomFixedMm: item.bottomFixedMm,
      hasExhaustCutout: item.hasExhaustCutout,
      openDirection: item.openDirection,
      quantity: item.quantity,
      remarks: item.remarks,
      customSketch: item.customSketch,
    });
    syncDraftDimensions(item.widthMm, item.heightMm, item.displayUnit);
    setCustomRate(item.ratePerSqFt > 0 ? String(item.ratePerSqFt) : '');
    setCustomMeshRate(item.hasMesh && item.meshAddonSqFt > 0 ? String(item.meshAddonSqFt) : '');
    setCustomGrillRate(item.hasGrill && item.grillAddonSqFt > 0 ? String(item.grillAddonSqFt) : '');
    setCustomExhaustFlat(
      item.hasExhaustCutout && item.exhaustFlatCharge > 0 ? String(item.exhaustFlatCharge) : ''
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const needsDirection =
    draft.windowType === 'casement-1' || draft.windowType === 'casement-door';

  const totalRatePerSqFt = pricing.ratePerSqFt + pricing.meshAddonSqFt + pricing.grillAddonSqFt;

  return (
    <div className="space-y-6">
      {/* Step 1: Visual Window / Door Style Selector */}
      <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[#FAFCFF]">
          <div>
            <h2 className="text-sm font-bold text-[#003371] tracking-wide">
              01. Fenestration System & Opening Style
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select any elevation drawing to load it into the engineering canvas
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSketchPadOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#003371] hover:bg-[#002657] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <PenTool className="w-3.5 h-3.5" />
              Draw Custom
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {filteredTypes.map((wt) => {
            const selected = draft.windowType === wt.id;
            return (
              <button
                key={wt.id}
                type="button"
                onClick={() => handleSelectType(wt.id)}
                className={`group flex flex-col items-center p-2.5 rounded-lg border text-center transition-colors ${
                  selected
                    ? 'border-[#003371] bg-[#003371]/[0.05]'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="w-full h-16 flex items-center justify-center mb-1.5">
                  <WindowDesignSVG
                    windowType={wt.id}
                    profileSeries={draft.profileSeries}
                    widthMm={wt.defaultWidthMm}
                    heightMm={wt.defaultHeightMm}
                    frameColor={draft.frameColor}
                    glassType={draft.glassType}
                    hasMesh={wt.id === 'sliding-3' || wt.id === 'sliding-2-5'}
                    showDimensions={false}
                    compact
                    className="max-h-16 w-auto"
                  />
                </div>
                <span
                  className={`text-xs font-medium leading-tight ${
                    selected ? 'text-[#003371]' : 'text-slate-700'
                  }`}
                >
                  {wt.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Live CAD Elevation Canvas + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Live Design Preview */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                <span className="font-mono font-semibold text-[#003371]">{draft.code}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-800">{seriesMeta.shortLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{draft.location || 'Unspecified Room'}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{currentMeta.label}</span>
              </div>
              <h3 className="text-base font-semibold text-slate-900 mt-0.5 truncate">
                Live Window Elevation Design
              </h3>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSketchPadOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#003371] bg-[#003371]/[0.06] border border-[#003371]/25 rounded-lg hover:bg-[#003371]/[0.12] transition-colors whitespace-nowrap"
              >
                <PenTool className="w-3.5 h-3.5" />
                {draft.windowType === 'custom-sketch' && draft.customSketch ? 'Edit Sketch' : 'Draw Custom'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={handleResetDraft}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Cancel Edit
                </button>
              )}
            </div>
          </div>

          <div className="blueprint-grid flex-1 flex items-center justify-center p-4 sm:p-8 min-h-[300px] sm:min-h-[400px]">
            <div className="w-full max-w-[460px]">
              <WindowDesignSVG
                windowType={draft.windowType}
                profileSeries={draft.profileSeries}
                widthMm={draft.widthMm}
                heightMm={draft.heightMm}
                displayUnit={draft.displayUnit}
                frameColor={draft.frameColor}
                glassType={draft.glassType}
                hasMesh={draft.hasMesh}
                hasGrill={draft.hasGrill}
                hasTopFixed={draft.hasTopFixed}
                topFixedMm={draft.topFixedMm}
                hasBottomFixed={draft.hasBottomFixed}
                bottomFixedMm={draft.bottomFixedMm}
                hasExhaustCutout={draft.hasExhaustCutout}
                openDirection={draft.openDirection}
                customSketch={draft.customSketch}
                showDimensions
              />
            </div>
          </div>

          {/* Live Specifications Strip */}
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
            {draft.profileBrand && (
              <>
                <span>Brand: <strong className="text-[#003371] font-semibold">{draft.profileBrand}</strong></span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>Series: <strong className="text-slate-900 font-medium">{seriesMeta.label}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Frame: <strong className="text-slate-900 font-medium">{frameMeta.label}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Glass: <strong className="text-slate-900 font-medium">{draft.glassSpec || glassMeta.shortLabel}</strong></span>
            {draft.hardwareSpec && (
              <>
                <span aria-hidden="true">·</span>
                <span>Hardware: <strong className="text-slate-900 font-medium">{draft.hardwareSpec}</strong></span>
              </>
            )}
            {draft.hasMesh && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#003371] font-medium">Mosquito Mesh</span>
              </>
            )}
            {draft.hasGrill && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#003371] font-medium">Safety Grill</span>
              </>
            )}
            {draft.hasExhaustCutout && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#003371] font-medium">Exhaust Cutout</span>
              </>
            )}
          </div>

          {/* Live Pricing Summary Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-t border-slate-200 bg-white">
            <div className="px-4 py-3">
              <div className="text-[11px] text-slate-500">Area (Billable)</div>
              <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                {pricing.billableArea.toFixed(2)} sq.ft
              </div>
              {pricing.billableArea > pricing.actualAreaSqFt && (
                <div className="text-[10px] text-amber-700 mt-0.5">
                  Actual {pricing.actualAreaSqFt.toFixed(2)} (min {settings.minBillableSqFt})
                </div>
              )}
            </div>
            <div className="px-4 py-3">
              <div className="text-[11px] text-slate-500">Total Rate / sq.ft</div>
              <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                {totalRatePerSqFt > 0 ? `₹${totalRatePerSqFt}` : 'Not set'}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {totalRatePerSqFt > 0
                  ? `Base ₹${pricing.ratePerSqFt}${pricing.meshAddonSqFt > 0 ? ` + ₹${pricing.meshAddonSqFt}` : ''}${pricing.grillAddonSqFt > 0 ? ` + ₹${pricing.grillAddonSqFt}` : ''}`
                  : 'Enter rate on right'}
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="text-[11px] text-slate-500">Each Window</div>
              <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                {pricing.unitPrice > 0 ? formatINR(pricing.unitPrice) : '—'}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">Qty: {draft.quantity}</div>
            </div>
            <div className="px-4 py-3 bg-[#003371]/[0.04]">
              <div className="text-[11px] text-[#003371] font-medium">Line Total</div>
              <div className="font-mono text-base font-semibold text-[#003371] tabular-nums mt-0.5">
                {pricing.lineTotal > 0 ? formatINR(pricing.lineTotal) : '₹0'}
              </div>
            </div>
          </div>
        </section>

        {/* Right Controls Panel */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              2. Series, Size & Custom Rate
            </h3>

            {/* Profile Brand (different brands per project/window) */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                uPVC Profile Brand
              </label>
              <input
                type="text"
                list="profile-brand-presets"
                maxLength={80}
                value={draft.profileBrand}
                onChange={(e) => setDraft((p) => ({ ...p, profileBrand: e.target.value }))}
                placeholder="e.g., Kommerling, Rehau, Prominance, Aluplast..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
              />
              <datalist id="profile-brand-presets">
                {PROFILE_BRAND_PRESETS.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>

            {/* Profile Series Selector (60 / 80 / 95 / 112 / Villa Series) */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                uPVC Profile Series
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {PROFILE_SERIES.map((ps) => {
                  const active = draft.profileSeries === ps.id;
                  const addon = settings.seriesAddons?.[ps.id] ?? 0;
                  return (
                    <button
                      key={ps.id}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({ ...p, profileSeries: ps.id as ProfileSeries }))
                      }
                      className={`p-2 rounded-lg border text-left transition-colors ${
                        active
                          ? 'border-[#003371] bg-[#003371]/[0.06]'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div
                        className={`text-xs font-semibold ${
                          active ? 'text-[#003371]' : 'text-slate-800'
                        }`}
                      >
                        {ps.shortLabel}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                        {ps.frameDepthMm}mm depth
                        {addon > 0 ? ` · +₹${addon}` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Code, Room & Quantity */}
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">Code</label>
                <input
                  type="text"
                  value={draft.code}
                  maxLength={20}
                  onChange={(e) => setDraft((p) => ({ ...p, code: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
                  placeholder="W1"
                />
              </div>
              <div className="col-span-5">
                <label className="block text-xs font-medium text-slate-600 mb-1">Room / Location</label>
                <input
                  type="text"
                  list="room-presets"
                  value={draft.location}
                  maxLength={80}
                  onChange={(e) => setDraft((p) => ({ ...p, location: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
                  placeholder="Living Room"
                />
                <datalist id="room-presets">
                  {ROOM_PRESETS.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>
              <div className="col-span-4">
                <label className="block text-xs font-medium text-slate-600 mb-1">Quantity</label>
                <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() =>
                      setDraft((p) => ({ ...p, quantity: Math.max(1, p.quantity - 1) }))
                    }
                    className="px-2.5 py-2 text-slate-600 hover:bg-slate-100 transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="flex-1 text-center font-mono text-sm font-semibold tabular-nums">
                    {draft.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() =>
                      setDraft((p) => ({ ...p, quantity: Math.min(500, p.quantity + 1) }))
                    }
                    className="px-2.5 py-2 text-slate-600 hover:bg-slate-100 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Dimensions with Unit Toggle */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-600">
                  Window Dimensions
                </label>
                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
                  {(['ft', 'in', 'mm'] as DisplayUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => handleUnitChange(u)}
                      className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors ${
                        draft.displayUnit === u
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="relative">
                  <input
                    type="number"
                    step={draft.displayUnit === 'mm' ? '10' : '0.1'}
                    value={widthText}
                    onChange={(e) => handleWidthInput(e.target.value)}
                    className="w-full pl-3 pr-10 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono">
                    W {draft.displayUnit}
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    step={draft.displayUnit === 'mm' ? '10' : '0.1'}
                    value={heightText}
                    onChange={(e) => handleHeightInput(e.target.value)}
                    className="w-full pl-3 pr-10 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono">
                    H {draft.displayUnit}
                  </span>
                </div>
              </div>
              <p className="text-[11px] font-mono text-slate-500 mt-1">
                {formatDimensions(draft.widthMm, draft.heightMm, draft.displayUnit)}
              </p>
            </div>

            {/* Frame Finish (Real ProMax uPVC Laminated Textures) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-600">
                  uPVC Profile Color & Texture ·{' '}
                  <span className="text-[#003371] font-semibold">{frameMeta.label}</span>
                </label>
                <span className="text-[10px] font-medium text-[#99793D] shrink-0">
                  ProMax uPVC Finish
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {PROFILE_FINISH_CATALOG.map((pf) => {
                  const active = draft.frameColor === pf.id;
                  return (
                    <button
                      key={pf.id}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({ ...p, frameColor: pf.id as FrameColor }))
                      }
                      title={`${pf.name} — ${pf.finishType}`}
                      className={`relative flex flex-col items-center gap-1 p-1.5 rounded-lg border transition-all ${
                        active
                          ? 'border-[#003371] bg-[#003371]/[0.05] ring-1 ring-[#003371]/30'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      {active && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#003371] text-white flex items-center justify-center shadow-sm z-10">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                      <span className="w-full aspect-square rounded-md border border-slate-100 bg-white flex items-center justify-center overflow-hidden p-0.5">
                        <img
                          src={pf.imageUrl}
                          alt={`${pf.name} uPVC profile`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </span>
                      <span
                        className={`text-[10px] font-semibold leading-tight truncate w-full text-center ${
                          active ? 'text-[#003371]' : 'text-slate-800'
                        }`}
                      >
                        {pf.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="text-[10.5px] text-slate-500">
                {getProfileFinish(draft.frameColor).finishType} ·{' '}
                {getProfileFinish(draft.frameColor).description}
              </div>
            </div>

            {/* Glass Visual 3D Color Picker + Custom Glass Specification */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-600">
                  Glass Colour (3D Samples) ·{' '}
                  <span className="text-[#003371] font-semibold">{glassMeta.shortLabel}</span>
                </label>
                <span className="text-[10px] text-slate-500 shrink-0">Tap to select</span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {GLASS_FINISH_CATALOG.map((gf) => {
                  const active = draft.glassType === gf.id;
                  const addon = settings.glassUpgrades[gf.id] ?? 0;
                  return (
                    <button
                      key={gf.id}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          glassType: gf.id,
                          glassSpec: gf.name,
                        }))
                      }
                      title={gf.name}
                      className={`relative text-left rounded-lg border p-1.5 transition-all flex flex-col gap-1 ${
                        active
                          ? 'border-[#003371] bg-[#003371]/[0.05] ring-1 ring-[#003371]/30'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      {active && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#003371] text-white flex items-center justify-center shadow-sm z-10">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                      <div className="w-full aspect-square max-h-16 bg-white rounded-md border border-slate-100 flex items-center justify-center overflow-hidden p-0.5">
                        <img
                          src={gf.imageUrl}
                          alt={gf.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div
                          className={`text-[10px] font-semibold leading-tight truncate ${
                            active ? 'text-[#003371]' : 'text-slate-800'
                          }`}
                        >
                          {gf.shortLabel}
                        </div>
                        <div className="text-[9.5px] text-slate-500 truncate leading-tight">
                          {addon > 0 ? `+₹${addon}/sf` : gf.thicknessLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <select
                value={draft.glassType}
                onChange={(e) => {
                  const nextType = e.target.value as GlassType;
                  const meta = getGlassMeta(nextType);
                  setDraft((p) => ({
                    ...p,
                    glassType: nextType,
                    glassSpec: meta.label,
                  }));
                }}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
              >
                {GLASS_TYPES.map((g) => {
                  const addon = settings.glassUpgrades[g.id] ?? 0;
                  return (
                    <option key={g.id} value={g.id}>
                      {g.label} {addon > 0 ? `(+₹${addon}/sq.ft)` : ''}
                    </option>
                  );
                })}
              </select>
              <input
                type="text"
                list="glass-spec-presets"
                maxLength={140}
                value={draft.glassSpec}
                onChange={(e) => setDraft((p) => ({ ...p, glassSpec: e.target.value }))}
                placeholder="e.g., 5mm Saint-Gobain Clear / 5+12+5 DGU"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
              />
              <datalist id="glass-spec-presets">
                {GLASS_SPEC_PRESETS.map((gs) => (
                  <option key={gs} value={gs} />
                ))}
              </datalist>
            </div>

            {/* Visual RHYLON Hardware Catalog Picker (Auto-matched + Custom Add) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-600">
                  RHYLON Hardware Catalog (Auto-Matched to Door / Window)
                </label>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      let nextHw = getRecommendedHardwareSpec(draft.windowType);
                      if (draft.hasMesh && nextHw && !nextHw.toLowerCase().includes('mesh roller')) {
                        nextHw = addCustomHardwareToSpec(nextHw, 'Mesh Roller (Nylon/SS)');
                      }
                      setAutoHardware(true);
                      setDraft((p) => ({ ...p, hardwareSpec: nextHw }));
                    }}
                    className="text-[10px] font-semibold text-[#003371] hover:underline"
                  >
                    Apply Auto
                  </button>
                  <label className="inline-flex items-center gap-1 text-[11px] font-medium text-[#003371] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoHardware}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setAutoHardware(checked);
                        if (checked && !editingId) {
                          let nextHw = getRecommendedHardwareSpec(draft.windowType);
                          if (draft.hasMesh && nextHw && !nextHw.toLowerCase().includes('mesh roller')) {
                            nextHw = addCustomHardwareToSpec(nextHw, 'Mesh Roller (Nylon/SS)');
                          }
                          setDraft((p) => ({ ...p, hardwareSpec: nextHw }));
                        }
                      }}
                      className="accent-[#003371]"
                    />
                    Auto
                  </label>
                  {draft.hardwareSpec && (
                    <button
                      type="button"
                      onClick={() => {
                        setAutoHardware(false);
                        setDraft((p) => ({ ...p, hardwareSpec: '' }));
                      }}
                      className="text-[11px] text-slate-500 hover:text-slate-800"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Selected Hardware Pills with real catalog thumbnails */}
              {(() => {
                const matched = getMatchedHardwareItems(draft.hardwareSpec);
                if (matched.length === 0) return null;
                return (
                  <div className="flex flex-wrap gap-1.5 p-2 bg-[#F7F9FC] border border-slate-200 rounded-lg">
                    {matched.map((hw) => (
                      <button
                        key={`sel-${hw.id}`}
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            hardwareSpec: toggleHardwareItemInSpec(p.hardwareSpec, hw),
                          }))
                        }
                        title={`Remove ${hw.name}`}
                        className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 bg-white border border-[#003371]/35 rounded-md text-[10px] font-semibold text-[#003371] hover:bg-red-50 hover:border-red-300 hover:text-red-700 transition-colors"
                      >
                        <img
                          src={hw.imageUrl}
                          alt={hw.name}
                          className="w-5 h-5 object-contain rounded-sm bg-white border border-slate-100"
                        />
                        <span>{hw.shortLabel}</span>
                        <span className="text-[11px] leading-none opacity-70">×</span>
                      </button>
                    ))}
                  </div>
                );
              })()}

              {/* Category Filter Tabs */}
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {HARDWARE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setHwCategory(cat.id)}
                    className={`px-2.5 py-1 text-[10px] font-semibold rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                      hwCategory === cat.id
                        ? 'bg-[#003371] text-white border-[#003371]'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Scrollable Real RHYLON Catalog Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
                {HARDWARE_CATALOG.filter((hw) => hwCategory === 'all' || hw.category === hwCategory).map(
                  (hw) => {
                    const selected = isHardwareItemSelected(draft.hardwareSpec, hw);
                    return (
                      <button
                        key={hw.id}
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            hardwareSpec: toggleHardwareItemInSpec(p.hardwareSpec, hw),
                          }))
                        }
                        className={`relative text-left rounded-lg border p-2 transition-all flex flex-col gap-1.5 ${
                          selected
                            ? 'border-[#003371] bg-[#003371]/[0.05] ring-1 ring-[#003371]/30'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        {selected && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#003371] text-white flex items-center justify-center shadow-sm">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                        <div className="w-full aspect-square max-h-20 bg-white rounded-md border border-slate-100 flex items-center justify-center overflow-hidden p-1">
                          <img
                            src={hw.imageUrl}
                            alt={hw.name}
                            loading="lazy"
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase tracking-wide text-[#99793D] leading-tight">
                            {hw.categoryLabel}
                          </div>
                          <div
                            className={`text-[11px] font-semibold leading-tight mt-0.5 ${
                              selected ? 'text-[#003371]' : 'text-slate-800'
                            }`}
                          >
                            {hw.shortLabel}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate mt-0.5">
                            {hw.bestFor}
                          </div>
                        </div>
                      </button>
                    );
                  }
                )}
              </div>

              {/* Manual Custom Customer Hardware Quick-Add */}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={60}
                  value={customHwInput}
                  onChange={(e) => setCustomHwInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && customHwInput.trim()) {
                      e.preventDefault();
                      setDraft((p) => ({
                        ...p,
                        hardwareSpec: addCustomHardwareToSpec(p.hardwareSpec, customHwInput),
                      }));
                      setCustomHwInput('');
                    }
                  }}
                  placeholder="Add custom hardware (e.g., Brown Handle, 1.5mm GI)..."
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
                />
                <button
                  type="button"
                  disabled={!customHwInput.trim()}
                  onClick={() => {
                    setDraft((p) => ({
                      ...p,
                      hardwareSpec: addCustomHardwareToSpec(p.hardwareSpec, customHwInput),
                    }));
                    setCustomHwInput('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#003371] rounded-lg hover:bg-[#002657] disabled:opacity-40 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>

              <input
                type="text"
                maxLength={200}
                value={draft.hardwareSpec}
                onChange={(e) => setDraft((p) => ({ ...p, hardwareSpec: e.target.value }))}
                placeholder="Selected hardware summary (saved directly in quote & PDF)"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
              />

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {EXTRA_HARDWARE_CHIPS.map((chip) => {
                  const selected = draft.hardwareSpec.toLowerCase().includes(chip.toLowerCase());
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setDraft((p) => {
                          const current = p.hardwareSpec.trim();
                          if (current.toLowerCase().includes(chip.toLowerCase())) {
                            const cleaned = current
                              .split(/\s*[·,]\s*/)
                              .filter((part) => part.toLowerCase() !== chip.toLowerCase())
                              .join(' · ');
                            return { ...p, hardwareSpec: cleaned };
                          }
                          return { ...p, hardwareSpec: addCustomHardwareToSpec(current, chip) };
                        });
                      }}
                      className={`px-2 py-1 text-[10px] font-medium rounded border transition-colors ${
                        selected
                          ? 'border-[#003371] bg-[#003371]/[0.08] text-[#003371]'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {chip}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Feature Checkboxes */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Design Features & Add-ons
              </label>
              <div className="grid grid-cols-2 gap-2">
                {currentMeta.supportsMesh && (
                  <label className="flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 text-xs">
                    <input
                      type="checkbox"
                      checked={draft.hasMesh}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setDraft((p) => {
                          let hw = p.hardwareSpec;
                          if (autoHardware && checked && !hw.toLowerCase().includes('mesh roller')) {
                            hw = addCustomHardwareToSpec(hw, 'Mesh Roller (Nylon/SS)');
                          } else if (autoHardware && !checked) {
                            hw = hw
                              .split(/\s*[·,]\s*/)
                              .filter((part) => !part.toLowerCase().includes('mesh roller'))
                              .join(' · ');
                          }
                          return { ...p, hasMesh: checked, hardwareSpec: hw };
                        });
                      }}
                      className="accent-[#003371]"
                    />
                    <span className="text-slate-700 font-medium">Mosquito Mesh</span>
                  </label>
                )}
                <label className="flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 text-xs">
                  <input
                    type="checkbox"
                    checked={draft.hasGrill}
                    onChange={(e) => setDraft((p) => ({ ...p, hasGrill: e.target.checked }))}
                    className="accent-[#003371]"
                  />
                  <span className="text-slate-700 font-medium">Safety Grill</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 text-xs">
                  <input
                    type="checkbox"
                    checked={draft.hasTopFixed}
                    onChange={(e) => setDraft((p) => ({ ...p, hasTopFixed: e.target.checked }))}
                    className="accent-[#003371]"
                  />
                  <span className="text-slate-700 font-medium">Top Fixed</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 text-xs">
                  <input
                    type="checkbox"
                    checked={draft.hasBottomFixed}
                    onChange={(e) => setDraft((p) => ({ ...p, hasBottomFixed: e.target.checked }))}
                    className="accent-[#003371]"
                  />
                  <span className="text-slate-700 font-medium">Bottom Fixed</span>
                </label>
                {currentMeta.supportsExhaust && (
                  <label className="col-span-2 flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 text-xs">
                    <input
                      type="checkbox"
                      checked={draft.hasExhaustCutout}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, hasExhaustCutout: e.target.checked }))
                      }
                      className="accent-[#003371]"
                    />
                    <span className="text-slate-700 font-medium">Exhaust Fan Cutout</span>
                  </label>
                )}
              </div>
            </div>

            {needsDirection && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Hinge Side
                </label>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['left', 'right'] as OpenDirection[]).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, openDirection: dir }))}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                        draft.openDirection === dir
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {dir} Hinge
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Fully Editable Pricing Controls (Zero Fixed Prices) */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
              <div className="text-xs font-semibold text-slate-700">
                Your Rate for This Window (₹)
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Base Rate / sq.ft
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={customRate}
                    onChange={(e) => setCustomRate(e.target.value)}
                    placeholder={pricing.computedBase > 0 ? `${pricing.computedBase}` : 'Enter ₹'}
                    className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
                  />
                </div>
                {draft.hasMesh && (
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Mesh Add-on / sq.ft
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={customMeshRate}
                      onChange={(e) => setCustomMeshRate(e.target.value)}
                      placeholder={settings.meshRatePerSqFt > 0 ? `${settings.meshRatePerSqFt}` : 'Enter ₹'}
                      className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
                    />
                  </div>
                )}
                {draft.hasGrill && (
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Grill Add-on / sq.ft
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={customGrillRate}
                      onChange={(e) => setCustomGrillRate(e.target.value)}
                      placeholder={settings.grillRatePerSqFt > 0 ? `${settings.grillRatePerSqFt}` : 'Enter ₹'}
                      className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
                    />
                  </div>
                )}
                {draft.hasExhaustCutout && (
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Exhaust Cutout (Flat ₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={customExhaustFlat}
                      onChange={(e) => setCustomExhaustFlat(e.target.value)}
                      placeholder={settings.exhaustCutoutFlat > 0 ? `${settings.exhaustCutoutFlat}` : 'Enter ₹'}
                      className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
                    />
                  </div>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Leave blank to use saved rates from the Rates tab (default is ₹0 until you set your price).
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Window Note (optional)
              </label>
              <input
                type="text"
                maxLength={200}
                value={draft.remarks}
                onChange={(e) => setDraft((p) => ({ ...p, remarks: e.target.value }))}
                placeholder="e.g., Multi-point lock, SS 304 rollers"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 focus:border-[#003371]"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={isLocked}
            onClick={handleSubmit}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] disabled:opacity-50 disabled:cursor-not-allowed transition-colors tracking-wide"
          >
            {isLocked
              ? 'Quote is locked (duplicate to edit)'
              : editingId
              ? 'Save Window Changes'
              : `Add ${draft.code} (${seriesMeta.shortLabel}) to Quote${
                  pricing.lineTotal > 0 ? ` · ${formatINR(pricing.lineTotal)}` : ''
                }`}
          </button>
        </section>
      </div>

      {/* Step 3: Windows Added to This Quotation */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              3. Windows in This Quotation
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {items.length} design{items.length === 1 ? '' : 's'} ·{' '}
              {items.reduce((s, i) => s + i.quantity, 0)} total unit
              {items.reduce((s, i) => s + i.quantity, 0) === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">No windows added yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Choose a window design and series (60 / 80 / 95 / 112), enter your size & rate, and click Add to Quote.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {items.map((item) => {
              const meta = getWindowMeta(item.windowType);
              const sm = getSeriesMeta(item.profileSeries || '80-series');
              const fm = getFrameMeta(item.frameColor);
              const gm = getGlassMeta(item.glassType);
              return (
                <div
                  key={item.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="w-28 h-24 blueprint-grid border border-slate-200 rounded-lg p-1.5 flex items-center justify-center shrink-0">
                    <WindowDesignSVG
                      windowType={item.windowType}
                      profileSeries={item.profileSeries || '80-series'}
                      widthMm={item.widthMm}
                      heightMm={item.heightMm}
                      displayUnit={item.displayUnit}
                      frameColor={item.frameColor}
                      glassType={item.glassType}
                      hasMesh={item.hasMesh}
                      hasGrill={item.hasGrill}
                      hasTopFixed={item.hasTopFixed}
                      topFixedMm={item.topFixedMm}
                      hasBottomFixed={item.hasBottomFixed}
                      bottomFixedMm={item.bottomFixedMm}
                      hasExhaustCutout={item.hasExhaustCutout}
                      openDirection={item.openDirection}
                      customSketch={item.customSketch}
                      showDimensions={false}
                      compact
                      className="max-h-20 w-auto"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                      <span className="font-mono font-semibold text-[#003371]">{item.code}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-semibold text-slate-900">{meta.label}</span>
                      {item.profileBrand && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="font-semibold text-[#003371]">{item.profileBrand}</span>
                        </>
                      )}
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-medium text-slate-700">{sm.shortLabel}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-600">{item.location}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span className="font-mono tabular-nums">
                        {formatDimensions(item.widthMm, item.heightMm, item.displayUnit)}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono tabular-nums">{item.areaSqFt.toFixed(2)} sq.ft</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>{fm.label}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>{item.glassSpec || gm.shortLabel}</span>
                      {item.hasMesh && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span>Mesh</span>
                        </>
                      )}
                      {item.hasGrill && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span>Grill</span>
                        </>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {(() => {
                        const pf = getProfileFinish(item.frameColor);
                        const gf = getGlassFinish(item.glassType);
                        return (
                          <>
                            <div
                              className="inline-flex items-center gap-1.5 pr-2 pl-1 py-0.5 rounded-md border border-slate-200 bg-white text-[10px] font-medium text-slate-700"
                              title={`${pf.name} (${pf.finishType})`}
                            >
                              <img
                                src={pf.imageUrl}
                                alt={pf.name}
                                referrerPolicy="no-referrer"
                                className="w-6 h-6 object-contain rounded-sm bg-white"
                              />
                              <span>{pf.shortLabel}</span>
                            </div>
                            <div
                              className="inline-flex items-center gap-1.5 pr-2 pl-1 py-0.5 rounded-md border border-slate-200 bg-white text-[10px] font-medium text-slate-700"
                              title={gf.name}
                            >
                              <img
                                src={gf.imageUrl}
                                alt={gf.shortLabel}
                                referrerPolicy="no-referrer"
                                className="w-6 h-6 object-contain rounded-sm bg-white"
                              />
                              <span>{gf.shortLabel}</span>
                            </div>
                          </>
                        );
                      })()}
                      {item.hardwareSpec &&
                        getMatchedHardwareItems(item.hardwareSpec).map((hw) => (
                          <div
                            key={hw.id}
                            className="inline-flex items-center gap-1.5 pr-2 pl-1 py-0.5 rounded-md border border-slate-200 bg-white text-[10px] font-medium text-slate-700"
                            title={hw.name}
                          >
                            <img
                              src={hw.imageUrl}
                              alt={hw.shortLabel}
                              referrerPolicy="no-referrer"
                              className="w-6 h-6 object-contain rounded-sm bg-white"
                            />
                            <span>{hw.shortLabel}</span>
                          </div>
                        ))}
                      {item.hardwareSpec && (
                        <span className="text-[11px] text-slate-500">
                          {item.hardwareSpec}
                        </span>
                      )}
                    </div>
                    {item.remarks && (
                      <p className="mt-0.5 text-xs text-slate-500">{item.remarks}</p>
                    )}
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <div className="text-right">
                      <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatINR(item.lineTotal)}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                        Qty {item.quantity} · ₹{item.ratePerSqFt + item.meshAddonSqFt + item.grillAddonSqFt}/sq.ft
                      </div>
                    </div>
                    {!isLocked && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(item)}
                          className="p-2 text-slate-600 hover:text-[#003371] hover:bg-slate-100 rounded-md transition-colors"
                          title="Edit design"
                          aria-label={`Edit ${item.code}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateItem(item)}
                          className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-[#003371] hover:bg-slate-100 rounded-md transition-colors"
                          title="Duplicate item"
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                          title="Delete item"
                          aria-label={`Delete ${item.code}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {sketchPadOpen && (
        <CustomSketchPadModal
          key={`${draft.id}-${draft.customSketch?.length ?? 0}`}
          open={sketchPadOpen}
          initialSketch={draft.customSketch}
          widthMm={draft.widthMm}
          heightMm={draft.heightMm}
          displayUnit={draft.displayUnit}
          frameColor={draft.frameColor}
          glassType={draft.glassType}
          code={draft.code}
          onClose={() => setSketchPadOpen(false)}
          onSave={(sketchJson) => {
            setDraft((prev) => ({
              ...prev,
              windowType: 'custom-sketch',
              code:
                editingId || prev.windowType === 'custom-sketch'
                  ? prev.code
                  : getNextWindowCode(items, 'custom-sketch'),
              customSketch: sketchJson,
            }));
            setSketchPadOpen(false);
          }}
        />
      )}
    </div>
  );
};
