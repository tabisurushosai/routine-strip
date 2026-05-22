import { normalizeModeState, type ModeState } from "./mode";
import { normalizeRoutineStripState, type RoutineStripState } from "./routines";

export interface AppState {
  routineState: RoutineStripState;
  modeState: ModeState;
}

export function restoreAppState(
  savedRoutineState: unknown,
  savedModeState: unknown,
  todayKey: string,
): AppState {
  return {
    routineState: normalizeRoutineStripState(savedRoutineState, todayKey),
    modeState: normalizeModeState(savedModeState),
  };
}
