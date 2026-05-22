import { normalizeModeState, type ModeState } from "./mode";
import { normalizePremiumState, type PremiumState } from "./premium";
import { normalizeRoutineStripState, type RoutineStripState } from "./routines";

export interface AppState {
  routineState: RoutineStripState;
  modeState: ModeState;
  premiumState: PremiumState;
}

export function restoreAppState(
  savedRoutineState: unknown,
  savedModeState: unknown,
  savedPremiumState: unknown,
  todayKey: string,
): AppState {
  return {
    routineState: normalizeRoutineStripState(savedRoutineState, todayKey),
    modeState: normalizeModeState(savedModeState),
    premiumState: normalizePremiumState(savedPremiumState),
  };
}
