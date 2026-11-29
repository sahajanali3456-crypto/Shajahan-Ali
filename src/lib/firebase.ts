import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  browserLocalPersistence,
  setPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  Firestore,
  doc,
  deleteDoc,
  getDocFromServer,
  setDoc,
  collection,
  getDocs,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import defaultFirebaseConfig from '../../firebase-applet-config.json';
import {
  BankingLedgerConfig,
  BankingTransaction,
  CommissionEntry,
  CommissionPayout,
  CommissionPayoutRequest,
  CommissionRules,
  DeliverySettings,
  DocumentApplication,
  DocumentService,
  DutyStatusState,
  LowStockAlertSettings,
  Order,
  PosBill,
  Product,
  ProductCategoryItem,
  RiderLiveLocation,
  TopUpGame,
  TopUpOrder,
  TrainBooking,
} from '../types/store';
import {
  isValidFirebaseConfig,
  mapFirestoreDocToOrder,
  normalizeDeliverySettings,
  normalizeDutyStatus,
} from '../utils/storeLogic';
import { normalizeRiderLocation } from '../utils/operationsLogic';
import {
  mapFirestoreDocToProduct,
  normalizeLowStockSettings,
} from '../utils/lowStockLogic';
import { mapFirestoreDocToPosBill } from '../utils/posAnalyticsLogic';
import {
  buildFirestoreTopUpGamePayload,
  buildFirestoreTopUpOrderPayload,
  mapFirestoreDocToTopUpGame,
  mapFirestoreDocToTopUpOrder,
} from '../utils/gameTopUpLogic';
import {
  buildFirestoreDocumentApplicationPayload,
  buildFirestoreDocumentServicePayload,
  mapFirestoreDocToDocumentApplication,
  mapFirestoreDocToDocumentService,
} from '../utils/documentApplyLogic';
import {
  buildFirestoreCommissionEntryPayload,
  buildFirestoreCommissionPayoutPayload,
  buildFirestoreCommissionPayoutRequestPayload,
  buildFirestoreCommissionRulesPayload,
  mapFirestoreDocToCommissionEntry,
  mapFirestoreDocToCommissionPayout,
  mapFirestoreDocToCommissionPayoutRequest,
  normalizeCommissionRules,
} from '../utils/commissionLogic';
import {
  buildFirestoreTrainBookingPayload,
  mapFirestoreDocToTrainBooking,
} from '../utils/trainTicketLogic';
import {
  buildFirestoreProductCategoryPayload,
  mapFirestoreDocToProductCategory,
} from '../utils/categoryLogic';
import {
  buildFirestoreBankingLedgerConfigPayload,
  buildFirestoreBankingTxPayload,
  mapFirestoreDocToBankingTx,
  normalizeBankingLedgerConfig,
} from '../utils/miniBankingLogic';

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

export interface FirebaseRuntimeConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

const CUSTOM_CONFIG_KEY = 'shajahan_custom_firebase_config';
const LOCAL_DEMO_MODE_KEY = 'shajahan_local_demo_mode_v1';

