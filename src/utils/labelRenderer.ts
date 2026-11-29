import { EncodedBarcode } from './barcodeEncoder';
import { formatINR } from './storeLogic';

export type LabelDisplayMode = 'barcode' | 'qr' | 'both';

export interface LabelRenderOptions {
  mode: LabelDisplayMode;
  storeName: string;
  productName: string;
  packSize?: string;
  price: number;
  sku: string;
  barcode: EncodedBarcode;
  qrDataUrl?: string;
}

export interface LabelModeOption {
  id: LabelDisplayMode;
  labelEn: string;
  labelBn: string;
  shortEn: string;
  shortBn: string;
}

export const LABEL_MODE_OPTIONS: readonly LabelModeOption[] = [
  {
    id: 'barcode',
    labelEn: 'Barcode Only',
    labelBn: 'শুধু বারকোড',
    shortEn: 'Barcode',
    shortBn: 'বারকোড',
  },
  {
    id: 'qr',
    labelEn: 'QR Code Only',
    labelBn: 'শুধু কিউআর কোড',
    shortEn: 'QR Only',
    shortBn: 'শুধু QR',
  },
  {
    id: 'both',
    labelEn: 'Barcode + QR Together',
    labelBn: 'বারকোড + কিউআর একসাথে',
    shortEn: 'Barcode + QR',
    shortBn: 'বারকোড + QR',
  },
] as const;

export function buildLabelPngFilename(sku: string, mode: LabelDisplayMode): string {
  const safeSku =
    String(sku || 'label')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'label';
  return `shajahan-label-${safeSku}-${mode}.png`;
}

export function getPrintSheetGridConfig(sheetCopies: number): {
  columns: 1 | 2 | 3;
  compact: boolean;
  gridClass: string;
} {
  if (sheetCopies <= 1) {
    return {
      columns: 1,
      compact: false,
      gridClass: 'grid grid-cols-1 max-w-[380px] mx-auto',
    };
  }
  if (sheetCopies >= 24) {
    return {
      columns: 3,
      compact: true,
      gridClass: 'grid grid-cols-3 gap-2',
    };
  }
  return {
    columns: 2,
    compact: false,
    gridClass: 'grid grid-cols-2 gap-3',
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load QR image'));
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }
  lines.push(current);

  if (lines.length > maxLines) {
    return lines.slice(0, maxLines);
  }
  // Truncate last line with ellipsis if still wider than maxWidth
  const lastIdx = lines.length - 1;
  let last = lines[lastIdx];
  while (last.length > 3 && ctx.measureText(last).width > maxWidth) {
    last = `${last.slice(0, -2)}…`;
  }
  lines[lastIdx] = last;
  return lines;
}

