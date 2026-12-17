import type { VideoTrack } from "expo-video";
import { Check } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";
import type { SubtitleTrackResponse } from "@/shared/types";
import { ListGroup, Sheet, Text, colors } from "@/shared/ui";
import { SPEEDS, type VideoMenu } from "./video-support";

function Option({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      className="min-h-12 flex-row items-center justify-between px-4 active:bg-soft"
    >
      <Text className={on ? "font-sans-bold text-brand" : "font-sans-semibold"}>{label}</Text>
      {on ? <Check size={20} color={colors.brand} /> : null}
    </Pressable>
  );
}

interface Props {
  menu: VideoMenu;
  onClose: () => void;
  speed: number;
  onSpeed: (value: number) => void;
  /** The capped height, null for automatic. */
  height: number | null;
  qualities: VideoTrack[];
  onQuality: (value: VideoTrack | null) => void;
  tracks: SubtitleTrackResponse[];
  subtitle: string | null;
  /** Whether a track is on: the "off" row is the chosen one when none is. */
  subtitleOn: boolean;
  onSubtitle: (language: string | null) => void;
}

/** The three pick-one sheets behind the control strip: speed, quality and subtitles. */
export function VideoMenus({ menu, onClose, speed, onSpeed, height, qualities, onQuality, tracks, subtitle, subtitleOn, onSubtitle }: Props) {
  const { t } = useTranslation("player");
  return (
    <>
      <Sheet open={menu === "speed"} onClose={onClose} title={t("video.speed")}>
        <ListGroup plain inset={14} end={14}>
          {SPEEDS.map((s) => (
            <Option key={s} label={`${s}x`} on={s === speed} onPress={() => onSpeed(s)} />
          ))}
        </ListGroup>
      </Sheet>
      <Sheet open={menu === "quality"} onClose={onClose} title={t("video.quality")}>
        <ListGroup plain inset={14} end={14}>
          <Option label={t("video.auto")} on={height === null} onPress={() => onQuality(null)} />
          {qualities.map((q) => (
            <Option key={q.id} label={`${q.size.height}p`} on={height === q.size.height} onPress={() => onQuality(q)} />
          ))}
        </ListGroup>
      </Sheet>
      <Sheet open={menu === "subtitles"} onClose={onClose} title={t("video.subtitles")}>
        <ListGroup plain inset={14} end={14}>
          <Option label={t("video.subtitlesOff")} on={!subtitleOn} onPress={() => onSubtitle(null)} />
          {tracks.map((s) => (
            <Option key={s.id ?? s.fileUrl} label={s.displayName || s.languageCode || ""} on={subtitle === s.languageCode} onPress={() => onSubtitle(s.languageCode ?? null)} />
          ))}
        </ListGroup>
      </Sheet>
    </>
  );
}