export function isLocalDemoMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(LOCAL_DEMO_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setLocalDemoMode(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.localStorage.setItem(LOCAL_DEMO_MODE_KEY, 'true');
    } else {
      window.localStorage.removeItem(LOCAL_DEMO_MODE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getActiveFirebaseConfig(): FirebaseRuntimeConfig {
  const bundled = defaultFirebaseConfig as FirebaseRuntimeConfig;
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(CUSTOM_CONFIG_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as FirebaseRuntimeConfig;
        if (parsed && typeof parsed === 'object' && isValidFirebaseConfig(parsed)) {
          // Self-heal if a cached override for the same project is missing the provisioned database ID
          if (
            !parsed.firestoreDatabaseId &&
            bundled.firestoreDatabaseId &&
            parsed.projectId === bundled.projectId
          ) {
            return { ...parsed, firestoreDatabaseId: bundled.firestoreDatabaseId };
          }
          return parsed;
        }
      }
    } catch {
      // ignore invalid saved override
    }
  }
  return bundled;
}

export function isFirebaseConfigured(): boolean {
  if (isLocalDemoMode()) return false;
  return isValidFirebaseConfig(getActiveFirebaseConfig());
}

export function saveCustomFirebaseConfig(cfg: FirebaseRuntimeConfig | null): void {
  if (typeof window === 'undefined') return;
  if (!cfg) {
    window.localStorage.removeItem(CUSTOM_CONFIG_KEY);
  } else {
    window.localStorage.setItem(CUSTOM_CONFIG_KEY, JSON.stringify(cfg));
    if (isValidFirebaseConfig(cfg)) {
      setLocalDemoMode(false);
    }
  }
}

const activeConfig = getActiveFirebaseConfig();
const fallbackInitConfig: FirebaseRuntimeConfig = isValidFirebaseConfig(activeConfig)
  ? activeConfig
  : (defaultFirebaseConfig as FirebaseRuntimeConfig);

const app: FirebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(fallbackInitConfig);

function createStoreFirestore(firebaseApp: FirebaseApp, databaseId?: string): Firestore {
  const cleanDbId = databaseId?.trim() || undefined;
  try {
    return initializeFirestore(
      firebaseApp,
      { experimentalAutoDetectLongPolling: true },
      cleanDbId
    );
  } catch {
    return cleanDbId ? getFirestore(firebaseApp, cleanDbId) : getFirestore(firebaseApp);
  }
}

export const db: Firestore = createStoreFirestore(app, fallbackInitConfig.firestoreDatabaseId);

export const auth: Auth = getAuth(app);

// Enable offline auth persistence using browserLocalPersistence
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Fallback quietly in restricted storage environments
});

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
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

export async function testFirestoreConnection(): Promise<{ ok: boolean; message: string }> {
  if (!isFirebaseConfigured()) {
    return { ok: false, message: 'Local Demo Mode active (Firebase not configured)' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, message: 'Offline mode active — will reconnect automatically when online' };
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      return { ok: true, message: 'Connected to Firestore' };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      const isOfflineErr =
        msg.includes('the client is offline') || msg.includes('code=unavailable');
      if (isOfflineErr && attempt === 0) {
        // Allow experimentalAutoDetectLongPolling to finish transport fallback negotiation
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }
      if (isOfflineErr) {
        console.error('Please check your Firebase configuration.');
        return { ok: false, message: 'Offline or Firebase configuration unreachable' };
      }
      // Missing test/connection doc or permission denial still confirms server reachability
      return { ok: true, message: 'Firestore reachable' };
    }
  }

  return { ok: false, message: 'Offline or Firebase configuration unreachable' };
}

// Run startup connection verification as mandated
if (isFirebaseConfigured()) {
  testFirestoreConnection().catch(() => {});
}

