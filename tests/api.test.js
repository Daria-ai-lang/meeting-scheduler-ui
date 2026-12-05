import { describe, expect, it, vi } from "vitest";
import { createApiClient, parseErrorDetail } from "../src/api.js";

function mockResponse(status, body = null) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body)
  };
}

describe("api: клиент взаимодействия с сервером ЛР №6", () => {
  it("выполняет healthcheck по нормализованному адресу", async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockResponse(200, { status: "ok" }));
    const api = createApiClient("localhost:8000/", fetchMock);

    const result = await api.checkHealth();
    expect(result).toEqual({ status: "ok" });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/health",
      expect.objectContaining({ headers: {} })
    );
  });

  it("создаёт встречу, отправляет голос, фиксирует слот и удаляет опрос", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockResponse(201, { id: 5, title: "Спринт" }))
      .mockResolvedValueOnce(mockResponse(200, { id: 5, best_slot_ids: [10] }))
      .mockResolvedValueOnce(mockResponse(200, { id: 5, status: "finalized", selected_slot_id: 10 }))
      .mockResolvedValueOnce(mockResponse(204));

    const api = createApiClient("http://localhost:8000", fetchMock);

    const created = await api.createMeeting({ title: "Спринт", organizer: "Дарья", slots: [] });
    expect(created.id).toBe(5);
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8000/api/meetings");
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");

    const voted = await api.submitVote(5, {
      participant_name: "Анна",
      votes: [{ slot_id: 10, choice: "yes" }]
    });
    expect(voted.best_slot_ids).toEqual([10]);
    expect(fetchMock.mock.calls[1][0]).toBe("http://localhost:8000/api/meetings/5/votes");

    const finalized = await api.finalizeMeeting(5, 10);
    expect(finalized.status).toBe("finalized");
    expect(fetchMock.mock.calls[2][0]).toBe("http://localhost:8000/api/meetings/5/finalize");

    const deleted = await api.deleteMeeting(5);
    expect(deleted).toBeNull();
    expect(fetchMock.mock.calls[3][1].method).toBe("DELETE");
  });

  it("извлекает ошибки FastAPI (409/404) и Pydantic (422)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        mockResponse(409, { detail: "Голосование по этой встрече уже завершено" })
      )
      .mockResolvedValueOnce(
        mockResponse(422, { detail: [{ msg: "Название слишком короткое" }] })
      );

    const api = createApiClient("http://localhost:8000", fetchMock);

    await expect(api.submitVote(1, {})).rejects.toMatchObject({
      message: "Голосование по этой встрече уже завершено",
      status: 409
    });

    await expect(api.createMeeting({})).rejects.toMatchObject({
      message: "Название слишком короткое",
      status: 422
    });

    expect(parseErrorDetail(null, 500)).toBe("Ошибка сервера (HTTP 500)");
  });

  it("корректно обрабатывает сетевую ошибку или блокировку CORS", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const api = createApiClient("http://localhost:8000", fetchMock);

    await expect(api.listMeetings()).rejects.toMatchObject({
      isNetworkError: true
    });
  });
});
