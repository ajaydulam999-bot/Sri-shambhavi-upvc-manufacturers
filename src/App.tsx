import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import { HardwareQualityView } from './components/HardwareQualityView';
import { InvoicePaymentsView } from './components/InvoicePaymentsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuotationPreview } from './components/QuotationPreview';
import { SavedQuotesView } from './components/SavedQuotesView';
import { SettingsView } from './components/SettingsView';
import { WarrantyTermsView } from './components/WarrantyTermsView';
import { WindowDesignerPanel } from './components/WindowDesignerPanel';
import {
  addPaymentAndSyncQuote,
  auth,
  deletePaymentAndSyncQuote,
  deleteQuotationAndItems,
  getReadableFirestoreError,
  listPayments,
  listQuotations,
  loadCompanySettings,
  loadQuotationItems,
  saveCompanySettings,
  saveQuotationWithItems,
  signInWithGoogle,
  signOutUser,
  updateQuoteInvoiceMeta,
  updateQuotationStatus,
} from './lib/firebase';
import {
  clearActiveDraft,
  loadActiveDraft,
  loadLocalArchive,
  markLocalQuoteSynced,
  removeLocalQuoteBundle,
  saveActiveDraft,
  updateLocalQuoteStatus,
  upsertLocalQuoteBundle,
  type LocalSavedQuoteBundle,
} from './lib/localArchive';
import {
  DEFAULT_COMPANY_SETTINGS,
  DEFAULT_HARDWARE,
  DEFAULT_WARRANTY,
  computePaymentSummary,
  computeQuotationSummary,
  formatINR,
  generateInvoiceNumber,
  generateQuoteNumber,
  makeSafeId,
  todayISO,
  type CompanySettings,
  type PaymentRecord,
  type QuotationHeader,
  type QuotationItem,
  type QuoteStatus,
} from './types';

type ActiveTab = 'designer' | 'preview' | 'invoice' | 'saved' | 'warranty' | 'hardware' | 'settings';

function createFreshQuote(ownerId: string, settings: CompanySettings): QuotationHeader {
  return {
    id: makeSafeId('qt'),
    ownerId,
    quoteNumber: generateQuoteNumber(),
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    customerAddress: '',
    siteName: '',
    profileWarranty:
      settings.warranty?.profileYears > 0 ? `${settings.warranty.profileYears} Years` : '',
    hardwareWarranty:
      settings.warranty?.hardwareYears > 0
        ? `${settings.warranty.hardwareYears} ${settings.warranty.hardwareYears === 1 ? 'Year' : 'Years'}`
        : '',
    serviceWarranty:
      settings.warranty?.workmanshipYears > 0
        ? `${settings.warranty.workmanshipYears} ${settings.warranty.workmanshipYears === 1 ? 'Year' : 'Years'}`
        : '',
    quoteDate: todayISO(),
    validityDays: settings.defaultValidityDays || 15,
    status: 'draft',
    notes: '',
    gstPercent: settings.defaultGstPercent ?? 18,
    discountPercent: 0,
    installationCharge: 0,
    transportCharge: 0,
    totalItems: 0,
    totalQty: 0,
    totalAreaSqFt: 0,
    subtotal: 0,
    grandTotal: 0,
    paidAmount: 0,
    paidOutAmount: 0,
    invoiceNumber: '',
    invoiceDate: '',
  };
}

