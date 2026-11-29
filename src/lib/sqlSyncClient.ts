import { ExpenseEntry, Order, Product, UdharCustomer } from '../types/store';
import { auth } from './firebase';

/**
 * Retrieves the current Firebase Auth ID token directly in memory (never stored in localStorage).
 */
async function getBearerToken(): Promise<string | null> {
  const currentUser = auth?.currentUser;
  if (!currentUser) return null;
  try {
    return await currentUser.getIdToken();
  } catch {
    return null;
  }
}

async function authedJsonRequest(
  path: string,
  method: 'GET' | 'POST',
  body?: unknown
): Promise<boolean> {
  const token = await getBearerToken();
  if (!token) return false;

  try {
    const res = await fetch(path, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncCurrentUserToCloudSql(): Promise<boolean> {
  return authedJsonRequest('/api/sql/me', 'GET');
}

export async function syncOrderToCloudSql(order: Order): Promise<boolean> {
  return authedJsonRequest('/api/sql/orders', 'POST', {
    id: order.id,
    orderCode: order.orderCode,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    address: order.address,
    fulfillmentType: order.fulfillmentType || 'delivery',
    paymentMethod: order.paymentMethod,
    status: order.status,
    subtotal: order.subtotal,
    deliveryCharge: order.deliveryCharge,
    riderTip: order.riderTip || 0,
    total: order.total,
    items: order.items,
  });
}

export async function syncProductToCloudSql(product: Product): Promise<boolean> {
  return authedJsonRequest('/api/sql/products', 'POST', {
    id: product.id,
    sku: product.sku,
    nameEn: product.nameEn,
    nameBn: product.nameBn,
    brand: product.brand,
    category: product.category,
    unit: product.unit,
    mrp: product.mrp,
    salePrice: product.salePrice,
    purchaseCost: product.purchaseCost,
    wholesalePrice: product.wholesalePrice,
    stock: product.stock,
    lowStockThreshold: product.lowStockThreshold,
    expiryDate: product.expiryDate,
  });
}

export async function syncExpenseToCloudSql(expense: ExpenseEntry): Promise<boolean> {
  return authedJsonRequest('/api/sql/expenses', 'POST', {
    id: expense.id,
    category: expense.category,
    title: expense.title,
    amount: expense.amount,
    expenseDate: expense.date,
  });
}

export async function syncUdharToCloudSql(account: UdharCustomer): Promise<boolean> {
  return authedJsonRequest('/api/sql/udhar', 'POST', {
    id: account.id,
    customerName: account.name,
    phone: account.phone,
    village: account.village,
    openingDue: account.openingDue,
    currentDue: account.currentDue,
  });
}
