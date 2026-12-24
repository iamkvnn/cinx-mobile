import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { currentProfileQuery } from "@/features/auth";
import { Loading, Screen } from "@/shared/ui";
import { FriendsSection } from "./friends";
import type { ProfileTab } from "./ProfileMenu";
import { SecuritySection } from "./security";
import { DisplaySection, LearningSection, ProfileForm } from "./sections";

const TITLE: Record<ProfileTab, string> = { profile: "menu.profile", friends: "menu.friends", security: "menu.security", display: "menu.display", learning: "menu.learningProfile" };

/** /profile/[section]: one profile section as a stacked screen, titled in the header. */
export function ProfileSectionScreen() {
  const { section } = useLocalSearchParams<{ section: ProfileTab }>();
  const { t } = useTranslation("profile");
  const user = useQuery(currentProfileQuery).data;
  const key = section && section in TITLE ? section : "profile";
  return (
    <Screen largeTitle title={t(TITLE[key])}>
      {!user ? (
        <Loading />
      ) : (
        <View className="gap-6">
          {key === "profile" ? <ProfileForm user={user} /> : null}
          {key === "friends" ? <FriendsSection /> : null}
          {key === "security" ? <SecuritySection /> : null}
          {key === "display" ? <DisplaySection user={user} /> : null}
          {key === "learning" ? <LearningSection /> : null}
        </View>
      )}
    </Screen>
  );
}
