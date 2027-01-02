import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState, useRef } from "react";
import { AppState, Text } from "react-native";
import { silentPreview, previewMemory } from "../preview-player";
import { profiles, recommendProfile, type PlaybackSample } from "../setup";
import { usePreferences } from "../preferences-store";
import { Button, useAppearance } from "./ui";

function Probe({ finish }: { finish: (sample?: PlaybackSample) => void }) {
  const { s, colors } = useAppearance();
  const [start] = useState(() => performance.now());
  const frame = useRef<number | undefined>(undefined);
  const [phase, setPhase] = useState("Membuka video Senja…");
  const player = useVideoPlayer(require("../../assets/senja.mp4"), (p) =>
    silentPreview(p, "probe"),
  );
  useEffect(() => {
    let active = true,
      firstTime = 0,
      seekStart = 0,
      mediaTime = 0;
    function done(sample?: PlaybackSample) {
      if (active) {
        active = false;
        finish(sample);
      }
    }
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") done();
    });
    const interval = setInterval(() => {
      if (!active) return;
      const now = performance.now();
      if (now - start > 8500 || player.status === "error") {
        done();
        return;
      }
      if (frame.current === undefined) return;
      const t = player.currentTime;
      if (!firstTime) {
        firstTime = now;
        mediaTime = t;
        setPhase("Mengukur kelancaran pemutaran…");
        return;
      }
      if (!seekStart && now - firstTime >= 2400) {
        const playbackRatio = ((t - mediaTime) * 1000) / (now - firstTime);
        seekStart = now;
        mediaTime = playbackRatio;
        setPhase("Memeriksa respons saat video digeser…");
        player.currentTime = 6;
      } else if (seekStart && t >= 6.15) {
        done({
          firstFrameMs: frame.current - start,
          playbackRatio: mediaTime,
          seekMs: Math.max(0, now - seekStart - 150),
        });
      }
    }, 50);
    player.play();
    return () => {
      active = false;
      clearInterval(interval);
      sub.remove();
    };
  }, [player, finish, start]);
  return (
    <>
      <VideoView
        player={player}
        nativeControls={false}
        surfaceType="textureView"
        contentFit="cover"
        onFirstFrameRender={() => {
          frame.current ??= performance.now();
        }}
        style={{
          width: "100%",
          height: 132,
          borderRadius: 14,
          backgroundColor: colors.button,
        }}
      />
      <Text style={s.label} accessibilityLiveRegion="polite">
        {phase}
      </Text>
      <Text style={s.hint}>
        Kami memutar video contoh untuk memilih pengaturan yang sesuai. Tidak
        ada video yang dikirim atau disimpan.
      </Text>
    </>
  );
}

export function DeviceCheck({ next }: { next: () => void }) {
  const { s, colors } = useAppearance();
  const [memory] = useState(() => previewMemory());
  const [result, setResult] = useState<PlaybackSample | undefined | null>(null);
  const save = usePreferences((state) => state.save);
  if (result === null)
    return (
      <>
        <Probe finish={setResult} />
        <Button label="Lewati pemeriksaan" onPress={next} />
      </>
    );
  const profile = profiles[recommendProfile(memory, result)];
  return (
    <>
      <Text style={[s.section, { color: colors.accent }]}>
        {profile.preview} · {profile.resolution} · 30 fps
      </Text>
      <Text style={s.hint}>
        {result
          ? (result.playbackRatio >= 0.85
              ? "Video diputar dengan lancar."
              : "Video sempat tersendat.") +
            " Gambar pertama muncul dalam " +
            (result.firstFrameMs / 1000).toFixed(2).replace(".", ",") +
            " detik. Saat digeser, video kembali berjalan dalam sekitar " +
            (result.seekMs / 1000).toFixed(2).replace(".", ",") +
            " detik."
          : "Uji pemutaran belum selesai. " +
            (memory
              ? "Saran ini hanya berdasarkan memori HP."
              : "Gunakan pengaturan awal atau coba lagi.")}
      </Text>
      <Text style={s.label}>
        {profile.preview === "Hemat"
          ? "Pratinjau 360p mengurangi beban HP."
          : "Ngeklip akan menyesuaikan kualitas pratinjau agar proses edit tetap lancar."}{" "}
        Kamu bisa mengubah kualitas video kapan saja di Pengaturan.
      </Text>
      <Button
        active
        label="Pakai rekomendasi"
        onPress={() => {
          if (save(profile)) next();
        }}
      />
      <Button label="Pertahankan pengaturan saya" onPress={next} />
      <Button label="Uji ulang" onPress={() => setResult(null)} />
    </>
  );
}
