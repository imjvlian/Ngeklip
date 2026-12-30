import { requireOptionalNativeModule } from "expo";
import { useEffect, useRef, useState } from "react";
import { AppState, Modal, PermissionsAndroid, Text, View } from "react-native";
import type { Track } from "../audio";
import { deleteAudio, importRecording } from "../audio-files";
import { clock } from "../clip";
import { Button, useAppearance } from "./ui";

const native = requireOptionalNativeModule<{
  startVoice?: (id: string) => Promise<void>;
  finishVoice?: (id: string, save: boolean) => Promise<string>;
}>("NativeVideo");

type Props = {
  disabled: boolean;
  onRecorded: (track: Track) => void;
  onBusy: (busy: boolean) => void;
};

export function VoiceRecorder({ disabled, onRecorded, onBusy }: Props) {
  const { s } = useAppearance();
  const [error, setError] = useState("");
  const [started, setStarted] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [working, setWorking] = useState(false);
  const session = useRef<string | null>(null);
  const finishing = useRef(false);
  useEffect(() => {
    return () => {
      const id = session.current;
      session.current = null;
      if (id) void native?.finishVoice?.(id, false).catch(() => {});
    };
  }, []);
  useEffect(() => {
    if (!started) return;
    const timer = setInterval(() => setElapsed(Date.now() - started), 200);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") void finish(false, true);
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [started]);

  function reset(id: string, message = "") {
    if (session.current !== id) return;
    session.current = null;
    setStarted(0);
    setElapsed(0);
    setWorking(false);
    setError(message);
    onBusy(false);
  }

  async function start() {
    if (!native?.startVoice || disabled || session.current) return;
    const id = Date.now() + "-" + Math.random().toString(36).slice(2);
    session.current = id;
    finishing.current = false;
    setError("");
    setWorking(true);
    onBusy(true);
    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      );
      if (session.current !== id) return;
      if (result !== PermissionsAndroid.RESULTS.GRANTED) {
        reset(
          id,
          "Izinkan mikrofon di pengaturan aplikasi untuk merekam narasi.",
        );
        return;
      }
      await native.startVoice(id);
      if (session.current !== id || AppState.currentState === "background") {
        await native.finishVoice?.(id, false);
        reset(id, "Rekaman dibatalkan karena aplikasi ditinggalkan.");
        return;
      }
      setWorking(false);
      setStarted(Date.now());
    } catch {
      reset(id, "Mikrofon tidak tersedia. Periksa izin dan ruang penyimpanan.");
    }
  }

  async function finish(save: boolean, interrupted = false) {
    const id = session.current;
    if (!id || finishing.current) return;
    finishing.current = true;
    setWorking(true);
    try {
      const uri = await native?.finishVoice?.(id, save);
      if (save) {
        if (!uri) throw new Error();
        const track = await importRecording(uri);
        if (session.current === id) onRecorded(track);
        else deleteAudio(track.uri);
      }
      reset(
        id,
        interrupted ? "Rekaman dibatalkan karena aplikasi ditinggalkan." : "",
      );
    } catch {
      reset(id, "Rekaman terputus atau terlalu singkat. Silakan rekam ulang.");
    }
  }

  if (!native?.startVoice || !native.finishVoice) {
    return (
      <Text style={s.hint}>Perbarui APK Ngeklip untuk merekam narasi.</Text>
    );
  }
  return (
    <>
      <Button
        icon="mic-outline"
        label="Rekam narasi"
        disabled={disabled || working || !!started}
        onPress={start}
      />
      {!!error && <Text style={s.error}>{error}</Text>}
      <Modal
        visible={!!started}
        transparent
        onRequestClose={() => finish(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            backgroundColor: "#0009",
            padding: 20,
          }}
        >
          <View style={s.card}>
            <Text style={s.label}>
              {working ? "Memproses narasi…" : "Sedang merekam narasi"}
            </Text>
            <Text style={[s.title, { fontVariant: ["tabular-nums"] }]}>
              {clock(elapsed).slice(0, -2)}
            </Text>
            <Text style={s.hint}>
              Narasi dimulai di posisi kursor. Beralih aplikasi akan membatalkan
              rekaman.
            </Text>
            <View style={[s.row, { flexWrap: "wrap" }]}>
              <Button
                label="Batal"
                disabled={working}
                onPress={() => finish(false)}
              />
              <Button
                label="Selesai"
                icon="stop"
                active
                disabled={working || elapsed < 500}
                onPress={() => finish(true)}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
