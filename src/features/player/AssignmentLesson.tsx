import * as DocumentPicker from "expo-document-picker";
import * as WebBrowser from "expo-web-browser";
import { Clock, ExternalLink, FileText, RefreshCw, TriangleAlert, UploadCloud, X } from "lucide-react-native";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, TextInput, View } from "react-native";
import { AssignmentApi, LearningPresignedUrlApi } from "@/shared/api/endpoints/learning-api";
import type { AssignmentLessonResponse, AssignmentSubmissionResponse, AttachmentRequest } from "@/shared/types";
import { Button, ListGroup, ListItem, ProgressBar, Text, colors } from "@/shared/ui";
import { localeOf } from "@/shared/i18n";

interface Props {
  lessonId: string;
  assignment: AssignmentLessonResponse | null;
  submission: AssignmentSubmissionResponse | null;
  /** After a submit: locks and progress change (a submitted assignment counts as done for prerequisites). */
  onSubmitted: () => void;
}

// the server takes these five types, so the web's PDF-or-image filter and 10 MB limit carry over
const TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_BYTES = 10 * 1024 * 1024;

const size = (bytes?: number) => (!bytes ? "" : bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);
const open = (url?: string) => {
  if (url) void WebBrowser.openBrowserAsync(url);
};

interface Picked {
  uri: string;
  name: string;
  type: string;
  size: number;
}

/** PUT to the presigned URL (the same call and headers as the web), reporting progress. */
async function upload(file: Picked, onProgress: (percent: number) => void): Promise<AttachmentRequest> {
  const res = await LearningPresignedUrlApi.getPresignedUrl({ fileName: file.name, contentType: file.type });
  const url = res.data?.presignedUrl;
  const key = res.data?.fileKey;
  if (!url || !key) throw new Error(res.message || file.name);
  const blob = await (await fetch(file.uri)).blob();
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.setRequestHeader("x-amz-acl", "public-read");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(file.name)));
    xhr.onerror = () => reject(new Error(file.name));
    xhr.send(blob);
  });
  return { fileKey: key, fileName: file.name, fileType: file.type, fileSize: Math.max(file.size || blob.size, 1) };
}

