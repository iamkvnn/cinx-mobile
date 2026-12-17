import { Stack, usePathname, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { consumeEntry, useOnboardingStatus } from "@/features/auth";
import { CelebrationHost } from "@/features/gamification";
import { NotificationsBootstrap } from "@/features/notifications/NotificationsBootstrap";
import { Loading, SnackbarHost } from "@/shared/ui";

/** Signed-in routes. A user without a profile sees only onboarding (the profile decides, not a token claim). */
export default function AppLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const onboarding = useOnboardingStatus();
  const [entry] = useState(consumeEntry);
  const entered = useRef(false);
  const required = onboarding === "required";

  // a profile-less user only has onboarding; after a sign-in the URL is still the sign-in screen's, so start from the top
  useEffect(() => {
    if (onboarding === "loading") return;
    if (required && pathname !== "/onboarding") {
      router.replace("/onboarding");
    } else if (!required && entry && !entered.current) {
      entered.current = true;
      router.replace("/");
    }
  }, [entry, onboarding, required, pathname, router]);

  if (onboarding === "loading") return <Loading />;
  return (
    <>
      <NotificationsBootstrap />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!required}>
          <Stack.Screen name="(tabs)" />
        </Stack.Protected>
        <Stack.Protected guard={required}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
      </Stack>
      {required ? null : <CelebrationHost />}
      <SnackbarHost />
    </>
  );
}
