import type { RoutineStripState } from "./routines";

export interface PremiumState {
  trialStartedAt: string;
  premiumUnlocked: boolean;
}

export interface PremiumStatus {
  active: boolean;
  trialActive: boolean;
  trialAvailable: boolean;
  trialDaysRemaining: number;
}

export const premiumStateKey = "routinePremiumState";
export const premiumTrialDays = 7;
export const stripeCheckoutUrl = "https://checkout.stripe.com/c/pay/routine-strip-premium";

export const initialPremiumState: PremiumState = {
  trialStartedAt: "",
  premiumUnlocked: false,
};

function clonePremiumState(state: PremiumState): PremiumState {
  return {
    trialStartedAt: state.trialStartedAt,
    premiumUnlocked: state.premiumUnlocked,
  };
}

export function normalizePremiumState(value: unknown): PremiumState {
  if (typeof value !== "object" || value === null) {
    return clonePremiumState(initialPremiumState);
  }

  const state = value as Partial<PremiumState>;
  return clonePremiumState({
    trialStartedAt: typeof state.trialStartedAt === "string" ? state.trialStartedAt : "",
    premiumUnlocked: state.premiumUnlocked === true,
  });
}

function toTime(value: string): number | null {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function getTrialEndsAt(trialStartedAt: string): number | null {
  const startedAt = toTime(trialStartedAt);
  if (startedAt === null) {
    return null;
  }

  return startedAt + premiumTrialDays * 24 * 60 * 60 * 1000;
}

export function getPremiumStatus(state: PremiumState, nowIso: string): PremiumStatus {
  const now = toTime(nowIso) ?? Date.now();
  const trialEndsAt = getTrialEndsAt(state.trialStartedAt);
  const trialActive = trialEndsAt !== null && now < trialEndsAt;
  const trialDaysRemaining = trialActive
    ? Math.max(1, Math.ceil((trialEndsAt - now) / (24 * 60 * 60 * 1000)))
    : 0;

  return {
    active: state.premiumUnlocked || trialActive,
    trialActive,
    trialAvailable: state.trialStartedAt === "",
    trialDaysRemaining,
  };
}

export function startPremiumTrial(state: PremiumState, nowIso: string): PremiumState {
  if (state.trialStartedAt) {
    return state;
  }

  return {
    ...state,
    trialStartedAt: nowIso,
  };
}

export function unlockPremium(state: PremiumState): PremiumState {
  if (state.premiumUnlocked) {
    return state;
  }

  return {
    ...state,
    premiumUnlocked: true,
  };
}

export function canCreateRoutine(
  routineState: RoutineStripState,
  premiumState: PremiumState,
  nowIso: string,
): boolean {
  return getPremiumStatus(premiumState, nowIso).active || routineState.routines.length < 1;
}

export function canCustomizeCards(premiumState: PremiumState, nowIso: string): boolean {
  return getPremiumStatus(premiumState, nowIso).active;
}
