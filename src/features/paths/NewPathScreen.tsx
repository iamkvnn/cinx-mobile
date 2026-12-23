import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Image } from "@/shared/ui/styled";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { BookOpen, Check, Layers } from "lucide-react-native";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChatView } from "@/features/assistant/ChatView";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { LearningPathApi } from "@/shared/api/endpoints/learning-api";
import type { LearningPathDraftPayload } from "@/shared/types";
import { Button, colors, EmptyState, ErrorState, ListSkeleton, Screen, Text } from "@/shared/ui";
import type { FeaturedPathLesson } from "@/shared/types/featured";
import { draftTypeOf, lessonsOfCourses, useFeaturedPaths, useInvalidatePaths, useOwnedCourses } from "./data";

/**
 * /paths/new?start=ai|template|manual|edit|copy[&template=<id>][&path=<id>]: the ways to start a path as phone steps.
 * A template, an edit or a copy becomes a draft at once; AI is a chat, and manual picks courses. Every route ends on the draft screen.
 */
export function NewPathScreen() {
  const { start = "ai", template, path } = useLocalSearchParams<{ start?: string; template?: string; path?: string }>();
  const auto = (start === "template" && Boolean(template)) || ((start === "edit" || start === "copy") && Boolean(path));
  if (auto) return <AutoStart start={start} template={template} path={path} />;
  if (start === "template") return <TemplatePicker />;
  if (start === "manual") return <CoursePicker />;
  return <AiStart />;
}

/** Creates a draft from a payload and opens it; the one place every start ends. */
function useStartDraft() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const invalidate = useInvalidatePaths();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function startFrom(build: () => Promise<LearningPathDraftPayload>) {
    setBusy(true);
    setFailed(false);
    try {
      const payload = await build();
      const draft = await AssistantApi.createDraft({ type: draftTypeOf(payload), payload });
      await invalidate();
      router.replace(`/paths/draft/${draft.sessionId}`);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  const fromCourses = (title: string, description: string | null, courseIds: string[], curated?: FeaturedPathLesson[]) => startFrom(async () => ({ title, description, items: await lessonsOfCourses(queryClient, courseIds, curated) }));
  return { busy, failed, startFrom, fromCourses };
}

function AutoStart({ start, template, path }: { start: string; template?: string; path?: string }) {
  const { t } = useTranslation("paths");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { failed, startFrom } = useStartDraft();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void startFrom(async () => {
      if (start === "template" && template) {
        const featured = (await FeaturedApi.getFeaturedPath(template)).data;
        if (!featured) throw new Error("template not found");
        const courseIds = featured.courses.map((c) => c.id).filter((id): id is string => Boolean(id));
        return { title: featured.name, description: featured.description ?? null, items: await lessonsOfCourses(queryClient, courseIds, featured.items) };
      }
      const existing = (await LearningPathApi.getLearningPath(path!)).data;
      if (!existing) throw new Error("path not found");
      const items = [...(existing.items ?? [])]
        .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
        .flatMap((i) => (i.courseId && i.lessonId ? [{ courseId: i.courseId, lessonId: i.lessonId }] : []));
      return { title: existing.title ?? "", description: existing.description ?? null, items, ...(start === "edit" ? { pathId: path } : {}) };
    });
    // once per entry
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Screen title={t("ws.title")} scroll={false}>
      {failed ? (
        <ErrorState message={t("ws.createFailed")} onRetry={() => router.replace("/paths")} />
      ) : (
        <View className="flex-1 items-center justify-center gap-3">
          <ActivityIndicator color={colors.brand} />
          <Text className="font-sans-semibold text-sm text-fg-muted">{t("ws.creating")}</Text>
        </View>
      )}
    </Screen>
  );
}

function AiStart() {
  const { t } = useTranslation("paths");
  const insets = useSafeAreaInsets();
  return (
    <Screen title={t("ways.ai.title")} scroll={false}>
      <ChatView placement="learning_path" pageName={t("pageTitle")} keyboardOffset={insets.top + 48} bottomInset={insets.bottom} />
    </Screen>
  );
}

