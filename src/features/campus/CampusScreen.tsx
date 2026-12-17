import { useFocusEffect, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, BackHandler, View } from "react-native";
import WebView, {
  type WebViewMessageEvent,
  type WebViewNavigation,
} from "react-native-webview";
import { freshAccessToken, useAuthStore } from "@/features/auth";
import { ErrorState, Screen, Text, colors, useTabBarInset } from "@/shared/ui";
import { CampusIntro } from "./CampusIntro";
import {
  bootScript,
  CAMPUS_URL,
  destinationOf,
  parsePageMessage,
  tokenScript,
  type Destination,
} from "./campus-bridge";

type Phase = "intro" | "preparing" | "ready" | "error";

/**
 * The Campus tab: cinx-web's `/campus?embed=1` in a WebView. The app owns the session, so the page gets its access
 * token from here (injected before load, renewed on request and whenever the session changes). The 3D page loads only
 * after the learner taps the intro card's button.
 */
export function CampusScreen() {
  const { t } = useTranslation("mCampus");
  const router = useRouter();
  const session = useAuthStore((s) => s.session);
  const web = useRef<WebView<unknown>>(null);
  const canGoBack = useRef(false);
  const lastSent = useRef<string | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>("intro");
  const [boot, setBoot] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const tabInset = useTabBarInset();

  const enter = useCallback(async () => {
    setPhase("preparing");
    const accessToken = await freshAccessToken().catch(() => undefined);
    const current = useAuthStore.getState().session;
    if (!accessToken || !current) {
      setPhase("error");
      return;
    }
    lastSent.current = current.accessToken;
    canGoBack.current = false;
    setBoot(
      bootScript({
        accessToken: current.accessToken,
        expiresAt: current.expiresAt,
      }),
    );
    setLoading(true);
    setAttempt((n) => n + 1);
    setPhase("ready");
  }, []);

  const sendToken = useCallback(() => {
    const current = useAuthStore.getState().session;
    if (!current) return;
    lastSent.current = current.accessToken;
    web.current?.injectJavaScript(
      tokenScript({
        accessToken: current.accessToken,
        expiresAt: current.expiresAt,
      }),
    );
  }, []);

  // a renewed session reaches the open page without a reload
  useEffect(() => {
    if (
      phase === "ready" &&
      session &&
      session.accessToken !== lastSent.current
    )
      sendToken();
  }, [phase, session, sendToken]);

  const leave = useCallback(() => {
    setPhase("intro");
    router.navigate("/");
  }, [router]);

  const onMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      const message = parsePageMessage(event.nativeEvent.data);
      if (message === "close") leave();
      else if (message === "token-request") {
        await freshAccessToken().catch(() => undefined);
        sendToken();
      }
    },
    [leave, sendToken],
  );

  const open = useCallback(
    (to: Destination) => {
      if (to.kind === "app") {
        if (to.replace) router.navigate(to.path);
        else router.push(to.path);
      } else if (to.kind === "browser")
        void WebBrowser.openBrowserAsync(to.url);
    },
    [router],
  );

  // top-level link taps leave the WebView for the app, except inside /campus
  const onShouldStart = useCallback(
    (request: { url: string; isTopFrame?: boolean }) => {
      if (request.isTopFrame === false) return true;
      const to = destinationOf(request.url);
      if (to.kind === "stay") return true;
      open(to);
      return false;
    },
    [open],
  );

  // client-side route changes never reach onShouldStart, so catch them here and step back
  const onNavigation = useCallback(
    (nav: WebViewNavigation) => {
      canGoBack.current = nav.canGoBack;
      const to = destinationOf(nav.url);
      if (to.kind === "stay" || nav.loading) return;
      web.current?.goBack();
      open(to);
    },
    [open],
  );

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (phase !== "ready" || !canGoBack.current) return false;
        web.current?.goBack();
        return true;
      });
      return () => sub.remove();
    }, [phase]),
  );

  if (phase === "intro" || phase === "preparing") {
    return (
      <CampusIntro onEnter={() => void enter()} busy={phase === "preparing"} />
    );
  }
  if (phase === "error") {
    return (
      <Screen scroll={false}>
        <ErrorState message={t("error.body")} onRetry={() => void enter()} />
      </Screen>
    );
  }

  return (
    // the floating tab bar sits under the scene, not over its controls
    <Screen scroll={false}>
      <View className="flex-1" style={{ paddingBottom: tabInset }}>
        <WebView
          key={attempt}
          ref={web}
          source={{ uri: CAMPUS_URL }}
          style={{ flex: 1 }}
          injectedJavaScriptBeforeContentLoaded={boot}
          onMessage={onMessage}
          onShouldStartLoadWithRequest={onShouldStart}
          onNavigationStateChange={onNavigation}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onError={() => setPhase("error")}
          onHttpError={(e: { nativeEvent: { statusCode: number } }) =>
            e.nativeEvent.statusCode >= 400 && setPhase("error")
          }
          onRenderProcessGone={() => setPhase("error")}
          onContentProcessDidTerminate={() => setPhase("error")}
          javaScriptEnabled
          domStorageEnabled
          mediaPlaybackRequiresUserAction={false}
          allowsInlineMediaPlayback
          mediaCapturePermissionGrantType="grant"
          allowsBackForwardNavigationGestures={false}
          bounces={false}
          overScrollMode="never"
          setSupportMultipleWindows={false}
          webviewDebuggingEnabled={__DEV__}
        />
      </View>
      {loading ? (
        <View
          className="absolute inset-0 items-center justify-center gap-3 bg-canvas"
          pointerEvents="none"
        >
          <ActivityIndicator color={colors.brand} size="large" />
          <Text className="font-sans text-fg-muted">{t("loading")}</Text>
        </View>
      ) : null}
    </Screen>
  );
}
