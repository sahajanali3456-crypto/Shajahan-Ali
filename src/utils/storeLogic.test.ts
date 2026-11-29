import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFirestoreTrainBookingPayload,
  buildIrctcCopyPassengerText,
  buildPortalCopyBookingText,
  buildSampleTrainBookings,
  buildTicketWhatsAppUpdateUrl,
  buildTrainWhatsAppUpdateUrl,
  computeTrainBookingMetrics,
  filterCustomerTrainBookings,
  generateTicketBookingCode,
  generateTrainBookingCode,
  isValidBookingRef,
  isValidPnrNumber,
  mapFirestoreDocToTrainBooking,
  validateTicketBookingInput,
  validateTrainBookingInput,
} from './trainTicketLogic';
import {
  DEFAULT_BANKING_LEDGER_CONFIG,
  buildBankingReceiptHtml,
  buildBankingReceiptWhatsAppUrl,
  buildFirestoreBankingTxPayload,
  buildSampleBankingTransactions,
  calculateBankingLedgerBalances,
  containsAadhaarNumberPattern,
  generateBankingTxCode,
  mapFirestoreDocToBankingTx,
  validateBankingTransactionInput,
} from './miniBankingLogic';
import {
  applyUdharTransaction,
  authenticateStaffPin,
  buildDailyRevenueSeries,
  buildDeliveryPromiseText,
  buildFirestoreOrderPayload,
  buildReceiptWhatsAppUrl,
  buildStoreCalendarEvents,
  buildUdharWhatsAppReminderUrl,
  buildUpiUri,
  calculateDiscount,
  calculateDiscountPrice,
  calculateFinancialSummary,
  calculateGstBreakdown,
  calculateHaversineDistanceKm,
  calculateProfitMargin,
  canSyncQueueItemToFirestore,
  clampCartQuantity,
  computeCustomerProfileSummary,
  computeUdharSummary,
  countDeliveryActiveOrders,
  countPendingOrders,
  countPickerAssignedOrders,
  countUnreadPendingOrders,
  createDefaultStaffAccounts,
  evaluateCalculatorExpression,
  evaluateDeliveryDistance,
  evaluatePosScanResult,
  filterVisibleStorefrontProducts,
  findProductByBarcode,
  formatRowsToCsv,
  formatSavedDeliveryAddress,
  getActiveAdboardBanners,
  getAllowedPortalRolesForSession,
  getAvailableCheckoutOptions,
  getDiscountCatalogSummary,
  getHomeDiscountedProducts,
  getInitials,
  getNextSlideIndex,
  getTopOfferHighlight,
  getUnreadPendingOrderIds,
  hashPin,
  isDuplicateScanWithinCooldown,
  isExpiringSoon,
  isSessionInvalidated,
  isStoreOpenAt,
  isValidFirebaseConfig,
  mapFirestoreDocToOrder,
  matchOfflineCatalogQuickSearch,
  mergeRemoteOrdersWithLocal,
  normalizeBarcode,
  normalizeDeliverySettings,
  normalizeDutyStatus,
  resolveTargetPortalRoleAfterLogin,
  selectPreferredRearCameraIndex,
  shouldPlayNewOrderSound,
  shouldTriggerHighPendingAlarm,
  sortOrdersPendingFirst,
  toBengaliDigits,
  toIstDateKey,
  validateAdboardBannerInput,
  validateDeliverySettingsInput,
  validatePinFormat,
  validateWholesaleMoq,
  verifyPin,
} from './storeLogic';
import { computeEan13CheckDigit, encodeBarcode } from './barcodeEncoder';
import {
  buildDeliveryRiderSummaries,
  buildGoogleMapsLiveUrl,
  buildPickerSummaries,
  buildRiderWhatsAppUrl,
  computeOperationsKpis,
  computeOrderPickingProgress,
  extractVillageFromAddress,
  filterPipelineOrders,
  formatRelativeUpdatedTime,
  mergeStaffWithRiderLocations,
  RIDER_TIP_PRESETS,
  sanitizeRiderTip,
} from './operationsLogic';
import {
  buildBillFileName,
  buildCustomerInvoiceModel,
  buildPdfFromJpegBytes,
} from './invoiceLogic';
import {
  buildBackupFileName,
  buildDriveListQuery,
  buildMultipartDriveUploadBody,
  buildStoreBackupJsonPayload,
  classifyDriveMimeType,
  formatFileSize,
  GOOGLE_DOCS_SCOPES,
  GOOGLE_DRIVE_SCOPES,
  GOOGLE_FORMS_SCOPES,
  GOOGLE_GMAIL_SCOPES,
  GOOGLE_SHEETS_SCOPES,
  GOOGLE_TASKS_SCOPES,
  GOOGLE_WORKSPACE_SCOPES,
  parseAndValidateStoreBackupJson,
} from './driveLogic';
import {
  buildBatchUpdateRequestsFromBlueprints,
  buildFormsDriveListQuery,
  buildFormWhatsAppShareUrl,
  extractGoogleFormId,
  getStoreFormTemplates,
  parseGoogleFormResponses,
} from './formsLogic';
import {
  buildAppendTextBatchRequests,
  buildDocsDriveListQuery,
  extractGoogleDocId,
  extractPlainTextFromGoogleDoc,
  getStoreDocTemplates,
} from './docsLogic';
import {
  DEFAULT_TOPUP_GAMES,
  SAMPLE_TOPUP_ORDERS,
  buildFirestoreTopUpOrderPayload,
  buildTopUpCustomerWhatsAppUrl,
  computePackProfit,
  computeTopUpMetrics,
  filterCustomerTopUpOrders,
  isValidUtrNumber,
  mapFirestoreDocToTopUpOrder,
  sanitizeUtrInput,
  sortTopUpOrdersPendingFirst,
  validateTopUpSubmission,
} from './gameTopUpLogic';
import {
  DEFAULT_PRODUCT_CATEGORIES,
  buildFirestoreProductCategoryPayload,
  buildHomeCategoryShelves,
  countProductsByCategory,
  doesProductMatchCategory,
  getActiveProductCategories,
  mapFirestoreDocToProductCategory,
  mergeRemoteProductCategoriesWithLocal,
  reorderCategories,
  resolveProductCategoryName,
  sanitizeCategoryId,
  validateProductCategoryInput,
} from './categoryLogic';
import {
  LABEL_MODE_OPTIONS,
  buildLabelPngFilename,
  getPrintSheetGridConfig,
} from './labelRenderer';
import {
  DEFAULT_COMMISSION_RULES,
  buildDeterministicCommissionEntryId,
  buildMemberCommissionSummaries,
  buildPayoutReceiptWhatsAppUrl,
  buildReferralWhatsAppShareUrl,
  calculateDeliveryCommission,
  calculatePickerCommission,
  calculateRetailerOrderCommission,
  computeCommissionOverview,
  computeMemberWalletSummary,
  generateMemberReferralCode,
  hasDuplicateCommissionForOrder,
  isEligibleForFirstOrderCustomerReferral,
  normalizeCommissionRules,
  resolveReferralCodeOwner,
  sanitizeReferralCode,
} from './commissionLogic';
import {
  DEFAULT_DOCUMENT_SERVICES,
  OTP_RESEND_SECONDS,
  buildDocumentAcknowledgementHtml,
  buildDocumentStatusWhatsAppUrl,
  buildDocumentWhatsAppSendDocsUrl,
  buildFirestoreDocumentApplicationPayload,
  buildLiveOtpRequestWhatsAppUrl,
  buildSampleDocumentApplications,
  buildVerificationOtpWhatsAppUrl,
  computeDocumentApplyMetrics,
  filterCustomerDocumentApplications,
  generateDocumentApplicationCode,
  generateSixDigitOtp,
  getDocumentProgressStepIndex,
  isValidLiveOtpCode,
  isValidSixDigitOtp,
  mapFirestoreDocToDocumentApplication,
  maskMobileNumber,
  sortDocumentApplicationsQueue,
  validateDocumentApplicationInput,
} from './documentApplyLogic';
import {
  buildPosSalesDashboardSummary,
  calculatePaymentCollections,
  calculateSplitPaymentAmounts,
  formatPosPaymentLabel,
  mapFirestoreDocToPosBill,
  mergeRemotePosBillsWithLocal,
  resolvePosBillPaymentAmounts,
  validateSplitPayment,
} from './posAnalyticsLogic';
import {
  buildExpiringStockAuditTaskTemplate,
  buildLowStockRestockTaskTemplate,
  buildPendingOrdersFollowupTaskTemplate,
  buildUdharCollectionTaskTemplate,
  computeTaskListStats,
  evaluateTaskDueDate,
  extractDueDateYmd,
  filterGoogleTasks,
  sortGoogleTasks,
  toGoogleTasksDueIso,
  validateTaskInput,
} from './tasksLogic';
import {
  validateSqlExpensePayload,
  validateSqlOrderPayload,
  validateSqlProductPayload,
  validateSqlUdharPayload,
} from './sqlValidation';
import {
  buildReorderWhatsAppMessage,
  buildReorderWhatsAppUrl,
  buildRestockListCsv,
  clampLowStockThreshold,
  classifyProductStockSeverity,
  computeLowStockSummary,
  computeSuggestedReorderQty,
  detectNewlyTriggeredLowStock,
  mapFirestoreDocToProduct,
  mergeRemoteProductsWithLocal,
  normalizeLowStockSettings,
  resolveEffectiveThreshold,
} from './lowStockLogic';
import {
  buildDailyStoreSummaryEmailTemplate,
  buildOrderReceiptEmailTemplate,
  buildRfc2822RawEmail,
  buildSupplierRestockEmailTemplate,
  decodeBase64Url,
  encodeBase64Url,
  encodeMimeHeader,
  extractEmailAddress,
  extractGmailBodyText,
  parseGmailMessageSummary,
  validateEmailRecipient,
} from './gmailLogic';
import {
  buildDatasetSheetRows,
  buildMasterLedgerTitle,
  buildOrdersAndSalesSheetRows,
  buildProductsSheetRows,
  buildSheetA1Range,
  parseProductsFromSheetValues,
  quoteSheetTabTitle,
} from './sheetsLogic';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPinUrl,
  computeDeliveryRadiusMeters,
  computeMapZoomForRadiusKm,
  formatCoordinatePair,
  GMP_ATTRIBUTION_IDS,
  GMP_DEFAULT_MAP_ID,
  hasConfiguredMapsApiKey,
  JATHIGRAM_FALLBACK_COORDS,
  sanitizeCoordinates,
} from './mapsLogic';
import {
  DEFAULT_DELIVERY_SETTINGS,
  DEFAULT_FEATURE_TOGGLES,
  SAMPLE_ADBOARD_BANNERS,
  SAMPLE_EXPENSES,
  SAMPLE_ORDERS,
  SAMPLE_POS_BILLS,
  SAMPLE_PRODUCTS,
} from '../data/storeConfig';

test('calculateDiscount computes accurate savings and rounded percent', () => {
  const res = calculateDiscount(360, 315);
  assert.equal(res.savings, 45);
  assert.equal(res.discountPercent, 13);
  assert.equal(res.hasDiscount, true);

  const noDisc = calculateDiscount(100, 100);
  assert.equal(noDisc.savings, 0);
  assert.equal(noDisc.discountPercent, 0);
  assert.equal(noDisc.hasDiscount, false);
});

test('clampCartQuantity enforces stock cap and handles zero stock', () => {
  assert.equal(clampCartQuantity(15, 9), 9);
  assert.equal(clampCartQuantity(3, 9), 3);
  assert.equal(clampCartQuantity(5, 0), 0);
  assert.equal(clampCartQuantity(-2, 10), 0);
});

test('buildUpiUri generates exact official SHAJAHAN MINI SUPER STORE dynamic UPI link', () => {
  const uri = buildUpiUri(583.5, 'SMS-9042');
  assert.equal(
    uri,
    'upi://pay?pa=s7152854891@slc&pn=SHAJAHAN%20MINI%20SUPER%20STORE&am=583.50&cu=INR&tn=Bill-SMS-9042'
  );
});

test('isStoreOpenAt respects 07:00 AM to 10:00 PM IST schedule', () => {
  // 04:00 UTC = 09:30 IST (Open)
  const morningUtc = new Date('2026-11-22T04:00:00Z');
  assert.equal(isStoreOpenAt(morningUtc).isOpen, true);

  // 17:00 UTC = 22:30 IST (Closed)
  const nightUtc = new Date('2026-11-22T17:00:00Z');
  assert.equal(isStoreOpenAt(nightUtc).isOpen, false);

  // 01:00 UTC = 06:30 IST (Closed)
  const earlyUtc = new Date('2026-11-22T01:00:00Z');
  assert.equal(isStoreOpenAt(earlyUtc).isOpen, false);
});

test('buildReceiptWhatsAppUrl formats itemized receipt with official store metadata', () => {
  const url = buildReceiptWhatsAppUrl({
    billNo: 'SMS-1009',
    customerName: 'Suman',
    items: [{ name: 'Parle-G', quantity: 2, unitPrice: 25 }],
    subtotal: 50,
    discount: 0,
    total: 50,
    paymentMethod: 'UPI',
  });
  const decoded = decodeURIComponent(url);
  assert.ok(decoded.includes('8001700176'));
  assert.ok(decoded.includes('sahajanali3456@gmail.com'));
  assert.ok(decoded.includes('s7152854891@slc'));
  assert.ok(decoded.includes('SMS-1009'));
});

test('calculateFinancialSummary computes gross revenue, COGS, gross profit, and net profit', () => {
  const summary = calculateFinancialSummary(SAMPLE_ORDERS, SAMPLE_POS_BILLS, SAMPLE_EXPENSES);
  assert.ok(summary.grossRevenue > 0);
  assert.equal(summary.grossProfit, Number((summary.grossRevenue - summary.cogs).toFixed(2)));
  assert.equal(
    summary.netProfit,
    Number((summary.grossProfit - summary.totalExpenses).toFixed(2))
  );
});

test('validateWholesaleMoq catches products below Minimum Order Quantity', () => {
  const result = validateWholesaleMoq(
    [
      { productId: 'prod-miniket-rice', quantity: 2 }, // MOQ 5 -> fail
      { productId: 'prod-soyabean-oil', quantity: 12 }, // MOQ 12 -> pass
    ],
    SAMPLE_PRODUCTS
  );
  assert.equal(result.valid, false);
  assert.equal(result.violations.length, 1);
  assert.equal(result.violations[0].productId, 'prod-miniket-rice');
  assert.equal(result.violations[0].requiredMoq, 5);
});

test('isExpiringSoon flags batches expiring within threshold or already expired', () => {
  const ref = new Date('2026-11-22T00:00:00Z');
  assert.equal(isExpiringSoon('2026-12-12', ref, 30).expiringSoon, true);
  assert.equal(isExpiringSoon('2026-11-10', ref, 30).expired, true);
  assert.equal(isExpiringSoon('2027-08-30', ref, 30).expiringSoon, false);
});

test('formatRowsToCsv properly escapes commas and double quotes', () => {
  const csv = formatRowsToCsv(
    ['Name', 'Location', 'Amount'],
    [['Miniket Rice, 5kg', 'Jathigram "Main"', 315]]
  );
  assert.equal(csv, 'Name,Location,Amount\n"Miniket Rice, 5kg","Jathigram ""Main""",315');
});

test('normalizeBarcode strips whitespace and scanner newline/control characters', () => {
  assert.equal(normalizeBarcode('  SMS-101\r\n '), 'SMS-101');
  assert.equal(normalizeBarcode('\t8901719110016\n'), '8901719110016');
  assert.equal(normalizeBarcode('   '), '');
});

test('findProductByBarcode matches SKU, batchNo, ID, and UPC/EAN leading-zero equivalence', () => {
  const bySku = findProductByBarcode('sms-101', SAMPLE_PRODUCTS);
  assert.equal(bySku?.id, 'prod-miniket-rice');

  const byBatch = findProductByBarcode('PRL-119', SAMPLE_PRODUCTS);
  assert.equal(byBatch?.id, 'prod-parle-g');

  const eanProducts = [
    { ...SAMPLE_PRODUCTS[0], id: 'p-ean', sku: '0890171911001' },
  ];
  const byEanNoZero = findProductByBarcode('890171911001', eanProducts);
  assert.equal(byEanNoZero?.id, 'p-ean');

  assert.equal(findProductByBarcode('UNKNOWN-9999', SAMPLE_PRODUCTS), null);
});

test('isDuplicateScanWithinCooldown blocks same barcode within window but allows different barcodes', () => {
  const last = { code: 'SMS-101', timestamp: 10_000 };
  assert.equal(isDuplicateScanWithinCooldown(last, 'sms-101', 10_800, 1500), true);
  assert.equal(isDuplicateScanWithinCooldown(last, 'SMS-101', 11_600, 1500), false);
  assert.equal(isDuplicateScanWithinCooldown(last, 'SMS-201', 10_200, 1500), false);
  assert.equal(isDuplicateScanWithinCooldown(null, 'SMS-101', 10_200, 1500), false);
});

test('evaluatePosScanResult returns added, max_stock_reached, out_of_stock, and not_found states', () => {
  const added = evaluatePosScanResult('SMS-201', SAMPLE_PRODUCTS, []);
  assert.equal(added.status, 'added');
  if (added.status === 'added') {
    assert.equal(added.product.id, 'prod-parle-g');
    assert.equal(added.nextQty, 1);
  }

  const incremented = evaluatePosScanResult('SMS-201', SAMPLE_PRODUCTS, [
    { productId: 'prod-parle-g', quantity: 2 },
  ]);
  assert.equal(incremented.status, 'added');
  if (incremented.status === 'added') {
    assert.equal(incremented.nextQty, 3);
  }

  const lowStockProducts = [
    { ...SAMPLE_PRODUCTS[0], id: 'p-zero', sku: 'ZERO-1', stock: 0 },
    { ...SAMPLE_PRODUCTS[1], id: 'p-one', sku: 'ONE-1', stock: 1 },
  ];

  const oos = evaluatePosScanResult('ZERO-1', lowStockProducts, []);
  assert.equal(oos.status, 'out_of_stock');

  const capped = evaluatePosScanResult('ONE-1', lowStockProducts, [
    { productId: 'p-one', quantity: 1 },
  ]);
  assert.equal(capped.status, 'max_stock_reached');

  const missing = evaluatePosScanResult('9998887776665', SAMPLE_PRODUCTS, []);
  assert.equal(missing.status, 'not_found');
});

test('toIstDateKey buckets UTC timestamps into Indian Standard Time (UTC+05:30) dates', () => {
  // 2026-11-22T20:00:00Z is 2026-11-23 01:30 IST
  assert.equal(toIstDateKey('2026-11-22T20:00:00Z'), '2026-11-23');
  // 2026-11-22T15:00:00Z is 2026-11-22 20:30 IST
  assert.equal(toIstDateKey('2026-11-22T15:00:00Z'), '2026-11-22');
});

test('buildDailyRevenueSeries aggregates POS + Online sales, excludes cancelled orders, and computes growth', () => {
  const ref = new Date('2026-11-23T06:00:00Z'); // 2026-11-23 11:30 IST
  const orders = [
    {
      ...SAMPLE_ORDERS[0],
      id: 'o-today',
      status: 'Delivered' as const,
      total: 500,
      items: [{ ...SAMPLE_ORDERS[0].items[0], quantity: 1, unitPrice: 500, purchaseCost: 400 }],
      createdAt: '2026-11-23T04:00:00Z', // 23 Nov IST
    },
    {
      ...SAMPLE_ORDERS[0],
      id: 'o-cancelled',
      status: 'Cancelled' as const,
      total: 999,
      createdAt: '2026-11-23T05:00:00Z',
    },
  ];
  const posBills = [
    {
      ...SAMPLE_POS_BILLS[0],
      billId: 'b-today',
      total: 700,
      costTotal: 600,
      createdAt: '2026-11-23T03:00:00Z', // 23 Nov IST
    },
    {
      ...SAMPLE_POS_BILLS[0],
      billId: 'b-yest',
      total: 800,
      costTotal: 650,
      createdAt: '2026-11-22T05:00:00Z', // 22 Nov IST
    },
    {
      ...SAMPLE_POS_BILLS[0],
      billId: 'b-prev-window',
      total: 1000,
      costTotal: 800,
      createdAt: '2026-11-14T05:00:00Z', // 14 Nov IST (in prior 7d window: 10..16 Nov)
    },
  ];

  const summary = buildDailyRevenueSeries(orders, posBills, 7, ref);
  assert.equal(summary.points.length, 7);
  assert.equal(summary.points[6].dateKey, '2026-11-23');
  assert.equal(summary.points[6].onlineRevenue, 500);
  assert.equal(summary.points[6].posRevenue, 700);
  assert.equal(summary.points[6].totalRevenue, 1200);
  assert.equal(summary.points[6].grossProfit, 200);
  assert.equal(summary.points[6].orderCount, 2);

  // Total in 7d window = 1200 + 800 = 2000 (cancelled 999 excluded)
  assert.equal(summary.periodTotal, 2000);
  assert.equal(summary.posTotal, 1500);
  assert.equal(summary.onlineTotal, 500);
  assert.equal(summary.peakDay?.dateKey, '2026-11-23');
  assert.equal(summary.activeDays, 2);
  // Prior 7d window had 1000 -> +100% growth
  assert.equal(summary.percentChange, 100);
});

test('getTopOfferHighlight and getHomeDiscountedProducts prioritize flash sales and compute top savings', () => {
  const highlight = getTopOfferHighlight(SAMPLE_PRODUCTS);
  assert.ok(highlight.maxDiscountPercent >= 18);
  assert.ok(highlight.maxSavings >= 45);
  assert.equal(highlight.discountedCount, SAMPLE_PRODUCTS.length);

  const featured = getHomeDiscountedProducts(SAMPLE_PRODUCTS, 4);
  assert.equal(featured.length, 4);
  assert.equal(featured[0].isFlashSale, true);
  const firstDisc = calculateDiscount(featured[0].mrp, featured[0].salePrice).discountPercent;
  const secondDisc = calculateDiscount(featured[1].mrp, featured[1].salePrice).discountPercent;
  assert.ok(firstDisc >= secondDisc);
});

