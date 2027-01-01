import React, { useMemo, useState } from 'react';
import { CloudUpload, Copy, FilePlus2, Search, Trash2 } from 'lucide-react';
import { formatINR, type QuotationHeader, type QuoteStatus } from '../types';
import { BrandLogo } from './BrandLogo';
import { QuoteStatusModal } from './QuoteStatusModal';

interface SavedQuotesViewProps {
  quotes: QuotationHeader[];
  unsyncedIds: Set<string>;
  syncingAll: boolean;
  loading: boolean;
  isSignedIn: boolean;
  activeQuoteId: string;
  onSignIn: () => void;
  onSyncAllLocal: () => void;
  onNewQuote: () => void;
  onOpenQuote: (quote: QuotationHeader, openPreview: boolean) => void;
  onOpenInvoice: (quote: QuotationHeader) => void;
  onDuplicateQuote: (quote: QuotationHeader) => void;
  onStatusChange: (
    quoteId: string,
    nextStatus: QuoteStatus,
    meta?: { followUpDate?: string; rejectionReason?: string; statusNote?: string }
  ) => void;
  onDeleteQuote: (quoteId: string) => void;
}

const STATUS_FILTERS: ('all' | QuoteStatus)[] = [
  'all',
  'draft',
  'sent',
  'followup',
  'accepted',
  'rejected',
];

const STATUS_LABELS: Record<QuoteStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  followup: 'Follow-Up',
  accepted: 'Accepted',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
};

const STATUS_COLORS: Record<QuoteStatus, string> = {
  draft: 'text-slate-700',
  sent: 'text-[#003371]',
  followup: 'text-amber-700',
  accepted: 'text-emerald-700',
  rejected: 'text-red-700',
  cancelled: 'text-slate-500',
};

