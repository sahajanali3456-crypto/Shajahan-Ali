import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  LayoutGrid,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { CategoryIconKey, ProductCategoryItem } from '../../types/store';
import {
  CATEGORY_ICON_OPTIONS,
  countProductsByCategory,
  sortProductCategories,
} from '../../utils/categoryLogic';
import { CategoryIcon } from '../shared/CategoryIcon';

async function compressCategoryThumbnail(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Invalid image file'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const maxDim = 160;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || maxDim) * scale));
        const height = Math.max(1, Math.round((img.height || maxDim) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl.slice(0, 240000));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.8);
        resolve(compressed);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

interface CategoryFormState {
  id?: string;
  nameEn: string;
  nameBn: string;
  subtitleEn: string;
  subtitleBn: string;
  iconKey: CategoryIconKey;
  imageUrl: string;
  displayOrder: number;
  enabled: boolean;
}

export const CategoryManagerPanel: React.FC = () => {
  const {
    lang,
    products,
    productCategories,
    saveProductCategory,
    toggleProductCategoryEnabled,
    reorderProductCategory,
    deleteProductCategory,
    notify,
  } = useStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<CategoryFormState>({
    nameEn: '',
    nameBn: '',
    subtitleEn: '',
    subtitleBn: '',
    iconKey: 'shopping-basket',
    imageUrl: '',
    displayOrder: productCategories.length + 1,
    enabled: true,
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteFallbackName, setDeleteFallbackName] = useState<string>('');

  const sortedCategories = useMemo(
    () => sortProductCategories(productCategories),
    [productCategories]
  );

  const categoryCounts = useMemo(
    () => countProductsByCategory(products, productCategories),
    [productCategories, products]
  );

  const stats = useMemo(() => {
    const activeCount = sortedCategories.filter((c) => c.enabled).length;
    const hiddenCount = sortedCategories.length - activeCount;
    return {
      total: sortedCategories.length,
      activeCount,
      hiddenCount,
      totalProducts: products.length,
    };
  }, [products.length, sortedCategories]);

  const openCreateForm = () => {
    const nextOrder =
      sortedCategories.reduce((max, c) => Math.max(max, Number(c.displayOrder) || 0), 0) + 1;
    setForm({
      nameEn: '',
      nameBn: '',
      subtitleEn: '',
      subtitleBn: '',
      iconKey: 'shopping-basket',
      imageUrl: '',
      displayOrder: nextOrder,
      enabled: true,
    });
    setFormOpen(true);
    setConfirmDeleteId(null);
  };

  const openEditForm = (cat: ProductCategoryItem) => {
    setForm({
      id: cat.id,
      nameEn: cat.nameEn,
      nameBn: cat.nameBn,
      subtitleEn: cat.subtitleEn || '',
      subtitleBn: cat.subtitleBn || '',
      iconKey: cat.iconKey,
      imageUrl: cat.imageUrl || '',
      displayOrder: cat.displayOrder,
      enabled: cat.enabled,
    });
    setFormOpen(true);
    setConfirmDeleteId(null);
  };

  const handleImageFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify(
        lang === 'bn'
          ? 'অনুগ্রহ করে একটি সঠিক ছবি (JPG/PNG/WebP) নির্বাচন করুন।'
          : 'Please choose a valid image file (JPG, PNG, or WebP).',
        'error'
      );
      return;
    }
    try {
      const compressed = await compressCategoryThumbnail(file);
      setForm((prev) => ({ ...prev, imageUrl: compressed }));
      notify(
        lang === 'bn' ? 'ক্যাটাগরি থাম্বনেইল প্রস্তুত হয়েছে।' : 'Category thumbnail ready.',
        'success'
      );
    } catch {
      notify(
        lang === 'bn'
          ? 'ছবিটি প্রসেস করা যায়নি। অন্য একটি ছবি চেষ্টা করুন।'
          : 'Could not process image. Please try another file.',
        'error'
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmitForm = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await saveProductCategory({
        id: form.id,
        nameEn: form.nameEn,
        nameBn: form.nameBn,
        subtitleEn: form.subtitleEn || undefined,
        subtitleBn: form.subtitleBn || undefined,
        iconKey: form.iconKey,
        imageUrl: form.imageUrl || undefined,
        displayOrder: Number(form.displayOrder) || 0,
        enabled: form.enabled,
      });
      if (res.ok) {
        setFormOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const editingTarget = form.id
    ? sortedCategories.find((c) => c.id === form.id)
    : undefined;

  return (
    <div data-testid="admin-category-panel" className="space-y-6">
      {/* Header & Primary Action */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#15803D]">
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'স্টোরফ্রন্ট, অফলাইন POS ও কুইক স্টক লাইভ সিঙ্ক'
                  : 'Synced Live Across Storefront, Offline POS & Quick Stock'}
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-[#14532D]">
              {lang === 'bn' ? 'পণ্য ক্যাটাগরি ম্যানেজার' : 'Product Category Manager'}
            </h2>
            <p className="text-xs text-slate-600 max-w-2xl">
              {lang === 'bn'
                ? 'নতুন ক্যাটাগরি যোগ করুন, বাংলা ও ইংরেজি নাম পরিবর্তন করুন, আইকন বা ছবি দিন, ক্রম সাজান অথবা চালু/বন্ধ করুন। প্রতিটি পরিবর্তন সাথে সাথে সব জায়গায় আপডেট হবে।'
                : 'Add, rename, reorder, upload thumbnails, or enable/hide store categories. Changes immediately sync to Home Page, All Products, Offline POS, Add/Edit Product, and Quick Stock.'}
            </p>
          </div>

          <button
            type="button"
            data-testid="admin-add-category-btn"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'bn' ? 'নতুন ক্যাটাগরি যোগ করুন' : 'Add Category'}</span>
          </button>
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200/80 p-3.5">
            <div className="text-[11px] font-semibold text-slate-600">
              {lang === 'bn' ? 'মোট ক্যাটাগরি' : 'Total Categories'}
            </div>
            <div
              data-testid="admin-cat-total-count"
              className="text-2xl font-extrabold font-mono tabular-nums text-[#14532D] mt-0.5"
            >
              {stats.total}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-3.5">
            <div className="text-[11px] font-semibold text-slate-600">
              {lang === 'bn' ? 'স্টোরফ্রন্টে সক্রিয়' : 'Active on Storefront'}
            </div>
            <div
              data-testid="admin-cat-active-count"
              className="text-2xl font-extrabold font-mono tabular-nums text-[#15803D] mt-0.5"
            >
              {stats.activeCount}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-3.5">
            <div className="text-[11px] font-semibold text-slate-600">
              {lang === 'bn' ? 'লুকানো / নিষ্ক্রিয়' : 'Hidden / Disabled'}
            </div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-700 mt-0.5">
              {stats.hiddenCount}
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 p-3.5">
            <div className="text-[11px] font-semibold text-slate-600">
              {lang === 'bn' ? 'মোট তালিকাভুক্ত পণ্য' : 'Catalog Products'}
            </div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
              {stats.totalProducts}
            </div>
          </div>
        </div>
      </div>

      {/* Add / Edit Category Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmitForm}
          data-testid="admin-category-form"
          className="rounded-2xl bg-white border-2 border-[#15803D]/30 p-5 space-y-5"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-[#14532D]">
                {form.id
                  ? lang === 'bn'
                    ? 'ক্যাটাগরি এডিট করুন'
                    : 'Edit Category'
                  : lang === 'bn'
                    ? 'নতুন ক্যাটাগরি তৈরি করুন'
                    : 'Create New Category'}
              </h3>
              {editingTarget && (
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {lang === 'bn'
                    ? 'ইংরেজি নাম পরিবর্তন করলে এই ক্যাটাগরির সব পণ্য স্বয়ংক্রিয়ভাবে নতুন নামে আপডেট হবে।'
                    : 'Renaming this category automatically migrates all matching products so nothing is orphaned.'}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close category form"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1.5">
              <span className="font-bold text-slate-700">
                {lang === 'bn' ? 'ইংরেজি নাম *' : 'Category Name (English) *'}
              </span>
              <input
                type="text"
                required
                data-testid="cat-name-en-input"
                value={form.nameEn}
                onChange={(e) => setForm((prev) => ({ ...prev, nameEn: e.target.value }))}
                placeholder="e.g. Frozen & Ice Cream"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </label>

            <label className="space-y-1.5">
              <span className="font-bold text-slate-700">
                {lang === 'bn' ? 'বাংলা নাম *' : 'Category Name (Bengali / বাংলা) *'}
              </span>
              <input
                type="text"
                required
                data-testid="cat-name-bn-input"
                value={form.nameBn}
                onChange={(e) => setForm((prev) => ({ ...prev, nameBn: e.target.value }))}
                placeholder="যেমন: আইসক্রিম ও ফ্রোজেন"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </label>

            <label className="space-y-1.5">
              <span className="font-bold text-slate-700">
                {lang === 'bn' ? 'সাবটাইটেল / পণ্যের উদাহরণ (English)' : 'Subtitle / Examples (English)'}
              </span>
              <input
                type="text"
                value={form.subtitleEn}
                onChange={(e) => setForm((prev) => ({ ...prev, subtitleEn: e.target.value }))}
                placeholder="e.g. Ice Cream, Frozen Peas, Kulfi"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </label>

            <label className="space-y-1.5">
              <span className="font-bold text-slate-700">
                {lang === 'bn' ? 'সাবটাইটেল / উদাহরণ (বাংলা)' : 'Subtitle / Examples (Bengali)'}
              </span>
              <input
                type="text"
                value={form.subtitleBn}
                onChange={(e) => setForm((prev) => ({ ...prev, subtitleBn: e.target.value }))}
                placeholder="যেমন: আইসক্রিম, কুলফি, মটরশুঁটি"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </label>

            <label className="space-y-1.5">
              <span className="font-bold text-slate-700">
                {lang === 'bn' ? 'ডিসপ্লে অর্ডার (ক্রম)' : 'Display Order'}
              </span>
              <input
                type="number"
                min={0}
                max={9999}
                data-testid="cat-order-input"
                value={form.displayOrder}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    displayOrder: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono tabular-nums text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </label>

            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => setForm((prev) => ({ ...prev, enabled: e.target.checked }))}
                  className="w-4 h-4 accent-[#15803D] rounded"
                />
                <span className="font-bold text-slate-800">
                  {lang === 'bn'
                    ? 'হোম পেজ, প্রোডাক্ট পেজ ও POS-এ দেখান (সক্রিয়)'
                    : 'Show on Home Page, All Products & Offline POS (Enabled)'}
                </span>
              </label>
            </div>
          </div>

          {/* Thumbnail Upload + Preview */}
          <div className="rounded-xl bg-[#F0FDF4]/60 border border-emerald-200/70 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CategoryIcon
                iconKey={form.iconKey}
                imageUrl={form.imageUrl || undefined}
                alt={form.nameEn || 'Preview'}
                size="lg"
              />
              <div>
                <div className="text-xs font-bold text-[#14532D]">
                  {lang === 'bn' ? 'ক্যাটাগরি আইকন / থাম্বনেইল প্রিভিউ' : 'Category Icon / Thumbnail Preview'}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {lang === 'bn'
                    ? 'নিচ থেকে আইকন বেছে নিন অথবা নিজস্ব ছবি আপলোড করুন (স্বয়ংক্রিয়ভাবে রিসাইজ হবে)।'
                    : 'Choose a clean icon below or upload a custom photo thumbnail (auto-compressed for fast offline loading).'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                data-testid="cat-image-upload"
                onChange={handleImageFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-50 transition-colors whitespace-nowrap"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#15803D]" />
                <span>{lang === 'bn' ? 'ছবি আপলোড' : 'Upload Image'}</span>
              </button>
              {form.imageUrl && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, imageUrl: '' }))}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'ছবি সরান' : 'Remove Photo'}</span>
                </button>
              )}
            </div>
          </div>

          {/* 14-Icon Visual Picker */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-700">
              {lang === 'bn' ? 'আইকন নির্বাচন করুন' : 'Choose Category Icon'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {CATEGORY_ICON_OPTIONS.map((opt) => {
                const selected = form.iconKey === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    data-testid={`cat-icon-opt-${opt.key}`}
                    onClick={() => setForm((prev) => ({ ...prev, iconKey: opt.key }))}
                    className={`rounded-xl border p-2.5 flex flex-col items-center gap-1.5 text-center transition-colors ${
                      selected
                        ? 'border-[#15803D] bg-[#F0FDF4] text-[#14532D]'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
                    }`}
                  >
                    <CategoryIcon iconKey={opt.key} size="sm" />
                    <span className="text-[11px] font-semibold leading-tight line-clamp-1">
                      {lang === 'bn' ? opt.labelBn : opt.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              {lang === 'bn' ? 'বাতিল করুন' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              data-testid="cat-save-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-5 py-2 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>
                {saving
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : form.id
                    ? lang === 'bn'
                      ? 'পরিবর্তন সংরক্ষণ করুন'
                      : 'Save Changes'
                    : lang === 'bn'
                      ? 'ক্যাটাগরি যোগ করুন'
                      : 'Save Category'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Ordered Categories List */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold text-slate-900">
            {lang === 'bn'
              ? `সব স্টোর ক্যাটাগরি (${sortedCategories.length})`
              : `All Store Categories (${sortedCategories.length})`}
          </h3>
          <span className="text-[11px] font-medium text-slate-500">
            {lang === 'bn'
              ? 'উপরে/নিচে তীর দিয়ে ক্রম পরিবর্তন করুন'
              : 'Use arrows to reorder storefront & POS display'}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {sortedCategories.map((cat, idx) => {
            const count = categoryCounts[cat.id] ?? categoryCounts[cat.nameEn] ?? 0;
            const isDeleting = confirmDeleteId === cat.id;
            const fallbackOptions = sortedCategories.filter((other) => other.id !== cat.id);

            return (
              <div
                key={cat.id}
                data-testid={`cat-row-${cat.id}`}
                className={`p-4 transition-colors ${
                  cat.enabled ? 'bg-white' : 'bg-slate-50/80'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <span className="text-xs font-mono tabular-nums font-bold text-slate-400 w-6 text-center shrink-0">
                      #{idx + 1}
                    </span>
                    <CategoryIcon
                      iconKey={cat.iconKey}
                      imageUrl={cat.imageUrl}
                      alt={cat.nameEn}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span
                          className={`text-sm font-bold ${
                            cat.enabled ? 'text-slate-900' : 'text-slate-500 line-through'
                          }`}
                        >
                          {cat.nameEn}
                        </span>
                        <span className="text-xs font-semibold text-slate-600">
                          ({cat.nameBn})
                        </span>
                      </div>
                      {(cat.subtitleEn || cat.subtitleBn) && (
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {lang === 'bn'
                            ? cat.subtitleBn || cat.subtitleEn
                            : cat.subtitleEn || cat.subtitleBn}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-[11px]">
                        <span className="font-mono tabular-nums font-bold text-[#15803D]">
                          {lang === 'bn'
                            ? `${count} টি পণ্য`
                            : `${count} ${count === 1 ? 'Item' : 'Items'}`}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span
                          data-testid={`cat-status-${cat.id}`}
                          className={`font-bold ${
                            cat.enabled ? 'text-[#15803D]' : 'text-amber-700'
                          }`}
                        >
                          {cat.enabled
                            ? lang === 'bn'
                              ? 'সক্রিয়'
                              : 'Active'
                            : lang === 'bn'
                              ? 'লুকানো'
                              : 'Hidden'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Row Action Controls */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-9 sm:pl-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      data-testid={`cat-move-up-${cat.id}`}
                      aria-label={`Move ${cat.nameEn} up`}
                      onClick={() => void reorderProductCategory(cat.id, 'up')}
                      className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:border-[#15803D] hover:text-[#15803D] disabled:opacity-35"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sortedCategories.length - 1}
                      data-testid={`cat-move-down-${cat.id}`}
                      aria-label={`Move ${cat.nameEn} down`}
                      onClick={() => void reorderProductCategory(cat.id, 'down')}
                      className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:border-[#15803D] hover:text-[#15803D] disabled:opacity-35"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      data-testid={`cat-toggle-${cat.id}`}
                      onClick={() => void toggleProductCategoryEnabled(cat.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                        cat.enabled
                          ? 'border-emerald-200 bg-[#F0FDF4] text-[#14532D] hover:bg-emerald-100'
                          : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      {cat.enabled ? (
                        <>
                          <Eye className="w-3.5 h-3.5 text-[#15803D]" />
                          <span>{lang === 'bn' ? 'চালু' : 'Active'}</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'লুকানো' : 'Hidden'}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid={`cat-edit-${cat.id}`}
                      onClick={() => openEditForm(cat)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#15803D] hover:text-[#14532D] whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={sortedCategories.length <= 1}
                      data-testid={`cat-delete-${cat.id}`}
                      onClick={() => {
                        setConfirmDeleteId(isDeleting ? null : cat.id);
                        setDeleteFallbackName(fallbackOptions[0]?.nameEn || '');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-[#DC2626] hover:bg-red-100 disabled:opacity-35 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'মুছুন' : 'Delete'}</span>
                    </button>
                  </div>
                </div>

                {/* Safe Inline Delete Confirmation (no window.confirm) */}
                {isDeleting && (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1.5">
                      <div className="font-bold text-red-900">
                        {lang === 'bn'
                          ? `"${cat.nameBn}" ক্যাটাগরি মুছে ফেলবেন?`
                          : `Delete "${cat.nameEn}" category?`}
                      </div>
                      {count > 0 && fallbackOptions.length > 0 && (
                        <label className="flex flex-wrap items-center gap-2 text-red-800">
                          <span>
                            {lang === 'bn'
                              ? `এর ${count}টি পণ্য এই ক্যাটাগরিতে সরানো হবে:`
                              : `Move its ${count} item(s) into:`}
                          </span>
                          <select
                            value={deleteFallbackName}
                            onChange={(e) => setDeleteFallbackName(e.target.value)}
                            className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
                          >
                            {fallbackOptions.map((other) => (
                              <option key={other.id} value={other.nameEn}>
                                {other.nameEn} ({other.nameBn})
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {lang === 'bn' ? 'না' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        data-testid={`cat-confirm-delete-${cat.id}`}
                        onClick={() => {
                          void deleteProductCategory(cat.id, deleteFallbackName);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded-lg bg-[#DC2626] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                      >
                        {lang === 'bn' ? 'হ্যাঁ, মুছুন' : 'Confirm Delete'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