test('validatePinFormat, hashPin, and verifyPin enforce 4-digit PINs without storing plaintext', () => {
  assert.equal(validatePinFormat('1234'), true);
  assert.equal(validatePinFormat('123'), false);
  assert.equal(validatePinFormat('12ab'), false);
  assert.equal(validatePinFormat('12345'), false);

  const hashed = hashPin('4829');
  assert.ok(!hashed.includes('4829'));
  assert.equal(verifyPin('4829', hashed), true);
  assert.equal(verifyPin('4820', hashed), false);
});

test('authenticateStaffPin verifies active staff and rejects disabled or unknown PINs', () => {
  const accounts = createDefaultStaffAccounts('2026-11-23T00:00:00Z');
  const ownerOk = authenticateStaffPin('1234', accounts);
  assert.equal(ownerOk.ok, true);
  if (ownerOk.ok) {
    assert.equal(ownerOk.account.isOwner, true);
    assert.equal(ownerOk.account.role, 'admin');
  }

  const badFormat = authenticateStaffPin('12', accounts);
  assert.deepEqual(badFormat, { ok: false, reason: 'invalid_format' });

  const unknown = authenticateStaffPin('9999', accounts);
  assert.deepEqual(unknown, { ok: false, reason: 'not_found' });

  const disabledAccounts = accounts.map((a) =>
    a.id === 'staff-cashier' ? { ...a, enabled: false } : a
  );
  const blocked = authenticateStaffPin('2222', disabledAccounts);
  assert.deepEqual(blocked, { ok: false, reason: 'disabled' });
});

test('isSessionInvalidated revokes non-owner staff sessions when epoch increases while keeping Owner active', () => {
  const ownerSession = {
    role: 'admin' as const,
    displayName: 'Sahajan Ali (Owner)',
    isOwner: true,
    sessionEpoch: 1,
    authMethod: 'staff-pin' as const,
  };
  const cashierSession = {
    role: 'pos' as const,
    displayName: 'Counter Cashier',
    isOwner: false,
    sessionEpoch: 1,
    authMethod: 'staff-pin' as const,
  };

  assert.equal(isSessionInvalidated(ownerSession, 2), false);
  assert.equal(isSessionInvalidated(cashierSession, 1), false);
  assert.equal(isSessionInvalidated(cashierSession, 2), true);
});

test('getAllowedPortalRolesForSession expands access strictly from assigned staff permissions', () => {
  const customCashier = {
    role: 'pos' as const,
    displayName: 'Cashier Plus',
    permissions: ['pos' as const, 'stock' as const],
    authMethod: 'staff-pin' as const,
  };
  const roles = getAllowedPortalRolesForSession(customCashier);
  assert.deepEqual(roles.sort(), ['pos', 'stock']);

  const retailer = {
    role: 'retailer' as const,
    displayName: 'Bishnupur Mart',
    authMethod: 'retailer-account' as const,
  };
  assert.deepEqual(getAllowedPortalRolesForSession(retailer), ['retailer']);
});

test('filterVisibleStorefrontProducts and getAvailableCheckoutOptions honor StoreFeatureToggles', () => {
  const mixedProducts = [
    ...SAMPLE_PRODUCTS.slice(0, 2),
    { ...SAMPLE_PRODUCTS[0], id: 'real-1', isSample: false },
  ];
  assert.equal(
    filterVisibleStorefrontProducts(mixedProducts, {
      ...DEFAULT_FEATURE_TOGGLES,
      showSampleProducts: true,
    }).length,
    3
  );
  const realOnly = filterVisibleStorefrontProducts(mixedProducts, {
    ...DEFAULT_FEATURE_TOGGLES,
    showSampleProducts: false,
  });
  assert.equal(realOnly.length, 1);
  assert.equal(realOnly[0].id, 'real-1');

  const opts = getAvailableCheckoutOptions({
    ...DEFAULT_FEATURE_TOGGLES,
    homeDelivery: true,
    cashOnDelivery: false,
    guestCheckout: false,
  });
  assert.deepEqual(opts.fulfillmentMethods, ['delivery']);
  assert.deepEqual(opts.paymentMethods, ['UPI']);
  assert.equal(opts.canCheckoutAsGuest, false);

  const pausedOpts = getAvailableCheckoutOptions({
    ...DEFAULT_FEATURE_TOGGLES,
    homeDelivery: false,
  });
  assert.deepEqual(pausedOpts.fulfillmentMethods, []);
});

test('evaluatePosScanResult supports quantity multipliers and clamps to remaining stock', () => {
  const limitedProducts = [
    { ...SAMPLE_PRODUCTS[0], id: 'p-lim', sku: 'LIM-5', stock: 4 },
  ];

  // Add x2 to empty bill -> nextQty 2, addedQty 2, not clamped
  const res1 = evaluatePosScanResult('LIM-5', limitedProducts, [], 2);
  assert.equal(res1.status, 'added');
  if (res1.status === 'added') {
    assert.equal(res1.nextQty, 2);
    assert.equal(res1.addedQty, 2);
    assert.equal(res1.clampedToStock, false);
  }

  // Add x5 when 2 are already in bill and stock is 4 -> clamps to 4 (addedQty = 2, clampedToStock = true)
  const res2 = evaluatePosScanResult(
    'LIM-5',
    limitedProducts,
    [{ productId: 'p-lim', quantity: 2 }],
    5
  );
  assert.equal(res2.status, 'added');
  if (res2.status === 'added') {
    assert.equal(res2.nextQty, 4);
    assert.equal(res2.addedQty, 2);
    assert.equal(res2.clampedToStock, true);
  }
});

test('selectPreferredRearCameraIndex selects back/environment camera over front camera', () => {
  assert.equal(selectPreferredRearCameraIndex([]), 0);
  assert.equal(selectPreferredRearCameraIndex([{ label: 'Camera 0' }]), 0);
  assert.equal(
    selectPreferredRearCameraIndex([
      { label: 'Front Facing Camera' },
      { label: 'Back Dual Wide Camera' },
    ]),
    1
  );
  assert.equal(
    selectPreferredRearCameraIndex([
      { label: 'FaceTime HD Camera (Front)' },
      { label: 'USB External Webcam' },
    ]),
    1
  );
});

test('matchOfflineCatalogQuickSearch prioritizes exact and prefix SKU matches offline', () => {
  const exact = matchOfflineCatalogQuickSearch('SMS-201', SAMPLE_PRODUCTS, 3);
  assert.equal(exact[0]?.sku, 'SMS-201');

  const prefix = matchOfflineCatalogQuickSearch('sms-1', SAMPLE_PRODUCTS, 4);
  assert.ok(prefix.length >= 1);
  assert.ok(prefix.every((p) => p.sku.toLowerCase().includes('sms-1')));

  const byName = matchOfflineCatalogQuickSearch('parle', SAMPLE_PRODUCTS, 3);
  assert.equal(byName[0]?.id, 'prod-parle-g');

  assert.deepEqual(matchOfflineCatalogQuickSearch('   ', SAMPLE_PRODUCTS), []);
});

test('getActiveAdboardBanners filters disabled banners and sorts by priority', () => {
  const mixed = [
    { ...SAMPLE_ADBOARD_BANNERS[2], id: 'b-3', priority: 3, active: true },
    { ...SAMPLE_ADBOARD_BANNERS[0], id: 'b-off', priority: 1, active: false },
    { ...SAMPLE_ADBOARD_BANNERS[1], id: 'b-2', priority: 2, active: true },
  ];
  const active = getActiveAdboardBanners(mixed);
  assert.deepEqual(
    active.map((b) => b.id),
    ['b-2', 'b-3']
  );
  // Default banners only use valid non-shop-visit actions
  assert.ok(
    SAMPLE_ADBOARD_BANNERS.every(
      (b) => b.actionType === 'offers' || b.actionType === 'products' || b.actionType === 'whatsapp'
    )
  );
});

test('getNextSlideIndex wraps cleanly forwards, backwards, and on empty lists', () => {
  assert.equal(getNextSlideIndex(0, 3, 1), 1);
  assert.equal(getNextSlideIndex(2, 3, 1), 0);
  assert.equal(getNextSlideIndex(0, 3, -1), 2);
  assert.equal(getNextSlideIndex(0, 0, 1), 0);
});

test('validateAdboardBannerInput enforces title presence and length caps', () => {
  assert.equal(validateAdboardBannerInput({ titleBn: '', titleEn: '   ' }).valid, false);
  assert.equal(validateAdboardBannerInput({ titleBn: 'আজকের অফার' }).valid, true);
  assert.equal(validateAdboardBannerInput({ titleEn: 'a'.repeat(141) }).valid, false);
  assert.equal(
    validateAdboardBannerInput({ titleEn: 'Valid', badgeEn: 'b'.repeat(61) }).valid,
    false
  );
});

test('getDiscountCatalogSummary merges all discounted items and computes accurate KPI totals', () => {
  const summary = getDiscountCatalogSummary(SAMPLE_PRODUCTS);
  assert.equal(summary.activeDealsCount, SAMPLE_PRODUCTS.length);
  assert.ok(summary.topDiscountPercent >= 18);
  assert.ok(summary.flashSaleCount >= 4);
  const expectedSavings = SAMPLE_PRODUCTS.reduce(
    (sum, p) => sum + calculateDiscount(p.mrp, p.salePrice).savings,
    0
  );
  assert.equal(summary.combinedSavings, Number(expectedSavings.toFixed(2)));
  assert.equal(summary.items[0].product.isFlashSale, true);
});

test('canSyncQueueItemToFirestore prevents unauthenticated order status updates and sample order creates', () => {
  // Stale sample order updates queued while unauthenticated (like ord-1001 / ord-1003) must NOT run unauthenticated
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'orders',
        docId: 'ord-1001',
        payload: { id: 'ord-1001', status: 'Ready', itemCount: 2 },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false }
  );

  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'orders',
        docId: 'ord-1003',
        payload: { id: 'ord-1003', status: 'Pending', itemCount: 2 },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false }
  );

  // Explicit status update on a real order must wait for owner auth
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'orders',
        docId: 'ord-1795550000000',
        operation: 'write',
        payload: { id: 'ord-1795550000000', status: 'Pending', itemCount: 1 },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false }
  );

  // Fresh guest checkout order with status Pending is allowed unauthenticated as createOnly
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'orders',
        docId: 'ord-1795550000001',
        operation: 'create',
        payload: { id: 'ord-1795550000001', status: 'Pending', itemCount: 2 },
      },
      false,
      null
    ),
    { allowed: true, createOnly: true }
  );

  // Verified store owner can sync all valid collections including order updates
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'orders',
        docId: 'ord-1001',
        operation: 'write',
        payload: { id: 'ord-1001', status: 'Delivered', itemCount: 2 },
      },
      true,
      'owner-uid'
    ),
    { allowed: true, createOnly: false }
  );

  // Removed legacy collection items are flagged obsolete so they can be purged cleanly
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'shopVisits' as unknown as 'orders',
        docId: 'vis-1',
        payload: { id: 'vis-1' },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false, obsolete: true }
  );
});

test('getInitials extracts clean 1-2 letter uppercase initials', () => {
  assert.equal(getInitials('Ananya Mondal'), 'AM');
  assert.equal(getInitials('Subrata Kumar Das'), 'SD');
  assert.equal(getInitials('Farida'), 'FA');
  assert.equal(getInitials('  '), 'C');
});

test('formatSavedDeliveryAddress combines full address, landmark, and village cleanly without duplication', () => {
  assert.equal(
    formatSavedDeliveryAddress({
      village: 'Jathigram',
      landmark: 'Primary School',
      fullAddress: 'House 14, Main Road',
    }),
    'House 14, Main Road, Near Primary School, Jathigram'
  );
  assert.equal(
    formatSavedDeliveryAddress({
      village: 'Jathigram',
      landmark: 'Primary School',
      fullAddress: 'House 14, Near Primary School, Jathigram',
    }),
    'House 14, Near Primary School, Jathigram'
  );
  assert.equal(formatSavedDeliveryAddress({ village: 'Jathigram' }), 'Jathigram');
  assert.equal(formatSavedDeliveryAddress({}), '');
});

test('computeCustomerProfileSummary aggregates matched orders, total spent, and due balance accurately', () => {
  const customOrders = [
    ...SAMPLE_ORDERS,
    {
      ...SAMPLE_ORDERS[0],
      id: 'ord-delivered-unpaid',
      orderCode: 'ORD-1099',
      customerName: 'Ananya Mondal',
      customerPhone: '9832451120',
      total: 220,
      status: 'Delivered' as const,
      paymentStatus: 'Pending' as const,
      createdAt: new Date(Date.now() + 60_000).toISOString(),
    },
    {
      ...SAMPLE_ORDERS[0],
      id: 'ord-cancelled-ananya',
      orderCode: 'ORD-1100',
      customerName: 'Ananya Mondal',
      customerPhone: '9832451120',
      total: 999,
      status: 'Cancelled' as const,
      paymentStatus: 'Pending' as const,
      createdAt: new Date(Date.now() + 120_000).toISOString(),
    },
  ];

  const customPosBills = [
    ...SAMPLE_POS_BILLS,
    {
      ...SAMPLE_POS_BILLS[0],
      billId: 'pos-due-ananya',
      billNo: 'SMS-5555',
      customerName: 'Ananya Mondal',
      customerPhone: '+91 9832451120',
      total: 150,
      paymentMethod: 'DUE' as const,
    },
  ];

  const summary = computeCustomerProfileSummary(
    { name: 'Ananya Mondal', phone: '9832451120', email: 'ananya@example.com' },
    customOrders,
    customPosBills
  );

  // Matches ORD-1001 (from SAMPLE_ORDERS) + ord-delivered-unpaid + ord-cancelled-ananya = 3 orders
  assert.equal(summary.totalOrders, 3);
  assert.equal(summary.matchedOrders[0].orderCode, 'ORD-1100');
  // Total spent excludes cancelled 999: SAMPLE_ORDERS[0].total + 220 + 150
  const expectedSpent = Number((SAMPLE_ORDERS[0].total + 220 + 150).toFixed(2));
  assert.equal(summary.totalSpent, expectedSpent);
  // Due balance = delivered-unpaid (220) + DUE pos bill (150) = 370
  assert.equal(summary.dueBalance, 370);
});

test('Udhar Khata transactions, summary KPIs, and WhatsApp reminder URL work accurately', () => {
  const baseCustomer = {
    id: 'udh-1',
    name: 'Kamal Hossain',
    phone: '9830011223',
    village: 'Jathigram',
    openingDue: 500,
    currentDue: 500,
    transactions: [],
    createdAt: '2026-11-24T04:00:00Z',
    updatedAt: '2026-11-24T04:00:00Z',
  };

  const afterDue = applyUdharTransaction(baseCustomer, {
    id: 'tx-1',
    type: 'DUE',
    amount: 250,
    date: '2026-11-24',
    note: 'Rice & Mustard Oil',
    createdAt: '2026-11-24T05:00:00Z',
  });
  assert.equal(afterDue.currentDue, 750);

  const afterPay = applyUdharTransaction(afterDue, {
    id: 'tx-2',
    type: 'PAYMENT',
    amount: 300,
    date: '2026-11-24',
    paymentMode: 'UPI',
    note: 'Part payment',
    createdAt: '2026-11-24T06:00:00Z',
  });
  assert.equal(afterPay.currentDue, 450);

  const settledCustomer = {
    ...baseCustomer,
    id: 'udh-2',
    currentDue: 0,
    transactions: [
      {
        id: 'tx-3',
        type: 'PAYMENT' as const,
        amount: 200,
        date: '2026-11-24',
        paymentMode: 'CASH' as const,
        note: 'Cleared',
        createdAt: '2026-11-24T06:30:00Z',
      },
    ],
  };

  const summary = computeUdharSummary([afterPay, settledCustomer], '2026-11-24');
  assert.equal(summary.totalMarketDue, 450);
  assert.equal(summary.todaysCollection, 500);
  assert.equal(summary.customersWithDueCount, 1);

  const waUrlBn = buildUdharWhatsAppReminderUrl(afterPay, 'bn');
  assert.ok(waUrlBn.startsWith('https://wa.me/919830011223?text='));
  const decodedBn = decodeURIComponent(waUrlBn);
  assert.ok(decodedBn.includes('₹450'));
  assert.ok(decodedBn.includes('s7152854891@slc'));
});

test('barcodeEncoder encodes valid Code128B for SKUs and valid EAN-13 with check digit for 12-13 digits', () => {
  const code128 = encodeBarcode('SMS-101', 'AUTO');
  assert.equal(code128.format, 'CODE128');
  assert.equal(code128.normalizedValue, 'SMS-101');
  assert.ok(/^[01]+$/.test(code128.modules));
  assert.ok(code128.modules.length > 60);

  assert.equal(computeEan13CheckDigit('890171911001'), 6);
  const ean = encodeBarcode('8901719110016', 'AUTO');
  assert.equal(ean.format, 'EAN13');
  assert.equal(ean.normalizedValue, '8901719110016');
  assert.equal(ean.modules.length, 95); // Standard EAN-13 exact module width
});

test('Smart Shop Calculator evaluates expressions safely and computes Margin, Discount, and GST', () => {
  assert.equal(evaluateCalculatorExpression('250 * 4 + 120 / 2'), 1060);
  assert.equal(evaluateCalculatorExpression('(100 + 50) × 2 − 25'), 275);
  assert.equal(evaluateCalculatorExpression('10 / 0'), null);
  assert.equal(evaluateCalculatorExpression('alert(1)'), null);

  const margin = calculateProfitMargin(80, 100);
  assert.equal(margin.profit, 20);
  assert.equal(margin.marginPercent, 20);
  assert.equal(margin.markupPercent, 25);

  const disc = calculateDiscountPrice(400, 15);
  assert.equal(disc.discountAmount, 60);
  assert.equal(disc.finalPrice, 340);

  const gstAdd = calculateGstBreakdown(1000, 18, 'add');
  assert.equal(gstAdd.gstAmount, 180);
  assert.equal(gstAdd.cgst, 90);
  assert.equal(gstAdd.sgst, 90);
  assert.equal(gstAdd.totalAmount, 1180);

  const gstRem = calculateGstBreakdown(1180, 18, 'remove');
  assert.equal(gstRem.baseAmount, 1000);
  assert.equal(gstRem.gstAmount, 180);
});

test('buildStoreCalendarEvents aggregates product expiries, supplier dues, and custom reminders', () => {
  const events = buildStoreCalendarEvents(
    SAMPLE_PRODUCTS.slice(0, 2),
    [{ id: 'sup-1', name: 'Bengal Traders', phone: '9800000001', category: 'Grains', address: 'Kolkata', balanceDue: 4200 }],
    [
      {
        id: 'rem-1',
        title: 'Pay Electricity Bill',
        date: '2026-11-28',
        category: 'custom',
        amount: 1450,
        completed: false,
        createdAt: '2026-11-24T00:00:00Z',
        updatedAt: '2026-11-24T00:00:00Z',
      },
    ],
    '2026-11-24'
  );
  assert.ok(events.some((e) => e.category === 'expiry'));
  assert.ok(events.some((e) => e.category === 'supplier' && e.amount === 4200));
  assert.ok(events.some((e) => e.category === 'custom' && e.title === 'Pay Electricity Bill'));
});

test('isValidFirebaseConfig accepts real provisioned config and rejects placeholders or empty config', () => {
  assert.equal(
    isValidFirebaseConfig({
      projectId: 'resolute-resolver-m46tg',
      apiKey: 'AIzaSyC5xAN4hn15B58W7Ha1ODFuLlhLRyqaviY',
      appId: '1:1066526157494:web:bc868492f34b7ad98d1417',
    }),
    true
  );
  assert.equal(
    isValidFirebaseConfig({
      projectId: 'remixed-project-id',
      apiKey: 'AIzaSyC5xAN4hn15B58W7Ha1ODFuLlhLRyqaviY',
      appId: '1:1066526157494:web:bc868492f34b7ad98d1417',
    }),
    false
  );
  assert.equal(isValidFirebaseConfig({ projectId: '', apiKey: '', appId: '' }), false);
  assert.equal(isValidFirebaseConfig(null), false);
});

test('buildFirestoreOrderPayload and mapFirestoreDocToOrder preserve items and enforce blueprint bounds', () => {
  const sample = SAMPLE_ORDERS[0];
  const payload = buildFirestoreOrderPayload(
    {
      ...sample,
      id: 'ord-1760000001-ab12',
      customerName: 'A'.repeat(200),
      notes: 'N'.repeat(600),
      status: 'Pending',
    },
    'uid-123'
  );
  assert.equal((payload.customerName as string).length, 120);
  assert.equal((payload.notes as string).length, 400);
  assert.equal(payload.ownerUid, 'uid-123');
  assert.ok(Array.isArray(payload.items) && (payload.items as unknown[]).length === sample.items.length);

  const hydrated = mapFirestoreDocToOrder(payload);
  assert.ok(hydrated);
  assert.equal(hydrated.id, 'ord-1760000001-ab12');
  assert.equal(hydrated.synced, true);
  assert.equal(hydrated.items.length, sample.items.length);
});

test('mergeRemoteOrdersWithLocal and sortOrdersPendingFirst put new cross-device Pending orders at the top', () => {
  const localDelivered = {
    ...SAMPLE_ORDERS[0],
    id: 'ord-delivered-new',
    status: 'Delivered' as const,
    createdAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-25T10:00:00.000Z',
    synced: true,
  };
  const remotePending = {
    ...SAMPLE_ORDERS[0],
    id: 'ord-remote-phone-1',
    orderCode: 'ORD-889900',
    customerName: 'Farida Khatun',
    status: 'Pending' as const,
    createdAt: '2026-11-25T09:50:00.000Z',
    updatedAt: '2026-11-25T09:50:00.000Z',
    synced: true,
  };

  const { merged, newlyArrived } = mergeRemoteOrdersWithLocal([localDelivered], [remotePending]);
  assert.equal(newlyArrived.length, 1);
  assert.equal(newlyArrived[0].id, 'ord-remote-phone-1');
  assert.equal(merged[0].id, 'ord-remote-phone-1');
  assert.equal(merged[1].id, 'ord-delivered-new');

  const sorted = sortOrdersPendingFirst([localDelivered, remotePending]);
  assert.equal(sorted[0].status, 'Pending');
});

