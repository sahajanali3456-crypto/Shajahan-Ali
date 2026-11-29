/**
 * 100% offline Web Audio API alert synthesizer & safe Browser Notification helpers
 * for SHAJAHAN MINI SUPER STORE. Zero external audio files required.
 */

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {
        // Ignore browser autoplay block until user interacts
      });
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Plays a pleasant, crisp 2-tone ascending notification chime when a new order arrives.
 */
export function playNewOrderChime(): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    const now = ctx.currentTime;

    const scheduleTone = (freq: number, startOffset: number, duration: number, peakGain: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + startOffset);

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    scheduleTone(880, 0, 0.16, 0.18);
    scheduleTone(1174.66, 0.14, 0.24, 0.2);
    return true;
  } catch {
    return false;
  }
}

/**
 * Plays a distinct urgent two-pulse alert tone when Pending Orders exceed 5.
 * Designed to be triggered cleanly on an interval and stopped immediately when muted or resolved.
 */
export function playUrgentPendingAlarmPulse(): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    const now = ctx.currentTime;

    const scheduleBeep = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + startOffset);

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.015);
      gain.gain.setValueAtTime(0.14, now + startOffset + Math.max(0.03, duration - 0.02));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    scheduleBeep(960, 0, 0.14);
    scheduleBeep(720, 0.17, 0.14);
    scheduleBeep(960, 0.34, 0.16);
    return true;
  } catch {
    return false;
  }
}

export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return window.Notification.permission;
  } catch {
    return 'unsupported';
  }
}

export async function requestOrderNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    if (window.Notification.permission !== 'default') {
      return window.Notification.permission;
    }
    const result = await window.Notification.requestPermission();
    return result;
  } catch {
    return getBrowserNotificationPermission();
  }
}

export function showBrowserOrderNotification(
  title: string,
  body: string,
  tag?: string
): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  try {
    if (window.Notification.permission !== 'granted') {
      return false;
    }
    const notification = new window.Notification(title, {
      body,
      tag: tag || 'shajahan-new-order',
      icon: '/favicon.ico',
    });
    notification.onclick = () => {
      try {
        window.focus();
        notification.close();
      } catch {
        // ignore
      }
    };
    return true;
  } catch {
    return false;
  }
}
