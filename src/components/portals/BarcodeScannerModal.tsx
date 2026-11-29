import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Flashlight,
  ImageUp,
  Keyboard,
  Minus,
  Plus,
  RefreshCw,
  ScanBarcode,
  SwitchCamera,
  Volume2,
  VolumeX,
  WifiOff,
  HardDrive,
  X,
} from 'lucide-react';
import { Lang, Product } from '../../types/store';
import {
  formatINR,
  isDuplicateScanWithinCooldown,
  matchOfflineCatalogQuickSearch,
  normalizeBarcode,
  selectPreferredRearCameraIndex,
} from '../../utils/storeLogic';

export interface ScanFeedback {
  type: 'success' | 'warning' | 'error';
  code: string;
  message: string;
  detail?: string;
}

export interface ScannedCartPreviewItem {
  productId: string;
  nameEn: string;
  nameBn: string;
  quantity: number;
  unitPrice: number;
}

interface NativeBarcodeDetector {
  detect: (source: HTMLVideoElement | ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

interface BarcodeScannerModalProps {
  open: boolean;
  lang: Lang;
  /** 'pos' adds scanned items to the bill; 'capture' returns the raw barcode string (e.g. for Admin SKU input) */
  mode?: 'pos' | 'capture';
  /** Called whenever a barcode is decoded or manually entered. Return feedback for inline display. */
  onDetected: (barcode: string, qtyMultiplier?: number) => ScanFeedback;
  /** Optional summary displayed in the footer (e.g. current bill count & total) */
  sessionSummary?: string;
  /** Live connectivity state so staff know scanning is running 100% offline */
  isOnline?: boolean;
  /** Number of cached IndexedDB SKUs available for offline matching */
  catalogCount?: number;
  /** Cached offline catalog products for instant manual/fallback lookup suggestions */
  catalogProducts?: Product[];
  /** Live POS bill items so staff can review & undo/adjust quantities without closing the scanner */
  scannedCartItems?: ScannedCartPreviewItem[];
  /** Callback to adjust item qty (-1 / +1) directly from the scanner mini-tray */
  onAdjustItemQty?: (productId: string, delta: number) => void;
  onClose: () => void;
}

const NATIVE_BARCODE_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'itf',
  'qr_code',
];

function playBeep(kind: 'success' | 'error'): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'success' ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(kind === 'success' ? 1180 : 320, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      ctx.currentTime + (kind === 'success' ? 0.11 : 0.22)
    );
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (kind === 'success' ? 0.12 : 0.24));
    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Ignore audio restrictions in headless/muted environments
  }
}

function triggerHaptic(kind: 'success' | 'error'): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(kind === 'success' ? 45 : [30, 40, 30]);
    }
  } catch {
    // Ignore vibration restrictions
  }
}

function buildReader(): BrowserMultiFormatReader {
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.ITF,
    BarcodeFormat.QR_CODE,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(hints, {
    delayBetweenScanAttempts: 180,
    delayBetweenScanSuccess: 600,
  });
}