test('countUnreadPendingOrders counts only unseen non-sample Pending orders', () => {
  const remotePending1 = {
    ...SAMPLE_ORDERS[0],
    id: 'ord-live-1',
    status: 'Pending' as const,
  };
  const remotePending2 = {
    ...SAMPLE_ORDERS[0],
    id: 'ord-live-2',
    status: 'Pending' as const,
  };
  const remoteConfirmed = {
    ...SAMPLE_ORDERS[0],
    id: 'ord-live-3',
    status: 'Confirmed' as const,
  };
  const all = [...SAMPLE_ORDERS, remotePending1, remotePending2, remoteConfirmed];

  assert.equal(countUnreadPendingOrders(all, []), 2);
  assert.deepEqual(getUnreadPendingOrderIds(all, []), ['ord-live-1', 'ord-live-2']);
  assert.equal(countUnreadPendingOrders(all, ['ord-live-1']), 1);
  assert.equal(countUnreadPendingOrders(all, ['ord-live-1', 'ord-live-2']), 0);
});

test('countPendingOrders, countPickerAssignedOrders, and countDeliveryActiveOrders compute live sidebar badge counts', () => {
  const orders = [
    { ...SAMPLE_ORDERS[0], id: 'o1', status: 'Pending' as const, fulfillmentType: 'delivery' as const },
    { ...SAMPLE_ORDERS[0], id: 'o2', status: 'Confirmed' as const, fulfillmentType: 'delivery' as const },
    { ...SAMPLE_ORDERS[0], id: 'o3', status: 'Packing' as const, fulfillmentType: 'pickup' as const },
    { ...SAMPLE_ORDERS[0], id: 'o4', status: 'Ready' as const, fulfillmentType: 'delivery' as const },
    { ...SAMPLE_ORDERS[0], id: 'o5', status: 'Out for Delivery' as const, fulfillmentType: 'delivery' as const },
    { ...SAMPLE_ORDERS[0], id: 'o6', status: 'Ready' as const, fulfillmentType: 'pickup' as const },
    { ...SAMPLE_ORDERS[0], id: 'o7', status: 'Delivered' as const, fulfillmentType: 'delivery' as const },
  ];

  assert.equal(countPendingOrders(orders), 1);
  assert.equal(countPickerAssignedOrders(orders), 3); // Pending + Confirmed + Packing
  assert.equal(countDeliveryActiveOrders(orders), 2); // Delivery Ready + Delivery Out for Delivery
});

test('shouldTriggerHighPendingAlarm triggers strictly when pending > 5 and respects mute and duty OFF states', () => {
  // At exactly 5 pending orders: alarm must NOT trigger
  const atFive = shouldTriggerHighPendingAlarm({
    pendingCount: 5,
    isMuted: false,
    page: 'portal',
    activePortalRole: 'admin',
    pickerDutyOn: true,
    deliveryDutyOn: true,
  });
  assert.equal(atFive.isHighPending, false);
  assert.equal(atFive.showBanner, false);
  assert.equal(atFive.playSound, false);

  // At 6 pending orders in Admin: banner + sound active
  const atSixAdmin = shouldTriggerHighPendingAlarm({
    pendingCount: 6,
    isMuted: false,
    page: 'portal',
    activePortalRole: 'admin',
    pickerDutyOn: true,
    deliveryDutyOn: true,
  });
  assert.equal(atSixAdmin.isHighPending, true);
  assert.equal(atSixAdmin.showBanner, true);
  assert.equal(atSixAdmin.playSound, true);

  // Muted in Admin: banner stays visible, sound stops
  const atSixMuted = shouldTriggerHighPendingAlarm({
    pendingCount: 6,
    isMuted: true,
    page: 'portal',
    activePortalRole: 'admin',
    pickerDutyOn: true,
    deliveryDutyOn: true,
  });
  assert.equal(atSixMuted.showBanner, true);
  assert.equal(atSixMuted.playSound, false);

  // Picker Duty OFF pauses sound on Picker Panel while still warning
  const pickerOff = shouldTriggerHighPendingAlarm({
    pendingCount: 7,
    isMuted: false,
    page: 'portal',
    activePortalRole: 'picker',
    pickerDutyOn: false,
    deliveryDutyOn: true,
  });
  assert.equal(pickerOff.showBanner, true);
  assert.equal(pickerOff.pausedByDutyOff, true);
  assert.equal(pickerOff.playSound, false);

  // Delivery Duty OFF pauses sound on Delivery Panel
  const deliveryOff = shouldTriggerHighPendingAlarm({
    pendingCount: 7,
    isMuted: false,
    page: 'portal',
    activePortalRole: 'delivery',
    pickerDutyOn: true,
    deliveryDutyOn: false,
  });
  assert.equal(deliveryOff.showBanner, true);
  assert.equal(deliveryOff.pausedByDutyOff, true);
  assert.equal(deliveryOff.playSound, false);

  // Storefront home page does not show staff alarm banner or play urgent alarm
  const onHome = shouldTriggerHighPendingAlarm({
    pendingCount: 8,
    isMuted: false,
    page: 'home',
    activePortalRole: 'admin',
    pickerDutyOn: true,
    deliveryDutyOn: true,
  });
  assert.equal(onHome.showBanner, false);
  assert.equal(onHome.playSound, false);
});

test('shouldPlayNewOrderSound pauses chime when Picker or Delivery panel is switched OFF', () => {
  assert.equal(
    shouldPlayNewOrderSound({
      page: 'portal',
      activePortalRole: 'picker',
      pickerDutyOn: false,
      deliveryDutyOn: true,
    }),
    false
  );
  assert.equal(
    shouldPlayNewOrderSound({
      page: 'portal',
      activePortalRole: 'picker',
      pickerDutyOn: true,
      deliveryDutyOn: false,
    }),
    true
  );
  assert.equal(
    shouldPlayNewOrderSound({
      page: 'portal',
      activePortalRole: 'delivery',
      pickerDutyOn: true,
      deliveryDutyOn: false,
    }),
    false
  );
  assert.equal(
    shouldPlayNewOrderSound({
      page: 'portal',
      activePortalRole: 'admin',
      pickerDutyOn: false,
      deliveryDutyOn: false,
    }),
    true
  );
});

test('normalizeDutyStatus and resolveTargetPortalRoleAfterLogin enforce defaults and staff permissions', () => {
  const def = normalizeDutyStatus(null);
  assert.equal(def.pickerActive, true);
  assert.equal(def.deliveryActive, true);

  const custom = normalizeDutyStatus({ id: 'store', pickerActive: false, deliveryActive: true });
  assert.equal(custom.pickerActive, false);
  assert.equal(custom.deliveryActive, true);

  // Owner requesting picker lands directly on picker
  const ownerSession = {
    role: 'admin' as const,
    displayName: 'Owner',
    isOwner: true,
    authMethod: 'staff-pin' as const,
  };
  assert.equal(resolveTargetPortalRoleAfterLogin('picker', ownerSession), 'picker');
  assert.equal(resolveTargetPortalRoleAfterLogin('delivery', ownerSession), 'delivery');

  // Delivery staff requesting picker falls back to delivery (respecting permissions)
  const deliverySession = {
    role: 'delivery' as const,
    displayName: 'Imran Delivery',
    isOwner: false,
    permissions: ['delivery' as const, 'orders' as const],
    authMethod: 'staff-pin' as const,
  };
  assert.equal(resolveTargetPortalRoleAfterLogin('picker', deliverySession), 'delivery');
  assert.equal(resolveTargetPortalRoleAfterLogin('delivery', deliverySession), 'delivery');
});

test('buildDeliveryPromiseText and toBengaliDigits produce exact bilingual Jathigram 5 km 30-60 min copy', () => {
  assert.equal(toBengaliDigits('5 km / 30–60'), '৫ km / ৩০–৬০');
  assert.equal(
    buildDeliveryPromiseText(DEFAULT_DELIVERY_SETTINGS, 'bn'),
    'জঠিগ্রামের ৫ কিমি এলাকার মধ্যে ৩০–৬০ মিনিটে দ্রুত হোম ডেলিভারি'
  );
  assert.equal(
    buildDeliveryPromiseText(DEFAULT_DELIVERY_SETTINGS, 'en'),
    'Fast Home Delivery within 5 km of Jathigram in 30–60 Minutes'
  );

  const custom = normalizeDeliverySettings({
    deliveryRadiusKm: 7,
    estimatedDeliveryTimeEn: '25–45 Minutes',
    estimatedDeliveryTimeBn: '২৫–৪৫ মিনিট',
    storeLat: 23.5126,
    storeLng: 87.8442,
  });
  assert.equal(
    buildDeliveryPromiseText(custom, 'en'),
    'Fast Home Delivery within 7 km of Jathigram in 25–45 Minutes'
  );
  assert.equal(
    buildDeliveryPromiseText(custom, 'bn'),
    'জঠিগ্রামের ৭ কিমি এলাকার মধ্যে ২৫–৪৫ মিনিটে দ্রুত হোম ডেলিভারি'
  );
});

test('calculateHaversineDistanceKm and evaluateDeliveryDistance detect inside vs outside 5 km delivery zone', () => {
  const { storeLat, storeLng } = DEFAULT_DELIVERY_SETTINGS;
  // Same spot -> 0 km -> inside
  const sameSpot = evaluateDeliveryDistance(storeLat, storeLng, DEFAULT_DELIVERY_SETTINGS);
  assert.equal(sameSpot.distanceKm, 0);
  assert.equal(sameSpot.withinRadius, true);

  // ~1.11 km north (0.01 deg latitude) -> inside 5 km
  const nearby = evaluateDeliveryDistance(storeLat + 0.01, storeLng, DEFAULT_DELIVERY_SETTINGS);
  assert.ok(nearby.distanceKm > 0.9 && nearby.distanceKm < 1.3);
  assert.equal(nearby.withinRadius, true);

  // ~11.12 km north (0.1 deg latitude) -> outside 5 km
  const farAway = evaluateDeliveryDistance(storeLat + 0.1, storeLng, DEFAULT_DELIVERY_SETTINGS);
  assert.ok(farAway.distanceKm > 10 && farAway.distanceKm < 12.5);
  assert.equal(farAway.withinRadius, false);

  // Exact known sanity check: 1 degree latitude ~ 111.19 km
  const oneDeg = calculateHaversineDistanceKm(23, 87, 24, 87);
  assert.ok(oneDeg > 110 && oneDeg < 112.5);
});

