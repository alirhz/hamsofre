const STORAGE_KEY = "hamsofre_gemini_api_key";
export const GEMINI_API_KEY_CHANGE_EVENT = "hamsofre:gemini-api-key-change";

export function getGeminiApiKey(): string {
  return sessionStorage.getItem(STORAGE_KEY)?.trim() || "";
}

export function getGeminiApiKeyHeaders(): Record<string, string> {
  const apiKey = getGeminiApiKey();
  return apiKey ? { "X-Gemini-Api-Key": apiKey } : {};
}

export function setGeminiApiKey(apiKey: string): void {
  const cleanKey = apiKey.trim();
  if (cleanKey) {
    sessionStorage.setItem(STORAGE_KEY, cleanKey);
  } else {
    sessionStorage.removeItem(STORAGE_KEY);
  }
  window.dispatchEvent(new Event(GEMINI_API_KEY_CHANGE_EVENT));
}
