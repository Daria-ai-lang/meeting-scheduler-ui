const VALID_CHOICES = new Set(["yes", "maybe", "no"]);

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function formatChoiceLabel(choice) {
  if (choice === "yes") {
    return { text: "Удобно", className: "vote-yes" };
  }
  if (choice === "maybe") {
    return { text: "Возможно", className: "vote-maybe" };
  }
  if (choice === "no") {
    return { text: "Нет", className: "vote-no" };
  }
  return { text: "—", className: "meta" };
}

export function validateSlot(slot) {
  if (!slot || !slot.slot_date || !slot.start_time || !slot.end_time) {
    return "Для каждого слота укажите дату, время начала и окончания";
  }
  if (slot.end_time <= slot.start_time) {
    return `Слот ${slot.slot_date}: время окончания должно быть позже времени начала`;
  }
  return null;
}

export function validateMeetingPayload(payload) {
  const title = String(payload?.title ?? "").trim();
  const organizer = String(payload?.organizer ?? "").trim();
  const slots = Array.isArray(payload?.slots) ? payload.slots : [];

  if (title.length < 2) {
    return "Название встречи должно содержать минимум 2 символа";
  }
  if (!organizer) {
    return "Укажите имя организатора";
  }
  if (slots.length === 0) {
    return "Добавьте хотя бы один временной слот";
  }

  const seen = new Set();
  for (const slot of slots) {
    const slotError = validateSlot(slot);
    if (slotError) {
      return slotError;
    }
    const key = `${slot.slot_date}|${slot.start_time}|${slot.end_time}`;
    if (seen.has(key)) {
      return `Обнаружен дублирующийся слот: ${slot.slot_date} ${slot.start_time}–${slot.end_time}`;
    }
    seen.add(key);
  }

  return null;
}

export function validateVotePayload(participantName, votes) {
  const cleanedName = String(participantName ?? "").trim();
  if (!cleanedName) {
    return "Введите имя участника";
  }
  if (!Array.isArray(votes) || votes.length === 0) {
    return "Выберите оценку хотя бы для одного слота";
  }
  for (const item of votes) {
    if (!Number.isInteger(item.slot_id) || item.slot_id <= 0) {
      return "Некорректный идентификатор слота";
    }
    if (!VALID_CHOICES.has(item.choice)) {
      return "Некорректный вариант ответа (допустимы: yes, maybe, no)";
    }
  }
  return null;
}
