import type { PaymentRecord, QuotationHeader, QuotationItem } from '../types';

const ACTIVE_DRAFT_KEY = 'ssu_active_draft_v1';
const LOCAL_ARCHIVE_KEY = 'ssu_local_quotes_archive_v1';

export interface ActiveDraftSnapshot {
  quote: QuotationHeader;
  items: QuotationItem[];
  payments: PaymentRecord[];
  isExistingQuote: boolean;
  previousItemIds: string[];
  savedAtMs: number;
}

export interface LocalSavedQuoteBundle {
  quote: QuotationHeader;
  items: QuotationItem[];
  payments: PaymentRecord[];
  syncedToCloud: boolean;
  savedAtMs: number;
}

export function loadActiveDraft(): ActiveDraftSnapshot | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveDraftSnapshot>;
    if (!parsed || !parsed.quote || !parsed.quote.id || !Array.isArray(parsed.items)) {
      return null;
    }
    return {
      quote: parsed.quote,
      items: parsed.items,
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      isExistingQuote: Boolean(parsed.isExistingQuote),
      previousItemIds: Array.isArray(parsed.previousItemIds) ? parsed.previousItemIds : [],
      savedAtMs: Number(parsed.savedAtMs || Date.now()),
    };
  } catch {
    return null;
  }
}

export function saveActiveDraft(snapshot: ActiveDraftSnapshot): void {
  try {
    window.localStorage.setItem(ACTIVE_DRAFT_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearActiveDraft(): void {
  try {
    window.localStorage.removeItem(ACTIVE_DRAFT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadLocalArchive(): LocalSavedQuoteBundle[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ARCHIVE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalSavedQuoteBundle[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry) => entry && entry.quote && entry.quote.id && Array.isArray(entry.items))
      .sort((a, b) => (b.savedAtMs || 0) - (a.savedAtMs || 0));
  } catch {
    return [];
  }
}

function writeLocalArchive(list: LocalSavedQuoteBundle[]): void {
  try {
    // Keep up to 150 most recent quotations locally
    const trimmed = [...list]
      .sort((a, b) => (b.savedAtMs || 0) - (a.savedAtMs || 0))
      .slice(0, 150);
    window.localStorage.setItem(LOCAL_ARCHIVE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function upsertLocalQuoteBundle(
  quote: QuotationHeader,
  items: QuotationItem[],
  payments: PaymentRecord[],
  syncedToCloud: boolean
): LocalSavedQuoteBundle[] {
  const existing = loadLocalArchive();
  const entry: LocalSavedQuoteBundle = {
    quote: { ...quote, updatedAtMs: Date.now() },
    items: [...items],
    payments: [...payments],
    syncedToCloud,
    savedAtMs: Date.now(),
  };
  const next = [entry, ...existing.filter((b) => b.quote.id !== quote.id)];
  writeLocalArchive(next);
  return next;
}

export function markLocalQuoteSynced(quoteId: string): LocalSavedQuoteBundle[] {
  const existing = loadLocalArchive();
  const next = existing.map((b) =>
    b.quote.id === quoteId ? { ...b, syncedToCloud: true } : b
  );
  writeLocalArchive(next);
  return next;
}

export function removeLocalQuoteBundle(quoteId: string): LocalSavedQuoteBundle[] {
  const existing = loadLocalArchive();
  const next = existing.filter((b) => b.quote.id !== quoteId);
  writeLocalArchive(next);
  return next;
}

export function updateLocalQuoteStatus(
  quoteId: string,
  status: QuotationHeader['status'],
  meta?: { followUpDate?: string; rejectionReason?: string; statusNote?: string }
): LocalSavedQuoteBundle[] {
  const existing = loadLocalArchive();
  const next = existing.map((b) =>
    b.quote.id === quoteId
      ? {
          ...b,
          quote: {
            ...b.quote,
            status,
            ...(meta?.followUpDate !== undefined ? { followUpDate: meta.followUpDate } : {}),
            ...(meta?.rejectionReason !== undefined
              ? { rejectionReason: meta.rejectionReason }
              : {}),
            ...(meta?.statusNote !== undefined ? { statusNote: meta.statusNote } : {}),
            updatedAtMs: Date.now(),
          },
          savedAtMs: Date.now(),
        }
      : b
  );
  writeLocalArchive(next);
  return next;
}
