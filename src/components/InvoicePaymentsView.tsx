import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  MessageCircle,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { downloadInvoicePdf } from '../lib/pdfGenerator';
import {
  PAYMENT_IN_STAGES,
  PAYMENT_MODES,
  PAYMENT_OUT_STAGES,
  computePaymentSummary,
  computeQuotationSummary,
  formatDimensions,
  formatINR,
  generateInvoiceNumber,
  getSeriesMeta,
  getWindowMeta,
  makeSafeId,
  numberToIndianWords,
  todayISO,
  type CompanySettings,
  type PaymentDirection,
  type PaymentMode,
  type PaymentRecord,
  type QuotationHeader,
  type QuotationItem,
} from '../types';
import { BrandLogo } from './BrandLogo';

interface InvoicePaymentsViewProps {
  quote: QuotationHeader;
  items: QuotationItem[];
  payments: PaymentRecord[];
  settings: CompanySettings;
  isSignedIn: boolean;
  isExistingQuote: boolean;
  savingPayment: boolean;
  onUpdateInvoiceMeta: (invoiceNumber: string, invoiceDate: string) => void;
  onAddPayment: (payment: PaymentRecord) => Promise<void>;
  onDeletePayment: (paymentId: string) => Promise<void>;
  onSaveQuoteFirst: () => Promise<void>;
  onAutoArchive?: (reason: string) => void;
}

