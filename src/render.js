import { escapeHtml, formatChoiceLabel } from "./validators.js";

export function renderMeetingsListHtml(meetings, activeMeetingId) {
  if (!meetings || meetings.length === 0) {
    return '<p class="meta">Пока нет ни одного опроса. Создайте первый выше или нажмите «Создать демо-встречу».</p>';
  }

  return meetings
    .map((meeting) => {
      const isActive = meeting.id === activeMeetingId;
      const badgeClass = meeting.status === "finalized" ? "badge-finalized" : "badge-open";
      const badgeText = meeting.status === "finalized" ? "Время выбрано" : "Идёт голосование";

      return `
        <div class="meeting-card ${isActive ? "active" : ""}" data-id="${meeting.id}">
          <div class="meeting-card-top">
            <h3>${escapeHtml(meeting.title)}</h3>
            <span class="badge ${badgeClass}">${badgeText}</span>
          </div>
          <div class="meta">
            Организатор: ${escapeHtml(meeting.organizer)} · Слотов: ${meeting.slots_count} · Участников: ${meeting.participants_count}
          </div>
        </div>
      `;
    })
    .join("");
}

export function renderMeetingDetailHtml(meeting) {
  const isFinalized = meeting.status === "finalized";
  const statusBadge = isFinalized
    ? '<span class="badge badge-finalized">Итоговое время зафиксировано</span>'
    : '<span class="badge badge-open">Голосование открыто</span>';

  const slotHeaders = meeting.slots
    .map((slot) => {
      const isSelected = meeting.selected_slot_id === slot.id;
      const colClass = isSelected ? "col-selected" : slot.is_best ? "col-best" : "";
      const tag = isSelected
        ? '<div class="badge badge-finalized">Выбрано</div>'
        : slot.is_best
          ? '<div class="badge badge-best">Лучший слот</div>'
          : "";

      return `
        <th class="${colClass}">
          <div><strong>${escapeHtml(slot.slot_date)}</strong></div>
          <div>${escapeHtml(slot.start_time)}–${escapeHtml(slot.end_time)}</div>
          ${slot.note ? `<div class="meta">${escapeHtml(slot.note)}</div>` : ""}
          ${tag}
        </th>
      `;
    })
    .join("");

  const participantRows =
    meeting.participants && meeting.participants.length > 0
      ? meeting.participants
          .map((participant) => {
            const cells = meeting.slots
              .map((slot) => {
                const isSelected = meeting.selected_slot_id === slot.id;
                const colClass = isSelected ? "col-selected" : slot.is_best ? "col-best" : "";
                const choice = participant.choices?.[slot.id] ?? participant.choices?.[String(slot.id)];
                const formatted = formatChoiceLabel(choice);
                return `<td class="${colClass}"><span class="${formatted.className}">${formatted.text}</span></td>`;
              })
              .join("");

            return `<tr><td><strong>${escapeHtml(participant.participant_name)}</strong></td>${cells}</tr>`;
          })
          .join("")
      : `<tr><td colspan="${meeting.slots.length + 1}" class="meta">Пока никто не проголосовал</td></tr>`;

  const totalsCells = meeting.slots
    .map((slot) => {
      const isSelected = meeting.selected_slot_id === slot.id;
      const colClass = isSelected ? "col-selected" : slot.is_best ? "col-best" : "";
      const finalizeBtn = !isFinalized
        ? `<div class="finalize-wrap"><button type="button" class="btn btn-small btn-success finalize-slot-btn" data-slot-id="${slot.id}">Выбрать это время</button></div>`
        : "";

      return `
        <td class="${colClass}">
          <div class="vote-yes">Да: ${slot.yes_count}</div>
          <div class="vote-maybe">Возможно: ${slot.maybe_count}</div>
          <div class="vote-no">Нет: ${slot.no_count}</div>
          <div class="meta">Балл: ${slot.score}</div>
          ${finalizeBtn}
        </td>
      `;
    })
    .join("");

  const voteSection = isFinalized
    ? '<div class="vote-box"><p class="meta">Голосование закрыто, итоговый слот зафиксирован организатором.</p></div>'
    : `
      <div class="vote-box">
        <h3>Проголосовать (или обновить свой голос)</h3>
        <form id="vote-form">
          <label>
            Ваше имя *
            <input type="text" id="participant-name" required maxlength="80" placeholder="Например: Дарья" />
          </label>
          <div class="vote-slots-grid">
            ${meeting.slots
              .map(
                (slot) => `
              <div class="vote-slot-card">
                <div><strong>${escapeHtml(slot.slot_date)}</strong></div>
                <div class="meta">${escapeHtml(slot.start_time)}–${escapeHtml(slot.end_time)}</div>
                <select class="slot-choice-select" data-slot-id="${slot.id}">
                  <option value="yes">Удобно (Да)</option>
                  <option value="maybe">Возможно</option>
                  <option value="no">Не подходит (Нет)</option>
                </select>
              </div>
            `
              )
              .join("")}
          </div>
          <button type="submit" class="btn btn-primary">Отправить голос</button>
          <div id="vote-message" class="message" aria-live="polite"></div>
        </form>
      </div>
    `;

  return `
    <div class="detail-header">
      <div>
        <h2>${escapeHtml(meeting.title)}</h2>
        ${statusBadge}
        <p class="meta">Организатор: ${escapeHtml(meeting.organizer)}</p>
        ${meeting.description ? `<p>${escapeHtml(meeting.description)}</p>` : ""}
      </div>
      <button type="button" id="delete-meeting-btn" class="btn btn-small btn-danger">Удалить опрос</button>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Участник</th>
            ${slotHeaders}
          </tr>
        </thead>
        <tbody>
          ${participantRows}
        </tbody>
        <tfoot>
          <tr>
            <td><strong>Итого</strong></td>
            ${totalsCells}
          </tr>
        </tfoot>
      </table>
    </div>

    ${voteSection}
  `;
}
