import { useRouter } from "expo-router";
import { create } from "zustand";
import type { LoginResponse } from "@/shared/api/auth-types";
import { startSession } from "./session";

/** The pending second step of a sign-in. Kept in memory, never in a route param: the token is single use and secret. */
type Challenge = { token: string; setup: boolean };

export const useChallengeStore = create<{ challenge: Challenge | null; set: (c: Challenge | null) => void }>()((set) => ({
  challenge: null,
  set: (challenge) => set({ challenge }),
}));

/**
 * What a sign-in answer leads to: tokens open the session (the root layout then swaps the sign-in stack for the app,
 * or onboarding when there is no profile), a challenge opens the second-factor screen.
 */
export function useLoginOutcome() {
  const router = useRouter();
  return async (response: LoginResponse) => {
    if (response.status === "AUTHENTICATED") return startSession(response);
    useChallengeStore.getState().set({ token: response.challengeToken, setup: response.status === "MFA_SETUP_REQUIRED" });
    router.push("/mfa");
  };
}
