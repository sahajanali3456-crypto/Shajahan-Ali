import QRCode from 'qrcode';
import { Lang, Order } from '../types/store';
import { formatINR } from './storeLogic';
import {
  buildCustomerInvoiceModel,
  buildPdfFromJpegBytes,
  CustomerInvoiceModel,
} from './invoiceLogic';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawStoreLogoIcon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 64;
  ctx.scale(scale, scale);

  // Outer green badge
  drawRoundedRect(ctx, 0, 0, 64, 64, 14);
  ctx.fillStyle = '#15803D';
  ctx.fill();

  // Canopy roof
  ctx.beginPath();
  ctx.moveTo(12, 24);
  ctx.lineTo(16, 14);
  ctx.lineTo(48, 14);
  ctx.lineTo(52, 24);
  ctx.closePath();
  ctx.fillStyle = '#F0FDF4';
  ctx.fill();

  // Awning scallops
  const scallops: { startX: number; color: string }[] = [
    { startX: 12, color: '#EA580C' },
    { startX: 24, color: '#FFFFFF' },
    { startX: 36, color: '#EA580C' },
  ];
  for (const s of scallops) {
    ctx.beginPath();
    ctx.moveTo(s.startX, 24);
    ctx.arc(s.startX + 6, 24, 6, Math.PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = s.color;
    ctx.fill();
  }

  // White storefront wall
  drawRoundedRect(ctx, 16, 30, 32, 22, 3);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Door
  drawRoundedRect(ctx, 20, 36, 10, 16, 1.5);
  ctx.fillStyle = '#15803D';
  ctx.fill();

  // Window
  drawRoundedRect(ctx, 33, 36, 11, 10, 1.5);
  ctx.fillStyle = '#DCFCE7';
  ctx.fill();
  ctx.strokeStyle = '#15803D';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const testLine = `${current} ${words[i]}`;
    if (ctx.measureText(testLine).width <= maxWidth) {
      current = testLine;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function base64DataUrlToBytes(dataUrl: string): Uint8Array {
  const idx = dataUrl.indexOf(',');
  const base64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Renders the customer invoice onto a crisp 2x-resolution HTML5 Canvas.
 * Handles Bengali + English Unicode text, Rupee symbols, vector store logo,
 * itemized table, totals, and either a green PAID ✓ stamp or Dynamic UPI QR.
 */
export async function renderCustomerBillCanvas(
  order: Order,
  lang: Lang
): Promise<{ canvas: HTMLCanvasElement; model: CustomerInvoiceModel }> {
  const model = buildCustomerInvoiceModel(order, lang);
  const fontFamily =
    '"Noto Sans Bengali", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const monoFont =
    '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

  // Generate Dynamic UPI QR offline if payment is pending
  let qrImg: HTMLImageElement | null = null;
  if (model.showUpiQr) {
    try {
      const qrDataUrl = await QRCode.toDataURL(model.upiUri, {
        width: 280,
        margin: 2,
        color: { dark: '#14532D', light: '#FFFFFF' },
        errorCorrectionLevel: 'M',
      });
      qrImg = await loadImage(qrDataUrl);
    } catch {
      qrImg = null;
    }
  }

  // Logical dimensions (rendered at 2x scale for crisp print/zoom quality)
  const W = 820;
  const PAD = 44;
  const CONTENT_W = W - PAD * 2;
  const SCALE = 2;

  // Measure dynamic height first using a temporary canvas context
  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = W;
  measureCanvas.height = 100;
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  mctx.font = `500 14px ${fontFamily}`;
  const addressLines = wrapTextLines(mctx, model.deliveryAddress, CONTENT_W / 2 - 36);

  const rowHeights: number[] = [];
  for (const item of model.items) {
    const label = item.unit ? `${item.name} (${item.unit})` : item.name;
    mctx.font = `600 14px ${fontFamily}`;
    const lines = wrapTextLines(mctx, label, 355);
    rowHeights.push(Math.max(40, lines.length * 20 + 20));
  }

  const headerH = 150;
  const infoCardH = Math.max(146, 94 + addressLines.length * 20);
  const tableHeaderH = 42;
  const tableRowsH = rowHeights.reduce((a, b) => a + b, 0);
  const totalsH = 144 + (model.discount > 0 ? 28 : 0) + (model.riderTip > 0 ? 28 : 0);
  const paymentSectionH = model.showPaidStamp ? 148 : 230;
  const footerH = 88;
  const totalH =
    PAD +
    headerH +
    22 +
    infoCardH +
    24 +
    tableHeaderH +
    tableRowsH +
    24 +
    totalsH +
    22 +
    paymentSectionH +
    24 +
    footerH +
    PAD;

  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = Math.ceil(totalH) * SCALE;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  ctx.scale(SCALE, SCALE);

  // Page Background (Crisp White)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, totalH);

  // Subtle Outer Document Border
  drawRoundedRect(ctx, 16, 16, W - 32, totalH - 32, 16);
  ctx.strokeStyle = '#D1FAE5';
  ctx.lineWidth = 2;
  ctx.stroke();

  let y = PAD;

  // =========================================================================
  // 1. HEADER BANNER (Green-and-White Branding + Store Logo + Contact Details)
  // =========================================================================
  drawRoundedRect(ctx, PAD, y, CONTENT_W, headerH, 16);
  ctx.fillStyle = '#F0FDF4';
  ctx.fill();
  ctx.strokeStyle = '#BBF7D0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top emerald accent bar inside header
  drawRoundedRect(ctx, PAD, y, CONTENT_W, 8, 8);
  ctx.fillStyle = '#15803D';
  ctx.fill();

  drawStoreLogoIcon(ctx, PAD + 24, y + 32, 68);

  const headerTextX = PAD + 110;
  ctx.fillStyle = '#14532D';
  ctx.font = `800 24px ${fontFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(model.storeName, headerTextX, y + 30);

  if (lang === 'bn') {
    ctx.fillStyle = '#15803D';
    ctx.font = `700 14px ${fontFamily}`;
    ctx.fillText(model.storeNameLocal, headerTextX, y + 60);
  }

  ctx.fillStyle = '#334155';
  ctx.font = `500 13.5px ${fontFamily}`;
  ctx.fillText(model.storeAddress, headerTextX, y + (lang === 'bn' ? 84 : 66));
  ctx.fillText(
    `Phone: ${model.storePhone}   |   Email: ${model.storeEmail}`,
    headerTextX,
    y + (lang === 'bn' ? 106 : 90)
  );

  // Invoice Tag on top-right
  const badgeW = 148;
  const badgeX = PAD + CONTENT_W - badgeW - 22;
  drawRoundedRect(ctx, badgeX, y + 30, badgeW, 34, 8);
  ctx.fillStyle = '#15803D';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 13px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    lang === 'bn' ? 'গ্রাহক বিল / INVOICE' : 'CUSTOMER INVOICE',
    badgeX + badgeW / 2,
    y + 40
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#14532D';
  ctx.font = `700 14px ${monoFont}`;
  ctx.fillText(`#${model.orderId}`, PAD + CONTENT_W - 22, y + 76);

  ctx.fillStyle = '#475569';
  ctx.font = `500 12px ${fontFamily}`;
  ctx.fillText(model.orderDateFormatted, PAD + CONTENT_W - 22, y + 98);

  y += headerH + 22;

  // =========================================================================
  // 2. TWO-COLUMN CARDS: ORDER DETAILS & CUSTOMER DETAILS
  // =========================================================================
  const colGap = 18;
  const colW = (CONTENT_W - colGap) / 2;

  // Left Card: Order Details
  drawRoundedRect(ctx, PAD, y, colW, infoCardH, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#15803D';
  ctx.font = `800 12px ${fontFamily}`;
  ctx.fillText(lang === 'bn' ? 'অর্ডারের বিবরণ (ORDER DETAILS)' : 'ORDER DETAILS', PAD + 16, y + 14);

  const detailRows: [string, string][] = [
    [lang === 'bn' ? 'অর্ডার আইডি:' : 'Order ID:', model.orderId],
    [lang === 'bn' ? 'তারিখ:' : 'Order Date:', model.orderDateFormatted],
    [lang === 'bn' ? 'অর্ডার স্ট্যাটাস:' : 'Order Status:', model.orderStatusLabel],
    [lang === 'bn' ? 'পেমেন্ট মাধ্যম:' : 'Payment Method:', model.paymentMethodLabel],
    [lang === 'bn' ? 'পেমেন্ট স্ট্যাটাস:' : 'Payment Status:', model.paymentStatusLabel],
  ];

  let dy = y + 38;
  for (const [k, v] of detailRows) {
    ctx.fillStyle = '#64748B';
    ctx.font = `600 12px ${fontFamily}`;
    ctx.textAlign = 'left';
    ctx.fillText(k, PAD + 16, dy);

    ctx.fillStyle = k.includes('Payment Status') || k.includes('পেমেন্ট স্ট্যাটাস')
      ? model.isPaid
        ? '#15803D'
        : '#B45309'
      : '#0F172A';
    ctx.font = `700 12px ${fontFamily}`;
    ctx.textAlign = 'right';
    ctx.fillText(v, PAD + colW - 16, dy);
    dy += 20;
  }

  // Right Card: Customer Details
  const rightX = PAD + colW + colGap;
  drawRoundedRect(ctx, rightX, y, colW, infoCardH, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#15803D';
  ctx.font = `800 12px ${fontFamily}`;
  ctx.fillText(
    lang === 'bn' ? 'ক্রেতার তথ্য (CUSTOMER DETAILS)' : 'CUSTOMER DETAILS',
    rightX + 16,
    y + 14
  );

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 15px ${fontFamily}`;
  ctx.fillText(model.customerName, rightX + 16, y + 38);

  ctx.fillStyle = '#334155';
  ctx.font = `600 13px ${monoFont}`;
  ctx.fillText(
    `${lang === 'bn' ? 'মোবাইল: ' : 'Mobile: '}${model.customerPhone}`,
    rightX + 16,
    y + 62
  );

  ctx.fillStyle = '#64748B';
  ctx.font = `600 12px ${fontFamily}`;
  ctx.fillText(lang === 'bn' ? 'ডেলিভারি ঠিকানা:' : 'Delivery Address:', rightX + 16, y + 86);

  ctx.fillStyle = '#334155';
  ctx.font = `500 13px ${fontFamily}`;
  let addrY = y + 104;
  for (const line of addressLines) {
    ctx.fillText(line, rightX + 16, addrY);
    addrY += 19;
  }

  y += infoCardH + 24;

  // =========================================================================
  // 3. ITEMIZED TABLE (Product Name | Qty | Unit Price | Total)
  // =========================================================================
  const tableTotalH = tableHeaderH + tableRowsH;
  drawRoundedRect(ctx, PAD, y, CONTENT_W, tableTotalH, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Table Header Bar
  ctx.save();
  drawRoundedRect(ctx, PAD, y, CONTENT_W, tableHeaderH, 12);
  ctx.clip();
  ctx.fillStyle = '#14532D';
  ctx.fillRect(PAD, y, CONTENT_W, tableHeaderH);
  ctx.restore();

  const colProductX = PAD + 18;
  const colQtyX = PAD + 445;
  const colPriceX = PAD + 575;
  const colTotalX = PAD + CONTENT_W - 18;

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 13px ${fontFamily}`;
  ctx.textAlign = 'left';
  ctx.fillText(lang === 'bn' ? 'পণ্যের নাম (Product)' : 'Product Name', colProductX, y + 14);
  ctx.textAlign = 'right';
  ctx.fillText(lang === 'bn' ? 'পরিমাণ' : 'Qty', colQtyX, y + 14);
  ctx.fillText(lang === 'bn' ? 'একক মূল্য' : 'Unit Price', colPriceX, y + 14);
  ctx.fillText(lang === 'bn' ? 'মোট' : 'Total', colTotalX, y + 14);

  let rowY = y + tableHeaderH;
  model.items.forEach((item, idx) => {
    const rh = rowHeights[idx];
    if (idx % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(PAD + 1, rowY, CONTENT_W - 2, rh);
    }
    if (idx > 0) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD, rowY);
      ctx.lineTo(PAD + CONTENT_W, rowY);
      ctx.stroke();
    }

    const label = item.unit ? `${item.name} (${item.unit})` : item.name;
    ctx.font = `600 14px ${fontFamily}`;
    const wrapped = wrapTextLines(ctx, label, 355);
    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'left';
    wrapped.forEach((ln, li) => {
      ctx.fillText(ln, colProductX, rowY + 11 + li * 20);
    });

    ctx.textAlign = 'right';
    ctx.font = `600 13.5px ${monoFont}`;
    ctx.fillStyle = '#334155';
    ctx.fillText(String(item.quantity), colQtyX, rowY + 12);
    ctx.fillText(formatINR(item.unitPrice), colPriceX, rowY + 12);

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 13.5px ${monoFont}`;
    ctx.fillText(formatINR(item.lineTotal), colTotalX, rowY + 12);

    rowY += rh;
  });

  y += tableTotalH + 24;

  // =========================================================================
  // 4. TOTALS SECTION (Subtotal, Discount, Delivery Charge, Bold Grand Total)
  // =========================================================================
  const totalsW = 340;
  const totalsX = PAD + CONTENT_W - totalsW;
  drawRoundedRect(ctx, totalsX, y, totalsW, totalsH, 12);
  ctx.fillStyle = '#F0FDF4';
  ctx.fill();
  ctx.strokeStyle = '#BBF7D0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  let ty = y + 18;
  const drawTotalLine = (label: string, value: string, color = '#334155') => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = `600 13.5px ${fontFamily}`;
    ctx.fillText(label, totalsX + 18, ty);

    ctx.textAlign = 'right';
    ctx.fillStyle = color;
    ctx.font = `700 13.5px ${monoFont}`;
    ctx.fillText(value, totalsX + totalsW - 18, ty);
    ty += 28;
  };

  drawTotalLine(lang === 'bn' ? 'উপমোট (Subtotal)' : 'Subtotal', formatINR(model.subtotal));
  if (model.discount > 0) {
    drawTotalLine(
      lang === 'bn' ? 'ছাড় (Discount)' : 'Discount',
      `-${formatINR(model.discount)}`,
      '#15803D'
    );
  }
  drawTotalLine(
    lang === 'bn' ? 'ডেলিভারি চার্জ (Delivery)' : 'Delivery Charge',
    model.deliveryCharge === 0
      ? lang === 'bn'
        ? 'ফ্রি (₹0)'
        : 'FREE (₹0)'
      : formatINR(model.deliveryCharge),
    model.deliveryCharge === 0 ? '#15803D' : '#334155'
  );
  if (model.riderTip > 0) {
    drawTotalLine(
      lang === 'bn' ? 'ডেলিভারি রাইডার টিপ (Tip)' : 'Delivery Rider Tip',
      `+${formatINR(model.riderTip)}`,
      '#15803D'
    );
  }

  // Divider above Grand Total
  ctx.strokeStyle = '#86EFAC';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(totalsX + 16, ty + 2);
  ctx.lineTo(totalsX + totalsW - 16, ty + 2);
  ctx.stroke();

  ty += 16;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#14532D';
  ctx.font = `800 17px ${fontFamily}`;
  ctx.fillText(lang === 'bn' ? 'সর্বমোট (Grand Total)' : 'Grand Total', totalsX + 18, ty);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#15803D';
  ctx.font = `800 22px ${monoFont}`;
  ctx.fillText(formatINR(model.grandTotal), totalsX + totalsW - 18, ty - 2);

  // Left-side Payment Summary Note beside Totals box
  ctx.textAlign = 'left';
  ctx.fillStyle = '#14532D';
  ctx.font = `700 13px ${fontFamily}`;
  ctx.fillText(
    lang === 'bn' ? 'ডেলিভারি তথ্য:' : 'Store Delivery Promise:',
    PAD + 4,
    y + 18
  );
  ctx.fillStyle = '#475569';
  ctx.font = `500 12.5px ${fontFamily}`;
  ctx.fillText(
    lang === 'bn'
      ? 'জঠিগ্রামের ৫ কিমি এলাকার মধ্যে ৩০–৬০ মিনিটে হোম ডেলিভারি'
      : 'Fast Home Delivery within 5 km of Jathigram (30–60 mins)',
    PAD + 4,
    y + 42
  );
  ctx.fillText(
    `${lang === 'bn' ? 'হোয়াটসঅ্যাপ সাপোর্ট:' : 'WhatsApp Support:'} ${model.storePhone}`,
    PAD + 4,
    y + 66
  );
  ctx.fillText(
    `${lang === 'bn' ? 'অফিসিয়াল UPI আইডি:' : 'Official UPI ID:'} ${model.upiId}`,
    PAD + 4,
    y + 90
  );

  y += totalsH + 22;

  // =========================================================================
  // 5. PAYMENT STAMP (PAID ✓) OR DYNAMIC UPI QR CODE (PENDING PAYMENT)
  // =========================================================================
  drawRoundedRect(ctx, PAD, y, CONTENT_W, paymentSectionH, 14);
  ctx.fillStyle = model.showPaidStamp ? '#F0FDF4' : '#FFFBEB';
  ctx.fill();
  ctx.strokeStyle = model.showPaidStamp ? '#86EFAC' : '#FDE68A';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (model.showPaidStamp) {
    // Crisp Green "PAID ✓" Stamp
    const stampW = 240;
    const stampH = 74;
    const stampX = PAD + CONTENT_W / 2 - stampW / 2;
    const stampY = y + 24;

    ctx.save();
    ctx.translate(stampX + stampW / 2, stampY + stampH / 2);
    ctx.rotate(-0.045);
    drawRoundedRect(ctx, -stampW / 2, -stampH / 2, stampW, stampH, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#15803D';
    ctx.lineWidth = 4;
    ctx.stroke();

    drawRoundedRect(ctx, -stampW / 2 + 6, -stampH / 2 + 6, stampW - 12, stampH - 12, 8);
    ctx.strokeStyle = '#86EFAC';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#15803D';
    ctx.font = `900 32px ${fontFamily}`;
    ctx.fillText('PAID ✓', 0, -2);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#14532D';
    ctx.font = `600 13px ${fontFamily}`;
    ctx.fillText(
      lang === 'bn'
        ? `পেমেন্ট সম্পূর্ণভাবে পরিশোধিত (${model.paymentMethodLabel}) · কোনো বাকি নেই`
        : `Payment received in full via ${model.paymentMethodLabel} · Balance Due: ₹0`,
      PAD + CONTENT_W / 2,
      y + 112
    );
  } else {
    // Pending Payment: Show Dynamic UPI QR Code for exact order amount
    const qrBoxSize = 166;
    const qrX = PAD + 26;
    const qrY = y + (paymentSectionH - qrBoxSize) / 2;

    drawRoundedRect(ctx, qrX, qrY, qrBoxSize, qrBoxSize, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#BBF7D0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (qrImg) {
      ctx.drawImage(qrImg, qrX + 8, qrY + 8, qrBoxSize - 16, qrBoxSize - 16);
    }

    const textX = qrX + qrBoxSize + 28;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    // Pending badge
    drawRoundedRect(ctx, textX, y + 28, 176, 28, 7);
    ctx.fillStyle = '#FEF3C7';
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#92400E';
    ctx.font = `800 12px ${fontFamily}`;
    ctx.fillText(
      lang === 'bn' ? 'পেমেন্ট বাকি · UPI স্ক্যান করুন' : 'PENDING PAYMENT · SCAN TO PAY',
      textX + 10,
      y + 35
    );

    ctx.fillStyle = '#14532D';
    ctx.font = `800 19px ${fontFamily}`;
    ctx.fillText(
      lang === 'bn'
        ? `UPI-তে পরিশোধ করুন: ${formatINR(model.grandTotal)}`
        : `Scan & Pay Exact Amount: ${formatINR(model.grandTotal)}`,
      textX,
      y + 70
    );

    ctx.fillStyle = '#334155';
    ctx.font = `600 13.5px ${fontFamily}`;
    ctx.fillText(
      lang === 'bn'
        ? 'PhonePe, Google Pay, Paytm বা যেকোনো UPI অ্যাপ দিয়ে এই QR কোড স্ক্যান করুন।'
        : 'Scan this dynamic UPI QR with PhonePe, Google Pay, Paytm, or any UPI app.',
      textX,
      y + 104
    );

    ctx.fillStyle = '#15803D';
    ctx.font = `700 14px ${monoFont}`;
    ctx.fillText(`UPI ID: ${model.upiId}`, textX, y + 136);

    ctx.fillStyle = '#64748B';
    ctx.font = `500 12.5px ${monoFont}`;
    ctx.fillText(`Ref: Bill-${model.orderId}  |  Amount: ${formatINR(model.grandTotal)}`, textX, y + 162);
  }

  y += paymentSectionH + 24;

  // =========================================================================
  // 6. FOOTER
  // =========================================================================
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(PAD + CONTENT_W, y);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#14532D';
  ctx.font = `800 15.5px ${fontFamily}`;
  ctx.fillText(model.footerMessageEn, W / 2, y + 18);

  ctx.fillStyle = '#15803D';
  ctx.font = `600 13px ${fontFamily}`;
  ctx.fillText(model.footerMessageBn, W / 2, y + 42);

  ctx.fillStyle = '#64748B';
  ctx.font = `500 11.5px ${fontFamily}`;
  ctx.fillText(
    `${model.storeAddress} · Ph: ${model.storePhone} · ${model.storeEmail}`,
    W / 2,
    y + 64
  );

  return { canvas, model };
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 5000);
}

/**
 * Generates and immediately downloads a crisp, 100% offline PDF bill named
 * `Shajahan-Bill-{ORDER_ID}.pdf` (or `.png` if format === 'png').
 */
export async function downloadCustomerBill(
  order: Order,
  lang: Lang,
  format: 'pdf' | 'png' = 'pdf'
): Promise<{ fileName: string }> {
  const { canvas, model } = await renderCustomerBillCanvas(order, lang);

  if (format === 'png') {
    const pngDataUrl = canvas.toDataURL('image/png');
    const pngBytes = base64DataUrlToBytes(pngDataUrl);
    const blob = new Blob([pngBytes.slice().buffer], { type: 'image/png' });
    triggerBlobDownload(blob, model.fileNamePng);
    return { fileName: model.fileNamePng };
  }

  // High-quality JPEG embedded inside a standards-compliant PDF-1.4 document
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.95);
  const jpegBytes = base64DataUrlToBytes(jpegDataUrl);
  const pdfBytes = buildPdfFromJpegBytes(jpegBytes, canvas.width, canvas.height);
  const pdfBlob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
  triggerBlobDownload(pdfBlob, model.fileNamePdf);
  return { fileName: model.fileNamePdf };
}
