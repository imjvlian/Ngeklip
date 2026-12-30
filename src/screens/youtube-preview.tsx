import { useEvent } from "expo";
import { File, Paths } from "expo-file-system";
import { useVideoPlayer, VideoView } from "expo-video";
import { ActivityIndicator, Text, View } from "react-native";
import { bufferFor } from "../preferences";
import { localFile } from "../gallery";
import { PreviewFiles } from "../youtube-preview-files";
import { useAppearance } from "./ui";

export function removeClip(uri: string) {
  const file = localFile(uri);
  if (file.exists) file.delete();
}

export function previewFiles() {
  return new PreviewFiles<File>(
    localFile,
    (name) => new File(Paths.cache, "preview-" + name),
    removeClip,
  );
}
export function CandidateVideo({ uri }: { uri: string }) {
  const { s, colors } = useAppearance();
  const player = useVideoPlayer(uri, (p) => {
    p.bufferOptions = {
      ...bufferFor("Hemat"),
      maxBufferBytes: 4 * 1024 * 1024,
    };
    p.play();
  });
  const { status } = useEvent(player, "statusChange", {
    status: player.status,
  });
  return (
    <View style={{ gap: 8 }}>
      <VideoView
        player={player}
        nativeControls
        contentFit="contain"
        surfaceType="textureView"
        style={{
          width: "100%",
          aspectRatio: 16 / 9,
          backgroundColor: "#000",
          borderRadius: 12,
        }}
      />
      {status === "loading" && <ActivityIndicator color={colors.accent} />}
      {status === "error" && (
        <Text style={s.error}>
          Pratinjau tidak dapat diputar di perangkat ini.
        </Text>
      )}
    </View>
  );
}
