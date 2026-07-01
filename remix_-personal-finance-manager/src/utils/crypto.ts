import CryptoJS from 'crypto-js';

const SECRET_KEY = (import.meta as any).env?.VITE_ENCRYPT_KEY || 'cosmic-slate-super-secret-key';

export const CryptoStorage = {
  /**
   * Encrypts and saves a value to localStorage
   */
  setItem(key: string, value: any): void {
    try {
      const stringValue = JSON.stringify(value);
      const encrypted = CryptoJS.AES.encrypt(stringValue, SECRET_KEY).toString();
      localStorage.setItem(key, encrypted);
    } catch (error) {
      console.error(`[CryptoStorage] Error encrypting key "${key}":`, error);
      // Fallback: save unencrypted if absolutely necessary so we don't break app flow,
      // but log the security failure.
      localStorage.setItem(key, JSON.stringify(value));
    }
  },

  /**
   * Retrieves, decrypts and parses a value from localStorage.
   * If the data is stored in unencrypted format, it automatically upgrades it.
   */
  getItem<T>(key: string): T | null {
    const rawValue = localStorage.getItem(key);
    if (rawValue === null || rawValue === undefined) {
      return null;
    }

    // CryptoJS AES-encrypted strings in default format always start with "U2FsdGVkX1" (base64 for "Salted__")
    const isEncrypted = rawValue.startsWith('U2FsdGVkX1');

    if (isEncrypted) {
      // 1. Attempt decryption
      try {
        let currentRaw = rawValue;
        let decryptedText = '';
        let safetyCounter = 0;

        // Loop to decrypt nested encrypted values recursively
        while (currentRaw && currentRaw.startsWith('U2FsdGVkX1') && safetyCounter < 5) {
          safetyCounter++;
          const bytes = CryptoJS.AES.decrypt(currentRaw, SECRET_KEY);
          decryptedText = bytes.toString(CryptoJS.enc.Utf8);
          if (!decryptedText) {
            break;
          }
          // If the decrypted output is still a JSON-wrapped string starting with U2FsdGVkX1, continue
          try {
            const parsed = JSON.parse(decryptedText);
            if (typeof parsed === 'string' && parsed.startsWith('U2FsdGVkX1')) {
              currentRaw = parsed;
            } else {
              break;
            }
          } catch (e) {
            break;
          }
        }

        if (decryptedText) {
          try {
            const parsed = JSON.parse(decryptedText);
            // If parsed value is still an encrypted-looking string, reject it
            if (typeof parsed === 'string' && parsed.startsWith('U2FsdGVkX1')) {
              return null;
            }
            return parsed as T;
          } catch (e) {
            // It could be a raw string that is not JSON (e.g. "net", "not_started")
            // But if it is a string starting with "U2FsdGVkX1", it's still encrypted/garbled, so we reject it
            if (decryptedText.startsWith('U2FsdGVkX1')) {
              console.warn(`[CryptoStorage] Decrypted text for key "${key}" is still encrypted after multiple passes. Returning null.`);
              return null;
            }
            // If it is just a plain string (like "net" or "saved"), we can return it safely as it's not encrypted
            return decryptedText as unknown as T;
          }
        } else {
          console.warn(`[CryptoStorage] Decryption returned empty string for key "${key}". Returning null to use default.`);
          return null;
        }
      } catch (error) {
        console.warn(`[CryptoStorage] Failed to decrypt key "${key}" (this is safely handled, returning default):`, error);
        return null;
      }
    }

    // 2. Backward compatibility fallback for unencrypted raw plain text
    try {
      // Try parsing as JSON (handles objects, arrays, numbers, booleans, quoted strings)
      const parsed = JSON.parse(rawValue);
      // If parsed value is an encrypted string, don't return it
      if (typeof parsed === 'string' && parsed.startsWith('U2FsdGVkX1')) {
        return null;
      }
      // Upgrade storage to encrypted format automatically
      this.setItem(key, parsed);
      return parsed as T;
    } catch (e) {
      // Raw unquoted text/string (e.g. "USD", "w2", etc.)
      if (rawValue.startsWith('U2FsdGVkX1')) {
        return null;
      }
      // Upgrade storage to encrypted format automatically
      this.setItem(key, rawValue);
      return rawValue as unknown as T;
    }
  },

  /**
   * Removes a value from localStorage
   */
  removeItem(key: string): void {
    localStorage.removeItem(key);
  }
};