export async function signInWithGoogleOwner() {
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signOutFirebase() {
  return signOut(auth);
}

let activeRecaptchaVerifier: RecaptchaVerifier | null = null;

export interface FirebasePhoneOtpSendResult {
  ok: boolean;
  confirmationResult?: ConfirmationResult;
  fallback: boolean;
  reason?: string;
}

/**
 * Attempts Firebase Phone Auth SMS OTP (+91) when configured and online.
 * Gracefully falls back when Phone Auth is disabled in Firebase Console, offline,
 * or when a Store Owner is already signed in with Google (to avoid replacing their session).
 */
export async function sendFirebasePhoneOtp(
  phone10Digits: string,
  recaptchaContainerId: string
): Promise<FirebasePhoneOtpSendResult> {
  const clean = phone10Digits.replace(/\D/g, '').slice(-10);
  if (clean.length !== 10) {
    return { ok: false, fallback: true, reason: 'invalid_phone' };
  }
  if (
    typeof window === 'undefined' ||
    !isFirebaseConfigured() ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    return { ok: false, fallback: true, reason: 'offline_or_demo' };
  }
  // Never overwrite an active Google Owner session on the same device
  if (auth.currentUser?.providerData?.some((p) => p.providerId === 'google.com')) {
    return { ok: false, fallback: true, reason: 'preserve_owner_session' };
  }

  // On localhost or inside embedded iframes, reCAPTCHA v2 blocks third-party storage access
  // and hangs on interactive image challenges; fall back cleanly to built-in instant/WhatsApp OTP
  // unless explicitly forced via VITE_ENABLE_FIREBASE_PHONE_AUTH=true.
  const forcePhoneAuth = import.meta.env.VITE_ENABLE_FIREBASE_PHONE_AUTH === 'true';
  const hostname = window.location.hostname;
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0';
  let isEmbeddedIframe = false;
  try {
    isEmbeddedIframe = window.self !== window.top;
  } catch {
    isEmbeddedIframe = true;
  }
  if (!forcePhoneAuth && (isLocalhost || isEmbeddedIframe)) {
    return { ok: false, fallback: true, reason: 'local_or_iframe_preview' };
  }

  const cleanupRecaptcha = () => {
    if (activeRecaptchaVerifier) {
      try {
        activeRecaptchaVerifier.clear();
      } catch {
        // ignore cleanup error
      }
      activeRecaptchaVerifier = null;
    }
    const el = document.getElementById(recaptchaContainerId);
    if (el) el.innerHTML = '';
  };

  try {
    const containerEl = document.getElementById(recaptchaContainerId);
    if (!containerEl) {
      return { ok: false, fallback: true, reason: 'missing_container' };
    }
    cleanupRecaptcha();
    activeRecaptchaVerifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
      size: 'invisible',
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      window.setTimeout(() => reject(new Error('phone_auth_timeout')), 6000);
    });
    const confirmationResult = await Promise.race([
      signInWithPhoneNumber(auth, `+91${clean}`, activeRecaptchaVerifier),
      timeoutPromise,
    ]);
    return { ok: true, confirmationResult, fallback: false };
  } catch (error) {
    cleanupRecaptcha();
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, fallback: true, reason };
  }
}

export async function confirmFirebasePhoneOtp(
  confirmationResult: ConfirmationResult,
  sixDigitCode: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await confirmationResult.confirm(sixDigitCode.trim());
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Invalid verification code',
    };
  }
}

export async function pushDocToFirestore(
  collectionName: string,
  docId: string,
  payload: Record<string, unknown>,
  createOnly = false
): Promise<void> {
  try {
    if (createOnly) {
      await setDoc(doc(db, collectionName, docId), payload);
    } else {
      await setDoc(doc(db, collectionName, docId), payload, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, createOnly ? OperationType.CREATE : OperationType.WRITE, `${collectionName}/${docId}`);
  }
}

export async function saveOrderDirectToFirestore(
  orderId: string,
  payload: Record<string, unknown>,
  createOnly = true
): Promise<void> {
  await pushDocToFirestore('orders', orderId, payload, createOnly);
}

export function subscribeToAllOrders(
  onOrders: (orders: Order[]) => void,
  onError?: (message: string) => void
): () => void {
  const ordersRef = collection(db, 'orders');
  return onSnapshot(
    ordersRef,
    (snapshot) => {
      const parsed: Order[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToOrder({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) });
        if (mapped) parsed.push(mapped);
      });
      onOrders(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      } catch {
        // Structured error logged; surface cleanly to UI callback without crashing React tree
      }
      onError?.(msg);
    }
  );
}

export function subscribeToCustomerOrders(
  ownerUid: string,
  onOrders: (orders: Order[]) => void,
  onError?: (message: string) => void
): () => void {
  const ordersQuery = query(collection(db, 'orders'), where('ownerUid', '==', ownerUid));
  return onSnapshot(
    ordersQuery,
    (snapshot) => {
      const parsed: Order[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToOrder({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) });
        if (mapped) parsed.push(mapped);
      });
      onOrders(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      } catch {
        // Structured error logged
      }
      onError?.(msg);
    }
  );
}

