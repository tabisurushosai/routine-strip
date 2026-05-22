import {
  createRoutine,
  deleteRoutine,
  getSelectedRoutine,
  normalizeRoutineStripState,
  renameRoutine,
  routineStripStateKey,
  selectRoutine,
  type Routine,
  type RoutineStripState,
} from "./core/routines";
import { store } from "./storage";

const app = document.querySelector<HTMLDivElement>("#app");

if (!app) {
  throw new Error("Missing #app element");
}

const root = app;
let state: RoutineStripState = normalizeRoutineStripState(null);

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

async function updateState(nextState: RoutineStripState): Promise<void> {
  state = nextState;
  await store.set(routineStripStateKey, state);
  render();
}

function renderRoutineOptions(routines: Routine[], selectedRoutineId: string): string {
  return routines
    .map((routine) => {
      const selected = routine.id === selectedRoutineId ? "selected" : "";
      return `<option value="${escapeHtml(routine.id)}" ${selected}>${escapeHtml(routine.name)}</option>`;
    })
    .join("");
}

function renderCards(routine: Routine): string {
  return routine.cards
    .map(
      (card, index) => `
        <li class="routine-card">
          <span class="card-order">${index + 1}</span>
          <span class="card-emoji" aria-hidden="true">${escapeHtml(card.emoji)}</span>
          <span class="card-label">${escapeHtml(card.label)}</span>
        </li>
      `,
    )
    .join("");
}

function render(): void {
  const selectedRoutine = getSelectedRoutine(state);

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

      .routine-editor {
        display: grid;
        gap: 8px;
      }

      .routine-editor-row {
        display: grid;
        gap: 6px;
        grid-template-columns: 1fr auto;
      }

      .routine-editor input {
        border: 1px solid #c8c8c8;
        border-radius: 8px;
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
        align-items: center;
        border: 1px solid #d9d9d9;
        border-radius: 8px;
        display: grid;
        gap: 10px;
        grid-template-columns: 28px 36px 1fr;
        min-height: 52px;
        padding: 8px 10px;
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

      .card-emoji {
        font-size: 24px;
        line-height: 1;
        text-align: center;
      }

      .card-label {
        color: #222;
        font-size: 16px;
        font-weight: 700;
      }
    </style>
    <section class="routine-shell" aria-label="やることストリップ">
      <div class="routine-select">
        <label for="routine-select">ルーティン</label>
        <select id="routine-select">
          ${renderRoutineOptions(state.routines, state.selectedRoutineId)}
        </select>
      </div>
      <div class="routine-editor" aria-label="ルーティン編集">
        <div class="routine-editor-row">
          <input id="routine-name" value="${escapeHtml(selectedRoutine.name)}" aria-label="ルーティン名">
          <button id="rename-routine" type="button">変更</button>
        </div>
        <div class="routine-editor-row">
          <input id="new-routine-name" placeholder="新しいルーティン" aria-label="新しいルーティン名">
          <button id="add-routine" type="button">追加</button>
        </div>
        <button id="delete-routine" type="button" ${state.routines.length <= 1 ? "disabled" : ""}>
          削除
        </button>
      </div>
      <ol class="routine-list">
        ${renderCards(selectedRoutine)}
      </ol>
    </section>
  `;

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
}

async function init(): Promise<void> {
  const savedState = await store.get<unknown>(routineStripStateKey);
  state = normalizeRoutineStripState(savedState);
  await store.set(routineStripStateKey, state);
  render();
}

void init();