async function createNativeDetectorIfSupported(): Promise<NativeBarcodeDetector | null> {
  try {
    const DetectorCtor = (
      window as unknown as { BarcodeDetector?: NativeBarcodeDetectorConstructor }
    ).BarcodeDetector;
    if (!DetectorCtor) return null;

    if (typeof DetectorCtor.getSupportedFormats === 'function') {
      const supported = await DetectorCtor.getSupportedFormats();
      const usable = NATIVE_BARCODE_FORMATS.filter((f) => supported.includes(f));
      if (usable.length === 0) return null;
      return new DetectorCtor({ formats: usable });
    }
    return new DetectorCtor({ formats: NATIVE_BARCODE_FORMATS });
  } catch {
    return null;
  }
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  lang,
  mode = 'pos',
  onDetected,
  sessionSummary,
  isOnline = true,
  catalogCount,
  catalogProducts = [],
  scannedCartItems = [],
  onAdjustItemQty,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const manualInputRef = useRef<HTMLInputElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const lastScanRef = useRef<{ code: string; timestamp: number } | null>(null);
  const hasAutoSelectedCameraRef = useRef<boolean>(false);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'error'>('starting');
  const [cameraError, setCameraError] = useState<string>('');
  const [decoderEngine, setDecoderEngine] = useState<'native' | 'zxing'>('zxing');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceIdx, setActiveDeviceIdx] = useState<number>(0);
  const [continuousMode, setContinuousMode] = useState<boolean>(mode === 'pos');
  const [qtyMultiplier, setQtyMultiplier] = useState<1 | 2 | 5>(1);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [torchOn, setTorchOn] = useState<boolean>(false);
  const [manualCode, setManualCode] = useState<string>('');
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [flashActive, setFlashActive] = useState<boolean>(false);
  const [cameraRestartNonce, setCameraRestartNonce] = useState<number>(0);

  const continuousRef = useRef(continuousMode);
  continuousRef.current = continuousMode;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const qtyMultiplierRef = useRef<1 | 2 | 5>(qtyMultiplier);
  qtyMultiplierRef.current = qtyMultiplier;

  const quickMatches = useMemo(() => {
    if (mode !== 'pos' || catalogProducts.length === 0 || !manualCode.trim()) return [];
    return matchOfflineCatalogQuickSearch(manualCode, catalogProducts, 4);
  }, [catalogProducts, manualCode, mode]);

  const stopCamera = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    try {
      controlsRef.current?.stop();
    } catch {
      // ignore cleanup errors
    }
    controlsRef.current = null;
    const videoEl = videoRef.current;
    if (videoEl && videoEl.srcObject) {
      const stream = videoEl.srcObject as MediaStream;
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      videoEl.srcObject = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const processCode = useCallback(
    (rawCode: string, fromCamera: boolean) => {
      const clean = normalizeBarcode(rawCode);
      if (!clean) return;

      const now = Date.now();
      if (fromCamera && isDuplicateScanWithinCooldown(lastScanRef.current, clean, now, 1500)) {
        return;
      }
      lastScanRef.current = { code: clean, timestamp: now };

      const multiplier = mode === 'pos' ? qtyMultiplierRef.current : 1;
      const result = onDetectedRef.current(clean, multiplier);
      setFeedback(result);

      if (result.type === 'success') {
        setFlashActive(true);
        window.setTimeout(() => setFlashActive(false), 320);
        if (soundRef.current) playBeep('success');
        triggerHaptic('success');
        if (!continuousRef.current || mode === 'capture') {
          window.setTimeout(() => {
            stopCamera();
            onCloseRef.current();
          }, 260);
        }
      } else {
        if (soundRef.current) playBeep('error');
        triggerHaptic('error');
      }
    },
    [mode, stopCamera]
  );

  // Reset modal-open transient state
  useEffect(() => {
    if (!open) {
      hasAutoSelectedCameraRef.current = false;
      setQtyMultiplier(1);
    }
  }, [open]);

  // Start / restart camera stream whenever modal opens or selected camera changes
  useEffect(() => {
    if (!open) {
      stopCamera();
      setFeedback(null);
      setManualCode('');
      lastScanRef.current = null;
      return;
    }

    let cancelled = false;
    setCameraState('starting');
    setCameraError('');

    const startScanner = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        if (!cancelled) {
          setCameraState('error');
          setCameraError(
            lang === 'bn'
              ? 'এই ব্রাউজারে ক্যামেরা সাপোর্ট পাওয়া যায়নি। নিচে অফলাইন বারকোড/SKU সার্চ ব্যবহার করুন বা ছবি আপলোড করুন।'
              : 'Camera access is not available in this browser. Use offline barcode/SKU entry or upload a barcode image below.'
          );
        }
        return;
      }

      try {
        let videoInputs: MediaDeviceInfo[] = [];
        try {
          videoInputs = await BrowserMultiFormatReader.listVideoInputDevices();
        } catch {
          videoInputs = [];
        }

        if (cancelled) return;
        setDevices(videoInputs);

        // Auto-select rear/environment camera on mobile devices on first open
        let resolvedIdx = activeDeviceIdx;
        if (!hasAutoSelectedCameraRef.current && videoInputs.length > 1) {
          const preferredIdx = selectPreferredRearCameraIndex(videoInputs);
          hasAutoSelectedCameraRef.current = true;
          if (preferredIdx !== activeDeviceIdx) {
            setActiveDeviceIdx(preferredIdx);
            return;
          }
          resolvedIdx = preferredIdx;
        } else if (!hasAutoSelectedCameraRef.current) {
          hasAutoSelectedCameraRef.current = true;
        }

        const videoEl = videoRef.current;
        if (!videoEl) return;

        const selectedDevice = videoInputs[resolvedIdx];
        const constraints: MediaStreamConstraints = selectedDevice?.deviceId
          ? {
              video: {
                deviceId: { exact: selectedDevice.deviceId },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
              audio: false,
            }
          : {
              video: {
                facingMode: { ideal: 'environment' },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
              audio: false,
            };

        // Prefer hardware-accelerated native BarcodeDetector (100% offline), with ZXing offline fallback
        const nativeDetector = await createNativeDetectorIfSupported();
        if (cancelled) return;

        if (nativeDetector) {
          const stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          videoEl.srcObject = stream;
          await videoEl.play();
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }

          setDecoderEngine('native');
          setCameraState('active');

          const track = stream.getVideoTracks()[0];
          const caps =
            track && typeof track.getCapabilities === 'function'
              ? (track.getCapabilities() as { torch?: boolean })
              : null;
          if (caps?.torch) {
            setTorchSupported(true);
          }

          let lastFrameCheck = 0;
          let detecting = false;

          const scanLoop = (ts: number) => {
            if (cancelled) return;
            if (!detecting && ts - lastFrameCheck >= 160 && videoEl.readyState >= 2) {
              lastFrameCheck = ts;
              detecting = true;
              nativeDetector
                .detect(videoEl)
                .then((codes) => {
                  if (!cancelled && codes.length > 0 && codes[0]?.rawValue) {
                    processCode(codes[0].rawValue, true);
                  }
                })
                .catch(() => {
                  // Ignore single-frame decode glitches
                })
                .finally(() => {
                  detecting = false;
                });
            }
            rafIdRef.current = window.requestAnimationFrame(scanLoop);
          };
          rafIdRef.current = window.requestAnimationFrame(scanLoop);
        } else {
          const reader = buildReader();
          const controls = await reader.decodeFromConstraints(constraints, videoEl, (result) => {
            if (cancelled) return;
            if (result) {
              processCode(result.getText(), true);
            }
          });

          if (cancelled) {
            controls.stop();
            return;
          }

          controlsRef.current = controls;
          setDecoderEngine('zxing');
          setCameraState('active');

          if (typeof controls.switchTorch === 'function') {
            const stream = videoEl.srcObject as MediaStream | null;
            const track = stream?.getVideoTracks()[0];
            const caps =
              track && typeof track.getCapabilities === 'function'
                ? (track.getCapabilities() as { torch?: boolean })
                : null;
            if (caps?.torch) {
              setTorchSupported(true);
            }
          }
        }

        // Refresh device labels after permission grant
        try {
          const updatedInputs = await BrowserMultiFormatReader.listVideoInputDevices();
          if (!cancelled && updatedInputs.length > 0) {
            setDevices(updatedInputs);
          }
        } catch {
          // ignore
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        const denied = /denied|permission|notallowed/i.test(msg);
        const notFound = /notfound|no camera|requested device not found|overconstrained/i.test(msg);
        setCameraState('error');
        if (denied) {
          setCameraError(
            lang === 'bn'
              ? 'ক্যামেরা অনুমতি বাতিল করা হয়েছে। ব্রাউজার সেটিংস থেকে ক্যামেরা চালু করুন অথবা নিচে অফলাইন বারকোড/SKU লিখুন।'
              : 'Camera permission was denied. Allow camera access in browser settings or use offline barcode/SKU entry below.'
          );
        } else if (notFound) {
          setCameraError(
            lang === 'bn'
              ? 'কোনো ক্যামেরা পাওয়া যায়নি। নিচে অফলাইন বারকোড/SKU লিখুন অথবা বারকোডের ছবি আপলোড করুন।'
              : 'No camera detected on this device. Use offline barcode/SKU entry or upload a barcode image below.'
          );
        } else {
          setCameraError(
            lang === 'bn'
              ? 'ক্যামেরা চালু করা যায়নি। আবার চেষ্টা করুন অথবা নিচে বারকোড/SKU লিখুন।'
              : 'Unable to start camera feed. Retry camera or use manual barcode entry below.'
          );
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [activeDeviceIdx, cameraRestartNonce, lang, open, processCode, stopCamera]);

  // Escape key closes modal cleanly
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopCamera();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open, stopCamera]);

  const handleToggleTorch = async () => {
    try {
      const next = !torchOn;
      if (controlsRef.current?.switchTorch) {
        await controlsRef.current.switchTorch(next);
        setTorchOn(next);
        return;
      }
      const stream = videoRef.current?.srcObject as MediaStream | null;
      const track = stream?.getVideoTracks()[0];
      if (track && typeof track.applyConstraints === 'function') {
        await track.applyConstraints({
          advanced: [{ torch: next } as MediaTrackConstraintSet],
        });
        setTorchOn(next);
      }
    } catch {
      setTorchSupported(false);
    }
  };

  const handleSwitchCamera = () => {
    if (devices.length < 2) return;
    setActiveDeviceIdx((prev) => (prev + 1) % devices.length);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeBarcode(manualCode);
    if (!clean) return;
    processCode(clean, false);
    setManualCode('');
    manualInputRef.current?.focus();
  };

  const handleQuickMatchPick = (sku: string) => {
    processCode(sku, false);
    setManualCode('');
    manualInputRef.current?.focus();
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    try {
      const reader = buildReader();
      const decoded = await reader.decodeFromImageUrl(objectUrl);
      processCode(decoded.getText(), false);
    } catch {
      if (soundRef.current) playBeep('error');
      triggerHaptic('error');
      setFeedback({
        type: 'error',
        code: file.name,
        message:
          lang === 'bn'
            ? 'ছবিতে কোনো স্পষ্ট বারকোড পাওয়া যায়নি।'
            : 'No readable barcode detected in that image.',
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  if (!open) return null;

  const cachedCount = catalogCount ?? catalogProducts.length;
  const recentScannedItems = scannedCartItems.slice(-4).reverse();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'বারকোড স্ক্যানার' : 'POS Barcode Scanner'}
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 bg-[#F0FDF4]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#15803D] text-white flex items-center justify-center shrink-0">
              <ScanBarcode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-[#14532D] truncate">
                {mode === 'capture'
                  ? lang === 'bn'
                    ? 'পণ্যের বারকোড স্ক্যান করুন'
                    : 'Scan Product Barcode'
                  : lang === 'bn'
                  ? 'POS ক্যামেরা বারকোড স্ক্যানার'
                  : 'POS Camera Barcode Scanner'}
              </h2>
              <p className="text-[11px] text-slate-600 truncate">
                EAN-13 · UPC · Code-128 · QR ·{' '}
                {decoderEngine === 'native'
                  ? lang === 'bn'
                    ? 'নেটিভ অফলাইন ইঞ্জিন'
                    : 'Native Offline Engine'
                  : lang === 'bn'
                  ? 'ZXing অফলাইন ইঞ্জিন'
                  : 'ZXing Offline Engine'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close Barcode Scanner"
            className="w-8 h-8 rounded-lg border border-emerald-200 bg-white text-slate-600 hover:text-slate-900 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Offline Catalog Readiness Strip */}
        {mode === 'pos' && (
          <div
            data-testid="scanner-offline-strip"
            className={`px-4 py-1.5 text-[11px] font-semibold flex items-center justify-between gap-2 border-b ${
              isOnline
                ? 'bg-emerald-50/70 border-emerald-100 text-[#14532D]'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              {isOnline ? (
                <HardDrive className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              )}
              <span>
                {isOnline
                  ? lang === 'bn'
                    ? 'অফলাইন প্রস্তুত · ইন্টারনেট ছাড়াই স্ক্যান চলবে'
                    : 'Offline Ready · Scanning works without internet'
                  : lang === 'bn'
                  ? 'অফলাইন মোড চালু · লোকাল IndexedDB থেকে স্ক্যান হচ্ছে'
                  : 'Offline Mode Active · Scanning from local IndexedDB'}
              </span>
            </span>
            {cachedCount > 0 && (
              <span className="font-mono text-[10px] font-bold shrink-0 px-1.5 py-0.5 rounded bg-white/80 border border-current/15">
                {cachedCount} {lang === 'bn' ? 'পণ্য' : 'SKUs'}
              </span>
            )}
          </div>
        )}

        {/* Body */}
        <div className="p-4 space-y-3 overflow-y-auto">
          {/* Camera Viewport */}
          <div
            data-testid="barcode-camera-viewport"
            className={`relative rounded-xl overflow-hidden bg-slate-900 aspect-[16/9] sm:aspect-[16/10] flex items-center justify-center border-2 transition-colors ${
              flashActive ? 'border-[#22C55E]' : 'border-slate-800'
            }`}
          >
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${
                cameraState === 'active' ? 'opacity-100' : 'opacity-0'
              }`}
            />

            {/* Active Targeting Reticle */}
            {cameraState === 'active' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-[78%] h-[52%] relative rounded-lg border border-white/25 bg-transparent shadow-[0_0_0_9999px_rgba(15,23,42,0.42)]">
                  <span className="absolute -top-0.5 -left-0.5 w-5 h-5 border-t-[3px] border-l-[3px] border-[#22C55E] rounded-tl-md" />
                  <span className="absolute -top-0.5 -right-0.5 w-5 h-5 border-t-[3px] border-r-[3px] border-[#22C55E] rounded-tr-md" />
                  <span className="absolute -bottom-0.5 -left-0.5 w-5 h-5 border-b-[3px] border-l-[3px] border-[#22C55E] rounded-bl-md" />
                  <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 border-b-[3px] border-r-[3px] border-[#22C55E] rounded-br-md" />
                  <div className="absolute left-3 right-3 top-1/2 -translate-y-1/2 h-0.5 bg-[#22C55E]/90 shadow-[0_0_8px_#22C55E]" />
                </div>
                <div className="absolute bottom-2.5 inset-x-0 text-center">
                  <span className="inline-block rounded-md bg-slate-950/75 px-2.5 py-1 text-[11px] font-medium text-white">
                    {lang === 'bn'
                      ? 'বারকোডটি ফ্রেমের ভেতরে ধরুন'
                      : 'Align barcode inside the frame'}
                  </span>
                </div>
              </div>
            )}

            {/* Starting State */}
            {cameraState === 'starting' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-200 px-6 text-center">
                <Camera className="w-7 h-7 text-emerald-400 animate-pulse" />
                <p className="text-xs font-semibold">
                  {lang === 'bn' ? 'ক্যামেরা চালু হচ্ছে...' : 'Starting device camera...'}
                </p>
              </div>
            )}

            {/* Camera Unavailable / Denied Fallback */}
            {cameraState === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-5 text-center bg-slate-900 text-slate-200">
                <CameraOff className="w-6 h-6 text-amber-400" />
                <p className="text-xs leading-relaxed text-slate-200 max-w-sm">{cameraError}</p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setCameraRestartNonce((n) => n + 1)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry Camera'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
                  >
                    <ImageUp className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'ছবি থেকে স্ক্যান' : 'Scan Image'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Camera & Scan Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {mode === 'pos' && (
                <>
                  <div
                    className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]"
                    role="group"
                    aria-label="Scan mode"
                  >
                    <button
                      type="button"
                      onClick={() => setContinuousMode(true)}
                      className={`px-2 py-1 rounded-md font-semibold transition ${
                        continuousMode ? 'bg-[#15803D] text-white' : 'text-slate-600'
                      }`}
                    >
                      {lang === 'bn' ? 'একাধিক' : 'Continuous'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setContinuousMode(false)}
                      className={`px-2 py-1 rounded-md font-semibold transition ${
                        !continuousMode ? 'bg-[#15803D] text-white' : 'text-slate-600'
                      }`}
                    >
                      {lang === 'bn' ? 'একটি' : 'Single'}
                    </button>
                  </div>

                  {/* Quick Quantity Multiplier */}
                  <div
                    className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]"
                    role="group"
                    aria-label="Scan quantity multiplier"
                  >
                    {([1, 2, 5] as const).map((mult) => (
                      <button
                        key={mult}
                        type="button"
                        onClick={() => setQtyMultiplier(mult)}
                        aria-pressed={qtyMultiplier === mult}
                        className={`px-2 py-1 rounded-md font-mono font-bold transition ${
                          qtyMultiplier === mult
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ×{mult}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                aria-label={soundEnabled ? 'Mute scanner beep' : 'Enable scanner beep'}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#15803D]" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>
                  {soundEnabled
                    ? lang === 'bn'
                      ? 'শব্দ'
                      : 'Beep'
                    : lang === 'bn'
                    ? 'নীরব'
                    : 'Mute'}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {torchSupported && (
                <button
                  type="button"
                  onClick={handleToggleTorch}
                  aria-label="Toggle flashlight"
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                    torchOn
                      ? 'border-amber-400 bg-amber-50 text-amber-800'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Flashlight className="w-3.5 h-3.5" />
                  <span>{torchOn ? (lang === 'bn' ? 'চালু' : 'On') : lang === 'bn' ? 'ফ্ল্যাশ' : 'Torch'}</span>
                </button>
              )}

              {devices.length > 1 && (
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  aria-label="Switch camera"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <SwitchCamera className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'ক্যামেরা' : 'Switch'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ImageUp className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'ছবি' : 'Photo'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
                aria-label="Upload barcode image"
              />
            </div>
          </div>

          {/* Live Scan Result Banner */}
          {feedback && (
            <div
              role="status"
              data-testid="barcode-scan-feedback"
              className={`rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 text-xs ${
                feedback.type === 'success'
                  ? 'bg-[#F0FDF4] border-emerald-200 text-[#14532D]'
                  : feedback.type === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-bold">{feedback.message}</div>
                <div className="text-[11px] opacity-80 font-mono truncate">
                  {feedback.code}
                  {feedback.detail ? ` · ${feedback.detail}` : ''}
                </div>
              </div>
            </div>
          )}

          {/* Live Scanned Cart Mini-Tray (Continuous POS Mode Review & Undo) */}
          {mode === 'pos' && recentScannedItems.length > 0 && (
            <div
              data-testid="scanner-cart-tray"
              className="rounded-xl border border-emerald-200 bg-[#F0FDF4]/60 px-3 py-2 space-y-1.5"
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-[#14532D]">
                <span>
                  {lang === 'bn' ? 'বিলে যুক্ত পণ্যসমূহ' : 'Items in Current Bill'} (
                  {scannedCartItems.reduce((sum, i) => sum + i.quantity, 0)})
                </span>
                <span className="font-mono text-[10px] text-slate-500">
                  {lang === 'bn' ? 'সংখ্যা পরিবর্তন বা বাতিল করুন' : 'Adjust or undo'}
                </span>
              </div>
              <div className="divide-y divide-emerald-100 max-h-28 overflow-y-auto">
                {recentScannedItems.map((item) => (
                  <div
                    key={item.productId}
                    className="py-1.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-900 truncate">
                        {lang === 'bn' ? item.nameBn : item.nameEn}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {formatINR(item.unitPrice)} × {item.quantity} ={' '}
                        <span className="font-bold text-[#14532D]">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                    {onAdjustItemQty && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onAdjustItemQty(item.productId, -1)}
                          aria-label={`Decrease scanned ${item.nameEn}`}
                          className="w-6 h-6 rounded-md border border-emerald-200 bg-white text-slate-700 hover:bg-emerald-50 inline-flex items-center justify-center"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-center font-mono font-bold text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onAdjustItemQty(item.productId, 1)}
                          aria-label={`Increase scanned ${item.nameEn}`}
                          className="w-6 h-6 rounded-md border border-emerald-200 bg-white text-slate-700 hover:bg-emerald-50 inline-flex items-center justify-center"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Manual Barcode / USB Scanner Entry & Offline Quick Match */}
          <form onSubmit={handleManualSubmit} className="space-y-2 pt-1 border-t border-slate-100">
            <label
              htmlFor="manual-barcode-input"
              className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600"
            >
              <Keyboard className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {lang === 'bn'
                  ? 'ম্যানুয়াল বারকোড / SKU / পণ্যের নাম লিখুন (অথবা USB স্ক্যানার)'
                  : 'Manual Barcode / SKU / Name Lookup (or USB scanner)'}
              </span>
            </label>
            <div className="flex gap-2">
              <input
                id="manual-barcode-input"
                ref={manualInputRef}
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'যেমন: SMS-101, 890... বা পণ্যের নাম'
                    : 'e.g. SMS-101, EAN-13, or product name'
                }
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono focus:border-[#15803D] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D] shrink-0"
              >
                {mode === 'capture'
                  ? lang === 'bn'
                    ? 'ব্যবহার করুন'
                    : 'Use Code'
                  : lang === 'bn'
                  ? `যোগ (×${qtyMultiplier})`
                  : `Add (×${qtyMultiplier})`}
              </button>
            </div>

            {/* Instant Offline IndexedDB Suggestions */}
            {quickMatches.length > 0 && (
              <div
                data-testid="scanner-offline-suggestions"
                className="rounded-xl border border-slate-200 bg-slate-50 divide-y divide-slate-200/70 overflow-hidden"
              >
                {quickMatches.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    disabled={prod.stock <= 0}
                    onClick={() => handleQuickMatchPick(prod.sku)}
                    className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs hover:bg-[#F0FDF4] transition disabled:opacity-45"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {lang === 'bn' ? prod.nameBn : prod.nameEn}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {prod.sku} · {prod.unit} ·{' '}
                        <span className={prod.stock <= 0 ? 'text-red-600' : 'text-[#15803D]'}>
                          {lang === 'bn' ? `স্টক ${prod.stock}` : `Stock ${prod.stock}`}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-[#14532D]">
                        {formatINR(prod.salePrice)}
                      </span>
                      <span className="rounded-md bg-[#15803D] px-2 py-0.5 text-[10px] font-bold text-white">
                        +×{qtyMultiplier}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </form>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-2 text-xs">
          <div className="font-mono font-semibold text-[#14532D] truncate">
            {sessionSummary || (lang === 'bn' ? 'স্ক্যান করার জন্য প্রস্তুত' : 'Ready to scan')}
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="rounded-lg bg-[#15803D] px-3.5 py-1.5 font-bold text-white hover:bg-[#14532D] shrink-0"
          >
            {mode === 'pos' && scannedCartItems.length > 0
              ? lang === 'bn'
                ? 'সম্পন্ন · বিল দেখুন'
                : 'Done · View Bill'
              : lang === 'bn'
              ? 'সম্পন্ন'
              : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
};
