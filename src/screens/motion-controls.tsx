import { useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { demo, localSource } from "../clip";
import { engine } from "../export-video";
import { sourceRange, activeCamera, cameraPlan, type Camera } from "../camera";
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
  const current = useRef(apply);
  current.current = apply;
  useEffect(() => {
    setMessage("");
    setBusy(false);
    setImage("");
    return () => {
      epoch.current++;
    };
  }, [start, end, uri, fit]);
  const reason = !engine?.analyzeMotion
    ? "Gunakan APK Ngeklip terbaru untuk menganalisis gerakan."
    : uri !== demo && !localSource.safeParse(uri).success
      ? "Analisis tersedia untuk video lokal dan Senja."
      : end - start > 30000
        ? "Pangkas rentang sumber menjadi maksimal 30 detik untuk analisis gerakan."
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
              ? (camera.mode === "track" ? "Pelacakan" : "Stabilisasi") +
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
