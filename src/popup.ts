import {
  createRoutine,
  createRoutineCard,
  createRoutineFromPreset,
  deleteRoutineCard,
  deleteRoutine,
  getNextCheckableCardId,
  getRoutineCheckedCardIds,
  getSelectedRoutine,
  isRoutineComplete,
  moveRoutineCard,
  normalizeRoutineStripState,
  renameRoutine,
  routinePresets,
  routineStripStateKey,
  selectRoutine,
  toggleRoutineCardCheck,
  updateRoutineCard,
  type Routine,
  type RoutineStripState,
} from "./core/routines";
import {
  modeStateKey,
  normalizeModeState,
  setParentPin,
  switchToChildMode,
  unlockParentMode,
  type ModeState,
} from "./core/mode";
import {
  canCreateRoutine,
  canCustomizeCards,
  getPremiumStatus,
  premiumStateKey,
  startPremiumTrial,
  stripeCheckoutUrl,
  unlockPremium,
  type PremiumState,
} from "./core/premium";
import { restoreAppState } from "./core/appState";
import { store } from "./storage";

const app = document.querySelector<HTMLDivElement>("#app");
const appTitle = document.querySelector<HTMLHeadingElement>("#app-title");

if (!app) {
  throw new Error("Missing #app element");
}

const root = app;
let state: RoutineStripState = normalizeRoutineStripState(null, getTodayKey());
let modeState: ModeState = normalizeModeState(null);
let premiumState: PremiumState = {
  trialStartedAt: "",
  premiumUnlocked: false,
};

function msg(key: string, substitutions?: string | string[]): string {
  return chrome.i18n.getMessage(key, substitutions) || key;
}

function getTodayKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getNowIso(): string {
  return new Date().toISOString();
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[char];
  });
}

