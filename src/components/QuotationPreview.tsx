import React, { useRef, useState } from 'react';
import { Check, Copy, Download, MessageCircle, Printer, Receipt, Save, ShieldCheck, Wrench } from 'lucide-react';
import { downloadQuotationPdf, getFilledHardwareEntries } from '../lib/pdfGenerator';
import {
  DEFAULT_WARRANTY,
  PROFILE_SERIES,
  WARRANTY_PRESETS,
  computePaymentSummary,
  computeQuotationSummary,
  formatDimensions,
  formatINR,
  getFrameMeta,
  getGlassMeta,
  getSeriesMeta,
  getWindowMeta,
  numberToIndianWords,
  type CompanySettings,
  type PaymentRecord,
  type QuotationHeader,
  type QuotationItem,
} from '../types';
import { BrandLogo } from './BrandLogo';
import { WindowDesignSVG } from './WindowDesignSVG';

interface QuotationPreviewProps {
  quote: QuotationHeader;
  items: QuotationItem[];
  payments: PaymentRecord[];
  settings: CompanySettings;
  isLocked: boolean;
  isSignedIn: boolean;
  saving: boolean;
  onUpdateHeader: (patch: Partial<QuotationHeader>) => void;
  onSaveQuote: () => void;
  onAutoArchive?: (reason: string) => void;
  onSignIn: () => void;
  onOpenInvoice: () => void;
}

