"use client";

import { useSyncExternalStore } from "react";

/**
 * Module-level "feedback context" store that lets a deeper component (e.g.
 * SessionStepper) override the URL-based screen label used by the floating
 * FeedbackButton. This is needed because the dashboard renders sessions via
 * an internal `sessionMode` state toggle — the URL stays `/dashboard` even
 * while the user is on Lesson / Quiz / Exercise / Myth / Done steps, so
 * `usePathname()` alone can't distinguish them.
 *
 * Why a module store and not a React Context Provider:
 * - The FeedbackButton mounts in TWO trees (dashboard layout + onboarding
 *   page) and the onboarding tree doesn't share a provider tree with the
 *   dashboard. A module-level store sidesteps the provider question entirely.
 * - useSyncExternalStore is built into React 18+, no new dependency, SSR-safe.
 *
 * Usage:
 *   // Inside a component that wants to override the label:
 *   useEffect(() => {
 *     setFeedbackContext({ path: "/dashboard#lesson", label: "Session: Lesson" });
 *     return () => setFeedbackContext(null);
 *   }, [currentStep]);
 *
 *   // Inside the FeedbackButton (already wired):
 *   const override = useFeedbackContext();
 *   const label = override?.label ?? getPageLabel(pathname);
 */

export interface FeedbackContextOverride {
  path: string;
  label: string;
}

let current: FeedbackContextOverride | null = null;
const listeners = new Set<() => void>();

export function setFeedbackContext(value: FeedbackContextOverride | null): void {
  current = value;
  listeners.forEach((listener) => listener());
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function getSnapshot(): FeedbackContextOverride | null {
  return current;
}

function getServerSnapshot(): FeedbackContextOverride | null {
  return null;
}

export function useFeedbackContext(): FeedbackContextOverride | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
