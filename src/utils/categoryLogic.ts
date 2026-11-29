import { CategoryIconKey, Product, ProductCategoryItem } from '../types/store';

export const ALLOWED_CATEGORY_ICON_KEYS: readonly CategoryIconKey[] = [
  'wheat',
  'flame',
  'coffee',
  'cookie',
  'milk',
  'sparkles',
  'spray',
  'heart',
  'sun',
  'shopping-basket',
  'package',
  'apple',
  'utensils',
  'tag',
] as const;

export const CATEGORY_ICON_OPTIONS: {
  key: CategoryIconKey;
  labelEn: string;
  labelBn: string;
  tintClass: string;
}[] = [
  { key: 'wheat', labelEn: 'Rice & Grains', labelBn: 'চাল ও শস্য', tintClass: 'bg-amber-50 text-amber-700 border-amber-200/80' },
  { key: 'flame', labelEn: 'Oil & Masala', labelBn: 'তেল ও মশলা', tintClass: 'bg-orange-50 text-orange-700 border-orange-200/80' },
  { key: 'coffee', labelEn: 'Tea & Drinks', labelBn: 'চা ও পানীয়', tintClass: 'bg-emerald-50 text-[#15803D] border-emerald-200/80' },
  { key: 'cookie', labelEn: 'Biscuits & Snacks', labelBn: 'বিস্কুট ও স্ন্যাকস', tintClass: 'bg-yellow-50 text-amber-800 border-yellow-200/80' },
  { key: 'milk', labelEn: 'Dairy & Breakfast', labelBn: 'দুধ ও ব্রেকফাস্ট', tintClass: 'bg-sky-50 text-sky-700 border-sky-200/80' },
  { key: 'sparkles', labelEn: 'Personal Care', labelBn: 'পার্সোনাল কেয়ার', tintClass: 'bg-teal-50 text-teal-700 border-teal-200/80' },
  { key: 'spray', labelEn: 'Home & Cleaning', labelBn: 'ঘর পরিষ্কার', tintClass: 'bg-cyan-50 text-cyan-700 border-cyan-200/80' },
  { key: 'heart', labelEn: 'Baby & Health', labelBn: 'শিশু ও স্বাস্থ্য', tintClass: 'bg-rose-50 text-rose-700 border-rose-200/80' },
  { key: 'sun', labelEn: 'Pooja & Daily', labelBn: 'পূজা ও নিত্যপণ্য', tintClass: 'bg-lime-50 text-lime-800 border-lime-200/80' },
  { key: 'shopping-basket', labelEn: 'Grocery Basket', labelBn: 'মুদিখানা', tintClass: 'bg-[#F0FDF4] text-[#15803D] border-emerald-200/80' },
  { key: 'package', labelEn: 'Packaged Goods', labelBn: 'প্যাকেট পণ্য', tintClass: 'bg-slate-50 text-slate-700 border-slate-200' },
  { key: 'apple', labelEn: 'Fresh & Fruits', labelBn: 'তাজা ফল ও সবজি', tintClass: 'bg-green-50 text-green-700 border-green-200/80' },
  { key: 'utensils', labelEn: 'Kitchen & Food', labelBn: 'রান্নাঘর', tintClass: 'bg-amber-50 text-amber-800 border-amber-200/80' },
  { key: 'tag', labelEn: 'General / Offers', labelBn: 'অন্যান্য', tintClass: 'bg-[#F0FDF4] text-[#14532D] border-emerald-200/80' },
];

export function getCategoryTintClass(iconKey: CategoryIconKey): string {
  return (
    CATEGORY_ICON_OPTIONS.find((item) => item.key === iconKey)?.tintClass ||
    'bg-[#F0FDF4] text-[#15803D] border-emerald-200/80'
  );
}

const DEFAULT_UPDATED_AT = '2026-11-28T00:00:00.000Z';

