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
  checkedCardIdsByRoutine: Record<string, string[]>;
  checkedDate: string;
}

export const routineStripStateKey = "routineStripState";

export const routinePresets: Routine[] = [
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
];

export const initialRoutineStripState: RoutineStripState = {
  selectedRoutineId: "morning",
  checkedCardIdsByRoutine: {},
  checkedDate: "",
  routines: routinePresets,
};

function cloneRoutineStripState(state: RoutineStripState): RoutineStripState {
  const routineIds = new Set(state.routines.map((routine) => routine.id));

  return {
    selectedRoutineId: state.selectedRoutineId,
    checkedDate: state.checkedDate,
    checkedCardIdsByRoutine: Object.fromEntries(
      Object.entries(state.checkedCardIdsByRoutine)
        .filter(([routineId]) => routineIds.has(routineId))
        .map(([routineId, cardIds]) => [routineId, [...cardIds]]),
    ),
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

export function normalizeRoutineStripState(value: unknown, todayKey = ""): RoutineStripState {
  if (typeof value !== "object" || value === null) {
    return cloneRoutineStripState({ ...initialRoutineStripState, checkedDate: todayKey });
  }

  const state = value as Partial<RoutineStripState>;

  if (
    !Array.isArray(state.routines) ||
    state.routines.length === 0 ||
    !state.routines.every(isRoutine)
  ) {
    return cloneRoutineStripState({ ...initialRoutineStripState, checkedDate: todayKey });
  }

  const selectedRoutineId =
    typeof state.selectedRoutineId === "string" &&
    state.routines.some((routine) => routine.id === state.selectedRoutineId)
      ? state.selectedRoutineId
      : state.routines[0].id;
  const checkedCardIdsByRoutine = normalizeCheckedCardIdsByRoutine(
    state.checkedCardIdsByRoutine,
    state.routines,
  );
  const checkedDate = typeof state.checkedDate === "string" ? state.checkedDate : "";
  const isCurrentDay = todayKey === "" || checkedDate === todayKey;

  return cloneRoutineStripState({
    routines: state.routines,
    selectedRoutineId,
    checkedDate: todayKey || checkedDate,
    checkedCardIdsByRoutine: isCurrentDay ? checkedCardIdsByRoutine : {},
  });
}

function normalizeCheckedCardIdsByRoutine(
  value: unknown,
  routines: Routine[],
): Record<string, string[]> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }

  const source = value as Record<string, unknown>;
  const checkedCardIdsByRoutine: Record<string, string[]> = {};

  routines.forEach((routine) => {
    const checkedCardIds = source[routine.id];
    if (!Array.isArray(checkedCardIds)) {
      return;
    }

    const cardIds = routine.cards.map((card) => card.id);
    const checkedCardIdsInOrder: string[] = [];

    cardIds.forEach((cardId) => {
      if (checkedCardIds.includes(cardId)) {
        checkedCardIdsInOrder.push(cardId);
      }
    });

    if (checkedCardIdsInOrder.length > 0) {
      checkedCardIdsByRoutine[routine.id] = checkedCardIdsInOrder;
    }
  });

  return checkedCardIdsByRoutine;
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
    checkedCardIdsByRoutine: state.checkedCardIdsByRoutine,
    checkedDate: state.checkedDate,
  };
}

export function createRoutineFromPreset(
  state: RoutineStripState,
  preset: Routine,
  routineId: string,
  cardIds: string[],
): RoutineStripState {
  const name = preset.name.trim();

  if (
    !routineId ||
    !name ||
    preset.cards.length === 0 ||
    preset.cards.length !== cardIds.length ||
    state.routines.some((item) => item.id === routineId) ||
    state.routines.some((item) =>
      cardIds.some((cardId) => item.cards.some((existing) => existing.id === cardId)),
    )
  ) {
    return state;
  }

  const cards: RoutineCard[] = [];
  for (const [index, card] of preset.cards.entries()) {
    const nextCard = normalizeCardInput(card);
    const cardId = cardIds[index];
    if (!cardId || nextCard === null) {
      return state;
    }

    cards.push({ id: cardId, ...nextCard });
  }

  return {
    routines: [
      ...state.routines,
      {
        id: routineId,
        name,
        cards,
      },
    ],
    selectedRoutineId: routineId,
    checkedCardIdsByRoutine: state.checkedCardIdsByRoutine,
    checkedDate: state.checkedDate,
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
    checkedDate: state.checkedDate,
    checkedCardIdsByRoutine: Object.fromEntries(
      Object.entries(state.checkedCardIdsByRoutine).filter(([id]) => id !== routineId),
    ),
  };
}

function normalizeCardInput(
  card: Pick<RoutineCard, "emoji" | "label">,
): Pick<RoutineCard, "emoji" | "label"> | null {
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
    checkedCardIdsByRoutine: {
      ...state.checkedCardIdsByRoutine,
      [routineId]: (state.checkedCardIdsByRoutine[routineId] ?? []).filter((id) => id !== cardId),
    },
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

export function getRoutineCheckedCardIds(state: RoutineStripState, routineId: string): string[] {
  const routine = state.routines.find((item) => item.id === routineId);
  if (!routine) {
    return [];
  }

  const checkedCardIds = state.checkedCardIdsByRoutine[routineId] ?? [];
  return routine.cards
    .map((card) => card.id)
    .filter((cardId) => checkedCardIds.includes(cardId));
}

export function getNextCheckableCardId(state: RoutineStripState, routineId: string): string | null {
  const routine = state.routines.find((item) => item.id === routineId);
  if (!routine) {
    return null;
  }

  const checkedCardIds = getRoutineCheckedCardIds(state, routineId);
  return routine.cards[checkedCardIds.length]?.id ?? null;
}

export function isRoutineComplete(state: RoutineStripState, routineId: string): boolean {
  const routine = state.routines.find((item) => item.id === routineId);
  return Boolean(
    routine &&
      routine.cards.length > 0 &&
      getRoutineCheckedCardIds(state, routineId).length === routine.cards.length,
  );
}

export function toggleRoutineCardCheck(
  state: RoutineStripState,
  routineId: string,
  cardId: string,
  todayKey = state.checkedDate,
): RoutineStripState {
  const routine = state.routines.find((item) => item.id === routineId);
  if (!routine || !routine.cards.some((card) => card.id === cardId)) {
    return state;
  }

  const checkedCardIds = getRoutineCheckedCardIds(state, routineId);
  const checkedIndex = checkedCardIds.indexOf(cardId);

  if (checkedIndex >= 0) {
    return {
      ...state,
      checkedDate: todayKey,
      checkedCardIdsByRoutine: {
        ...state.checkedCardIdsByRoutine,
        [routineId]: checkedCardIds.slice(0, checkedIndex),
      },
    };
  }

  if (getNextCheckableCardId(state, routineId) !== cardId) {
    return state;
  }

  return {
    ...state,
    checkedDate: todayKey,
    checkedCardIdsByRoutine: {
      ...state.checkedCardIdsByRoutine,
      [routineId]: [...checkedCardIds, cardId],
    },
  };
}
