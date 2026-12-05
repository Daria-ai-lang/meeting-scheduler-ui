import { normalizeServerUrl } from "./storage.js";

export function parseErrorDetail(data, statusCode) {
  if (data && Array.isArray(data.detail)) {
    const messages = data.detail
      .map((item) => item?.msg)
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join("; ");
    }
  }
  if (data && typeof data.detail === "string" && data.detail.trim()) {
    return data.detail;
  }
  return `Ошибка сервера (HTTP ${statusCode})`;
}

export function createApiClient(rawBaseUrl, fetchImpl = (...args) => fetch(...args)) {
  const baseUrl = normalizeServerUrl(rawBaseUrl);
  if (!baseUrl) {
    throw new Error("Адрес сервера не задан");
  }

  async function request(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.body !== undefined && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    let response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        ...options,
        headers
      });
    } catch {
      const netError = new Error(
        "Не удалось подключиться к серверу. Проверьте, что контейнер запущен и на сервере включён CORS."
      );
      netError.isNetworkError = true;
      throw netError;
    }

    if (response.status === 204) {
      return null;
    }

    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      const apiError = new Error(parseErrorDetail(data, response.status));
      apiError.status = response.status;
      throw apiError;
    }

    return data;
  }

  return {
    baseUrl,
    checkHealth() {
      return request("/health");
    },
    listMeetings() {
      return request("/api/meetings");
    },
    getMeeting(meetingId) {
      return request(`/api/meetings/${meetingId}`);
    },
    createMeeting(payload) {
      return request("/api/meetings", {
        method: "POST",
        body: JSON.stringify(payload)
      });
    },
    submitVote(meetingId, payload) {
      return request(`/api/meetings/${meetingId}/votes`, {
        method: "POST",
        body: JSON.stringify(payload)
      });
    },
    finalizeMeeting(meetingId, slotId) {
      return request(`/api/meetings/${meetingId}/finalize`, {
        method: "POST",
        body: JSON.stringify({ slot_id: slotId })
      });
    },
    deleteMeeting(meetingId) {
      return request(`/api/meetings/${meetingId}`, {
        method: "DELETE"
      });
    }
  };
}
