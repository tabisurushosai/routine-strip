export interface RoutineCard {
  id: string;
  emoji: string;
  label: string;
}

export interface Routine {
  id: string;
  name: string;
  cards: RoutineCard[];
}

export interface RoutineStripState {
  routines: Routine[];
  selectedRoutineId: string;
}

export const routineStripStateKey = "routineStripState";

export const initialRoutineStripState: RoutineStripState = {
  selectedRoutineId: "morning",
  routines: [
    {
      id: "morning",
      name: "あさ",
      cards: [
        { id: "change", emoji: "👕", label: "きがえ" },
        { id: "brush", emoji: "🪥", label: "はみがき" },
        { id: "bag", emoji: "🎒", label: "にもつ" },
      ],
    },
    {
      id: "night",
      name: "よる",
      cards: [
        { id: "bath", emoji: "🛁", label: "おふろ" },
        { id: "pajamas", emoji: "🌙", label: "パジャマ" },
        { id: "sleep", emoji: "🛏️", label: "ねる" },
      ],
    },
  ],
};

function cloneRoutineStripState(state: RoutineStripState): RoutineStripState {
  return {
    selectedRoutineId: state.selectedRoutineId,
    routines: state.routines.map((routine) => ({
      id: routine.id,
      name: routine.name,
      cards: routine.cards.map((card) => ({ ...card })),
    })),
  };
}

function isRoutineCard(value: unknown): value is RoutineCard {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const card = value as Partial<RoutineCard>;
  return (
    typeof card.id === "string" &&
    typeof card.emoji === "string" &&
    typeof card.label === "string"
  );
}

function isRoutine(value: unknown): value is Routine {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const routine = value as Partial<Routine>;
  return (
    typeof routine.id === "string" &&
    typeof routine.name === "string" &&
    Array.isArray(routine.cards) &&
    routine.cards.every(isRoutineCard)
  );
}

export function normalizeRoutineStripState(value: unknown): RoutineStripState {
  if (typeof value !== "object" || value === null) {
    return cloneRoutineStripState(initialRoutineStripState);
  }

  const state = value as Partial<RoutineStripState>;

  if (
    !Array.isArray(state.routines) ||
    state.routines.length === 0 ||
    !state.routines.every(isRoutine)
  ) {
    return cloneRoutineStripState(initialRoutineStripState);
  }

  const selectedRoutineId =
    typeof state.selectedRoutineId === "string" &&
    state.routines.some((routine) => routine.id === state.selectedRoutineId)
      ? state.selectedRoutineId
      : state.routines[0].id;

  return cloneRoutineStripState({
    routines: state.routines,
    selectedRoutineId,
  });
}

export function selectRoutine(
  state: RoutineStripState,
  selectedRoutineId: string,
): RoutineStripState {
  const exists = state.routines.some((routine) => routine.id === selectedRoutineId);

  if (!exists) {
    return state;
  }

  return {
    ...state,
    selectedRoutineId,
  };
}

export function createRoutine(
  state: RoutineStripState,
  routine: Pick<Routine, "id" | "name">,
): RoutineStripState {
  const name = routine.name.trim();

  if (!routine.id || !name || state.routines.some((item) => item.id === routine.id)) {
    return state;
  }

  return {
    routines: [
      ...state.routines,
      {
        id: routine.id,
        name,
        cards: [],
      },
    ],
    selectedRoutineId: routine.id,
  };
}

export function renameRoutine(
  state: RoutineStripState,
  routineId: string,
  name: string,
): RoutineStripState {
  const nextName = name.trim();

  if (!nextName || !state.routines.some((routine) => routine.id === routineId)) {
    return state;
  }

  return {
    ...state,
    routines: state.routines.map((routine) =>
      routine.id === routineId ? { ...routine, name: nextName } : routine,
    ),
  };
}

export function deleteRoutine(state: RoutineStripState, routineId: string): RoutineStripState {
  if (state.routines.length <= 1 || !state.routines.some((routine) => routine.id === routineId)) {
    return state;
  }

  const routines = state.routines.filter((routine) => routine.id !== routineId);
  const selectedRoutineId =
    state.selectedRoutineId === routineId ? routines[0].id : state.selectedRoutineId;

  return {
    routines,
    selectedRoutineId,
  };
}

function normalizeCardInput(card: Pick<RoutineCard, "emoji" | "label">): Pick<RoutineCard, "emoji" | "label"> | null {
  const emoji = card.emoji.trim();
  const label = card.label.trim();

  if (!emoji || !label) {
    return null;
  }

  return { emoji, label };
}

export function createRoutineCard(
  state: RoutineStripState,
  routineId: string,
  card: RoutineCard,
): RoutineStripState {
  const nextCard = normalizeCardInput(card);

  if (
    !card.id ||
    nextCard === null ||
    !state.routines.some((routine) => routine.id === routineId) ||
    state.routines.some((routine) => routine.cards.some((item) => item.id === card.id))
  ) {
    return state;
  }

  return {
    ...state,
    routines: state.routines.map((routine) =>
      routine.id === routineId
        ? { ...routine, cards: [...routine.cards, { id: card.id, ...nextCard }] }
        : routine,
    ),
  };
}

export function updateRoutineCard(
  state: RoutineStripState,
  routineId: string,
  cardId: string,
  card: Pick<RoutineCard, "emoji" | "label">,
): RoutineStripState {
  const nextCard = normalizeCardInput(card);

  if (nextCard === null) {
    return state;
  }

  return {
    ...state,
    routines: state.routines.map((routine) =>
      routine.id === routineId
        ? {
            ...routine,
            cards: routine.cards.map((item) =>
              item.id === cardId ? { ...item, ...nextCard } : item,
            ),
          }
        : routine,
    ),
  };
}

export function deleteRoutineCard(
  state: RoutineStripState,
  routineId: string,
  cardId: string,
): RoutineStripState {
  return {
    ...state,
    routines: state.routines.map((routine) =>
      routine.id === routineId
        ? { ...routine, cards: routine.cards.filter((card) => card.id !== cardId) }
        : routine,
    ),
  };
}

export function moveRoutineCard(
  state: RoutineStripState,
  routineId: string,
  cardId: string,
  direction: "up" | "down",
): RoutineStripState {
  return {
    ...state,
    routines: state.routines.map((routine) => {
      if (routine.id !== routineId) {
        return routine;
      }

      const fromIndex = routine.cards.findIndex((card) => card.id === cardId);
      const toIndex = direction === "up" ? fromIndex - 1 : fromIndex + 1;

      if (fromIndex < 0 || toIndex < 0 || toIndex >= routine.cards.length) {
        return routine;
      }

      const cards = [...routine.cards];
      const [movedCard] = cards.splice(fromIndex, 1);
      cards.splice(toIndex, 0, movedCard);

      return { ...routine, cards };
    }),
  };
}

export function getSelectedRoutine(state: RoutineStripState): Routine {
  return (
    state.routines.find((routine) => routine.id === state.selectedRoutineId) ??
    initialRoutineStripState.routines[0]
  );
}
