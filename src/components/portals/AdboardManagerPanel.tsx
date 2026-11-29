import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  Image as ImageIcon,
  Megaphone,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ADBOARD_IMAGE_PRESETS, STORE_IMAGES } from '../../data/storeConfig';
import { AdboardActionType, AdboardBanner } from '../../types/store';
import { validateAdboardBannerInput } from '../../utils/storeLogic';
import { ProductImage } from '../shared/ProductImage';

const QUICK_BADGE_PRESETS = [
  { bn: 'আজকের স্পেশাল অফার', en: "Today's Special Offer" },
  { bn: 'নতুন স্টক এসেছে', en: 'New Stock Arrived' },
  { bn: 'হোয়াটসঅ্যাপে দ্রুত অর্ডার', en: 'Fast WhatsApp Ordering' },
  { bn: 'ফ্যামিলি কম্বো ডিল', en: 'Family Combo Deal' },
  { bn: 'দোকানের জরুরি ঘোষণা', en: 'Store Announcement' },
] as const;

async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxWidth = 960;
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const AdboardManagerPanel: React.FC = () => {
  const {
    lang,
    adboardBanners,
    saveAdboardBanner,
    toggleAdboardBanner,
    deleteAdboardBanner,
    reorderAdboardBanner,
    notify,
  } = useStore();

  const sortedBanners = useMemo(
    () => [...adboardBanners].sort((a, b) => a.priority - b.priority),
    [adboardBanners]
  );

  const activeCount = sortedBanners.filter((b) => b.active).length;

  const [editingBanner, setEditingBanner] = useState<AdboardBanner | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openNewBannerForm = () => {
    setFormError('');
    setEditingBanner({
      id: `ad-${Date.now()}`,
      badgeBn: 'আজকের স্পেশাল অফার',
      badgeEn: "Today's Special Offer",
      titleBn: '',
      titleEn: '',
      subtitleBn: '',
      subtitleEn: '',
      imageUrl: STORE_IMAGES.adboardOffer,
      ctaLabelBn: '',
      ctaLabelEn: '',
      actionType: 'offers',
      active: true,
      priority: sortedBanners.length + 1,
      updatedAt: new Date().toISOString(),
    });
    setFormOpen(true);
  };

  const openEditBannerForm = (banner: AdboardBanner) => {
    setFormError('');
    setEditingBanner({ ...banner });
    setFormOpen(true);
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingBanner) return;
    setUploadingImage(true);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      setEditingBanner({ ...editingBanner, imageUrl: compressed });
      notify(lang === 'bn' ? 'ছবি আপলোড হয়েছে' : 'Banner image uploaded', 'success');
    } catch {
      notify(lang === 'bn' ? 'ছবি লোড করতে সমস্যা হয়েছে' : 'Could not load selected image', 'error');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmitBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBanner) return;
    const check = validateAdboardBannerInput(editingBanner);
    if (!check.valid) {
      setFormError(check.error || 'Please enter a valid banner title.');
      return;
    }
    setFormError('');
    await saveAdboardBanner(editingBanner);
    setFormOpen(false);
    setEditingBanner(null);
  };

  return (
    <div className="space-y-6" data-testid="admin-adboard-panel">
      {/* Header Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#15803D]">
            <Megaphone className="w-4 h-4" />
            <span>
              {lang === 'bn' ? 'হোম পেজ ডিজিটাল অ্যাডবোর্ড কন্ট্রোল' : 'Home Page Digital Adboard Control'}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#14532D]">
            {lang === 'bn' ? 'অ্যাডবোর্ড ব্যানার ও ঘোষণা পরিচালনা' : 'Manage Store Adboard Banners'}
          </h2>
          <p className="text-xs text-slate-600">
            {lang === 'bn'
              ? `মোট ${sortedBanners.length}টি ব্যানার · বর্তমানে হোম পেজে ${activeCount}টি সক্রিয় আছে। মোবাইল থেকেই যেকোনো সময় যোগ, এডিট বা চালু/বন্ধ করুন।`
              : `${sortedBanners.length} total banner(s) · ${activeCount} currently live on the Home Adboard. Add, edit, enable/disable, or delete anytime from mobile.`}
          </p>
        </div>

        <button
          type="button"
          onClick={openNewBannerForm}
          data-testid="adboard-add-btn"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap min-h-[42px]"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'bn' ? 'নতুন ব্যানার যোগ করুন' : 'Add Adboard Banner'}</span>
        </button>
      </div>

      {/* Add / Edit Mobile-Friendly Form */}
      {formOpen && editingBanner && (
        <form
          onSubmit={handleSubmitBanner}
          data-testid="adboard-banner-form"
          className="rounded-2xl bg-white border border-emerald-300 p-5 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-base font-extrabold text-[#14532D]">
              {sortedBanners.some((b) => b.id === editingBanner.id)
                ? lang === 'bn'
                  ? 'ব্যানার সম্পাদনা করুন'
                  : 'Edit Adboard Banner'
                : lang === 'bn'
                  ? 'নতুন অ্যাডবোর্ড ব্যানার তৈরি করুন'
                  : 'Create New Adboard Banner'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingBanner(null);
                setFormError('');
              }}
              aria-label={lang === 'bn' ? 'ফর্ম বন্ধ করুন' : 'Close form'}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-[#DC2626]"
            >
              {formError}
            </div>
          )}

          {/* Quick Badge Presets */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-700">
              {lang === 'bn' ? 'দ্রুত ব্যাজ নির্বাচন (ঐচ্ছিক)' : 'Quick Badge Presets (Optional)'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_BADGE_PRESETS.map((preset) => (
                <button
                  key={preset.en}
                  type="button"
                  onClick={() =>
                    setEditingBanner({
                      ...editingBanner,
                      badgeBn: preset.bn,
                      badgeEn: preset.en,
                    })
                  }
                  className="rounded-lg border border-emerald-200 bg-[#F0FDF4] px-2.5 py-1.5 text-[11px] font-semibold text-[#14532D] hover:bg-emerald-100 transition-colors"
                >
                  {lang === 'bn' ? preset.bn : preset.en}
                </button>
              ))}
            </div>
          </div>

          {/* Badge Text (Bn / En) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                {lang === 'bn' ? 'ব্যাজ টেক্সট (বাংলা)' : 'Badge Text (Bengali)'}
              </span>
              <input
                type="text"
                maxLength={60}
                value={editingBanner.badgeBn}
                onChange={(e) => setEditingBanner({ ...editingBanner, badgeBn: e.target.value })}
                placeholder="যেমন: আজকের স্পেশাল অফার"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                {lang === 'bn' ? 'ব্যাজ টেক্সট (English)' : 'Badge Text (English)'}
              </span>
              <input
                type="text"
                maxLength={60}
                value={editingBanner.badgeEn}
                onChange={(e) => setEditingBanner({ ...editingBanner, badgeEn: e.target.value })}
                placeholder="e.g. Today's Special Offer"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
              />
            </label>
          </div>

          {/* Title (Bn / En) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                {lang === 'bn' ? 'শিরোনাম (বাংলা) *' : 'Title (Bengali) *'}
              </span>
              <input
                type="text"
                maxLength={140}
                data-testid="adboard-title-bn-input"
                value={editingBanner.titleBn}
                onChange={(e) => setEditingBanner({ ...editingBanner, titleBn: e.target.value })}
                placeholder="যেমন: রবিবারের মেগা চাল ও তেল কম্বো"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                {lang === 'bn' ? 'শিরোনাম (English)' : 'Title (English)'}
              </span>
              <input
                type="text"
                maxLength={140}
                data-testid="adboard-title-en-input"
                value={editingBanner.titleEn}
                onChange={(e) => setEditingBanner({ ...editingBanner, titleEn: e.target.value })}
                placeholder="e.g. Sunday Mega Rice & Oil Combo"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
              />
            </label>
          </div>

          {/* Subtitle (Bn / En) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                {lang === 'bn' ? 'সাবটাইটেল / বিবরণ (বাংলা)' : 'Subtitle / Description (Bengali)'}
              </span>
              <textarea
                rows={2}
                maxLength={260}
                value={editingBanner.subtitleBn}
                onChange={(e) => setEditingBanner({ ...editingBanner, subtitleBn: e.target.value })}
                placeholder="অফারের বিস্তারিত বা দোকানের ঘোষণা লিখুন..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#15803D] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                {lang === 'bn' ? 'সাবটাইটেল / বিবরণ (English)' : 'Subtitle / Description (English)'}
              </span>
              <textarea
                rows={2}
                maxLength={260}
                value={editingBanner.subtitleEn}
                onChange={(e) => setEditingBanner({ ...editingBanner, subtitleEn: e.target.value })}
                placeholder="Add offer highlights or store announcement details..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#15803D] focus:outline-none"
              />
            </label>
          </div>

          {/* Image Selection: Built-in Presets + Mobile Upload + Custom URL */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#15803D]" />
                <span>{lang === 'bn' ? 'ব্যানার ছবি নির্বাচন করুন' : 'Banner Image'}</span>
              </span>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingImage
                      ? lang === 'bn'
                        ? 'আপলোড হচ্ছে...'
                        : 'Uploading...'
                      : lang === 'bn'
                        ? 'ফোন থেকে ছবি আপলোড'
                        : 'Upload from Phone'}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
              {ADBOARD_IMAGE_PRESETS.map((preset) => {
                const selected = editingBanner.imageUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setEditingBanner({ ...editingBanner, imageUrl: preset.url })}
                    className={`relative rounded-xl overflow-hidden border-2 text-left transition-all ${
                      selected
                        ? 'border-[#15803D] ring-2 ring-[#15803D]/25'
                        : 'border-slate-200 hover:border-emerald-300'
                    }`}
                  >
                    <div className="aspect-video bg-slate-100">
                      <ProductImage
                        src={preset.url}
                        alt={preset.labelEn}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="px-1.5 py-1 text-[10px] font-semibold text-slate-700 truncate bg-white">
                      {lang === 'bn' ? preset.labelBn : preset.labelEn}
                    </div>
                    {selected && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#15803D] text-white flex items-center justify-center">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-600">
                {lang === 'bn' ? 'অথবা ছবির URL দিন' : 'Or enter custom Image URL'}
              </span>
              <input
                type="text"
                value={editingBanner.imageUrl.startsWith('data:') ? '' : editingBanner.imageUrl}
                onChange={(e) => setEditingBanner({ ...editingBanner, imageUrl: e.target.value })}
                placeholder="/src/assets/images/..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono focus:border-[#15803D] focus:outline-none"
              />
            </label>
          </div>

          {/* Action Destination & Active Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                {lang === 'bn' ? 'ব্যানারে ক্লিক করলে কোথায় যাবে?' : 'Banner Button Destination'}
              </span>
              <select
                value={editingBanner.actionType}
                onChange={(e) =>
                  setEditingBanner({
                    ...editingBanner,
                    actionType: e.target.value as AdboardActionType,
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium focus:border-[#15803D] focus:outline-none"
              >
                <option value="offers">
                  {lang === 'bn' ? 'আজকের অফার সেকশনে যান' : "Jump to Today's Offers"}
                </option>
                <option value="products">
                  {lang === 'bn' ? 'সব পণ্য পেজে যান' : 'Browse All Products'}
                </option>
                <option value="whatsapp">
                  {lang === 'bn' ? 'হোয়াটসঅ্যাপ অর্ডার চ্যাট' : 'Open WhatsApp Order Chat'}
                </option>
              </select>
            </label>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div>
                <div className="text-xs font-bold text-slate-800">
                  {lang === 'bn' ? 'হোম পেজে সক্রিয় রাখুন' : 'Active on Home Adboard'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {editingBanner.active
                    ? lang === 'bn'
                      ? 'ক্রেতারা এখন দেখতে পাবেন'
                      : 'Visible to storefront visitors'
                    : lang === 'bn'
                      ? 'লুকানো থাকবে (খসড়া)'
                      : 'Hidden from storefront'}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={editingBanner.active}
                aria-label={lang === 'bn' ? 'ব্যানার সক্রিয় টগল' : 'Toggle banner active'}
                onClick={() =>
                  setEditingBanner({ ...editingBanner, active: !editingBanner.active })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  editingBanner.active ? 'bg-[#15803D]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    editingBanner.active ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Live Mini Preview */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-600">
              {lang === 'bn' ? 'লাইভ প্রিভিউ' : 'Live Banner Preview'}
            </div>
            <div className="relative rounded-xl overflow-hidden min-h-[140px] border border-emerald-200 bg-[#0F2F1E]">
              <ProductImage
                src={editingBanner.imageUrl || STORE_IMAGES.adboardOffer}
                alt="Banner preview"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#072214]/90 via-[#0B2E1B]/75 to-transparent" />
              <div className="relative z-10 p-4 text-white space-y-1.5 max-w-md">
                {(editingBanner.badgeBn || editingBanner.badgeEn) && (
                  <span className="inline-flex items-center gap-1 rounded bg-[#EA580C] px-2 py-0.5 text-[10px] font-extrabold">
                    <Flame className="w-3 h-3" />
                    {lang === 'bn'
                      ? editingBanner.badgeBn || editingBanner.badgeEn
                      : editingBanner.badgeEn || editingBanner.badgeBn}
                  </span>
                )}
                <div className="text-base font-extrabold leading-snug">
                  {(lang === 'bn'
                    ? editingBanner.titleBn || editingBanner.titleEn
                    : editingBanner.titleEn || editingBanner.titleBn) ||
                    (lang === 'bn' ? 'এখানে ব্যানারের শিরোনাম দেখাবে' : 'Your Banner Headline Appears Here')}
                </div>
                <div className="text-xs text-emerald-100/90 line-clamp-2">
                  {(lang === 'bn'
                    ? editingBanner.subtitleBn || editingBanner.subtitleEn
                    : editingBanner.subtitleEn || editingBanner.subtitleBn) ||
                    (lang === 'bn' ? 'এখানে অফার বা ঘোষণার বিবরণ দেখাবে।' : 'Promotional subtitle or store announcement text.')}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              data-testid="adboard-save-btn"
              className="rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#14532D] transition-colors"
            >
              {lang === 'bn' ? 'ব্যানার সংরক্ষণ করুন' : 'Save Banner'}
            </button>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingBanner(null);
                setFormError('');
              }}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
          </div>
        </form>
      )}

      {/* Existing Banners List (Mobile-First Cards) */}
      <div className="space-y-3" data-testid="admin-adboard-list">
        {sortedBanners.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
            <Megaphone className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-600">
              {lang === 'bn'
                ? 'এখনো কোনো অ্যাডবোর্ড ব্যানার নেই। নতুন ব্যানার যোগ করুন।'
                : 'No adboard banners yet. Add your first promotional poster above.'}
            </p>
          </div>
        ) : (
          sortedBanners.map((banner, idx) => (
            <div
              key={banner.id}
              data-testid={`admin-banner-card-${banner.id}`}
              className={`rounded-2xl bg-white border p-4 flex flex-col sm:flex-row gap-4 transition-colors ${
                banner.active ? 'border-emerald-200' : 'border-slate-200 opacity-75'
              }`}
            >
              {/* Thumbnail */}
              <div className="sm:w-44 aspect-video rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 relative">
                <ProductImage
                  src={banner.imageUrl}
                  alt={banner.titleEn}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1.5 left-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-mono font-bold text-white">
                  #{idx + 1}
                </span>
              </div>

              {/* Details & Controls */}
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#EA580C]">
                      {lang === 'bn' ? banner.badgeBn : banner.badgeEn}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        banner.active ? 'text-[#15803D]' : 'text-slate-500'
                      }`}
                    >
                      {banner.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>
                        {banner.active
                          ? lang === 'bn'
                            ? 'সক্রিয় (হোমে দৃশ্যমান)'
                            : 'Active (Live on Home)'
                          : lang === 'bn'
                            ? 'নিষ্ক্রিয় (লুকানো)'
                            : 'Disabled (Hidden)'}
                      </span>
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                    {lang === 'bn' ? banner.titleBn : banner.titleEn}
                  </h3>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {lang === 'bn' ? banner.subtitleBn : banner.subtitleEn}
                  </p>
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  {/* Enable / Disable Toggle Switch */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={banner.active}
                      aria-label={`${banner.active ? 'Disable' : 'Enable'} ${banner.titleEn}`}
                      data-testid={`toggle-banner-${banner.id}`}
                      onClick={() => toggleAdboardBanner(banner.id, !banner.active)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        banner.active ? 'bg-[#15803D]' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                          banner.active ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <span className="text-xs font-semibold text-slate-700">
                      {banner.active
                        ? lang === 'bn'
                          ? 'চালু'
                          : 'ON'
                        : lang === 'bn'
                          ? 'বন্ধ'
                          : 'OFF'}
                    </span>
                  </div>

                  {/* Order, Edit & Delete Controls */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => reorderAdboardBanner(banner.id, 'up')}
                      aria-label={`Move ${banner.titleEn} up`}
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sortedBanners.length - 1}
                      onClick={() => reorderAdboardBanner(banner.id, 'down')}
                      aria-label={`Move ${banner.titleEn} down`}
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditBannerForm(banner)}
                      aria-label={`Edit ${banner.titleEn}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAdboardBanner(banner.id)}
                      aria-label={`Delete ${banner.titleEn}`}
                      data-testid={`delete-banner-${banner.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#DC2626] hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{lang === 'bn' ? 'মুছুন' : 'Delete'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