export const QuotationPreview: React.FC<QuotationPreviewProps> = ({
  quote,
  items,
  payments,
  settings,
  isLocked,
  isSignedIn,
  saving,
  onUpdateHeader,
  onSaveQuote,
  onAutoArchive,
  onSignIn,
  onOpenInvoice,
}) => {
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [includeCoverLetter, setIncludeCoverLetter] = useState(true);
  const [includeWarrantyPage, setIncludeWarrantyPage] = useState(true);
  const [includeHardwarePage, setIncludeHardwarePage] = useState(true);
  const svgContainerRef = useRef<HTMLDivElement>(null);

  const summary = computeQuotationSummary(
    items,
    quote.discountPercent,
    quote.gstPercent,
    quote.installationCharge,
    quote.transportCharge
  );

  const avgPerSqFtExclGst =
    summary.totalAreaSqFt > 0 ? summary.afterDiscount / summary.totalAreaSqFt : 0;
  const paySummary = computePaymentSummary(summary.grandTotal, payments);

  const bank = settings.bankDetails;
  const hasBankDetails = Boolean(
    bank &&
      (bank.accountName.trim() ||
        bank.accountNumber.trim() ||
        bank.bankName.trim() ||
        bank.ifsc.trim() ||
        bank.branch.trim())
  );

  const warranty = settings.warranty ?? DEFAULT_WARRANTY;
  const effectiveProfileWarranty =
    quote.profileWarranty?.trim() ||
    (warranty.profileYears > 0 ? `${warranty.profileYears} Years` : '');
  const effectiveHardwareWarranty =
    quote.hardwareWarranty?.trim() ||
    (warranty.hardwareYears > 0
      ? `${warranty.hardwareYears} ${warranty.hardwareYears === 1 ? 'Year' : 'Years'}`
      : '');
  const effectiveServiceWarranty =
    quote.serviceWarranty?.trim() ||
    (warranty.workmanshipYears > 0
      ? `${warranty.workmanshipYears} ${warranty.workmanshipYears === 1 ? 'Year' : 'Years'}`
      : '');

  const warrantyCards = [
    effectiveProfileWarranty ? { value: effectiveProfileWarranty, label: 'uPVC Profile Warranty' } : null,
    effectiveHardwareWarranty ? { value: effectiveHardwareWarranty, label: 'Hardware Warranty' } : null,
    effectiveServiceWarranty ? { value: effectiveServiceWarranty, label: 'Service & Installation' } : null,
  ].filter(Boolean) as { value: string; label: string }[];

  const filledHardware = getFilledHardwareEntries(settings);
  const itemHardwareNotes = items
    .filter((i) => i.hardwareSpec && i.hardwareSpec.trim().length > 0)
    .map((i) => ({ code: i.code, location: i.location, spec: i.hardwareSpec.trim() }));
  const hasAnyHardware = filledHardware.length > 0 || itemHardwareNotes.length > 0;
  const showHardwareSheet = includeHardwarePage && hasAnyHardware;

  const buildWhatsappSummary = () => {
    const lines: string[] = [
      `*${settings.companyName}*`,
      `Quotation: ${quote.quoteNumber}`,
      `Date: ${quote.quoteDate}`,
      `Customer: ${quote.customerName || 'Valued Customer'}`,
      quote.customerEmail ? `Customer Email: ${quote.customerEmail}` : '',
      quote.siteName ? `Site: ${quote.siteName}` : '',
      '------------------------',
    ].filter(Boolean);

    items.forEach((it) => {
      const m = getWindowMeta(it.windowType);
      const s = getSeriesMeta(it.profileSeries || '80-series');
      const f = getFrameMeta(it.frameColor);
      const gSpec = it.glassSpec || getGlassMeta(it.glassType).shortLabel;
      lines.push(
        `${it.code} (${it.location}): ${m.shortLabel}${it.profileBrand ? ` · ${it.profileBrand}` : ''} · ${s.shortLabel} | ${formatDimensions(it.widthMm, it.heightMm, it.displayUnit)} | ${f.label} | Glass: ${gSpec}${it.hardwareSpec ? ` | HW: ${it.hardwareSpec}` : ''}${it.hasMesh ? ' + Mesh' : ''}${it.hasGrill ? ' + Grill' : ''} | Qty ${it.quantity} | ${formatINR(it.lineTotal)}`
      );
    });

    lines.push('------------------------');
    lines.push(`Total Area: ${summary.totalAreaSqFt.toFixed(2)} sq.ft (${summary.totalQty} units)`);
    if (summary.discountAmount > 0) lines.push(`Discount (${quote.discountPercent}%): -${formatINR(summary.discountAmount)}`);
    if (quote.installationCharge > 0) lines.push(`Installation: ${formatINR(quote.installationCharge)}`);
    if (quote.transportCharge > 0) lines.push(`Transport: ${formatINR(quote.transportCharge)}`);
    if (quote.gstPercent > 0) lines.push(`GST (${quote.gstPercent}%): ${formatINR(summary.gstAmount)}`);
    lines.push(`*Grand Total: ${formatINR(summary.grandTotal)}*`);
    if (payments.length > 0) {
      lines.push(`Received (Net): ${formatINR(paySummary.netReceived)}`);
      lines.push(`Balance Due: ${formatINR(Math.max(0, paySummary.balanceDue))}`);
    }
    if (warrantyCards.length > 0) {
      lines.push(
        `Warranty: ${warrantyCards.map((wc) => `${wc.value} (${wc.label.replace(' Warranty', '')})`).join(' · ')}`
      );
    }
    if (settings.email) lines.push(`Email: ${settings.email}`);
    if (settings.phone) lines.push(`Contact: ${settings.phone}`);
    return lines.join('\n');
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setPdfNotice(null);
    try {
      const filename = await downloadQuotationPdf({
        quote,
        items,
        settings,
        includeCoverLetter,
        includeWarrantyPage,
        includeHardwarePage: showHardwareSheet,
        svgContainer: svgContainerRef.current,
      });
      setPdfNotice({ text: `Downloaded ${filename} and saved to archive.` });
      onAutoArchive?.('Quotation PDF downloaded');
      window.setTimeout(() => setPdfNotice(null), 4000);
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : '';
      setPdfNotice({
        text: `Could not generate PDF${msg ? ` (${msg})` : ''}. Please tap Print and choose "Save as PDF".`,
        isError: true,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildWhatsappSummary());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const cleanPhone = quote.customerPhone.replace(/[^0-9]/g, '');
  const waHref = `https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}?text=${encodeURIComponent(
    buildWhatsappSummary()
  )}`;

  return (
    <div className="space-y-5">
      {/* Top Action & Customer Form (hidden in print) */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Customer Details & PDF Download
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tap <strong>Download PDF</strong> to save the complete quotation file directly on phone or desktop
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 tracking-wide"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingPdf ? 'Creating PDF...' : 'Download PDF'}
            </button>

            {isSignedIn ? (
              <button
                type="button"
                disabled={saving || isLocked}
                onClick={onSaveQuote}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 border border-slate-300 bg-white rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save to Cloud'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 border border-slate-300 bg-white rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                Sign In to Save
              </button>
            )}

            <button
              type="button"
              onClick={onOpenInvoice}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 border border-emerald-200 bg-emerald-50 rounded-md hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Receipt className="w-3.5 h-3.5" />
              Payment & Invoice
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 bg-white rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 bg-white rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onAutoArchive?.('Sent via WhatsApp')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
          </div>
        </div>

        {pdfNotice && (
          <div
            className={`px-3 py-2 text-xs font-medium rounded-lg border ${
              pdfNotice.isError
                ? 'text-red-800 bg-red-50 border-red-200'
                : 'text-emerald-800 bg-emerald-50 border-emerald-200'
            }`}
          >
            {pdfNotice.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Quote Number</label>
            <input
              type="text"
              disabled={isLocked}
              value={quote.quoteNumber}
              maxLength={40}
              onChange={(e) => onUpdateHeader({ quoteNumber: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Customer Name</label>
            <input
              type="text"
              disabled={isLocked}
              value={quote.customerName}
              maxLength={120}
              placeholder="e.g., Ramesh Kumar"
              onChange={(e) => onUpdateHeader({ customerName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Customer Phone</label>
            <input
              type="tel"
              disabled={isLocked}
              value={quote.customerPhone}
              maxLength={40}
              placeholder="9876543210"
              onChange={(e) => onUpdateHeader({ customerPhone: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Quote Date</label>
            <input
              type="date"
              disabled={isLocked}
              value={quote.quoteDate}
              onChange={(e) => onUpdateHeader({ quoteDate: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Customer Email ID</label>
            <input
              type="email"
              disabled={isLocked}
              value={quote.customerEmail || ''}
              maxLength={120}
              placeholder="customer@email.com"
              onChange={(e) => onUpdateHeader({ customerEmail: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Project / Site Name</label>
            <input
              type="text"
              disabled={isLocked}
              value={quote.siteName}
              maxLength={120}
              placeholder="e.g., Green Villa"
              onChange={(e) => onUpdateHeader({ siteName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Validity (Days)</label>
            <input
              type="number"
              min={1}
              max={365}
              disabled={isLocked}
              value={quote.validityDays}
              onChange={(e) =>
                onUpdateHeader({ validityDays: Math.max(1, Number(e.target.value) || 15) })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="block text-xs font-medium text-slate-600 mb-1">Site / Address</label>
            <input
              type="text"
              disabled={isLocked}
              value={quote.customerAddress}
              maxLength={300}
              placeholder="Plot / Locality, Hyderabad"
              onChange={(e) => onUpdateHeader({ customerAddress: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 disabled:bg-slate-50"
            />
          </div>
        </div>

        {/* Custom Warranty per Customer Specification (nothing fixed) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Profile Warranty (Custom)
            </label>
            <input
              type="text"
              list="warranty-presets"
              disabled={isLocked}
              value={quote.profileWarranty || ''}
              maxLength={80}
              placeholder="e.g., 10 Years / 12 Years (blank = hide)"
              onChange={(e) => onUpdateHeader({ profileWarranty: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Hardware Warranty (Custom)
            </label>
            <input
              type="text"
              list="warranty-presets"
              disabled={isLocked}
              value={quote.hardwareWarranty || ''}
              maxLength={80}
              placeholder="e.g., 1 Year / 2 Years / As per brand"
              onChange={(e) => onUpdateHeader({ hardwareWarranty: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Service / Installation Warranty (Custom)
            </label>
            <input
              type="text"
              list="warranty-presets"
              disabled={isLocked}
              value={quote.serviceWarranty || ''}
              maxLength={80}
              placeholder="e.g., 1 Year / 6 Months / Custom"
              onChange={(e) => onUpdateHeader({ serviceWarranty: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25 disabled:bg-slate-50"
            />
          </div>
          <datalist id="warranty-presets">
            {WARRANTY_PRESETS.map((wp) => (
              <option key={wp} value={wp} />
            ))}
          </datalist>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Discount (%)</label>
            <input
              type="number"
              min={0}
              max={50}
              step="0.5"
              disabled={isLocked}
              value={quote.discountPercent}
              onChange={(e) =>
                onUpdateHeader({
                  discountPercent: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">GST (%)</label>
            <input
              type="number"
              min={0}
              max={28}
              disabled={isLocked}
              value={quote.gstPercent}
              onChange={(e) =>
                onUpdateHeader({
                  gstPercent: Math.max(0, Math.min(28, Number(e.target.value) || 0)),
                })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-600">Installation (₹)</label>
              {!isLocked && settings.installationPerSqFt > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateHeader({
                      installationCharge: Math.round(
                        summary.totalAreaSqFt * settings.installationPerSqFt
                      ),
                    })
                  }
                  className="text-[10px] font-medium text-[#003371] hover:underline"
                >
                  Auto ₹{settings.installationPerSqFt}/sf
                </button>
              )}
            </div>
            <input
              type="number"
              min={0}
              disabled={isLocked}
              value={quote.installationCharge}
              onChange={(e) =>
                onUpdateHeader({
                  installationCharge: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Transport (₹)</label>
            <input
              type="number"
              min={0}
              disabled={isLocked}
              value={quote.transportCharge}
              onChange={(e) =>
                onUpdateHeader({
                  transportCharge: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
              <input
                type="checkbox"
                checked={includeCoverLetter}
                onChange={(e) => setIncludeCoverLetter(e.target.checked)}
                className="accent-[#003371]"
              />
              Include Cover Letter Page
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
              <input
                type="checkbox"
                checked={includeWarrantyPage}
                onChange={(e) => setIncludeWarrantyPage(e.target.checked)}
                className="accent-[#003371]"
              />
              Include Warranty & uPVC Terms
            </label>
            {hasAnyHardware && (
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={includeHardwarePage}
                  onChange={(e) => setIncludeHardwarePage(e.target.checked)}
                  className="accent-[#003371]"
                />
                Include Added Hardware Sheet
              </label>
            )}
          </div>
          <input
            type="text"
            maxLength={800}
            disabled={isLocked}
            value={quote.notes}
            onChange={(e) => onUpdateHeader({ notes: e.target.value })}
            placeholder="Special quotation note (optional)"
            className="sm:w-80 px-3 py-1.5 text-xs border border-slate-200 rounded-lg disabled:bg-slate-50"
          />
        </div>
      </div>

      {/* Rendered PDF Sheets Container (ref used to serialize exact window SVGs into jsPDF) */}
      <div ref={svgContainerRef} className="space-y-6">
        {/* OPTIONAL COVER LETTER PAGE (Reference Page 1) */}
        {includeCoverLetter && (
          <article className="print-sheet mnc-sheet-shadow bg-white border border-slate-200 rounded-md p-6 sm:p-10 max-w-[980px] mx-auto overflow-hidden">
            <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b-2 border-[#B08E4D]">
              <BrandLogo height={78} />
              <div className="sm:text-right text-xs text-slate-700 space-y-0.5 max-w-sm">
                <div className="font-brand text-xl font-bold text-[#003371] uppercase tracking-wide">
                  {settings.companyName}
                </div>
                <div className="text-slate-600 leading-snug">{settings.address}</div>
                {settings.phone && (
                  <div className="font-mono">
                    <span className="font-sans text-slate-500">Contact No.:</span> {settings.phone}
                  </div>
                )}
                {settings.email && (
                  <div>
                    <span className="text-slate-500">Email:</span>{' '}
                    <span className="font-medium text-slate-900">{settings.email}</span>
                  </div>
                )}
                {settings.gstin && (
                  <div className="font-mono text-[#003371] font-semibold">GSTIN: {settings.gstin}</div>
                )}
              </div>
            </header>

            <div className="py-2.5 px-3 bg-[#F7F9FC] border-b border-slate-200 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] font-medium text-slate-700">
              <span>
                Quote No.: <strong className="font-mono text-[#003371]">{quote.quoteNumber}</strong>
              </span>
              <span className="text-slate-300">/</span>
              <span>
                Customer Name: <strong className="text-slate-900">{quote.customerName || 'Valued Customer'}</strong>
              </span>
              {quote.customerEmail && (
                <>
                  <span className="text-slate-300">/</span>
                  <span>
                    Email: <strong className="text-slate-900">{quote.customerEmail}</strong>
                  </span>
                </>
              )}
              <span className="text-slate-300">/</span>
              <span>
                Date: <strong className="font-mono text-slate-900">{quote.quoteDate}</strong>
              </span>
            </div>

            <div className="py-7 space-y-6 text-sm text-slate-800">
              <div className="space-y-0.5 text-xs">
                <div className="font-bold text-slate-900">To</div>
                <div className="text-sm font-bold text-[#003371]">
                  {quote.customerName || 'Valued Customer'}
                </div>
                {quote.siteName && <div className="font-medium text-slate-700">{quote.siteName}</div>}
                {quote.customerAddress && (
                  <div className="text-slate-600 max-w-md leading-relaxed">{quote.customerAddress}</div>
                )}
                {quote.customerPhone && (
                  <div className="font-mono text-slate-700">Ph: {quote.customerPhone}</div>
                )}
                {quote.customerEmail && (
                  <div className="text-slate-700">Email: {quote.customerEmail}</div>
                )}
              </div>

              <div className="text-[13px] leading-[1.85] text-slate-700 whitespace-pre-line pt-4 max-w-3xl">
                {settings.coverLetter}
              </div>

              <div className="pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-[#F7F9FC] border border-slate-200 rounded-sm">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Designs / Units</div>
                  <div className="font-mono font-bold text-[#003371] text-base mt-0.5 tabular-nums">
                    {summary.totalItems} / {summary.totalQty} Pcs
                  </div>
                </div>
                <div className="p-3 bg-[#F7F9FC] border border-slate-200 rounded-sm">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Area</div>
                  <div className="font-mono font-bold text-[#003371] text-base mt-0.5 tabular-nums">
                    {summary.totalAreaSqFt.toFixed(2)} Sq.Ft.
                  </div>
                </div>
                <div className="p-3 bg-[#003371] text-white rounded-sm">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-blue-100">Validity</div>
                  <div className="font-mono font-bold text-base mt-0.5 tabular-nums">
                    {quote.validityDays} Days
                  </div>
                </div>
              </div>
            </div>

            <footer className="pt-4 border-t border-[#B08E4D]/60 flex items-center justify-between text-[11px] text-slate-500">
              <span>{settings.companyName}</span>
              <span>{settings.email}</span>
            </footer>
          </article>
        )}

        {/* ENGINEERING SPECIFICATION CARDS & QUOTE TOTAL (Reference Pages 2–4) */}
        <article className="print-sheet print-page-break mnc-sheet-shadow bg-white border border-slate-200 rounded-md p-6 sm:p-10 max-w-[980px] mx-auto overflow-hidden space-y-5">
          {/* Running Reference Header */}
          <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-3 border-b-2 border-[#B08E4D]">
            <BrandLogo height={64} />
            <div className="sm:text-right text-[11px] text-slate-600 space-y-0.5">
              <div className="font-brand text-lg font-bold text-[#003371] uppercase leading-tight">
                {settings.companyName}
              </div>
              <div>{settings.address}</div>
              <div>
                {[
                  settings.phone ? `Contact: ${settings.phone}` : '',
                  settings.email ? `Email: ${settings.email}` : '',
                  settings.gstin ? `GSTIN: ${settings.gstin}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </div>
          </header>

          <div className="py-2 px-3 bg-[#F7F9FC] border-b border-slate-200 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] text-slate-700">
            <span>
              Quote No.: <strong className="font-mono text-[#003371]">{quote.quoteNumber}</strong>
            </span>
            <span className="text-slate-300">/</span>
            <span>
              Customer Name: <strong className="text-slate-900">{quote.customerName || 'Valued Customer'}</strong>
            </span>
            {quote.customerEmail && (
              <>
                <span className="text-slate-300">/</span>
                <span>
                  Email: <strong className="text-slate-900">{quote.customerEmail}</strong>
                </span>
              </>
            )}
            <span className="text-slate-300">/</span>
            <span>
              Date: <strong className="font-mono text-slate-900">{quote.quoteDate}</strong>
            </span>
          </div>

          {/* Stacked Window Specification Cards (matching reference EvA grid) */}
          {items.length === 0 ? (
            <div className="py-14 text-center border border-dashed border-slate-300 rounded-md">
              <p className="text-sm text-slate-700 font-medium">No windows in this quotation yet.</p>
              <p className="text-xs text-slate-500 mt-1">
                Go to the Designer tab to design and add windows with visual drawings.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {items.map((item) => {
                const meta = getWindowMeta(item.windowType);
                const sm = getSeriesMeta(item.profileSeries || '80-series');
                const fm = getFrameMeta(item.frameColor);
                const gm = getGlassMeta(item.glassType);
                const unitPrice = item.quantity > 0 ? Math.round(item.lineTotal / item.quantity) : 0;
                const features = [
                  item.hasGrill ? 'Safety Grill' : null,
                  item.hasTopFixed ? 'Top Fixed' : null,
                  item.hasBottomFixed ? 'Bottom Fixed' : null,
                  item.hasExhaustCutout
                    ? `Exhaust Cutout${item.exhaustFlatCharge > 0 ? ` (₹${item.exhaustFlatCharge})` : ''}`
                    : null,
                  item.openDirection && item.openDirection !== 'left' ? `Open: ${item.openDirection}` : null,
                ].filter(Boolean);

                return (
                  <div
                    key={item.id}
                    className="print-avoid-break border border-slate-800/80 text-xs overflow-hidden bg-white"
                  >
                    {/* Card Header Strip (Code / Size / Type / Profile System / Location / Glass) */}
                    <div className="grid grid-cols-1 md:grid-cols-12 border-b border-slate-300">
                      <div className="md:col-span-5 grid grid-cols-[105px_1fr] border-b md:border-b-0 md:border-r border-slate-300">
                        <div className="px-2.5 py-1.5 font-bold text-slate-800 border-b border-r border-slate-200 bg-slate-50/70">
                          Code :
                        </div>
                        <div className="px-2.5 py-1.5 font-mono font-bold text-[#003371] border-b border-slate-200">
                          {item.code}
                        </div>
                        <div className="px-2.5 py-1.5 font-bold text-slate-800 border-b border-r border-slate-200 bg-slate-50/70">
                          Type :
                        </div>
                        <div className="px-2.5 py-1.5 font-semibold text-slate-900 border-b border-slate-200">
                          {meta.label}
                        </div>
                        <div className="px-2.5 py-1.5 font-bold text-slate-800 border-r border-slate-200 bg-slate-50/70">
                          Location :
                        </div>
                        <div className="px-2.5 py-1.5 text-slate-800">{item.location || '—'}</div>
                      </div>
                      <div className="md:col-span-7 grid grid-cols-[118px_1fr]">
                        <div className="px-2.5 py-1.5 font-bold text-slate-800 border-b border-r border-slate-200 bg-slate-50/70">
                          Size :
                        </div>
                        <div className="px-2.5 py-1.5 font-mono tabular-nums text-slate-900 border-b border-slate-200">
                          W = {Math.round(item.widthMm)}; H = {Math.round(item.heightMm)} mm{' '}
                          <span className="text-slate-500">
                            ({formatDimensions(item.widthMm, item.heightMm, 'ft').split(' (')[0]})
                          </span>
                        </div>
                        <div className="px-2.5 py-1.5 font-bold text-slate-800 border-b border-r border-slate-200 bg-slate-50/70">
                          Profile System :
                        </div>
                        <div className="px-2.5 py-1.5 font-semibold text-[#003371] border-b border-slate-200 uppercase">
                          {item.profileBrand ? `${item.profileBrand} · ` : ''}
                          {sm.label} ({sm.frameDepthMm}mm)
                        </div>
                        <div className="px-2.5 py-1.5 font-bold text-slate-800 border-r border-slate-200 bg-slate-50/70">
                          Glass :
                        </div>
                        <div className="px-2.5 py-1.5 text-slate-900 uppercase">
                          {item.glassSpec || gm.label}
                        </div>
                      </div>
                    </div>

                    {/* Card Main Body: Drawing on Left + Computed Values / Profile / Accessories on Right */}
                    <div className="grid grid-cols-1 md:grid-cols-12">
                      {/* Left Column: CAD Elevation + View From Inside */}
                      <div className="md:col-span-5 p-4 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-slate-300 bg-white">
                        <div data-window-svg={item.id} className="w-full max-w-[230px]">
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
                            showDimensions
                          />
                        </div>
                        <div className="mt-2 text-[11px] font-semibold text-slate-700 tracking-wide">
                          View From Inside
                        </div>
                      </div>

                      {/* Right Column: Computed Values + Profile + Accessories + Remarks */}
                      <div className="md:col-span-7 flex flex-col">
                        <div className="px-2.5 py-1.5 bg-[#E6EDF5] border-b border-slate-300 font-bold text-slate-900">
                          Computed Values
                        </div>
                        <div className="divide-y divide-slate-200 border-b border-slate-300">
                          <div className="grid grid-cols-[1fr_110px_54px] items-center">
                            <span className="px-2.5 py-1.5 text-slate-700">Sq.Ft. per window</span>
                            <span className="px-2.5 py-1.5 text-right font-mono tabular-nums text-slate-900 border-l border-slate-200">
                              {item.areaSqFt.toFixed(2)}
                            </span>
                            <span className="px-2 py-1.5 text-slate-600 border-l border-slate-200">Sq.Ft.</span>
                          </div>
                          <div className="grid grid-cols-[1fr_110px_54px] items-center">
                            <span className="px-2.5 py-1.5 text-slate-700">Unit Price</span>
                            <span className="px-2.5 py-1.5 text-right font-mono tabular-nums text-slate-900 border-l border-slate-200">
                              {unitPrice > 0 ? unitPrice.toLocaleString('en-IN') : '—'}
                            </span>
                            <span className="px-2 py-1.5 text-slate-600 border-l border-slate-200">Rs.</span>
                          </div>
                          <div className="grid grid-cols-[1fr_110px_54px] items-center">
                            <span className="px-2.5 py-1.5 text-slate-700">Quantity</span>
                            <span className="px-2.5 py-1.5 text-right font-mono tabular-nums text-slate-900 border-l border-slate-200">
                              {item.quantity}
                            </span>
                            <span className="px-2 py-1.5 text-slate-600 border-l border-slate-200">Pcs</span>
                          </div>
                          <div className="grid grid-cols-[1fr_110px_54px] items-center bg-slate-50/70">
                            <span className="px-2.5 py-1.5 font-semibold text-slate-900">Value</span>
                            <span className="px-2.5 py-1.5 text-right font-mono font-bold tabular-nums text-[#003371] border-l border-slate-200">
                              {item.lineTotal > 0 ? item.lineTotal.toLocaleString('en-IN') : '0'}
                            </span>
                            <span className="px-2 py-1.5 font-semibold text-slate-700 border-l border-slate-200">Rs.</span>
                          </div>
                        </div>

                        {/* Profile | Accessories 2-col table */}
                        <div className="grid grid-cols-2 border-b border-slate-300 flex-1">
                          <div className="border-r border-slate-300 flex flex-col">
                            <div className="px-2.5 py-1.5 bg-[#E6EDF5] border-b border-slate-300 font-bold text-slate-900">
                              Profile
                            </div>
                            <div className="px-2.5 py-2 space-y-1 text-[11px] text-slate-700 leading-snug">
                              {item.profileBrand && (
                                <div>
                                  <span className="font-semibold text-slate-900">Profile Brand :</span>{' '}
                                  <span className="font-semibold text-[#003371]">{item.profileBrand.toUpperCase()}</span>
                                </div>
                              )}
                              <div>
                                <span className="font-semibold text-slate-900">Profile Color :</span>{' '}
                                {fm.label.toUpperCase()}
                              </div>
                              <div>
                                <span className="font-semibold text-slate-900">Mesh Type :</span>{' '}
                                {item.hasMesh ? 'Yes (Mosquito Mesh)' : 'No'}
                              </div>
                              <div>
                                <span className="font-semibold text-slate-900">Series :</span>{' '}
                                {sm.shortLabel} ({sm.tracksLabel})
                              </div>
                              {features.length > 0 && (
                                <div>
                                  <span className="font-semibold text-slate-900">Features :</span>{' '}
                                  {features.join(', ')}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col">
                            <div className="px-2.5 py-1.5 bg-[#E6EDF5] border-b border-slate-300 font-bold text-slate-900">
                              Accessories
                            </div>
                            <div className="px-2.5 py-2 text-[11px] text-slate-700 leading-snug">
                              {item.hardwareSpec && item.hardwareSpec.trim() ? (
                                <span>{item.hardwareSpec}</span>
                              ) : (
                                <span className="text-slate-400 italic">Not specified</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Remarks Row */}
                        <div className="px-2.5 py-1.5 text-[11px] text-slate-700">
                          <span className="font-bold text-slate-900">Remarks :</span>{' '}
                          {item.remarks || ''}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Executive Quote Total Table (matching Reference Page 4 bottom) */}
          <section className="print-avoid-break pt-2 space-y-4">
            <div className="border border-slate-800/80 overflow-hidden text-xs">
              <div className="px-3 py-2 bg-[#E6EDF5] border-b border-slate-300 font-bold text-slate-900 text-[13px]">
                Quote Total
              </div>
              <div className="divide-y divide-slate-200">
                <div className="grid grid-cols-[1fr_140px_60px] items-center">
                  <span className="px-3 py-2 font-semibold text-slate-800">No. of Components</span>
                  <span className="px-3 py-2 text-right font-mono font-bold tabular-nums text-slate-900 border-l border-slate-200">
                    {summary.totalQty}
                  </span>
                  <span className="px-2.5 py-2 text-slate-600 border-l border-slate-200">Pcs</span>
                </div>
                <div className="grid grid-cols-[1fr_140px_60px] items-center">
                  <span className="px-3 py-2 font-semibold text-slate-800">Total Area</span>
                  <span className="px-3 py-2 text-right font-mono font-bold tabular-nums text-slate-900 border-l border-slate-200">
                    {summary.totalAreaSqFt.toFixed(2)}
                  </span>
                  <span className="px-2.5 py-2 text-slate-600 border-l border-slate-200">Sq.Ft.</span>
                </div>
                <div className="grid grid-cols-[1fr_140px_60px] items-center">
                  <span className="px-3 py-2 font-semibold text-slate-800">Basic Value</span>
                  <span className="px-3 py-2 text-right font-mono font-bold tabular-nums text-slate-900 border-l border-slate-200">
                    {summary.subtotal.toLocaleString('en-IN')}
                  </span>
                  <span className="px-2.5 py-2 text-slate-600 border-l border-slate-200">Rs.</span>
                </div>
                {summary.discountAmount > 0 && (
                  <div className="grid grid-cols-[1fr_140px_60px] items-center">
                    <span className="px-3 py-2 font-semibold text-slate-800">
                      Discount ({quote.discountPercent}%)
                    </span>
                    <span className="px-3 py-2 text-right font-mono font-bold tabular-nums text-emerald-700 border-l border-slate-200">
                      -{summary.discountAmount.toLocaleString('en-IN')}
                    </span>
                    <span className="px-2.5 py-2 text-slate-600 border-l border-slate-200">Rs.</span>
                  </div>
                )}
                {quote.installationCharge > 0 && (
                  <div className="grid grid-cols-[1fr_140px_60px] items-center">
                    <span className="px-3 py-2 font-semibold text-slate-800">Installation Charges</span>
                    <span className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 border-l border-slate-200">
                      {quote.installationCharge.toLocaleString('en-IN')}
                    </span>
                    <span className="px-2.5 py-2 text-slate-600 border-l border-slate-200">Rs.</span>
                  </div>
                )}
                <div className="grid grid-cols-[1fr_140px_60px] items-center">
                  <span className="px-3 py-2 font-semibold text-slate-800">Transportation Charges</span>
                  <span className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 border-l border-slate-200">
                    {quote.transportCharge > 0
                      ? quote.transportCharge.toLocaleString('en-IN')
                      : 'Included'}
                  </span>
                  <span className="px-2.5 py-2 text-slate-600 border-l border-slate-200">
                    {quote.transportCharge > 0 ? 'Rs.' : ''}
                  </span>
                </div>
                {quote.gstPercent > 0 && (
                  <>
                    <div className="grid grid-cols-[1fr_140px_60px] items-center">
                      <span className="px-3 py-2 font-semibold text-slate-800">
                        CGST ({quote.gstPercent / 2}%)
                      </span>
                      <span className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 border-l border-slate-200">
                        {summary.cgstAmount.toLocaleString('en-IN')}
                      </span>
                      <span className="px-2.5 py-2 text-slate-600 border-l border-slate-200">Rs.</span>
                    </div>
                    <div className="grid grid-cols-[1fr_140px_60px] items-center">
                      <span className="px-3 py-2 font-semibold text-slate-800">
                        SGST ({quote.gstPercent / 2}%)
                      </span>
                      <span className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 border-l border-slate-200">
                        {summary.sgstAmount.toLocaleString('en-IN')}
                      </span>
                      <span className="px-2.5 py-2 text-slate-600 border-l border-slate-200">Rs.</span>
                    </div>
                  </>
                )}
                <div className="grid grid-cols-[1fr_140px_60px] items-center bg-[#003371] text-white border-t-2 border-[#B08E4D]">
                  <span className="px-3 py-2.5 font-bold text-sm tracking-wide">Grand Total</span>
                  <span className="px-3 py-2.5 text-right font-mono font-bold text-sm tabular-nums border-l border-white/20">
                    {summary.grandTotal.toLocaleString('en-IN')}
                  </span>
                  <span className="px-2.5 py-2.5 font-semibold border-l border-white/20">Rs.</span>
                </div>
                <div className="grid grid-cols-[1fr_140px_60px] items-center bg-[#F7F9FC]">
                  <span className="px-3 py-2 font-semibold text-slate-800">
                    Average Price per Sq.Ft. without GST
                  </span>
                  <span className="px-3 py-2 text-right font-mono font-bold tabular-nums text-[#003371] border-l border-slate-200">
                    {avgPerSqFtExclGst > 0 ? avgPerSqFtExclGst.toFixed(2) : '0.00'}
                  </span>
                  <span className="px-2.5 py-2 text-slate-600 border-l border-slate-200">Rs.</span>
                </div>
                {payments.length > 0 && (
                  <>
                    <div className="grid grid-cols-[1fr_140px_60px] items-center bg-emerald-50/60">
                      <span className="px-3 py-2 font-semibold text-emerald-900">
                        Amount Received (Net In - Out)
                      </span>
                      <span className="px-3 py-2 text-right font-mono font-bold tabular-nums text-emerald-700 border-l border-slate-200">
                        {paySummary.netReceived.toLocaleString('en-IN')}
                      </span>
                      <span className="px-2.5 py-2 text-emerald-800 border-l border-slate-200">Rs.</span>
                    </div>
                    <div className="grid grid-cols-[1fr_140px_60px] items-center bg-amber-50/60">
                      <span className="px-3 py-2 font-bold text-slate-900">
                        {paySummary.balanceDue < 0 ? 'Advance / Credit Balance' : 'Balance Due'}
                      </span>
                      <span className="px-3 py-2 text-right font-mono font-bold tabular-nums text-[#003371] border-l border-slate-200">
                        {Math.abs(paySummary.balanceDue).toLocaleString('en-IN')}
                      </span>
                      <span className="px-2.5 py-2 text-slate-700 border-l border-slate-200">Rs.</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="p-3.5 bg-[#F7F9FC] border border-slate-200 rounded-sm text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-bold uppercase tracking-wider text-[10px] text-slate-500">
                  Amount in Words:{' '}
                </span>
                <span className="font-semibold text-slate-900">
                  {numberToIndianWords(summary.grandTotal)}
                </span>
              </div>
              {quote.notes && (
                <div className="text-slate-600 italic sm:text-right max-w-md">{quote.notes}</div>
              )}
            </div>
          </section>

          <footer className="print-avoid-break grid grid-cols-2 gap-10 pt-8 mt-4 border-t border-slate-200 text-xs">
            <div>
              <div className="h-10" />
              <div className="border-t border-slate-400 pt-1.5 font-semibold text-slate-800">
                Signed by Customer
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Name, Date & Site Confirmation</div>
            </div>
            <div className="text-right">
              <div className="h-10" />
              <div className="border-t border-slate-400 pt-1.5 font-semibold text-[#003371]">
                Signed by Representative · {settings.companyName}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Authorized Signatory</div>
            </div>
          </footer>
        </article>

        {/* PAGE 2: Official Warranty Certificate & uPVC Terms */}
        {includeWarrantyPage && (
          <article className="print-sheet print-page-break mnc-sheet-shadow bg-white border border-slate-200 rounded-md p-6 sm:p-10 max-w-[980px] mx-auto overflow-hidden">
            <div className="mnc-rule -mx-6 sm:-mx-10 -mt-6 sm:-mt-10 mb-7" />
            <div className="border border-[#B08E4D]/45 p-5 sm:p-7 rounded-sm space-y-6">
              <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
                <div className="flex items-start gap-4">
                  <BrandLogo height={68} />
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#99793D] tracking-[0.12em]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>WARRANTY CERTIFICATE & uPVC TERMS</span>
                    </div>
                    <h2 className="font-brand text-2xl font-bold text-[#003371] mt-0.5">
                      {settings.companyName}
                    </h2>
                    <p className="text-xs text-slate-600">{settings.email}</p>
                  </div>
                </div>
                <div className="sm:text-right text-xs font-mono text-slate-600 shrink-0">
                  <div className="font-semibold text-[#003371]">Ref: {quote.quoteNumber}</div>
                  <div className="mt-0.5">Date: {quote.quoteDate}</div>
                </div>
              </header>

              {warrantyCards.length > 0 && (
                <div
                  className={`grid ${
                    warrantyCards.length === 1
                      ? 'grid-cols-1'
                      : warrantyCards.length === 2
                      ? 'grid-cols-2'
                      : 'grid-cols-3'
                  } border border-slate-200 rounded-md divide-x divide-slate-200 bg-[#F7F9FC] text-center`}
                >
                  {warrantyCards.map((wc) => (
                    <div key={wc.label} className="p-4">
                      <div className="font-brand text-2xl sm:text-3xl font-bold text-[#003371] tabular-nums">
                        {wc.value}
                      </div>
                      <div className="text-xs font-semibold text-slate-800 mt-0.5">{wc.label}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs leading-relaxed">
                <div className="space-y-2">
                  <h3 className="font-bold text-[#003371] border-b border-slate-200 pb-1.5">
                    01. What Is Covered
                  </h3>
                  <p className="text-slate-700 whitespace-pre-line">{warranty.coverageSummary}</p>
                </div>
                <div className="space-y-2">
                  <h3 className="font-bold text-[#003371] border-b border-slate-200 pb-1.5">
                    02. Exclusions
                  </h3>
                  <p className="text-slate-700 whitespace-pre-line">{warranty.exclusions}</p>
                </div>
              </div>

              <div className="p-4 bg-[#F7F9FC] border border-slate-200 rounded-md text-xs leading-relaxed">
                <span className="font-bold text-[#003371]">Glass Coverage: </span>
                <span className="text-slate-700">{warranty.glassNote}</span>
              </div>

              <div className="space-y-2 text-xs leading-relaxed">
                <h3 className="font-bold text-[#003371] border-b border-slate-200 pb-1.5">
                  03. Care & Maintenance Guidelines
                </h3>
                <p className="text-slate-700 whitespace-pre-line">{warranty.careGuide}</p>
              </div>

              <div className="space-y-2 text-xs leading-relaxed pt-1">
                <h3 className="font-bold text-[#003371] border-b border-slate-200 pb-1.5">
                  04. Standard uPVC Terms & Conditions
                </h3>
                <p className="text-slate-700 whitespace-pre-line">{settings.terms}</p>
              </div>

              {hasBankDetails && bank && (
                <div className="p-4 bg-[#F7F9FC] border border-slate-200 rounded-sm text-xs space-y-2">
                  <div className="font-bold text-[#003371]">Bank Details (For NEFT / RTGS)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-slate-700">
                    {bank.accountName.trim() && (
                      <div>
                        <span className="text-slate-500">Account Name :</span>{' '}
                        <span className="font-semibold text-slate-900">{bank.accountName}</span>
                      </div>
                    )}
                    {bank.accountNumber.trim() && (
                      <div>
                        <span className="text-slate-500">Account Number :</span>{' '}
                        <span className="font-mono font-semibold text-slate-900">{bank.accountNumber}</span>
                      </div>
                    )}
                    {bank.bankName.trim() && (
                      <div>
                        <span className="text-slate-500">Bank Name :</span>{' '}
                        <span className="font-semibold text-slate-900">{bank.bankName}</span>
                      </div>
                    )}
                    {bank.ifsc.trim() && (
                      <div>
                        <span className="text-slate-500">IFSC :</span>{' '}
                        <span className="font-mono font-semibold text-slate-900">{bank.ifsc}</span>
                      </div>
                    )}
                    {bank.branch.trim() && (
                      <div>
                        <span className="text-slate-500">Branch :</span>{' '}
                        <span className="font-semibold text-slate-900">{bank.branch}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <footer className="grid grid-cols-2 gap-10 pt-8 border-t border-slate-200 text-xs">
                <div>
                  <div className="h-10" />
                  <div className="border-t border-slate-400 pt-1.5 font-semibold text-[#003371]">
                    Signed by Representative / Business Associate
                  </div>
                </div>
                <div className="text-right">
                  <div className="h-10" />
                  <div className="border-t border-slate-400 pt-1.5 font-semibold text-slate-800">
                    Signed by Client
                  </div>
                </div>
              </footer>
            </div>
          </article>
        )}

        {/* PAGE 3: User-Added Hardware ONLY (never displays unadded defaults) */}
        {showHardwareSheet && (
          <article className="print-sheet print-page-break mnc-sheet-shadow bg-white border border-slate-200 rounded-md p-6 sm:p-10 max-w-[980px] mx-auto space-y-6 overflow-hidden">
            <div className="mnc-rule -mx-6 sm:-mx-10 -mt-6 sm:-mt-10 mb-6" />
            <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="flex items-start gap-4">
                <BrandLogo height={64} />
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#99793D] tracking-[0.12em]">
                    <Wrench className="w-3.5 h-3.5" />
                    <span>HARDWARE SCHEDULE INCLUDED IN THIS QUOTE</span>
                  </div>
                  <h2 className="font-brand text-2xl font-bold text-[#003371] mt-0.5">
                    {settings.companyName}
                  </h2>
                </div>
              </div>
              <div className="sm:text-right text-xs font-mono text-slate-600 shrink-0">
                <div className="font-semibold text-[#003371]">Ref: {quote.quoteNumber}</div>
                <div className="mt-0.5">Date: {quote.quoteDate}</div>
              </div>
            </header>

            {filledHardware.length > 0 && (
              <div className="border border-slate-200 rounded-md overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#003371] text-white">
                      <th className="py-2.5 px-3 text-left font-semibold w-44">Component</th>
                      <th className="py-2.5 px-3 text-left font-semibold w-44">Brand / Type</th>
                      <th className="py-2.5 px-3 text-left font-semibold w-36">Grade</th>
                      <th className="py-2.5 px-3 text-left font-semibold">Specification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filledHardware.map(({ key, label, entry }, idx) => (
                      <tr key={key} className={`align-top ${idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}`}>
                        <td className="py-3 px-3 font-semibold text-slate-900">{label}</td>
                        <td className="py-3 px-3 text-slate-800">{entry.brand || '—'}</td>
                        <td className="py-3 px-3 font-mono text-[11px] text-[#003371]">{entry.grade || '—'}</td>
                        <td className="py-3 px-3 text-slate-600 leading-relaxed">{entry.spec || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {itemHardwareNotes.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-[#003371]">Window-Wise Added Hardware</h3>
                <div className="border border-slate-200 rounded-md divide-y divide-slate-200 text-xs">
                  {itemHardwareNotes.map((n, i) => (
                    <div key={`${n.code}-${i}`} className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                      <span className="font-mono font-bold text-[#003371] w-20 shrink-0">
                        {n.code}
                      </span>
                      <span className="text-slate-500 w-32 shrink-0 truncate">{n.location}</span>
                      <span className="text-slate-800 font-medium">{n.spec}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-200 text-xs">
              {PROFILE_SERIES.filter((ps) =>
                items.some((it) => (it.profileSeries || '80-series') === ps.id)
              ).map((ps) => (
                <div key={ps.id} className="p-3 bg-[#F7F9FC] border border-slate-200 rounded-md">
                  <div className="font-bold text-[#003371]">{ps.shortLabel}</div>
                  <div className="text-[11px] text-slate-600 font-mono mt-0.5">{ps.frameDepthMm}mm depth</div>
                </div>
              ))}
            </div>
          </article>
        )}
      </div>
    </div>
  );
};
