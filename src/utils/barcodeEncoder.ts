/**
 * Pure, zero-dependency, 100% offline Code128B & EAN-13 barcode module encoder.
 * Produces exact binary bar/space module strings ('1' = black bar, '0' = white space)
 * suitable for crisp scalable SVG rendering and thermal/A4 sticker sheet printing.
 */

// Official Code 128 bar-width patterns (indices 0..106)
const CODE128_PATTERNS: string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

const EAN_L = [
  '0001101', '0011001', '0010011', '0111101', '0100011',
  '0110001', '0101111', '0111011', '0110111', '0001011',
];

const EAN_G = [
  '0100111', '0110011', '0011011', '0100001', '0011101',
  '0111001', '0000101', '0010001', '0001001', '0010111',
];

const EAN_R = [
  '1110010', '1100110', '1101100', '1000010', '1011100',
  '1001110', '1010000', '1000100', '1001000', '1110100',
];

const EAN_PARITY = [
  'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
  'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL',
];

export interface EncodedBarcode {
  format: 'CODE128' | 'EAN13';
  normalizedValue: string;
  modules: string; // '1' = dark bar, '0' = light space
}

export function computeEan13CheckDigit(twelveDigits: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(twelveDigits[i]) || 0;
    sum += i % 2 === 0 ? d : d * 3;
  }
  return (10 - (sum % 10)) % 10;
}

export function encodeEan13(rawDigits: string): EncodedBarcode | null {
  const digits = rawDigits.replace(/\D/g, '');
  if (digits.length !== 12 && digits.length !== 13) return null;
  const base12 = digits.slice(0, 12);
  const check = computeEan13CheckDigit(base12);
  const full13 = `${base12}${check}`;

  const firstDigit = Number(full13[0]);
  const parity = EAN_PARITY[firstDigit];
  let bits = '101'; // Left guard
  for (let i = 1; i <= 6; i++) {
    const d = Number(full13[i]);
    bits += parity[i - 1] === 'L' ? EAN_L[d] : EAN_G[d];
  }
  bits += '01010'; // Center guard
  for (let i = 7; i <= 12; i++) {
    const d = Number(full13[i]);
    bits += EAN_R[d];
  }
  bits += '101'; // Right guard

  return {
    format: 'EAN13',
    normalizedValue: full13,
    modules: bits,
  };
}

function widthsToBits(pattern: string): string {
  let out = '';
  for (let i = 0; i < pattern.length; i++) {
    const width = Number(pattern[i]);
    const bit = i % 2 === 0 ? '1' : '0';
    out += bit.repeat(width);
  }
  return out;
}

export function encodeCode128B(rawText: string): EncodedBarcode {
  const cleaned =
    String(rawText || '')
      .replace(/[^\x20-\x7E]/g, '')
      .trim()
      .slice(0, 48) || 'SMS-101';

  const START_B = 104;
  const STOP = 106;
  const codes: number[] = [START_B];
  let checksum = START_B;

  for (let i = 0; i < cleaned.length; i++) {
    const code = cleaned.charCodeAt(i) - 32;
    const safeCode = Math.max(0, Math.min(94, code));
    codes.push(safeCode);
    checksum += safeCode * (i + 1);
  }

  codes.push(checksum % 103);
  codes.push(STOP);

  const modules = codes.map((c) => widthsToBits(CODE128_PATTERNS[c])).join('');

  return {
    format: 'CODE128',
    normalizedValue: cleaned,
    modules,
  };
}

export function encodeBarcode(
  value: string,
  preferredFormat: 'AUTO' | 'CODE128' | 'EAN13' = 'AUTO'
): EncodedBarcode {
  const trimmed = String(value || '').trim();
  const digitsOnly = /^\d{12,13}$/.test(trimmed);

  if (preferredFormat === 'EAN13' || (preferredFormat === 'AUTO' && digitsOnly)) {
    const ean = encodeEan13(trimmed);
    if (ean) return ean;
  }

  return encodeCode128B(trimmed);
}