test('validateDeliverySettingsInput rejects invalid bounds and normalizes valid inputs', () => {
  assert.equal(
    validateDeliverySettingsInput({
      deliveryRadiusKm: 0,
      estimatedDeliveryTimeEn: '30–60 Minutes',
      storeLat: 23.5126,
      storeLng: 87.8442,
    }).valid,
    false
  );
  assert.equal(
    validateDeliverySettingsInput({
      deliveryRadiusKm: 5,
      estimatedDeliveryTimeEn: '   ',
      storeLat: 23.5126,
      storeLng: 87.8442,
    }).valid,
    false
  );
  assert.equal(
    validateDeliverySettingsInput({
      deliveryRadiusKm: 5,
      estimatedDeliveryTimeEn: '30–60 Minutes',
      storeLat: 95,
      storeLng: 87.8442,
    }).valid,
    false
  );
  assert.equal(
    validateDeliverySettingsInput({
      deliveryRadiusKm: 5,
      estimatedDeliveryTimeEn: '30–60 Minutes',
      storeLat: 23.5126,
      storeLng: 190,
    }).valid,
    false
  );

  const ok = validateDeliverySettingsInput({
    deliveryRadiusKm: '8',
    estimatedDeliveryTimeEn: '20–40 Minutes',
    storeLat: '23.5200',
    storeLng: '87.8500',
    updatedBy: 'Sahajan Ali (Owner)',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized?.deliveryRadiusKm, 8);
  assert.equal(ok.normalized?.estimatedDeliveryTimeEn, '20–40 Minutes');
  assert.equal(ok.normalized?.estimatedDeliveryTimeBn, '২০–৪০ মিনিট');
  assert.equal(ok.normalized?.storeLat, 23.52);
  assert.equal(ok.normalized?.storeLng, 87.85);
});

test('buildBillFileName formats and sanitizes Shajahan-Bill-{ORDER_ID} PDF and PNG names', () => {
  assert.equal(buildBillFileName('ORD-1001', 'pdf'), 'Shajahan-Bill-ORD-1001.pdf');
  assert.equal(buildBillFileName('ORD-1002', 'png'), 'Shajahan-Bill-ORD-1002.png');
  assert.equal(buildBillFileName(' ORD / 905* ', 'pdf'), 'Shajahan-Bill-ORD-905.pdf');
});

test('buildCustomerInvoiceModel builds complete Paid vs Pending Payment bilingual invoice models', () => {
  // Paid order (ORD-1002 - Subrata Das)
  const paidOrder = SAMPLE_ORDERS[1];
  const paidModel = buildCustomerInvoiceModel(paidOrder, 'en');
  assert.equal(paidModel.storeName, 'SHAJAHAN MINI SUPER STORE');
  assert.equal(paidModel.storeAddress, 'Jathigram, West Bengal, India');
  assert.equal(paidModel.storePhone, '8001700176');
  assert.equal(paidModel.storeEmail, 'sahajanali3456@gmail.com');
  assert.equal(paidModel.orderId, paidOrder.orderCode);
  assert.equal(paidModel.paymentStatusLabel, 'Paid');
  assert.equal(paidModel.showPaidStamp, true);
  assert.equal(paidModel.showUpiQr, false);
  assert.equal(paidModel.footerMessageEn, 'Thank you for shopping with SHAJAHAN MINI SUPER STORE!');
  assert.equal(paidModel.items.length, paidOrder.items.length);

  // Pending Payment order (ORD-1001 - Ananya Mondal) with discount & Bengali mode
  const pendingOrder = { ...SAMPLE_ORDERS[0], discount: 25 };
  const pendingEn = buildCustomerInvoiceModel(pendingOrder, 'en');
  assert.equal(pendingEn.paymentStatusLabel, 'Pending Payment');
  assert.equal(pendingEn.showPaidStamp, false);
  assert.equal(pendingEn.showUpiQr, true);
  assert.equal(pendingEn.discount, 25);
  assert.ok(pendingEn.upiUri.includes('pa=s7152854891@slc'));
  assert.ok(pendingEn.upiUri.includes(`am=${pendingOrder.total.toFixed(2)}`));

  const pendingBn = buildCustomerInvoiceModel(pendingOrder, 'bn');
  assert.equal(pendingBn.paymentStatusLabel, 'পেমেন্ট বাকি (Pending Payment)');
  assert.equal(pendingBn.items[0].name, pendingOrder.items[0].nameBn);
  assert.ok(pendingBn.footerMessageBn.includes('ধন্যবাদ'));
});

test('buildPdfFromJpegBytes generates a valid offline PDF-1.4 document with JPEG XObject and xref table', () => {
  const dummyJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
  const pdfBytes = buildPdfFromJpegBytes(dummyJpeg, 1640, 2200);
  const text = new TextDecoder('latin1').decode(pdfBytes);

  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('/Subtype /Image'));
  assert.ok(text.includes('/Width 1640 /Height 2200'));
  assert.ok(text.includes('/Filter /DCTDecode'));
  assert.ok(text.includes('/Length 12'));
  assert.ok(text.includes('xref\n0 6\n'));
  assert.ok(text.includes('startxref\n'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
});

test('buildGoogleMapsLiveUrl, formatRelativeUpdatedTime, and extractVillageFromAddress format rider GPS and locality cleanly', () => {
  assert.equal(
    buildGoogleMapsLiveUrl(23.5194, 87.8512),
    'https://maps.google.com/?q=23.519400,87.851200'
  );
  assert.equal(buildGoogleMapsLiveUrl(null, 87.8512), null);
  assert.equal(buildGoogleMapsLiveUrl(Number.NaN, 87.8512), null);

  const nowMs = new Date('2026-11-25T10:00:30.000Z').getTime();
  assert.equal(
    formatRelativeUpdatedTime('2026-11-25T10:00:20.000Z', 'en', nowMs),
    'Updated 10s ago'
  );
  assert.equal(
    formatRelativeUpdatedTime('2026-11-25T10:00:20.000Z', 'bn', nowMs),
    '১০ সেকেন্ড আগে আপডেট'
  );
  assert.equal(
    formatRelativeUpdatedTime('2026-11-25T09:55:30.000Z', 'en', nowMs),
    'Updated 5m ago'
  );
  assert.equal(formatRelativeUpdatedTime('', 'en', nowMs), 'No location yet');

  assert.equal(
    extractVillageFromAddress('House 12, Dakshin Para, Jathigram, West Bengal, India'),
    'House 12, Dakshin Para'
  );
  assert.equal(
    extractVillageFromAddress('Jathigram Bazar, West Bengal'),
    'Jathigram Bazar'
  );

  const waUrl = buildRiderWhatsAppUrl('Imran Delivery', '+91 9647551208', 'en');
  assert.ok(waUrl.startsWith('https://wa.me/919647551208?text='));
});

test('Operations Dashboard summaries compute Picker progress, Rider COD Cash in Hand vs Settled, KPIs, and Pipeline filters', () => {
  const todayIso = '2026-11-25T09:00:00.000Z';
  const todayIst = toIstDateKey(todayIso);
  const staff = createDefaultStaffAccounts();
  const locations = mergeStaffWithRiderLocations(staff, [], todayIso);

  // Set custom GPS for Imran Delivery and mark settled=100 for partial settlement test
  const updatedLocations = locations.map((loc) =>
    loc.id === 'staff-delivery'
      ? {
          ...loc,
          dutyOn: true,
          lat: 23.5194,
          lng: 87.8512,
          codSettledAmount: 100,
          codSettledDate: todayIst,
          lastUpdated: todayIso,
        }
      : loc
  );

  const testOrders = [
    {
      ...SAMPLE_ORDERS[0],
      id: 'ops-ord-1',
      orderCode: 'ORD-5001',
      status: 'Packing' as const,
      assignedPicker: 'Raju Picker',
      assignedDelivery: 'Imran Delivery',
      items: [
        { ...SAMPLE_ORDERS[0].items[0], picked: true },
        { ...SAMPLE_ORDERS[0].items[0], productId: 'p2', picked: false },
      ],
      total: 350,
      paymentMethod: 'COD' as const,
      fulfillmentType: 'delivery' as const,
      createdAt: todayIso,
      updatedAt: todayIso,
    },
    {
      ...SAMPLE_ORDERS[0],
      id: 'ops-ord-2',
      orderCode: 'ORD-5002',
      status: 'Out for Delivery' as const,
      assignedPicker: 'Raju Picker',
      assignedDelivery: 'Imran Delivery',
      total: 420,
      paymentMethod: 'UPI' as const,
      fulfillmentType: 'delivery' as const,
      createdAt: todayIso,
      updatedAt: todayIso,
    },
    {
      ...SAMPLE_ORDERS[0],
      id: 'ops-ord-3',
      orderCode: 'ORD-5003',
      status: 'Delivered' as const,
      assignedPicker: 'Suman Picker',
      assignedDelivery: 'Imran Delivery',
      total: 360,
      paymentMethod: 'COD' as const,
      fulfillmentType: 'delivery' as const,
      createdAt: todayIso,
      updatedAt: todayIso,
    },
  ];

  const pickers = buildPickerSummaries(staff, updatedLocations, testOrders, todayIst);
  const raju = pickers.find((p) => p.id === 'staff-picker');
  const suman = pickers.find((p) => p.id === 'staff-picker-2');
  assert.ok(raju && suman);
  assert.equal(raju.assignedOrders.length, 1);
  assert.equal(raju.overallProgress.pickedCount, 1);
  assert.equal(raju.overallProgress.totalCount, 2);
  assert.equal(raju.overallProgress.percent, 50);
  assert.equal(raju.completedTodayCount, 1);
  assert.equal(suman.completedTodayCount, 1);

  const riders = buildDeliveryRiderSummaries(staff, updatedLocations, testOrders, todayIst);
  const imran = riders.find((r) => r.id === 'staff-delivery');
  assert.ok(imran);
  assert.equal(imran.activeOrders.length, 1);
  assert.equal(imran.deliveredTodayCount, 1);
  assert.equal(imran.codCollectedToday, 360);
  assert.equal(imran.codSettledToday, 100);
  assert.equal(imran.cashInHand, 260);
  assert.equal(imran.isSettled, false);
  assert.equal(imran.googleMapsUrl, 'https://maps.google.com/?q=23.519400,87.851200');

  const kpis = computeOperationsKpis(pickers, riders, testOrders, todayIst);
  assert.equal(kpis.activePickersCount, 2);
  assert.equal(kpis.activeRidersCount, 1);
  assert.equal(kpis.ordersPackingCount, 1);
  assert.equal(kpis.ordersOutForDeliveryCount, 1);
  assert.equal(kpis.deliveredTodayCount, 1);
  assert.equal(kpis.totalCodCashWithRiders, 260);

  // Order picking progress helper & pipeline filtering
  const prog = computeOrderPickingProgress(testOrders[0]);
  assert.equal(prog.labelEn, '1/2 Items Picked');
  assert.equal(filterPipelineOrders(testOrders, 'active', '').length, 2);
  assert.equal(filterPipelineOrders(testOrders, 'Delivered', '').length, 1);
  assert.equal(filterPipelineOrders(testOrders, 'all', 'ORD-5002').length, 1);
});

test('sanitizeRiderTip enforces delivery-only tips, presets [10, 20, 50], and safe bounds', () => {
  assert.deepEqual([...RIDER_TIP_PRESETS], [10, 20, 50]);
  assert.equal(sanitizeRiderTip(10, 'delivery'), 10);
  assert.equal(sanitizeRiderTip(20, 'delivery'), 20);
  assert.equal(sanitizeRiderTip(50, 'delivery'), 50);
  assert.equal(sanitizeRiderTip(25.5, 'delivery'), 25.5);
  assert.equal(sanitizeRiderTip(-20, 'delivery'), 0);
  assert.equal(sanitizeRiderTip(Number.NaN, 'delivery'), 0);
  assert.equal(sanitizeRiderTip(50000, 'delivery'), 5000);
  // Store pickup orders never carry a delivery rider tip
  assert.equal(sanitizeRiderTip(50, 'pickup'), 0);
});

test('Firestore order payload & customer invoice preserve riderTip accurately', () => {
  const orderWithTip = {
    ...SAMPLE_ORDERS[0],
    id: 'ord-tip-test-1',
    orderCode: 'ORD-7701',
    subtotal: 250,
    deliveryCharge: 20,
    riderTip: 50,
    total: 320,
    fulfillmentType: 'delivery' as const,
  };

  const payload = buildFirestoreOrderPayload(orderWithTip);
  assert.equal(payload.riderTip, 50);
  assert.equal(payload.total, 320);

  const hydrated = mapFirestoreDocToOrder(payload);
  assert.ok(hydrated);
  assert.equal(hydrated.riderTip, 50);
  assert.equal(hydrated.total, 320);

  const invoice = buildCustomerInvoiceModel(orderWithTip, 'en');
  assert.equal(invoice.riderTip, 50);
  assert.equal(invoice.grandTotal, 320);
});

test('Operations Dashboard tracks rider tips separately for COD & UPI orders and adds them to daily cash settlement without double-counting', () => {
  const todayIso = new Date().toISOString();
  const todayIst = toIstDateKey(todayIso);
  const staff = createDefaultStaffAccounts();
  const baseLocations = mergeStaffWithRiderLocations(staff, []);

  // Case 1: COD delivered order (₹300 base + ₹20 tip = ₹320 total) + UPI delivered order (₹400 base + ₹50 tip = ₹450 total)
  const tipOrders = [
    {
      ...SAMPLE_ORDERS[0],
      id: 'tip-ord-cod',
      orderCode: 'ORD-8101',
      status: 'Delivered' as const,
      assignedDelivery: 'Imran Delivery',
      paymentMethod: 'COD' as const,
      fulfillmentType: 'delivery' as const,
      subtotal: 300,
      deliveryCharge: 0,
      riderTip: 20,
      total: 320,
      createdAt: todayIso,
      updatedAt: todayIso,
    },
    {
      ...SAMPLE_ORDERS[0],
      id: 'tip-ord-upi',
      orderCode: 'ORD-8102',
      status: 'Delivered' as const,
      assignedDelivery: 'Imran Delivery',
      paymentMethod: 'UPI' as const,
      paymentStatus: 'Paid' as const,
      fulfillmentType: 'delivery' as const,
      subtotal: 400,
      deliveryCharge: 0,
      riderTip: 50,
      total: 450,
      createdAt: todayIso,
      updatedAt: todayIso,
    },
  ];

  const pickers = buildPickerSummaries(staff, baseLocations, tipOrders, todayIst);
  const ridersBefore = buildDeliveryRiderSummaries(staff, baseLocations, tipOrders, todayIst);
  const imranBefore = ridersBefore.find((r) => r.id === 'staff-delivery');
  assert.ok(imranBefore);
  // COD base excludes the ₹20 tip so there is zero double-counting
  assert.equal(imranBefore.codBaseToday, 300);
  // Raw COD order total collected on COD deliveries
  assert.equal(imranBefore.codCollectedToday, 320);
  // Both COD (₹20) and UPI (₹50) tips are tracked separately in riderTipsToday
  assert.equal(imranBefore.riderTipsToday, 70);
  // Daily settlement = ₹300 COD base + ₹70 total rider tips = ₹370
  assert.equal(imranBefore.dailySettlementTotal, 370);
  assert.equal(imranBefore.cashInHand, 370);
  assert.equal(imranBefore.isSettled, false);

  const kpisBefore = computeOperationsKpis(pickers, ridersBefore, tipOrders, todayIst);
  assert.equal(kpisBefore.totalRiderTipsToday, 70);
  assert.equal(kpisBefore.totalCodCashWithRiders, 370);

  // Case 2: After settling dailySettlementTotal (₹370), cashInHand drops to ₹0 and isSettled becomes true
  const settledLocations = baseLocations.map((loc) =>
    loc.id === 'staff-delivery'
      ? {
          ...loc,
          codSettledAmount: imranBefore.dailySettlementTotal,
          codSettledDate: todayIst,
        }
      : loc
  );
  const ridersAfter = buildDeliveryRiderSummaries(staff, settledLocations, tipOrders, todayIst);
  const imranAfter = ridersAfter.find((r) => r.id === 'staff-delivery');
  assert.ok(imranAfter);
  assert.equal(imranAfter.codSettledToday, 370);
  assert.equal(imranAfter.cashInHand, 0);
  assert.equal(imranAfter.isSettled, true);
});

test('Google Drive scopes include all 13 configured Drive OAuth scopes and query builder escapes quotes safely', () => {
  assert.equal(GOOGLE_DRIVE_SCOPES.length, 13);
  assert.ok(GOOGLE_DRIVE_SCOPES.includes('https://www.googleapis.com/auth/drive'));
  assert.ok(GOOGLE_DRIVE_SCOPES.includes('https://www.googleapis.com/auth/drive.file'));
  assert.ok(GOOGLE_DRIVE_SCOPES.includes('https://www.googleapis.com/auth/drive.readonly'));

  assert.equal(
    buildDriveListQuery({ folderId: 'folder-123', search: "Raju's Bill" }),
    "trashed = false and 'folder-123' in parents and name contains 'Raju\\'s Bill'"
  );
  assert.equal(buildDriveListQuery({}), 'trashed = false');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(1572864), '1.50 MB');
  assert.equal(classifyDriveMimeType('application/vnd.google-apps.folder'), 'folder');
  assert.equal(classifyDriveMimeType('text/csv', 'sales.csv'), 'spreadsheet');
  assert.equal(classifyDriveMimeType('application/json', 'backup.json'), 'json');
  assert.equal(buildBackupFileName('full-backup', '2026-11-25'), 'Shajahan-Store-Backup-2026-11-25.json');
  assert.equal(buildBackupFileName('udhar-csv', '2026-11-25'), 'Shajahan-Udhar-Khata-2026-11-25.csv');
});

test('Google Drive multipart upload builder and store backup JSON round-trip validation work accurately', () => {
  const payload = buildStoreBackupJsonPayload({
    storeName: 'SHAJAHAN MINI SUPER STORE',
    products: SAMPLE_PRODUCTS,
    orders: SAMPLE_ORDERS,
    posBills: SAMPLE_POS_BILLS,
    udharCustomers: [],
    suppliers: [],
    expenses: SAMPLE_EXPENSES,
    exportedAt: '2026-11-25T10:00:00.000Z',
  });
  const jsonText = JSON.stringify(payload);

  const multipart = buildMultipartDriveUploadBody(
    { name: 'backup.json', parents: ['folder-1'] },
    jsonText,
    'application/json',
    'test_boundary'
  );
  assert.equal(multipart.contentTypeHeader, 'multipart/related; boundary=test_boundary');
  assert.ok(multipart.body.includes('--test_boundary\r\nContent-Type: application/json; charset=UTF-8'));
  assert.ok(multipart.body.includes('"parents":["folder-1"]'));
  assert.ok(multipart.body.endsWith('--test_boundary--'));

  const parsedOk = parseAndValidateStoreBackupJson(jsonText);
  assert.equal(parsedOk.valid, true);
  if (parsedOk.valid) {
    assert.equal(parsedOk.payload.counts.products, SAMPLE_PRODUCTS.length);
    assert.equal(parsedOk.payload.counts.orders, SAMPLE_ORDERS.length);
    assert.equal(parsedOk.payload.counts.posBills, SAMPLE_POS_BILLS.length);
  }

  const parsedBad = parseAndValidateStoreBackupJson('{"hello":"world"}');
  assert.equal(parsedBad.valid, false);
  const parsedCorrupt = parseAndValidateStoreBackupJson('{broken json');
  assert.equal(parsedCorrupt.valid, false);
});

test('Google Sheets, Gmail, Tasks, Forms & Docs scopes combine cleanly with Drive scopes and A1 range quoting handles spaces & quotes', () => {
  assert.equal(GOOGLE_SHEETS_SCOPES.length, 2);
  assert.equal(GOOGLE_GMAIL_SCOPES.length, 14);
  assert.equal(GOOGLE_TASKS_SCOPES.length, 1);
  assert.equal(GOOGLE_FORMS_SCOPES.length, 3);
  assert.equal(GOOGLE_DOCS_SCOPES.length, 2);
  assert.equal(GOOGLE_WORKSPACE_SCOPES.length, 35);
  assert.ok(GOOGLE_WORKSPACE_SCOPES.includes('https://www.googleapis.com/auth/spreadsheets'));
  assert.ok(GOOGLE_WORKSPACE_SCOPES.includes('https://www.googleapis.com/auth/spreadsheets.readonly'));
  assert.ok(GOOGLE_WORKSPACE_SCOPES.includes('https://www.googleapis.com/auth/drive'));
  assert.ok(GOOGLE_WORKSPACE_SCOPES.includes('https://www.googleapis.com/auth/gmail.send'));
  assert.ok(GOOGLE_WORKSPACE_SCOPES.includes('https://mail.google.com/'));
  assert.ok(GOOGLE_WORKSPACE_SCOPES.includes('https://www.googleapis.com/auth/tasks'));
  assert.ok(GOOGLE_WORKSPACE_SCOPES.includes('https://www.googleapis.com/auth/forms.body'));
  assert.ok(GOOGLE_WORKSPACE_SCOPES.includes('https://www.googleapis.com/auth/forms.responses.readonly'));

  assert.equal(quoteSheetTabTitle("Orders & Sales"), "'Orders & Sales'");
  assert.equal(quoteSheetTabTitle("Owner's Ledger"), "'Owner''s Ledger'");
  assert.equal(buildSheetA1Range('Udhar Khata', 'A1:G50'), "'Udhar Khata'!A1:G50");
  assert.equal(
    buildMasterLedgerTitle('2026-11-25'),
    'SHAJAHAN MINI SUPER STORE — Store Ledger (2026-11-25)'
  );
});

test('Google Sheets row builders and product sheet importer produce accurate rows and preserve rider tips', () => {
  const productRows = buildProductsSheetRows(SAMPLE_PRODUCTS);
  assert.equal(productRows.length, SAMPLE_PRODUCTS.length + 1);
  assert.equal(productRows[0][0], 'SKU');

  const ordersWithTip = [{ ...SAMPLE_ORDERS[0], riderTip: 20 }];
  const salesRows = buildOrdersAndSalesSheetRows(ordersWithTip, SAMPLE_POS_BILLS);
  assert.equal(salesRows.length, 1 + ordersWithTip.length + SAMPLE_POS_BILLS.length);
  assert.equal(salesRows[0][8], 'Rider Tip (INR)');
  assert.equal(salesRows[1][8], 20);

  const expensesRows = buildDatasetSheetRows('expenses', {
    products: SAMPLE_PRODUCTS,
    orders: SAMPLE_ORDERS,
    posBills: SAMPLE_POS_BILLS,
    udharAccounts: [],
    expenses: SAMPLE_EXPENSES,
  });
  assert.equal(expensesRows.length, SAMPLE_EXPENSES.length + 1);

  const parsed = parseProductsFromSheetValues([
    ['SKU', 'Product Name (EN)', 'Product Name (BN)', 'MRP', 'Sale Price', 'Stock Qty'],
    ['SMS-901', 'Miniket Rice 5kg', 'মিনিকেট চাল ৫ কেজি', '360', '335', '24'],
    ['', '', '', '', '', ''],
  ]);
  assert.equal(parsed.validRows.length, 1);
  assert.equal(parsed.skippedCount, 1);
  assert.equal(parsed.validRows[0].sku, 'SMS-901');
  assert.equal(parsed.validRows[0].salePrice, 335);
  assert.equal(parsed.validRows[0].stock, 24);
});

test('Google Maps Platform helpers enforce attribution ID, sanitize coordinates, and compute radius/zoom', () => {
  assert.deepEqual(GMP_ATTRIBUTION_IDS, ['gmp_mcp_codeassist_v1_aistudio']);
  assert.equal(GMP_DEFAULT_MAP_ID, 'DEMO_MAP_ID');

  assert.deepEqual(sanitizeCoordinates(23.8103, 88.2512), { lat: 23.8103, lng: 88.2512 });
  assert.deepEqual(sanitizeCoordinates(Number.NaN, 88.2512), JATHIGRAM_FALLBACK_COORDS);
  assert.deepEqual(sanitizeCoordinates(95, 200), JATHIGRAM_FALLBACK_COORDS);

  assert.equal(computeDeliveryRadiusMeters(5), 5000);
  assert.equal(computeDeliveryRadiusMeters(0.1), 500);
  assert.equal(computeDeliveryRadiusMeters(80), 50000);
  assert.equal(computeDeliveryRadiusMeters(undefined), 5000);

  assert.equal(computeMapZoomForRadiusKm(1), 14);
  assert.equal(computeMapZoomForRadiusKm(3), 13);
  assert.equal(computeMapZoomForRadiusKm(5), 12);
  assert.equal(computeMapZoomForRadiusKm(12), 11);
  assert.equal(computeMapZoomForRadiusKm(25), 10);
});

test('Google Maps API key detection and Directions/Pin URL builders behave safely', () => {
  assert.equal(hasConfiguredMapsApiKey(''), false);
  assert.equal(hasConfiguredMapsApiKey('MY_GOOGLE_MAPS_API_KEY'), false);
  assert.equal(hasConfiguredMapsApiKey('YOUR_API_KEY'), false);
  assert.equal(hasConfiguredMapsApiKey('AIzaSyDemoValidExampleKey123456'), true);

  const dirUrl = buildGoogleMapsDirectionsUrl(23.8103, 88.2512);
  assert.ok(dirUrl.startsWith('https://www.google.com/maps/dir/?'));
  assert.ok(dirUrl.includes('destination=23.810300%2C88.251200'));

  const dirWithOrigin = buildGoogleMapsDirectionsUrl(23.8103, 88.2512, {
    lat: 23.82,
    lng: 88.26,
  });
  assert.ok(dirWithOrigin.includes('origin=23.820000%2C88.260000'));

  const pinUrl = buildGoogleMapsPinUrl(23.8103, 88.2512);
  assert.equal(pinUrl, 'https://www.google.com/maps/search/?api=1&query=23.810300,88.251200');
  assert.equal(formatCoordinatePair(23.8103, 88.2512, 4), '23.8103, 88.2512');
});

test('Gmail Base64URL, MIME header, recipient validation, and RFC 2822 raw email builder handle UTF-8 Bengali & INR safely', () => {
  const sampleText = 'শাহাজান মিনি সুপার স্টোর — মোট বিল ₹485.50';
  const encoded = encodeBase64Url(sampleText);
  assert.ok(!encoded.includes('+') && !encoded.includes('/') && !encoded.includes('='));
  assert.equal(decodeBase64Url(encoded), sampleText);

  assert.equal(encodeMimeHeader('Daily Store Report 2026'), 'Daily Store Report 2026');
  const bnHeader = encodeMimeHeader('দৈনিক রিপোর্ট ₹500');
  assert.ok(bnHeader.startsWith('=?UTF-8?B?') && bnHeader.endsWith('?='));

  assert.equal(validateEmailRecipient('sahajanali3456@gmail.com'), true);
  assert.equal(validateEmailRecipient('not-an-email'), false);
  assert.equal(validateEmailRecipient('evil@test.com\r\nBcc: victim@test.com'), false);

  const raw = buildRfc2822RawEmail({
    to: 'customer@example.com',
    subject: 'বিল ₹320',
    body: 'ধন্যবাদ! আপনার অর্ডার কনফার্ম হয়েছে।',
    replyToMessageId: '<msg-123@mail.gmail.com>',
  });
  const decodedRaw = decodeBase64Url(raw);
  assert.ok(decodedRaw.includes('To: customer@example.com'));
  assert.ok(decodedRaw.includes('Subject: =?UTF-8?B?'));
  assert.ok(decodedRaw.includes('In-Reply-To: <msg-123@mail.gmail.com>'));
  assert.ok(decodedRaw.includes('ধন্যবাদ! আপনার অর্ডার কনফার্ম হয়েছে।'));
});

test('Gmail MIME parser and Store Email templates extract clean text and include UPI & Rider Tip', () => {
  const plainBody = encodeBase64Url('Hello from Jathigram wholesale supplier.');
  const htmlOnlyBody = encodeBase64Url(
    '<div><script>alert(1)</script><p>Order <b>#SMS-101</b> confirmed.<br/>Total: ₹250</p></div>'
  );

  const parsedPlain = parseGmailMessageSummary({
    id: 'm1',
    threadId: 't1',
    labelIds: ['INBOX', 'UNREAD', 'STARRED'],
    snippet: 'Hello from Jathigram...',
    payload: {
      mimeType: 'multipart/alternative',
      headers: [
        { name: 'Subject', value: 'Wholesale Rice Quote' },
        { name: 'From', value: 'Bengal Agro <sales@bengalagro.in>' },
        { name: 'To', value: 'sahajanali3456@gmail.com' },
      ],
      parts: [{ mimeType: 'text/plain', body: { data: plainBody } }],
    },
  });
  assert.equal(parsedPlain.subject, 'Wholesale Rice Quote');
  assert.equal(parsedPlain.isUnread, true);
  assert.equal(parsedPlain.isStarred, true);
  assert.equal(parsedPlain.bodyText, 'Hello from Jathigram wholesale supplier.');
  assert.equal(extractEmailAddress(parsedPlain.from), 'sales@bengalagro.in');

  const strippedHtml = extractGmailBodyText({
    mimeType: 'text/html',
    body: { data: htmlOnlyBody },
  });
  assert.ok(!strippedHtml.includes('<script>'));
  assert.ok(!strippedHtml.includes('alert(1)'));
  assert.ok(strippedHtml.includes('Order #SMS-101 confirmed.'));

  const dailyBn = buildDailyStoreSummaryEmailTemplate({
    dateStr: '2026-11-25',
    totalRevenue: 14500,
    onlineOrdersCount: 12,
    posBillsCount: 25,
    pendingOrdersCount: 2,
    totalUdharDue: 3400,
    lowStockCount: 3,
    lang: 'bn',
  });
  assert.equal(dailyBn.to, 'sahajanali3456@gmail.com');
  assert.ok(dailyBn.body.includes('s7152854891@slc'));
  assert.ok(dailyBn.body.includes('₹14500.00'));

  const orderWithTip = { ...SAMPLE_ORDERS[0], riderTip: 20 };
  const receipt = buildOrderReceiptEmailTemplate(orderWithTip, 'buyer@example.com', 'en');
  assert.equal(receipt.to, 'buyer@example.com');
  assert.ok(receipt.body.includes('Delivery Rider Tip: ₹20.00'));
  assert.ok(receipt.body.includes('s7152854891@slc'));

  const restock = buildSupplierRestockEmailTemplate(
    SAMPLE_PRODUCTS.slice(0, 2),
    'vendor@example.com',
    'en'
  );
  assert.equal(restock.to, 'vendor@example.com');
  assert.ok(restock.body.includes(SAMPLE_PRODUCTS[0].sku));
});

test('Google Tasks RFC 3339 date conversion, validation, sorting, filtering, and KPI stats work accurately', () => {
  assert.equal(toGoogleTasksDueIso('2026-11-25'), '2026-11-25T00:00:00.000Z');
  assert.equal(toGoogleTasksDueIso('2026-02-31'), undefined);
  assert.equal(toGoogleTasksDueIso('bad-date'), undefined);
  assert.equal(extractDueDateYmd('2026-11-25T00:00:00.000Z'), '2026-11-25');

  const okDraft = validateTaskInput({
    title: '  Order Mustard Oil  ',
    notes: 'Call Jathigram distributor',
    dueDateYmd: '2026-11-26',
  });
  assert.equal(okDraft.valid, true);
  assert.equal(okDraft.normalizedTitle, 'Order Mustard Oil');
  assert.equal(okDraft.dueIso, '2026-11-26T00:00:00.000Z');

  assert.equal(validateTaskInput({ title: '   ' }).valid, false);
  assert.equal(validateTaskInput({ title: 'Check stock', dueDateYmd: '2026-99-99' }).valid, false);

  const refNow = new Date(2026, 10, 25, 10, 0, 0); // 2026-11-25 local
  const tasks = [
    { id: 't-done', title: 'Completed task', status: 'completed' as const, due: '2026-11-20T00:00:00.000Z' },
    { id: 't-later', title: 'Restock Sugar', status: 'needsAction' as const, due: '2026-11-28T00:00:00.000Z' },
    { id: 't-overdue', title: 'Pay Electricity Bill', status: 'needsAction' as const, due: '2026-11-23T00:00:00.000Z' },
    { id: 't-today', title: 'Dispatch Morning Orders', status: 'needsAction' as const, due: '2026-11-25T00:00:00.000Z' },
  ];

  const sorted = sortGoogleTasks(tasks);
  assert.deepEqual(
    sorted.map((t) => t.id),
    ['t-overdue', 't-today', 't-later', 't-done']
  );

  const overdueEval = evaluateTaskDueDate('2026-11-23T00:00:00.000Z', 'needsAction', refNow, 'en');
  assert.equal(overdueEval.isOverdue, true);
  const doneOverdueEval = evaluateTaskDueDate('2026-11-23T00:00:00.000Z', 'completed', refNow, 'en');
  assert.equal(doneOverdueEval.isOverdue, false);

  const stats = computeTaskListStats(tasks, refNow);
  assert.equal(stats.total, 4);
  assert.equal(stats.pending, 3);
  assert.equal(stats.completed, 1);
  assert.equal(stats.overdue, 1);
  assert.equal(stats.dueToday, 1);

  assert.equal(filterGoogleTasks(tasks, 'overdue', '', refNow).length, 1);
  assert.equal(filterGoogleTasks(tasks, 'all', 'sugar', refNow).length, 1);
  assert.equal(filterGoogleTasks(tasks, 'completed', '', refNow).length, 1);
});

test('Google Tasks 1-click Store Checklist templates generate bilingual Restock, Orders, Udhar & Expiry tasks', () => {
  const refNow = new Date(2026, 10, 25, 10, 0, 0);

  const restockTpl = buildLowStockRestockTaskTemplate(SAMPLE_PRODUCTS.slice(0, 2), 'bn', refNow);
  assert.equal(restockTpl.dueDateYmd, '2026-11-25');
  assert.ok(restockTpl.title.includes('2'));
  assert.ok(restockTpl.notes?.includes(SAMPLE_PRODUCTS[0].sku));

  const ordersTpl = buildPendingOrdersFollowupTaskTemplate(SAMPLE_ORDERS.slice(0, 1), 'en', refNow);
  assert.ok(ordersTpl.notes?.includes(SAMPLE_ORDERS[0].orderCode));

  const udharTpl = buildUdharCollectionTaskTemplate(
    [
      {
        id: 'u1',
        name: 'Rahim Mondal',
        phone: '9800112233',
        village: 'Jathigram',
        openingDue: 450,
        currentDue: 450,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-24T00:00:00.000Z',
        transactions: [],
      },
    ],
    'en',
    refNow
  );
  assert.ok(udharTpl.title.includes('₹450'));
  assert.ok(udharTpl.notes?.includes('Rahim Mondal'));
  assert.ok(udharTpl.notes?.includes('s7152854891@slc'));

  const expiryTpl = buildExpiringStockAuditTaskTemplate(SAMPLE_PRODUCTS.slice(0, 1), 'en', refNow);
  assert.ok(expiryTpl.notes?.includes(SAMPLE_PRODUCTS[0].batchNo));
});

test('Cloud SQL payload validators enforce required fields, status allowlists, and pickup zero-tip bounds', () => {
  const validOrder = validateSqlOrderPayload({
    id: 'ord-sql-1',
    orderCode: 'SMS-9001',
    customerName: 'Raju Das',
    customerPhone: '9800112233',
    address: 'Jathigram Bazar',
    fulfillmentType: 'pickup',
    paymentMethod: 'UPI',
    status: 'InvalidStatusInjected',
    subtotal: 250,
    deliveryCharge: 0,
    riderTip: 50,
    total: 250,
    items: [{ productId: 'p1', quantity: 2 }],
  });
  assert.equal(validOrder.valid, true);
  if (validOrder.valid) {
    assert.equal(validOrder.data.status, 'Pending');
    assert.equal(validOrder.data.riderTip, 0);
  }

  assert.equal(validateSqlOrderPayload({ id: '' }).valid, false);

  const validProd = validateSqlProductPayload({
    id: 'prod-1',
    sku: 'SMS-101',
    nameEn: 'Miniket Rice 5kg',
    mrp: 360,
    salePrice: 335,
    stock: 15,
  });
  assert.equal(validProd.valid, true);
  if (validProd.valid) {
    assert.equal(validProd.data.nameBn, 'Miniket Rice 5kg');
    assert.equal(validProd.data.stock, 15);
  }
  assert.equal(validateSqlProductPayload({ id: 'p1' }).valid, false);

  assert.equal(
    validateSqlExpensePayload({ id: 'exp-1', title: 'Shop Electricity', amount: 850 }).valid,
    true
  );
  assert.equal(
    validateSqlExpensePayload({ id: 'exp-2', title: 'Bad Expense', amount: -50 }).valid,
    false
  );

  const validUdhar = validateSqlUdharPayload({
    id: 'udhar-1',
    name: 'Rahim Mondal',
    phone: '9800112233',
    currentDue: 450,
  });
  assert.equal(validUdhar.valid, true);
  if (validUdhar.valid) {
    assert.equal(validUdhar.data.village, 'Jathigram');
    assert.equal(validUdhar.data.currentDue, 450);
  }
});

test('Google Forms ID extraction, Drive query escaping, batchUpdate builder, response parser, and store templates work accurately', () => {
  assert.equal(
    extractGoogleFormId('https://docs.google.com/forms/d/1FAIpQLSdAbCdEfGhIjKlMnOpQrStUvWxYz1234/edit'),
    '1FAIpQLSdAbCdEfGhIjKlMnOpQrStUvWxYz1234'
  );
  assert.equal(extractGoogleFormId('1FAIpQLSdAbCdEfGhIjKlMnOpQrStUvWxYz1234'), '1FAIpQLSdAbCdEfGhIjKlMnOpQrStUvWxYz1234');
  assert.equal(extractGoogleFormId('bad'), '');

  const query = buildFormsDriveListQuery("Owner's Feedback");
  assert.ok(query.includes("mimeType = 'application/vnd.google-apps.form'"));
  assert.ok(query.includes("Owner\\'s Feedback"));

  const templatesEn = getStoreFormTemplates('en');
  const templatesBn = getStoreFormTemplates('bn');
  assert.equal(templatesEn.length, 3);
  assert.equal(templatesBn.length, 3);

  const batchReqs = buildBatchUpdateRequestsFromBlueprints(
    templatesEn[0].description,
    templatesEn[0].questions
  );
  assert.equal(batchReqs.length, 1 + templatesEn[0].questions.length);

  const parsedResponses = parseGoogleFormResponses(
    {
      formId: 'f1',
      items: [
        {
          itemId: 'i1',
          title: 'Customer Name',
          questionItem: { question: { questionId: 'q1' } },
        },
        {
          itemId: 'i2',
          title: 'Delivery Rating',
          questionItem: { question: { questionId: 'q2' } },
        },
      ],
    },
    [
      {
        responseId: 'resp-1',
        lastSubmittedTime: '2026-11-25T10:30:00Z',
        respondentEmail: 'buyer@example.com',
        answers: {
          q1: { questionId: 'q1', textAnswers: { answers: [{ value: 'Raju Das' }] } },
          q2: { questionId: 'q2', textAnswers: { answers: [{ value: '5' }] } },
        },
      },
    ]
  );
  assert.equal(parsedResponses.length, 1);
  assert.equal(parsedResponses[0].answers[0].questionTitle, 'Customer Name');
  assert.equal(parsedResponses[0].answers[0].value, 'Raju Das');

  const waUrl = buildFormWhatsAppShareUrl(
    'https://docs.google.com/forms/d/e/test/viewform',
    'Delivery Feedback',
    'en'
  );
  assert.ok(waUrl.startsWith('https://wa.me/?text='));
  assert.ok(waUrl.includes('SHAJAHAN'));
});

test('68. lowStockLogic: severity classification, summary sorting, suggested reorder qty, and transition triggers', () => {
  assert.equal(classifyProductStockSeverity(0, 10), 'out_of_stock');
  assert.equal(classifyProductStockSeverity(5, 10), 'critical');
  assert.equal(classifyProductStockSeverity(6, 10), 'low');
  assert.equal(classifyProductStockSeverity(10, 10), 'low');
  assert.equal(classifyProductStockSeverity(11, 10), null);

  const sampleList = [
    { ...SAMPLE_PRODUCTS[0], id: 'p-healthy', stock: 30, lowStockThreshold: 10, purchaseCost: 100, wholesaleMoq: 5 },
    { ...SAMPLE_PRODUCTS[1], id: 'p-low', stock: 8, lowStockThreshold: 10, purchaseCost: 50, wholesaleMoq: 10 },
    { ...SAMPLE_PRODUCTS[2], id: 'p-crit', stock: 3, lowStockThreshold: 10, purchaseCost: 40, wholesaleMoq: 12 },
    { ...SAMPLE_PRODUCTS[3], id: 'p-oos', stock: 0, lowStockThreshold: 8, purchaseCost: 20, wholesaleMoq: 15 },
  ];

  const summary = computeLowStockSummary(sampleList);
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.outOfStockCount, 1);
  assert.equal(summary.criticalCount, 1);
  assert.equal(summary.lowCount, 1);
  assert.deepEqual(
    summary.items.map((i) => i.product.id),
    ['p-oos', 'p-crit', 'p-low']
  );

  // Reorder qty respects max(wholesaleMoq, threshold*2 - stock)
  assert.equal(computeSuggestedReorderQty(sampleList[3]), 16); // max(15, 16 - 0)
  assert.equal(computeSuggestedReorderQty(sampleList[2]), 17); // max(12, 20 - 3)
  assert.equal(computeSuggestedReorderQty(sampleList[1]), 12); // max(10, 20 - 8)
  assert.equal(summary.totalEstimatedReorderCost, 16 * 20 + 17 * 40 + 12 * 50);

  // Transition detection: only newly crossed or further dropped items trigger
  const nextList = [
    { ...sampleList[0], stock: 10 }, // newly crossed healthy -> low
    { ...sampleList[1], stock: 8 },  // unchanged low -> should NOT re-trigger
    { ...sampleList[2], stock: 1 },  // dropped further while critical -> SHOULD trigger
    { ...sampleList[3], stock: 20 }, // restocked -> should NOT trigger
  ];
  const triggered = detectNewlyTriggeredLowStock(sampleList, nextList);
  assert.deepEqual(
    triggered.map((t) => t.product.id),
    ['p-crit', 'p-healthy']
  );
});

