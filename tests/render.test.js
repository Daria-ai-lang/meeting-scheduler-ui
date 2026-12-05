import { describe, expect, it } from "vitest";
import { renderMeetingDetailHtml, renderMeetingsListHtml } from "../src/render.js";

describe("render: генерация HTML списка опросов и матрицы голосования", () => {
  it("отображает заглушку при пустом списке встреч", () => {
    const html = renderMeetingsListHtml([], null);
    expect(html).toContain("Пока нет ни одного опроса");
  });

  it("отрисовывает карточки встреч с активным выделением и статусом", () => {
    const html = renderMeetingsListHtml(
      [
        {
          id: 1,
          title: "Репетиция",
          organizer: "Дарья",
          status: "open",
          slots_count: 2,
          participants_count: 3
        },
        {
          id: 2,
          title: "Киноклуб",
          organizer: "Анна",
          status: "finalized",
          slots_count: 3,
          participants_count: 4
        }
      ],
      1
    );

    expect(html).toContain('class="meeting-card active"');
    expect(html).toContain("Идёт голосование");
    expect(html).toContain("Время выбрано");
  });

  it("отрисовывает таблицу голосования с подсветкой лучшего слота и экранированием", () => {
    const html = renderMeetingDetailHtml({
      id: 10,
      title: "<b>Встреча</b>",
      description: "Обсуждение",
      organizer: "Дарья",
      status: "open",
      selected_slot_id: null,
      slots: [
        {
          id: 101,
          slot_date: "2026-12-16",
          start_time: "18:00",
          end_time: "19:30",
          note: "Онлайн",
          yes_count: 2,
          maybe_count: 0,
          no_count: 0,
          score: 4,
          is_best: true
        }
      ],
      participants: [
        {
          participant_name: "Иван",
          choices: { 101: "yes" }
        }
      ]
    });

    expect(html).toContain("&lt;b&gt;Встреча&lt;/b&gt;");
    expect(html).toContain("Лучший слот");
    expect(html).toContain("Выбрать это время");
    expect(html).toContain('id="vote-form"');
  });

  it("скрывает форму голосования и кнопки выбора у зафиксированной встречи", () => {
    const html = renderMeetingDetailHtml({
      id: 11,
      title: "Итоговая встреча",
      description: "",
      organizer: "Дарья",
      status: "finalized",
      selected_slot_id: 201,
      slots: [
        {
          id: 201,
          slot_date: "2026-12-18",
          start_time: "19:00",
          end_time: "20:00",
          note: "",
          yes_count: 3,
          maybe_count: 0,
          no_count: 0,
          score: 6,
          is_best: true
        }
      ],
      participants: []
    });

    expect(html).toContain("Выбрано");
    expect(html).toContain("Голосование закрыто");
    expect(html).not.toContain('id="vote-form"');
    expect(html).not.toContain("finalize-slot-btn");
  });
});
