import { Award, Check, CircleX, Hourglass } from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Text as RNText, View } from "react-native";
import type { MyCourse } from "@/shared/types/my-learning";
import { colors } from "@/shared/ui";

function Pill({ box, text, icon, children }: { box: string; text: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <View className={`h-6 flex-row items-center gap-[5px] self-start rounded-full px-[9px] ${box}`}>
      {icon}
      <RNText className={`font-sans-extrabold text-[11px] tracking-wide ${text}`}>{children}</RNText>
    </View>
  );
}

/** The finished-course pill: its certificate state, or plain "Đã xong". */
export function DonePill({ course }: { course: MyCourse }) {
  const { t } = useTranslation("myLearning");
  const status = course.certificate?.status;
  if (status === "APPROVED") return <Pill box="bg-ok-subtle" text="text-ok-strong" icon={<Award size={12} color={colors.okStrong} />}>{t("course.pill.certified")}</Pill>;
  if (status === "PENDING") return <Pill box="bg-warn-subtle" text="text-warn-strong" icon={<Hourglass size={12} color={colors.warn} />}>{t("course.pill.pending")}</Pill>;
  if (status === "REJECTED") return <Pill box="bg-bad-subtle" text="text-bad-strong" icon={<CircleX size={12} color={colors.bad} />}>{t("course.pill.rejected")}</Pill>;
  return <Pill box="bg-ok-subtle" text="text-ok-strong" icon={<Check size={12} color={colors.okStrong} />}>{t("course.pill.done")}</Pill>;
}

export function NewPill({ label }: { label: string }) {
  return <Pill box="bg-pop-subtle" text="text-on-pop">{label}</Pill>;
}

export function DarkPill({ children }: { children: ReactNode }) {
  return <Pill box="bg-ink/70" text="text-white">{children}</Pill>;
}