test('69. lowStockLogic: Firestore product mapping, freshness merge, and bilingual WhatsApp reorder list', () => {
  const mapped = mapFirestoreDocToProduct({
    id: 'prod-remote-1',
    sku: 'SMS-999',
    nameEn: 'Mustard Oil 1L',
    nameBn: 'সরিষার তেল ১ লিটার',
    category: 'Staples & Grains',
    mrp: 190,
    salePrice: 175,
    purchaseCost: 155,
    stock: 2,
    lowStockThreshold: 10,
    updatedAt: '2026-11-25T12:00:00.000Z',
  });
  assert.ok(mapped);
  assert.equal(mapped.id, 'prod-remote-1');
  assert.equal(mapped.stock, 2);
  assert.equal(mapped.lowStockThreshold, 10);

  const localBase = [
    {
      ...SAMPLE_PRODUCTS[0],
      id: 'prod-miniket-rice',
      stock: 42,
      imageUrl: '/local-rice.png',
      updatedAt: '2026-11-25T10:00:00.000Z',
    },
  ];
  const remoteUpdates = [
    {
      ...SAMPLE_PRODUCTS[0],
      id: 'prod-miniket-rice',
      stock: 4,
      imageUrl: '',
      updatedAt: '2026-11-25T11:00:00.000Z',
    },
    mapped,
  ];

  const merged = mergeRemoteProductsWithLocal(localBase, remoteUpdates);
  assert.equal(merged.length, 2);
  const updatedRice = merged.find((p) => p.id === 'prod-miniket-rice');
  assert.equal(updatedRice?.stock, 4);
  assert.equal(updatedRice?.imageUrl, '/local-rice.png');

  const summary = computeLowStockSummary(merged);
  const msgEn = buildReorderWhatsAppMessage(summary.items, 'en');
  const msgBn = buildReorderWhatsAppMessage(summary.items, 'bn');
  assert.ok(msgEn.includes('Low-Stock Reorder List'));
  assert.ok(msgEn.includes('SMS-999'));
  assert.ok(msgBn.includes('লো-স্টক রিস্টক তালিকা'));
  const waUrl = buildReorderWhatsAppUrl(summary.items, 'en');
  assert.ok(waUrl.startsWith('https://wa.me/'));
});

test('70. posAnalyticsLogic: Firestore POS bill mapping, deduplicating merge, and Recharts daily summary KPIs', () => {
  const mapped = mapFirestoreDocToPosBill({
    id: 'pos-remote-1',
    billNo: 'POS-9001',
    cashierName: 'Owner',
    customerName: 'Ramesh',
    paymentMethod: 'UPI',
    subtotal: 420,
    discount: 20,
    total: 400,
    createdAt: '2026-11-25T08:30:00.000Z',
  });
  assert.ok(mapped);
  assert.equal(mapped.billId, 'pos-remote-1');
  assert.equal(mapped.paymentMethod, 'UPI');
  assert.equal(mapped.total, 400);
  assert.equal(mapped.synced, true);
  assert.equal(mapFirestoreDocToPosBill({ id: '', total: -10 }), null);

  const localBills = [
    {
      billId: 'pos-local-1',
      billNo: 'POS-8999',
      cashierName: 'Cashier',
      customerName: 'Walk-in',
      customerPhone: '',
      paymentMethod: 'CASH' as const,
      items: [],
      subtotal: 250,
      discount: 0,
      total: 250,
      costTotal: 200,
      createdAt: '2026-11-24T09:00:00.000Z',
      synced: false,
    },
    {
      billId: 'pos-remote-1',
      billNo: 'POS-9001',
      cashierName: 'Owner',
      customerName: 'Ramesh',
      customerPhone: '',
      paymentMethod: 'UPI' as const,
      items: [
        {
          productId: 'p1',
          sku: 'SMS-101',
          nameEn: 'Rice',
          nameBn: 'চাল',
          unit: '5kg',
          mrp: 420,
          unitPrice: 400,
          purchaseCost: 320,
          quantity: 1,
        },
      ],
      subtotal: 420,
      discount: 20,
      total: 400,
      costTotal: 320,
      createdAt: '2026-11-25T08:30:00.000Z',
      synced: false,
    },
  ];
  const merged = mergeRemotePosBillsWithLocal(localBills, [mapped]);
  assert.equal(merged.length, 2);
  const syncedRemote = merged.find((b) => b.billId === 'pos-remote-1');
  assert.equal(syncedRemote?.synced, true);
  assert.equal(syncedRemote?.items.length, 1);

  const refNow = new Date('2026-11-25T10:00:00.000Z');
  const testOrders = [
    {
      ...SAMPLE_ORDERS[0],
      id: 'ord-today-1',
      status: 'Delivered' as const,
      paymentMethod: 'UPI' as const,
      total: 300,
      createdAt: '2026-11-25T07:00:00.000Z',
    },
    {
      ...SAMPLE_ORDERS[0],
      id: 'ord-today-cancelled',
      status: 'Cancelled' as const,
      paymentMethod: 'COD' as const,
      total: 999,
      createdAt: '2026-11-25T07:30:00.000Z',
    },
  ];

  const summary = buildPosSalesDashboardSummary(testOrders, merged, 7, refNow);
  assert.equal(summary.points.length, 7);
  assert.equal(summary.todaySales, 700); // 400 POS + 300 Online (cancelled 999 excluded)
  assert.equal(summary.periodTotal, 950); // 700 + 250 yesterday
  assert.equal(summary.posTotal, 650);
  assert.equal(summary.onlineTotal, 300);
  assert.equal(summary.totalTransactions, 3);
  assert.equal(summary.paymentSplit.upi, 700);
  assert.equal(summary.paymentSplit.cash, 250);
  assert.equal(summary.paymentSplit.due, 0);
  assert.equal(summary.peakDay?.totalRevenue, 700);
});

test('71. docsLogic & Workspace Scopes: Google Doc ID extraction, Drive query escaping, text parsing, append requests, templates, and 35 combined scopes', () => {
  assert.equal(
    extractGoogleDocId('https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz1234/edit?tab=t.0'),
    '1AbCdEfGhIjKlMnOpQrStUvWxYz1234'
  );
  assert.equal(extractGoogleDocId('1AbCdEfGhIjKlMnOpQrStUvWxYz1234'), '1AbCdEfGhIjKlMnOpQrStUvWxYz1234');
  assert.equal(extractGoogleDocId('short'), null);

  const query = buildDocsDriveListQuery("Shajahan's Report");
  assert.ok(query.includes("mimeType='application/vnd.google-apps.document'"));
  assert.ok(query.includes("Shajahan\\'s Report"));

  const parsed = extractPlainTextFromGoogleDoc({
    documentId: 'doc-1234567890',
    title: 'Daily Closing Report',
    body: {
      content: [
        {
          startIndex: 1,
          endIndex: 25,
          paragraph: { elements: [{ textRun: { content: 'SHAJAHAN MINI SUPER STORE\n' } }] },
        },
        {
          startIndex: 25,
          endIndex: 50,
          table: {
            tableRows: [
              {
                tableCells: [
                  { content: [{ paragraph: { elements: [{ textRun: { content: 'Sales' } }] } }] },
                  { content: [{ paragraph: { elements: [{ textRun: { content: '₹1200' } }] } }] },
                ],
              },
            ],
          },
        },
      ],
    },
  });
  assert.equal(parsed.title, 'Daily Closing Report');
  assert.ok(parsed.plainText.includes('SHAJAHAN MINI SUPER STORE'));
  assert.ok(parsed.plainText.includes('Sales | ₹1200'));
  assert.equal(parsed.endIndex, 50);
  assert.ok(parsed.wordCount >= 5);

  const appendReqs = buildAppendTextBatchRequests('Evening cash tallied cleanly.', parsed.endIndex);
  assert.equal(appendReqs.length, 1);
  assert.deepEqual(appendReqs[0], {
    insertText: {
      location: { index: 49 },
      text: '\n\nEvening cash tallied cleanly.\n',
    },
  });
  assert.equal(buildAppendTextBatchRequests('   ', 10).length, 0);

  const templatesEn = getStoreDocTemplates(
    {
      products: SAMPLE_PRODUCTS,
      orders: SAMPLE_ORDERS,
      posBills: [],
      grossRevenue: 15000,
      netProfit: 3200,
    },
    'en'
  );
  const templatesBn = getStoreDocTemplates(
    {
      products: SAMPLE_PRODUCTS,
      orders: SAMPLE_ORDERS,
      posBills: [],
      grossRevenue: 15000,
      netProfit: 3200,
    },
    'bn'
  );
  assert.equal(templatesEn.length, 3);
  assert.equal(templatesBn.length, 3);
  assert.ok(templatesEn[0].bodyText.includes('s7152854891@slc'));
  assert.ok(templatesEn[1].bodyText.includes('REORDER LINE ITEMS'));

  assert.ok(GOOGLE_DOCS_SCOPES.includes('https://www.googleapis.com/auth/documents'));
  assert.ok(GOOGLE_DOCS_SCOPES.includes('https://www.googleapis.com/auth/documents.readonly'));
  assert.ok(GOOGLE_WORKSPACE_SCOPES.includes('https://www.googleapis.com/auth/documents'));
  assert.ok(GOOGLE_WORKSPACE_SCOPES.includes('https://www.googleapis.com/auth/documents.readonly'));
  assert.equal(GOOGLE_WORKSPACE_SCOPES.length, 35);
});

test('72. posSplitPayment: CASH + UPI linked calculation, validation, UPI-only QR URI, bilingual receipts, Firestore sync mapping, and Cash/UPI accounting', () => {
  // 1. Linked split calculations (both directions)
  const fromCash = calculateSplitPaymentAmounts(292, 'cash', 100);
  assert.deepEqual(fromCash, { cashAmount: 100, upiAmount: 192 });

  const fromUpi = calculateSplitPaymentAmounts(292, 'upi', 192);
  assert.deepEqual(fromUpi, { cashAmount: 100, upiAmount: 192 });

  const decimalSplit = calculateSplitPaymentAmounts(150.5, 'cash', 50.25);
  assert.deepEqual(decimalSplit, { cashAmount: 50.25, upiAmount: 100.25 });

  // 2. Validation rules (non-negative & exact sum = Grand Total)
  assert.equal(validateSplitPayment(292, 100, 192).valid, true);
  assert.equal(validateSplitPayment(292, -10, 302).valid, false);
  assert.equal(validateSplitPayment(292, -10, 302).reason, 'negative');
  assert.equal(validateSplitPayment(292, 350, -58).valid, false);
  assert.equal(validateSplitPayment(292, 350, -58).reason, 'negative');
  assert.equal(validateSplitPayment(292, 100, 100).valid, false);
  assert.equal(validateSplitPayment(292, 100, 100).reason, 'mismatch');

  // 3. Dynamic UPI URI generated strictly for the UPI portion
  const upiUri = buildUpiUri(fromCash.upiAmount, 'SMS-9008');
  assert.ok(upiUri.includes('pa=s7152854891@slc'));
  assert.ok(upiUri.includes('am=192.00'));
  assert.ok(!upiUri.includes('am=292.00'));

  // 4. Bilingual labels & WhatsApp receipt text
  const splitBill = {
    billId: 'pos-split-1',
    billNo: 'SMS-9008',
    cashierName: 'Sahajan Ali',
    customerName: 'Walk-in Customer',
    customerPhone: '',
    paymentMethod: 'CASH_UPI' as const,
    cashAmount: 100,
    upiAmount: 192,
    items: [],
    subtotal: 292,
    discount: 0,
    total: 292,
    costTotal: 220,
    createdAt: '2026-11-26T09:00:00.000Z',
    synced: true,
  };
  assert.equal(formatPosPaymentLabel(splitBill, 'en'), 'Cash ₹100 + UPI ₹192');
  assert.equal(formatPosPaymentLabel(splitBill, 'bn'), 'ক্যাশ ₹100 + ইউপিআই ₹192');

  const waUrl = buildReceiptWhatsAppUrl({
    billNo: splitBill.billNo,
    customerName: splitBill.customerName,
    items: [{ name: 'Rice', quantity: 1, unitPrice: 292 }],
    subtotal: 292,
    discount: 0,
    total: 292,
    paymentMethod: splitBill.paymentMethod,
    cashAmount: splitBill.cashAmount,
    upiAmount: splitBill.upiAmount,
  });
  const decodedWa = decodeURIComponent(waUrl);
  assert.ok(decodedWa.includes('Payment: Cash ₹100 + UPI ₹192'));

  // 5. Firestore mapping preserves CASH_UPI + cashAmount + upiAmount
  const mappedSplit = mapFirestoreDocToPosBill({
    billId: 'pos-split-1',
    billNo: 'SMS-9008',
    paymentMethod: 'CASH_UPI',
    cashAmount: 100,
    upiAmount: 192,
    total: 292,
    createdAt: '2026-11-26T09:00:00.000Z',
  });
  assert.ok(mappedSplit);
  assert.equal(mappedSplit.paymentMethod, 'CASH_UPI');
  assert.equal(mappedSplit.cashAmount, 100);
  assert.equal(mappedSplit.upiAmount, 192);
  assert.deepEqual(resolvePosBillPaymentAmounts(mappedSplit), { cash: 100, upi: 192, due: 0 });

  // 6. POS Sales Dashboard & Admin Dashboard split accounting adds Cash -> Cash Collected & UPI -> UPI Collected
  const refNow = new Date('2026-11-26T10:00:00.000Z');
  const pureCashBill = { ...splitBill, billId: 'pos-cash-1', billNo: 'SMS-9009', paymentMethod: 'CASH' as const, cashAmount: 200, upiAmount: 0, total: 200 };
  const pureUpiBill = { ...splitBill, billId: 'pos-upi-1', billNo: 'SMS-9010', paymentMethod: 'UPI' as const, cashAmount: 0, upiAmount: 300, total: 300 };
  const dueBill = { ...splitBill, billId: 'pos-due-1', billNo: 'SMS-9011', paymentMethod: 'DUE' as const, cashAmount: 0, upiAmount: 0, total: 50 };

  const salesSummary = buildPosSalesDashboardSummary([], [splitBill, pureCashBill, pureUpiBill, dueBill], 7, refNow);
  assert.equal(salesSummary.paymentSplit.cash, 300); // 100 (split) + 200 (cash)
  assert.equal(salesSummary.paymentSplit.upi, 492);  // 192 (split) + 300 (upi)
  assert.equal(salesSummary.paymentSplit.due, 50);

  const collections = calculatePaymentCollections([], [splitBill, pureCashBill, pureUpiBill, dueBill]);
  assert.equal(collections.cashCollected, 300);
  assert.equal(collections.upiCollected, 492);
  assert.equal(collections.dueTotal, 50);
  assert.equal(collections.posCashCollected, 300);
  assert.equal(collections.posUpiCollected, 492);
});

