import React, { useState } from 'react';
import { Calendar, CheckCircle2, Clock, Send, X, XCircle } from 'lucide-react';
import {
  REJECTION_REASON_PRESETS,
  todayISO,
  type QuotationHeader,
  type QuoteStatus,
} from '../types';

interface QuoteStatusModalProps {
  open: boolean;
  quote: QuotationHeader;
  initialStatus: QuoteStatus;
  onClose: () => void;
  onConfirm: (
    nextStatus: QuoteStatus,
    meta: { followUpDate: string; rejectionReason: string; statusNote: string }
  ) => void;
}

const CHOICE_META: {
  id: Exclude<QuoteStatus, 'draft' | 'cancelled'>;
  label: string;
  activeClass: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'sent',
    label: 'Sent',
    activeClass: 'bg-[#003371] text-white border-[#003371]',
    icon: Send,
  },
  {
    id: 'followup',
    label: 'Follow-Up',
    activeClass: 'bg-amber-600 text-white border-amber-600',
    icon: Clock,
  },
  {
    id: 'accepted',
    label: 'Accepted',
    activeClass: 'bg-emerald-700 text-white border-emerald-700',
    icon: CheckCircle2,
  },
  {
    id: 'rejected',
    label: 'Rejected',
    activeClass: 'bg-red-700 text-white border-red-700',
    icon: XCircle,
  },
];

function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const QuoteStatusModal: React.FC<QuoteStatusModalProps> = ({
  open,
  quote,
  initialStatus,
  onClose,
  onConfirm,
}) => {
  const safeInit: QuoteStatus =
    initialStatus === 'draft' ? 'sent' : initialStatus;
  const [status, setStatus] = useState<QuoteStatus>(safeInit);
  const [date, setDate] = useState<string>(() => {
    if (quote.followUpDate) return quote.followUpDate;
    return safeInit === 'followup' ? addDaysISO(3) : todayISO();
  });
  const [reason, setReason] = useState<string>(quote.rejectionReason || '');
  const [note, setNote] = useState<string>(quote.statusNote || '');
  const [error, setError] = useState<string>('');

  if (!open) return null;

  const dateLabel =
    status === 'followup'
      ? 'Next Follow-Up Date'
      : status === 'accepted'
      ? 'Accepted Date'
      : status === 'rejected'
      ? 'Rejected Date'
      : 'Sent Date';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'followup' && !date) {
      setError('Please pick a follow-up date.');
      return;
    }
    if (status === 'rejected' && !reason.trim()) {
      setError('Please select or enter the reason for rejection.');
      return;
    }
    setError('');
    onConfirm(status, {
      followUpDate: date || todayISO(),
      rejectionReason: status === 'rejected' ? reason.trim().slice(0, 300) : '',
      statusNote: note.trim().slice(0, 300),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Update Quotation Status"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200"
      >
        <div className="px-4 py-3 bg-[#003371] text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold truncate">Update Quotation Outcome</h3>
            <p className="text-[11px] text-blue-100 truncate">
              {quote.customerName || 'Valued Customer'} · {quote.quoteNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Status Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Status After Sending
            </label>
            <div className="grid grid-cols-2 gap-2">
              {CHOICE_META.map((c) => {
                const Icon = c.icon;
                const active = status === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setStatus(c.id);
                      setError('');
                      if (c.id === 'followup' && (!date || date === todayISO())) {
                        setDate(addDaysISO(3));
                      } else if (c.id !== 'followup' && !date) {
                        setDate(todayISO());
                      }
                    }}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border transition-colors ${
                      active
                        ? c.activeClass
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date Field */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
              <Calendar className="w-3.5 h-3.5 text-[#003371]" />
              {dateLabel}
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setError('');
              }}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>

          {/* Rejection Reason (when Rejected selected) */}
          {status === 'rejected' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-red-700">
                Reason for Rejection *
              </label>
              <div className="flex flex-wrap gap-1.5">
                {REJECTION_REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setReason(preset);
                      setError('');
                    }}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                      reason === preset
                        ? 'bg-red-700 text-white border-red-700'
                        : 'bg-red-50/70 text-red-800 border-red-200 hover:bg-red-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                maxLength={300}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setError('');
                }}
                placeholder="Write exact reason customer rejected this quotation..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-200"
              />
            </div>
          )}

          {/* Optional Remark / Follow-Up Note */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {status === 'followup' ? 'Follow-Up Reminder Note' : 'Remark (Optional)'}
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                status === 'followup'
                  ? 'e.g., Call back after site plastering finishes'
                  : 'Optional note for your internal records'
              }
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#003371]/25"
            />
          </div>

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}

          {(status === 'accepted' || status === 'rejected') && (
            <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              {status === 'accepted'
                ? 'Marking Accepted locks quotation prices (payments and invoices stay active).'
                : 'Marking Rejected locks this quotation for record-keeping. You can still duplicate it anytime.'}
            </p>
          )}
        </div>

        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-bold text-white bg-[#003371] rounded-lg hover:bg-[#002657]"
          >
            Save Status
          </button>
        </div>
      </form>
    </div>
  );
};