function drawCrispBarcodeOnCanvas(
  ctx: CanvasRenderingContext2D,
  modules: string,
  x: number,
  y: number,
  width: number,
  height: number
) {
  const quietZone = 10;
  const totalModules = modules.length + quietZone * 2;
  const unitW = width / totalModules;

  // White background behind barcode for reliable optical scanning
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(width), Math.ceil(height));

  ctx.fillStyle = '#0F172A';
  let i = 0;
  while (i < modules.length) {
    if (modules[i] === '1') {
      const start = i;
      while (i < modules.length && modules[i] === '1') i++;
      const rx = Math.round(x + (start + quietZone) * unitW);
      const rxEnd = Math.round(x + (i + quietZone) * unitW);
      const rw = Math.max(1, rxEnd - rx);
      ctx.fillRect(rx, Math.round(y), rw, Math.round(height));
    } else {
      i++;
    }
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Renders a crisp, print-grade sticker PNG data URL for any of the 3 label modes:
 * - 'barcode': Large centered barcode with SKU below
 * - 'qr': High-contrast QR code with SKU & Price formatted cleanly alongside
 * - 'both': Side-by-side Barcode + QR with balanced spacing and zero overlap
 */
export async function renderLabelToPngDataUrl(options: LabelRenderOptions): Promise<string> {
  const width = 960;
  const height = 560;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // 1. Crisp white background + subtle brand border
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  drawRoundedRectPath(ctx, 18, 18, width - 36, height - 36, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#15803D';
  ctx.stroke();

  // Soft top store header band
  ctx.save();
  drawRoundedRectPath(ctx, 20, 20, width - 40, 80, 22);
  ctx.fillStyle = '#F0FDF4';
  ctx.fill();
  ctx.restore();

  // Store Name
  ctx.fillStyle = '#14532D';
  ctx.font = '800 26px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(options.storeName.toUpperCase(), width / 2, 60);

  // Header divider
  ctx.strokeStyle = '#D1FAE5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 100);
  ctx.lineTo(width - 20, 100);
  ctx.stroke();

  // Product Name (up to 2 crisp lines)
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 30px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  const nameLines = wrapCanvasText(ctx, options.productName, width - 110, 2);
  let cursorY = 136;
  for (const line of nameLines) {
    ctx.fillText(line, width / 2, cursorY);
    cursorY += 36;
  }

  // Price & Pack Size row (shown centered for 'barcode' and 'both'; for 'qr', shown cleanly in details too)
  const priceText = formatINR(options.price);
  const packSuffix = options.packSize ? `  /  ${options.packSize}` : '';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#15803D';
  ctx.font = '800 40px "JetBrains Mono", monospace';
  if (options.mode !== 'qr') {
    const priceY = cursorY + 14;
    if (packSuffix) {
      ctx.font = '800 40px "JetBrains Mono", monospace';
      const priceW = ctx.measureText(priceText).width;
      ctx.font = '600 22px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
      const packW = ctx.measureText(packSuffix).width;
      const startX = width / 2 - (priceW + packW) / 2;

      ctx.textAlign = 'left';
      ctx.fillStyle = '#15803D';
      ctx.font = '800 40px "JetBrains Mono", monospace';
      ctx.fillText(priceText, startX, priceY);

      ctx.fillStyle = '#475569';
      ctx.font = '600 22px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
      ctx.fillText(packSuffix, startX + priceW, priceY + 2);
      ctx.textAlign = 'center';
    } else {
      ctx.fillText(priceText, width / 2, priceY);
    }
    cursorY = priceY + 34;
  } else {
    cursorY += 12;
  }

  // Hairline separator above code area
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, cursorY);
  ctx.lineTo(width - 56, cursorY);
  ctx.stroke();

  const codeTop = cursorY + 26;
  const codeBottom = height - 42;
  const codeAreaHeight = Math.max(160, codeBottom - codeTop);

  // 2. Render Exact Selected Label Mode
  if (options.mode === 'barcode') {
    const barWidth = 680;
    const barHeight = Math.min(165, codeAreaHeight - 54);
    const barX = (width - barWidth) / 2;
    drawCrispBarcodeOnCanvas(ctx, options.barcode.modules, barX, codeTop + 4, barWidth, barHeight);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText(options.barcode.normalizedValue, width / 2, codeTop + barHeight + 36);
  } else if (options.mode === 'qr') {
    const qrSize = Math.min(240, codeAreaHeight - 16);
    const leftBlockX = 110;
    const qrY = codeTop + (codeAreaHeight - qrSize) / 2;

    if (options.qrDataUrl) {
      const qrImg = await loadImageElement(options.qrDataUrl);
      drawRoundedRectPath(ctx, leftBlockX - 10, qrY - 10, qrSize + 20, qrSize + 20, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();
      ctx.drawImage(qrImg, leftBlockX, qrY, qrSize, qrSize);
    }

    // Formatted Price + Pack Size + SKU beside QR Code
    const infoX = leftBlockX + qrSize + 54;
    let infoY = qrY + 36;
    ctx.textAlign = 'left';

    ctx.fillStyle = '#15803D';
    ctx.font = '800 50px "JetBrains Mono", monospace';
    ctx.fillText(priceText, infoX, infoY);
    infoY += 46;

    if (options.packSize) {
      ctx.fillStyle = '#334155';
      ctx.font = '600 24px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
      ctx.fillText(`Pack: ${options.packSize}`, infoX, infoY);
      infoY += 38;
    }

    ctx.fillStyle = '#64748B';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SKU / ITEM CODE', infoX, infoY);
    infoY += 30;

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.fillText(options.barcode.normalizedValue, infoX, infoY);
    infoY += 34;

    ctx.fillStyle = '#15803D';
    ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SCAN QR FOR INSTANT POS BILLING', infoX, infoY);
  } else {
    // 'both': Side-by-side Barcode (left) + Divider + QR Code (right)
    const barWidth = 500;
    const barHeight = Math.min(150, codeAreaHeight - 54);
    const barX = 64;
    const barY = codeTop + (codeAreaHeight - (barHeight + 40)) / 2;

    drawCrispBarcodeOnCanvas(ctx, options.barcode.modules, barX, barY, barWidth, barHeight);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText(options.barcode.normalizedValue, barX + barWidth / 2, barY + barHeight + 30);

    // Clean vertical divider
    const dividerX = 602;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dividerX, codeTop + 10);
    ctx.lineTo(dividerX, codeBottom - 10);
    ctx.stroke();

    // Right QR block
    const qrSize = Math.min(174, codeAreaHeight - 44);
    const qrX = dividerX + (width - 56 - dividerX - qrSize) / 2;
    const qrY = codeTop + (codeAreaHeight - (qrSize + 34)) / 2;

    if (options.qrDataUrl) {
      const qrImg = await loadImageElement(options.qrDataUrl);
      drawRoundedRectPath(ctx, qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#334155';
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.fillText('SCAN QR', qrX + qrSize / 2, qrY + qrSize + 24);
  }

  return canvas.toDataURL('image/png');
}
