import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import type { VODReference } from "../vod";
import { youtubeEmbed } from "../youtube-embed";
import { usePreviewVisible } from "./use-preview-visible";
import { Button, useAppearance } from "./ui";

export function CandidateVideo({
  video,
  start,
  end,
}: {
  video: VODReference;
  start: number;
  end: number;
}) {
  const visible = usePreviewVisible();
  const { s } = useAppearance();
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const { uri, watch } = youtubeEmbed(video, start, end);
  if (!visible) return null;
  return (
    <View style={{ gap: 8 }}>
      {failed ? (
        <Text style={s.error}>
          Pratinjau belum bisa dimuat. Periksa koneksi atau buka di YouTube.
        </Text>
      ) : (
        <WebView
          key={uri + attempt}
          source={{
            uri,
            headers: { Referer: "https://com.imjvlian.ngeklip/" },
          }}
          containerStyle={{
            height: 210,
            flex: 0,
            borderRadius: 12,
            overflow: "hidden",
          }}
          style={{ backgroundColor: "#000" }}
          mediaPlaybackRequiresUserAction={false}
          allowFileAccess={false}
          thirdPartyCookiesEnabled={false}
          onShouldStartLoadWithRequest={(req) =>
            req.url === uri || req.url === "about:blank"
          }
          onOpenWindow={(): void =>
            void Linking.openURL(watch).catch(() => fail(true))
          }
          onError={() => fail(true)}
          onRenderProcessGone={() => fail(true)}
        />
      )}
      <Text style={s.hint}>
        Waktu pratinjau dibulatkan ke detik. Impor mengikuti rentang pilihanmu.
      </Text>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <Button
          label={failed ? "Coba lagi" : "Putar ulang"}
          onPress={() => {
            fail(false);
            retry((v) => v + 1);
          }}
        />
        <Button
          label="Buka di YouTube"
          onPress={() => void Linking.openURL(watch).catch(() => fail(true))}
        />
      </View>
    </View>
  );
}
