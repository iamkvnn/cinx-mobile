import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { StreakBadge } from "@/features/gamification";
import type { UserDto } from "@/shared/types";
import type { MyCourse } from "@/shared/types/my-learning";
import { Avatar, colors, Text } from "@/shared/ui";

export type CardData = { me: UserDto; totalHours: number | null; done: number | null; certs: number | null; courses: MyCourse[] };

const monthYear = (iso?: string) => {
  if (!iso) return null;
  const d = new Date(iso);
  return `${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

/** 18 scallops between two radii, the same seal for every stamp (cinx-web CardRecord). */
const SEAL = `M${Array.from({ length: 36 }, (_, i) => {
  const r = i % 2 ? 42 : 47;
  const a = (i / 36) * Math.PI * 2;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
}).join("L")}Z`;

/**
 * The learner's card (web "Thẻ học viên"): a printed membership card with the photo, the streak, since when, the bio
 * and the record of three seals, each a way into the learning pages.
 */
export function StudentCard({ data }: { data: CardData }) {
  const { t } = useTranslation("profile");
  const { me } = data;
  const name = me.name?.trim() || me.email || "";
  const since = monthYear(me.createdAt);
  return (
    <View className="overflow-hidden rounded-xl p-5">
      {/* in an absolute box: a percentage size on the Svg itself resolves against the padded content box */}
      <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="card" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.brandSubtle} />
            <Stop offset="0.55" stopColor={colors.surface} />
            <Stop offset="1" stopColor={colors.pop} stopOpacity={0.18} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#card)" />
      </Svg>
      </View>
      <Text accessibilityRole="header" className="font-sans-extrabold text-xs uppercase tracking-wider text-brand">
        {t("v2.card.eyebrow")}
      </Text>

      <View className="mt-4 flex-row items-center gap-4">
        <View>
          {me.avatarUrl ? <Image source={{ uri: me.avatarUrl }} style={{ width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: colors.surface }} accessibilityIgnoresInvertColors /> : <Avatar name={name || "cinx"} size={80} />}
          <View className="absolute -bottom-2 -right-3">
            <StreakBadge />
          </View>
        </View>
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="font-sans-extrabold text-xl leading-tight tracking-tight">
            {name}
          </Text>
          {since ? <Text className="mt-1 font-sans-semibold text-sm text-fg-muted">{t("v2.card.since", { date: since })}</Text> : null}
        </View>
      </View>

      <Text numberOfLines={3} className="font-sans mt-4 text-sm leading-relaxed text-fg-muted">
        {me.bio || t("v2.card.noBio")}
      </Text>

      <Record data={data} />
    </View>
  );
}

type StampKey = "hours" | "done" | "certs";

/** Three seals in the brand's two inks; an empty one is dashed and faint. Below, the newest item. */
function Record({ data }: { data: CardData }) {
  const { t } = useTranslation("profile");
  const router = useRouter();
  const values: Record<StampKey, number | null> = { hours: data.totalHours, done: data.done, certs: data.certs };
  const stamps: { key: StampKey; label: string; ink: "brand" | "pop"; to: string }[] = [
    { key: "hours", label: t("v2.card.hours"), ink: "brand", to: "/learning" },
    { key: "done", label: t("v2.card.done"), ink: "pop", to: "/learning" },
    { key: "certs", label: t("v2.card.certs"), ink: "brand", to: "/certificates" },
  ];
  const newest = newestItem(data.courses);
  return (
    <View className="mt-4">
      <View className="flex-row justify-between">
        {stamps.map((s) => {
          const value = values[s.key];
          const empty = value === 0;
          const ink = s.ink === "brand" ? colors.brand : colors.popDepth;
          const tilt = s.key === "hours" ? "-3deg" : s.key === "done" ? "4deg" : "-4deg";
          return (
            <Pressable
              key={s.key}
              accessibilityRole="link"
              accessibilityLabel={empty ? `${s.label}: ${t("v2.card.none")}` : `${value ?? "—"} ${s.label}`}
              onPress={() => router.push(s.to as never)}
              className={`size-24 items-center justify-center ${empty ? "opacity-30" : ""}`}
            >
              <Svg width={96} height={96} viewBox="0 0 100 100" style={{ position: "absolute", transform: [{ rotate: tilt }] }}>
                <Path d={SEAL} fill="none" stroke={ink} strokeWidth={empty ? 2 : 3.5} strokeLinejoin="round" strokeDasharray={empty ? "5 4" : undefined} />
                <Circle cx={50} cy={50} r={39} fill="none" stroke={ink} strokeWidth={empty ? 1 : 1.5} strokeDasharray={empty ? "3 3" : undefined} />
              </Svg>
              <Text className={`font-sans-extrabold ${empty ? "text-sm text-fg-muted" : "text-2xl"}`} style={empty ? undefined : { color: ink }}>
                {empty ? t("v2.card.none") : (value ?? "—")}
              </Text>
              <Text className={`mt-0.5 font-sans-bold text-xs ${empty ? "text-fg-muted" : s.ink === "brand" ? "text-brand" : "text-on-pop"}`}>{s.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {newest ? (
        <Text numberOfLines={1} className="mt-3 text-center font-sans-semibold text-sm text-fg-muted">
          {t("v2.card.newest", { title: newest })}
        </Text>
      ) : null}
    </View>
  );
}

/** The newest certificate, else the course finished most recently. */
function newestItem(courses: MyCourse[]) {
  const cert = courses
    .filter((c) => c.certificate?.status === "APPROVED")
    .sort((a, b) => (b.certificate?.approvedAt ?? "").localeCompare(a.certificate?.approvedAt ?? ""))[0];
  if (cert) return cert.title;
  return courses.filter((c) => c.completed).sort((a, b) => (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? ""))[0]?.title ?? null;
}