export const InvoicePaymentsView: React.FC<InvoicePaymentsViewProps> = ({
  quote,
  items,
  payments,
  settings,
  isSignedIn,
  isExistingQuote,
  savingPayment,
  onUpdateInvoiceMeta,
  onAddPayment,
  onDeletePayment,
  onSaveQuoteFirst,
  onAutoArchive,
}) => {
  const [direction, setDirection] = useState<PaymentDirection>('in');
  const [stage, setStage] = useState<string>(PAYMENT_IN_STAGES[0]);
  const [amountText, setAmountText] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(todayISO());
  const [mode, setMode] = useState<PaymentMode>('UPI');
  const [reference, setReference] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  const invoiceNumber = quote.invoiceNumber?.trim() || generateInvoiceNumber(quote.quoteNumber);
  const invoiceDate = quote.invoiceDate?.trim() || todayISO();

  const summary = useMemo(
    () =>
      computeQuotationSummary(
        items,
        quote.discountPercent,
        quote.gstPercent,
        quote.installationCharge,
        quote.transportCharge
      ),
    [
      items,
      quote.discountPercent,
      quote.gstPercent,
      quote.installationCharge,
      quote.transportCharge,
    ]
  );

  const paySummary = useMemo(
    () => computePaymentSummary(summary.grandTotal, payments),
    [summary.grandTotal, payments]
  );

  // Chronological ledger with running balance after each transaction
  const ledgerRows = useMemo(() => {
    const sorted = [...payments].sort((a, b) => {
      if (a.paymentDate !== b.paymentDate) return a.paymentDate.localeCompare(b.paymentDate);
      return (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0);
    });
    let runningNet = 0;
    return sorted.map((p) => {
      runningNet += p.direction === 'in' ? p.amount : -p.amount;
      return {
        ...p,
        runningNet,
        balanceAfter: Math.round(summary.grandTotal) - runningNet,
      };
    });
  }, [payments, summary.grandTotal]);

  const bank = settings.bankDetails;
  const hasBankDetails = Boolean(
    bank &&
      (bank.accountName.trim() ||
        bank.accountNumber.trim() ||
        bank.bankName.trim() ||
        bank.ifsc.trim() ||
        bank.branch.trim())
  );

  const handleDirectionChange = (next: PaymentDirection) => {
    setDirection(next);
    setStage(next === 'in' ? PAYMENT_IN_STAGES[0] : PAYMENT_OUT_STAGES[0]);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountText);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return;

    const record: PaymentRecord = {
      id: makeSafeId('pay'),
      ownerId: quote.ownerId,
      quoteId: quote.id,
      direction,
      stage: stage.trim() || (direction === 'in' ? 'Payment Received' : 'Payment Out / Refund'),
      amount: Math.round(numericAmount * 100) / 100,
      paymentDate,
      mode,
      reference: reference.trim(),
      note: note.trim(),
      createdAtMs: Date.now(),
    };

    await onAddPayment(record);
    setAmountText('');
    setReference('');
    setNote('');
    // Smartly advance default stage label after initial advance
    if (direction === 'in' && stage === 'Initial Advance') {
      setStage('Middle Payment');
    }
  };

  const handleDownloadInvoice = async () => {
    setDownloadingPdf(true);
    setPdfNotice(null);
    try {
      const filename = await downloadInvoicePdf({
        quote: { ...quote, invoiceNumber, invoiceDate },
        items,
        payments,
        settings,
      });
      setPdfNotice({ text: `Downloaded ${filename} and saved to archive.` });
      onAutoArchive?.('Invoice PDF downloaded');
      window.setTimeout(() => setPdfNotice(null), 4000);
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : '';
      setPdfNotice({
        text: `Could not generate Invoice PDF${msg ? ` (${msg})` : ''}. Please tap Print and choose "Save as PDF".`,
        isError: true,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const whatsappText = useMemo(() => {
    const lines = [
      `*${settings.companyName}*`,
      `Invoice: ${invoiceNumber}`,
      `Quote Ref: ${quote.quoteNumber}`,
      `Date: ${invoiceDate}`,
      `Customer: ${quote.customerName || 'Valued Customer'}`,
      '------------------------',
      `Grand Total: ${formatINR(summary.grandTotal)}`,
      `Total Received (In): ${formatINR(paySummary.totalIn)}`,
      paySummary.totalOut > 0 ? `Paid Out / Refund: ${formatINR(paySummary.totalOut)}` : '',
      `Net Received: ${formatINR(paySummary.netReceived)}`,
      `*Balance Due: ${formatINR(Math.max(0, paySummary.balanceDue))}*`,
      paySummary.balanceDue < 0 ? `Credit / Overpaid: ${formatINR(Math.abs(paySummary.balanceDue))}` : '',
      `Status: ${paySummary.status}`,
      settings.email ? `Email: ${settings.email}` : '',
      settings.phone ? `Contact: ${settings.phone}` : '',
    ].filter(Boolean);
    return lines.join('\n');
  }, [settings, invoiceNumber, quote, invoiceDate, summary.grandTotal, paySummary]);

  const cleanPhone = quote.customerPhone.replace(/[^0-9]/g, '');
  const waHref = `https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}?text=${encodeURIComponent(
    whatsappText
  )}`;

  const stageSuggestions = direction === 'in' ? PAYMENT_IN_STAGES : PAYMENT_OUT_STAGES;

  return (
    <div className="space-y-6">
      {/* Live Automatic Financial KPI Strip */}
      <section className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Invoice Total (Incl. GST)
          </div>
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatINR(summary.grandTotal)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-mono">
            {summary.totalQty} units · {summary.totalAreaSqFt.toFixed(2)} sq.ft
          </div>
        </div>

        <div className="bg-white border border-emerald-200 rounded-md p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Payment In (Received)
            </span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {formatINR(paySummary.totalIn)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {paySummary.inCount} receipt{paySummary.inCount === 1 ? '' : 's'} recorded
          </div>
        </div>

        <div className="bg-white border border-amber-200 rounded-md p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              Payment Out (Refund)
            </span>
            <ArrowUpRight className="w-4 h-4 text-amber-700" />
          </div>
          <div className="font-mono text-2xl font-bold text-amber-800 tabular-nums mt-1">
            {formatINR(paySummary.totalOut)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {paySummary.outCount} payout{paySummary.outCount === 1 ? '' : 's'} / adjustment{paySummary.outCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="bg-[#003371] text-white border border-[#003371] border-t-2 border-t-[#B08E4D] rounded-md p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-100">
              {paySummary.balanceDue < 0 ? 'Credit / Overpaid' : 'Balance Due'}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#E5C98E]">
              {paySummary.status}
            </span>
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums mt-1">
            {formatINR(Math.abs(paySummary.balanceDue))}
          </div>
          <div className="text-[11px] text-blue-100 mt-1 font-mono tabular-nums">
            Net Received: {formatINR(paySummary.netReceived)}
          </div>
        </div>
      </section>

      {/* Cloud Save Reminder (only if signed in and quote hasn't been saved yet) */}
      {isSignedIn && !isExistingQuote && (
        <div className="no-print bg-amber-50 border border-amber-200 rounded-md px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <span>
            Save this quotation to the cloud first so all <strong>Payment In / Payment Out</strong> entries stay permanently linked to this customer.
          </span>
          <button
            type="button"
            onClick={onSaveQuoteFirst}
            className="px-3.5 py-1.5 font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] whitespace-nowrap shrink-0"
          >
            Save Quotation to Cloud
          </button>
        </div>
      )}

      {/* Record Payment In / Out Form + History Ledger */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleRecordPayment}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden"
        >
          <div className="mnc-rule" />
          <div className="p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#003371]">
                Record Payment In / Payment Out
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every entry automatically updates Received Amount, Balance Due, and the Invoice below.
              </p>
            </div>

            {/* In vs Out Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => handleDirectionChange('in')}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded transition-colors ${
                  direction === 'in'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowDownLeft className="w-3.5 h-3.5" />
                Payment In
              </button>
              <button
                type="button"
                onClick={() => handleDirectionChange('out')}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded transition-colors ${
                  direction === 'out'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                Payment Out
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Stage / Purpose
              </label>
              <input
                type="text"
                list="payment-stage-list"
                maxLength={80}
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                placeholder={direction === 'in' ? 'Initial Advance / Middle Payment' : 'Customer Refund'}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
              />
              <datalist id="payment-stage-list">
                {stageSuggestions.map((st) => (
                  <option key={st} value={st} />
                ))}
              </datalist>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {stageSuggestions.slice(0, 4).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStage(st)}
                    className={`px-2 py-0.5 text-[10px] font-medium rounded border transition-colors ${
                      stage === st
                        ? 'border-[#003371] bg-[#003371]/[0.07] text-[#003371]'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.01"
                  max={100000000}
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  placeholder="Enter ₹ amount"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            {/* Quick Amount Fill Helpers */}
            {direction === 'in' && summary.grandTotal > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStage('Initial Advance');
                    setAmountText(String(Math.round(summary.grandTotal * 0.5)));
                  }}
                  className="px-2.5 py-1 text-[11px] font-medium text-[#003371] border border-[#003371]/30 rounded hover:bg-[#003371]/[0.05]"
                >
                  Fill 50% Advance ({formatINR(summary.grandTotal * 0.5)})
                </button>
                {paySummary.balanceDue > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setStage(payments.length > 0 ? 'Final Balance' : 'Full Payment');
                      setAmountText(String(Math.round(paySummary.balanceDue)));
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium text-emerald-800 border border-emerald-200 rounded hover:bg-emerald-50"
                  >
                    Fill Balance Due ({formatINR(paySummary.balanceDue)})
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Payment Mode
                </label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as PaymentMode)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Ref / UTR No.
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Optional UTR / Cheque #"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Note (Optional)
              </label>
              <input
                type="text"
                maxLength={250}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Received before factory cutting"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={savingPayment || !amountText || Number(amountText) <= 0}
              className={`w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-sm font-semibold text-white rounded-md disabled:opacity-50 transition-colors ${
                direction === 'in'
                  ? 'bg-emerald-700 hover:bg-emerald-800'
                  : 'bg-amber-700 hover:bg-amber-800'
              }`}
            >
              <Plus className="w-4 h-4" />
              {savingPayment
                ? 'Updating...'
                : direction === 'in'
                ? 'Add Payment In (Received)'
                : 'Add Payment Out (Refund)'}
            </button>
          </div>
        </form>

        {/* Transaction Ledger Table */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#003371]">
                Customer Payment History
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {quote.customerName || 'New Customer'} · Ref {quote.quoteNumber}
              </p>
            </div>
            <div className="text-xs font-mono text-slate-600">
              {payments.length} transaction{payments.length === 1 ? '' : 's'}
            </div>
          </div>

          {ledgerRows.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700">No payments recorded yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Record the initial advance, middle stage payments, or any refund on the left. Totals update automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F7F9FC] border-b border-slate-200 text-slate-700">
                    <th className="py-2.5 px-3 text-left font-semibold">Date</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Type / Stage</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Mode / Ref</th>
                    <th className="py-2.5 px-3 text-right font-semibold">In / Out</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Balance After</th>
                    <th className="py-2.5 px-2 text-right font-semibold w-16"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerRows.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {p.paymentDate}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                          {p.direction === 'in' ? (
                            <span className="inline-flex items-center gap-0.5 text-emerald-700">
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                              IN
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-amber-700">
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              OUT
                            </span>
                          )}
                          <span className="text-slate-300">·</span>
                          <span>{p.stage}</span>
                        </div>
                        {p.note && <div className="text-[11px] text-slate-500 mt-0.5">{p.note}</div>}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        <div className="font-medium text-slate-800">{p.mode}</div>
                        {p.reference && <div className="font-mono text-[10px] text-slate-500">{p.reference}</div>}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          p.direction === 'in' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {p.direction === 'in' ? '+' : '-'}
                        {formatINR(p.amount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {p.balanceAfter < 0
                          ? `Cr ${formatINR(Math.abs(p.balanceAfter))}`
                          : formatINR(p.balanceAfter)}
                      </td>
                      <td className="py-3 px-2 text-right whitespace-nowrap">
                        {confirmDeleteId === p.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                void onDeletePayment(p.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 text-[10px] font-semibold text-white bg-red-600 rounded"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-[10px] text-slate-600 border border-slate-200 rounded"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
                            title="Delete payment entry"
                            aria-label="Delete payment entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Invoice Controls Strip */}
      <div className="no-print bg-white border border-slate-200 rounded-md p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Invoice Number
            </label>
            <input
              type="text"
              maxLength={40}
              value={invoiceNumber}
              onChange={(e) => onUpdateInvoiceMeta(e.target.value, invoiceDate)}
              className="px-3 py-1.5 text-xs font-mono font-semibold text-[#003371] border border-slate-200 rounded-md w-44"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Invoice Date
            </label>
            <input
              type="date"
              value={invoiceDate}
              onChange={(e) => onUpdateInvoiceMeta(invoiceNumber, e.target.value)}
              className="px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleDownloadInvoice}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingPdf ? 'Creating Invoice PDF...' : 'Download Invoice PDF'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 bg-white rounded-md hover:bg-slate-50"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onAutoArchive?.('Invoice sent via WhatsApp')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-md hover:bg-[#166534]"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Send Balance on WhatsApp
          </a>
        </div>
      </div>

      {pdfNotice && (
        <div
          className={`no-print max-w-[980px] mx-auto px-3 py-2 text-xs font-medium rounded-md border ${
            pdfNotice.isError
              ? 'text-red-800 bg-red-50 border-red-200'
              : 'text-emerald-800 bg-emerald-50 border-emerald-200'
          }`}
        >
          {pdfNotice.text}
        </div>
      )}

      {/* LIVE AUTOMATIC TAX INVOICE & PAYMENT RECEIPT SHEET */}
      <article className="print-sheet mnc-sheet-shadow bg-white border border-slate-200 rounded-md p-6 sm:p-10 max-w-[980px] mx-auto space-y-6 overflow-hidden">
        <div className="mnc-rule -mx-6 sm:-mx-10 -mt-6 sm:-mt-10 mb-6" />

        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-start gap-4">
            <BrandLogo height={74} />
            <div>
              <div className="text-[10px] font-bold tracking-[0.16em] text-[#99793D] uppercase">
                Tax Invoice & Payment Receipt
              </div>
              <h2 className="font-brand text-2xl font-bold text-[#003371] leading-tight mt-0.5">
                {settings.companyName}
              </h2>
              <p className="text-xs text-slate-600 mt-1 max-w-md">{settings.address}</p>
              <div className="text-xs text-slate-700 mt-1 space-x-2">
                {settings.phone && <span className="font-mono">Ph: {settings.phone}</span>}
                {settings.email && <span>{settings.email}</span>}
                {settings.gstin && <span className="font-mono font-semibold text-[#003371]">GSTIN: {settings.gstin}</span>}
              </div>
            </div>
          </div>
          <div className="sm:text-right text-xs space-y-0.5 shrink-0">
            <div className="font-mono text-base font-bold text-[#003371]">{invoiceNumber}</div>
            <div className="font-mono text-slate-600">Invoice Date: {invoiceDate}</div>
            <div className="font-mono text-slate-600">Quote Ref: {quote.quoteNumber}</div>
            <div className="pt-1">
              <span
                className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded border ${
                  paySummary.status === 'Paid' || paySummary.status === 'Overpaid'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : paySummary.status === 'Partially Paid'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                {paySummary.status}
              </span>
            </div>
          </div>
        </header>

        {/* Bill To */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-4 bg-[#F7F9FC] border border-slate-200 rounded-sm text-xs">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Bill To
            </div>
            <div className="text-sm font-bold text-slate-900">
              {quote.customerName || 'Valued Customer'}
            </div>
            {quote.siteName && <div className="text-slate-700 font-medium">{quote.siteName}</div>}
            {quote.customerAddress && <div className="text-slate-600 mt-0.5">{quote.customerAddress}</div>}
            {quote.customerPhone && <div className="font-mono text-slate-700 mt-0.5">Ph: {quote.customerPhone}</div>}
            {quote.customerEmail && <div className="text-slate-700">Email: {quote.customerEmail}</div>}
          </div>
          <div className="sm:text-right flex flex-col justify-center gap-1">
            <div>
              <span className="text-slate-500">Grand Total:</span>{' '}
              <strong className="font-mono text-slate-900">{formatINR(summary.grandTotal)}</strong>
            </div>
            <div>
              <span className="text-slate-500">Net Received:</span>{' '}
              <strong className="font-mono text-emerald-700">{formatINR(paySummary.netReceived)}</strong>
            </div>
            <div className="text-sm">
              <span className="text-slate-600 font-semibold">
                {paySummary.balanceDue < 0 ? 'Credit Balance:' : 'Balance Due:'}
              </span>{' '}
              <strong className="font-mono text-[#003371]">
                {formatINR(Math.abs(paySummary.balanceDue))}
              </strong>
            </div>
          </div>
        </section>

        {/* Itemized Table WITH Profile Brand column */}
        <section className="overflow-x-auto border border-slate-300 rounded-sm">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#003371] text-white">
                <th className="py-2.5 px-2.5 text-left font-semibold">Code</th>
                <th className="py-2.5 px-2.5 text-left font-semibold">Description / Location</th>
                <th className="py-2.5 px-2.5 text-left font-semibold">Profile Brand</th>
                <th className="py-2.5 px-2.5 text-left font-semibold">Series</th>
                <th className="py-2.5 px-2.5 text-left font-semibold">Size</th>
                <th className="py-2.5 px-2 text-right font-semibold">Area</th>
                <th className="py-2.5 px-2 text-right font-semibold">Qty</th>
                <th className="py-2.5 px-2.5 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No items in this quotation yet.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => {
                  const meta = getWindowMeta(item.windowType);
                  const sm = getSeriesMeta(item.profileSeries || '80-series');
                  return (
                    <tr key={item.id} className={idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}>
                      <td className="py-2.5 px-2.5 font-mono font-bold text-[#003371]">{item.code}</td>
                      <td className="py-2.5 px-2.5">
                        <div className="font-semibold text-slate-900">{meta.shortLabel}</div>
                        <div className="text-[11px] text-slate-500">{item.location}</div>
                      </td>
                      <td className="py-2.5 px-2.5 font-medium text-slate-800">
                        {item.profileBrand || '—'}
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-700">{sm.shortLabel}</td>
                      <td className="py-2.5 px-2.5 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                        {formatDimensions(item.widthMm, item.heightMm, item.displayUnit).split(' (')[0]}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">{item.areaSqFt.toFixed(2)}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">{item.quantity}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono font-semibold tabular-nums">
                        {formatINR(item.lineTotal)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>

        {/* Totals + Payment Summary */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-7 space-y-4 text-xs">
            <div className="border border-slate-300 rounded-sm overflow-hidden">
              <div className="px-3 py-2 bg-[#E6EDF5] border-b border-slate-300 font-bold text-slate-900">
                Payment Schedule (In / Out Ledger)
              </div>
              {ledgerRows.length === 0 ? (
                <div className="p-3.5 text-slate-500 italic">No payments recorded yet.</div>
              ) : (
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-1.5 px-2.5 text-left">Date</th>
                      <th className="py-1.5 px-2.5 text-left">Stage</th>
                      <th className="py-1.5 px-2.5 text-left">Mode</th>
                      <th className="py-1.5 px-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ledgerRows.map((p) => (
                      <tr key={p.id}>
                        <td className="py-1.5 px-2.5 font-mono text-slate-600">{p.paymentDate}</td>
                        <td className="py-1.5 px-2.5 text-slate-800">
                          <span className={p.direction === 'in' ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                            [{p.direction.toUpperCase()}]
                          </span>{' '}
                          {p.stage}
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-600">
                          {p.mode}
                          {p.reference ? ` (${p.reference})` : ''}
                        </td>
                        <td
                          className={`py-1.5 px-2.5 text-right font-mono font-semibold tabular-nums ${
                            p.direction === 'in' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {p.direction === 'in' ? '+' : '-'}
                          {formatINR(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="p-3 bg-[#F7F9FC] border border-slate-200 rounded-sm">
              <span className="font-bold uppercase tracking-wider text-[10px] text-slate-500">
                Invoice Amount in Words:{' '}
              </span>
              <span className="font-semibold text-slate-900">
                {numberToIndianWords(summary.grandTotal)}
              </span>
            </div>

            {hasBankDetails && bank && (
              <div className="p-3.5 bg-[#F7F9FC] border border-slate-200 rounded-sm space-y-1">
                <div className="font-bold text-[#003371]">Bank Details (NEFT / RTGS)</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 text-[11px] text-slate-700">
                  {bank.accountName.trim() && <div>A/C Name: <strong>{bank.accountName}</strong></div>}
                  {bank.accountNumber.trim() && <div>A/C No: <strong className="font-mono">{bank.accountNumber}</strong></div>}
                  {bank.bankName.trim() && <div>Bank: <strong>{bank.bankName}</strong></div>}
                  {bank.ifsc.trim() && <div>IFSC: <strong className="font-mono">{bank.ifsc}</strong></div>}
                  {bank.branch.trim() && <div>Branch: <strong>{bank.branch}</strong></div>}
                </div>
              </div>
            )}
          </div>

          <div className="md:col-span-5 border border-slate-300 rounded-sm overflow-hidden text-xs divide-y divide-slate-200">
            <div className="flex justify-between px-3.5 py-2">
              <span className="text-slate-600">Basic Subtotal</span>
              <span className="font-mono font-semibold tabular-nums">{formatINR(summary.subtotal)}</span>
            </div>
            {summary.discountAmount > 0 && (
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-600">Discount ({quote.discountPercent}%)</span>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  -{formatINR(summary.discountAmount)}
                </span>
              </div>
            )}
            {quote.installationCharge > 0 && (
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-600">Installation</span>
                <span className="font-mono tabular-nums">{formatINR(quote.installationCharge)}</span>
              </div>
            )}
            {quote.transportCharge > 0 && (
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-600">Transportation</span>
                <span className="font-mono tabular-nums">{formatINR(quote.transportCharge)}</span>
              </div>
            )}
            {quote.gstPercent > 0 && (
              <>
                <div className="flex justify-between px-3.5 py-2">
                  <span className="text-slate-600">CGST ({quote.gstPercent / 2}%)</span>
                  <span className="font-mono tabular-nums">{formatINR(summary.cgstAmount)}</span>
                </div>
                <div className="flex justify-between px-3.5 py-2">
                  <span className="text-slate-600">SGST ({quote.gstPercent / 2}%)</span>
                  <span className="font-mono tabular-nums">{formatINR(summary.sgstAmount)}</span>
                </div>
              </>
            )}
            <div className="flex justify-between px-3.5 py-2.5 bg-[#003371] text-white border-t-2 border-[#B08E4D]">
              <span className="font-bold">Grand Total</span>
              <span className="font-mono font-bold tabular-nums">{formatINR(summary.grandTotal)}</span>
            </div>
            <div className="flex justify-between px-3.5 py-2 bg-emerald-50/70">
              <span className="text-emerald-900 font-medium">Payment In (Received)</span>
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                {formatINR(paySummary.totalIn)}
              </span>
            </div>
            {paySummary.totalOut > 0 && (
              <div className="flex justify-between px-3.5 py-2 bg-amber-50/70">
                <span className="text-amber-900 font-medium">Payment Out (Refund)</span>
                <span className="font-mono font-semibold text-amber-700 tabular-nums">
                  -{formatINR(paySummary.totalOut)}
                </span>
              </div>
            )}
            <div className="flex justify-between px-3.5 py-2.5 bg-[#F7F9FC]">
              <span className="font-bold text-slate-900">
                {paySummary.balanceDue < 0 ? 'Credit / Overpaid' : 'Balance Due'}
              </span>
              <span className="font-mono font-bold text-[#003371] tabular-nums">
                {formatINR(Math.abs(paySummary.balanceDue))}
              </span>
            </div>
          </div>
        </section>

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
              For {settings.companyName}
            </div>
            <div className="text-[11px] text-slate-500">Authorized Signatory</div>
          </div>
        </footer>
      </article>
    </div>
  );
};