function createRoutineId(): string {
  return `routine-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function createCardId(): string {
  return `card-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function createPresetRoutineId(presetId: string): string {
  return `${presetId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

async function updateState(nextState: RoutineStripState): Promise<void> {
  state = nextState;
  await store.set(routineStripStateKey, state);
  render();
}

async function updateModeState(nextState: ModeState): Promise<void> {
  modeState = nextState;
  await store.set(modeStateKey, modeState);
  render();
}

async function updatePremiumState(nextState: PremiumState): Promise<void> {
  premiumState = nextState;
  await store.set(premiumStateKey, premiumState);
  render();
}

function findInputByData(attribute: "cardEmoji" | "cardLabel", value: string): HTMLInputElement | null {
  const inputs = root.querySelectorAll<HTMLInputElement>("input");
  return Array.from(inputs).find((input) => input.dataset[attribute] === value) ?? null;
}

function renderRoutineOptions(routines: Routine[], selectedRoutineId: string): string {
  return routines
    .map((routine) => {
      const selected = routine.id === selectedRoutineId ? "selected" : "";
      return `<option value="${escapeHtml(routine.id)}" ${selected}>${escapeHtml(routine.name)}</option>`;
    })
    .join("");
}

function renderPresetOptions(): string {
  return routinePresets
    .map((preset) => `<option value="${escapeHtml(preset.id)}">${escapeHtml(getPresetName(preset))}</option>`)
    .join("");
}

function getPresetName(preset: Routine): string {
  return msg(`preset_${preset.id}_name`) || preset.name;
}

function getPresetCardLabel(presetId: string, cardId: string, fallback: string): string {
  return msg(`preset_${presetId}_${cardId}_label`) || fallback;
}

function localizePreset(preset: Routine): Routine {
  return {
    ...preset,
    name: getPresetName(preset),
    cards: preset.cards.map((card) => ({
      ...card,
      label: getPresetCardLabel(preset.id, card.id, card.label),
    })),
  };
}

function localizeInitialState(nextState: RoutineStripState): RoutineStripState {
  return {
    ...nextState,
    routines: nextState.routines.map((routine) => {
      const preset = routinePresets.find((item) => item.id === routine.id);
      return preset ? localizePreset(preset) : routine;
    }),
  };
}

function renderModePanel(): string {
  const isParentMode = modeState.mode === "parent";

  return `
    <div class="mode-panel" aria-label="${escapeHtml(msg("modePanelLabel"))}">
      <div class="mode-status">${escapeHtml(
        msg("modeStatus", isParentMode ? msg("parentMode") : msg("childMode")),
      )}</div>
      ${
        isParentMode
          ? `
            <div class="mode-row">
              <input id="parent-pin" inputmode="numeric" autocomplete="off" placeholder="${escapeHtml(msg("parentPinPlaceholder"))}" aria-label="${escapeHtml(msg("parentPinLabel"))}">
              <button id="save-parent-pin" type="button">${escapeHtml(msg("savePinButton"))}</button>
              <button id="switch-child-mode" type="button">${escapeHtml(msg("childMode"))}</button>
            </div>
          `
          : `
            <div class="mode-row">
              <input id="unlock-parent-pin" inputmode="numeric" autocomplete="off" placeholder="${escapeHtml(msg("pinPlaceholder"))}" aria-label="${escapeHtml(msg("parentPinLabel"))}">
              <button id="unlock-parent-mode" type="button">${escapeHtml(msg("parentMode"))}</button>
            </div>
          `
      }
    </div>
  `;
}

function renderPremiumPanel(): string {
  const status = getPremiumStatus(premiumState, getNowIso());
  const statusMessage = premiumState.premiumUnlocked
    ? msg("premiumStatusUnlocked")
    : status.trialActive
      ? msg("premiumStatusTrial", String(status.trialDaysRemaining))
      : status.trialAvailable
        ? msg("premiumStatusFree")
        : msg("premiumStatusExpired");

  return `
    <div class="premium-panel" aria-label="${escapeHtml(msg("premiumPanelLabel"))}">
      <div class="premium-status">${escapeHtml(statusMessage)}</div>
      <div class="premium-actions">
        ${
          status.trialAvailable && !premiumState.premiumUnlocked
            ? `<button id="start-premium-trial" type="button">${escapeHtml(msg("startTrialButton"))}</button>`
            : ""
        }
        <a class="premium-checkout" href="${escapeHtml(stripeCheckoutUrl)}" target="_blank" rel="noreferrer">
          ${escapeHtml(msg("stripeCheckoutButton"))}
        </a>
        ${
          !premiumState.premiumUnlocked
            ? `<button id="unlock-premium" type="button">${escapeHtml(msg("unlockPremiumButton"))}</button>`
            : ""
        }
      </div>
    </div>
  `;
}

function renderCards(routine: Routine): string {
  const checkedCardIds = getRoutineCheckedCardIds(state, routine.id);
  const nextCheckableCardId = getNextCheckableCardId(state, routine.id);
  const isParentMode = modeState.mode === "parent";
  const cardCustomizationEnabled = canCustomizeCards(premiumState, getNowIso());

  return routine.cards
    .map((card, index) => {
      const checked = checkedCardIds.includes(card.id);
      const canCheck = checked || card.id === nextCheckableCardId;

      return `
        <li class="routine-card ${checked ? "routine-card-checked" : ""}">
          <span class="card-order">${index + 1}</span>
          <button
            type="button"
            class="card-check"
            data-card-check="${escapeHtml(card.id)}"
            aria-label="${escapeHtml(msg(checked ? "markCardIncompleteLabel" : "markCardCompleteLabel", card.label))}"
            ${canCheck ? "" : "disabled"}
          >
            ${checked ? "✓" : ""}
          </button>
          ${
            isParentMode && cardCustomizationEnabled
              ? `
                <input class="card-emoji-input" data-card-emoji="${escapeHtml(card.id)}" value="${escapeHtml(card.emoji)}" aria-label="${escapeHtml(msg("cardEmojiLabel", card.label))}">
                <input class="card-label-input" data-card-label="${escapeHtml(card.id)}" value="${escapeHtml(card.label)}" aria-label="${escapeHtml(msg("cardWordLabel", card.label))}">
                <div class="card-actions">
                  <button type="button" data-card-save="${escapeHtml(card.id)}">${escapeHtml(msg("saveButton"))}</button>
                  <button type="button" data-card-up="${escapeHtml(card.id)}" ${index === 0 ? "disabled" : ""}>↑</button>
                  <button type="button" data-card-down="${escapeHtml(card.id)}" ${index === routine.cards.length - 1 ? "disabled" : ""}>↓</button>
                  <button type="button" data-card-delete="${escapeHtml(card.id)}">${escapeHtml(msg("deleteButton"))}</button>
                </div>
              `
              : `
                <span class="card-emoji">${escapeHtml(card.emoji)}</span>
                <span class="card-label">${escapeHtml(card.label)}</span>
              `
          }
        </li>
      `;
    })
    .join("");
}

function render(): void {
  const selectedRoutine = getSelectedRoutine(state);
  const selectedRoutineComplete = isRoutineComplete(state, selectedRoutine.id);
  const isParentMode = modeState.mode === "parent";
  const nowIso = getNowIso();
  const canAddRoutine = canCreateRoutine(state, premiumState, nowIso);
  const cardCustomizationEnabled = canCustomizeCards(premiumState, nowIso);
  document.title = msg("extName");
  if (appTitle) {
    appTitle.textContent = msg("extName");
  }

  root.innerHTML = `
    <style>
      .routine-shell {
        display: grid;
        gap: 12px;
      }

      .routine-select {
        display: grid;
        gap: 6px;
      }

      .routine-select label {
        color: #444;
        font-size: 12px;
        font-weight: 700;
      }

      .routine-select select {
        width: 100%;
        border: 1px solid #c8c8c8;
        border-radius: 8px;
        background: #fff;
        color: #222;
        font: inherit;
        padding: 8px 10px;
      }

      .mode-panel {
        border: 1px solid #d9d9d9;
        border-radius: 8px;
        display: grid;
        gap: 8px;
        padding: 8px 10px;
      }

      .premium-panel {
        border: 1px solid #d9d9d9;
        border-radius: 8px;
        display: grid;
        gap: 8px;
        padding: 8px 10px;
      }

      .premium-status {
        color: #333;
        font-size: 12px;
        font-weight: 800;
      }

      .premium-actions {
        display: grid;
        gap: 6px;
        grid-template-columns: repeat(3, 1fr);
      }

      .premium-actions a,
      .premium-actions button {
        border: 1px solid #b8b8b8;
        border-radius: 8px;
        background: #fff;
        color: #222;
        font: inherit;
        font-size: 12px;
        font-weight: 700;
        padding: 8px 6px;
        text-align: center;
        text-decoration: none;
      }

      .mode-status {
        color: #333;
        font-size: 12px;
        font-weight: 800;
      }

      .mode-row {
        display: grid;
        gap: 6px;
        grid-template-columns: 1fr auto auto;
      }

      .mode-row input {
        border: 1px solid #c8c8c8;
        border-radius: 8px;
        color: #222;
        font: inherit;
        min-width: 0;
        padding: 8px 10px;
      }

      .mode-row button {
        border: 1px solid #b8b8b8;
        border-radius: 8px;
        background: #fff;
        color: #222;
        font: inherit;
        font-size: 12px;
        font-weight: 700;
        padding: 8px 10px;
      }

      .routine-editor {
        display: grid;
        gap: 8px;
      }

      .routine-editor-row,
      .card-editor-row {
        display: grid;
        gap: 6px;
        grid-template-columns: 1fr auto;
      }

      .card-editor-row {
        grid-template-columns: 56px 1fr auto;
      }

      .routine-editor input,
      .routine-editor select {
        border: 1px solid #c8c8c8;
        border-radius: 8px;
        background: #fff;
        color: #222;
        font: inherit;
        min-width: 0;
        padding: 8px 10px;
      }

      .routine-editor button {
        border: 1px solid #b8b8b8;
        border-radius: 8px;
        background: #fff;
        color: #222;
        font: inherit;
        font-weight: 700;
        padding: 8px 10px;
      }

      .routine-editor button:disabled {
        color: #999;
      }

      .routine-list {
        display: grid;
        gap: 8px;
        list-style: none;
        margin: 0;
        padding: 0;
      }

      .routine-card {
        align-items: start;
        border: 1px solid #d9d9d9;
        border-radius: 8px;
        display: grid;
        gap: 8px;
        grid-template-columns: 28px 36px 48px 1fr;
        min-height: 80px;
        padding: 8px 10px;
      }

      .routine-card-checked {
        background: #f3fbf5;
        border-color: #78c68a;
      }

      .card-order {
        align-items: center;
        background: #f1f1f1;
        border-radius: 999px;
        color: #555;
        display: inline-flex;
        font-size: 12px;
        font-weight: 700;
        height: 24px;
        justify-content: center;
        width: 24px;
      }

      .card-emoji-input,
      .card-label-input,
      .card-editor-row input {
        border: 1px solid #c8c8c8;
        border-radius: 8px;
        color: #222;
        font: inherit;
        min-width: 0;
        padding: 8px 10px;
      }

      .card-emoji-input {
        text-align: center;
      }

      .card-emoji {
        align-items: center;
        display: inline-flex;
        font-size: 28px;
        justify-content: center;
        min-height: 36px;
      }

      .card-label {
        align-items: center;
        color: #222;
        display: inline-flex;
        font-size: 18px;
        font-weight: 800;
        min-height: 36px;
      }

      .card-check {
        align-items: center;
        background: #fff;
        border: 2px solid #9c9c9c;
        border-radius: 999px;
        color: #1f7a35;
        display: inline-flex;
        font: inherit;
        font-size: 18px;
        font-weight: 900;
        height: 32px;
        justify-content: center;
        line-height: 1;
        padding: 0;
        width: 32px;
      }

      .card-check:disabled {
        background: #f3f3f3;
        border-color: #d0d0d0;
        color: #aaa;
      }

      .routine-card-checked .card-check {
        background: #dff5e4;
        border-color: #43a45b;
      }

      .card-actions {
        display: grid;
        gap: 6px;
        grid-column: 3 / 5;
        grid-template-columns: repeat(4, 1fr);
      }

      .card-actions button,
      .card-editor-row button {
        border: 1px solid #b8b8b8;
        border-radius: 8px;
        background: #fff;
        color: #222;
        font: inherit;
        font-size: 12px;
        font-weight: 700;
        padding: 8px 6px;
      }

      .card-actions button:disabled {
        color: #999;
      }

      .routine-complete {
        background: #fff7d1;
        border: 1px solid #d8b63d;
        border-radius: 8px;
        color: #3f3200;
        font-weight: 800;
        padding: 10px 12px;
        text-align: center;
      }

      .premium-gate-note {
        border: 1px solid #d8b63d;
        border-radius: 8px;
        background: #fffbe6;
        color: #3f3200;
        font-size: 12px;
        font-weight: 700;
        padding: 8px 10px;
      }
    </style>
    <section class="routine-shell" aria-label="${escapeHtml(msg("extName"))}">
      ${renderModePanel()}
      ${renderPremiumPanel()}
      <div class="routine-select">
        <label for="routine-select">${escapeHtml(msg("routineSelectLabel"))}</label>
        <select id="routine-select">
          ${renderRoutineOptions(state.routines, state.selectedRoutineId)}
        </select>
      </div>
      ${
        isParentMode
          ? `
            <div class="routine-editor" aria-label="${escapeHtml(msg("routineEditorLabel"))}">
              <div class="routine-editor-row">
                <input id="routine-name" value="${escapeHtml(selectedRoutine.name)}" aria-label="${escapeHtml(msg("routineNameLabel"))}">
                <button id="rename-routine" type="button">${escapeHtml(msg("renameButton"))}</button>
              </div>
              <div class="routine-editor-row">
                <input id="new-routine-name" placeholder="${escapeHtml(msg("newRoutinePlaceholder"))}" aria-label="${escapeHtml(msg("newRoutineNameLabel"))}">
                <button id="add-routine" type="button" ${canAddRoutine ? "" : "disabled"}>${escapeHtml(msg("addButton"))}</button>
              </div>
              <div class="routine-editor-row">
                <select id="preset-routine" aria-label="${escapeHtml(msg("presetLabel"))}">
                  ${renderPresetOptions()}
                </select>
                <button id="add-preset-routine" type="button" ${canAddRoutine ? "" : "disabled"}>${escapeHtml(msg("addPresetButton"))}</button>
              </div>
              ${canAddRoutine ? "" : `<div class="premium-gate-note">${escapeHtml(msg("routineLimitNote"))}</div>`}
              <button id="delete-routine" type="button" ${state.routines.length <= 1 ? "disabled" : ""}>
                ${escapeHtml(msg("deleteButton"))}
              </button>
            </div>
          `
          : ""
      }
      <ol class="routine-list">
        ${renderCards(selectedRoutine)}
      </ol>
      ${
        selectedRoutineComplete
          ? `<div class="routine-complete" role="status" aria-live="polite">${escapeHtml(msg("routineComplete"))}</div>`
          : ""
      }
      ${
        isParentMode && !cardCustomizationEnabled
          ? `<div class="premium-gate-note">${escapeHtml(msg("cardCustomizationNote"))}</div>`
          : ""
      }
      ${
        isParentMode && cardCustomizationEnabled
          ? `
            <div class="card-editor-row" aria-label="${escapeHtml(msg("addCardLabel"))}">
              <input id="new-card-emoji" maxlength="4" placeholder="😀" aria-label="${escapeHtml(msg("newCardEmojiLabel"))}">
              <input id="new-card-label" placeholder="${escapeHtml(msg("cardWordPlaceholder"))}" aria-label="${escapeHtml(msg("newCardWordLabel"))}">
              <button id="add-card" type="button">${escapeHtml(msg("addButton"))}</button>
            </div>
          `
          : ""
      }
    </section>
  `;

  const parentPin = root.querySelector<HTMLInputElement>("#parent-pin");
  const saveParentPin = root.querySelector<HTMLButtonElement>("#save-parent-pin");
  saveParentPin?.addEventListener("click", async () => {
    await updateModeState(setParentPin(modeState, parentPin?.value ?? ""));
  });

  const switchChildMode = root.querySelector<HTMLButtonElement>("#switch-child-mode");
  switchChildMode?.addEventListener("click", async () => {
    await updateModeState(switchToChildMode(modeState));
  });

  const unlockParentPin = root.querySelector<HTMLInputElement>("#unlock-parent-pin");
  const unlockParentModeButton = root.querySelector<HTMLButtonElement>("#unlock-parent-mode");
  unlockParentModeButton?.addEventListener("click", async () => {
    await updateModeState(unlockParentMode(modeState, unlockParentPin?.value ?? ""));
  });

  const startPremiumTrialButton = root.querySelector<HTMLButtonElement>("#start-premium-trial");
  startPremiumTrialButton?.addEventListener("click", async () => {
    await updatePremiumState(startPremiumTrial(premiumState, getNowIso()));
  });

  const unlockPremiumButton = root.querySelector<HTMLButtonElement>("#unlock-premium");
  unlockPremiumButton?.addEventListener("click", async () => {
    await updatePremiumState(unlockPremium(premiumState));
  });

  const routineSelect = root.querySelector<HTMLSelectElement>("#routine-select");
  routineSelect?.addEventListener("change", async () => {
    await updateState(selectRoutine(state, routineSelect.value));
  });

  const routineName = root.querySelector<HTMLInputElement>("#routine-name");
  const renameButton = root.querySelector<HTMLButtonElement>("#rename-routine");
  renameButton?.addEventListener("click", async () => {
    await updateState(renameRoutine(state, state.selectedRoutineId, routineName?.value ?? ""));
  });

  const newRoutineName = root.querySelector<HTMLInputElement>("#new-routine-name");
  const addButton = root.querySelector<HTMLButtonElement>("#add-routine");
  addButton?.addEventListener("click", async () => {
    if (!canCreateRoutine(state, premiumState, getNowIso())) {
      return;
    }

    await updateState(
      createRoutine(state, {
        id: createRoutineId(),
        name: newRoutineName?.value ?? "",
      }),
    );
  });

  const deleteButton = root.querySelector<HTMLButtonElement>("#delete-routine");
  deleteButton?.addEventListener("click", async () => {
    await updateState(deleteRoutine(state, state.selectedRoutineId));
  });

  const presetRoutine = root.querySelector<HTMLSelectElement>("#preset-routine");
  const addPresetButton = root.querySelector<HTMLButtonElement>("#add-preset-routine");
  addPresetButton?.addEventListener("click", async () => {
    if (!canCreateRoutine(state, premiumState, getNowIso())) {
      return;
    }

    const preset = routinePresets.find((item) => item.id === presetRoutine?.value);
    if (!preset) {
      return;
    }

    const routineId = createPresetRoutineId(preset.id);
    await updateState(
      createRoutineFromPreset(
        state,
        localizePreset(preset),
        routineId,
        preset.cards.map(() => `${routineId}-${createCardId()}`),
      ),
    );
  });

  const newCardEmoji = root.querySelector<HTMLInputElement>("#new-card-emoji");
  const newCardLabel = root.querySelector<HTMLInputElement>("#new-card-label");
  const addCardButton = root.querySelector<HTMLButtonElement>("#add-card");
  addCardButton?.addEventListener("click", async () => {
    if (!canCustomizeCards(premiumState, getNowIso())) {
      return;
    }

    await updateState(
      createRoutineCard(state, state.selectedRoutineId, {
        id: createCardId(),
        emoji: newCardEmoji?.value ?? "",
        label: newCardLabel?.value ?? "",
      }),
    );
  });

  root.querySelectorAll<HTMLButtonElement>("[data-card-save]").forEach((button) => {
    button.addEventListener("click", async () => {
      const cardId = button.dataset.cardSave;
      if (!cardId) {
        return;
      }

      const emojiInput = findInputByData("cardEmoji", cardId);
      const labelInput = findInputByData("cardLabel", cardId);
      if (!canCustomizeCards(premiumState, getNowIso())) {
        return;
      }

      await updateState(
        updateRoutineCard(state, state.selectedRoutineId, cardId, {
          emoji: emojiInput?.value ?? "",
          label: labelInput?.value ?? "",
        }),
      );
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-card-check]").forEach((button) => {
    button.addEventListener("click", async () => {
      const cardId = button.dataset.cardCheck;
      if (cardId) {
        await updateState(toggleRoutineCardCheck(state, state.selectedRoutineId, cardId, getTodayKey()));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-card-up]").forEach((button) => {
    button.addEventListener("click", async () => {
      const cardId = button.dataset.cardUp;
      if (cardId) {
        if (!canCustomizeCards(premiumState, getNowIso())) {
          return;
        }

        await updateState(moveRoutineCard(state, state.selectedRoutineId, cardId, "up"));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-card-down]").forEach((button) => {
    button.addEventListener("click", async () => {
      const cardId = button.dataset.cardDown;
      if (cardId) {
        if (!canCustomizeCards(premiumState, getNowIso())) {
          return;
        }

        await updateState(moveRoutineCard(state, state.selectedRoutineId, cardId, "down"));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-card-delete]").forEach((button) => {
    button.addEventListener("click", async () => {
      const cardId = button.dataset.cardDelete;
      if (cardId) {
        if (!canCustomizeCards(premiumState, getNowIso())) {
          return;
        }

        await updateState(deleteRoutineCard(state, state.selectedRoutineId, cardId));
      }
    });
  });
}

async function init(): Promise<void> {
  const [savedRoutineState, savedModeState, savedPremiumState] = await Promise.all([
    store.get<unknown>(routineStripStateKey),
    store.get<unknown>(modeStateKey),
    store.get<unknown>(premiumStateKey),
  ]);
  const restoredState = restoreAppState(savedRoutineState, savedModeState, savedPremiumState, getTodayKey());
  state = savedRoutineState === null ? localizeInitialState(restoredState.routineState) : restoredState.routineState;
  modeState = restoredState.modeState;
  premiumState = restoredState.premiumState;
  await store.set(routineStripStateKey, state);
  await store.set(modeStateKey, modeState);
  await store.set(premiumStateKey, premiumState);
  render();
}

void init();
