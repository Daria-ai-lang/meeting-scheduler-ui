import "./styles.css";
import { createApiClient } from "./api.js";
import { renderMeetingDetailHtml, renderMeetingsListHtml } from "./render.js";
import {
  clearSavedServerUrl,
  getSavedServerUrl,
  saveServerUrl
} from "./storage.js";
import {
  escapeHtml,
  validateMeetingPayload,
  validateVotePayload
} from "./validators.js";

const state = {
  api: null,
  meetings: [],
  activeMeetingId: null
};

const serverForm = document.getElementById("server-form");
const serverUrlInput = document.getElementById("server-url-input");
const resetServerBtn = document.getElementById("reset-server-btn");
const serverMessage = document.getElementById("server-message");
const connectionBadge = document.getElementById("connection-badge");
const swaggerLink = document.getElementById("swagger-link");
const onboardingPanel = document.getElementById("onboarding-panel");
const workspaceEl = document.getElementById("workspace");

const slotsContainer = document.getElementById("slots-container");
const createForm = document.getElementById("create-meeting-form");
const createMessage = document.getElementById("create-message");
const meetingsListEl = document.getElementById("meetings-list");
const detailPanelEl = document.getElementById("detail-panel");
const addSlotBtn = document.getElementById("add-slot-btn");
const refreshBtn = document.getElementById("refresh-btn");
const demoBtn = document.getElementById("demo-btn");

function setMessage(element, text, type = "") {
  element.textContent = text;
  element.className = type ? `message ${type}` : "message";
}

function setConnectionStatus(status, label, baseUrl = "") {
  connectionBadge.textContent = label;
  connectionBadge.className = `badge badge-${status}`;

  if (status === "connected" && baseUrl) {
    swaggerLink.href = `${baseUrl}/docs`;
    swaggerLink.classList.remove("hidden");
    onboardingPanel.classList.add("hidden");
    workspaceEl.classList.remove("hidden");
  } else {
    swaggerLink.classList.add("hidden");
    onboardingPanel.classList.remove("hidden");
    workspaceEl.classList.add("hidden");
  }
}

function addSlotRow(dateVal = "", startVal = "18:00", endVal = "19:30", noteVal = "") {
  const row = document.createElement("div");
  row.className = "slot-row";
  row.innerHTML = `
    <label class="full-width">
      Дата
      <input type="date" class="slot-date" required value="${escapeHtml(dateVal)}" />
    </label>
    <label>
      Начало
      <input type="time" class="slot-start" required value="${escapeHtml(startVal)}" />
    </label>
    <label>
      Окончание
      <input type="time" class="slot-end" required value="${escapeHtml(endVal)}" />
    </label>
    <label class="full-width">
      Комментарий
      <input type="text" class="slot-note" maxlength="120" placeholder="Онлайн / аудитория 302" value="${escapeHtml(noteVal)}" />
    </label>
    <div class="slot-row-footer">
      <button type="button" class="btn btn-small btn-danger remove-slot-btn">Удалить слот</button>
    </div>
  `;

  row.querySelector(".remove-slot-btn").addEventListener("click", () => {
    if (slotsContainer.children.length > 1) {
      row.remove();
    }
  });

  slotsContainer.appendChild(row);
}

function resetDefaultSlots() {
  slotsContainer.innerHTML = "";
  const now = Date.now();
  const d1 = new Date(now + 86400000).toISOString().slice(0, 10);
  const d2 = new Date(now + 2 * 86400000).toISOString().slice(0, 10);
  addSlotRow(d1, "18:00", "19:30", "Вечерний слот");
  addSlotRow(d2, "15:00", "16:30", "Дневной слот");
}

function renderEmptyDetail(title = "Выберите опрос слева") {
  detailPanelEl.innerHTML = `
    <div class="empty-state">
      <h2>${escapeHtml(title)}</h2>
      <p>Или создайте новый, чтобы проголосовать за удобные слоты и увидеть автоматический расчёт оптимального времени.</p>
    </div>
  `;
}

function renderMeetingsList() {
  meetingsListEl.innerHTML = renderMeetingsListHtml(state.meetings, state.activeMeetingId);

  meetingsListEl.querySelectorAll(".meeting-card").forEach((card) => {
    card.addEventListener("click", () => {
      selectMeeting(Number(card.dataset.id));
    });
  });
}

async function loadMeetings() {
  if (!state.api) {
    return;
  }
  state.meetings = await state.api.listMeetings();
  renderMeetingsList();
}

function bindMeetingDetailEvents(meeting) {
  const deleteBtn = document.getElementById("delete-meeting-btn");
  if (deleteBtn) {
    deleteBtn.addEventListener("click", async () => {
      try {
        await state.api.deleteMeeting(meeting.id);
        state.activeMeetingId = null;
        renderEmptyDetail("Опрос удалён");
        await loadMeetings();
      } catch (err) {
        setMessage(serverMessage, err.message, "error");
      }
    });
  }

  detailPanelEl.querySelectorAll(".finalize-slot-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        const slotId = Number(btn.dataset.slotId);
        const updated = await state.api.finalizeMeeting(meeting.id, slotId);
        await loadMeetings();
        renderMeetingDetail(updated);
      } catch (err) {
        setMessage(serverMessage, err.message, "error");
      }
    });
  });

  const voteForm = document.getElementById("vote-form");
  if (voteForm) {
    voteForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const voteMessage = document.getElementById("vote-message");
      setMessage(voteMessage, "");

      const participantName = document.getElementById("participant-name").value.trim();
      const votes = Array.from(voteForm.querySelectorAll(".slot-choice-select")).map((select) => ({
        slot_id: Number(select.dataset.slotId),
        choice: select.value
      }));

      const validationError = validateVotePayload(participantName, votes);
      if (validationError) {
        setMessage(voteMessage, validationError, "error");
        return;
      }

      try {
        const updated = await state.api.submitVote(meeting.id, {
          participant_name: participantName,
          votes
        });
        await loadMeetings();
        renderMeetingDetail(updated);
      } catch (err) {
        setMessage(voteMessage, err.message, "error");
      }
    });
  }
}

