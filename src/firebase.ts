import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
  getDocs,
  collection,
  onSnapshot,
  setDoc,
  deleteDoc,
  query,
  limit,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { Deal, Restaurant, Review, TokenRecord, WalkSeatOverride } from './data';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

function initDb() {
  if (typeof window === 'undefined') {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 20 },
        ignoreUndefinedProperties: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

// CRITICAL: Always pass firebaseConfig.firestoreDatabaseId (never default to '(default)')
export const db = initDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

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

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  testConnection();
}

function cleanPayload<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export async function syncRestaurantToCloud(restaurant: Restaurant): Promise<void> {
  const path = `restaurants/${restaurant.id}`;
  try {
    await setDoc(doc(db, 'restaurants', restaurant.id), cleanPayload(restaurant));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRestaurantFromCloud(id: string): Promise<void> {
  const path = `restaurants/${id}`;
  try {
    await deleteDoc(doc(db, 'restaurants', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncDealToCloud(deal: Deal): Promise<void> {
  const path = `deals/${deal.id}`;
  try {
    await setDoc(doc(db, 'deals', deal.id), cleanPayload(deal));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteDealFromCloud(id: string): Promise<void> {
  const path = `deals/${id}`;
  try {
    await deleteDoc(doc(db, 'deals', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncReviewToCloud(review: Review): Promise<void> {
  const path = `reviews/${review.id}`;
  try {
    await setDoc(doc(db, 'reviews', review.id), cleanPayload(review));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteReviewFromCloud(id: string): Promise<void> {
  const path = `reviews/${id}`;
  try {
    await deleteDoc(doc(db, 'reviews', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncTokenToCloud(token: TokenRecord): Promise<void> {
  const path = `tokens/${token.id}`;
  try {
    await setDoc(doc(db, 'tokens', token.id), cleanPayload(token));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTokenFromCloud(id: string): Promise<void> {
  const path = `tokens/${id}`;
  try {
    await deleteDoc(doc(db, 'tokens', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncSeatConfigToCloud(
  restId: string,
  tables: Record<string, WalkSeatOverride>
): Promise<void> {
  const path = `seatConfigs/${restId}`;
  try {
    await setDoc(doc(db, 'seatConfigs', restId), cleanPayload({ restId, tables }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSeatConfigFromCloud(restId: string): Promise<void> {
  const path = `seatConfigs/${restId}`;
  try {
    await deleteDoc(doc(db, 'seatConfigs', restId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllCloudData(): Promise<void> {
  const cols = ['restaurants', 'deals', 'reviews', 'tokens', 'seatConfigs'];
  for (const colName of cols) {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(200)));
      await Promise.all(snap.docs.map((d) => deleteDoc(doc(db, colName, d.id))));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, colName);
    }
  }
}

export function listenToCloudData(callbacks: {
  onRestaurants: (rests: Restaurant[]) => void;
  onDeals: (deals: Deal[]) => void;
  onReviews: (revs: Review[]) => void;
  onTokens: (tokens: TokenRecord[]) => void;
  onSeatConfigs: (configs: { restId: string; tables: Record<string, WalkSeatOverride> }[]) => void;
}): () => void {
  const unsubs: (() => void)[] = [];

  try {
    const qRests = query(collection(db, 'restaurants'), limit(100));
    unsubs.push(
      onSnapshot(
        qRests,
        (snapshot) => {
          const rests: Restaurant[] = [];
          snapshot.forEach((d) => rests.push(d.data() as Restaurant));
          callbacks.onRestaurants(rests);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'restaurants')
      )
    );
  } catch (err) {
    console.warn('Restaurants listener setup issue:', err);
  }

  try {
    const qDeals = query(collection(db, 'deals'), limit(150));
    unsubs.push(
      onSnapshot(
        qDeals,
        (snapshot) => {
          const deals: Deal[] = [];
          snapshot.forEach((d) => deals.push(d.data() as Deal));
          callbacks.onDeals(deals);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'deals')
      )
    );
  } catch (err) {
    console.warn('Deals listener setup issue:', err);
  }

  try {
    const qRevs = query(collection(db, 'reviews'), limit(200));
    unsubs.push(
      onSnapshot(
        qRevs,
        (snapshot) => {
          const revs: Review[] = [];
          snapshot.forEach((d) => revs.push(d.data() as Review));
          callbacks.onReviews(revs);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
      )
    );
  } catch (err) {
    console.warn('Reviews listener setup issue:', err);
  }

  try {
    const qTokens = query(collection(db, 'tokens'), limit(200));
    unsubs.push(
      onSnapshot(
        qTokens,
        (snapshot) => {
          const tokens: TokenRecord[] = [];
          snapshot.forEach((d) => tokens.push(d.data() as TokenRecord));
          callbacks.onTokens(tokens);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'tokens')
      )
    );
  } catch (err) {
    console.warn('Tokens listener setup issue:', err);
  }

  try {
    const qSeats = query(collection(db, 'seatConfigs'), limit(100));
    unsubs.push(
      onSnapshot(
        qSeats,
        (snapshot) => {
          const configs: { restId: string; tables: Record<string, WalkSeatOverride> }[] = [];
          snapshot.forEach((d) => configs.push(d.data() as { restId: string; tables: Record<string, WalkSeatOverride> }));
          callbacks.onSeatConfigs(configs);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'seatConfigs')
      )
    );
  } catch (err) {
    console.warn('SeatConfigs listener setup issue:', err);
  }

  return () => unsubs.forEach((u) => u());
}
