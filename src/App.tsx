import { useCallback, useEffect, useMemo, useState } from 'react';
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

  const [settings, setSettings] = useState<CompanySettings>({
    ...DEFAULT_COMPANY_SETTINGS,
    ownerId: 'local',
  });
  const [activeQuote, setActiveQuote] = useState<QuotationHeader>(() =>
    createFreshQuote('local', { ...DEFAULT_COMPANY_SETTINGS, ownerId: 'local' })
  );
  const [items, setItems] = useState<QuotationItem[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [savedQuotes, setSavedQuotes] = useState<QuotationHeader[]>([]);
  const [isExistingQuote, setIsExistingQuote] = useState(false);
  const [previousItemIds, setPreviousItemIds] = useState<string[]>([]);

  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [savingQuote, setSavingQuote] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);

  const showToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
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
    } catch {
      showToast('Could not load saved cloud data. Please check your connection.', 'error');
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

  const paymentSummary = useMemo(
    () => computePaymentSummary(summary.grandTotal, payments),
    [summary.grandTotal, payments]
  );

  const isLocked = activeQuote.status === 'accepted' || activeQuote.status === 'cancelled';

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
    setActiveQuote(createFreshQuote(owner, settings));
    setItems([]);
    setPayments([]);
    setIsExistingQuote(false);
    setPreviousItemIds([]);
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

  const handleSaveQuote = async () => {
    if (!user) {
      await handleSignIn();
      return;
    }
    if (isLocked) {
      showToast('Accepted or cancelled quotes are locked. Duplicate to edit.', 'error');
      return;
    }
    setSavingQuote(true);
    try {
      const pSum = computePaymentSummary(summary.grandTotal, payments);
      const preparedHeader: QuotationHeader = {
        ...activeQuote,
        ownerId: user.uid,
        customerName: activeQuote.customerName.trim() || 'Valued Customer',
        totalItems: summary.totalItems,
        totalQty: summary.totalQty,
        totalAreaSqFt: summary.totalAreaSqFt,
        subtotal: summary.subtotal,
        grandTotal: summary.grandTotal,
        paidAmount: pSum.totalIn,
        paidOutAmount: pSum.totalOut,
        invoiceNumber: activeQuote.invoiceNumber?.trim() || generateInvoiceNumber(activeQuote.quoteNumber),
        invoiceDate: activeQuote.invoiceDate?.trim() || todayISO(),
      };
      const preparedItems = items.map((it, idx) => ({
        ...it,
        ownerId: user.uid,
        quoteId: preparedHeader.id,
        sortOrder: idx,
      }));

      const preparedPayments = payments.map((p) => ({
        ...p,
        ownerId: user.uid,
        quoteId: preparedHeader.id,
      }));

      await saveQuotationWithItems(
        user.uid,
        preparedHeader,
        preparedItems,
        isExistingQuote,
        previousItemIds,
        preparedPayments
      );

      setActiveQuote(preparedHeader);
      setItems(preparedItems);
      setPayments(preparedPayments);
      setIsExistingQuote(true);
      setPreviousItemIds(preparedItems.map((it) => it.id));

      const updatedList = await listQuotations(user.uid);
      setSavedQuotes(updatedList);
      showToast(`Saved ${preparedHeader.quoteNumber} to cloud.`);
    } catch {
      showToast('Could not save quotation. Please check details and try again.', 'error');
    } finally {
      setSavingQuote(false);
    }
  };

  const handleOpenQuote = async (quote: QuotationHeader, openPreview: boolean) => {
    if (!user) return;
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
      setTab(openPreview ? 'preview' : 'designer');
    } catch {
      showToast('Could not load quotation items.', 'error');
    }
  };

  const handleOpenInvoiceForQuote = async (quote: QuotationHeader) => {
    if (!user) return;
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
      setTab('invoice');
    } catch {
      showToast('Could not load payment ledger.', 'error');
    }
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

    if (!user) {
      showToast(
        `${payment.direction === 'in' ? 'Payment In' : 'Payment Out'} recorded. Sign in to save permanently.`
      );
      return;
    }

    if (!isExistingQuote) {
      showToast('Recorded for this session. Save Quotation to Cloud to store permanently.');
      return;
    }

    setSavingPayment(true);
    try {
      await addPaymentAndSyncQuote(user.uid, activeQuote.id, payment, {
        paidAmount: nextTotals.totalIn,
        paidOutAmount: nextTotals.totalOut,
        invoiceNumber: invNum,
        invoiceDate: invDate,
      });
      showToast(
        `${payment.direction === 'in' ? 'Payment In' : 'Payment Out'} of ${formatINR(payment.amount)} saved. Balance updated.`
      );
    } catch {
      showToast('Could not save payment to cloud. Please try again.', 'error');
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

    if (user && isExistingQuote) {
      setSavingPayment(true);
      try {
        await deletePaymentAndSyncQuote(user.uid, activeQuote.id, paymentId, {
          paidAmount: nextTotals.totalIn,
          paidOutAmount: nextTotals.totalOut,
          invoiceNumber: invNum,
          invoiceDate: invDate,
        });
        showToast('Payment deleted. Balance updated automatically.');
      } catch {
        showToast('Could not delete payment from cloud.', 'error');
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
    if (!user) return;
    try {
      const loadedItems = await loadQuotationItems(user.uid, quote.id);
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
    } catch {
      showToast('Could not duplicate quotation.', 'error');
    }
  };

  const handleStatusChange = async (quoteId: string, nextStatus: QuoteStatus) => {
    if (!user) return;
    try {
      await updateQuotationStatus(user.uid, quoteId, nextStatus);
      setSavedQuotes((prev) =>
        prev.map((q) => (q.id === quoteId ? { ...q, status: nextStatus } : q))
      );
      if (activeQuote.id === quoteId) {
        setActiveQuote((prev) => ({ ...prev, status: nextStatus }));
      }
      showToast(`Status updated to ${nextStatus}.`);
    } catch {
      showToast('Could not update status.', 'error');
    }
  };

  const handleDeleteQuote = async (quoteId: string) => {
    if (!user) return;
    try {
      await deleteQuotationAndItems(user.uid, quoteId);
      setSavedQuotes((prev) => prev.filter((q) => q.id !== quoteId));
      if (activeQuote.id === quoteId) {
        setActiveQuote(createFreshQuote(user.uid, settings));
        setItems([]);
        setPayments([]);
        setIsExistingQuote(false);
        setPreviousItemIds([]);
      }
      showToast('Quotation deleted.');
    } catch {
      showToast('Could not delete quotation.', 'error');
    }
  };

  const handleSaveSettings = async (next: CompanySettings) => {
    setSettings(next);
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

              <div className="flex items-center gap-2.5 shrink-0">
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
            onUpdateHeader={(patch) => setActiveQuote((prev) => ({ ...prev, ...patch }))}
            onSaveQuote={handleSaveQuote}
            onSignIn={handleSignIn}
            onOpenInvoice={() => setTab('invoice')}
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
          />
        )}

        {tab === 'saved' && (
          <SavedQuotesView
            quotes={savedQuotes}
            loading={loadingQuotes}
            isSignedIn={Boolean(user)}
            activeQuoteId={activeQuote.id}
            onSignIn={handleSignIn}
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