export const DEFAULT_PRODUCT_CATEGORIES: ProductCategoryItem[] = [
  {
    id: 'staples-rice-dal',
    nameEn: 'Staples, Rice & Dal',
    nameBn: 'চাল, ডাল ও আটা',
    subtitleEn: 'Rice, Atta, Maida, Dal, Sugar, Salt',
    subtitleBn: 'চাল, আটা, ময়দা, ডাল, চিনি, নুন',
    iconKey: 'wheat',
    displayOrder: 1,
    enabled: true,
    updatedAt: DEFAULT_UPDATED_AT,
    synced: true,
  },
  {
    id: 'cooking-oil-ghee-masala',
    nameEn: 'Cooking Oil, Ghee & Masala',
    nameBn: 'তেল, ঘি ও মশলা',
    subtitleEn: 'Mustard Oil, Soyabean Oil, Spices, Haldi, Chili',
    subtitleBn: 'সরিষার তেল, সয়াবিন তেল, হলুদ, লঙ্কা, মশলা',
    iconKey: 'flame',
    displayOrder: 2,
    enabled: true,
    updatedAt: DEFAULT_UPDATED_AT,
    synced: true,
  },
  {
    id: 'tea-coffee-cold-drinks',
    nameEn: 'Tea, Coffee & Cold Drinks',
    nameBn: 'চা, কফি ও কোল্ড ড্রিংকস',
    subtitleEn: 'Tea Leaves, Coffee, Soft Drinks, Juices',
    subtitleBn: 'চা পাতা, কফি, ঠান্ডা পানীয়, জুস',
    iconKey: 'coffee',
    displayOrder: 3,
    enabled: true,
    updatedAt: DEFAULT_UPDATED_AT,
    synced: true,
  },
  {
    id: 'biscuits-snacks-chips',
    nameEn: 'Biscuits, Snacks & Chips',
    nameBn: 'বিস্কুট, চিপস ও স্ন্যাকস',
    subtitleEn: 'Biscuits, Namkeen, Chips, Noodles, Chocolates',
    subtitleBn: 'বিস্কুট, নমকিন, চিপস, নুডুলস, চকলেট',
    iconKey: 'cookie',
    displayOrder: 4,
    enabled: true,
    updatedAt: DEFAULT_UPDATED_AT,
    synced: true,
  },
  {
    id: 'dairy-bread-breakfast',
    nameEn: 'Dairy, Bread & Breakfast',
    nameBn: 'দুধ, পাউরুটি ও ব্রেকফাস্ট',
    subtitleEn: 'Milk, Paneer, Curd, Butter, Bread, Eggs',
    subtitleBn: 'দুধ, পনির, দই, মাখন, পাউরুটি, ডিম',
    iconKey: 'milk',
    displayOrder: 5,
    enabled: true,
    updatedAt: DEFAULT_UPDATED_AT,
    synced: true,
  },
  {
    id: 'personal-care-beauty',
    nameEn: 'Personal Care & Beauty',
    nameBn: 'পার্সোনাল কেয়ার ও সাবান',
    subtitleEn: 'Bath Soap, Shampoo, Hair Oil, Toothpaste, Face Wash',
    subtitleBn: 'সাবান, শ্যাম্পু, চুলের তেল, টুথপেস্ট, ফেসওয়াশ',
    iconKey: 'sparkles',
    displayOrder: 6,
    enabled: true,
    updatedAt: DEFAULT_UPDATED_AT,
    synced: true,
  },
  {
    id: 'home-cleaning',
    nameEn: 'Home & Cleaning',
    nameBn: 'ঘর পরিষ্কার ও ডিটারজেন্ট',
    subtitleEn: 'Detergent, Dishwash, Floor Cleaner, Mosquito Coils',
    subtitleBn: 'ডিটারজেন্ট, বাসন মাজা, ফ্লোর ক্লিনার, মশার কয়েল',
    iconKey: 'spray',
    displayOrder: 7,
    enabled: true,
    updatedAt: DEFAULT_UPDATED_AT,
    synced: true,
  },
  {
    id: 'baby-health-care',
    nameEn: 'Baby & Health Care',
    nameBn: 'শিশু ও স্বাস্থ্যসেবা',
    subtitleEn: 'Diapers, Baby Food, Antiseptic, Bandages',
    subtitleBn: 'ডায়াপার, বেবি ফুড, অ্যান্টিসেপটিক, ব্যান্ডেজ',
    iconKey: 'heart',
    displayOrder: 8,
    enabled: true,
    updatedAt: DEFAULT_UPDATED_AT,
    synced: true,
  },
  {
    id: 'pooja-daily-essentials',
    nameEn: 'Pooja & Daily Essentials',
    nameBn: 'পূজা ও নিত্যপ্রয়োজনীয়',
    subtitleEn: 'Agarbatti, Matchbox, Candles, Stationery',
    subtitleBn: 'ধূপকাঠি, দেশলাই, মোমবাতি, স্টেশনারি',
    iconKey: 'sun',
    displayOrder: 9,
    enabled: true,
    updatedAt: DEFAULT_UPDATED_AT,
    synced: true,
  },
];

