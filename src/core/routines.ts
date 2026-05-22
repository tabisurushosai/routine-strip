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

export function getSelectedRoutine(state: RoutineStripState): Routine {
  return (
    state.routines.find((routine) => routine.id === state.selectedRoutineId) ??
    initialRoutineStripState.routines[0]
  );
}