export const SavedQuotesView: React.FC<SavedQuotesViewProps> = ({
  quotes,
  unsyncedIds,
  syncingAll,
  loading,
  isSignedIn,
  activeQuoteId,
  onSignIn,
  onSyncAllLocal,
  onNewQuote,
  onOpenQuote,
  onOpenInvoice,
  onDuplicateQuote,
  onStatusChange,
  onDeleteQuote,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | QuoteStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusModalTarget, setStatusModalTarget] = useState<{
    quote: QuotationHeader;
    initialStatus: QuoteStatus;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotes.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.customerName.toLowerCase().includes(q) ||
        item.quoteNumber.toLowerCase().includes(q) ||
        item.siteName.toLowerCase().includes(q) ||
        item.customerPhone.toLowerCase().includes(q) ||
        (item.customerEmail || '').toLowerCase().includes(q)
      );
    });
  }, [quotes, search, statusFilter]);

  if (!isSignedIn && quotes.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden max-w-lg mx-auto my-8 mnc-sheet-shadow">
        <div className="mnc-rule" />
        <div className="p-10 text-center">
          <div className="flex justify-center mb-4">
            <BrandLogo height={84} />
          </div>
          <h2 className="font-brand text-2xl font-bold text-[#003371]">
            Cloud Quotation Archive
          </h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Sign in with Google (<strong>srishambhaviupvc@gmail.com</strong>) to save customer quotations permanently across all phones and computers. Quotations you create or download are also backed up on this device automatically.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 px-6 py-2.5 text-sm font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] transition-colors"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  const unsyncedCount = quotes.filter((q) => unsyncedIds.has(q.id)).length;

  return (
    <div className="space-y-4">
      {(!isSignedIn || unsyncedCount > 0) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-amber-900">
            {!isSignedIn ? (
              <>
                Showing quotations saved on <strong>this device</strong>. Sign in with{' '}
                <strong>srishambhaviupvc@gmail.com</strong> to back them up to the cloud and share with your partner.
              </>
            ) : (
              <>
                <strong>{unsyncedCount}</strong> {unsyncedCount === 1 ? 'quotation is' : 'quotations are'} saved on this device and not yet synced to the cloud.
              </>
            )}
          </p>
          {isSignedIn ? (
            <button
              type="button"
              disabled={syncingAll}
              onClick={onSyncAllLocal}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              {syncingAll ? 'Syncing...' : `Sync All to Cloud (${unsyncedCount})`}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] whitespace-nowrap shrink-0"
            >
              Sign In to Sync
            </button>
          )}
        </div>
      )}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer, quote #, site"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'all' ? 'All' : STATUS_LABELS[st]}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onNewQuote}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          New Quotation
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="px-5 py-4 animate-pulse flex items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="h-4 bg-slate-200 rounded w-48" />
                  <div className="h-3 bg-slate-100 rounded w-72" />
                </div>
                <div className="h-5 bg-slate-200 rounded w-24" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              {quotes.length === 0 ? 'No saved quotations yet' : 'No matching quotations found'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {quotes.length === 0
                ? 'Design windows and save your first quotation to see it here.'
                : 'Try adjusting your search text or status filter.'}
            </p>
            {quotes.length === 0 && (
              <button
                type="button"
                onClick={onNewQuote}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#003371] rounded-lg hover:bg-[#002657]"
              >
                Create First Quotation
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#003371] text-white">
                  <th className="py-3 px-4 text-left font-semibold">Quotation / Customer</th>
                  <th className="py-3 px-3 text-left font-semibold">Date</th>
                  <th className="py-3 px-3 text-right font-semibold">Units / Area</th>
                  <th className="py-3 px-3 text-right font-semibold">Grand Total</th>
                  <th className="py-3 px-3 text-right font-semibold">Received / Balance</th>
                  <th className="py-3 px-3 text-left font-semibold">Status</th>
                  <th className="py-3 px-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((q) => {
                  const locked =
                    q.status === 'accepted' ||
                    q.status === 'rejected' ||
                    q.status === 'cancelled';
                  const isActive = q.id === activeQuoteId;
                  const netReceived = (q.paidAmount || 0) - (q.paidOutAmount || 0);
                  const balanceDue = Math.round(q.grandTotal || 0) - netReceived;
                  return (
                    <tr
                      key={q.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isActive ? 'bg-[#003371]/[0.03]' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 flex items-center gap-2">
                          <span>{q.customerName || 'Valued Customer'}</span>
                          {unsyncedIds.has(q.id) && (
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                              Device Only
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500 mt-0.5 font-mono">
                          {q.quoteNumber}
                          {q.siteName ? ` · ${q.siteName}` : ''}
                          {q.customerPhone ? ` · ${q.customerPhone}` : ''}
                          {q.customerEmail ? ` · ${q.customerEmail}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {q.quoteDate}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {q.totalQty} units · {q.totalAreaSqFt.toFixed(1)} sf
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatINR(q.grandTotal)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="text-emerald-700 font-semibold">
                          In: {formatINR(netReceived)}
                        </div>
                        <div
                          className={`text-[11px] font-medium ${
                            balanceDue <= 0 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {q.grandTotal > 0 && balanceDue <= 0
                            ? balanceDue === 0
                              ? 'Paid in full'
                              : `Credit ${formatINR(Math.abs(balanceDue))}`
                            : `Due: ${formatINR(Math.max(0, balanceDue))}`}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 align-top">
                        <div className="flex flex-col items-start gap-1">
                          {locked ? (
                            <button
                              type="button"
                              onClick={() =>
                                setStatusModalTarget({ quote: q, initialStatus: q.status })
                              }
                              className={`text-left font-semibold hover:underline whitespace-nowrap ${STATUS_COLORS[q.status]}`}
                              title="View or update status details"
                            >
                              {STATUS_LABELS[q.status]}
                            </button>
                          ) : (
                            <select
                              value={q.status}
                              onChange={(e) => {
                                const next = e.target.value as QuoteStatus;
                                if (next === 'draft') {
                                  onStatusChange(q.id, 'draft');
                                } else {
                                  setStatusModalTarget({ quote: q, initialStatus: next });
                                }
                              }}
                              className={`text-xs font-semibold border border-slate-200 rounded-md px-2 py-1 bg-white ${STATUS_COLORS[q.status]}`}
                            >
                              <option value="draft">Draft</option>
                              <option value="sent">Sent</option>
                              <option value="followup">Follow-Up</option>
                              <option value="accepted">Accepted</option>
                              <option value="rejected">Rejected</option>
                            </select>
                          )}
                          {q.followUpDate && q.status !== 'draft' && (
                            <span
                              className={`text-[10px] font-mono whitespace-nowrap ${
                                q.status === 'followup'
                                  ? 'text-amber-700 font-semibold'
                                  : q.status === 'accepted'
                                  ? 'text-emerald-700'
                                  : q.status === 'rejected'
                                  ? 'text-red-700'
                                  : 'text-slate-500'
                              }`}
                            >
                              {q.status === 'followup' ? 'Follow-up: ' : ''}
                              {q.followUpDate}
                            </span>
                          )}
                          {q.status === 'rejected' && q.rejectionReason && (
                            <span
                              className="text-[10px] text-red-700/90 max-w-[160px] truncate"
                              title={q.rejectionReason}
                            >
                              {q.rejectionReason}
                            </span>
                          )}
                          {q.status === 'followup' && q.statusNote && (
                            <span
                              className="text-[10px] text-amber-800/80 max-w-[160px] truncate"
                              title={q.statusNote}
                            >
                              {q.statusNote}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenQuote(q, false)}
                            className="px-2.5 py-1.5 font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100"
                          >
                            {locked ? 'View' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenQuote(q, true)}
                            className="px-2.5 py-1.5 font-medium text-[#003371] border border-[#003371]/30 rounded-md hover:bg-[#003371]/[0.06]"
                          >
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenInvoice(q)}
                            className="px-2.5 py-1.5 font-semibold text-emerald-800 border border-emerald-200 bg-emerald-50/70 rounded-md hover:bg-emerald-100/70"
                          >
                            Invoice
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateQuote(q)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                            title="Duplicate as new draft"
                            aria-label="Duplicate quotation"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === q.id ? (
                            <div className="inline-flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteQuote(q.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 text-[11px] font-semibold text-white bg-red-600 rounded hover:bg-red-700"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-[11px] text-slate-600 border border-slate-200 rounded hover:bg-slate-100"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(q.id)}
                              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md"
                              title="Delete quotation"
                              aria-label="Delete quotation"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {statusModalTarget && (
        <QuoteStatusModal
          key={`${statusModalTarget.quote.id}-${statusModalTarget.initialStatus}`}
          open={Boolean(statusModalTarget)}
          quote={statusModalTarget.quote}
          initialStatus={statusModalTarget.initialStatus}
          onClose={() => setStatusModalTarget(null)}
          onConfirm={(nextStatus, meta) => {
            onStatusChange(statusModalTarget.quote.id, nextStatus, meta);
            setStatusModalTarget(null);
          }}
        />
      )}
    </div>
  );
};
