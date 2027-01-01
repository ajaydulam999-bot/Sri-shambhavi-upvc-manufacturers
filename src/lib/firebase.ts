import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DEFAULT_COMPANY_SETTINGS,
  DEFAULT_HARDWARE,
  DEFAULT_WARRANTY,
  type CompanySettings,
  type HardwareEntry,
  type HardwareKey,
  type PaymentDirection,
  type PaymentMode,
  type PaymentRecord,
  type QuotationHeader,
  type QuotationItem,
  type QuoteStatus,
} from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getReadableFirestoreError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error || '');
  let inner = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) inner = parsed.error;
  } catch {
    // Plain error string
  }
  const lower = inner.toLowerCase();
  if (lower.includes('quota')) {
    return 'Daily cloud storage limit reached. Your quote is saved safely on this device.';
  }
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'Cloud permission denied. Please sign out and sign in again with srishambhaviupvc@gmail.com.';
  }
  if (lower.includes('offline') || lower.includes('network') || lower.includes('unavailable')) {
    return 'No internet connection. Your quote is saved safely on this device and will sync when online.';
  }
  if (lower.includes('index')) {
    return 'Cloud index is still updating. Your quote is saved safely on this device.';
  }
  return inner.slice(0, 120) || 'Could not reach cloud database. Saved safely on this device.';
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

