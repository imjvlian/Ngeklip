import { useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { demo, localSource } from "../clip";
import { engine } from "../export-video";
import { sourceRange, activeCamera, cameraPlan, type Camera } from "../camera";
import { reframeSpeaker } from "../speaker";
import {
  firstFrame,
  measureMotion,
  type MotionSource,
} from "../motion-analysis";
import { Button, useAppearance } from "./ui";

type Props = {
  source: MotionSource & {
    camera?: Camera;
    segments?: { start: number; end: number }[];
  };
  pause: () => void;
  apply: (camera?: Camera) => void;
};

export function MotionControls({ source, pause, apply }: Props) {
  const { s, colors } = useAppearance();
  const { height, width } = useWindowDimensions();
  const size = Math.min(width - 40, ((height - 230) * 9) / 16, 270);
  const { start, end } = sourceRange(source);
  const { uri, fit, camera } = source;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [image, setImage] = useState("");
  const [target, setTarget] = useState({ x: 0.5, y: 0.5 });
  const epoch = useRef(0);
  const scanning = useRef("");
  const [speakerBusy, setSpeakerBusy] = useState(false);
  function stop() {
    if (!scanning.current) return;
    void engine?.stopSpeakers?.(scanning.current).catch(() => {});
    scanning.current = "";
    epoch.current++;
  }
  const current = useRef(apply);
  current.current = apply;
  useEffect(() => {
    setMessage("");
    setBusy(false);
    setSpeakerBusy(false);
    setImage("");
    return () => {
      stop();
      epoch.current++;
    };
  }, [start, end, uri, fit]);
  const speakerReason =
    Platform.OS !== "android" ||
    Number(Platform.Version) < 27 ||
    !engine?.scanSpeakers
      ? "Fitur ini memerlukan Ngeklip terbaru dan Android 8.1 atau lebih baru."
      : !localSource.safeParse(uri).success
        ? "Gunakan MP4 lokal dari galeri atau unduhan."
        : end - start > 120000 || end - start < 500
          ? "Pilih rentang sumber 0,5–120 detik."
          : "";
  async function reframe() {
    if (!engine?.scanSpeakers || busy || speakerReason) return;
    const token = ++epoch.current;
    scanning.current = Date.now() + "-" + token;
    pause();
    setBusy(true);
    setSpeakerBusy(true);
    setMessage("");
    try {
      const scan = await engine.scanSpeakers(uri, start, end, scanning.current);
      if (epoch.current !== token) return;
      const path = reframeSpeaker({ start, end, fit }, scan);
      if (path) current.current(path);
      else
        setMessage(
          "Wajah kurang jelas. Pilih bagian lain atau gunakan Lacak titik.",
        );
    } catch {
      if (epoch.current === token)
        setMessage(
          "Auto Reframe gagal memindai video. Coba lagi atau gunakan Lacak titik.",
        );
    } finally {
      if (epoch.current === token) {
        scanning.current = "";
        setBusy(false);
        setSpeakerBusy(false);
      }
    }
  }
  const reason = !engine?.analyzeMotion
    ? "Perbarui Ngeklip untuk menganalisis gerakan."
    : uri !== demo && !localSource.safeParse(uri).success
      ? "Analisis tersedia untuk video lokal dan Senja."
      : end - start > 30000
        ? "Lacak titik dan Stabilkan memerlukan rentang sumber maksimal 30 detik."
        : end - start < 200
          ? "Pilih rentang minimal 0,2 detik."
          : "";
  async function run(mode: "frame" | "track" | "steady") {
    if (busy || reason) return;
    const token = ++epoch.current;
    pause();
    setMessage("");
    setBusy(true);
    setImage("");
    const input = { uri, start, end, fit };
    try {
      if (mode === "frame") {
        const preview = await firstFrame(input);
        if (epoch.current !== token) return;
        setTarget({ x: camera?.x ?? 0.5, y: camera?.y ?? 0.5 });
        setImage(preview);
      } else {
        const result = await measureMotion(input, mode, target.x, target.y);
        if (epoch.current !== token) return;
        if (mode === "track" && result.lost === result.points.length) {
          setMessage(
            "Titik tidak terbaca. Pilih detail dengan tepi yang jelas.",
          );
          return;
        }
        current.current(result);
      }
    } catch {
      if (epoch.current === token)
        setMessage(
          "Gerakan tidak terbaca. Coba rentang lain atau video lokal lain.",
        );
    } finally {
      if (epoch.current === token) setBusy(false);
    }
  }
  const plan = cameraPlan(activeCamera(source));
  return (
    <>
      <Text style={s.label}>Gerakan kamera</Text>
      <Button
        label={speakerBusy ? "Batalkan deteksi" : "Auto Reframe · Pembicara"}
        icon={speakerBusy ? "stop-circle-outline" : "people-outline"}
        disabled={!!speakerReason || (busy && !speakerBusy)}
        active={camera?.mode === "speaker" && !!plan}
        onPress={
          speakerBusy
            ? () => {
                stop();
                setSpeakerBusy(false);
                setBusy(false);
              }
            : reframe
        }
      />
      <Text style={s.hint}>
        {speakerReason ||
          "Mengikuti wajah berdasarkan perkiraan gerak mulut di perangkat. Tanpa audio. Periksa hasil saat ada beberapa orang."}
      </Text>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <Button
          label="Lacak titik"
          icon="locate-outline"
          active={camera?.mode === "track" && !!plan}
          disabled={busy || !!reason}
          onPress={() => run("frame")}
        />
        <Button
          label="Stabilkan"
          icon="videocam-outline"
          active={camera?.mode === "steady" && !!plan}
          disabled={busy || !!reason}
          onPress={() => run("steady")}
        />
      </View>
      <Text style={s.hint}>
        {reason ||
          "Pilih satu efek. Pelacakan menahan detail di tempatnya. Stabilisasi mengurangi guncangan horizontal dan vertikal. Tepi video akan dipangkas otomatis."}
      </Text>
      {busy && <Text style={s.hint}>Menganalisis video di perangkat…</Text>}
      {!!message && <Text style={s.error}>{message}</Text>}
      {camera && (
        <>
          <Text style={s.hint}>
            {plan
              ? (camera.mode === "speaker"
                  ? "Pembicara"
                  : camera.mode === "track"
                    ? "Pelacakan"
                    : "Stabilisasi") +
                " · Zoom " +
                plan.zoom.toFixed(2) +
                "×" +
                (camera.lost
                  ? " · Titik hilang di " +
                    camera.lost +
                    " dari " +
                    camera.points.length +
                    " sampel."
                  : "")
              : "Rentang atau bingkai berubah. Analisis ulang untuk mengaktifkan efek."}
          </Text>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {[0.5, 0.75, 1].map((strength) => (
              <Button
                key={strength}
                label={strength * 100 + "%"}
                disabled={busy}
                active={camera.strength === strength}
                onPress={() => apply({ ...camera, strength })}
              />
            ))}
            <Button
              label="Hapus efek"
              disabled={busy}
              onPress={() => apply()}
            />
          </View>
        </>
      )}
      <Modal
        visible={!!image}
        animationType="fade"
        onRequestClose={() => setImage("")}
      >
        <View
          style={[
            s.page,
            {
              justifyContent: "center",
              alignItems: "center",
              padding: 16,
              gap: 14,
            },
          ]}
        >
          <Text style={s.title}>Titik pelacakan</Text>
          <Text style={s.hint}>
            Ketuk detail yang kontras pada bingkai pertama, misalnya sudut
            objek. Hindari bidang polos.
          </Text>
          <Pressable
            accessibilityLabel="Pilih titik pada video"
            style={{
              width: size,
              height: (size * 16) / 9,
              backgroundColor: "#000",
            }}
            onPress={(e) =>
              setTarget({
                x: Math.min(1, Math.max(0, e.nativeEvent.locationX / size)),
                y: Math.min(
                  1,
                  Math.max(0, e.nativeEvent.locationY / ((size * 16) / 9)),
                ),
              })
            }
          >
            {!!image && (
              <Image
                pointerEvents="none"
                source={{ uri: image }}
                style={{ width: "100%", height: "100%" }}
              />
            )}
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: size * target.x - 15,
                top: ((size * 16) / 9) * target.y - 15,
                width: 30,
                height: 30,
                borderRadius: 15,
                borderWidth: 3,
                borderColor: colors.accent,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: "white",
                }}
              />
            </View>
          </Pressable>
          <View style={s.row}>
            <Button label="Batal" onPress={() => setImage("")} />
            <Button label="Mulai lacak" active onPress={() => run("track")} />
          </View>
        </View>
      </Modal>
    </>
  );
}
