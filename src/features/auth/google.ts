// Expo inlines only static process.env.EXPO_PUBLIC_* reads; both ids are public by design.
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

/** The Google button shows only when a web client id is set: its ID token's audience is what the backend checks. */
export const googleEnabled = Boolean(webClientId);

// loaded on first use: a binary built before the native module existed then fails one sign-in, not the whole app
let loaded: Promise<typeof import("@react-native-google-signin/google-signin")> | undefined;
function sdk() {
  loaded ??= import("@react-native-google-signin/google-signin").then((module) => {
    module.GoogleSignin.configure({ webClientId, iosClientId: iosClientId || undefined });
    return module;
  });
  return loaded;
}

/** Opens Google's native account sheet; resolves to the ID token, or null when the user cancelled. */
export async function googleIdToken(): Promise<string | null> {
  const { GoogleSignin, isErrorWithCode, statusCodes } = await sdk();
  try {
    const response = await GoogleSignin.signIn();
    if (response.type !== "success") return null;
    if (!response.data.idToken) throw new Error("Google returned no ID token");
    return response.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error) && (error.code === statusCodes.SIGN_IN_CANCELLED || error.code === statusCodes.IN_PROGRESS)) return null;
    throw error;
  }
}

/** Forgets the chosen Google account so the next sign-in shows the account picker again. */
export async function googleSignOut() {
  if (!loaded) return;
  const { GoogleSignin } = await loaded;
  await GoogleSignin.signOut().catch(() => undefined);
}