export function sanitizeCategoryId(raw: string): string {
  const slug = String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (slug.length >= 2) return slug;
  return `cat-${Date.now().toString(36)}`;
}

export function isValidCategoryIconKey(value: unknown): value is CategoryIconKey {
  return (
    typeof value === 'string' &&
    (ALLOWED_CATEGORY_ICON_KEYS as readonly string[]).includes(value)
  );
}

export function sortProductCategories(categories: ProductCategoryItem[]): ProductCategoryItem[] {
  return [...categories].sort((a, b) => {
    const orderDiff = (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0);
    if (orderDiff !== 0) return orderDiff;
    return a.nameEn.localeCompare(b.nameEn);
  });
}

export function getActiveProductCategories(
  categories: ProductCategoryItem[]
): ProductCategoryItem[] {
  return sortProductCategories(categories).filter((c) => c.enabled);
}

/**
 * Automatically maps legacy or loosely named product categories (e.g. 'Staples & Grains',
 * 'Biscuits & Snacks', 'Tea & Beverages', 'Personal Care') into the current organized categories.
 */
export function resolveProductCategoryName(
  product: Pick<Product, 'category' | 'nameEn' | 'nameBn'>,
  categories: ProductCategoryItem[] = DEFAULT_PRODUCT_CATEGORIES
): string {
  const rawCat = String(product.category || '').trim();
  const sorted = sortProductCategories(categories);

  // 1. Direct match by nameEn or id (case-insensitive)
  const direct = sorted.find(
    (c) =>
      c.nameEn.toLowerCase() === rawCat.toLowerCase() ||
      c.id.toLowerCase() === rawCat.toLowerCase() ||
      c.nameBn.trim() === rawCat
  );
  if (direct) return direct.nameEn;

  const combinedText = `${rawCat} ${product.nameEn || ''} ${product.nameBn || ''}`.toLowerCase();

  const findById = (id: string): string | null => {
    const hit = sorted.find((c) => c.id === id);
    return hit ? hit.nameEn : null;
  };

  // 2. Smart legacy & keyword mapping
  if (
    /\b(oil|ghee|masala|spice|haldi|turmeric|chili|chilli|jeera|mustard|soyabean|soybean)\b/.test(
      combinedText
    ) ||
    /তেল|ঘি|মশলা|হলুদ|লঙ্কা/.test(combinedText)
  ) {
    const match = findById('cooking-oil-ghee-masala');
    if (match) return match;
  }

  if (
    rawCat.toLowerCase() === 'staples & grains' ||
    /\b(rice|atta|maida|dal|lentil|sugar|salt|flour|suji|besan|grain)\b/.test(combinedText) ||
    /চাল|ডাল|আটা|ময়দা|চিনি|নুন/.test(combinedText)
  ) {
    const match = findById('staples-rice-dal');
    if (match) return match;
  }

  if (
    rawCat.toLowerCase() === 'tea & beverages' ||
    /\b(tea|coffee|cold drink|soft drink|juice|cola|sprite|thums|pepsi|beverage|soda)\b/.test(
      combinedText
    ) ||
    /চা|কফি|কোল্ড ড্রিংকস|পানীয়|জুস/.test(combinedText)
  ) {
    const match = findById('tea-coffee-cold-drinks');
    if (match) return match;
  }

  if (
    rawCat.toLowerCase() === 'biscuits & snacks' ||
    /\b(biscuit|parle|marie|chip|chips|snack|namkeen|noodle|maggi|chocolate|cake|bhujia)\b/.test(
      combinedText
    ) ||
    /বিস্কুট|চিপস|স্ন্যাকস|চানাচুর|নুডুলস/.test(combinedText)
  ) {
    const match = findById('biscuits-snacks-chips');
    if (match) return match;
  }

  if (
    /\b(milk|paneer|curd|dahi|butter|bread|egg|eggs|cheese|oats|cornflakes|dairy|breakfast)\b/.test(
      combinedText
    ) ||
    /দুধ|পনির|দই|মাখন|পাউরুটি|ডিম/.test(combinedText)
  ) {
    const match = findById('dairy-bread-breakfast');
    if (match) return match;
  }

  if (
    rawCat.toLowerCase() === 'personal care' ||
    /\b(soap|shampoo|hair oil|toothpaste|brush|face wash|cream|lotion|talc|deo|beauty)\b/.test(
      combinedText
    ) ||
    /সাবান|শ্যাম্পু|টুথপেস্ট|ফেসওয়াশ/.test(combinedText)
  ) {
    const match = findById('personal-care-beauty');
    if (match) return match;
  }

  if (
    /\b(detergent|surf|tide|rin|vim|dishwash|floor cleaner|harpic|lizol|mosquito|coil|good knight|clean)\b/.test(
      combinedText
    ) ||
    /ডিটারজেন্ট|ফ্লোর ক্লিনার|মশার কয়েল/.test(combinedText)
  ) {
    const match = findById('home-cleaning');
    if (match) return match;
  }

  if (
    /\b(diaper|pampers|mamy|cerelac|baby|antiseptic|bandage|savlon|dettol liquid|ors|health)\b/.test(
      combinedText
    ) ||
    /ডায়াপার|বেবি|অ্যান্টিসেপটিক|ব্যান্ডেজ|শিশু/.test(combinedText)
  ) {
    const match = findById('baby-health-care');
    if (match) return match;
  }

  if (
    /\b(agarbatti|incense|matchbox|candle|pooja|puja|camphor|karpoor|stationery|pen|notebook)\b/.test(
      combinedText
    ) ||
    /ধূপকাঠি|দেশলাই|মোমবাতি|পূজা/.test(combinedText)
  ) {
    const match = findById('pooja-daily-essentials');
    if (match) return match;
  }

  return rawCat || sorted[0]?.nameEn || 'Staples, Rice & Dal';
}

