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
    state.routines[0]
  );
}
