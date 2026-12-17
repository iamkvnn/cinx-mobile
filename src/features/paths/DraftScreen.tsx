import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Layers } from "lucide-react-native";
import { FlatList, Modal, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChatView } from "@/features/assistant/ChatView";
import { Button, EmptyState, ErrorState, ListSkeleton, Screen } from "@/shared/ui";
import { DraftCommitBar } from "./DraftCommitBar";
import { useDraftData } from "./draft-data";
import { DraftHeader } from "./DraftHeader";
import { DraftStageCard } from "./DraftStageCard";
import { useDraftActions } from "./use-draft-actions";

/** A path draft (an assistant pending action): review it, remove lessons, rename it, ask CozX to change it, then create the path. */
export function DraftScreen() {
  const { t } = useTranslation("paths");
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const data = useDraftData(sessionId);
  const { query, action, payload, editable, stages } = data;
  const actions = useDraftActions(sessionId, data);
  const [chat, setChat] = useState(false);

  function closeChat() {
    setChat(false);
    void query.refetch();
  }

  return (
    <Screen title={t("ws.title")} scroll={false}>
      {query.isError ? (
        <ErrorState
          message={t("ws.loadFailed")}
          onRetry={() => void query.refetch()}
        />
      ) : query.isPending ? (
        <View className="p-4">
          <ListSkeleton rows={3} />
        </View>
      ) : !action || !payload ? (
        <EmptyState
          lucide={Layers}
          title={t("ws.notFound")}
          action={
            <Button
              variant="secondary"
              label={t("ws.back")}
              onPress={() => router.replace("/paths")}
              className="mt-2"
            />
          }
        />
      ) : (
        <>
          <FlatList
            data={stages}
            keyExtractor={(stage, i) => `${stage.courseId}-${i}`}
            contentContainerClassName="gap-3 p-4 pb-6"
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={<DraftHeader data={data} actions={actions} onAskAi={() => setChat(true)} />}
            ListEmptyComponent={
              <EmptyState lucide={Layers} title={t("ws.emptyHint")} />
            }
            renderItem={({ item, index }) => <DraftStageCard item={item} index={index} data={data} actions={actions} />}
          />
          {editable ? <DraftCommitBar data={data} actions={actions} /> : null}
        </>
      )}
      <Modal
        visible={chat}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeChat}
      >
        <View className="flex-1 bg-surface" style={{ paddingTop: 0 }}>
          <ChatView
            placement="learning_path"
            pageName={payload?.title || t("pageTitle")}
            openSessionId={sessionId}
            onClose={closeChat}
            bottomInset={insets.bottom}
          />
        </View>
      </Modal>
    </Screen>
  );
}
