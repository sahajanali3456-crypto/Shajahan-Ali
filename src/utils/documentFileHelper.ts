import { DocumentApplication, DocumentAttachment, Lang } from '../types/store';
import {
  buildDocumentAcknowledgementHtml,
  MAX_FIRESTORE_INLINE_DATA_URL_LEN,
} from './documentApplyLogic';

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(dataUrl: string, maxDimension = 1100, quality = 0.72): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function fileToDocumentAttachment(
  file: File,
  label: string
): Promise<DocumentAttachment> {
  const rawDataUrl = await readFileAsDataUrl(file);
  let dataUrl = rawDataUrl;

  if (file.type.startsWith('image/') && rawDataUrl.length > MAX_FIRESTORE_INLINE_DATA_URL_LEN) {
    dataUrl = await compressImageDataUrl(rawDataUrl, 1080, 0.72);
    if (dataUrl.length > MAX_FIRESTORE_INLINE_DATA_URL_LEN) {
      dataUrl = await compressImageDataUrl(dataUrl, 800, 0.58);
    }
  }

  return {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: label.trim() || file.name,
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size || 0,
    uploadedAt: new Date().toISOString(),
    dataUrl,
  };
}

export async function resolveAttachmentDataUrl(
  att: DocumentAttachment,
  loadBlob?: (fileId: string) => Promise<string | null>
): Promise<string | null> {
  if (att.dataUrl) return att.dataUrl;
  if (loadBlob) {
    const cached = await loadBlob(att.id);
    if (cached) return cached;
  }
  return null;
}

export async function downloadDocumentAttachment(
  att: DocumentAttachment,
  loadBlob?: (fileId: string) => Promise<string | null>
): Promise<boolean> {
  const dataUrl = await resolveAttachmentDataUrl(att, loadBlob);
  if (!dataUrl) return false;
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = att.fileName || `${att.label}.bin`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}

export function downloadAcknowledgementReceipt(app: DocumentApplication, lang: Lang): void {
  const html = buildDocumentAcknowledgementHtml(app, lang);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${app.applicationCode}_Acknowledgement.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function printAcknowledgementReceipt(app: DocumentApplication, lang: Lang): void {
  const html = buildDocumentAcknowledgementHtml(app, lang);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // ignore print block
    }
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
  }, 250);
}