/** The learner side of an assignment: the brief, then either the one submission with its grade, or the form (after the web's AssignmentLesson). */
export function AssignmentLesson({ lessonId, assignment, submission, onSubmitted }: Props) {
  const { t, i18n } = useTranslation("player");
  const { t: m } = useTranslation("mLearn");
  const [work, setWork] = useState<AssignmentSubmissionResponse | null>(submission);
  const [content, setContent] = useState("");
  const [files, setFiles] = useState<Picked[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [failed, setFailed] = useState(false);
  // files already stored are not sent again when a retry follows a failed submit
  const stored = useRef(new Map<string, AttachmentRequest>());

  const when = (iso?: string) => (iso ? new Date(iso).toLocaleString(localeOf(i18n.language), { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }) : "");

  async function pick() {
    const res = await DocumentPicker.getDocumentAsync({ type: TYPES, multiple: true, copyToCacheDirectory: true });
    if (res.canceled) return;
    const next = res.assets.map((a) => ({ uri: a.uri, name: a.name, type: a.mimeType ?? "", size: a.size ?? 0 }));
    const allowed = next.filter((f) => TYPES.includes(f.type));
    const fits = allowed.filter((f) => f.size <= MAX_BYTES);
    setMessage(allowed.length !== next.length ? t("assignment.onlyPdfImages") : fits.length !== allowed.length ? t("assignment.tooBig") : undefined);
    setFiles((current) => [...current, ...fits.filter((f) => !current.some((c) => c.uri === f.uri))]);
  }

  async function submit() {
    if (!content.trim() || !files.length || busy) return;
    setBusy(true);
    setFailed(false);
    setMessage(undefined);
    try {
      const attachments: AttachmentRequest[] = [];
      for (const f of files) {
        let done = stored.current.get(f.uri);
        if (!done) {
          done = await upload(f, (p) => setProgress((cur) => ({ ...cur, [f.uri]: p })));
          stored.current.set(f.uri, done);
        }
        attachments.push(done);
      }
      await AssignmentApi.submitAssignment(lessonId, { content: content.trim(), attachments });
      const fresh = await AssignmentApi.getAssignmentSubmission({ assignmentId: lessonId }).then((r) => r.data ?? null).catch(() => null);
      setWork(fresh ?? { assignmentId: lessonId, content: content.trim(), submissionTime: new Date().toISOString(), attachments: attachments.map((a) => ({ fileName: a.fileName, fileType: a.fileType, fileSize: a.fileSize })) });
      setFiles([]);
      onSubmitted();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const graded = typeof work?.score === "number";
  const passed = graded && (work?.score ?? 0) >= 5;

  return (
    <View className="gap-4">
      <View className="gap-2 rounded-xl bg-surface p-4">
        <Text className="font-sans-extrabold text-xs tracking-wide text-brand">{t("assignment.brief")}</Text>
        {assignment?.description ? <Text className="font-sans-medium text-base leading-normal text-fg-muted">{assignment.description}</Text> : null}
        <Text className="font-sans-semibold text-xs text-fg-subtle">{t("assignment.rules")}</Text>
      </View>

      {assignment?.attachments?.length ? (
        <ListGroup title={t("assignment.resources")} inset={52.5}>
          {assignment.attachments.map((a) => (
            <ListItem key={a.id || a.attachmentUrl} icon={FileText} label={a.fileName ?? ""} detail={size(a.fileSize)} trailing={<ExternalLink size={16} color={colors.brand} />} chevron={false} onPress={() => open(a.attachmentUrl)} />
          ))}
        </ListGroup>
      ) : null}

      {work ? (
        <View className="gap-3">
          <View className={`flex-row items-center gap-3 rounded-xl p-3.5 ${graded ? (passed ? "bg-ok-subtle" : "bg-bad-subtle") : "bg-warn-subtle"}`}>
            {graded ? (
              <View className={`size-16 items-center justify-center rounded-full ${passed ? "bg-pop" : "bg-bad-strong"}`}>
                <Text className={`font-sans-extrabold text-xl leading-6 ${passed ? "text-on-pop" : "text-white"}`}>{work.score}</Text>
                <Text className={`font-sans-bold text-xs ${passed ? "text-on-pop" : "text-white"}`}>/10</Text>
              </View>
            ) : (
              <Clock size={24} color={colors.warn} />
            )}
            <View className="min-w-0 flex-1">
              <Text className={`font-sans-extrabold text-base ${graded ? (passed ? "text-ok-strong" : "text-bad-strong") : "text-warn-strong"}`}>
                {graded ? t("assignment.graded", { result: passed ? t("assignment.pass") : t("assignment.fail") }) : t("assignment.waiting")}
              </Text>
              <Text className="font-sans-semibold text-xs text-fg-subtle">{t("assignment.submittedAt", { t: when(work.submissionTime) })}</Text>
              {graded && work.aiAssisted ? <Text className="font-sans-semibold text-xs text-fg-subtle">{t("assignment.aiAssisted")}</Text> : null}
            </View>
          </View>
          {work.feedback ? (
            <View className="gap-1 rounded-xl bg-surface p-4">
              <Text className="font-sans-extrabold text-sm">{t("assignment.feedback")}</Text>
              <Text className="font-sans-medium text-base leading-normal text-fg-muted">{work.feedback}</Text>
            </View>
          ) : null}
          {work.content ? (
            <View className="gap-1 rounded-xl bg-surface p-4">
              <Text className="font-sans-extrabold text-sm">{t("assignment.yours")}</Text>
              <Text className="font-sans-medium text-base leading-normal text-fg-muted">{work.content}</Text>
            </View>
          ) : null}
          {work.attachments?.length ? (
            <ListGroup inset={52.5}>
              {work.attachments.map((a, i) => (
                <ListItem key={a.id ?? i} icon={FileText} label={a.fileName ?? ""} detail={size(a.fileSize)} trailing={a.attachmentUrl ? <ExternalLink size={16} color={colors.brand} /> : undefined} chevron={false} onPress={a.attachmentUrl ? () => open(a.attachmentUrl) : undefined} />
              ))}
            </ListGroup>
          ) : null}
        </View>
      ) : (
        <View className="gap-3">
          <Text className="font-sans-extrabold text-base">{t("assignment.yours")}</Text>
          <View className="rounded-xl bg-surface p-3.5">
            <TextInput
              value={content}
              onChangeText={setContent}
              editable={!busy}
              placeholder={t("assignment.placeholder")}
              placeholderTextColor={colors.fgSubtle}
              accessibilityLabel={t("assignment.yours")}
              multiline
              textAlignVertical="top"
              className="min-h-24 p-0 font-sans text-base text-fg"
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={m("player.assignment.pick")}
            disabled={busy}
            onPress={() => void pick()}
            className={`min-h-16 flex-row items-center gap-3 rounded-xl border-[1.5px] border-dashed border-line-strong px-4 py-3 active:bg-soft ${busy ? "opacity-50" : ""}`}
          >
            <View className="size-10 items-center justify-center rounded-lg bg-brand-subtle">
              <UploadCloud size={20} color={colors.brand} />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="font-sans-bold text-base">{m("player.assignment.pick")}</Text>
              <Text className="font-sans-medium text-xs text-fg-subtle">{t("assignment.dropHint")}</Text>
            </View>
          </Pressable>

          {files.length ? (
            <ListGroup inset={52.5}>
              {files.map((f) => {
                const p = progress[f.uri];
                const sending = busy && p !== undefined && p < 100;
                return (
                  <View key={f.uri}>
                    <ListItem
                      icon={FileText}
                      label={f.name}
                      detail={sending ? t("assignment.uploading", { p }) : size(f.size)}
                      chevron={false}
                      trailing={
                        busy ? undefined : (
                          <Pressable accessibilityRole="button" accessibilityLabel={t("assignment.remove", { name: f.name })} hitSlop={10} onPress={() => setFiles((cur) => cur.filter((c) => c.uri !== f.uri))}>
                            <X size={18} color={colors.fgSubtle} />
                          </Pressable>
                        )
                      }
                    />
                    {busy && p !== undefined ? <ProgressBar value={p / 100} className="mx-4 mb-2 h-1" /> : null}
                  </View>
                );
              })}
            </ListGroup>
          ) : null}

          {message ? (
            <View className="flex-row items-center gap-2">
              <TriangleAlert size={16} color={colors.warn} />
              <Text accessibilityRole="alert" className="min-w-0 flex-1 font-sans-semibold text-sm text-warn-strong">{message}</Text>
            </View>
          ) : null}
          {failed ? (
            <View className="flex-row items-center gap-2 rounded-xl bg-bad-subtle p-3">
              <TriangleAlert size={18} color={colors.bad} />
              <Text accessibilityRole="alert" className="min-w-0 flex-1 font-sans-semibold text-sm text-bad-strong">{t("assignment.failed")}</Text>
            </View>
          ) : null}

          <Button
            variant="tactile"
            size="lg"
            icon={failed ? RefreshCw : undefined}
            label={failed ? m("player.assignment.retry") : t("assignment.submit")}
            loading={busy}
            disabled={!content.trim() || !files.length}
            onPress={() => void submit()}
          />
          <Text className="text-center font-sans-semibold text-xs text-fg-subtle">{t("assignment.needs")}</Text>
        </View>
      )}
    </View>
  );
}