function clampString(val: string | undefined | null, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampNumber(val: number, minVal: number, maxVal: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return minVal;
  return Math.max(minVal, Math.min(maxVal, n));
}

function sanitizeQuoteNumber(val: string): string {
  const cleaned = val.replace(/[^a-zA-Z0-9\-/ ]/g, '').trim().slice(0, 40);
  return cleaned || 'SSU-DRAFT';
}

function sanitizeDateISO(val: string): string {
  if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(val)) return val;
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export async function loadCompanySettings(uid: string): Promise<CompanySettings | null> {
  const path = `users/${uid}/profile/settings`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'profile', 'settings'));
    if (!snap.exists()) return null;
    const data = snap.data() as CompanySettings;
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCompanySettings(uid: string, settings: CompanySettings): Promise<void> {
  const path = `users/${uid}/profile/settings`;
  const cleanHw = (entry: HardwareEntry | undefined, fallback: HardwareEntry) => ({
    brand: clampString(entry?.brand ?? fallback.brand, 100),
    grade: clampString(entry?.grade ?? fallback.grade, 100),
    spec: clampString(entry?.spec ?? fallback.spec, 300),
  });
  const hwKeys: HardwareKey[] = [
    'rollers',
    'locking',
    'hinges',
    'handles',
    'gaskets',
    'reinforcement',
    'fasteners',
    'sealant',
  ];
  const hardwarePayload = hwKeys.reduce(
    (acc, key) => {
      acc[key] = cleanHw(settings.hardware?.[key], DEFAULT_HARDWARE[key]);
      return acc;
    },
    {} as Record<HardwareKey, HardwareEntry>
  );

  const w = settings.warranty ?? DEFAULT_WARRANTY;
  const payload = {
    ownerId: uid,
    companyName: clampString(settings.companyName, 120) || DEFAULT_COMPANY_SETTINGS.companyName,
    tagline: clampString(settings.tagline, 160),
    address: clampString(settings.address, 300),
    phone: clampString(settings.phone, 40),
    email: clampString(settings.email, 120),
    gstin: clampString(settings.gstin, 30),
    coverLetter: clampString(settings.coverLetter ?? DEFAULT_COMPANY_SETTINGS.coverLetter, 1500),
    bankDetails: {
      accountName: clampString(settings.bankDetails?.accountName, 120),
      accountNumber: clampString(settings.bankDetails?.accountNumber, 40),
      bankName: clampString(settings.bankDetails?.bankName, 120),
      ifsc: clampString(settings.bankDetails?.ifsc, 20),
      branch: clampString(settings.bankDetails?.branch, 120),
    },
    terms: clampString(settings.terms, 4000),
    defaultGstPercent: clampNumber(settings.defaultGstPercent, 0, 28),
    defaultValidityDays: Math.round(clampNumber(settings.defaultValidityDays, 1, 365)),
    minBillableSqFt: clampNumber(settings.minBillableSqFt, 0, 100),
    meshRatePerSqFt: clampNumber(settings.meshRatePerSqFt, 0, 5000),
    grillRatePerSqFt: clampNumber(settings.grillRatePerSqFt, 0, 5000),
    installationPerSqFt: clampNumber(settings.installationPerSqFt, 0, 5000),
    exhaustCutoutFlat: clampNumber(settings.exhaustCutoutFlat, 0, 25000),
    frameRates: {
      white: clampNumber(settings.frameRates.white, 0, 10000),
      anthracite: clampNumber(settings.frameRates.anthracite, 0, 10000),
      'golden-oak': clampNumber(settings.frameRates['golden-oak'], 0, 10000),
      'dark-walnut': clampNumber(settings.frameRates['dark-walnut'], 0, 10000),
      'matte-black': clampNumber(settings.frameRates['matte-black'], 0, 10000),
    },
    seriesAddons: {
      '60-series': clampNumber(settings.seriesAddons?.['60-series'] ?? 0, 0, 10000),
      '80-series': clampNumber(settings.seriesAddons?.['80-series'] ?? 0, 0, 10000),
      '95-series': clampNumber(settings.seriesAddons?.['95-series'] ?? 0, 0, 10000),
      '112-series': clampNumber(settings.seriesAddons?.['112-series'] ?? 0, 0, 10000),
      'villa-series': clampNumber(settings.seriesAddons?.['villa-series'] ?? 0, 0, 10000),
    },
    glassUpgrades: {
      'clear-5mm': clampNumber(settings.glassUpgrades['clear-5mm'], 0, 10000),
      'tinted-grey': clampNumber(settings.glassUpgrades['tinted-grey'], 0, 10000),
      'tinted-bronze': clampNumber(settings.glassUpgrades['tinted-bronze'], 0, 10000),
      'tinted-blue': clampNumber(settings.glassUpgrades['tinted-blue'], 0, 10000),
      frosted: clampNumber(settings.glassUpgrades.frosted, 0, 10000),
      'dgu-double': clampNumber(settings.glassUpgrades['dgu-double'], 0, 10000),
      'toughened-8mm': clampNumber(settings.glassUpgrades['toughened-8mm'], 0, 10000),
    },
    warranty: {
      profileYears: clampNumber(w.profileYears, 0, 50),
      hardwareYears: clampNumber(w.hardwareYears, 0, 50),
      workmanshipYears: clampNumber(w.workmanshipYears, 0, 50),
      glassNote: clampString(w.glassNote, 400),
      coverageSummary: clampString(w.coverageSummary, 1200),
      exclusions: clampString(w.exclusions, 1200),
      careGuide: clampString(w.careGuide, 1200),
    },
    hardware: hardwarePayload,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'profile', 'settings'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listQuotations(uid: string): Promise<QuotationHeader[]> {
  const path = `users/${uid}/quotations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'quotations'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const createdAt = data.createdAt as Timestamp | undefined;
      const updatedAt = data.updatedAt as Timestamp | undefined;
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        quoteNumber: String(data.quoteNumber ?? ''),
        customerName: String(data.customerName ?? ''),
        customerPhone: String(data.customerPhone ?? ''),
        customerEmail: String(data.customerEmail ?? ''),
        customerAddress: String(data.customerAddress ?? ''),
        siteName: String(data.siteName ?? ''),
        profileWarranty: String(data.profileWarranty ?? ''),
        hardwareWarranty: String(data.hardwareWarranty ?? ''),
        serviceWarranty: String(data.serviceWarranty ?? ''),
        quoteDate: String(data.quoteDate ?? ''),
        validityDays: Number(data.validityDays ?? 15),
        status: (data.status as QuoteStatus) ?? 'draft',
        ...(typeof data.followUpDate === 'string' && data.followUpDate
          ? { followUpDate: data.followUpDate }
          : {}),
        ...(typeof data.rejectionReason === 'string' && data.rejectionReason
          ? { rejectionReason: data.rejectionReason }
          : {}),
        ...(typeof data.statusNote === 'string' && data.statusNote
          ? { statusNote: data.statusNote }
          : {}),
        notes: String(data.notes ?? ''),
        gstPercent: Number(data.gstPercent ?? 18),
        discountPercent: Number(data.discountPercent ?? 0),
        installationCharge: Number(data.installationCharge ?? 0),
        transportCharge: Number(data.transportCharge ?? 0),
        totalItems: Number(data.totalItems ?? 0),
        totalQty: Number(data.totalQty ?? 0),
        totalAreaSqFt: Number(data.totalAreaSqFt ?? 0),
        subtotal: Number(data.subtotal ?? 0),
        grandTotal: Number(data.grandTotal ?? 0),
        paidAmount: Number(data.paidAmount ?? 0),
        paidOutAmount: Number(data.paidOutAmount ?? 0),
        invoiceNumber: String(data.invoiceNumber ?? ''),
        invoiceDate: String(data.invoiceDate ?? ''),
        createdAtMs: createdAt?.toMillis?.(),
        updatedAtMs: updatedAt?.toMillis?.(),
      };
    });
    return rows.sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadQuotationItems(uid: string, quoteId: string): Promise<QuotationItem[]> {
  const path = `users/${uid}/quotations/${quoteId}/items`;
  try {
    const q = query(
      collection(db, 'users', uid, 'quotations', quoteId, 'items'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        quoteId: String(data.quoteId ?? quoteId),
        sortOrder: Number(data.sortOrder ?? 0),
        code: String(data.code ?? 'W1'),
        location: String(data.location ?? ''),
        windowType: data.windowType as QuotationItem['windowType'],
        profileBrand: String(data.profileBrand ?? ''),
        profileSeries: (data.profileSeries as QuotationItem['profileSeries']) ?? '80-series',
        widthMm: Number(data.widthMm ?? 1200),
        heightMm: Number(data.heightMm ?? 1200),
        displayUnit: (data.displayUnit as QuotationItem['displayUnit']) ?? 'ft',
        frameColor: (data.frameColor as QuotationItem['frameColor']) ?? 'white',
        glassType: (data.glassType as QuotationItem['glassType']) ?? 'clear-5mm',
        glassSpec: String(data.glassSpec ?? ''),
        hardwareSpec: String(data.hardwareSpec ?? ''),
        hasMesh: Boolean(data.hasMesh),
        hasGrill: Boolean(data.hasGrill),
        hasTopFixed: Boolean(data.hasTopFixed),
        topFixedMm: Number(data.topFixedMm ?? 0),
        hasBottomFixed: Boolean(data.hasBottomFixed),
        bottomFixedMm: Number(data.bottomFixedMm ?? 0),
        hasExhaustCutout: Boolean(data.hasExhaustCutout),
        openDirection: (data.openDirection as QuotationItem['openDirection']) ?? 'both',
        quantity: Number(data.quantity ?? 1),
        areaSqFt: Number(data.areaSqFt ?? 0),
        ratePerSqFt: Number(data.ratePerSqFt ?? 0),
        meshAddonSqFt: Number(data.meshAddonSqFt ?? 0),
        grillAddonSqFt: Number(data.grillAddonSqFt ?? 0),
        exhaustFlatCharge: Number(data.exhaustFlatCharge ?? 0),
        lineTotal: Number(data.lineTotal ?? 0),
        remarks: String(data.remarks ?? ''),
        ...(typeof data.customSketch === 'string' && data.customSketch
          ? { customSketch: data.customSketch }
          : {}),
      };
    });
    return rows.sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveQuotationWithItems(
  uid: string,
  quote: QuotationHeader,
  items: QuotationItem[],
  isExisting: boolean,
  previousItemIds: string[] = [],
  sessionPayments: PaymentRecord[] = []
): Promise<void> {
  const quotePath = `users/${uid}/quotations/${quote.id}`;
  const quoteRef = doc(db, 'users', uid, 'quotations', quote.id);

  let effectiveIsExisting = isExisting;
  let effectivePrevItemIds = previousItemIds;
  let currentPath = quotePath;
  let currentOp: OperationType = isExisting ? OperationType.UPDATE : OperationType.CREATE;

  try {
    if (!effectiveIsExisting) {
      currentOp = OperationType.GET;
      const existingSnap = await getDoc(quoteRef);
      if (existingSnap.exists()) {
        effectiveIsExisting = true;
        const existingItems = await loadQuotationItems(uid, quote.id);
        effectivePrevItemIds = existingItems.map((i) => i.id);
      }
    }

    currentOp = effectiveIsExisting ? OperationType.UPDATE : OperationType.CREATE;
    currentPath = quotePath;

    const quotePayloadBase = {
      quoteNumber: sanitizeQuoteNumber(quote.quoteNumber),
      customerName: clampString(quote.customerName, 120) || 'Customer',
      customerPhone: clampString(quote.customerPhone, 40),
      customerEmail: clampString(quote.customerEmail, 120),
      customerAddress: clampString(quote.customerAddress, 300),
      siteName: clampString(quote.siteName, 120),
      profileWarranty: clampString(quote.profileWarranty, 80),
      hardwareWarranty: clampString(quote.hardwareWarranty, 80),
      serviceWarranty: clampString(quote.serviceWarranty, 80),
      quoteDate: sanitizeDateISO(quote.quoteDate),
      validityDays: Math.round(clampNumber(quote.validityDays, 1, 365)),
      ...(quote.followUpDate
        ? { followUpDate: sanitizeDateISO(quote.followUpDate) }
        : {}),
      ...(quote.rejectionReason !== undefined
        ? { rejectionReason: clampString(quote.rejectionReason, 300) }
        : {}),
      ...(quote.statusNote !== undefined
        ? { statusNote: clampString(quote.statusNote, 300) }
        : {}),
      notes: clampString(quote.notes, 800),
      gstPercent: clampNumber(quote.gstPercent, 0, 28),
      discountPercent: clampNumber(quote.discountPercent, 0, 50),
      installationCharge: Math.round(clampNumber(quote.installationCharge, 0, 500000)),
      transportCharge: Math.round(clampNumber(quote.transportCharge, 0, 500000)),
      totalItems: Math.round(clampNumber(items.length, 0, 200)),
      totalQty: Math.round(clampNumber(quote.totalQty, 0, 2000)),
      totalAreaSqFt: clampNumber(quote.totalAreaSqFt, 0, 500000),
      subtotal: Math.round(clampNumber(quote.subtotal, 0, 100000000)),
      grandTotal: Math.round(clampNumber(quote.grandTotal, 0, 100000000)),
      paidAmount: Math.round(clampNumber(quote.paidAmount ?? 0, 0, 100000000)),
      paidOutAmount: Math.round(clampNumber(quote.paidOutAmount ?? 0, 0, 100000000)),
      invoiceNumber: clampString(quote.invoiceNumber, 40),
      invoiceDate: quote.invoiceDate ? sanitizeDateISO(quote.invoiceDate) : '',
      updatedAt: serverTimestamp(),
    };

    if (effectiveIsExisting) {
      await updateDoc(quoteRef, quotePayloadBase);
    } else {
      await setDoc(quoteRef, {
        ...quotePayloadBase,
        ownerId: uid,
        status: 'draft',
        createdAt: serverTimestamp(),
      });
    }

    const currentItemIds = new Set(items.map((it) => it.id));
    const hasDeletions = effectivePrevItemIds.some((oldId) => !currentItemIds.has(oldId));

    if (items.length > 0 || hasDeletions) {
      currentPath = `${quotePath}/items`;
      currentOp = OperationType.WRITE;
      const batch = writeBatch(db);
      for (const oldId of effectivePrevItemIds) {
        if (!currentItemIds.has(oldId)) {
          batch.delete(doc(db, 'users', uid, 'quotations', quote.id, 'items', oldId));
        }
      }

      const prevSet = new Set(effectivePrevItemIds);
      items.forEach((item, index) => {
        const itemRef = doc(db, 'users', uid, 'quotations', quote.id, 'items', item.id);
        const itemBase = {
          sortOrder: clampNumber(index, 0, 500),
          code: clampString(item.code, 20) || `W${index + 1}`,
          location: clampString(item.location, 80),
          windowType: item.windowType,
          profileBrand: clampString(item.profileBrand, 80),
          profileSeries: item.profileSeries || '80-series',
          widthMm: Math.round(clampNumber(item.widthMm, 200, 10000)),
          heightMm: Math.round(clampNumber(item.heightMm, 200, 6000)),
          displayUnit: item.displayUnit || 'ft',
          frameColor: item.frameColor || 'white',
          glassType: item.glassType || 'clear-5mm',
          glassSpec: clampString(item.glassSpec, 140),
          hardwareSpec: clampString(item.hardwareSpec, 200),
          hasMesh: Boolean(item.hasMesh),
          hasGrill: Boolean(item.hasGrill),
          hasTopFixed: Boolean(item.hasTopFixed),
          topFixedMm: Math.round(clampNumber(item.topFixedMm, 0, 2500)),
          hasBottomFixed: Boolean(item.hasBottomFixed),
          bottomFixedMm: Math.round(clampNumber(item.bottomFixedMm, 0, 2500)),
          hasExhaustCutout: Boolean(item.hasExhaustCutout),
          openDirection: item.openDirection || 'both',
          quantity: Math.round(clampNumber(item.quantity, 1, 500)),
          areaSqFt: clampNumber(item.areaSqFt, 0, 1000),
          ratePerSqFt: clampNumber(item.ratePerSqFt, 0, 10000),
          meshAddonSqFt: clampNumber(item.meshAddonSqFt, 0, 2000),
          grillAddonSqFt: clampNumber(item.grillAddonSqFt, 0, 2000),
          exhaustFlatCharge: Math.round(clampNumber(item.exhaustFlatCharge ?? 0, 0, 25000)),
          lineTotal: Math.round(clampNumber(item.lineTotal, 0, 50000000)),
          remarks: clampString(item.remarks, 200),
          ...(item.customSketch ? { customSketch: clampString(item.customSketch, 28000) } : {}),
          updatedAt: serverTimestamp(),
        };

        if (effectiveIsExisting && prevSet.has(item.id)) {
          batch.update(itemRef, itemBase);
        } else {
          batch.set(itemRef, {
            ...itemBase,
            ownerId: uid,
            quoteId: quote.id,
            createdAt: serverTimestamp(),
          });
        }
      });

      await batch.commit();
    }

    if (!effectiveIsExisting && sessionPayments.length > 0) {
      currentPath = `${quotePath}/payments`;
      currentOp = OperationType.CREATE;
      const payBatch = writeBatch(db);
      sessionPayments.forEach((payment) => {
        const payRef = doc(db, 'users', uid, 'quotations', quote.id, 'payments', payment.id);
        payBatch.set(payRef, {
          ownerId: uid,
          quoteId: quote.id,
          direction: payment.direction === 'out' ? 'out' : 'in',
          stage: clampString(payment.stage, 80),
          amount: clampNumber(payment.amount, 0.01, 100000000),
          paymentDate: sanitizeDateISO(payment.paymentDate),
          mode: payment.mode,
          reference: clampString(payment.reference, 100),
          note: clampString(payment.note, 250),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await payBatch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, currentOp, currentPath);
  }
}

export async function updateQuotationStatus(
  uid: string,
  quoteId: string,
  status: QuoteStatus,
  meta?: { followUpDate?: string; rejectionReason?: string; statusNote?: string }
): Promise<void> {
  const path = `users/${uid}/quotations/${quoteId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (meta?.followUpDate !== undefined) {
      payload.followUpDate = meta.followUpDate ? sanitizeDateISO(meta.followUpDate) : '';
    }
    if (meta?.rejectionReason !== undefined) {
      payload.rejectionReason = clampString(meta.rejectionReason, 300);
    }
    if (meta?.statusNote !== undefined) {
      payload.statusNote = clampString(meta.statusNote, 300);
    }
    await updateDoc(doc(db, 'users', uid, 'quotations', quoteId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listPayments(uid: string, quoteId: string): Promise<PaymentRecord[]> {
  const path = `users/${uid}/quotations/${quoteId}/payments`;
  try {
    const q = query(
      collection(db, 'users', uid, 'quotations', quoteId, 'payments'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const createdAt = data.createdAt as Timestamp | undefined;
      const updatedAt = data.updatedAt as Timestamp | undefined;
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        quoteId: String(data.quoteId ?? quoteId),
        direction: (data.direction === 'out' ? 'out' : 'in') as PaymentDirection,
        stage: String(data.stage ?? ''),
        amount: Number(data.amount ?? 0),
        paymentDate: String(data.paymentDate ?? ''),
        mode: (data.mode as PaymentMode) ?? 'UPI',
        reference: String(data.reference ?? ''),
        note: String(data.note ?? ''),
        createdAtMs: createdAt?.toMillis?.(),
        updatedAtMs: updatedAt?.toMillis?.(),
      };
    });
    return rows.sort((a, b) => {
      if (a.paymentDate !== b.paymentDate) return a.paymentDate.localeCompare(b.paymentDate);
      return (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addPaymentAndSyncQuote(
  uid: string,
  quoteId: string,
  payment: PaymentRecord,
  totals: { paidAmount: number; paidOutAmount: number; invoiceNumber: string; invoiceDate: string }
): Promise<void> {
  const path = `users/${uid}/quotations/${quoteId}/payments/${payment.id}`;
  try {
    const batch = writeBatch(db);
    const payRef = doc(db, 'users', uid, 'quotations', quoteId, 'payments', payment.id);
    batch.set(payRef, {
      ownerId: uid,
      quoteId,
      direction: payment.direction === 'out' ? 'out' : 'in',
      stage: clampString(payment.stage, 80),
      amount: clampNumber(payment.amount, 0.01, 100000000),
      paymentDate: sanitizeDateISO(payment.paymentDate),
      mode: payment.mode,
      reference: clampString(payment.reference, 100),
      note: clampString(payment.note, 250),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const quoteRef = doc(db, 'users', uid, 'quotations', quoteId);
    batch.update(quoteRef, {
      paidAmount: Math.round(clampNumber(totals.paidAmount, 0, 100000000)),
      paidOutAmount: Math.round(clampNumber(totals.paidOutAmount, 0, 100000000)),
      invoiceNumber: clampString(totals.invoiceNumber, 40),
      invoiceDate: totals.invoiceDate ? sanitizeDateISO(totals.invoiceDate) : '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePaymentAndSyncQuote(
  uid: string,
  quoteId: string,
  paymentId: string,
  totals: { paidAmount: number; paidOutAmount: number; invoiceNumber: string; invoiceDate: string }
): Promise<void> {
  const path = `users/${uid}/quotations/${quoteId}/payments/${paymentId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'quotations', quoteId, 'payments', paymentId));
    batch.update(doc(db, 'users', uid, 'quotations', quoteId), {
      paidAmount: Math.round(clampNumber(totals.paidAmount, 0, 100000000)),
      paidOutAmount: Math.round(clampNumber(totals.paidOutAmount, 0, 100000000)),
      invoiceNumber: clampString(totals.invoiceNumber, 40),
      invoiceDate: totals.invoiceDate ? sanitizeDateISO(totals.invoiceDate) : '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateQuoteInvoiceMeta(
  uid: string,
  quoteId: string,
  meta: { paidAmount: number; paidOutAmount: number; invoiceNumber: string; invoiceDate: string }
): Promise<void> {
  const path = `users/${uid}/quotations/${quoteId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'quotations', quoteId), {
      paidAmount: Math.round(clampNumber(meta.paidAmount, 0, 100000000)),
      paidOutAmount: Math.round(clampNumber(meta.paidOutAmount, 0, 100000000)),
      invoiceNumber: clampString(meta.invoiceNumber, 40),
      invoiceDate: meta.invoiceDate ? sanitizeDateISO(meta.invoiceDate) : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQuotationAndItems(uid: string, quoteId: string): Promise<void> {
  const path = `users/${uid}/quotations/${quoteId}`;
  try {
    const [items, payments] = await Promise.all([
      loadQuotationItems(uid, quoteId),
      listPayments(uid, quoteId),
    ]);
    const batch = writeBatch(db);
    items.forEach((item) => {
      batch.delete(doc(db, 'users', uid, 'quotations', quoteId, 'items', item.id));
    });
    payments.forEach((pay) => {
      batch.delete(doc(db, 'users', uid, 'quotations', quoteId, 'payments', pay.id));
    });
    batch.delete(doc(db, 'users', uid, 'quotations', quoteId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