test('73. configurableLowStockThreshold: global vs per-product modes, clamping, custom restock qty, and CSV export', () => {
  // 1. Settings normalization & bounds clamping
  assert.equal(clampLowStockThreshold(-5), 1);
  assert.equal(clampLowStockThreshold(5000), 1000);
  assert.equal(clampLowStockThreshold(25.9), 25);

  const normalizedGlobal = normalizeLowStockSettings({
    mode: 'global',
    globalThreshold: 30,
    updatedBy: 'Store Manager',
  });
  assert.equal(normalizedGlobal.id, 'inventoryAlerts');
  assert.equal(normalizedGlobal.mode, 'global');
  assert.equal(normalizedGlobal.globalThreshold, 30);

  const normalizedPerProduct = normalizeLowStockSettings({
    mode: 'per_product',
    globalThreshold: 12,
  });
  assert.equal(normalizedPerProduct.mode, 'per_product');

  // 2. Effective threshold switches cleanly between global and per-product modes
  const items = [
    { ...SAMPLE_PRODUCTS[0], id: 'p-1', sku: 'SKU-1', nameEn: 'Rice 5kg', stock: 28, lowStockThreshold: 10, purchaseCost: 260, wholesaleMoq: 5 },
    { ...SAMPLE_PRODUCTS[1], id: 'p-2', sku: 'SKU-2', nameEn: 'Soap Pack', stock: 7, lowStockThreshold: 8, purchaseCost: 90, wholesaleMoq: 10 },
    { ...SAMPLE_PRODUCTS[2], id: 'p-3', sku: 'SKU-3', nameEn: 'Tea 250g', stock: 50, lowStockThreshold: 12, purchaseCost: 100, wholesaleMoq: 10 },
  ];

  assert.equal(resolveEffectiveThreshold(items[0], normalizedGlobal), 30);
  assert.equal(resolveEffectiveThreshold(items[0], normalizedPerProduct), 10);

  // Under global threshold <= 30, both Rice (28) and Soap (7) are highlighted
  const globalSummary = computeLowStockSummary(items, normalizedGlobal);
  assert.equal(globalSummary.totalCount, 2);
  assert.deepEqual(
    globalSummary.items.map((i) => i.product.id),
    ['p-2', 'p-1']
  );

  // Under per-product threshold, only Soap (7 <= 8) is highlighted
  const perProductSummary = computeLowStockSummary(items, normalizedPerProduct);
  assert.equal(perProductSummary.totalCount, 1);
  assert.equal(perProductSummary.items[0].product.id, 'p-2');

  // 3. Custom restock quantities reflect in both CSV and WhatsApp restock list
  const customQty = { 'p-1': 40, 'p-2': 25 };
  const csv = buildRestockListCsv(globalSummary.items, customQty);
  assert.ok(csv.includes('SKU,Product Name (EN)'));
  assert.ok(csv.includes('SKU-1'));
  assert.ok(csv.includes('40'));
  assert.ok(csv.includes('SKU-2'));
  assert.ok(csv.includes('25'));

  const waMsg = buildReorderWhatsAppMessage(globalSummary.items, 'en', customQty);
  assert.ok(waMsg.includes('Reorder: +40'));
  assert.ok(waMsg.includes('Reorder: +25'));
  assert.ok(waMsg.includes('65 units'));
});

test('74. gameTopUpModule: UTR validation, pack profit, sales/profit reporting, WhatsApp link, and Firestore sync rules', () => {
  // 1. UTR sanitization & strict 12-digit validation
  assert.equal(sanitizeUtrInput('UTR-6331 9482 011599'), '633194820115');
  assert.equal(isValidUtrNumber('633194820115'), true);
  assert.equal(isValidUtrNumber('63319482011'), false);
  assert.equal(isValidUtrNumber('63319482011A'), false);

  // 2. Pack profit & margin calculation
  const margin = computePackProfit(380, 350);
  assert.equal(margin.profit, 30);
  assert.equal(margin.marginPercent, 7.9);

  // 3. Submission validation enforces Player UID, 10-digit phone, and 12-digit UTR
  const bgmi = DEFAULT_TOPUP_GAMES[0];
  const pack325 = bgmi.packs[1];
  assert.equal(
    validateTopUpSubmission({
      game: bgmi,
      pack: pack325,
      targetId: '5194820341',
      customerName: 'Arjun Roy',
      customerPhone: '9832451120',
      utrNumber: '12345',
    }).valid,
    false
  );
  const validSub = validateTopUpSubmission({
    game: bgmi,
    pack: pack325,
    targetId: '5194820341',
    customerName: 'Arjun Roy',
    customerPhone: '+91 9832451120',
    utrNumber: '633194820115',
  });
  assert.equal(validSub.valid, true);
  assert.equal(validSub.cleanPhone, '9832451120');
  assert.equal(validSub.cleanUtr, '633194820115');

  // 4. Metrics, sorting, customer filtering, and WhatsApp URL
  const nowIso = new Date().toISOString();
  const pendingOrd = { ...SAMPLE_TOPUP_ORDERS[0], id: 'topup-live-1', createdAt: nowIso, updatedAt: nowIso };
  const completedOrd = {
    ...SAMPLE_TOPUP_ORDERS[1],
    id: 'topup-live-2',
    amount: 500,
    costPrice: 470,
    profit: 30,
    status: 'Completed' as const,
    redeemCode: 'GPLY-1111-2222-3333',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const rejectedOrd = {
    ...SAMPLE_TOPUP_ORDERS[0],
    id: 'topup-live-3',
    orderCode: 'TOP-2003',
    amount: 750,
    costPrice: 695,
    profit: 55,
    status: 'Rejected' as const,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const metrics = computeTopUpMetrics([completedOrd, pendingOrd, rejectedOrd]);
  assert.equal(metrics.pendingCount, 1);
  assert.equal(metrics.completedCount, 1);
  assert.equal(metrics.rejectedCount, 1);
  assert.equal(metrics.completedRevenue, 500);
  assert.equal(metrics.completedProfit, 30);

  const sorted = sortTopUpOrdersPendingFirst([rejectedOrd, completedOrd, pendingOrd]);
  assert.equal(sorted[0].status, 'Pending Verification');

  const matched = filterCustomerTopUpOrders([pendingOrd, completedOrd], null, [], 'GPLY');
  assert.equal(matched.length, 0);
  const matchedByCode = filterCustomerTopUpOrders([pendingOrd, completedOrd], null, [], 'TOP-2000');
  assert.equal(matchedByCode.length, 1);
  assert.equal(matchedByCode[0].redeemCode, 'GPLY-1111-2222-3333');

  const waUrl = buildTopUpCustomerWhatsAppUrl(completedOrd, 'en');
  assert.ok(waUrl.startsWith('https://wa.me/919832451120?text='));
  assert.ok(decodeURIComponent(waUrl).includes('GPLY-1111-2222-3333'));

  // 5. Financial summary, payment collections & daily revenue include ONLY Completed top-up orders
  const fin = calculateFinancialSummary([], [], [], [pendingOrd, completedOrd, rejectedOrd]);
  assert.equal(fin.grossRevenue, 500);
  assert.equal(fin.grossProfit, 30);
  assert.equal(fin.netProfit, 30);

  const payCol = calculatePaymentCollections([], [], [pendingOrd, completedOrd, rejectedOrd]);
  assert.equal(payCol.upiCollected, 500);
  assert.equal(payCol.topUpUpiCollected, 500);

  const series = buildDailyRevenueSeries([], [], 7, new Date(nowIso), [pendingOrd, completedOrd, rejectedOrd]);
  assert.equal(series.periodTotal, 500);

  // 6. Firestore payload round-trip & sync queue gating
  const payload = buildFirestoreTopUpOrderPayload(completedOrd);
  assert.equal(payload.paymentMethod, 'UPI');
  const hydrated = mapFirestoreDocToTopUpOrder(payload);
  assert.ok(hydrated);
  assert.equal(hydrated.redeemCode, 'GPLY-1111-2222-3333');

  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'topUpOrders',
        docId: 'topup-1795760999999',
        operation: 'create',
        payload: {
          id: 'topup-1795760999999',
          status: 'Pending Verification',
          paymentMethod: 'UPI',
          utrNumber: '633194820115',
        },
      },
      false,
      null
    ),
    { allowed: true, createOnly: true }
  );
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'topUpOrders',
        docId: 'topup-1795760999999',
        operation: 'create',
        payload: {
          id: 'topup-1795760999999',
          status: 'Pending Verification',
          paymentMethod: 'COD',
          utrNumber: '123',
        },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false }
  );
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'topUpOrders',
        docId: 'topup-1795760999999',
        operation: 'write',
        payload: { id: 'topup-1795760999999', status: 'Completed' },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false }
  );
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'topUpGames',
        docId: 'game-bgmi-uc',
        operation: 'write',
        payload: { id: 'game-bgmi-uc' },
      },
      true,
      'owner-uid'
    ),
    { allowed: true, createOnly: false }
  );
});

test('75. eCommissionSystem: rate calculations, duplicate prevention, referral resolution, wallet summaries, and Firestore sync gating', () => {
  const rules = normalizeCommissionRules({
    ...DEFAULT_COMMISSION_RULES,
    deliveryMode: 'fixed',
    deliveryFixedAmount: 20,
    deliveryBonusEnabled: true,
    deliveryBonusMinOrder: 500,
    deliveryBonusAmount: 10,
    pickerEnabled: true,
    pickerFixedAmount: 5,
    retailerGroceryPercent: 3,
    retailerTopUpPercent: 4,
    customerReferralEnabled: true,
    customerReferralAmount: 25,
    customerReferralMinOrder: 200,
  });

  // 1. Delivery Rider Commission (fixed + bonus, percentage + bonus)
  assert.equal(calculateDeliveryCommission(350, rules).amount, 20);
  assert.equal(calculateDeliveryCommission(600, rules).amount, 30); // ₹20 + ₹10 bonus
  const pctRules = normalizeCommissionRules({
    ...rules,
    deliveryMode: 'percentage',
    deliveryPercent: 4,
  });
  assert.equal(calculateDeliveryCommission(400, pctRules).amount, 16); // 4% of 400
  assert.equal(calculateDeliveryCommission(500, pctRules).amount, 30); // 4% of 500 (20) + ₹10 bonus

  // 2. Picker Commission (enabled vs disabled)
  assert.equal(calculatePickerCommission(rules).amount, 5);
  assert.equal(calculatePickerCommission({ ...rules, pickerEnabled: false }).amount, 0);

  // 3. Retailer / Agent Commission (grocery % & game top-up %)
  assert.equal(calculateRetailerOrderCommission(1000, 'grocery', rules).amount, 30); // 3%
  assert.equal(calculateRetailerOrderCommission(500, 'topup', rules).amount, 20); // 4%

  // 4. Customer Referral First-Order Eligibility & Self-Referral Guard
  const referrer = {
    memberId: 'cust-ref-1',
    memberName: 'Priya Das',
    memberRole: 'customer' as const,
    memberPhone: '9800112233',
    referralCode: generateMemberReferralCode('customer', 'cust-ref-1', 'Priya Das'),
  };
  assert.equal(
    isEligibleForFirstOrderCustomerReferral({
      customerPhone: '9911223344',
      referrerPhone: referrer.memberPhone,
      currentOrderId: 'ord-new-1',
      orderTotal: 250,
      rules,
      allOrders: [],
      allTopUpOrders: [],
    }),
    true
  );
  // Below min order total blocked
  assert.equal(
    isEligibleForFirstOrderCustomerReferral({
      customerPhone: '9911223344',
      referrerPhone: referrer.memberPhone,
      currentOrderId: 'ord-new-2',
      orderTotal: 150,
      rules,
      allOrders: [],
      allTopUpOrders: [],
    }),
    false
  );
  // Self-referral blocked
  assert.equal(
    isEligibleForFirstOrderCustomerReferral({
      customerPhone: '9800112233',
      referrerPhone: referrer.memberPhone,
      currentOrderId: 'ord-self',
      orderTotal: 400,
      rules,
      allOrders: [],
      allTopUpOrders: [],
    }),
    false
  );
  // Second delivered order for same customer phone blocked
  assert.equal(
    isEligibleForFirstOrderCustomerReferral({
      customerPhone: '9911223344',
      referrerPhone: referrer.memberPhone,
      currentOrderId: 'ord-second',
      orderTotal: 400,
      rules,
      allOrders: [
        {
          ...SAMPLE_ORDERS[0],
          id: 'ord-prev-delivered',
          customerPhone: '9911223344',
          status: 'Delivered',
        },
      ],
      allTopUpOrders: [],
    }),
    false
  );

  // 5. Referral code sanitization & owner lookup
  assert.equal(sanitizeReferralCode(' shj-ret-ret1! '), 'SHJ-RET-RET1');
  const members = [
    referrer,
    {
      memberId: 'ret-1',
      memberName: 'Biswas Kirana',
      memberRole: 'retailer' as const,
      memberPhone: '9832011122',
      referralCode: generateMemberReferralCode('retailer', 'ret-1', 'Biswas Kirana'),
    },
  ];
  assert.equal(resolveReferralCodeOwner('shj-ret-ret1', members)?.memberId, 'ret-1');
  assert.equal(resolveReferralCodeOwner('UNKNOWN-CODE', members), null);

  // 6. Strict duplicate credit prevention per Order ID & Trigger Type
  const detId = buildDeterministicCommissionEntryId('delivery_order', 'ord-101', 'staff-delivery');
  assert.equal(detId, 'comm-delivery-ord-101-staff-delivery');
  const nowIso = new Date().toISOString();
  const entry1 = {
    id: detId,
    triggerType: 'delivery_order' as const,
    sourceOrderId: 'ord-101',
    sourceOrderCode: 'SMS-101',
    orderTotal: 600,
    beneficiaryId: 'staff-delivery',
    beneficiaryName: 'Imran Rider',
    beneficiaryRole: 'delivery' as const,
    beneficiaryPhone: '9647551208',
    rateLabel: 'Fixed ₹20 + ₹10 bonus',
    amount: 30,
    status: 'Pending' as const,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const entryPaid = {
    id: buildDeterministicCommissionEntryId('delivery_order', 'ord-100', 'staff-delivery'),
    triggerType: 'delivery_order' as const,
    sourceOrderId: 'ord-100',
    sourceOrderCode: 'SMS-100',
    orderTotal: 400,
    beneficiaryId: 'staff-delivery',
    beneficiaryName: 'Imran Rider',
    beneficiaryRole: 'delivery' as const,
    beneficiaryPhone: '9647551208',
    rateLabel: 'Fixed ₹20',
    amount: 20,
    status: 'Paid' as const,
    payoutId: 'payout-1',
    paidAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  assert.equal(hasDuplicateCommissionForOrder([entry1], 'delivery_order', 'ord-101', 'staff-delivery'), true);
  assert.equal(hasDuplicateCommissionForOrder([entry1], 'delivery_order', 'ord-102', 'staff-delivery'), false);

  // 7. Overview, Member Breakdown & Wallet Aggregation
  const payouts = [
    {
      id: 'payout-1',
      receiptNo: 'ECOM-1001',
      beneficiaryId: 'staff-delivery',
      beneficiaryName: 'Imran Rider',
      beneficiaryRole: 'delivery' as const,
      beneficiaryPhone: '9647551208',
      amount: 20,
      paymentMode: 'UPI' as const,
      entryCount: 1,
      expenseId: 'exp-comm-1',
      settledBy: 'Sahajan Ali',
      createdAt: nowIso,
    },
  ];
  const overview = computeCommissionOverview([entry1, entryPaid], payouts, []);
  assert.equal(overview.totalGenerated, 50);
  assert.equal(overview.pendingPayouts, 30);
  assert.equal(overview.totalPaidOut, 20);

  const wallet = computeMemberWalletSummary('staff-delivery', [entry1, entryPaid], payouts, []);
  assert.equal(wallet.pendingBalance, 30);
  assert.equal(wallet.totalPaidOut, 20);
  assert.equal(wallet.todaysEarnings, 50);

  const summaries = buildMemberCommissionSummaries(
    [entry1, entryPaid],
    payouts,
    [],
    [
      {
        memberId: 'staff-delivery',
        memberName: 'Imran Rider',
        memberRole: 'delivery',
        memberPhone: '9647551208',
        referralCode: 'SHJ-RDR-DELIVERY',
      },
    ]
  );
  assert.equal(summaries[0].pendingBalance, 30);
  assert.equal(summaries[0].paidAmount, 20);
  assert.equal(summaries[0].totalEarned, 50);

  // 8. WhatsApp Share & Payout Receipt URLs
  const shareUrl = buildReferralWhatsAppShareUrl('SHJ-RET-RET1', 'Biswas Kirana', 'en');
  assert.ok(shareUrl.startsWith('https://wa.me/?text='));
  assert.ok(decodeURIComponent(shareUrl).includes('SHJ-RET-RET1'));
  const receiptWa = buildPayoutReceiptWhatsAppUrl(payouts[0], 'en');
  assert.ok(receiptWa.startsWith('https://wa.me/919647551208?text='));
  assert.ok(decodeURIComponent(receiptWa).includes('ECOM-1001'));

  // 9. Firestore Sync Queue Gating for E-Commission collections
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'commissionPayoutRequests',
        docId: 'creq-1',
        operation: 'create',
        payload: { id: 'creq-1', status: 'Pending', amount: 30 },
      },
      false,
      null
    ),
    { allowed: true, createOnly: true }
  );
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'commissionPayoutRequests',
        docId: 'creq-2',
        operation: 'create',
        payload: { id: 'creq-2', status: 'Settled', amount: 30 },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false }
  );
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'commissionEntries',
        docId: detId,
        operation: 'write',
        payload: { id: detId },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false }
  );
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'commissionPayouts',
        docId: 'payout-1',
        operation: 'write',
        payload: { id: 'payout-1' },
      },
      true,
      'owner-uid'
    ),
    { allowed: true, createOnly: false }
  );
});

