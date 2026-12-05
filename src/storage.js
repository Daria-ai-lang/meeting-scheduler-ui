export const SERVER_URL_KEY = "meeting_scheduler_server_url";

/**
 * Приводит пользовательский ввод адреса сервера к единому виду без завершающего слэша.
 * Примеры:
 *   "localhost:8000" -> "http://localhost:8000"
 *   "http://127.0.0.1:8000/" -> "http://127.0.0.1:8000"
 */
export function normalizeServerUrl(rawInput) {
  const trimmed = String(rawInput ?? "").trim();
  if (!trimmed) {
    return "";
  }

  if (/\s/.test(trimmed)) {
    throw new Error("Адрес сервера не должен содержать пробелы");
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.includes("://")
      ? trimmed
      : `http://${trimmed}`;

  let parsed;
  try {
    parsed = new URL(withProtocol);
  } catch {
    throw new Error("Некорректный формат адреса сервера (пример: localhost:8000)");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Поддерживаются только протоколы http:// и https://");
  }

  if (!parsed.hostname) {
    throw new Error("Укажите корректное имя хоста или IP-адрес сервера");
  }

  return parsed.toString().replace(/\/+$/, "");
}

export function getSavedServerUrl(storage = window.localStorage) {
  try {
    return storage.getItem(SERVER_URL_KEY) || "";
  } catch {
    return "";
  }
}

export function saveServerUrl(rawInput, storage = window.localStorage) {
  const normalized = normalizeServerUrl(rawInput);
  if (!normalized) {
    throw new Error("Введите адрес сервера (например, localhost:8000)");
  }
  storage.setItem(SERVER_URL_KEY, normalized);
  return normalized;
}

export function clearSavedServerUrl(storage = window.localStorage) {
  storage.removeItem(SERVER_URL_KEY);
}