export async function fetchCollectionFromFirestore<T>(collectionName: string): Promise<T[]> {
  try {
    const snap = await getDocs(collection(db, collectionName));
    return snap.docs.map((d) => d.data() as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function saveDutyStatusToFirestore(status: DutyStatusState): Promise<void> {
  const payload: Record<string, unknown> = {
    id: status.id || 'store',
    pickerActive: Boolean(status.pickerActive),
    deliveryActive: Boolean(status.deliveryActive),
    updatedAt: String(status.updatedAt || new Date().toISOString()).slice(0, 64),
  };
  if (status.updatedBy && status.updatedBy.trim()) {
    payload.updatedBy = status.updatedBy.trim().slice(0, 120);
  }
  await pushDocToFirestore('dutyStatus', 'store', payload, false);
}

export function subscribeToDutyStatus(
  onUpdate: (status: DutyStatusState) => void,
  onError?: (message: string) => void
): () => void {
  const dutyDocRef = doc(db, 'dutyStatus', 'store');
  return onSnapshot(
    dutyDocRef,
    (docSnap) => {
      if (docSnap.exists()) {
        onUpdate(normalizeDutyStatus({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) }));
      }
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.GET, 'dutyStatus/store');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export async function saveDeliverySettingsToFirestore(settings: DeliverySettings): Promise<void> {
  const payload: Record<string, unknown> = {
    id: settings.id || 'delivery',
    deliveryRadiusKm: Number(settings.deliveryRadiusKm),
    estimatedDeliveryTimeEn: String(settings.estimatedDeliveryTimeEn).slice(0, 80),
    estimatedDeliveryTimeBn: String(settings.estimatedDeliveryTimeBn).slice(0, 80),
    storeLat: Number(settings.storeLat),
    storeLng: Number(settings.storeLng),
    updatedAt: String(settings.updatedAt || new Date().toISOString()).slice(0, 64),
  };
  if (settings.updatedBy && settings.updatedBy.trim()) {
    payload.updatedBy = settings.updatedBy.trim().slice(0, 120);
  }
  await pushDocToFirestore('storeSettings', 'delivery', payload, false);
}

export function subscribeToDeliverySettings(
  onUpdate: (settings: DeliverySettings) => void,
  onError?: (message: string) => void
): () => void {
  const ref = doc(db, 'storeSettings', 'delivery');
  return onSnapshot(
    ref,
    (docSnap) => {
      if (docSnap.exists()) {
        onUpdate(
          normalizeDeliverySettings({ id: docSnap.id, ...(docSnap.data() as Record<string, unknown>) })
        );
      }
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.GET, 'storeSettings/delivery');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export async function saveLowStockSettingsToFirestore(
  settings: LowStockAlertSettings
): Promise<void> {
  const normalized = normalizeLowStockSettings(settings);
  const payload: Record<string, unknown> = {
    id: 'inventoryAlerts',
    mode: normalized.mode,
    globalThreshold: normalized.globalThreshold,
    updatedAt: String(normalized.updatedAt || new Date().toISOString()).slice(0, 64),
  };
  if (normalized.updatedBy && normalized.updatedBy.trim()) {
    payload.updatedBy = normalized.updatedBy.trim().slice(0, 120);
  }
  await pushDocToFirestore('storeSettings', 'inventoryAlerts', payload, false);
}

export function subscribeToLowStockSettings(
  onUpdate: (settings: LowStockAlertSettings) => void,
  onError?: (message: string) => void
): () => void {
  const ref = doc(db, 'storeSettings', 'inventoryAlerts');
  return onSnapshot(
    ref,
    (docSnap) => {
      if (docSnap.exists()) {
        onUpdate(
          normalizeLowStockSettings({
            id: docSnap.id,
            ...(docSnap.data() as Record<string, unknown>),
          })
        );
      }
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.GET, 'storeSettings/inventoryAlerts');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export function buildFirestoreRiderLocationPayload(record: RiderLiveLocation): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: String(record.id).slice(0, 128),
    staffName: String(record.staffName).slice(0, 120),
    phone: String(record.phone || '').slice(0, 20),
    role: record.role === 'delivery' ? 'delivery' : 'picker',
    dutyOn: Boolean(record.dutyOn),
    lat: typeof record.lat === 'number' && Number.isFinite(record.lat) ? Number(record.lat.toFixed(6)) : null,
    lng: typeof record.lng === 'number' && Number.isFinite(record.lng) ? Number(record.lng.toFixed(6)) : null,
    lastUpdated: String(record.lastUpdated || new Date().toISOString()).slice(0, 64),
    codSettledAmount: Number(Math.max(0, Number(record.codSettledAmount) || 0).toFixed(2)),
    codSettledDate: String(record.codSettledDate || '').slice(0, 20),
    updatedAt: String(record.updatedAt || new Date().toISOString()).slice(0, 64),
  };
  if (typeof record.accuracyMeters === 'number' && Number.isFinite(record.accuracyMeters) && record.accuracyMeters >= 0) {
    payload.accuracyMeters = Math.min(100000, Math.round(record.accuracyMeters));
  }
  return payload;
}

export async function saveRiderLocationToFirestore(record: RiderLiveLocation): Promise<void> {
  const payload = buildFirestoreRiderLocationPayload(record);
  await pushDocToFirestore('riderLocations', record.id, payload, false);
}

export function subscribeToRiderLocations(
  onUpdate: (locations: RiderLiveLocation[]) => void,
  onError?: (message: string) => void
): () => void {
  const colRef = collection(db, 'riderLocations');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const parsed: RiderLiveLocation[] = [];
      snapshot.forEach((docSnap) => {
        const normalized = normalizeRiderLocation({
          id: docSnap.id,
          ...(docSnap.data() as Record<string, unknown>),
        });
        if (normalized) parsed.push(normalized);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'riderLocations');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export function subscribeToProducts(
  onUpdate: (products: Product[]) => void,
  onError?: (message: string) => void
): () => void {
  const colRef = collection(db, 'products');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const parsed: Product[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToProduct({
          id: docSnap.id,
          ...(docSnap.data() as Record<string, unknown>),
        });
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'products');
      } catch {
        // Structured error logged cleanly without crashing React tree
      }
      onError?.(msg);
    }
  );
}

export function subscribeToPosBills(
  onUpdate: (bills: PosBill[]) => void,
  onError?: (message: string) => void
): () => void {
  const colRef = collection(db, 'posBills');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const parsed: PosBill[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToPosBill({
          billId: docSnap.id,
          ...(docSnap.data() as Record<string, unknown>),
        });
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'posBills');
      } catch {
        // Structured error logged cleanly without crashing React tree
      }
      onError?.(msg);
    }
  );
}

export async function saveTopUpGameToFirestore(game: TopUpGame): Promise<void> {
  const payload = buildFirestoreTopUpGamePayload(game);
  await pushDocToFirestore('topUpGames', game.id, payload, false);
}

export async function deleteTopUpGameFromFirestore(gameId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'topUpGames', gameId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `topUpGames/${gameId}`);
  }
}

