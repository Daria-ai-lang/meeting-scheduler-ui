import { beforeEach, describe, expect, it } from "vitest";
import {
  SERVER_URL_KEY,
  clearSavedServerUrl,
  getSavedServerUrl,
  normalizeServerUrl,
  saveServerUrl
} from "../src/storage.js";

describe("storage: нормализация и сохранение адреса сервера в localStorage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("добавляет http:// к адресу вида localhost:8000", () => {
    expect(normalizeServerUrl("localhost:8000")).toBe("http://localhost:8000");
  });

  it("удаляет пробелы по краям и лишние слэши в конце", () => {
    expect(normalizeServerUrl("  http://127.0.0.1:8000///  ")).toBe("http://127.0.0.1:8000");
  });

  it("сохраняет https-протокол без изменений", () => {
    expect(normalizeServerUrl("https://api.example.com/v1/")).toBe("https://api.example.com/v1");
  });

  it("отклоняет неподдерживаемые протоколы и пробелы внутри адреса", () => {
    expect(() => normalizeServerUrl("ftp://localhost:8000")).toThrow("http://");
    expect(() => normalizeServerUrl("localhost 8000")).toThrow("пробелы");
  });

  it("сохраняет, читает и удаляет адрес сервера в localStorage", () => {
    expect(getSavedServerUrl()).toBe("");

    const saved = saveServerUrl("localhost:8000/");
    expect(saved).toBe("http://localhost:8000");
    expect(window.localStorage.getItem(SERVER_URL_KEY)).toBe("http://localhost:8000");
    expect(getSavedServerUrl()).toBe("http://localhost:8000");

    clearSavedServerUrl();
    expect(getSavedServerUrl()).toBe("");
  });

  it("выбрасывает ошибку при попытке сохранить пустой адрес", () => {
    expect(() => saveServerUrl("   ")).toThrow("Введите адрес сервера");
  });
});
