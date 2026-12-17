import { Camera } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, Text as RNText, View } from "react-native";
import { Avatar, Button, colors } from "@/shared/ui";
import { Image } from "@/shared/ui/styled";
import type { UserDto } from "@/shared/types";
import { useAvatarUpload } from "./use-avatar-upload";

/** The profile photo with a "change" action: library pick, square crop, upload with progress, then the profile refreshes. */
export function AvatarEditor({ user }: { user: UserDto }) {
  const { t } = useTranslation(["mEngage", "profile"]);
  const { state, pick } = useAvatarUpload(user);
  const busy = state.phase !== "idle";
  const uri = state.preview ?? user.avatarUrl;
  const name = user.name?.trim() || user.email || "cinx";
  const error = state.error === "denied" ? t("mEngage:avatar.denied") : state.error === "tooBig" ? t("mEngage:avatar.tooBig") : state.error === "failed" ? t("mEngage:avatar.failed") : null;

  return (
    <View className="items-center gap-2">
      <Pressable accessibilityRole="button" accessibilityLabel={busy ? t("mEngage:avatar.uploading", { pct: Math.round(state.progress * 100) }) : t("mEngage:avatar.change")} disabled={busy} onPress={() => void pick()} className="active:opacity-80">
        {uri ? <Image source={{ uri }} contentFit="cover" style={{ width: 88, height: 88, borderRadius: 44 }} accessibilityIgnoresInvertColors /> : <Avatar name={name} size={88} />}
        {busy ? (
          <View className="absolute inset-0 items-center justify-center rounded-full" style={{ backgroundColor: "rgba(11,10,36,0.55)" }}>
            <RNText className="font-sans-extrabold text-sm text-white">{state.phase === "saving" ? "…" : `${Math.round(state.progress * 100)}%`}</RNText>
          </View>
        ) : (
          <View className="absolute -bottom-1 -right-1 size-8 items-center justify-center rounded-full border-2 border-surface bg-brand">
            <Camera size={15} color={colors.white} />
          </View>
        )}
      </Pressable>
      <Button variant="soft" size="sm" label={t("mEngage:avatar.change")} loading={busy} disabled={busy} onPress={() => void pick()} />
      {error ? (
        <View accessibilityRole="alert" className="items-center gap-1">
          <RNText className="text-center font-sans-semibold text-sm text-bad-strong">{error}</RNText>
          {state.error === "denied" ? <Button variant="link" size="sm" label={t("mEngage:avatar.openSettings")} onPress={() => void Linking.openSettings()} /> : null}
        </View>
      ) : null}
    </View>
  );
}