export function subscribeToTopUpGames(
  onUpdate: (games: TopUpGame[]) => void,
  onError?: (message: string) => void
): () => void {
  const colRef = collection(db, 'topUpGames');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const parsed: TopUpGame[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToTopUpGame({
          id: docSnap.id,
          ...(docSnap.data() as Record<string, unknown>),
        });
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'topUpGames');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export async function saveTopUpOrderDirectToFirestore(
  order: TopUpOrder,
  createOnly = true
): Promise<void> {
  const payload = buildFirestoreTopUpOrderPayload(order);
  await pushDocToFirestore('topUpOrders', order.id, payload, createOnly);
}

export function subscribeToAllTopUpOrders(
  onUpdate: (orders: TopUpOrder[]) => void,
  onError?: (message: string) => void
): () => void {
  const colRef = collection(db, 'topUpOrders');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const parsed: TopUpOrder[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToTopUpOrder({
          id: docSnap.id,
          ...(docSnap.data() as Record<string, unknown>),
        });
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'topUpOrders');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export function subscribeToCustomerTopUpOrders(
  ownerUid: string,
  onUpdate: (orders: TopUpOrder[]) => void,
  onError?: (message: string) => void
): () => void {
  const q = query(collection(db, 'topUpOrders'), where('ownerUid', '==', ownerUid));
  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: TopUpOrder[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToTopUpOrder({
          id: docSnap.id,
          ...(docSnap.data() as Record<string, unknown>),
        });
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'topUpOrders');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export async function saveCommissionRulesToFirestore(rules: CommissionRules): Promise<void> {
  const payload = buildFirestoreCommissionRulesPayload(rules);
  await pushDocToFirestore('storeSettings', 'commissionRules', payload, false);
}

export function subscribeToCommissionRules(
  onUpdate: (rules: CommissionRules) => void,
  onError?: (message: string) => void
): () => void {
  const ref = doc(db, 'storeSettings', 'commissionRules');
  return onSnapshot(
    ref,
    (docSnap) => {
      if (docSnap.exists()) {
        onUpdate(
          normalizeCommissionRules({
            id: docSnap.id,
            ...(docSnap.data() as Record<string, unknown>),
          })
        );
      }
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.GET, 'storeSettings/commissionRules');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export async function saveCommissionEntryToFirestore(entry: CommissionEntry): Promise<void> {
  const payload = buildFirestoreCommissionEntryPayload(entry);
  await pushDocToFirestore('commissionEntries', entry.id, payload, false);
}

export function subscribeToCommissionEntries(
  onUpdate: (entries: CommissionEntry[]) => void,
  onError?: (message: string) => void
): () => void {
  const colRef = collection(db, 'commissionEntries');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const parsed: CommissionEntry[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToCommissionEntry({
          id: docSnap.id,
          ...(docSnap.data() as Record<string, unknown>),
        });
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'commissionEntries');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export async function saveCommissionPayoutToFirestore(payout: CommissionPayout): Promise<void> {
  const payload = buildFirestoreCommissionPayoutPayload(payout);
  await pushDocToFirestore('commissionPayouts', payout.id, payload, false);
}

export function subscribeToCommissionPayouts(
  onUpdate: (payouts: CommissionPayout[]) => void,
  onError?: (message: string) => void
): () => void {
  const colRef = collection(db, 'commissionPayouts');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const parsed: CommissionPayout[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToCommissionPayout({
          id: docSnap.id,
          ...(docSnap.data() as Record<string, unknown>),
        });
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'commissionPayouts');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export async function saveCommissionPayoutRequestToFirestore(
  req: CommissionPayoutRequest,
  createOnly = true
): Promise<void> {
  const payload = buildFirestoreCommissionPayoutRequestPayload(req);
  await pushDocToFirestore('commissionPayoutRequests', req.id, payload, createOnly);
}

export function subscribeToCommissionPayoutRequests(
  onUpdate: (requests: CommissionPayoutRequest[]) => void,
  onError?: (message: string) => void
): () => void {
  const colRef = collection(db, 'commissionPayoutRequests');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const parsed: CommissionPayoutRequest[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToCommissionPayoutRequest({
          id: docSnap.id,
          ...(docSnap.data() as Record<string, unknown>),
        });
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'commissionPayoutRequests');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export async function saveDocumentServiceToFirestore(service: DocumentService): Promise<void> {
  const payload = buildFirestoreDocumentServicePayload(service);
  await pushDocToFirestore('documentServices', service.id, payload, false);
}

export async function deleteDocumentServiceFromFirestore(serviceId: string): Promise<void> {
  const ref = doc(db, 'documentServices', serviceId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `documentServices/${serviceId}`);
  }
}

export function subscribeToDocumentServices(
  onUpdate: (services: DocumentService[]) => void,
  onError?: (message: string) => void
): () => void {
  const colRef = collection(db, 'documentServices');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const parsed: DocumentService[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToDocumentService(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'documentServices');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export async function saveDocumentApplicationToFirestore(
  app: DocumentApplication,
  createOnly = false
): Promise<void> {
  const payload = buildFirestoreDocumentApplicationPayload(app);
  // Full document replace ensures cleared fields (like temporary liveOtpCode or removed finalDocument) are deleted from Firestore
  try {
    await setDoc(doc(db, 'documentApplications', app.id), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      createOnly ? OperationType.CREATE : OperationType.WRITE,
      `documentApplications/${app.id}`
    );
  }
}

export async function submitDocumentLiveOtpToFirestore(
  applicationId: string,
  otpCode: string,
  submittedAt: string
): Promise<void> {
  try {
    await setDoc(
      doc(db, 'documentApplications', applicationId),
      {
        liveOtpCode: otpCode.trim(),
        liveOtpStatus: 'Submitted',
        liveOtpSubmittedAt: submittedAt,
        updatedAt: submittedAt,
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `documentApplications/${applicationId}`);
  }
}

export function subscribeToDocumentApplications(
  onUpdate: (apps: DocumentApplication[]) => void,
  options?: { ownerUid?: string; onError?: (message: string) => void }
): () => void {
  const colRef = collection(db, 'documentApplications');
  const q = options?.ownerUid ? query(colRef, where('ownerUid', '==', options.ownerUid)) : colRef;
  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: DocumentApplication[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToDocumentApplication(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'documentApplications');
      } catch {
        // Structured error logged cleanly
      }
      options?.onError?.(msg);
    }
  );
}

// =========================================================================
// TRAIN TICKET BOOKING — Firestore Persistence & Real-Time Listeners
// =========================================================================

export async function saveTrainBookingToFirestore(
  booking: TrainBooking,
  createOnly = false
): Promise<void> {
  const payload = buildFirestoreTrainBookingPayload(booking);
  try {
    await setDoc(doc(db, 'trainBookings', booking.id), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      createOnly ? OperationType.CREATE : OperationType.WRITE,
      `trainBookings/${booking.id}`
    );
  }
}

export function subscribeToTrainBookings(
  onUpdate: (bookings: TrainBooking[]) => void,
  options?: { ownerUid?: string; onError?: (message: string) => void }
): () => void {
  const colRef = collection(db, 'trainBookings');
  const q = options?.ownerUid ? query(colRef, where('ownerUid', '==', options.ownerUid)) : colRef;
  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: TrainBooking[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToTrainBooking(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'trainBookings');
      } catch {
        // Structured error logged cleanly
      }
      options?.onError?.(msg);
    }
  );
}

// =========================================================================
// MINI BANKING SYSTEM — Firestore Persistence & Real-Time Listeners
// =========================================================================

export async function saveBankingTransactionToFirestore(
  tx: BankingTransaction,
  createOnly = false
): Promise<void> {
  const payload = buildFirestoreBankingTxPayload(tx);
  try {
    await setDoc(doc(db, 'bankingTransactions', tx.id), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      createOnly ? OperationType.CREATE : OperationType.WRITE,
      `bankingTransactions/${tx.id}`
    );
  }
}

export function subscribeToBankingTransactions(
  onUpdate: (txs: BankingTransaction[]) => void,
  options?: { ownerUid?: string; onError?: (message: string) => void }
): () => void {
  const colRef = collection(db, 'bankingTransactions');
  const q = options?.ownerUid ? query(colRef, where('ownerUid', '==', options.ownerUid)) : colRef;
  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: BankingTransaction[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToBankingTx(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'bankingTransactions');
      } catch {
        // Structured error logged cleanly
      }
      options?.onError?.(msg);
    }
  );
}

export async function saveBankingLedgerConfigToFirestore(
  config: BankingLedgerConfig
): Promise<void> {
  const payload = buildFirestoreBankingLedgerConfigPayload(config);
  await pushDocToFirestore('storeSettings', 'bankingConfig', payload, false);
}

export function subscribeToBankingLedgerConfig(
  onUpdate: (config: BankingLedgerConfig) => void,
  onError?: (message: string) => void
): () => void {
  const ref = doc(db, 'storeSettings', 'bankingConfig');
  return onSnapshot(
    ref,
    (docSnap) => {
      if (docSnap.exists()) {
        onUpdate(
          normalizeBankingLedgerConfig({
            id: 'bankingConfig',
            ...(docSnap.data() as Record<string, unknown>),
          })
        );
      }
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.GET, 'storeSettings/bankingConfig');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}

export async function saveProductCategoryToFirestore(
  category: ProductCategoryItem
): Promise<void> {
  const payload = buildFirestoreProductCategoryPayload(category);
  try {
    await setDoc(doc(db, 'productCategories', category.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `productCategories/${category.id}`);
  }
}

export async function deleteProductCategoryFromFirestore(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'productCategories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `productCategories/${categoryId}`);
  }
}

export function subscribeToProductCategories(
  onUpdate: (categories: ProductCategoryItem[]) => void,
  onError?: (message: string) => void
): () => void {
  const colRef = collection(db, 'productCategories');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const parsed: ProductCategoryItem[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = mapFirestoreDocToProductCategory(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (mapped) parsed.push(mapped);
      });
      onUpdate(parsed);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'productCategories');
      } catch {
        // Structured error logged cleanly
      }
      onError?.(msg);
    }
  );
}


