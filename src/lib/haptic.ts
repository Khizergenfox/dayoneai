/**
 * Lightweight haptic feedback for mobile devices.
 * Calls navigator.vibrate() if available, silently fails otherwise.
 */

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Silently fail — haptic is optional
    }
  }
}

/** Short pulse on send */
export function hapticSend(): void {
  vibrate(50);
}

/** Double-tap on response received */
export function hapticReceive(): void {
  vibrate([30, 20, 30]);
}

/** Error pattern */
export function hapticError(): void {
  vibrate([100, 50, 100]);
}
