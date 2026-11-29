import { relations } from 'drizzle-orm';
import {
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  role: text('role').notNull().default('customer'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const storeProducts = pgTable('store_products', {
  id: text('id').primaryKey(),
  sku: text('sku').notNull().unique(),
  nameEn: text('name_en').notNull(),
  nameBn: text('name_bn').notNull(),
  brand: text('brand').notNull().default(''),
  category: text('category').notNull(),
  unit: text('unit').notNull(),
  mrp: doublePrecision('mrp').notNull(),
  salePrice: doublePrecision('sale_price').notNull(),
  purchaseCost: doublePrecision('purchase_cost').notNull().default(0),
  wholesalePrice: doublePrecision('wholesale_price').notNull().default(0),
  stock: integer('stock').notNull().default(0),
  lowStockThreshold: integer('low_stock_threshold').notNull().default(5),
  expiryDate: text('expiry_date').notNull().default(''),
  updatedByUid: text('updated_by_uid').references(() => users.uid),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const storeOrders = pgTable('store_orders', {
  id: text('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  userUid: text('user_uid').references(() => users.uid),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  address: text('address').notNull(),
  fulfillmentType: text('fulfillment_type').notNull().default('delivery'),
  paymentMethod: text('payment_method').notNull().default('COD'),
  status: text('status').notNull().default('Pending'),
  subtotal: doublePrecision('subtotal').notNull().default(0),
  deliveryCharge: doublePrecision('delivery_charge').notNull().default(0),
  riderTip: doublePrecision('rider_tip').notNull().default(0),
  total: doublePrecision('total').notNull().default(0),
  itemsJson: jsonb('items_json').notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const storeExpenses = pgTable('store_expenses', {
  id: text('id').primaryKey(),
  recordedByUid: text('recorded_by_uid')
    .references(() => users.uid)
    .notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  amount: doublePrecision('amount').notNull(),
  expenseDate: text('expense_date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const udharAccounts = pgTable('udhar_accounts', {
  id: text('id').primaryKey(),
  ownerUid: text('owner_uid')
    .references(() => users.uid)
    .notNull(),
  customerName: text('customer_name').notNull(),
  phone: text('phone').notNull(),
  village: text('village').notNull().default('Jathigram'),
  openingDue: doublePrecision('opening_due').notNull().default(0),
  currentDue: doublePrecision('current_due').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  orders: many(storeOrders),
  expenses: many(storeExpenses),
  udharAccounts: many(udharAccounts),
  updatedProducts: many(storeProducts),
}));

export const storeProductsRelations = relations(storeProducts, ({ one }) => ({
  updatedBy: one(users, {
    fields: [storeProducts.updatedByUid],
    references: [users.uid],
  }),
}));

export const storeOrdersRelations = relations(storeOrders, ({ one }) => ({
  user: one(users, {
    fields: [storeOrders.userUid],
    references: [users.uid],
  }),
}));

export const storeExpensesRelations = relations(storeExpenses, ({ one }) => ({
  recordedBy: one(users, {
    fields: [storeExpenses.recordedByUid],
    references: [users.uid],
  }),
}));

export const udharAccountsRelations = relations(udharAccounts, ({ one }) => ({
  owner: one(users, {
    fields: [udharAccounts.ownerUid],
    references: [users.uid],
  }),
}));
