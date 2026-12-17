import "../global.css";
import "@/shared/i18n";

import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "@/shared/ui/styled";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { initSession, useAuthStore } from "@/features/auth";
import { queryClient } from "@/shared/api/query-client";
import { setupQueryNative } from "@/shared/query/setup";

SplashScreen.preventAutoHideAsync();
setupQueryNative();
void initSession();

export default function RootLayout() {
  const [fontsReady, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const status = useAuthStore((s) => s.status);

  // a font that fails to load must not hold the splash forever: the system font takes over
  const ready = (fontsReady || fontError != null) && status !== "loading";

  useEffect(() => {
    if (fontError) console.warn("font load failed", fontError.message);
    if (ready) SplashScreen.hideAsync();
  }, [ready, fontError]);

  useEffect(() => {
    if (status === "anonymous") queryClient.clear();
  }, [status]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView className="flex-1">
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={status === "authenticated"}>
              <Stack.Screen name="(app)" />
            </Stack.Protected>
            <Stack.Protected guard={status !== "authenticated"}>
              <Stack.Screen name="(auth)" />
            </Stack.Protected>
          </Stack>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
