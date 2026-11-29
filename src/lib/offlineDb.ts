import { openDB, DBSchema, IDBPDatabase } from 'idb';
import {
  ExpenseEntry,
  Order,
  PosBill,
  Product,
  PurchaseOrder,
  RetailerAccount,
  StockMovement,
  Supplier,
  SyncQueueItem,
} from '../types/store';
import {
  SAMPLE_EXPENSES,
  SAMPLE_ORDERS,
  SAMPLE_POS_BILLS,
  SAMPLE_PRODUCTS,
  SAMPLE_RETAILERS,
  SAMPLE_STOCK_MOVEMENTS,
  SAMPLE_SUPPLIERS,
} from '../data/storeConfig';

interface ShajahanStoreDB extends DBSchema {
  products: { key: string; value: Product };
  orders: { key: string; value: Order };
  posBills: { key: string; value: PosBill };
  stockMovements: { key: string; value: StockMovement };
  suppliers: { key: string; value: Supplier };
  purchases: { key: string; value: PurchaseOrder };
  expenses: { key: string; value: ExpenseEntry };
  retailers: { key: string; value: RetailerAccount };
  syncQueue: { key: string; value: SyncQueueItem };
  meta: { key: string; value: { key: string; value: unknown } };
}

const DB_NAME = 'shajahan-mini-super-store-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<ShajahanStoreDB>> | null = null;

export function getOfflineDb(): Promise<IDBPDatabase<ShajahanStoreDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ShajahanStoreDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('products')) {
          db.createObjectStore('products', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('orders')) {
          db.createObjectStore('orders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('posBills')) {
          db.createObjectStore('posBills', { keyPath: 'billId' });
        }
        if (!db.objectStoreNames.contains('stockMovements')) {
          db.createObjectStore('stockMovements', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('suppliers')) {
          db.createObjectStore('suppliers', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('purchases')) {
          db.createObjectStore('purchases', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('expenses')) {
          db.createObjectStore('expenses', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('retailers')) {
          db.createObjectStore('retailers', { keyPath: 'uid' });
        }
        if (!db.objectStoreNames.contains('syncQueue')) {
          db.createObjectStore('syncQueue', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export interface HydratedStoreData {
  products: Product[];
  orders: Order[];
  posBills: PosBill[];
  stockMovements: StockMovement[];
  suppliers: Supplier[];
  purchases: PurchaseOrder[];
  expenses: ExpenseEntry[];
  retailers: RetailerAccount[];
  syncQueue: SyncQueueItem[];
}

export async function initializeAndLoadOfflineStore(): Promise<HydratedStoreData> {
  const db = await getOfflineDb();
  const seeded = await db.get('meta', 'seeded_v1');

  if (!seeded) {
    const tx = db.transaction(
      [
        'products',
        'orders',
        'posBills',
        'stockMovements',
        'suppliers',
        'expenses',
        'retailers',
        'meta',
      ],
      'readwrite'
    );
    for (const p of SAMPLE_PRODUCTS) await tx.objectStore('products').put(p);
    for (const o of SAMPLE_ORDERS) await tx.objectStore('orders').put(o);
    for (const b of SAMPLE_POS_BILLS) await tx.objectStore('posBills').put(b);
    for (const m of SAMPLE_STOCK_MOVEMENTS) await tx.objectStore('stockMovements').put(m);
    for (const s of SAMPLE_SUPPLIERS) await tx.objectStore('suppliers').put(s);
    for (const e of SAMPLE_EXPENSES) await tx.objectStore('expenses').put(e);
    for (const r of SAMPLE_RETAILERS) await tx.objectStore('retailers').put(r);
    await tx.objectStore('meta').put({ key: 'seeded_v1', value: true });
    await tx.done;
  }

  const [
    products,
    orders,
    posBills,
    stockMovements,
    suppliers,
    purchases,
    expenses,
    retailers,
    syncQueue,
  ] = await Promise.all([
    db.getAll('products'),
    db.getAll('orders'),
    db.getAll('posBills'),
    db.getAll('stockMovements'),
    db.getAll('suppliers'),
    db.getAll('purchases'),
    db.getAll('expenses'),
    db.getAll('retailers'),
    db.getAll('syncQueue'),
  ]);

  return {
    products,
    orders: orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    posBills: posBills.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    stockMovements: stockMovements.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    suppliers,
    purchases: purchases.sort((a, b) => b.date.localeCompare(a.date)),
    expenses: expenses.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    retailers,
    syncQueue,
  };
}

export async function dbPutProduct(product: Product) {
  const db = await getOfflineDb();
  await db.put('products', product);
}

export async function dbDeleteProduct(productId: string) {
  const db = await getOfflineDb();
  await db.delete('products', productId);
}

export async function dbPutOrder(order: Order) {
  const db = await getOfflineDb();
  await db.put('orders', order);
}


export async function dbPutPosBill(bill: PosBill) {
  const db = await getOfflineDb();
  await db.put('posBills', bill);
}

export async function dbPutStockMovement(movement: StockMovement) {
  const db = await getOfflineDb();
  await db.put('stockMovements', movement);
}

export async function dbPutSupplier(supplier: Supplier) {
  const db = await getOfflineDb();
  await db.put('suppliers', supplier);
}

export async function dbPutPurchase(purchase: PurchaseOrder) {
  const db = await getOfflineDb();
  await db.put('purchases', purchase);
}

export async function dbPutExpense(expense: ExpenseEntry) {
  const db = await getOfflineDb();
  await db.put('expenses', expense);
}

export async function dbPutRetailer(retailer: RetailerAccount) {
  const db = await getOfflineDb();
  await db.put('retailers', retailer);
}

export async function dbEnqueueSync(item: SyncQueueItem) {
  const db = await getOfflineDb();
  await db.put('syncQueue', item);
}

export async function dbRemoveSync(id: string) {
  const db = await getOfflineDb();
  await db.delete('syncQueue', id);
}

export async function dbGetAllSyncQueue(): Promise<SyncQueueItem[]> {
  const db = await getOfflineDb();
  return db.getAll('syncQueue');
}

export async function dbGetMeta<T>(key: string): Promise<T | null> {
  const db = await getOfflineDb();
  const record = await db.get('meta', key);
  return record ? (record.value as T) : null;
}

export async function dbSetMeta<T>(key: string, value: T): Promise<void> {
  const db = await getOfflineDb();
  await db.put('meta', { key, value });
}

