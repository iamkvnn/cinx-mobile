import { Check } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Text } from "@/shared/ui";
import type { DraftData } from "./draft-data";
import type { DraftActions } from "./use-draft-actions";

/** The pinned bar under an editable draft: what creating it will do, and the button that does it. */
export function DraftCommitBar({ data, actions }: { data: DraftData; actions: DraftActions }) {
  const { t } = useTranslation("paths");
  const insets = useSafeAreaInsets();
  const { action, edit, toBuy, empty } = data;
  const { committing, saving, title, commit } = actions;
  if (!action) return null;
  return (
    <View
      className="px-4 pt-2"
      style={{ paddingBottom: 12 + insets.bottom }}
    >
      <View className="flex-row items-center justify-between gap-3 rounded-[20px] bg-ink py-2.5 pl-4 pr-2.5">
        <Text
          numberOfLines={2}
          className="min-w-0 flex-1 font-sans-semibold text-xs leading-4 text-white/75"
        >
          {empty
            ? t("ws.commit.empty")
            : edit
              ? t("ws.commit.updateMeta")
              : toBuy > 0
                ? t("ws.kpis.buy", { count: toBuy })
                : t("ws.commit.createOwned")}
        </Text>
        <Button
          variant="pop"
          icon={Check}
          label={edit ? t("ws.commit.update") : t("ws.commit.create")}
          loading={committing}
          disabled={empty || saving || title !== null}
          onPress={() => void commit(action)}
        />
      </View>
    </View>
  
  );
}