export function doesProductMatchCategory(
  product: Pick<Product, 'category' | 'nameEn' | 'nameBn'>,
  selectedCategory: string,
  categories: ProductCategoryItem[] = DEFAULT_PRODUCT_CATEGORIES
): boolean {
  const target = String(selectedCategory || 'All').trim();
  if (!target || target === 'All') return true;

  // Match target against either category id or nameEn
  const targetCat = categories.find(
    (c) =>
      c.nameEn.toLowerCase() === target.toLowerCase() ||
      c.id.toLowerCase() === target.toLowerCase()
  );
  const resolvedProductCat = resolveProductCategoryName(product, categories);
  if (targetCat) {
    return resolvedProductCat.toLowerCase() === targetCat.nameEn.toLowerCase();
  }
  return (
    resolvedProductCat.toLowerCase() === target.toLowerCase() ||
    String(product.category || '').trim().toLowerCase() === target.toLowerCase()
  );
}

export function countProductsByCategory(
  products: Pick<Product, 'category' | 'nameEn' | 'nameBn'>[],
  categories: ProductCategoryItem[] = DEFAULT_PRODUCT_CATEGORIES
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const cat of categories) {
    counts[cat.id] = 0;
    counts[cat.nameEn] = 0;
  }
  for (const prod of products) {
    const resolvedName = resolveProductCategoryName(prod, categories);
    const matched = categories.find(
      (c) => c.nameEn.toLowerCase() === resolvedName.toLowerCase()
    );
    if (matched) {
      counts[matched.id] = (counts[matched.id] || 0) + 1;
      counts[matched.nameEn] = (counts[matched.nameEn] || 0) + 1;
    } else if (resolvedName) {
      counts[resolvedName] = (counts[resolvedName] || 0) + 1;
    }
  }
  return counts;
}

