import React, { useEffect, useState } from 'react';
import { Pencil, Printer, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { DEFAULT_COMPANY_SETTINGS, DEFAULT_WARRANTY, type CompanySettings } from '../types';
import { BrandLogo } from './BrandLogo';

interface WarrantyTermsViewProps {
  settings: CompanySettings;
  isSignedIn: boolean;
  saving: boolean;
  onSaveSettings: (next: CompanySettings) => void;
  onSignIn: () => void;
}

export const WarrantyTermsView: React.FC<WarrantyTermsViewProps> = ({
  settings,
  isSignedIn,
  saving,
  onSaveSettings,
  onSignIn,
}) => {
  const [editing, setEditing] = useState(false);
  const [warranty, setWarranty] = useState(settings.warranty ?? DEFAULT_WARRANTY);
  const [terms, setTerms] = useState(settings.terms);

  useEffect(() => {
    setWarranty(settings.warranty ?? DEFAULT_WARRANTY);
    setTerms(settings.terms);
  }, [settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({ ...settings, warranty, terms });
    setEditing(false);
  };

  const handleReset = () => {
    setWarranty(DEFAULT_WARRANTY);
    setTerms(DEFAULT_COMPANY_SETTINGS.terms);
  };

  return (
    <div className="space-y-5 max-w-[960px] mx-auto">
      <div className="no-print bg-white border border-slate-200 rounded-md p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-brand text-2xl font-bold text-[#003371]">Warranty & Terms and Conditions</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Default policy text for Page 2. Profile, hardware & service warranty periods can be customized per customer right inside each Quote Sheet.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 bg-white rounded-md hover:border-[#003371]/50 hover:text-[#003371] transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
            {editing ? 'View Certificate' : 'Edit Warranty & Terms'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Page
          </button>
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="no-print bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Edit Warranty Policy & Terms</h2>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Standard Text
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">uPVC Profile Warranty (Years)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={warranty.profileYears}
                onChange={(e) =>
                  setWarranty((p) => ({ ...p, profileYears: Math.max(0, Math.min(50, Number(e.target.value) || 0)) }))
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Hardware Warranty (Years)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={warranty.hardwareYears}
                onChange={(e) =>
                  setWarranty((p) => ({ ...p, hardwareYears: Math.max(0, Math.min(50, Number(e.target.value) || 0)) }))
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Installation Workmanship (Years)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={warranty.workmanshipYears}
                onChange={(e) =>
                  setWarranty((p) => ({
                    ...p,
                    workmanshipYears: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                  }))
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Glass Warranty Note</label>
            <textarea
              rows={2}
              maxLength={400}
              value={warranty.glassNote}
              onChange={(e) => setWarranty((p) => ({ ...p, glassNote: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">What Is Covered</label>
            <textarea
              rows={4}
              maxLength={1200}
              value={warranty.coverageSummary}
              onChange={(e) => setWarranty((p) => ({ ...p, coverageSummary: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Warranty Exclusions</label>
            <textarea
              rows={4}
              maxLength={1200}
              value={warranty.exclusions}
              onChange={(e) => setWarranty((p) => ({ ...p, exclusions: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Care & Maintenance Guidelines</label>
            <textarea
              rows={4}
              maxLength={1200}
              value={warranty.careGuide}
              onChange={(e) => setWarranty((p) => ({ ...p, careGuide: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Terms & Conditions</label>
            <textarea
              rows={10}
              maxLength={4000}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
            {!isSignedIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="text-xs font-medium text-[#003371] hover:underline"
              >
                Sign in with Google to save permanently
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#003371] rounded-lg hover:bg-[#002657] disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Warranty & Terms'}
            </button>
          </div>
        </form>
      ) : (
        <article className="print-sheet mnc-sheet-shadow bg-white border border-slate-200 rounded-md p-6 sm:p-10 overflow-hidden">
          <div className="mnc-rule -mx-6 sm:-mx-10 -mt-6 sm:-mt-10 mb-7" />
          <div className="border border-[#B08E4D]/50 p-5 sm:p-8 rounded-sm space-y-6">
            <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="flex items-start gap-4">
                <BrandLogo height={76} />
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#99793D] tracking-[0.14em]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>OFFICIAL WARRANTY CERTIFICATE & TERMS</span>
                  </div>
                  <h2 className="font-brand text-2xl sm:text-[28px] font-bold text-[#003371] mt-1 leading-tight">
                    {settings.companyName}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 max-w-lg">{settings.address}</p>
                </div>
              </div>
              <div className="sm:text-right text-xs text-slate-600 font-mono shrink-0 space-y-0.5">
                {settings.gstin && <div className="text-[#003371] font-semibold">GSTIN: {settings.gstin}</div>}
                {settings.phone && <div>Ph: {settings.phone}</div>}
                {settings.email && <div className="font-sans font-medium text-slate-800">{settings.email}</div>}
              </div>
            </header>

            {/* Warranty Period Summary Strip (shown only when default durations are configured > 0) */}
            {(warranty.profileYears > 0 || warranty.hardwareYears > 0 || warranty.workmanshipYears > 0) ? (
              <div
                className={`grid grid-cols-1 ${
                  [warranty.profileYears, warranty.hardwareYears, warranty.workmanshipYears].filter((n) => n > 0).length === 1
                    ? 'sm:grid-cols-1'
                    : [warranty.profileYears, warranty.hardwareYears, warranty.workmanshipYears].filter((n) => n > 0).length === 2
                    ? 'sm:grid-cols-2'
                    : 'sm:grid-cols-3'
                } border border-slate-200 rounded-md bg-[#F7F9FC] divide-y sm:divide-y-0 sm:divide-x divide-slate-200`}
              >
                {warranty.profileYears > 0 && (
                  <div className="p-5 text-center">
                    <div className="font-brand text-4xl font-bold text-[#003371] tabular-nums">
                      {warranty.profileYears} {warranty.profileYears === 1 ? 'Year' : 'Years'}
                    </div>
                    <div className="text-xs font-bold text-slate-800 mt-1">uPVC Profile Warranty</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Discoloration, warping & weld strength
                    </div>
                  </div>
                )}
                {warranty.hardwareYears > 0 && (
                  <div className="p-5 text-center">
                    <div className="font-brand text-4xl font-bold text-[#003371] tabular-nums">
                      {warranty.hardwareYears} {warranty.hardwareYears === 1 ? 'Year' : 'Years'}
                    </div>
                    <div className="text-xs font-bold text-slate-800 mt-1">Hardware & Fittings</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Rollers, locks, hinges & handles
                    </div>
                  </div>
                )}
                {warranty.workmanshipYears > 0 && (
                  <div className="p-5 text-center">
                    <div className="font-brand text-4xl font-bold text-[#003371] tabular-nums">
                      {warranty.workmanshipYears} {warranty.workmanshipYears === 1 ? 'Year' : 'Years'}
                    </div>
                    <div className="text-xs font-bold text-slate-800 mt-1">Service & Installation</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Alignment, anchoring & silicone seal
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 bg-[#F7F9FC] border border-dashed border-slate-300 rounded-md text-xs text-slate-600 text-center">
                Warranty durations are <strong>flexible per customer</strong>. Enter exact Profile, Hardware & Service warranty periods inside each Quotation, or set optional defaults using <strong>Edit Warranty & Terms</strong>.
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs leading-relaxed">
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-[#003371] border-b border-slate-200 pb-1.5">
                  01. What Is Covered
                </h3>
                <p className="text-slate-700 whitespace-pre-line">{warranty.coverageSummary}</p>
              </section>
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-[#003371] border-b border-slate-200 pb-1.5">
                  02. Warranty Exclusions
                </h3>
                <p className="text-slate-700 whitespace-pre-line">{warranty.exclusions}</p>
              </section>
            </div>

            <section className="p-4 bg-[#F7F9FC] border border-slate-200 rounded-md text-xs">
              <div className="font-bold text-[#003371] mb-1">Glass Coverage Note</div>
              <p className="text-slate-700 leading-relaxed">{warranty.glassNote}</p>
            </section>

            <section className="space-y-2 text-xs leading-relaxed">
              <h3 className="text-sm font-bold text-[#003371] border-b border-slate-200 pb-1.5">
                03. Care & Maintenance Guide
              </h3>
              <p className="text-slate-700 whitespace-pre-line">{warranty.careGuide}</p>
            </section>

            <section className="space-y-2 text-xs leading-relaxed pt-2 border-t border-slate-200">
              <h3 className="text-sm font-bold text-[#003371]">
                04. Standard uPVC Terms & Conditions
              </h3>
              <p className="text-slate-700 whitespace-pre-line">{terms}</p>
            </section>

            {settings.bankDetails &&
              (settings.bankDetails.accountName.trim() ||
                settings.bankDetails.accountNumber.trim() ||
                settings.bankDetails.bankName.trim() ||
                settings.bankDetails.ifsc.trim() ||
                settings.bankDetails.branch.trim()) && (
                <section className="p-4 bg-[#F7F9FC] border border-slate-200 rounded-md text-xs space-y-2">
                  <div className="font-bold text-[#003371]">Bank Details (For NEFT / RTGS)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-slate-700">
                    {settings.bankDetails.accountName.trim() && (
                      <div>
                        <span className="text-slate-500">Account Name:</span>{' '}
                        <span className="font-semibold text-slate-900">{settings.bankDetails.accountName}</span>
                      </div>
                    )}
                    {settings.bankDetails.accountNumber.trim() && (
                      <div>
                        <span className="text-slate-500">Account Number:</span>{' '}
                        <span className="font-mono font-semibold text-slate-900">{settings.bankDetails.accountNumber}</span>
                      </div>
                    )}
                    {settings.bankDetails.bankName.trim() && (
                      <div>
                        <span className="text-slate-500">Bank Name:</span>{' '}
                        <span className="font-semibold text-slate-900">{settings.bankDetails.bankName}</span>
                      </div>
                    )}
                    {settings.bankDetails.ifsc.trim() && (
                      <div>
                        <span className="text-slate-500">IFSC:</span>{' '}
                        <span className="font-mono font-semibold text-slate-900">{settings.bankDetails.ifsc}</span>
                      </div>
                    )}
                    {settings.bankDetails.branch.trim() && (
                      <div>
                        <span className="text-slate-500">Branch:</span>{' '}
                        <span className="font-semibold text-slate-900">{settings.bankDetails.branch}</span>
                      </div>
                    )}
                  </div>
                </section>
              )}

            <footer className="grid grid-cols-2 gap-10 pt-8 border-t border-slate-200 text-xs">
              <div>
                <div className="h-10" />
                <div className="border-t border-slate-400 pt-1.5 font-semibold text-slate-800">
                  Customer Signature
                </div>
              </div>
              <div className="text-right">
                <div className="h-10" />
                <div className="border-t border-slate-400 pt-1.5 font-semibold text-[#003371]">
                  Authorized Signatory · {settings.companyName}
                </div>
              </div>
            </footer>
          </div>
        </article>
      )}
    </div>
  );
};
