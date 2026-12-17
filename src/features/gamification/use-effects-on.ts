import { useQuery } from "@tanstack/react-query";
import { currentProfileQuery } from "@/features/auth";

/** The "Hiệu ứng trang trí" switch of the profile: false turns the owl moments into still cards. */
export function useEffectsOn() {
  const profile = useQuery(currentProfileQuery);
  return profile.data?.effectsEnabled !== false;
}
