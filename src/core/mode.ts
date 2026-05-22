export type AppMode = "parent" | "child";

export interface ModeState {
  mode: AppMode;
  pin: string;
}

export const modeStateKey = "routineModeState";

export const initialModeState: ModeState = {
  mode: "parent",
  pin: "",
};

function cloneModeState(state: ModeState): ModeState {
  return {
    mode: state.mode,
    pin: state.pin,
  };
}

export function normalizeModeState(value: unknown): ModeState {
  if (typeof value !== "object" || value === null) {
    return cloneModeState(initialModeState);
  }

  const state = value as Partial<ModeState>;
  const mode: AppMode = state.mode === "child" || state.mode === "parent" ? state.mode : "parent";
  const pin = typeof state.pin === "string" ? state.pin : "";

  return cloneModeState({ mode, pin });
}

export function isValidPin(pin: string): boolean {
  return /^\d{4,8}$/.test(pin.trim());
}

export function setParentPin(state: ModeState, pin: string): ModeState {
  const nextPin = pin.trim();

  if (!isValidPin(nextPin)) {
    return state;
  }

  return {
    mode: "parent",
    pin: nextPin,
  };
}

export function switchToChildMode(state: ModeState): ModeState {
  return {
    ...state,
    mode: "child",
  };
}

export function unlockParentMode(state: ModeState, pin: string): ModeState {
  if (state.pin && state.pin !== pin.trim()) {
    return state;
  }

  return {
    ...state,
    mode: "parent",
  };
}