export interface ProductCategoryValidationInput {
  nameEn: string;
  nameBn: string;
  subtitleEn?: string;
  subtitleBn?: string;
  iconKey: CategoryIconKey;
  imageUrl?: string;
  displayOrder: number;
  enabled: boolean;
}

export function validateProductCategoryInput(
  input: ProductCategoryValidationInput
): { valid: boolean; errorEn?: string; errorBn?: string } {
  const nameEn = String(input.nameEn || '').trim();
  const nameBn = String(input.nameBn || '').trim();
  if (nameEn.length < 2 || nameEn.length > 80) {
    return {
      valid: false,
      errorEn: 'English category name must be between 2 and 80 characters.',
      errorBn: 'ক্যাটাগরির ইংরেজি নাম ২ থেকে ৮০ অক্ষরের মধ্যে হতে হবে।',
    };
  }
  if (nameBn.length < 1 || nameBn.length > 100) {
    return {
      valid: false,
      errorEn: 'Bengali category name is required (max 100 characters).',
      errorBn: 'ক্যাটাগরির বাংলা নাম লেখা আবশ্যক (সর্বোচ্চ ১০০ অক্ষর)।',
    };
  }
  if (!isValidCategoryIconKey(input.iconKey)) {
    return {
      valid: false,
      errorEn: 'Please select a valid category icon.',
      errorBn: 'অনুগ্রহ করে সঠিক একটি আইকন বেছে নিন।',
    };
  }
  const order = Number(input.displayOrder);
  if (!Number.isFinite(order) || order < 0 || order > 9999) {
    return {
      valid: false,
      errorEn: 'Display order must be a number between 0 and 9999.',
      errorBn: 'ডিসপ্লে অর্ডার ০ থেকে ৯৯৯৯-এর মধ্যে হতে হবে।',
    };
  }
  if (input.imageUrl && input.imageUrl.length > 250000) {
    return {
      valid: false,
      errorEn: 'Uploaded thumbnail image is too large. Please pick a smaller image.',
      errorBn: 'আপলোড করা ছবিটি অনেক বড়। অনুগ্রহ করে ছোট ছবি নির্বাচন করুন।',
    };
  }
  return { valid: true };
}

export function reorderCategories(
  categories: ProductCategoryItem[],
  categoryId: string,
  direction: 'up' | 'down'
): ProductCategoryItem[] {
  const sorted = sortProductCategories(categories);
  const idx = sorted.findIndex((c) => c.id === categoryId);
  if (idx < 0) return sorted;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= sorted.length) return sorted;

  const next = [...sorted];
  const temp = next[idx];
  next[idx] = next[swapIdx];
  next[swapIdx] = temp;

  const nowIso = new Date().toISOString();
  return next.map((cat, index) => ({
    ...cat,
    displayOrder: index + 1,
    updatedAt: cat.id === categoryId || cat.id === temp.id || index === idx || index === swapIdx ? nowIso : cat.updatedAt,
  }));
}

export function buildFirestoreProductCategoryPayload(
  cat: ProductCategoryItem
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: sanitizeCategoryId(cat.id),
    nameEn: String(cat.nameEn || '').trim().slice(0, 80),
    nameBn: String(cat.nameBn || '').trim().slice(0, 100),
    iconKey: isValidCategoryIconKey(cat.iconKey) ? cat.iconKey : 'shopping-basket',
    displayOrder: Math.min(9999, Math.max(0, Math.round(Number(cat.displayOrder) || 0))),
    enabled: Boolean(cat.enabled),
    updatedAt: (cat.updatedAt || new Date().toISOString()).slice(0, 64),
  };
  const subEn = String(cat.subtitleEn || '').trim().slice(0, 160);
  if (subEn) payload.subtitleEn = subEn;
  const subBn = String(cat.subtitleBn || '').trim().slice(0, 200);
  if (subBn) payload.subtitleBn = subBn;
  const img = String(cat.imageUrl || '').trim();
  if (img && img.length <= 250000) payload.imageUrl = img;
  return payload;
}

