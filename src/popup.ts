import {
  getSelectedRoutine,
  normalizeRoutineStripState,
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

function renderRoutineOptions(routines: Routine[], selectedRoutineId: string): string {
  return routines
    .map((routine) => {
      const selected = routine.id === selectedRoutineId ? "selected" : "";
      return `<option value="${routine.id}" ${selected}>${routine.name}</option>`;
    })
    .join("");
}

function renderCards(routine: Routine): string {
  return routine.cards
    .map(
      (card, index) => `
        <li class="routine-card">
          <span class="card-order">${index + 1}</span>
          <span class="card-emoji" aria-hidden="true">${card.emoji}</span>
          <span class="card-label">${card.label}</span>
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
      <ol class="routine-list">
        ${renderCards(selectedRoutine)}
      </ol>
    </section>
  `;

  const routineSelect = root.querySelector<HTMLSelectElement>("#routine-select");
  routineSelect?.addEventListener("change", async () => {
    state = selectRoutine(state, routineSelect.value);
    await store.set(routineStripStateKey, state);
    render();
  });
}

async function init(): Promise<void> {
  const savedState = await store.get<unknown>(routineStripStateKey);
  state = normalizeRoutineStripState(savedState);
  await store.set(routineStripStateKey, state);
  render();
}

void init();
