import { encryptApiKey, decryptApiKey } from "./encryption";
import type { AIProvider } from "@/types/api";

const STORAGE_PREFIX = "dayoneai_key_";
const SALT_PREFIX = "dayoneai_salt_";
const LEGACY_STATIC_SALT = "dayoneai_v1_static_salt";

function generateRandomSalt(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function getOrCreateSalt(userId: string): string {
  const saltKey = `${SALT_PREFIX}${userId}`;
  const existing = localStorage.getItem(saltKey);
  if (existing) return existing;

  const salt = generateRandomSalt();
  localStorage.setItem(saltKey, salt);
  return salt;
}

function getEncryptionPassword(userId: string, salt: string): string {
  return `${userId}_${salt}`;
}

let cachedUserId: string | null = null;

export function setUserId(userId: string): void {
  cachedUserId = userId;
}

function getUserId(): string {
  if (!cachedUserId) {
    throw new Error("User ID not set. Call setUserId() first.");
  }
  return cachedUserId;
}

export async function saveApiKey(
  provider: AIProvider,
  apiKey: string
): Promise<void> {
  const userId = getUserId();
  const salt = getOrCreateSalt(userId);
  const password = getEncryptionPassword(userId, salt);
  const encrypted = await encryptApiKey(apiKey, password);
  localStorage.setItem(`${STORAGE_PREFIX}${provider}`, encrypted);
}

export async function getApiKey(
  provider: AIProvider
): Promise<string | null> {
  const encrypted = localStorage.getItem(`${STORAGE_PREFIX}${provider}`);
  if (!encrypted) return null;

  const userId = getUserId();

  // Try with the per-user random salt first
  const saltKey = `${SALT_PREFIX}${userId}`;
  const storedSalt = localStorage.getItem(saltKey);
  if (storedSalt) {
    try {
      return await decryptApiKey(
        encrypted,
        getEncryptionPassword(userId, storedSalt)
      );
    } catch {
      // Fall through to legacy salt
    }
  }

  // Backward compat: try the old static salt for keys saved before this update
  try {
    const decrypted = await decryptApiKey(
      encrypted,
      getEncryptionPassword(userId, LEGACY_STATIC_SALT)
    );
    // Re-encrypt with the new random salt so it migrates on next read
    await saveApiKey(provider, decrypted);
    return decrypted;
  } catch {
    // Key is unreadable — may be corrupted or from a different user
    return null;
  }
}

export function removeApiKey(provider: AIProvider): void {
  localStorage.removeItem(`${STORAGE_PREFIX}${provider}`);
}

export function hasApiKey(provider: AIProvider): boolean {
  return localStorage.getItem(`${STORAGE_PREFIX}${provider}`) !== null;
}
