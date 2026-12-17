import { useQuery } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import { RefreshCw, WifiOff } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { currentProfileQuery } from "@/features/auth";
import { useUnreadCount } from "@/features/notifications/data";
import { useActivitySummary, useMyCourses } from "@/features/my-learning/data";
import { env } from "@/shared/config/env";
import { Button, EmptyState, Screen, Skeleton } from "@/shared/ui";
import { ProfileMenu } from "./ProfileMenu";
import { confirmSignOut } from "./sections";
import { StudentCard } from "./StudentCard";

/**
 * /profile (web /user-profile, on a phone): the learner's card and the inset grouped menu; each section is its own
 * stacked screen (/profile/[section]), so the header names it and back returns here.
 */
export function ProfileScreen() {
  const { t } = useTranslation(["profile", "common"]);
  const router = useRouter();
  const profile = useQuery(currentProfileQuery);
  const summary = useActivitySummary();
  const courses = useMyCourses();
  const unread = useUnreadCount().data ?? 0;
  const user = profile.data;
  const list = courses.data;

  return (
    <Screen largeTitle title={t("profile:title")}>
      {profile.isPending ? (
        <View accessibilityState={{ busy: true }} className="gap-4">
          <Skeleton className="h-96 rounded-xl" />
        </View>
      ) : profile.isError || !user ? (
        <EmptyState
          lucide={WifiOff}
          title={t("profile:error.title")}
          body={t("profile:error.text")}
          action={<Button icon={RefreshCw} label={t("common:state.retry")} onPress={() => void profile.refetch()} className="mt-2" />}
        />
      ) : (
        <>
          <StudentCard
            data={{
              me: user,
              totalHours: summary.data ? Math.round(summary.data.totalSeconds / 3600) : null,
              done: list ? list.filter((c) => c.completed).length : null,
              certs: list ? list.filter((c) => c.certificate?.status === "APPROVED").length : null,
              courses: list ?? [],
            }}
          />
          <ProfileMenu
            unread={unread}
            onTab={(section) => router.push(`/profile/${section}` as never)}
            onGo={(path) => router.push(path as never)}
            onPolicies={() => void WebBrowser.openBrowserAsync(`${env.webUrl}/policies`)}
            onSignOut={() => confirmSignOut(t)}
          />
        </>
      )}
    </Screen>
  );
}
