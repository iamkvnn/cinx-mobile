import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Clock, NotebookPen, Pencil, Play, Trash } from "lucide-react-native";
import { Pressable, TextInput, View } from "react-native";
import { LessonNoteApi } from "@/shared/api/endpoints/learning-api";
import type { LessonNote } from "@/shared/types";
import { Button, ErrorState, ListSkeleton, Segmented, SwipeRow, Text, colors, haptic, useUndoable } from "@/shared/ui";
import { playerKeys } from "./data";
import { clock } from "./model";
import { localeOf } from "@/shared/i18n";

interface Props {
  courseId: string;
  lessonId: string;
  isVideo: boolean;
  /** The video's current second when the note is saved. */
  position: () => number | null;
  onSeek?: (seconds: number) => void;
}

/** Notes on a lesson of any type (cinx-web LessonNotes): the composer card, "Bài này / Cả khoá", the notes; video notes keep the time and seek on tap. */
export function LessonNotes({ courseId, lessonId, isVideo, position, onSeek }: Props) {
  const { t, i18n } = useTranslation("player");
  const { t: m } = useTranslation("mLearn");
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<"lesson" | "course">("lesson");
  const [text, setText] = useState("");
  const [stamp, setStamp] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const undoable = useUndoable();
  // notes deleted and still on offer to undo: hidden at once, removed for real when the snackbar ends
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());

  const lessonNotes = useQuery({
    queryKey: [...playerKeys.notes(courseId), lessonId],
    queryFn: async ({ signal }) => (await LessonNoteApi.listByLesson(courseId, lessonId, { signal })).data ?? [],
  });
  const courseNotes = useQuery({
    queryKey: [...playerKeys.notes(courseId), "all"],
    queryFn: async ({ signal }) => (await LessonNoteApi.listByCourse(courseId, { signal })).data ?? [],
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: playerKeys.notes(courseId) });
  const active = scope === "lesson" ? lessonNotes : courseNotes;
  const lessonList = useMemo(() => (lessonNotes.data ?? []).filter((n) => !pending.has(n.id)), [lessonNotes.data, pending]);
  const courseList = useMemo(() => (courseNotes.data ?? []).filter((n) => !pending.has(n.id)), [courseNotes.data, pending]);
  const date = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(localeOf(i18n.language)) : "");

  const save = useMutation({
    mutationFn: () => LessonNoteApi.create(courseId, lessonId, { content: text.trim(), positionSeconds: isVideo ? stamp ?? position() : null }),
    onSuccess: async () => { haptic.success(); setText(""); setStamp(null); setFailed(false); await refresh(); },
    onError: () => setFailed(true),
  });
  const update = useMutation({
    mutationFn: (note: LessonNote) => LessonNoteApi.update(note.id, { content: editing!.text.trim(), positionSeconds: note.positionSeconds ?? null }),
    onSuccess: async () => { setEditing(null); setFailed(false); await refresh(); },
    onError: () => setFailed(true),
  });
  const setHidden = (id: string, hidden: boolean) =>
    setPending((current) => {
      const next = new Set(current);
      if (hidden) next.add(id);
      else next.delete(id);
      return next;
    });

  function remove(note: LessonNote) {
    undoable.run({
      message: t("notes.deleted"),
      apply: () => setHidden(note.id, true),
      revert: () => setHidden(note.id, false),
      commit: async () => {
        await LessonNoteApi.remove(note.id);
        await refresh();
        setHidden(note.id, false);
      },
    });
  }

  const notes = scope === "lesson" ? lessonList : courseList;
  return (
    <View className="gap-3">
      <View className="gap-2 rounded-md border-[1.5px] border-brand-subtle bg-surface p-3">
        {isVideo ? (
          <View className="h-6 flex-row items-center gap-1.5 self-start rounded-sm bg-ink px-2.5">
            <Clock size={12} color={colors.pop} strokeWidth={2.5} />
            <Text className="font-sans-extrabold text-xs text-white">{t("notes.at", { t: clock(stamp ?? position() ?? 0) })}</Text>
          </View>
        ) : null}
        <TextInput
          value={text}
          onChangeText={setText}
          onFocus={() => setStamp(isVideo ? position() : null)}
          placeholder={m("player.notes.placeholder")}
          accessibilityLabel={t("notes.inputLabel")}
          multiline
          className="min-h-12 p-0 font-sans text-base text-fg"
          placeholderTextColor={colors.fgSubtle}
          textAlignVertical="top"
        />
        <Button variant="tactile" size="sm" label={t("notes.save")} loading={save.isPending} disabled={!text.trim()} onPress={() => save.mutate()} className="self-end" />
      </View>
      {failed ? <Text className="font-sans text-sm text-bad">{t("notes.failed")}</Text> : null}

      <Segmented
        value={scope}
        onChange={setScope}
        accessibilityLabel={t("notes.scope")}
        options={[
          { value: "lesson", label: t("notes.lesson", { n: lessonList.length }) },
          { value: "course", label: t("notes.course", { n: courseList.length }) },
        ]}
      />

      {active.isPending ? (
        <ListSkeleton rows={2} />
      ) : active.isError ? (
        <ErrorState onRetry={() => void active.refetch()} />
      ) : notes.length === 0 ? (
        <View className="flex-row items-center gap-2 rounded-xl bg-surface p-4">
          <NotebookPen size={16} color={colors.fgSubtle} />
          <Text className="font-sans-semibold text-sm text-fg-subtle">{t("notes.empty")}</Text>
        </View>
      ) : (
        <View className="gap-2.5">
          {notes.map((note) => (
            <View key={note.id} className="overflow-hidden rounded-xl">
              <SwipeRow
                leading={[{ label: t("notes.edit"), icon: Pencil, tone: "brand", onAction: () => setEditing({ id: note.id, text: note.content }) }]}
                trailing={[{ label: t("notes.delete"), icon: Trash, tone: "danger", onAction: () => remove(note) }]}
              >
              <View className="bg-surface px-3 py-2.5">
              <View className="mb-1 flex-row items-center gap-2">
                {typeof note.positionSeconds === "number" && note.lessonId === lessonId ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("notes.seek", { t: clock(note.positionSeconds) })}
                    onPress={() => onSeek?.(note.positionSeconds!)}
                    className="h-6 flex-row items-center gap-1 rounded-sm bg-brand-subtle px-2"
                  >
                    <Play size={11} color={colors.brand} fill={colors.brand} />
                    <Text className="font-sans-extrabold text-xs text-brand">{clock(note.positionSeconds)}</Text>
                  </Pressable>
                ) : typeof note.positionSeconds === "number" ? (
                  <Text className="rounded-sm bg-soft px-2 py-0.5 font-sans-bold text-xs text-fg-subtle">{clock(note.positionSeconds)}</Text>
                ) : null}
                {note.lessonTitle && note.lessonId !== lessonId ? <Text numberOfLines={1} className="min-w-0 shrink font-sans-bold text-xs text-fg-subtle">{note.lessonTitle}</Text> : null}
                <Text className="font-sans-bold text-xs text-fg-subtle">· {date(note.createdAt)}</Text>
                <View className="ml-auto flex-row gap-0.5">
                  <Pressable accessibilityRole="button" accessibilityLabel={t("notes.edit")} hitSlop={8} onPress={() => setEditing({ id: note.id, text: note.content })} className="size-7 items-center justify-center rounded-sm active:bg-soft">
                    <Pencil size={14} color={colors.fgSubtle} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={t("notes.delete")} hitSlop={8} onPress={() => remove(note)} className="size-7 items-center justify-center rounded-sm active:bg-soft">
                    <Trash size={14} color={colors.fgSubtle} />
                  </Pressable>
                </View>
              </View>
              {editing?.id === note.id ? (
                <View className="gap-2">
                  <TextInput
                    value={editing.text}
                    onChangeText={(v) => setEditing({ id: note.id, text: v })}
                    accessibilityLabel={t("notes.inputLabel")}
                    multiline
                    autoFocus
                    className="min-h-16 rounded-sm border-[1.5px] border-line-strong bg-canvas p-2 font-sans text-base text-fg"
                    textAlignVertical="top"
                  />
                  <View className="flex-row justify-end gap-2">
                    <Button variant="ghost" size="sm" label={t("notes.cancel")} onPress={() => setEditing(null)} />
                    <Button variant="primary" size="sm" label={t("notes.update")} loading={update.isPending} disabled={!editing.text.trim()} onPress={() => update.mutate(note)} />
                  </View>
                </View>
              ) : (
                <Text className="font-sans text-base leading-normal">{note.content}</Text>
              )}
              </View>
              </SwipeRow>
            </View>
          ))}
        </View>
      )}
      <Text className="font-sans-semibold text-xs text-fg-subtle">{t("notes.hint")}</Text>
    </View>
  );
}
