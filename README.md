# Cinx mobile

The learner app for Cinx on Android and iOS: sign in, learn (video, quiz, notes), review, notifications,
catalog and checkout, CozX, learning paths and Campus. Coding labs stay on the web.

Expo SDK 58, React Native 0.88, Expo Router, NativeWind 5, TanStack Query. It calls only the cinx gateway.

## Install the demo build

- **Android:** install the APK (`adb install cinx.apk`, or open it on the phone and allow unknown sources).
- **iOS simulator:** drag the `.app` from the `ios-simulator` build onto a booted simulator.

## Run from source

```bash
pnpm install
cp .env.example .env.local   # point EXPO_PUBLIC_API_URL at your gateway
pnpm start                   # then press a (Android) or i (iOS)
```

Against a local backend on an Android emulator, forward the ports so `localhost` works inside it:

```bash
adb reverse tcp:9095 tcp:9095 && adb reverse tcp:5173 tcp:5173
```

Sign-in, registration, the email code, password reset and Google are the app's own screens (`src/features/auth`)
against the gateway's `/api/v1/auth/**`; tokens live in SecureStore and refresh once at a time. Registration
codes arrive in Mailpit (`http://localhost:8025`). Google sign-in uses a native SDK
(`@react-native-google-signin/google-signin`), so it needs a development or release build, not Expo Go. It reads
`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, and the `app.json` plugin needs the iOS
URL scheme (`iosUrlScheme`); the Android client also needs the app's SHA-1 in the Google Cloud console.

## Build

```bash
eas build --profile preview --platform android        # APK
eas build --profile ios-simulator --platform ios      # simulator .app
```

Without an EAS account, a local Android release build (JDK 21 and the Android SDK):

```bash
npx expo prebuild --platform android
EXPO_PUBLIC_API_URL=http://localhost:9095 (cd android && ./gradlew assembleRelease)
# android/app/build/outputs/apk/release/app-release.apk
```

## Checks

See `CLAUDE.md` § Check a change. `pnpm sync:shared` refreshes the code copied from cinx-web.