export function mapFirestoreDocToProductCategory(
  docId: string,
  data: Record<string, unknown>
): ProductCategoryItem | null {
  const nameEn = typeof data.nameEn === 'string' ? data.nameEn.trim() : '';
  const nameBn = typeof data.nameBn === 'string' ? data.nameBn.trim() : '';
  if (!nameEn || !nameBn) return null;
  return {
    id: typeof data.id === 'string' && data.id.trim() ? data.id.trim() : docId,
    nameEn,
    nameBn,
    subtitleEn: typeof data.subtitleEn === 'string' ? data.subtitleEn : undefined,
    subtitleBn: typeof data.subtitleBn === 'string' ? data.subtitleBn : undefined,
    iconKey: isValidCategoryIconKey(data.iconKey) ? data.iconKey : 'shopping-basket',
    imageUrl: typeof data.imageUrl === 'string' && data.imageUrl.trim() ? data.imageUrl : undefined,
    displayOrder: Number.isFinite(Number(data.displayOrder)) ? Number(data.displayOrder) : 99,
    enabled: typeof data.enabled === 'boolean' ? data.enabled : true,
    updatedAt:
      typeof data.updatedAt === 'string' && data.updatedAt.trim()
        ? data.updatedAt
        : new Date().toISOString(),
    synced: true,
  };
}

export function mergeRemoteProductCategoriesWithLocal(
  local: ProductCategoryItem[],
  remote: ProductCategoryItem[]
): ProductCategoryItem[] {
  if (remote.length === 0) return sortProductCategories(local);
  const byId = new Map<string, ProductCategoryItem>();
  for (const item of local) {
    byId.set(item.id, item);
  }
  for (const rem of remote) {
    const existing = byId.get(rem.id);
    if (!existing) {
      byId.set(rem.id, { ...rem, synced: true });
    } else if (existing.synced === false && existing.updatedAt > rem.updatedAt) {
      // Preserve newer unsynced offline admin edit
      byId.set(rem.id, existing);
    } else if (rem.updatedAt >= existing.updatedAt) {
      byId.set(rem.id, { ...rem, synced: true });
    }
  }
  return sortProductCategories(Array.from(byId.values()));
}

export interface HomeCategoryShelf {
  category: ProductCategoryItem;
  products: Product[];
}

const KEY_HOME_SHELF_PRIORITY_IDS: readonly string[] = [
  'staples-rice-dal',
  'biscuits-snacks-chips',
  'tea-coffee-cold-drinks',
  'personal-care-beauty',
  'cooking-oil-ghee-masala',
  'dairy-bread-breakfast',
  'home-cleaning',
  'baby-health-care',
  'pooja-daily-essentials',
];

/**
 * Builds ordered category-wise horizontal shelves for the Home Page using active
 * store categories and smart legacy category matching. Only includes categories
 * that currently have at least one visible product.
 */
export function buildHomeCategoryShelves(
  visibleProducts: Product[],
  categories: ProductCategoryItem[] = DEFAULT_PRODUCT_CATEGORIES,
  maxShelves = 5
): HomeCategoryShelf[] {
  const active = getActiveProductCategories(categories);
  const populated: HomeCategoryShelf[] = [];

  for (const category of active) {
    const matching = visibleProducts.filter((product) =>
      doesProductMatchCategory(product, category.nameEn, categories)
    );
    if (matching.length > 0) {
      populated.push({ category, products: matching });
    }
  }

  // Sort key everyday shelves first while preserving custom admin displayOrder for ties
  const ranked = [...populated].sort((a, b) => {
    const rankA = KEY_HOME_SHELF_PRIORITY_IDS.indexOf(a.category.id);
    const rankB = KEY_HOME_SHELF_PRIORITY_IDS.indexOf(b.category.id);
    const effA = rankA === -1 ? 999 : rankA;
    const effB = rankB === -1 ? 999 : rankB;
    if (effA !== effB) return effA - effB;
    return (a.category.displayOrder || 0) - (b.category.displayOrder || 0);
  });

  return ranked.slice(0, Math.max(1, maxShelves));
}