test('76. onlineDocumentApplySystem: catalog, code generator, validation, 5-step tracker, WhatsApp & receipt HTML, revenue/cash-UPI integration, and Firestore sync rules', () => {
  // 1. Pre-populated West Bengal & India document services catalog
  assert.ok(DEFAULT_DOCUMENT_SERVICES.length >= 7);
  const panSvc = DEFAULT_DOCUMENT_SERVICES.find((s) => s.id === 'doc-pan-card')!;
  assert.ok(panSvc && panSvc.fee > 0 && panSvc.requiredDocsEn.length >= 3);

  // 2. Unique Application ID generator (DOC-2026-001 -> DOC-2026-003)
  const samples = buildSampleDocumentApplications();
  assert.equal(generateDocumentApplicationCode(samples, 2026), 'DOC-2026-003');
  assert.equal(generateDocumentApplicationCode([], 2026), 'DOC-2026-001');

  // 3. Validation enforces applicant fields & 12-digit UTR for UPI_PREPAID
  assert.equal(
    validateDocumentApplicationInput({
      service: panSvc,
      applicantName: 'Arup Sen',
      parentName: 'Bimal Sen',
      dob: '1999-04-12',
      mobile: '9832112233',
      address: 'Jathigram, West Bengal',
      paymentOption: 'UPI_PREPAID',
      utrNumber: '12345',
    }).valid,
    false
  );
  const validUpi = validateDocumentApplicationInput({
    service: panSvc,
    applicantName: 'Arup Sen',
    parentName: 'Bimal Sen',
    dob: '1999-04-12',
    mobile: '+91 9832112233',
    mobileVerified: true,
    address: 'Jathigram, West Bengal',
    paymentOption: 'UPI_PREPAID',
    utrNumber: '428911223344',
  });
  assert.equal(validUpi.valid, true);
  assert.equal(validUpi.cleanMobile, '9832112233');
  assert.equal(validUpi.cleanUtr, '428911223344');

  const validShopPay = validateDocumentApplicationInput({
    service: panSvc,
    applicantName: 'Arup Sen',
    parentName: 'Bimal Sen',
    dob: '1999-04-12',
    mobile: '9832112233',
    mobileVerified: true,
    address: 'Jathigram, West Bengal',
    paymentOption: 'PAY_AT_SHOP',
  });
  assert.equal(validShopPay.valid, true);

  // 4. 5-step progress mapping & queue priority sorting (Action Needed & Submitted first)
  assert.equal(getDocumentProgressStepIndex('Submitted'), 0);
  assert.equal(getDocumentProgressStepIndex('Docs Verified'), 1);
  assert.equal(getDocumentProgressStepIndex('Applied Online'), 2);
  assert.equal(getDocumentProgressStepIndex('Ready for Pickup'), 3);
  assert.equal(getDocumentProgressStepIndex('Completed'), 4);
  assert.equal(getDocumentProgressStepIndex('Action Needed'), 0);

  const nowIso = new Date().toISOString();
  const paidUpiApp = {
    ...samples[0],
    id: 'docapp-paid-upi',
    applicationCode: 'DOC-2026-010',
    fee: 220,
    paymentMode: 'UPI' as const,
    paymentStatus: 'Paid' as const,
    status: 'Ready for Pickup' as const,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const paidCashApp = {
    ...samples[1],
    id: 'docapp-paid-cash',
    applicationCode: 'DOC-2026-011',
    fee: 180,
    paymentMode: 'CASH' as const,
    paymentStatus: 'Paid' as const,
    status: 'Completed' as const,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const unpaidActionApp = {
    ...samples[1],
    id: 'docapp-action',
    applicationCode: 'DOC-2026-012',
    fee: 350,
    paymentMode: 'CASH' as const,
    paymentStatus: 'Pending' as const,
    status: 'Action Needed' as const,
    ownerNote: 'Please upload clearer Aadhaar back photo',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const sorted = sortDocumentApplicationsQueue([paidCashApp, paidUpiApp, unpaidActionApp]);
  assert.equal(sorted[0].status, 'Action Needed');

  // 5. Metrics + Financial Summary + Cash/UPI Collections + Daily Revenue Series
  const metrics = computeDocumentApplyMetrics([paidUpiApp, paidCashApp, unpaidActionApp]);
  assert.equal(metrics.total, 3);
  assert.equal(metrics.actionNeededCount, 1);
  assert.equal(metrics.readyCount, 1);
  assert.equal(metrics.completedCount, 1);
  assert.equal(metrics.paidRevenue, 400); // 220 + 180 (unpaid 350 excluded)
  assert.equal(metrics.upiCollected, 220);
  assert.equal(metrics.cashCollected, 180);

  const fin = calculateFinancialSummary([], [], [], [], [paidUpiApp, paidCashApp, unpaidActionApp]);
  assert.equal(fin.grossRevenue, 400);
  assert.equal(fin.grossProfit, 400);
  assert.equal(fin.netProfit, 400);

  const payCols = calculatePaymentCollections([], [], [], [paidUpiApp, paidCashApp, unpaidActionApp]);
  assert.equal(payCols.cashCollected, 180);
  assert.equal(payCols.upiCollected, 220);
  assert.equal(payCols.docCashCollected, 180);
  assert.equal(payCols.docUpiCollected, 220);

  const daily = buildDailyRevenueSeries([], [], 7, new Date(nowIso), [], [paidUpiApp, paidCashApp, unpaidActionApp]);
  assert.equal(daily.periodTotal, 400);

  // 6. Customer filter, WhatsApp builders & Acknowledgement HTML
  const foundByCode = filterCustomerDocumentApplications([paidUpiApp, unpaidActionApp], null, [], 'DOC-2026-012');
  assert.equal(foundByCode.length, 1);
  assert.equal(foundByCode[0].ownerNote, 'Please upload clearer Aadhaar back photo');

  const sendDocsWa = buildDocumentWhatsAppSendDocsUrl(panSvc, { applicantName: 'Arup Sen', mobile: '9832112233' }, 'en');
  assert.ok(sendDocsWa.startsWith('https://wa.me/918001700176?text='));
  assert.ok(decodeURIComponent(sendDocsWa).includes('PAN Card'));

  const statusWa = buildDocumentStatusWhatsAppUrl(paidUpiApp, 'en');
  assert.ok(statusWa.startsWith('https://wa.me/919832445511?text='));
  assert.ok(decodeURIComponent(statusWa).includes('DOC-2026-010'));

  const ackHtml = buildDocumentAcknowledgementHtml(paidUpiApp, 'en');
  assert.ok(ackHtml.includes('DOC-2026-010'));
  assert.ok(ackHtml.includes('NSDL-881209441022112'));

  // 7. Firestore payload round-trip & sync queue gating
  const payload = buildFirestoreDocumentApplicationPayload(paidUpiApp);
  const mapped = mapFirestoreDocToDocumentApplication(paidUpiApp.id, payload);
  assert.ok(mapped);
  assert.equal(mapped.applicationCode, 'DOC-2026-010');
  assert.equal(mapped.finalDocument?.fileName, 'PAN_Ack_DOC-2026-001.txt');

  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'documentApplications',
        docId: 'docapp-live-99',
        operation: 'create',
        payload: {
          id: 'docapp-live-99',
          status: 'Submitted',
          paymentStatus: 'Pending',
          paymentOption: 'UPI_PREPAID',
          utrNumber: '428911223344',
          mobileVerified: true,
        },
      },
      false,
      null
    ),
    { allowed: true, createOnly: true }
  );
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'documentApplications',
        docId: 'docapp-live-99',
        operation: 'create',
        payload: {
          id: 'docapp-live-99',
          status: 'Completed',
          paymentStatus: 'Paid',
          paymentOption: 'PAY_AT_SHOP',
        },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false }
  );
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'documentServices',
        docId: 'doc-pan-card',
        operation: 'write',
        payload: { id: 'doc-pan-card' },
      },
      true,
      'owner-uid'
    ),
    { allowed: true, createOnly: false }
  );
});

test('77. documentApplyMobileOtpAndLiveOtp: 6-digit verification OTP, resend timer, mobileVerified gate, live OTP coordination, priority queue, and strict Firestore clearing', () => {
  // 1. 6-digit OTP generator, format validators, resend timer constant & mobile masking
  assert.equal(OTP_RESEND_SECONDS, 60);
  const otp = generateSixDigitOtp();
  assert.equal(isValidSixDigitOtp(otp), true);
  assert.equal(isValidSixDigitOtp('12345'), false);
  assert.equal(isValidSixDigitOtp('12345a'), false);
  assert.equal(isValidLiveOtpCode('1234'), true);
  assert.equal(isValidLiveOtpCode('654321'), true);
  assert.equal(isValidLiveOtpCode('12345678'), true);
  assert.equal(isValidLiveOtpCode('123'), false);
  assert.equal(isValidLiveOtpCode('123456789'), false);
  assert.equal(isValidLiveOtpCode('12ab56'), false);
  assert.equal(maskMobileNumber('9832998877'), '+91 ******8877');

  // 2. Submission validation strictly rejects unverified mobile numbers (enforces mobileVerified === true)
  const panSvc = DEFAULT_DOCUMENT_SERVICES.find((s) => s.id === 'doc-pan-card')!;
  const blockedUnverified = validateDocumentApplicationInput({
    service: panSvc,
    applicantName: 'Arup Sen',
    parentName: 'Bimal Sen',
    dob: '1999-04-12',
    mobile: '9832998877',
    mobileVerified: false,
    address: 'Jathigram, West Bengal',
    paymentOption: 'PAY_AT_SHOP',
  });
  assert.equal(blockedUnverified.valid, false);
  assert.ok(blockedUnverified.errorEn?.toLowerCase().includes('otp'));
  assert.ok(blockedUnverified.errorBn?.includes('OTP'));

  const allowedVerified = validateDocumentApplicationInput({
    service: panSvc,
    applicantName: 'Arup Sen',
    parentName: 'Bimal Sen',
    dob: '1999-04-12',
    mobile: '9832998877',
    mobileVerified: true,
    address: 'Jathigram, West Bengal',
    paymentOption: 'PAY_AT_SHOP',
  });
  assert.equal(allowedVerified.valid, true);

  // 3. WhatsApp verification OTP & Live OTP alert URLs include customer phone + privacy notice
  const verifyWa = buildVerificationOtpWhatsAppUrl('9832998877', '482910', 'en');
  assert.ok(verifyWa.startsWith('https://wa.me/919832998877?text='));
  assert.ok(decodeURIComponent(verifyWa).includes('482910'));

  const baseApp = buildSampleDocumentApplications()[0];
  const nowIso = new Date().toISOString();
  const waitingRequestedApp = {
    ...baseApp,
    id: 'docapp-live-otp-1',
    applicationCode: 'DOC-2026-091',
    mobile: '9832998877',
    mobileVerified: true,
    mobileVerificationMethod: 'instant_otp' as const,
    status: 'Waiting for Customer OTP' as const,
    liveOtpStatus: 'Requested' as const,
    liveOtpPurpose: 'PAN Portal Form Fill-Up',
    liveOtpRequestedAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const waitingSubmittedApp = {
    ...waitingRequestedApp,
    id: 'docapp-live-otp-2',
    applicationCode: 'DOC-2026-092',
    liveOtpStatus: 'Submitted' as const,
    liveOtpCode: '654321',
    liveOtpSubmittedAt: nowIso,
  };
  const waitingClearedApp = {
    ...waitingSubmittedApp,
    id: 'docapp-live-otp-3',
    applicationCode: 'DOC-2026-093',
    status: 'Applied Online' as const,
    liveOtpStatus: 'Cleared' as const,
    liveOtpCode: '654321', // Should be stripped by payload builder when status != Submitted
  };

  const liveWaEn = buildLiveOtpRequestWhatsAppUrl(waitingRequestedApp, 'en');
  assert.ok(liveWaEn.startsWith('https://wa.me/919832998877?text='));
  const decodedLiveWaEn = decodeURIComponent(liveWaEn);
  assert.ok(decodedLiveWaEn.includes('DOC-2026-091'));
  assert.ok(decodedLiveWaEn.includes('Share OTP only when your application is being processed by Shajahan Mini Super Store'));

  const liveWaBn = buildLiveOtpRequestWhatsAppUrl(waitingRequestedApp, 'bn');
  assert.ok(decodeURIComponent(liveWaBn).includes('DOC-2026-091'));

  // 4. Priority queue places Waiting for Customer OTP at the very top, with Submitted OTP before Requested
  const normalSubmittedApp = {
    ...baseApp,
    id: 'docapp-normal-1',
    applicationCode: 'DOC-2026-090',
    status: 'Submitted' as const,
    liveOtpStatus: 'Idle' as const,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const sortedQueue = sortDocumentApplicationsQueue([
    normalSubmittedApp,
    waitingRequestedApp,
    waitingSubmittedApp,
  ]);
  assert.equal(sortedQueue[0].applicationCode, 'DOC-2026-092'); // Submitted OTP first
  assert.equal(sortedQueue[1].applicationCode, 'DOC-2026-091'); // Requested OTP second
  assert.equal(sortedQueue[2].applicationCode, 'DOC-2026-090'); // Regular Submitted third

  // 5. Metrics track waitingOtpCount & otpSubmittedCount and Acknowledgement HTML displays Mobile Verified badge
  const otpMetrics = computeDocumentApplyMetrics([waitingRequestedApp, waitingSubmittedApp, normalSubmittedApp]);
  assert.equal(otpMetrics.waitingOtpCount, 2);
  assert.equal(otpMetrics.otpSubmittedCount, 1);

  const ackHtmlEn = buildDocumentAcknowledgementHtml(waitingRequestedApp, 'en');
  assert.ok(ackHtmlEn.includes('Mobile Verified'));

  // 6. Firestore payload builder includes liveOtpCode ONLY when liveOtpStatus === 'Submitted' and strips it on Clear/Requested
  const payloadSubmitted = buildFirestoreDocumentApplicationPayload(waitingSubmittedApp);
  assert.equal(payloadSubmitted.liveOtpStatus, 'Submitted');
  assert.equal(payloadSubmitted.liveOtpCode, '654321');
  assert.equal(payloadSubmitted.mobileVerified, true);

  const payloadCleared = buildFirestoreDocumentApplicationPayload(waitingClearedApp);
  assert.equal(payloadCleared.liveOtpStatus, 'Cleared');
  assert.equal('liveOtpCode' in payloadCleared, false);

  const payloadRequested = buildFirestoreDocumentApplicationPayload({
    ...waitingRequestedApp,
    liveOtpCode: '999999',
  });
  assert.equal('liveOtpCode' in payloadRequested, false);

  const mappedSubmitted = mapFirestoreDocToDocumentApplication(waitingSubmittedApp.id, payloadSubmitted);
  assert.ok(mappedSubmitted);
  assert.equal(mappedSubmitted.mobileVerified, true);
  assert.equal(mappedSubmitted.liveOtpStatus, 'Submitted');
  assert.equal(mappedSubmitted.liveOtpCode, '654321');

  // 7. Sync queue gating blocks non-owner creates if mobileVerified is missing/false or if liveOtpCode is smuggled in
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'documentApplications',
        docId: 'docapp-unverified',
        operation: 'create',
        payload: {
          id: 'docapp-unverified',
          status: 'Submitted',
          paymentStatus: 'Pending',
          paymentOption: 'PAY_AT_SHOP',
          mobileVerified: false,
        },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false }
  );
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'documentApplications',
        docId: 'docapp-smuggled-otp',
        operation: 'create',
        payload: {
          id: 'docapp-smuggled-otp',
          status: 'Submitted',
          paymentStatus: 'Pending',
          paymentOption: 'PAY_AT_SHOP',
          mobileVerified: true,
          liveOtpCode: '654321',
        },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false }
  );
});

test('78. trainTicketBookingSystem: TRN code generation, 1-6 passenger & UTR validation, 10-digit PNR, IRCTC copy text, WhatsApp link, Firestore round-trip, and sync gating', () => {
  const samples = buildSampleTrainBookings();
  assert.equal(samples.length, 2);
  assert.equal(generateTrainBookingCode(samples), 'TRN-1003');

  // 1. PNR validator accepts strictly 10 digits
  assert.equal(isValidPnrNumber('6428910452'), true);
  assert.equal(isValidPnrNumber('12345'), false);
  assert.equal(isValidPnrNumber('642891045A'), false);

  // 2. Booking validation: passenger bounds (1..6) & 12-digit UTR for UPI Prepaid
  const validPayAtShop = validateTrainBookingInput({
    fromStation: 'Berhampore Court (BPC)',
    toStation: 'Howrah Jn (HWH)',
    journeyDate: '2026-12-05',
    travelClass: 'SL',
    quota: 'General',
    passengers: [
      { id: 'p-1', fullName: 'Ramesh Mondal', age: 35, gender: 'Male', berthPreference: 'Lower' },
      { id: 'p-2', fullName: 'Sita Mondal', age: 31, gender: 'Female', berthPreference: 'Side Lower' },
    ],
    contactMobile: '9832114455',
    paymentOption: 'PAY_AT_SHOP',
  });
  assert.equal(validPayAtShop.valid, true);
  assert.equal(validPayAtShop.cleanMobile, '9832114455');

  const invalidUpiNoUtr = validateTrainBookingInput({
    fromStation: 'BPC',
    toStation: 'SDAH',
    journeyDate: '2026-12-05',
    travelClass: '3A',
    quota: 'Tatkal',
    passengers: [
      { id: 'p-1', fullName: 'Ramesh Mondal', age: 35, gender: 'Male', berthPreference: 'Lower' },
    ],
    contactMobile: '9832114455',
    paymentOption: 'UPI_PREPAID',
    utrNumber: '1234',
  });
  assert.equal(invalidUpiNoUtr.valid, false);

  const tooManyPassengers = validateTrainBookingInput({
    fromStation: 'BPC',
    toStation: 'SDAH',
    journeyDate: '2026-12-05',
    travelClass: 'SL',
    quota: 'General',
    passengers: Array.from({ length: 7 }, (_, i) => ({
      id: `p-${i}`,
      fullName: `Passenger ${i + 1}`,
      age: 25 + i,
      gender: 'Male' as const,
      berthPreference: 'No Preference' as const,
    })),
    contactMobile: '9832114455',
    paymentOption: 'PAY_AT_SHOP',
  });
  assert.equal(tooManyPassengers.valid, false);

  // 3. IRCTC 1-tap Copy Passenger Details formatter & WhatsApp update link
  const copyText = buildIrctcCopyPassengerText(samples[1]);
  assert.ok(copyText.includes('TRN-1002'));
  assert.ok(copyText.includes('Howrah Jn (HWH) -> New Delhi (NDLS)'));
  assert.ok(copyText.includes('Nasrin Khatun'));
  assert.ok(copyText.includes('Arif Sk'));

  const waUrl = buildTrainWhatsAppUpdateUrl(samples[0], 'en');
  assert.ok(waUrl.startsWith('https://wa.me/919832445511?text='));
  const decodedWa = decodeURIComponent(waUrl);
  assert.ok(decodedWa.includes('TRN-1001'));
  assert.ok(decodedWa.includes('6428910452'));

  // 4. Metrics & Financial Summary integration (serviceCharge added to revenue)
  const metrics = computeTrainBookingMetrics(samples);
  assert.equal(metrics.total, 2);
  assert.equal(metrics.confirmedCount, 1);
  assert.equal(metrics.requestedCount, 1);
  assert.equal(metrics.totalServiceChargeEarned, 50);

  const fin = calculateFinancialSummary([], [], [], [], [], samples, []);
  assert.equal(fin.grossRevenue, 465);
  assert.equal(fin.cogs, 415);
  assert.equal(fin.netProfit, 50);

  // 5. Firestore payload round-trip
  const payload = buildFirestoreTrainBookingPayload(samples[0]);
  const mapped = mapFirestoreDocToTrainBooking(samples[0].id, payload);
  assert.ok(mapped);
  assert.equal(mapped.bookingCode, 'TRN-1001');
  assert.equal(mapped.pnrNumber, '6428910452');
  assert.equal(mapped.eTicketFile?.fileName, samples[0].eTicketFile?.fileName);

  // 6. Sync queue gating: non-owner allowed ONLY for new 'Requested' booking without PNR/eTicket
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'trainBookings',
        docId: 'train-new-1',
        operation: 'create',
        payload: {
          id: 'train-new-1',
          status: 'Requested',
          paymentStatus: 'Pending',
          paymentOption: 'PAY_AT_SHOP',
        },
      },
      false,
      null
    ),
    { allowed: true, createOnly: true }
  );
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'trainBookings',
        docId: 'train-spoof-1',
        operation: 'create',
        payload: {
          id: 'train-spoof-1',
          status: 'Confirmed',
          paymentStatus: 'Paid',
          pnrNumber: '6428910452',
        },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false }
  );
});

test('79. miniBankingSystem: zero-Aadhaar privacy guard, automatic Cash vs Bank/Wallet balance math, receipt HTML/WhatsApp, Firestore round-trip, and sync gating', () => {
  const samples = buildSampleBankingTransactions();
  assert.equal(generateBankingTxCode(samples), 'BNK-1004');

  // 1. Strict Zero-Aadhaar Privacy Guard blocks 12-digit Aadhaar patterns
  assert.equal(containsAadhaarNumberPattern('My Aadhaar is 4512 8899 3344'), true);
  assert.equal(containsAadhaarNumberPattern('Aadhaar 451288993344'), true);
  assert.equal(containsAadhaarNumberPattern('Visiting Jathigram shop at 5 PM'), false);

  const blockedAadhaar = validateBankingTransactionInput({
    customerName: 'Ratan Das',
    customerMobile: '9832445511',
    txType: 'Withdrawal',
    method: 'AEPS',
    bankName: 'State Bank of India (SBI)',
    amount: 2000,
    addressNote: 'Aadhaar 4512 8899 3344',
  });
  assert.equal(blockedAadhaar.valid, false);
  assert.ok((blockedAadhaar.errorEn || '').toLowerCase().includes('aadhaar'));

  // 2. Deposit requires Beneficiary Name and Account/UPI for customer request
  const missingBeneficiary = validateBankingTransactionInput({
    customerName: 'Ratan Das',
    customerMobile: '9832445511',
    txType: 'Deposit',
    method: 'Money Transfer',
    bankName: 'SBI',
    amount: 3000,
  });
  assert.equal(missingBeneficiary.valid, false);

  // 3. Automatic Cash-in-Hand vs Bank/AEPS Wallet Balance Calculator
  const todayIso = new Date().toISOString();
  const baseCfg = {
    ...DEFAULT_BANKING_LEDGER_CONFIG,
    openingCashInHand: 25000,
    openingBankWalletBalance: 40000,
  };
  const testTxs = [
    {
      id: 'tx-w1',
      txCode: 'BNK-2001',
      source: 'shop_walkin' as const,
      serviceMode: 'walkin_counter' as const,
      customerName: 'Kamal Sk',
      customerMobile: '9832112233',
      txType: 'Withdrawal' as const,
      method: 'AEPS' as const,
      bankName: 'SBI',
      amount: 5000,
      serviceCharge: 50,
      rrnNumber: '432199887766',
      status: 'Completed' as const,
      createdAt: todayIso,
      updatedAt: todayIso,
    },
    {
      id: 'tx-d1',
      txCode: 'BNK-2002',
      source: 'shop_walkin' as const,
      serviceMode: 'walkin_counter' as const,
      customerName: 'Sujata Roy',
      customerMobile: '9733112233',
      txType: 'Deposit' as const,
      method: 'Money Transfer' as const,
      bankName: 'PNB',
      amount: 2000,
      serviceCharge: 20,
      rrnNumber: '432199887799',
      beneficiaryName: 'Bapi Roy',
      accountOrUpi: '30918273645',
      ifscCode: 'PUNB0012300',
      status: 'Completed' as const,
      createdAt: todayIso,
      updatedAt: todayIso,
    },
    {
      // Pending request must NOT affect live cash or wallet balance yet
      id: 'tx-p1',
      txCode: 'BNK-2003',
      source: 'customer_request' as const,
      serviceMode: 'shop_visit' as const,
      customerName: 'Mina Bibi',
      customerMobile: '9832001122',
      txType: 'Withdrawal' as const,
      method: 'UPI-to-Cash' as const,
      bankName: 'BGVB',
      amount: 1000,
      serviceCharge: 10,
      status: 'Pending' as const,
      createdAt: todayIso,
      updatedAt: todayIso,
    },
  ];

  const ledger = calculateBankingLedgerBalances(testTxs, baseCfg);
  // Withdrawal ₹5000 -> Cash -5000, Wallet +5000; Deposit ₹2000 -> Cash +2000, Wallet -2000
  assert.equal(ledger.currentCashInHand, 22000); // 25000 - 5000 + 2000
  assert.equal(ledger.currentBankWalletBalance, 43000); // 40000 + 5000 - 2000
  assert.equal(ledger.todayWithdrawals, 5000);
  assert.equal(ledger.todayDeposits, 2000);
  assert.equal(ledger.todayServiceCharges, 70); // 50 + 20
  assert.equal(ledger.pendingRequestsCount, 1);

  // Synced with Admin Financial Summary
  const fin = calculateFinancialSummary([], [], [], [], [], [], testTxs);
  assert.equal(fin.grossRevenue, 70);
  assert.equal(fin.netProfit, 70);

  // 4. Instant Receipt HTML & WhatsApp Share include Store Header, RRN, Amount, and SUCCESS ✓
  const receiptHtml = buildBankingReceiptHtml(testTxs[0], 'en');
  assert.ok(receiptHtml.includes('SHAJAHAN MINI SUPER STORE, Jathigram'));
  assert.ok(receiptHtml.includes('SUCCESS ✓'));
  assert.ok(receiptHtml.includes('432199887766'));
  assert.ok(receiptHtml.includes('BNK-2001'));

  const waReceipt = decodeURIComponent(buildBankingReceiptWhatsAppUrl(testTxs[0], 'en'));
  assert.ok(waReceipt.includes('SHAJAHAN MINI SUPER STORE'));
  assert.ok(waReceipt.includes('432199887766'));
  assert.ok(waReceipt.includes('SUCCESS ✓'));

  // 5. Firestore payload strips Aadhaar patterns and never contains any aadhaar key
  const payload = buildFirestoreBankingTxPayload({
    ...testTxs[0],
    addressNote: 'Do not keep 4512 8899 3344',
  });
  assert.equal('aadhaar' in payload, false);
  assert.equal('aadhaarNumber' in payload, false);
  assert.equal('addressNote' in payload, false);

  const mapped = mapFirestoreDocToBankingTx(testTxs[0].id, payload);
  assert.ok(mapped);
  assert.equal(mapped.txCode, 'BNK-2001');
  assert.equal(mapped.rrnNumber, '432199887766');

  // 6. Sync queue gating: non-owner allowed ONLY for Pending customer_request without RRN
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'bankingTransactions',
        docId: 'bnk-new-req',
        operation: 'create',
        payload: {
          id: 'bnk-new-req',
          source: 'customer_request',
          status: 'Pending',
        },
      },
      false,
      null
    ),
    { allowed: true, createOnly: true }
  );
  assert.deepEqual(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'bankingTransactions',
        docId: 'bnk-spoof-walkin',
        operation: 'create',
        payload: {
          id: 'bnk-spoof-walkin',
          source: 'shop_walkin',
          status: 'Completed',
          rrnNumber: '432199887766',
        },
      },
      false,
      null
    ),
    { allowed: false, createOnly: false }
  );
});

