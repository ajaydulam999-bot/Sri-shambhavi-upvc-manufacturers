import React, { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import {
  DEFAULT_COMPANY_SETTINGS,
  FRAME_COLORS,
  GLASS_TYPES,
  PROFILE_SERIES,
  type CompanySettings,
} from '../types';
import { BrandLogo } from './BrandLogo';

interface SettingsViewProps {
  settings: CompanySettings;
  isSignedIn: boolean;
  saving: boolean;
  onSaveSettings: (next: CompanySettings) => void;
  onSignIn: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  isSignedIn,
  saving,
  onSaveSettings,
  onSignIn,
}) => {
  const [form, setForm] = useState<CompanySettings>(settings);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(form);
  };

  const handleClearPrices = () => {
    setForm((p) => ({
      ...p,
      minBillableSqFt: 0,
      meshRatePerSqFt: 0,
      grillRatePerSqFt: 0,
      installationPerSqFt: 0,
      exhaustCutoutFlat: 0,
      frameRates: { ...DEFAULT_COMPANY_SETTINGS.frameRates },
      seriesAddons: { ...DEFAULT_COMPANY_SETTINGS.seriesAddons },
      glassUpgrades: { ...DEFAULT_COMPANY_SETTINGS.glassUpgrades },
    }));
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {/* Company Profile */}
      <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="mnc-rule" />
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="flex items-center gap-4">
              <BrandLogo height={68} />
              <div>
                <div className="font-brand text-2xl font-bold text-[#003371] leading-tight">
                  {form.companyName || 'Company Name'}
                </div>
                {form.tagline && (
                  <div className="text-[11px] font-semibold text-[#4A4F55] uppercase tracking-[0.06em] mt-0.5">
                    {form.tagline}
                  </div>
                )}
                <div className="text-xs text-slate-600 mt-1">
                  {[form.email, form.gstin ? `GSTIN: ${form.gstin}` : ''].filter(Boolean).join(' · ')}
                </div>
              </div>
            </div>
            <div className="text-xs text-slate-500 sm:text-right shrink-0">
              Live Letterhead Preview
            </div>
          </div>

          <div>
            <h2 className="text-base font-bold text-[#003371]">Company Letterhead Details</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Printed on your Quotation, Warranty Certificate, and Hardware Specification sheets
            </p>
          </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Company Name</label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.companyName}
              onChange={(e) => setForm((p) => ({ ...p, companyName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tagline</label>
            <input
              type="text"
              maxLength={160}
              value={form.tagline}
              onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Office / Factory Address</label>
            <input
              type="text"
              maxLength={300}
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Phone Number</label>
            <input
              type="tel"
              maxLength={40}
              value={form.phone}
              placeholder="+91 98765 43210"
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
            <input
              type="email"
              maxLength={120}
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">GSTIN</label>
            <input
              type="text"
              maxLength={30}
              value={form.gstin}
              onChange={(e) => setForm((p) => ({ ...p, gstin: e.target.value }))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Default GST (%)</label>
              <input
                type="number"
                min={0}
                max={28}
                value={form.defaultGstPercent}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    defaultGstPercent: Math.max(0, Math.min(28, Number(e.target.value) || 0)),
                  }))
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Validity (Days)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={form.defaultValidityDays}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    defaultValidityDays: Math.max(1, Math.min(365, Number(e.target.value) || 15)),
                  }))
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        </div>
        </div>
      </section>

      {/* Official Bank Details (Optional — printed only when filled in) */}
      <section className="bg-white border border-slate-200 rounded-md p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#003371]">Bank Details (Optional — NEFT / RTGS)</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Leave blank to hide. When filled in, these details print neatly inside the Terms & Conditions page of your Quotation PDF.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Account Name</label>
            <input
              type="text"
              maxLength={120}
              value={form.bankDetails?.accountName || ''}
              placeholder="e.g., Sri Shambhavi UPVC Manufacturers"
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  bankDetails: {
                    ...DEFAULT_COMPANY_SETTINGS.bankDetails,
                    ...(p.bankDetails || {}),
                    accountName: e.target.value,
                  },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Account Number</label>
            <input
              type="text"
              maxLength={40}
              value={form.bankDetails?.accountNumber || ''}
              placeholder="Enter account number"
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  bankDetails: {
                    ...DEFAULT_COMPANY_SETTINGS.bankDetails,
                    ...(p.bankDetails || {}),
                    accountNumber: e.target.value,
                  },
                }))
              }
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Bank Name</label>
            <input
              type="text"
              maxLength={80}
              value={form.bankDetails?.bankName || ''}
              placeholder="e.g., HDFC Bank / SBI"
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  bankDetails: {
                    ...DEFAULT_COMPANY_SETTINGS.bankDetails,
                    ...(p.bankDetails || {}),
                    bankName: e.target.value,
                  },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">IFSC Code</label>
            <input
              type="text"
              maxLength={20}
              value={form.bankDetails?.ifsc || ''}
              placeholder="e.g., SBIN0000000"
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  bankDetails: {
                    ...DEFAULT_COMPANY_SETTINGS.bankDetails,
                    ...(p.bankDetails || {}),
                    ifsc: e.target.value.toUpperCase(),
                  },
                }))
              }
              className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Branch</label>
            <input
              type="text"
              maxLength={80}
              value={form.bankDetails?.branch || ''}
              placeholder="e.g., Boduppal, Hyderabad"
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  bankDetails: {
                    ...DEFAULT_COMPANY_SETTINGS.bankDetails,
                    ...(p.bankDetails || {}),
                    branch: e.target.value,
                  },
                }))
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>
        </div>
      </section>

      {/* Executive Cover Letter Message */}
      <section className="bg-white border border-slate-200 rounded-md p-5 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#003371]">Cover Letter Message (Page 1 of PDF)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Printed on the optional executive Cover Letter page at the front of your quotation dossier.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setForm((p) => ({ ...p, coverLetter: DEFAULT_COMPANY_SETTINGS.coverLetter }))
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 self-start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore Default Letter
          </button>
        </div>
        <textarea
          rows={7}
          maxLength={1500}
          value={form.coverLetter ?? DEFAULT_COMPANY_SETTINGS.coverLetter}
          onChange={(e) => setForm((p) => ({ ...p, coverLetter: e.target.value }))}
          className="w-full px-3.5 py-2.5 text-sm leading-relaxed border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
        />
        <div className="text-[11px] text-slate-400 text-right font-mono tabular-nums">
          {(form.coverLetter || '').length} / 1500
        </div>
      </section>

      {/* Fully User-Editable Rate Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Your Optional Default Rates (₹)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Nothing is pre-fixed. Leave at ₹0 to type prices directly per window, or enter your own standard rates here.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClearPrices}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 self-start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear All to ₹0
          </button>
        </div>

        <div>
          <h3 className="text-xs font-semibold text-slate-700 mb-2">Profile Series Add-on (₹ / sq.ft)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {PROFILE_SERIES.map((ps) => (
              <div key={ps.id}>
                <label className="block text-xs text-slate-600 mb-1">
                  {ps.label}
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={form.seriesAddons?.[ps.id] ?? 0}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      seriesAddons: {
                        ...p.seriesAddons,
                        [ps.id]: Math.max(0, Number(e.target.value) || 0),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100">
          <h3 className="text-xs font-semibold text-slate-700 mb-2">Base Profile Rates by Frame Color (₹ / sq.ft)</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {FRAME_COLORS.map((fc) => (
              <div key={fc.id}>
                <label className="flex items-center gap-1.5 text-xs text-slate-600 mb-1">
                  <span
                    className="w-3.5 h-3.5 rounded-sm border shrink-0"
                    style={{ backgroundColor: fc.swatch, borderColor: fc.border }}
                  />
                  <span className="truncate">{fc.label}</span>
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={form.frameRates[fc.id]}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      frameRates: {
                        ...p.frameRates,
                        [fc.id]: Math.max(0, Number(e.target.value) || 0),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100">
          <h3 className="text-xs font-semibold text-slate-700 mb-2">Glass Upgrade Add-ons (₹ / sq.ft)</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {GLASS_TYPES.map((g) => (
              <div key={g.id}>
                <label className="block text-xs text-slate-600 mb-1 truncate">{g.shortLabel}</label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={form.glassUpgrades[g.id]}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      glassUpgrades: {
                        ...p.glassUpgrades,
                        [g.id]: Math.max(0, Number(e.target.value) || 0),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100">
          <h3 className="text-xs font-semibold text-slate-700 mb-2">Add-ons & Minimum Area</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs text-slate-600 mb-1">Mesh (₹/sf)</label>
              <input
                type="number"
                min={0}
                value={form.meshRatePerSqFt}
                onChange={(e) =>
                  setForm((p) => ({ ...p, meshRatePerSqFt: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Grill (₹/sf)</label>
              <input
                type="number"
                min={0}
                value={form.grillRatePerSqFt}
                onChange={(e) =>
                  setForm((p) => ({ ...p, grillRatePerSqFt: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Install (₹/sf)</label>
              <input
                type="number"
                min={0}
                value={form.installationPerSqFt}
                onChange={(e) =>
                  setForm((p) => ({ ...p, installationPerSqFt: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Min Sq.Ft</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={form.minBillableSqFt}
                onChange={(e) =>
                  setForm((p) => ({ ...p, minBillableSqFt: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Exhaust Cut (₹)</label>
              <input
                type="number"
                min={0}
                value={form.exhaustCutoutFlat}
                onChange={(e) =>
                  setForm((p) => ({ ...p, exhaustCutoutFlat: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        </div>

        <div className="pt-3 flex flex-wrap items-center justify-end gap-3">
          {!isSignedIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="text-xs font-medium text-[#003371] hover:underline"
            >
              Sign in with Google to sync rates across devices
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] disabled:opacity-50 transition-colors"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Rates & Company'}
          </button>
        </div>
      </section>
    </form>
  );
};
