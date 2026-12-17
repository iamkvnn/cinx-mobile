import { useRouter } from "expo-router";
import { Award, CircleX, Hourglass, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ScrollView, Text as RNText, useWindowDimensions, View } from "react-native";
import type { MyCourse } from "@/shared/types/my-learning";
import { colors, Text } from "@/shared/ui";
import { TextLink } from "@/features/home/components/TextLink";
import { nextCertificate } from "../data";
import { CertificatePaper, CertificateRequestRow, NextCertificateFrame, splitCertificates, SubHeading, useReapply } from "./certificates";

function Chip({ box, text, icon: I, tint, label }: { box: string; text: string; icon: LucideIcon; tint: string; label: string }) {
  return (
    <View className={`h-7 flex-row items-center gap-1.5 rounded-full px-[11px] ${box}`}>
      <I size={13} color={tint} />
      <RNText className={`font-sans-extrabold text-xs ${text}`}>{label}</RNText>
    </View>
  );
}

/** The achievements view's section: summary chips and "Xem tất cả", requests, then a shelf of papers ending with the next certificate. */
export function CertificateShelf({ courses, learnerName }: { courses: MyCourse[]; learnerName: string }) {
  const { t } = useTranslation("myLearning");
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { reapply, busyId } = useReapply();
  const { issued, requests } = splitCertificates(courses);
  const next = nextCertificate(courses);
  if (issued.length === 0 && requests.length === 0 && !next) return null;
  const pending = requests.filter((c) => c.certificate?.status === "PENDING").length;
  const refused = requests.length - pending;
  const slide = Math.round(width * 0.85);

  return (
    <View className="gap-3">
      <View className="mt-5 flex-row flex-wrap items-center gap-x-2.5 gap-y-2">
        <Text className="font-sans-extrabold text-[22px] leading-tight tracking-tight">{t("certs.title")}</Text>
        {issued.length ? <Chip box="bg-ok-subtle" text="text-ok-strong" icon={Award} tint={colors.okStrong} label={t("certs.issuedChip", { n: issued.length })} /> : null}
        {pending ? <Chip box="bg-warn-subtle" text="text-warn-strong" icon={Hourglass} tint={colors.warn} label={t("certs.pendingChip", { n: pending })} /> : null}
        {refused ? <Chip box="bg-bad-subtle" text="text-bad-strong" icon={CircleX} tint={colors.bad} label={t("certs.rejectedChip", { n: refused })} /> : null}
        {issued.length || requests.length ? <TextLink label={t("certs.all")} onPress={() => router.push("/certificates")} className="ml-auto" /> : null}
      </View>
      {requests.length ? (
        <View className="gap-3">
          <SubHeading title={t("certs.requests")} meta={t("certs.requestsMeta", { n: requests.length })} />
          {requests.map((course) => (
            <CertificateRequestRow key={course.courseId} course={course} busy={busyId === course.courseId} onReapply={() => void reapply(course.courseId)} />
          ))}
        </View>
      ) : null}
      {issued.length || next ? (
        <View>
          <SubHeading title={t("certs.issued")} meta={t("certs.issuedMeta", { n: issued.length })} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={slide + 18} decelerationRate="fast" className="-mx-4" contentContainerClassName="gap-[18px] px-4 pb-5 pt-1">
            {issued.map((course) => (
              <View key={course.courseId} style={{ width: slide }}>
                <CertificatePaper course={course} learnerName={learnerName} />
              </View>
            ))}
            {next ? (
              <View style={{ width: slide }}>
                <NextCertificateFrame course={next} />
              </View>
            ) : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
