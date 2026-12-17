import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Award, CircleX, Hourglass, type LucideIcon } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, RefreshControl, ScrollView, Text as RNText, View } from "react-native";
import { currentProfileQuery } from "@/features/auth";
import { Button, colors, EmptyState, ErrorState, ListSkeleton, Screen } from "@/shared/ui";
import { CertificatePaper, CertificateRequestRow, NextCertificateFrame, splitCertificates, SubHeading, useReapply } from "./components/certificates";
import { nextCertificate, useMyCourses } from "./data";

type Filter = "all" | "issued" | "pending" | "rejected";
const FILTERS: { key: Filter; icon?: LucideIcon }[] = [{ key: "all" }, { key: "issued", icon: Award }, { key: "pending", icon: Hourglass }, { key: "rejected", icon: CircleX }];

/** Certificates (cinx-web's Chứng chỉ tab): status chips, requests with their steps or the refusal reason, then every issued paper. */
export function CertificatesScreen() {
  const { t } = useTranslation(["myLearning", "common"]);
  const router = useRouter();
  const courses = useMyCourses();
  const profile = useQuery(currentProfileQuery);
  const { reapply, busyId } = useReapply();
  const [filter, setFilter] = useState<Filter>("all");
  const learnerName = profile.data?.name?.trim() ?? "";

  const all = useMemo(() => courses.data ?? [], [courses.data]);
  const { issued, requests } = useMemo(() => splitCertificates(all), [all]);
  const next = useMemo(() => nextCertificate(all), [all]);
  const pending = requests.filter((c) => c.certificate?.status === "PENDING");
  const refused = requests.filter((c) => c.certificate?.status === "REJECTED");
  const counts: Record<Filter, number> = { all: issued.length + requests.length, issued: issued.length, pending: pending.length, rejected: refused.length };
  const shownRequests = filter === "all" ? requests : filter === "pending" ? pending : filter === "rejected" ? refused : [];
  const shownIssued = filter === "all" || filter === "issued" ? issued : [];

  let body;
  if (courses.isPending) {
    body = <ListSkeleton rows={3} />;
  } else if (courses.isError) {
    body = <ErrorState onRetry={() => void courses.refetch()} />;
  } else if (issued.length === 0 && requests.length === 0) {
    body = (
      <>
        <EmptyState
          lucide={Award}
          title={t("myLearning:certs.tab.empty")}
          body={t("myLearning:certs.tab.emptyText")}
          action={<Button className="mt-2" variant="tactile" label={t("myLearning:empty.explore")} onPress={() => router.push("/courses")} />}
        />
        {next ? <NextCertificateFrame course={next} /> : null}
      </>
    );
  } else {
    body = (
      <>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4 grow-0" contentContainerClassName="gap-2 px-4">
          {FILTERS.map(({ key, icon: I }) => {
            const on = filter === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setFilter(key)}
                className={`h-9 flex-row items-center gap-[7px] rounded-full px-3.5 ${on ? "bg-ink" : "border-[1.5px] border-line-strong bg-surface"}`}
              >
                {I ? <I size={14} color={on ? colors.white : colors.fg} /> : null}
                <RNText className={`font-sans-extrabold text-[13px] ${on ? "text-white" : "text-fg"}`}>{t(`myLearning:certs.tab.${key}`)}</RNText>
                <View className={`h-5 min-w-5 items-center justify-center rounded-full px-1.5 ${on ? "bg-white/15" : "bg-soft"}`}>
                  <RNText className={`font-sans-extrabold text-[11px] ${on ? "text-white" : "text-fg"}`}>{counts[key]}</RNText>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
        {shownRequests.length ? (
          <View className="gap-3">
            <SubHeading title={t("myLearning:certs.requests")} meta={t("myLearning:certs.requestsMeta", { n: shownRequests.length })} />
            {shownRequests.map((course) => (
              <CertificateRequestRow key={course.courseId} course={course} busy={busyId === course.courseId} onReapply={() => void reapply(course.courseId)} />
            ))}
          </View>
        ) : null}
        {shownIssued.length || (filter === "all" && next) ? (
          <View className="gap-[22px]">
            <SubHeading title={t("myLearning:certs.issued")} meta={t("myLearning:certs.issuedMeta", { n: issued.length })} />
            {shownIssued.map((course) => (
              <CertificatePaper key={course.courseId} course={course} learnerName={learnerName} />
            ))}
            {filter === "all" && next ? <NextCertificateFrame course={next} /> : null}
          </View>
        ) : null}
      </>
    );
  }

  return (
    <Screen largeTitle title={t("myLearning:certs.title")} refreshControl={<RefreshControl refreshing={courses.isRefetching && !courses.isPending} tintColor={colors.brand} onRefresh={() => void courses.refetch()} />}>
      {body}
    </Screen>
  );
}
