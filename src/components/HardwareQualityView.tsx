import React, { useEffect, useState } from 'react';
import { Pencil, Plus, RotateCcw, Save, Wrench } from 'lucide-react';
import {
  DEFAULT_HARDWARE,
  HARDWARE_COMPONENTS,
  PROFILE_SERIES,
  type CompanySettings,
  type HardwareKey,
  type HardwareSpecs,
} from '../types';
import { BrandLogo } from './BrandLogo';

interface HardwareQualityViewProps {
  settings: CompanySettings;
  isSignedIn: boolean;
  saving: boolean;
  onSaveSettings: (next: CompanySettings) => void;
  onSignIn: () => void;
}

export const HardwareQualityView: React.FC<HardwareQualityViewProps> = ({
  settings,
  isSignedIn,
  saving,
  onSaveSettings,
  onSignIn,
}) => {
  const [editing, setEditing] = useState(false);
  const [hardware, setHardware] = useState<HardwareSpecs>(settings.hardware ?? DEFAULT_HARDWARE);

  useEffect(() => {
    setHardware(settings.hardware ?? DEFAULT_HARDWARE);
  }, [settings]);

  const addedRows = HARDWARE_COMPONENTS.filter((comp) => {
    const e = (settings.hardware ?? DEFAULT_HARDWARE)[comp.key];
    return e && (e.brand.trim() || e.grade.trim() || e.spec.trim());
  });

  const handleField = (key: HardwareKey, field: 'brand' | 'grade' | 'spec', value: string) => {
    setHardware((prev) => ({
      ...prev,
      [key]: { ...(prev[key] ?? { brand: '', grade: '', spec: '' }), [field]: value },
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({ ...settings, hardware });
    setEditing(false);
  };

  return (
    <div className="space-y-5 max-w-[960px] mx-auto">
      <div className="no-print bg-white border border-slate-200 rounded-md p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-brand text-2xl font-bold text-[#003371]">Profile Series & Hardware Schedule</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Only hardware items you fill in here will appear on your quotation sheet and PDF
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] transition-colors shrink-0 self-start sm:self-auto"
        >
          {editing ? (
            <>View Sheet</>
          ) : (
            <>
              <Pencil className="w-3.5 h-3.5" />
              {addedRows.length > 0 ? 'Edit Hardware' : 'Add Hardware'}
            </>
          )}
        </button>
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Enter Only Hardware You Use</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Leave unused rows empty — they stay completely hidden from your quotation PDF
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHardware(DEFAULT_HARDWARE)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear All
            </button>
          </div>

          <div className="space-y-4 divide-y divide-slate-100">
            {HARDWARE_COMPONENTS.map((comp) => {
              const entry = hardware[comp.key] ?? { brand: '', grade: '', spec: '' };
              return (
                <div key={comp.key} className="pt-4 first:pt-0 space-y-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{comp.label}</div>
                    <div className="text-xs text-slate-500">{comp.role}</div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">Brand / Type</label>
                      <input
                        type="text"
                        maxLength={100}
                        placeholder="Leave blank to hide"
                        value={entry.brand}
                        onChange={(e) => handleField(comp.key, 'brand', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">Material / Grade</label>
                      <input
                        type="text"
                        maxLength={100}
                        placeholder="e.g., SS 304 / 1.5mm GI"
                        value={entry.grade}
                        onChange={(e) => handleField(comp.key, 'grade', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Short Note (optional)</label>
                    <input
                      type="text"
                      maxLength={300}
                      placeholder="Optional quality note"
                      value={entry.spec}
                      onChange={(e) => handleField(comp.key, 'spec', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-100">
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
              {saving ? 'Saving...' : 'Save Hardware List'}
            </button>
          </div>
        </form>
      ) : (
        <article className="print-sheet mnc-sheet-shadow bg-white border border-slate-200 rounded-md p-6 sm:p-10 space-y-6 overflow-hidden">
          <div className="mnc-rule -mx-6 sm:-mx-10 -mt-6 sm:-mt-10 mb-6" />
          <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="flex items-start gap-4">
              <BrandLogo height={70} />
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#99793D] tracking-[0.14em]">
                  <Wrench className="w-3.5 h-3.5" />
                  <span>PROFILE SERIES & HARDWARE</span>
                </div>
                <h2 className="font-brand text-2xl sm:text-[26px] font-bold text-[#003371] mt-1">
                  {settings.companyName}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">{settings.email}</p>
              </div>
            </div>
            <div className="sm:text-right text-xs text-slate-600 font-mono shrink-0">
              {settings.gstin && <div className="text-[#003371] font-semibold">GSTIN: {settings.gstin}</div>}
              {settings.phone && <div>Ph: {settings.phone}</div>}
            </div>
          </header>

          {/* 60 / 80 / 95 / 112 / Villa Series Comparison */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-[#003371]">
              01. uPVC Profile Series (60 / 80 / 95 / 112 / Villa)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 border border-slate-200 rounded-md bg-[#F7F9FC] divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              {PROFILE_SERIES.map((ps) => (
                <div key={ps.id} className="p-4 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-[#003371]">{ps.shortLabel}</span>
                    <span className="font-mono text-xs text-slate-600">{ps.frameDepthMm} mm</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-800">{ps.tracksLabel}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{ps.bestFor}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Added Hardware Schedule — ONLY shows items user entered */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-[#003371]">
              02. Your Added Hardware Quality Details
            </h3>

            {addedRows.length === 0 ? (
              <div className="py-10 px-4 text-center border border-dashed border-slate-300 rounded-md">
                <p className="text-sm font-semibold text-slate-700">No hardware added yet</p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  This section stays hidden on your quotation PDF until you add the exact hardware brands or grades you use.
                </p>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Hardware
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#003371] text-white">
                      <th className="py-2.5 px-3 text-left font-semibold w-44">Component</th>
                      <th className="py-2.5 px-3 text-left font-semibold w-48">Brand / Type</th>
                      <th className="py-2.5 px-3 text-left font-semibold w-40">Grade</th>
                      <th className="py-2.5 px-3 text-left font-semibold">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {addedRows.map((comp, idx) => {
                      const entry = (settings.hardware ?? DEFAULT_HARDWARE)[comp.key];
                      return (
                        <tr key={comp.key} className={`align-top ${idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}`}>
                          <td className="py-3 px-3 font-semibold text-slate-900">{comp.label}</td>
                          <td className="py-3 px-3 font-medium text-slate-800">{entry.brand || '—'}</td>
                          <td className="py-3 px-3 font-mono text-[11px] text-[#003371]">{entry.grade || '—'}</td>
                          <td className="py-3 px-3 text-slate-600 leading-relaxed">{entry.spec || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </article>
      )}
    </div>
  );
};