function renderMeetingDetail(meeting) {
  detailPanelEl.innerHTML = renderMeetingDetailHtml(meeting);
  bindMeetingDetailEvents(meeting);
}

async function selectMeeting(meetingId) {
  if (!state.api) {
    return;
  }
  state.activeMeetingId = meetingId;
  renderMeetingsList();
  try {
    const meeting = await state.api.getMeeting(meetingId);
    renderMeetingDetail(meeting);
  } catch (err) {
    setMessage(serverMessage, err.message, "error");
  }
}

async function connectToServer(rawUrl) {
  setMessage(serverMessage, "Проверка соединения с сервером...");

  let normalized;
  try {
    normalized = saveServerUrl(rawUrl);
  } catch (err) {
    setConnectionStatus("error", "Неверный адрес");
    setMessage(serverMessage, err.message, "error");
    return;
  }

  serverUrlInput.value = normalized;
  const client = createApiClient(normalized);

  try {
    const health = await client.checkHealth();
    if (!health || health.status !== "ok") {
      throw new Error("Сервер ответил некорректным статусом на /health");
    }

    state.api = client;
    state.activeMeetingId = null;
    setConnectionStatus("connected", `Подключено: ${normalized}`, normalized);
    setMessage(serverMessage, `Соединение установлено. Адрес ${normalized} сохранён в localStorage.`, "success");
    renderEmptyDetail();
    await loadMeetings();
  } catch (err) {
    state.api = null;
    setConnectionStatus("error", "Сервер недоступен");
    setMessage(serverMessage, err.message, "error");
  }
}

serverForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await connectToServer(serverUrlInput.value);
});

resetServerBtn.addEventListener("click", () => {
  clearSavedServerUrl();
  state.api = null;
  state.meetings = [];
  state.activeMeetingId = null;
  serverUrlInput.value = "";
  setConnectionStatus("disconnected", "Сервер не подключён");
  setMessage(serverMessage, "Сохранённый адрес сервера удалён из localStorage.");
});

createForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(createMessage, "");

  if (!state.api) {
    setMessage(createMessage, "Сначала подключитесь к серверу", "error");
    return;
  }

  const slots = Array.from(slotsContainer.querySelectorAll(".slot-row")).map((row) => ({
    slot_date: row.querySelector(".slot-date").value,
    start_time: row.querySelector(".slot-start").value,
    end_time: row.querySelector(".slot-end").value,
    note: row.querySelector(".slot-note").value.trim()
  }));

  const payload = {
    title: document.getElementById("meeting-title").value.trim(),
    organizer: document.getElementById("meeting-organizer").value.trim(),
    description: document.getElementById("meeting-description").value.trim(),
    slots
  };

  const validationError = validateMeetingPayload(payload);
  if (validationError) {
    setMessage(createMessage, validationError, "error");
    return;
  }

  try {
    const created = await state.api.createMeeting(payload);
    createForm.reset();
    resetDefaultSlots();
    setMessage(createMessage, "Опрос успешно создан!", "success");
    await loadMeetings();
    await selectMeeting(created.id);
  } catch (err) {
    setMessage(createMessage, err.message, "error");
  }
});

addSlotBtn.addEventListener("click", () => {
  const nextDate = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  addSlotRow(nextDate, "19:00", "20:30", "");
});

refreshBtn.addEventListener("click", async () => {
  try {
    await loadMeetings();
  } catch (err) {
    setMessage(serverMessage, err.message, "error");
  }
});

demoBtn.addEventListener("click", async () => {
  if (!state.api) {
    setMessage(createMessage, "Сначала подключитесь к серверу", "error");
    return;
  }

  try {
    const created = await state.api.createMeeting({
      title: "Встреча киноклуба: выбор фильма на декабрь",
      organizer: "Дарья",
      description: "Обсудим программу показов и распределим роли на вечер",
      slots: [
        { slot_date: "2026-12-16", start_time: "18:00", end_time: "19:30", note: "Коворкинг, 2 этаж" },
        { slot_date: "2026-12-17", start_time: "19:00", end_time: "20:30", note: "Онлайн-звонок" },
        { slot_date: "2026-12-19", start_time: "14:00", end_time: "15:30", note: "Выходной день" }
      ]
    });

    const [s1, s2, s3] = created.slots.map((slot) => slot.id);
    await state.api.submitVote(created.id, {
      participant_name: "Анна",
      votes: [
        { slot_id: s1, choice: "yes" },
        { slot_id: s2, choice: "yes" },
        { slot_id: s3, choice: "no" }
      ]
    });
    await state.api.submitVote(created.id, {
      participant_name: "Дмитрий",
      votes: [
        { slot_id: s1, choice: "maybe" },
        { slot_id: s2, choice: "yes" },
        { slot_id: s3, choice: "yes" }
      ]
    });

    await loadMeetings();
    await selectMeeting(created.id);
  } catch (err) {
    setMessage(createMessage, err.message, "error");
  }
});

resetDefaultSlots();

const savedUrl = getSavedServerUrl();
if (savedUrl) {
  serverUrlInput.value = savedUrl;
  connectToServer(savedUrl);
}