function TemplatePicker() {
  const { t } = useTranslation("paths");
  const { t: tm } = useTranslation("mAssistant");
  const templates = useFeaturedPaths();
  const { busy, failed, fromCourses } = useStartDraft();
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <Screen title={t("ways.template.title")} scroll={false}>
      <FlatList
        data={templates.data ?? []}
        keyExtractor={(tpl) => tpl.id}
        contentContainerClassName="gap-3 p-4 pb-10"
        ListHeaderComponent={<Text className="font-sans pb-1 text-sm text-fg-muted">{t("ways.template.text")}</Text>}
        ListEmptyComponent={templates.isPending ? <ListSkeleton rows={3} /> : templates.isError ? <ErrorState onRetry={() => void templates.refetch()} /> : <EmptyState lucide={Layers} title={tm("paths.noTemplates")} />}
        ListFooterComponent={failed ? <Text className="pt-2 text-center font-sans-semibold text-sm text-bad">{t("ws.createFailed")}</Text> : undefined}
        renderItem={({ item }) => (
          <View className="gap-3 rounded-xl bg-surface p-3.5">
            <View className="flex-row items-center gap-3">
              {item.courses[0]?.thumbnailUrl ? <Image source={{ uri: item.courses[0].thumbnailUrl }} contentFit="cover" className="aspect-[16/10] w-[88px] rounded-[11px] bg-soft" /> : <View className="aspect-[16/10] w-[88px] rounded-[11px] bg-soft" />}
              <View className="min-w-0 flex-1 gap-0.5">
                <Text numberOfLines={2} className="font-sans-extrabold text-[14.5px]">
                  {item.name}
                </Text>
                <Text className="font-sans-semibold text-xs text-fg-subtle">{t("empty.templateMeta", { courses: item.courses.length, months: item.estimatedMonths, hours: item.hoursPerWeek })}</Text>
              </View>
            </View>
            {item.description ? (
              <Text numberOfLines={3} className="font-sans text-sm text-fg-muted">
                {item.description}
              </Text>
            ) : null}
            <Button
              variant="tactile"
              label={t("empty.useTemplate")}
              loading={busy && picked === item.id}
              disabled={busy}
              onPress={() => {
                setPicked(item.id);
                void fromCourses(item.name, item.description ?? null, item.courses.map((c) => c.id), item.items);
              }}
            />
          </View>
        )}
      />
    </Screen>
  );
}

function CoursePicker() {
  const { t } = useTranslation("paths");
  const { t: tm } = useTranslation("mAssistant");
  const courses = useOwnedCourses();
  const { busy, failed, fromCourses } = useStartDraft();
  const [chosen, setChosen] = useState<string[]>([]);
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  return (
    <Screen title={t("ways.manual.title")} scroll={false}>
      <FlatList
        data={courses.data ?? []}
        keyExtractor={(e) => e.enrollmentId}
        contentContainerClassName="gap-2 p-4 pb-6"
        extraData={chosen}
        ListHeaderComponent={<Text className="font-sans pb-1 text-sm text-fg-muted">{tm("paths.pickCourses")}</Text>}
        ListEmptyComponent={courses.isPending ? <ListSkeleton rows={4} /> : courses.isError ? <ErrorState onRetry={() => void courses.refetch()} /> : <EmptyState lucide={BookOpen} title={tm("paths.noCourses")} />}
        renderItem={({ item }) => {
          const id = item.course.id!;
          const on = chosen.includes(id);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => toggle(id)}
              className={`min-h-16 flex-row items-center gap-3 rounded-xl border p-3 active:bg-soft ${on ? "border-brand bg-brand-subtle" : "border-line bg-surface"}`}
            >
              {item.course.images?.[0]?.imageUrl ? (
                <Image source={{ uri: item.course.images[0].imageUrl }} contentFit="cover" className="size-12 rounded-md bg-soft" />
              ) : (
                <View className="size-12 items-center justify-center rounded-md bg-soft">
                  <BookOpen size={22} color={colors.fgMuted} />
                </View>
              )}
              <Text numberOfLines={2} className="flex-1 font-sans-bold text-sm">
                {item.course.title}
              </Text>
              <View className={`size-6 items-center justify-center rounded-md border-2 ${on ? "border-brand bg-brand" : "border-line-strong"}`}>{on ? <Check size={14} color={colors.white} /> : null}</View>
            </Pressable>
          );
        }}
      />
      <View className="gap-2 border-t border-line bg-surface p-4">
        {failed ? <Text className="text-center font-sans-semibold text-sm text-bad">{t("ws.createFailed")}</Text> : null}
        <Button
          variant="tactile"
          label={tm("paths.continue", { count: chosen.length })}
          loading={busy}
          disabled={chosen.length === 0}
          onPress={() => void fromCourses(t("ws.untitled"), null, chosen)}
        />
      </View>
    </Screen>
  );
}
