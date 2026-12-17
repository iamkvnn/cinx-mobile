import * as WebBrowser from "expo-web-browser";
import { Code, ExternalLink } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { env } from "@/shared/config/env";
import { Button, Text, colors } from "@/shared/ui";

interface Props {
  courseId: string;
  lessonId: string;
  title: string;
}

/** Labs are done on the web (BR-MOB-06); the rest of the course stays usable. */
export function WebLessonCard({ courseId, lessonId, title }: Props) {
  const { t: m } = useTranslation("mLearn");
  const open = () => void WebBrowser.openBrowserAsync(`${env.webUrl}/learning/${courseId}?lessonId=${lessonId}`);
  return (
    <View className="items-center gap-2.5 rounded-xl bg-surface px-5 py-8">
      <View className="size-14 items-center justify-center rounded-xl bg-brand-subtle">
        <Code size={26} color={colors.brand} />
      </View>
      <Text className="text-center font-sans-extrabold text-2xl">{m("player.lab.title")}</Text>
      <Text className="text-center font-sans-semibold text-base">{title}</Text>
      <Text className="font-sans text-center text-sm text-fg-muted">{m("player.lab.text")}</Text>
      <Button variant="tactile" size="lg" icon={ExternalLink} label={m("player.openWeb")} onPress={open} className="self-stretch" />
    </View>
  );
}
