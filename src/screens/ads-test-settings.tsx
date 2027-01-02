import { useRef, useState } from "react";
import { Alert, Text } from "react-native";
import { openAdsTestSuite } from "../ads-test";
import { Button, useAppearance } from "./ui";

export function AdsTestSettings() {
  const { s } = useAppearance();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  function cancel() {
    pending.current = false;
  }

  async function launch() {
    setBusy(true);
    setFailed(false);
    try {
      await openAdsTestSuite();
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function confirm() {
    if (pending.current) return;
    pending.current = true;
    Alert.alert(
      "Buka uji iklan LevelPlay?",
      "Pilih hanya “Test ads”. Jangan pilih “Live ads”. Pengujian menggunakan internet dan dapat mengirim informasi perangkat ke Unity dan jaringan iklan. Iklan uji tidak membuka aset premium.",
      [
        { text: "Batal", style: "cancel", onPress: cancel },
        { text: "Lanjutkan", onPress: launch },
      ],
      { cancelable: true, onDismiss: cancel },
    );
  }

  return (
    <>
      <Button
        label={busy ? "Membuka LevelPlay…" : "Uji iklan LevelPlay"}
        disabled={busy}
        onPress={confirm}
      />
      {failed && (
        <Text accessibilityRole="alert" style={s.error}>
          Uji iklan tidak bisa dibuka. Periksa koneksi lalu coba lagi.
        </Text>
      )}
    </>
  );
}
