import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  formatChoiceLabel,
  validateMeetingPayload,
  validateVotePayload
} from "../src/validators.js";

describe("validators: проверка форм и безопасное форматирование", () => {
  it("принимает корректные данные нового опроса", () => {
    const error = validateMeetingPayload({
      title: "Встреча команды",
      organizer: "Дарья",
      slots: [
        { slot_date: "2026-12-16", start_time: "18:00", end_time: "19:30" },
        { slot_date: "2026-12-17", start_time: "15:00", end_time: "16:00" }
      ]
    });
    expect(error).toBeNull();
  });

  it("отклоняет короткое название, пустого организатора и пустой список слотов", () => {
    expect(
      validateMeetingPayload({
        title: "А",
        organizer: "Дарья",
        slots: [{ slot_date: "2026-12-16", start_time: "18:00", end_time: "19:00" }]
      })
    ).toContain("минимум 2 символа");

    expect(
      validateMeetingPayload({
        title: "Встреча",
        organizer: "   ",
        slots: [{ slot_date: "2026-12-16", start_time: "18:00", end_time: "19:00" }]
      })
    ).toContain("организатора");

    expect(
      validateMeetingPayload({
        title: "Встреча",
        organizer: "Дарья",
        slots: []
      })
    ).toContain("хотя бы один");
  });

  it("отклоняет слот с неверным интервалом времени и дубликаты слотов", () => {
    expect(
      validateMeetingPayload({
        title: "Встреча",
        organizer: "Дарья",
        slots: [{ slot_date: "2026-12-16", start_time: "19:00", end_time: "18:00" }]
      })
    ).toContain("позже времени начала");

    expect(
      validateMeetingPayload({
        title: "Встреча",
        organizer: "Дарья",
        slots: [
          { slot_date: "2026-12-16", start_time: "18:00", end_time: "19:00" },
          { slot_date: "2026-12-16", start_time: "18:00", end_time: "19:00" }
        ]
      })
    ).toContain("дублирующийся");
  });

  it("проверяет корректность голосов участника", () => {
    expect(
      validateVotePayload("Анна", [{ slot_id: 1, choice: "yes" }])
    ).toBeNull();

    expect(validateVotePayload("", [{ slot_id: 1, choice: "yes" }])).toContain("имя");
    expect(validateVotePayload("Анна", [{ slot_id: 1, choice: "invalid" }])).toContain("вариант ответа");
  });

  it("корректно форматирует оценки и экранирует HTML", () => {
    expect(formatChoiceLabel("yes")).toEqual({ text: "Удобно", className: "vote-yes" });
    expect(formatChoiceLabel("maybe")).toEqual({ text: "Возможно", className: "vote-maybe" });
    expect(formatChoiceLabel("no")).toEqual({ text: "Нет", className: "vote-no" });
    expect(formatChoiceLabel(undefined)).toEqual({ text: "—", className: "meta" });

    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"
    );
  });
});