export default function App() {
  const [tab, setTab] = useState<ActiveTab>('designer');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const initialDraft = useMemo(() => loadActiveDraft(), []);
  const [settings, setSettings] = useState<CompanySettings>({
    ...DEFAULT_COMPANY_SETTINGS,
    ownerId: 'local',
  });
  const [activeQuote, setActiveQuote] = useState<QuotationHeader>(() =>
    initialDraft?.quote ??
    createFreshQuote('local', { ...DEFAULT_COMPANY_SETTINGS, ownerId: 'local' })
  );
  const [items, setItems] = useState<QuotationItem[]>(() => initialDraft?.items ?? []);
  const [payments, setPayments] = useState<PaymentRecord[]>(() => initialDraft?.payments ?? []);
  const [savedQuotes, setSavedQuotes] = useState<QuotationHeader[]>([]);
  const [localArchive, setLocalArchive] = useState<LocalSavedQuoteBundle[]>(() =>
    loadLocalArchive()
  );
  const [isExistingQuote, setIsExistingQuote] = useState<boolean>(
    () => initialDraft?.isExistingQuote ?? false
  );
  const [previousItemIds, setPreviousItemIds] = useState<string[]>(
    () => initialDraft?.previousItemIds ?? []
  );

  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [savingQuote, setSavingQuote] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [autoInstallation, setAutoInstallation] = useState<boolean>(true);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const didMountRef = useRef(false);
  const autoCloudBusyRef = useRef(false);
  const lastAutoSavedSigRef = useRef<string>('');
  const autoSyncedUidRef = useRef<string | null>(null);

  const showToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const refreshCloudData = useCallback(async (uid: string) => {
    setLoadingQuotes(true);
    try {
      const [remoteSettings, remoteQuotes] = await Promise.all([
        loadCompanySettings(uid),
        listQuotations(uid),
      ]);
      if (remoteSettings) {
        setSettings({
          ...DEFAULT_COMPANY_SETTINGS,
          ...remoteSettings,
          ownerId: uid,
          frameRates: { ...DEFAULT_COMPANY_SETTINGS.frameRates, ...remoteSettings.frameRates },
          seriesAddons: {
            ...DEFAULT_COMPANY_SETTINGS.seriesAddons,
            ...remoteSettings.seriesAddons,
          },
          glassUpgrades: {
            ...DEFAULT_COMPANY_SETTINGS.glassUpgrades,
            ...remoteSettings.glassUpgrades,
          },
          warranty: { ...DEFAULT_WARRANTY, ...remoteSettings.warranty },
          hardware: { ...DEFAULT_HARDWARE, ...remoteSettings.hardware },
          coverLetter:
            typeof remoteSettings.coverLetter === 'string' && remoteSettings.coverLetter.trim()
              ? remoteSettings.coverLetter
              : DEFAULT_COMPANY_SETTINGS.coverLetter,
          bankDetails: {
            ...DEFAULT_COMPANY_SETTINGS.bankDetails,
            ...(remoteSettings.bankDetails || {}),
          },
        });
      } else {
        setSettings((prev) => ({ ...prev, ownerId: uid }));
      }
      setSavedQuotes(remoteQuotes);
      // Mark any local backup quote that already exists in cloud as synced
      const remoteIds = new Set(remoteQuotes.map((q) => q.id));
      let syncedArchive = loadLocalArchive();
      let changed = false;
      for (const entry of syncedArchive) {
        if (remoteIds.has(entry.quote.id) && !entry.syncedToCloud) {
          syncedArchive = markLocalQuoteSynced(entry.quote.id);
          changed = true;
        }
      }
      if (changed) {
        setLocalArchive(syncedArchive);
      }

      // Automatically upload any unsynced device quotes once per sign-in session
      if (autoSyncedUidRef.current !== uid) {
        autoSyncedUidRef.current = uid;
        const pendingEntries = syncedArchive.filter(
          (entry) =>
            (!remoteIds.has(entry.quote.id) || !entry.syncedToCloud) &&
            (entry.items.length > 0 || entry.quote.customerName.trim().length > 0)
        );
        if (pendingEntries.length > 0 && navigator.onLine !== false) {
          let uploaded = 0;
          for (const entry of pendingEntries) {
            try {
              const exists = remoteIds.has(entry.quote.id);
              const qHeader: QuotationHeader = {
                ...entry.quote,
                ownerId: uid,
                customerName: entry.quote.customerName.trim() || 'Valued Customer',
              };
              const qItems = entry.items.map((it, idx) => ({
                ...it,
                ownerId: uid,
                quoteId: qHeader.id,
                sortOrder: idx,
              }));
              const qPayments = entry.payments.map((p) => ({
                ...p,
                ownerId: uid,
                quoteId: qHeader.id,
              }));
              const existingCloudItemIds = exists
                ? (await loadQuotationItems(uid, qHeader.id)).map((i) => i.id)
                : [];
              await saveQuotationWithItems(
                uid,
                qHeader,
                qItems,
                exists,
                existingCloudItemIds,
                qPayments
              );
              setLocalArchive(markLocalQuoteSynced(qHeader.id));
              uploaded += 1;
            } catch {
              // Keep unsynced locally so user can retry anytime
            }
          }
          if (uploaded > 0) {
            const refreshed = await listQuotations(uid);
            setSavedQuotes(refreshed);
            showToast(
              `Auto-synced ${uploaded} saved ${uploaded === 1 ? 'quotation' : 'quotations'} to cloud.`
            );
          }
        }
      }
    } catch (err) {
      showToast(getReadableFirestoreError(err), 'error');
    } finally {
      setLoadingQuotes(false);
    }
  }, [showToast]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setActiveQuote((prev) =>
          prev.ownerId === 'local' ? { ...prev, ownerId: nextUser.uid } : prev
        );
        setItems((prev) =>
          prev.map((it) => (it.ownerId === 'local' ? { ...it, ownerId: nextUser.uid } : it))
        );
        void refreshCloudData(nextUser.uid);
      } else {
        autoSyncedUidRef.current = null;
        setSavedQuotes([]);
      }
    });
    return unsubscribe;
  }, [refreshCloudData]);

  const summary = useMemo(
    () =>
      computeQuotationSummary(
        items,
        activeQuote.discountPercent,
        activeQuote.gstPercent,
        activeQuote.installationCharge,
        activeQuote.transportCharge
      ),
    [
      items,
      activeQuote.discountPercent,
      activeQuote.gstPercent,
      activeQuote.installationCharge,
      activeQuote.transportCharge,
    ]
  );

  // Automatically keep installation charge synced with Rate Card per sq.ft rate unless overridden
  useEffect(() => {
    if (!autoInstallation || isLocked) return;
    if ((settings.installationPerSqFt || 0) <= 0) return;
    const computedInstall = Math.round(summary.totalAreaSqFt * settings.installationPerSqFt);
    if (activeQuote.installationCharge !== computedInstall) {
      setActiveQuote((prev) => ({ ...prev, installationCharge: computedInstall }));
    }
  }, [autoInstallation, activeQuote.installationCharge, activeQuote.status, settings.installationPerSqFt, summary.totalAreaSqFt]);

  // Automatically persist active working draft on this device so reloads never lose work
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveActiveDraft({
        quote: activeQuote,
        items,
        payments,
        isExistingQuote,
        previousItemIds,
        savedAtMs: Date.now(),
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [activeQuote, items, payments, isExistingQuote, previousItemIds]);

  const paymentSummary = useMemo(
    () => computePaymentSummary(summary.grandTotal, payments),
    [summary.grandTotal, payments]
  );

  // Merge cloud quotes + any unsynced device-saved quotes so every saved/given quote stays visible
  const { combinedQuotes, unsyncedIds } = useMemo(() => {
    const byId = new Map<string, QuotationHeader>();
    const cloudIds = new Set<string>();
    for (const q of savedQuotes) {
      byId.set(q.id, q);
      cloudIds.add(q.id);
    }
    const unsynced = new Set<string>();
    for (const entry of localArchive) {
      if (!cloudIds.has(entry.quote.id)) {
        byId.set(entry.quote.id, entry.quote);
        unsynced.add(entry.quote.id);
      } else if (!entry.syncedToCloud) {
        unsynced.add(entry.quote.id);
      }
    }
    const list = Array.from(byId.values()).sort(
      (a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0)
    );
    return { combinedQuotes: list, unsyncedIds: unsynced };
  }, [savedQuotes, localArchive]);

  const isLocked =
    activeQuote.status === 'accepted' ||
    activeQuote.status === 'rejected' ||
    activeQuote.status === 'cancelled';

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in. Your quotations can now be saved to the cloud.');
    } catch {
      showToast('Sign-in was cancelled or blocked. Please try again.', 'error');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setSavedQuotes([]);
      setIsExistingQuote(false);
      setPreviousItemIds([]);
      showToast('Signed out.');
    } catch {
      showToast('Could not sign out right now.', 'error');
    }
  };

  const handleNewQuote = () => {
    const owner = user?.uid ?? 'local';
    clearActiveDraft();
    setActiveQuote(createFreshQuote(owner, settings));
    setItems([]);
    setPayments([]);
    setIsExistingQuote(false);
    setPreviousItemIds([]);
    setAutoInstallation(true);
    lastAutoSavedSigRef.current = '';
    setTab('designer');
    showToast('Started a fresh quotation.');
  };

  const handleAddOrUpdateItem = (item: QuotationItem, isEdit: boolean) => {
    setItems((prev) => {
      if (isEdit) {
        return prev.map((it) => (it.id === item.id ? item : it));
      }
      return [...prev, { ...item, sortOrder: prev.length }];
    });
    showToast(isEdit ? `Updated ${item.code}.` : `Added ${item.code} to quotation.`);
  };

  const handleDeleteItem = (itemId: string) => {
    setItems((prev) => prev.filter((it) => it.id !== itemId));
    showToast('Removed window from quotation.');
  };

  const handleDuplicateItem = (item: QuotationItem) => {
    const copy: QuotationItem = {
      ...item,
      id: makeSafeId('item'),
      sortOrder: items.length,
      code: `${item.code.replace(/\d+$/, '') || 'W'}${items.length + 1}`,
    };
    setItems((prev) => [...prev, copy]);
    showToast(`Copied as ${copy.code}.`);
  };

  const buildPreparedSnapshot = useCallback(
    (ownerId: string) => {
      const pSum = computePaymentSummary(summary.grandTotal, payments);
      const preparedHeader: QuotationHeader = {
        ...activeQuote,
        ownerId,
        customerName: activeQuote.customerName.trim() || 'Valued Customer',
        totalItems: summary.totalItems,
        totalQty: summary.totalQty,
        totalAreaSqFt: summary.totalAreaSqFt,
        subtotal: summary.subtotal,
        grandTotal: summary.grandTotal,
        paidAmount: pSum.totalIn,
        paidOutAmount: pSum.totalOut,
        invoiceNumber:
          activeQuote.invoiceNumber?.trim() || generateInvoiceNumber(activeQuote.quoteNumber),
        invoiceDate: activeQuote.invoiceDate?.trim() || todayISO(),
        updatedAtMs: Date.now(),
      };
      const preparedItems = items.map((it, idx) => ({
        ...it,
        ownerId,
        quoteId: preparedHeader.id,
        sortOrder: idx,
      }));
      const preparedPayments = payments.map((p) => ({
        ...p,
        ownerId,
        quoteId: preparedHeader.id,
      }));
      return { preparedHeader, preparedItems, preparedPayments };
    },
    [activeQuote, items, payments, summary]
  );

  const persistQuotePermanently = useCallback(
    async (silentIfNoItems = false, reason?: string) => {
      if (silentIfNoItems && items.length === 0 && !activeQuote.customerName.trim()) {
        return;
      }
      const ownerId = user?.uid ?? 'local';
      const { preparedHeader, preparedItems, preparedPayments } = buildPreparedSnapshot(ownerId);

      // Always back up permanently on this device first so nothing is ever lost
      const nextLocal = upsertLocalQuoteBundle(
        preparedHeader,
        preparedItems,
        preparedPayments,
        false
      );
      setLocalArchive(nextLocal);
      setActiveQuote(preparedHeader);
      setItems(preparedItems);
      setPayments(preparedPayments);

      if (!user) {
        showToast(
          reason
            ? `${reason} — saved on this device. Sign in to sync to cloud.`
            : `Saved ${preparedHeader.quoteNumber} on this device. Sign in to sync to cloud.`
        );
        return;
      }

      if (isLocked) {
        if (!reason) {
          showToast('Accepted or cancelled quotes are locked. Duplicate to edit.', 'error');
        }
        return;
      }

      setSavingQuote(true);
      try {
        await saveQuotationWithItems(
          user.uid,
          preparedHeader,
          preparedItems,
          isExistingQuote,
          previousItemIds,
          preparedPayments
        );

        const syncedArchive = markLocalQuoteSynced(preparedHeader.id);
        setLocalArchive(syncedArchive);
        setIsExistingQuote(true);
        setPreviousItemIds(preparedItems.map((it) => it.id));

        const updatedList = await listQuotations(user.uid);
        setSavedQuotes(updatedList);
        showToast(
          reason
            ? `${reason} — saved permanently to cloud.`
            : `Saved ${preparedHeader.quoteNumber} permanently to cloud.`
        );
      } catch (err) {
        showToast(getReadableFirestoreError(err), 'error');
      } finally {
        setSavingQuote(false);
      }
    },
    [
      activeQuote.customerName,
      buildPreparedSnapshot,
      isExistingQuote,
      isLocked,
      items.length,
      previousItemIds,
      showToast,
      user,
    ]
  );

  const handleSaveQuote = async () => {
    await persistQuotePermanently(false);
  };

  const handleAutoArchive = (reason: string) => {
    void persistQuotePermanently(true, reason);
  };

  // Automatic background save to Permanent Local Archive & Cloud Firestore
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    if (isLocked || savingQuote) return;
    const hasMeaningfulContent =
      items.length > 0 || activeQuote.customerName.trim().length > 0;
    if (!hasMeaningfulContent) return;

    const ownerId = user?.uid ?? 'local';
    const { preparedHeader, preparedItems, preparedPayments } = buildPreparedSnapshot(ownerId);
    const signature = JSON.stringify({
      h: {
        id: preparedHeader.id,
        qn: preparedHeader.quoteNumber,
        cn: preparedHeader.customerName,
        cp: preparedHeader.customerPhone,
        ce: preparedHeader.customerEmail,
        ca: preparedHeader.customerAddress,
        sn: preparedHeader.siteName,
        qd: preparedHeader.quoteDate,
        vd: preparedHeader.validityDays,
        pw: preparedHeader.profileWarranty,
        hw: preparedHeader.hardwareWarranty,
        sw: preparedHeader.serviceWarranty,
        nt: preparedHeader.notes,
        gs: preparedHeader.gstPercent,
        ds: preparedHeader.discountPercent,
        ic: preparedHeader.installationCharge,
        tc: preparedHeader.transportCharge,
        gt: preparedHeader.grandTotal,
        pa: preparedHeader.paidAmount,
        po: preparedHeader.paidOutAmount,
      },
      i: preparedItems.map((it) => `${it.id}:${it.code}:${it.widthMm}:${it.heightMm}:${it.quantity}:${it.frameColor}:${it.glassType}:${it.hardwareSpec}:${it.lineTotal}:${it.remarks}`),
      p: preparedPayments.map((p) => `${p.id}:${p.amount}:${p.direction}`),
    });

    if (signature === lastAutoSavedSigRef.current) return;

    const timer = window.setTimeout(async () => {
      // Always save to permanent device archive automatically
      const nextLocal = upsertLocalQuoteBundle(
        preparedHeader,
        preparedItems,
        preparedPayments,
        false
      );
      setLocalArchive(nextLocal);
      lastAutoSavedSigRef.current = signature;

      // Also sync silently to cloud whenever signed in and online
      if (!user || autoCloudBusyRef.current || navigator.onLine === false) return;
      autoCloudBusyRef.current = true;
      try {
        await saveQuotationWithItems(
          user.uid,
          preparedHeader,
          preparedItems,
          isExistingQuote,
          previousItemIds,
          preparedPayments
        );
        setLocalArchive(markLocalQuoteSynced(preparedHeader.id));
        setIsExistingQuote(true);
        setPreviousItemIds(preparedItems.map((it) => it.id));
        const refreshed = await listQuotations(user.uid);
        setSavedQuotes(refreshed);
      } catch {
        // Remains permanently saved in device archive for automatic retry
      } finally {
        autoCloudBusyRef.current = false;
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [
    activeQuote,
    buildPreparedSnapshot,
    isExistingQuote,
    isLocked,
    items,
    payments,
    previousItemIds,
    savingQuote,
    user,
  ]);

  const handleSyncAllLocal = async () => {
    if (!user) {
      await handleSignIn();
      return;
    }
    const cloudIds = new Set(savedQuotes.map((q) => q.id));
    const pending = localArchive.filter(
      (entry) => !cloudIds.has(entry.quote.id) || !entry.syncedToCloud
    );
    if (pending.length === 0) {
      showToast('All quotations are already synced to cloud.');
      return;
    }
    setSyncingAll(true);
    let syncedCount = 0;
    try {
      for (const entry of pending) {
        const exists = cloudIds.has(entry.quote.id);
        const qHeader: QuotationHeader = {
          ...entry.quote,
          ownerId: user.uid,
          customerName: entry.quote.customerName.trim() || 'Valued Customer',
        };
        const qItems = entry.items.map((it, idx) => ({
          ...it,
          ownerId: user.uid,
          quoteId: qHeader.id,
          sortOrder: idx,
        }));
        const qPayments = entry.payments.map((p) => ({
          ...p,
          ownerId: user.uid,
          quoteId: qHeader.id,
        }));
        const existingCloudItemIds = exists
          ? (await loadQuotationItems(user.uid, qHeader.id)).map((i) => i.id)
          : [];
        await saveQuotationWithItems(
          user.uid,
          qHeader,
          qItems,
          exists,
          existingCloudItemIds,
          qPayments
        );
        setLocalArchive(markLocalQuoteSynced(qHeader.id));
        syncedCount += 1;
      }
      const updatedList = await listQuotations(user.uid);
      setSavedQuotes(updatedList);
      showToast(`Synced ${syncedCount} ${syncedCount === 1 ? 'quotation' : 'quotations'} to cloud.`);
    } catch (err) {
      showToast(getReadableFirestoreError(err), 'error');
    } finally {
      setSyncingAll(false);
    }
  };

  const loadQuoteBundle = async (
    quote: QuotationHeader,
    targetTab: ActiveTab
  ) => {
    const localMatch = localArchive.find((b) => b.quote.id === quote.id);
    const isInCloud = savedQuotes.some((q) => q.id === quote.id);

    if (user && isInCloud) {
      try {
        const [loadedItems, loadedPayments] = await Promise.all([
          loadQuotationItems(user.uid, quote.id),
          listPayments(user.uid, quote.id),
        ]);
        setActiveQuote(quote);
        setItems(loadedItems);
        setPayments(loadedPayments);
        setIsExistingQuote(true);
        setPreviousItemIds(loadedItems.map((it) => it.id));
        setTab(targetTab);
        return;
      } catch (err) {
        if (!localMatch) {
          showToast(getReadableFirestoreError(err), 'error');
          return;
        }
      }
    }

    if (localMatch) {
      setActiveQuote(localMatch.quote);
      setItems(localMatch.items);
      setPayments(localMatch.payments);
      setIsExistingQuote(isInCloud);
      setPreviousItemIds(isInCloud ? localMatch.items.map((it) => it.id) : []);
      setTab(targetTab);
      return;
    }

    showToast('Could not load quotation items.', 'error');
  };

  const handleOpenQuote = async (quote: QuotationHeader, openPreview: boolean) => {
    await loadQuoteBundle(quote, openPreview ? 'preview' : 'designer');
  };

  const handleOpenInvoiceForQuote = async (quote: QuotationHeader) => {
    await loadQuoteBundle(quote, 'invoice');
  };

  const handleAddPayment = async (payment: PaymentRecord) => {
    const nextPayments = [...payments, payment];
    const nextTotals = computePaymentSummary(summary.grandTotal, nextPayments);
    const invNum = activeQuote.invoiceNumber?.trim() || generateInvoiceNumber(activeQuote.quoteNumber);
    const invDate = activeQuote.invoiceDate?.trim() || todayISO();

    // Update UI immediately so received amount & balance update automatically
    setPayments(nextPayments);
    setActiveQuote((prev) => ({
      ...prev,
      paidAmount: nextTotals.totalIn,
      paidOutAmount: nextTotals.totalOut,
      invoiceNumber: invNum,
      invoiceDate: invDate,
    }));
    setSavedQuotes((prev) =>
      prev.map((q) =>
        q.id === activeQuote.id
          ? {
              ...q,
              paidAmount: nextTotals.totalIn,
              paidOutAmount: nextTotals.totalOut,
              invoiceNumber: invNum,
              invoiceDate: invDate,
            }
          : q
      )
    );

    setLocalArchive(
      upsertLocalQuoteBundle(
        {
          ...activeQuote,
          paidAmount: nextTotals.totalIn,
          paidOutAmount: nextTotals.totalOut,
          invoiceNumber: invNum,
          invoiceDate: invDate,
        },
        items,
        nextPayments,
        false
      )
    );

    if (!user) {
      showToast(
        `${payment.direction === 'in' ? 'Payment In' : 'Payment Out'} saved on this device. Sign in to sync.`
      );
      return;
    }

    setSavingPayment(true);
    try {
      if (!isExistingQuote) {
        // Automatically save parent quote + items + payment together in cloud
        const { preparedHeader, preparedItems } = buildPreparedSnapshot(user.uid);
        const fullHeader: QuotationHeader = {
          ...preparedHeader,
          paidAmount: nextTotals.totalIn,
          paidOutAmount: nextTotals.totalOut,
          invoiceNumber: invNum,
          invoiceDate: invDate,
        };
        await saveQuotationWithItems(
          user.uid,
          fullHeader,
          preparedItems,
          false,
          [],
          nextPayments
        );
        setIsExistingQuote(true);
        setPreviousItemIds(preparedItems.map((it) => it.id));
        setLocalArchive(markLocalQuoteSynced(fullHeader.id));
        setSavedQuotes(await listQuotations(user.uid));
      } else {
        await addPaymentAndSyncQuote(user.uid, activeQuote.id, payment, {
          paidAmount: nextTotals.totalIn,
          paidOutAmount: nextTotals.totalOut,
          invoiceNumber: invNum,
          invoiceDate: invDate,
        });
        setLocalArchive(markLocalQuoteSynced(activeQuote.id));
      }
      showToast(
        `${payment.direction === 'in' ? 'Payment In' : 'Payment Out'} of ${formatINR(payment.amount)} saved. Balance updated.`
      );
    } catch (err) {
      showToast(getReadableFirestoreError(err), 'error');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleDeletePayment = async (paymentId: string) => {
    const nextPayments = payments.filter((p) => p.id !== paymentId);
    const nextTotals = computePaymentSummary(summary.grandTotal, nextPayments);
    const invNum = activeQuote.invoiceNumber?.trim() || generateInvoiceNumber(activeQuote.quoteNumber);
    const invDate = activeQuote.invoiceDate?.trim() || todayISO();

    setPayments(nextPayments);
    setActiveQuote((prev) => ({
      ...prev,
      paidAmount: nextTotals.totalIn,
      paidOutAmount: nextTotals.totalOut,
    }));
    setSavedQuotes((prev) =>
      prev.map((q) =>
        q.id === activeQuote.id
          ? { ...q, paidAmount: nextTotals.totalIn, paidOutAmount: nextTotals.totalOut }
          : q
      )
    );

    setLocalArchive(
      upsertLocalQuoteBundle(
        {
          ...activeQuote,
          paidAmount: nextTotals.totalIn,
          paidOutAmount: nextTotals.totalOut,
        },
        items,
        nextPayments,
        false
      )
    );

    if (user && isExistingQuote) {
      setSavingPayment(true);
      try {
        await deletePaymentAndSyncQuote(user.uid, activeQuote.id, paymentId, {
          paidAmount: nextTotals.totalIn,
          paidOutAmount: nextTotals.totalOut,
          invoiceNumber: invNum,
          invoiceDate: invDate,
        });
        setLocalArchive(markLocalQuoteSynced(activeQuote.id));
        showToast('Payment deleted. Balance updated automatically.');
      } catch (err) {
        showToast(getReadableFirestoreError(err), 'error');
      } finally {
        setSavingPayment(false);
      }
    }
  };

  const handleUpdateInvoiceMeta = (invoiceNumber: string, invoiceDate: string) => {
    setActiveQuote((prev) => ({ ...prev, invoiceNumber, invoiceDate }));
    if (user && isExistingQuote) {
      void updateQuoteInvoiceMeta(user.uid, activeQuote.id, {
        paidAmount: paymentSummary.totalIn,
        paidOutAmount: paymentSummary.totalOut,
        invoiceNumber,
        invoiceDate,
      });
    }
  };

  const handleDuplicateQuote = async (quote: QuotationHeader) => {
    const localMatch = localArchive.find((b) => b.quote.id === quote.id);
    const isInCloud = savedQuotes.some((q) => q.id === quote.id);
    try {
      const loadedItems =
        user && isInCloud
          ? await loadQuotationItems(user.uid, quote.id)
          : localMatch?.items ?? [];
      const newQuoteId = makeSafeId('qt');
      const newQuote: QuotationHeader = {
        ...quote,
        id: newQuoteId,
        quoteNumber: generateQuoteNumber(),
        quoteDate: todayISO(),
        status: 'draft',
        paidAmount: 0,
        paidOutAmount: 0,
        invoiceNumber: '',
        invoiceDate: '',
      };
      const newItems = loadedItems.map((it, idx) => ({
        ...it,
        id: makeSafeId('item'),
        quoteId: newQuoteId,
        sortOrder: idx,
      }));
      setActiveQuote(newQuote);
      setItems(newItems);
      setPayments([]);
      setIsExistingQuote(false);
      setPreviousItemIds([]);
      setTab('designer');
      showToast('Duplicated as a new draft. Save when ready.');
    } catch (err) {
      showToast(getReadableFirestoreError(err), 'error');
    }
  };

  const handleStatusChange = async (
    quoteId: string,
    nextStatus: QuoteStatus,
    meta?: { followUpDate?: string; rejectionReason?: string; statusNote?: string }
  ) => {
    setLocalArchive(updateLocalQuoteStatus(quoteId, nextStatus, meta));
    const applyPatch = (q: QuotationHeader): QuotationHeader => ({
      ...q,
      status: nextStatus,
      ...(meta?.followUpDate !== undefined ? { followUpDate: meta.followUpDate } : {}),
      ...(meta?.rejectionReason !== undefined
        ? { rejectionReason: meta.rejectionReason }
        : {}),
      ...(meta?.statusNote !== undefined ? { statusNote: meta.statusNote } : {}),
    });
    setSavedQuotes((prev) => prev.map((q) => (q.id === quoteId ? applyPatch(q) : q)));
    if (activeQuote.id === quoteId) {
      setActiveQuote((prev) => applyPatch(prev));
    }
    const label = nextStatus === 'followup' ? 'Follow-Up' : nextStatus;
    const isInCloud = savedQuotes.some((q) => q.id === quoteId);
    if (user && isInCloud) {
      try {
        await updateQuotationStatus(user.uid, quoteId, nextStatus, meta);
        showToast(`Status updated to ${label}.`);
      } catch (err) {
        showToast(getReadableFirestoreError(err), 'error');
      }
    } else {
      showToast(`Status updated to ${label} on this device.`);
    }
  };

  const handleDeleteQuote = async (quoteId: string) => {
    setLocalArchive(removeLocalQuoteBundle(quoteId));
    setSavedQuotes((prev) => prev.filter((q) => q.id !== quoteId));
    const isInCloud = savedQuotes.some((q) => q.id === quoteId);
    if (activeQuote.id === quoteId) {
      clearActiveDraft();
      setActiveQuote(createFreshQuote(user?.uid ?? 'local', settings));
      setItems([]);
      setPayments([]);
      setIsExistingQuote(false);
      setPreviousItemIds([]);
    }
    if (user && isInCloud) {
      try {
        await deleteQuotationAndItems(user.uid, quoteId);
        showToast('Quotation deleted.');
      } catch (err) {
        showToast(getReadableFirestoreError(err), 'error');
      }
    } else {
      showToast('Quotation deleted.');
    }
  };

  const handleSaveSettings = async (next: CompanySettings) => {
    setSettings(next);
    // Automatically reflect updated defaults onto an open unsaved draft quote
    if (!isExistingQuote && !isLocked) {
      setActiveQuote((prev) => ({
        ...prev,
        gstPercent: next.defaultGstPercent ?? prev.gstPercent,
        validityDays: next.defaultValidityDays || prev.validityDays,
        profileWarranty:
          prev.profileWarranty.trim() ||
          (next.warranty?.profileYears > 0 ? `${next.warranty.profileYears} Years` : ''),
        hardwareWarranty:
          prev.hardwareWarranty.trim() ||
          (next.warranty?.hardwareYears > 0
            ? `${next.warranty.hardwareYears} ${next.warranty.hardwareYears === 1 ? 'Year' : 'Years'}`
            : ''),
        serviceWarranty:
          prev.serviceWarranty.trim() ||
          (next.warranty?.workmanshipYears > 0
            ? `${next.warranty.workmanshipYears} ${next.warranty.workmanshipYears === 1 ? 'Year' : 'Years'}`
            : ''),
      }));
    }
    if (!user) {
      showToast('Rates updated for this session. Sign in to save permanently.');
      return;
    }
    setSavingSettings(true);
    try {
      await saveCompanySettings(user.uid, { ...next, ownerId: user.uid });
      showToast('Company profile and rate card saved to cloud.');
    } catch {
      showToast('Could not save settings to cloud.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'designer', label: 'Designer' },
    { id: 'preview', label: 'Quote Sheet' },
    { id: 'invoice', label: 'Invoice' },
    { id: 'saved', label: 'Saved' },
    { id: 'warranty', label: 'Warranty' },
    { id: 'hardware', label: 'Hardware' },
    { id: 'settings', label: 'Rates' },
  ];

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#0F172A] flex flex-col">
      {/* Executive 3-Zone Top Navigation Bar */}
      <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200/90">
        <div className="h-[2.5px] w-full bg-[#003371]" />
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Crest + Single-line Wordmark */}
          <button
            type="button"
            onClick={() => setTab('designer')}
            className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003371]/30 rounded"
            aria-label="Sri Shambhavi UPVC Manufacturers Home"
          >
            <BrandLogo height={44} />
            <span className="font-brand text-xl sm:text-[22px] font-bold tracking-[0.04em] text-[#003371] whitespace-nowrap shrink-0">
              Sri Shambhavi
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Typography Navigation */}
          <nav className="hidden md:flex items-center gap-7 text-[13px] font-semibold">
            {navItems.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setTab(n.id)}
                className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  tab === n.id
                    ? 'border-[#003371] text-[#003371]'
                    : 'border-transparent text-slate-600 hover:text-[#003371]'
                }`}
              >
                {n.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Install App + Primary Auth Action */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {authReady && user ? (
              <button
                type="button"
                onClick={handleSignOut}
                title={`Signed in as ${user.email ?? 'User'}`}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-md hover:border-[#003371]/40 hover:text-[#003371] transition-colors whitespace-nowrap shrink-0"
              >
                <span className="max-w-[110px] truncate">{user.displayName?.split(' ')[0] || 'Account'}</span>
                <LogOut className="w-3.5 h-3.5 text-slate-500" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] transition-colors whitespace-nowrap shrink-0 tracking-wide"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact Tab Switcher */}
      <nav className="no-print md:hidden bg-white border-b border-slate-200 px-3 py-2 overflow-x-auto">
        <div className="flex items-center gap-1">
          {navItems.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setTab(n.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                tab === n.id
                  ? 'bg-[#003371] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {n.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Main Executive Workspace */}
      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-7">
        {/* Executive Quote Masthead Strip (Designer / Quote Sheet / Invoice) */}
        {(tab === 'designer' || tab === 'preview' || tab === 'invoice') && (
          <div className="no-print mb-6 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="mnc-rule" />
            <div className="px-5 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <h1 className="font-brand text-2xl sm:text-[28px] font-bold text-[#003371] tracking-tight leading-tight">
                  {tab === 'designer'
                    ? 'Fenestration Design & Estimation Studio'
                    : tab === 'preview'
                    ? 'Official Quotation Dossier'
                    : 'Automatic Invoice & Payment Ledger'}
                </h1>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 mt-1">
                  <span className="font-mono font-semibold text-[#003371]">
                    {activeQuote.quoteNumber}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-medium text-slate-800">
                    {activeQuote.customerName || 'New Customer'}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono tabular-nums">
                    {summary.totalQty} {summary.totalQty === 1 ? 'unit' : 'units'}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono tabular-nums font-bold text-[#003371]">
                    {formatINR(summary.grandTotal)} incl. GST
                  </span>
                  {payments.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono tabular-nums font-semibold text-emerald-700">
                        Received: {formatINR(paymentSummary.netReceived)}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono tabular-nums font-semibold text-amber-800">
                        Due: {formatINR(Math.max(0, paymentSummary.balanceDue))}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={savingQuote || isLocked}
                  onClick={() => void handleSaveQuote()}
                  className="px-4 py-2.5 text-xs font-semibold text-[#003371] border border-[#003371]/35 bg-[#F0F4F9] rounded-md hover:bg-[#E2EAF4] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {savingQuote ? 'Saving...' : 'Save Quote'}
                </button>
                <button
                  type="button"
                  onClick={handleNewQuote}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 border border-slate-300 bg-white rounded-md hover:border-[#003371]/50 hover:text-[#003371] transition-colors whitespace-nowrap shrink-0"
                >
                  New Quotation
                </button>
                {tab === 'designer' ? (
                  <button
                    type="button"
                    onClick={() => setTab('preview')}
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] transition-colors whitespace-nowrap shrink-0 tracking-wide"
                  >
                    Open Quote Sheet ({items.length})
                  </button>
                ) : tab === 'preview' ? (
                  <button
                    type="button"
                    onClick={() => setTab('invoice')}
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] transition-colors whitespace-nowrap shrink-0 tracking-wide"
                  >
                    Payment & Invoice
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTab('preview')}
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-[#003371] rounded-md hover:bg-[#002657] transition-colors whitespace-nowrap shrink-0 tracking-wide"
                  >
                    Back to Quote Sheet
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'designer' && (
          <WindowDesignerPanel
            key={activeQuote.id}
            quoteId={activeQuote.id}
            ownerId={user?.uid ?? 'local'}
            items={items}
            settings={settings}
            isLocked={isLocked}
            onAddOrUpdateItem={handleAddOrUpdateItem}
            onDeleteItem={handleDeleteItem}
            onDuplicateItem={handleDuplicateItem}
          />
        )}

        {tab === 'preview' && (
          <QuotationPreview
            quote={activeQuote}
            items={items}
            payments={payments}
            settings={settings}
            isLocked={isLocked}
            isSignedIn={Boolean(user)}
            saving={savingQuote}
            autoInstallation={autoInstallation}
            onResetAutoInstallation={() => {
              setAutoInstallation(true);
              if (settings.installationPerSqFt > 0) {
                setActiveQuote((prev) => ({
                  ...prev,
                  installationCharge: Math.round(
                    summary.totalAreaSqFt * settings.installationPerSqFt
                  ),
                }));
              }
            }}
            onUpdateHeader={(patch) => {
              if (Object.prototype.hasOwnProperty.call(patch, 'installationCharge')) {
                setAutoInstallation(false);
              }
              setActiveQuote((prev) => ({ ...prev, ...patch }));
            }}
            onSaveQuote={handleSaveQuote}
            onAutoArchive={handleAutoArchive}
            onSignIn={handleSignIn}
            onOpenInvoice={() => setTab('invoice')}
            onStatusChange={handleStatusChange}
          />
        )}

        {tab === 'invoice' && (
          <InvoicePaymentsView
            quote={activeQuote}
            items={items}
            payments={payments}
            settings={settings}
            isSignedIn={Boolean(user)}
            isExistingQuote={isExistingQuote}
            savingPayment={savingPayment}
            onUpdateInvoiceMeta={handleUpdateInvoiceMeta}
            onAddPayment={handleAddPayment}
            onDeletePayment={handleDeletePayment}
            onSaveQuoteFirst={handleSaveQuote}
            onAutoArchive={handleAutoArchive}
          />
        )}

        {tab === 'saved' && (
          <SavedQuotesView
            quotes={combinedQuotes}
            unsyncedIds={unsyncedIds}
            syncingAll={syncingAll}
            loading={loadingQuotes}
            isSignedIn={Boolean(user)}
            activeQuoteId={activeQuote.id}
            onSignIn={handleSignIn}
            onSyncAllLocal={handleSyncAllLocal}
            onNewQuote={handleNewQuote}
            onOpenQuote={handleOpenQuote}
            onOpenInvoice={handleOpenInvoiceForQuote}
            onDuplicateQuote={handleDuplicateQuote}
            onStatusChange={handleStatusChange}
            onDeleteQuote={handleDeleteQuote}
          />
        )}

        {tab === 'warranty' && (
          <WarrantyTermsView
            settings={settings}
            isSignedIn={Boolean(user)}
            saving={savingSettings}
            onSaveSettings={handleSaveSettings}
            onSignIn={handleSignIn}
          />
        )}

        {tab === 'hardware' && (
          <HardwareQualityView
            settings={settings}
            isSignedIn={Boolean(user)}
            saving={savingSettings}
            onSaveSettings={handleSaveSettings}
            onSignIn={handleSignIn}
          />
        )}

        {tab === 'settings' && (
          <SettingsView
            settings={settings}
            isSignedIn={Boolean(user)}
            saving={savingSettings}
            onSaveSettings={handleSaveSettings}
            onSignIn={handleSignIn}
          />
        )}
      </main>

      {/* Dignified Corporate Footer */}
      <footer className="no-print mt-10 bg-white border-t border-slate-200">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <BrandLogo height={48} />
            <div>
              <div className="font-brand text-lg font-bold text-[#003371] tracking-wide leading-tight">
                {settings.companyName}
              </div>
              <div className="text-xs text-slate-600 mt-0.5 max-w-md">{settings.address}</div>
            </div>
          </div>
          <div className="sm:text-right text-xs text-slate-600 space-y-0.5">
            <div className="font-medium text-slate-800">{settings.email}</div>
            <div className="font-mono text-[11px] text-slate-500">
              {[settings.phone ? `Ph: ${settings.phone}` : '', settings.gstin ? `GSTIN: ${settings.gstin}` : '']
                .filter(Boolean)
                .join('  ·  ')}
            </div>
            <div className="text-[11px] text-slate-400">
              © {new Date().getFullYear()} {settings.companyName}. All rights reserved.
            </div>
          </div>
        </div>
      </footer>

      {/* Offline Connectivity Banner */}
      <OfflineIndicator />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium rounded-md shadow-lg border transition-opacity ${
            toast.tone === 'error'
              ? 'bg-red-50 text-red-800 border-red-200'
              : 'bg-[#002657] text-white border-[#003371]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
