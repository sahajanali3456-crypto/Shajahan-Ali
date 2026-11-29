import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  storeExpenses,
  storeOrders,
  storeProducts,
  udharAccounts,
} from './schema.ts';
import type {
  ValidatedSqlExpenseInput,
  ValidatedSqlOrderInput,
  ValidatedSqlProductInput,
  ValidatedSqlUdharInput,
} from '../utils/sqlValidation.ts';

export async function listOrdersForUser(userUid: string) {
  try {
    return await db
      .select()
      .from(storeOrders)
      .where(eq(storeOrders.userUid, userUid))
      .orderBy(desc(storeOrders.createdAt))
      .limit(100);
  } catch (error) {
    console.error('Database query failed in listOrdersForUser:', error);
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function listAllOrders() {
  try {
    return await db
      .select()
      .from(storeOrders)
      .orderBy(desc(storeOrders.createdAt))
      .limit(200);
  } catch (error) {
    console.error('Database query failed in listAllOrders:', error);
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function upsertOrder(userUid: string, input: ValidatedSqlOrderInput) {
  try {
    const rows = await db
      .insert(storeOrders)
      .values({
        id: input.id,
        orderCode: input.orderCode,
        userUid,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        address: input.address,
        fulfillmentType: input.fulfillmentType,
        paymentMethod: input.paymentMethod,
        status: input.status,
        subtotal: input.subtotal,
        deliveryCharge: input.deliveryCharge,
        riderTip: input.riderTip,
        total: input.total,
        itemsJson: input.itemsJson,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: storeOrders.id,
        set: {
          status: input.status,
          address: input.address,
          paymentMethod: input.paymentMethod,
          subtotal: input.subtotal,
          deliveryCharge: input.deliveryCharge,
          riderTip: input.riderTip,
          total: input.total,
          itemsJson: input.itemsJson,
          updatedAt: new Date(),
        },
      })
      .returning();

    return rows[0];
  } catch (error) {
    console.error('Database query failed in upsertOrder:', error);
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function listProducts() {
  try {
    return await db
      .select()
      .from(storeProducts)
      .orderBy(desc(storeProducts.updatedAt))
      .limit(500);
  } catch (error) {
    console.error('Database query failed in listProducts:', error);
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function upsertProduct(updatedByUid: string, input: ValidatedSqlProductInput) {
  try {
    const rows = await db
      .insert(storeProducts)
      .values({
        ...input,
        updatedByUid,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: storeProducts.id,
        set: {
          sku: input.sku,
          nameEn: input.nameEn,
          nameBn: input.nameBn,
          brand: input.brand,
          category: input.category,
          unit: input.unit,
          mrp: input.mrp,
          salePrice: input.salePrice,
          purchaseCost: input.purchaseCost,
          wholesalePrice: input.wholesalePrice,
          stock: input.stock,
          lowStockThreshold: input.lowStockThreshold,
          expiryDate: input.expiryDate,
          updatedByUid,
          updatedAt: new Date(),
        },
      })
      .returning();

    return rows[0];
  } catch (error) {
    console.error('Database query failed in upsertProduct:', error);
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function listExpenses() {
  try {
    return await db
      .select()
      .from(storeExpenses)
      .orderBy(desc(storeExpenses.createdAt))
      .limit(200);
  } catch (error) {
    console.error('Database query failed in listExpenses:', error);
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function upsertExpense(recordedByUid: string, input: ValidatedSqlExpenseInput) {
  try {
    const rows = await db
      .insert(storeExpenses)
      .values({
        ...input,
        recordedByUid,
      })
      .onConflictDoUpdate({
        target: storeExpenses.id,
        set: {
          category: input.category,
          title: input.title,
          amount: input.amount,
          expenseDate: input.expenseDate,
        },
      })
      .returning();

    return rows[0];
  } catch (error) {
    console.error('Database query failed in upsertExpense:', error);
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function listUdharAccounts() {
  try {
    return await db
      .select()
      .from(udharAccounts)
      .orderBy(desc(udharAccounts.updatedAt))
      .limit(200);
  } catch (error) {
    console.error('Database query failed in listUdharAccounts:', error);
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function upsertUdharAccount(ownerUid: string, input: ValidatedSqlUdharInput) {
  try {
    const rows = await db
      .insert(udharAccounts)
      .values({
        ...input,
        ownerUid,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: udharAccounts.id,
        set: {
          customerName: input.customerName,
          phone: input.phone,
          village: input.village,
          openingDue: input.openingDue,
          currentDue: input.currentDue,
          updatedAt: new Date(),
        },
      })
      .returning();

    return rows[0];
  } catch (error) {
    console.error('Database query failed in upsertUdharAccount:', error);
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}
