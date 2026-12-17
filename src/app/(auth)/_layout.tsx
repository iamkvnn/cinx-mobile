import { Stack } from "expo-router";

export const unstable_settings = { initialRouteName: "index" };

/** The signed-out stack: the landing, then the native sign-in screens. */
export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