test('80. unifiedTicketBookingHub: Bus/Flight/Movie code prefixes, validation, alphanumeric PNR/Ref, portal copy text, WhatsApp updates, Cash/UPI split, daily revenue, and Firestore round-trips', () => {
  const existing = buildSampleTrainBookings();
  assert.equal(generateTicketBookingCode(existing, 'train'), 'TRN-1003');
  assert.equal(generateTicketBookingCode(existing, 'bus'), 'BUS-1001');
  assert.equal(generateTicketBookingCode(existing, 'flight'), 'FLT-1001');
  assert.equal(generateTicketBookingCode(existing, 'movie'), 'MOV-1001');

  // 1. Booking ref validation (10-digit strict for train, alphanumeric 4-24 for bus/flight/movie)
  assert.equal(isValidBookingRef('6428910452', 'train'), true);
  assert.equal(isValidBookingRef('6E-X9K4P2', 'train'), false);
  assert.equal(isValidBookingRef('6E-X9K4P2', 'flight'), true);
  assert.equal(isValidBookingRef('RB-778811', 'bus'), true);
  assert.equal(isValidBookingRef('BMS9042', 'movie'), true);
  assert.equal(isValidBookingRef('AB', 'movie'), false);

  // 2. Validation for Bus, Flight Round Trip, and Movie
  const validBus = validateTicketBookingInput({
    bookingType: 'bus',
    fromStation: 'Berhampore',
    toStation: 'Kolkata (Esplanade)',
    journeyDate: '2026-12-10',
    busType: 'AC Sleeper',
    preferredDepartureSlot: 'Night',
    boardingPoint: 'Mohona Bus Stand',
    passengers: [
      {
        id: 'bp-1',
        fullName: 'Faruk Ahmed',
        age: 31,
        gender: 'Male',
        berthPreference: 'No Preference',
        seatOrMealPreference: 'Lower Berth',
      },
    ],
    contactMobile: '9832445511',
    paymentOption: 'PAY_AT_SHOP',
  });
  assert.equal(validBus.valid, true);

  const invalidRoundTripFlight = validateTicketBookingInput({
    bookingType: 'flight',
    tripType: 'Round Trip',
    fromStation: 'Kolkata (CCU)',
    toStation: 'Delhi (DEL)',
    journeyDate: '2026-12-15',
    returnDate: '2026-12-10', // Return date before departure date
    cabinClass: 'Economy',
    passengers: [
      {
        id: 'fp-1',
        fullName: 'Rina Begum',
        age: 29,
        gender: 'Female',
        berthPreference: 'No Preference',
        passengerCategory: 'Adult',
      },
    ],
    contactMobile: '9832445511',
    contactEmail: 'rina@example.com',
    paymentOption: 'PAY_AT_SHOP',
  });
  assert.equal(invalidRoundTripFlight.valid, false);

  const invalidMovieCount = validateTicketBookingInput({
    bookingType: 'movie',
    fromStation: 'Pushpa 2',
    toStation: 'Surya Cinema Hall, Berhampore',
    movieName: 'Pushpa 2',
    cinemaHall: 'Surya Cinema Hall, Berhampore',
    journeyDate: '2026-12-12',
    preferredDepartureSlot: 'Evening',
    seatCategory: 'Gold',
    ticketCount: 12, // exceeds max 10
    customerName: 'Suvojit Pal',
    passengers: [],
    contactMobile: '9832445511',
    paymentOption: 'PAY_AT_SHOP',
  });
  assert.equal(invalidMovieCount.valid, false);

  const nowIso = new Date().toISOString();
  const busBooking = {
    id: 'ticket-bus-1',
    bookingCode: 'BUS-1001',
    bookingType: 'bus' as const,
    fromStation: 'Berhampore',
    toStation: 'Kolkata',
    journeyDate: '2026-12-10',
    busType: 'AC Sleeper' as const,
    preferredDepartureSlot: 'Night' as const,
    boardingPoint: 'Mohona Stand',
    travelClass: 'SL' as const,
    quota: 'General' as const,
    passengers: [
      {
        id: 'bp-1',
        fullName: 'Faruk Ahmed',
        age: 31,
        gender: 'Male' as const,
        berthPreference: 'No Preference' as const,
        seatOrMealPreference: 'Lower Berth',
      },
    ],
    contactMobile: '9832445511',
    paymentOption: 'PAY_AT_SHOP' as const,
    paymentStatus: 'Paid' as const,
    paymentMode: 'CASH' as const,
    status: 'Confirmed' as const,
    pnrNumber: 'RB-778811',
    trainNoAndName: 'Shyamoli Paribahan AC',
    seatOrScreenInfo: 'Lower Berth L4',
    actualTicketFare: 650,
    serviceCharge: 40,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const flightBooking = {
    id: 'ticket-flt-1',
    bookingCode: 'FLT-1001',
    bookingType: 'flight' as const,
    tripType: 'Round Trip' as const,
    fromStation: 'Kolkata (CCU)',
    toStation: 'Delhi (DEL)',
    journeyDate: '2026-12-15',
    returnDate: '2026-12-20',
    cabinClass: 'Economy' as const,
    travelClass: 'SL' as const,
    quota: 'General' as const,
    passengers: [
      {
        id: 'fp-1',
        fullName: 'Rina Begum',
        age: 29,
        gender: 'Female' as const,
        berthPreference: 'No Preference' as const,
        passengerCategory: 'Adult' as const,
        seatOrMealPreference: 'Window + Veg',
      },
    ],
    contactMobile: '9832445511',
    contactEmail: 'rina@example.com',
    paymentOption: 'UPI_PREPAID' as const,
    paymentStatus: 'Paid' as const,
    paymentMode: 'UPI' as const,
    utrNumber: '432112345678',
    status: 'Confirmed' as const,
    pnrNumber: '6E-X9K4P2',
    trainNoAndName: 'IndiGo 6E-204',
    seatOrScreenInfo: '6E-204 · 14A',
    actualTicketFare: 5400,
    serviceCharge: 150,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const movieBooking = {
    id: 'ticket-mov-1',
    bookingCode: 'MOV-1001',
    bookingType: 'movie' as const,
    fromStation: 'Pushpa 2',
    toStation: 'Surya Cinema, Berhampore',
    movieName: 'Pushpa 2',
    cinemaHall: 'Surya Cinema, Berhampore',
    journeyDate: '2026-12-12',
    preferredDepartureSlot: 'Evening' as const,
    showTime: 'Evening (06:30 PM)',
    departureTime: '06:30 PM',
    seatCategory: 'Gold' as const,
    seatPreference: 'Middle' as const,
    ticketCount: 3,
    customerName: 'Suvojit Pal',
    travelClass: 'SL' as const,
    quota: 'General' as const,
    passengers: [
      {
        id: 'mp-1',
        fullName: 'Suvojit Pal',
        age: 25,
        gender: 'Male' as const,
        berthPreference: 'No Preference' as const,
      },
    ],
    contactMobile: '9832445511',
    paymentOption: 'PAY_AT_SHOP' as const,
    paymentMode: 'CASH' as const,
    paymentStatus: 'Pending' as const,
    status: 'Requested' as const,
    actualTicketFare: 0,
    serviceCharge: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // 3. Portal Copy Booking Text & WhatsApp URLs
  const busCopy = buildPortalCopyBookingText(busBooking);
  assert.ok(busCopy.includes('BUS-1001') && busCopy.includes('AC Sleeper') && busCopy.includes('Faruk Ahmed'));
  const fltCopy = buildPortalCopyBookingText(flightBooking);
  assert.ok(fltCopy.includes('FLT-1001') && fltCopy.includes('Round Trip') && fltCopy.includes('2026-12-20'));
  const movCopy = buildPortalCopyBookingText(movieBooking);
  assert.ok(movCopy.includes('MOV-1001') && movCopy.includes('Pushpa 2') && movCopy.includes('Seats: 3 x Gold'));

  const fltWa = decodeURIComponent(buildTicketWhatsAppUpdateUrl(flightBooking, 'en'));
  assert.ok(fltWa.includes('FLT-1001') && fltWa.includes('6E-X9K4P2') && fltWa.includes('6E-204 · 14A'));

  // 4. Unified filter by booking type
  const allFour = [...existing, busBooking, flightBooking, movieBooking];
  const onlyFlights = filterCustomerTrainBookings(allFour, null, ['FLT-1001', 'BUS-1001', 'MOV-1001'], '', 'flight');
  assert.equal(onlyFlights.length, 1);
  assert.equal(onlyFlights[0].bookingCode, 'FLT-1001');

  // 5. Metrics, Cash vs UPI Split, and Daily Revenue Series
  const metrics = computeTrainBookingMetrics([busBooking, flightBooking, movieBooking]);
  assert.equal(metrics.byType.bus, 1);
  assert.equal(metrics.byType.flight, 1);
  assert.equal(metrics.byType.movie, 1);
  assert.equal(metrics.totalServiceChargeEarned, 190); // 40 + 150
  assert.equal(metrics.totalCollectedAmount, 6240); // (650+40) + (5400+150)
  assert.equal(metrics.cashCollected, 690);
  assert.equal(metrics.upiCollected, 5550);

  const collections = calculatePaymentCollections([], [], [], [], [busBooking, flightBooking, movieBooking]);
  assert.equal(collections.ticketCashCollected, 690);
  assert.equal(collections.ticketUpiCollected, 5550);
  assert.equal(collections.cashCollected, 690);
  assert.equal(collections.upiCollected, 5550);

  const series = buildDailyRevenueSeries([], [], 7, new Date(), [], [], [busBooking, flightBooking]);
  const todayPoint = series.points[series.points.length - 1];
  assert.equal(todayPoint.totalRevenue, 6240);
  assert.equal(todayPoint.grossProfit, 190);

  // 6. Firestore payload/mapper round-trips for Bus, Flight, Movie
  for (const b of [busBooking, flightBooking, movieBooking]) {
    const payload = buildFirestoreTrainBookingPayload(b);
    const mapped = mapFirestoreDocToTrainBooking(b.id, payload);
    assert.ok(mapped);
    assert.equal(mapped.bookingCode, b.bookingCode);
    assert.equal(mapped.bookingType, b.bookingType);
  }
  const mappedFlight = mapFirestoreDocToTrainBooking(
    flightBooking.id,
    buildFirestoreTrainBookingPayload(flightBooking)
  );
  assert.equal(mappedFlight?.returnDate, '2026-12-20');
  assert.equal(mappedFlight?.seatOrScreenInfo, '6E-204 · 14A');
  const mappedMovie = mapFirestoreDocToTrainBooking(
    movieBooking.id,
    buildFirestoreTrainBookingPayload(movieBooking)
  );
  assert.equal(mappedMovie?.movieName, 'Pushpa 2');
  assert.equal(mappedMovie?.ticketCount, 3);
});

test('Product Categories system organizes 9 supermarket aisles, auto-maps legacy products, counts, reorders, and round-trips Firestore', () => {
  // 1. All 9 pre-configured Mini Super Store categories are present & ordered
  assert.equal(DEFAULT_PRODUCT_CATEGORIES.length, 9);
  const active = getActiveProductCategories(DEFAULT_PRODUCT_CATEGORIES);
  assert.equal(active.length, 9);
  assert.equal(active[0].id, 'staples-rice-dal');
  assert.equal(active[1].id, 'cooking-oil-ghee-masala');
  assert.equal(active[8].id, 'pooja-daily-essentials');

  // 2. Legacy product category auto-mapping works cleanly
  assert.equal(
    resolveProductCategoryName({
      category: 'Staples & Grains',
      nameEn: 'Fortune Soyabean Oil 1L',
      nameBn: 'ফরচুন সয়াবিন তেল ১ লিটার',
    }),
    'Cooking Oil, Ghee & Masala'
  );
  assert.equal(
    resolveProductCategoryName({
      category: 'Staples & Grains',
      nameEn: 'Miniket Rice 5 kg',
      nameBn: 'মিনিকেট চাল ৫ কেজি',
    }),
    'Staples, Rice & Dal'
  );
  assert.equal(
    resolveProductCategoryName({
      category: 'Biscuits & Snacks',
      nameEn: 'Parle-G Gold Biscuit',
      nameBn: 'পার্ল-জি বিস্কুট',
    }),
    'Biscuits, Snacks & Chips'
  );
  assert.equal(
    resolveProductCategoryName({
      category: 'Tea & Beverages',
      nameEn: 'Tata Tea Gold',
      nameBn: 'টাটা টি গোল্ড',
    }),
    'Tea, Coffee & Cold Drinks'
  );
  assert.equal(
    resolveProductCategoryName({
      category: 'Personal Care',
      nameEn: 'Margo Neem Soap',
      nameBn: 'মার্গো নিম সাবান',
    }),
    'Personal Care & Beauty'
  );

  // 3. doesProductMatchCategory & live countProductsByCategory across SAMPLE_PRODUCTS
  const legacyOil = {
    category: 'Staples & Grains',
    nameEn: 'Mustard Oil 1L',
    nameBn: 'সরিষার তেল',
  };
  assert.equal(doesProductMatchCategory(legacyOil, 'Cooking Oil, Ghee & Masala'), true);
  assert.equal(doesProductMatchCategory(legacyOil, 'Staples, Rice & Dal'), false);
  assert.equal(doesProductMatchCategory(legacyOil, 'All'), true);

  const counts = countProductsByCategory(SAMPLE_PRODUCTS, DEFAULT_PRODUCT_CATEGORIES);
  assert.ok(counts['staples-rice-dal'] >= 2);
  assert.ok(counts['cooking-oil-ghee-masala'] >= 1);
  assert.ok(counts['dairy-bread-breakfast'] >= 1);
  assert.ok(counts['home-cleaning'] >= 1);
  assert.ok(counts['baby-health-care'] >= 1);
  assert.ok(counts['pooja-daily-essentials'] >= 1);

  // 4. Validation & ID sanitization
  assert.equal(sanitizeCategoryId('Frozen & Ice Cream!'), 'frozen-ice-cream');
  assert.equal(
    validateProductCategoryInput({
      nameEn: 'A',
      nameBn: 'ক',
      iconKey: 'tag',
      displayOrder: 10,
      enabled: true,
    }).valid,
    false
  );
  assert.equal(
    validateProductCategoryInput({
      nameEn: 'Frozen & Ice Cream',
      nameBn: 'আইসক্রিম ও ফ্রোজেন',
      iconKey: 'milk',
      displayOrder: 10,
      enabled: true,
    }).valid,
    true
  );

  // 5. Reordering swaps displayOrder cleanly
  const movedUp = reorderCategories(DEFAULT_PRODUCT_CATEGORIES, 'cooking-oil-ghee-masala', 'up');
  assert.equal(movedUp[0].id, 'cooking-oil-ghee-masala');
  assert.equal(movedUp[0].displayOrder, 1);
  assert.equal(movedUp[1].id, 'staples-rice-dal');
  assert.equal(movedUp[1].displayOrder, 2);

  // 6. Firestore payload/mapper round-trip & remote/local merge
  const customCat = {
    id: 'frozen-ice-cream',
    nameEn: 'Frozen & Ice Cream',
    nameBn: 'আইসক্রিম ও ফ্রোজেন',
    subtitleEn: 'Ice Cream, Kulfi, Frozen Peas',
    subtitleBn: 'আইসক্রিম, কুলফি',
    iconKey: 'milk' as const,
    displayOrder: 10,
    enabled: true,
    updatedAt: '2026-11-28T03:00:00.000Z',
    synced: false,
  };
  const payload = buildFirestoreProductCategoryPayload(customCat);
  const mapped = mapFirestoreDocToProductCategory(customCat.id, payload);
  assert.ok(mapped);
  assert.equal(mapped.nameEn, 'Frozen & Ice Cream');
  assert.equal(mapped.nameBn, 'আইসক্রিম ও ফ্রোজেন');
  assert.equal(mapped.iconKey, 'milk');
  assert.equal(mapped.displayOrder, 10);

  const merged = mergeRemoteProductCategoriesWithLocal(
    [...DEFAULT_PRODUCT_CATEGORIES, customCat],
    [{ ...mapped, nameEn: 'Old Name', updatedAt: '2026-11-28T01:00:00.000Z' }]
  );
  const keptUnsynced = merged.find((c) => c.id === 'frozen-ice-cream');
  assert.equal(keptUnsynced?.nameEn, 'Frozen & Ice Cream');

  // 7. Sync queue rule: owner-only for productCategories
  assert.equal(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'productCategories',
        docId: customCat.id,
        payload,
        operation: 'write',
      },
      true,
      'owner-uid'
    ).allowed,
    true
  );
  assert.equal(
    canSyncQueueItemToFirestore(
      {
        collectionName: 'productCategories',
        docId: customCat.id,
        payload,
        operation: 'write',
      },
      false,
      'customer-uid'
    ).allowed,
    false
  );

  // 8. buildHomeCategoryShelves groups key shelves in priority order and skips disabled categories
  const shelves = buildHomeCategoryShelves(SAMPLE_PRODUCTS, DEFAULT_PRODUCT_CATEGORIES, 5);
  assert.equal(shelves.length, 5);
  assert.equal(shelves[0].category.id, 'staples-rice-dal');
  assert.equal(shelves[1].category.id, 'biscuits-snacks-chips');
  assert.equal(shelves[2].category.id, 'tea-coffee-cold-drinks');
  assert.equal(shelves[3].category.id, 'personal-care-beauty');
  assert.equal(shelves[4].category.id, 'cooking-oil-ghee-masala');
  assert.ok(shelves.every((s) => s.products.length > 0));

  const withDisabledStaples = DEFAULT_PRODUCT_CATEGORIES.map((c) =>
    c.id === 'staples-rice-dal' ? { ...c, enabled: false } : c
  );
  const shelvesAfterDisable = buildHomeCategoryShelves(SAMPLE_PRODUCTS, withDisabledStaples, 5);
  assert.equal(
    shelvesAfterDisable.some((s) => s.category.id === 'staples-rice-dal'),
    false
  );
});

test('Barcode & QR label generator exposes 3 label modes, sanitized PNG filenames, and responsive print sheet grids', () => {
  assert.equal(LABEL_MODE_OPTIONS.length, 3);
  assert.deepEqual(
    LABEL_MODE_OPTIONS.map((m) => m.id),
    ['barcode', 'qr', 'both']
  );

  assert.equal(buildLabelPngFilename('SMS-101', 'barcode'), 'shajahan-label-sms-101-barcode.png');
  assert.equal(buildLabelPngFilename('8901719110016', 'qr'), 'shajahan-label-8901719110016-qr.png');
  assert.equal(
    buildLabelPngFilename('Custom / Pack #1', 'both'),
    'shajahan-label-custom-pack-1-both.png'
  );

  assert.equal(getPrintSheetGridConfig(1).columns, 1);
  assert.equal(getPrintSheetGridConfig(8).columns, 2);
  assert.equal(getPrintSheetGridConfig(12).columns, 2);
  assert.equal(getPrintSheetGridConfig(24).columns, 3);
  assert.equal(getPrintSheetGridConfig(24).compact, true);
});









