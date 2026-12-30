import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { AppState, Text, View } from "react-native";
import { engine } from "../export-video";
import { Button, useAppearance } from "./ui";
export function ExportRecovery() {
  const { s } = useAppearance();
  const [view, setView] = useState("");
  const [revision, reload] = useState(0);
  useFocusEffect(
    useCallback(() => {
      if (!engine?.interrupted) return;
      let active = true;
      let timer: ReturnType<typeof setTimeout>;
      let monitored = false;
      async function refresh() {
        clearTimeout(timer);
        try {
          const status = await engine!.exportStatus();
          const interrupted =
            status.state === "idle" && (await engine!.interrupted());
          if (!active) return;
          if (interrupted) setView("interrupted");
          else if (status.state === "running") {
            monitored = true;
            setView("Ekspor · " + Math.round(status.progress * 100) + "%");
            timer = setTimeout(refresh, 1000);
          } else if (monitored)
            setView(
              status.state === "done"
                ? "Video tersimpan di galeri"
                : status.state === "cancelled"
                  ? "Ekspor dibatalkan"
                  : (status.error ?? "Ekspor terhenti"),
            );
          else setView("");
        } catch {
          if (active) setView("Status ekspor belum tersedia.");
        }
      }
      void refresh();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") void refresh();
      });
      return () => {
        active = false;
        clearTimeout(timer);
        subscription.remove();
      };
    }, [revision]),
  );
  if (!view) return null;
  const retry = view === "interrupted";
  const running = view.startsWith("Ekspor ·");
  return (
    <View style={s.card}>
      <Text style={s.label}>{retry ? "Ekspor sebelumnya terhenti" : view}</Text>
      {retry && (
        <>
          <Text style={s.hint}>
            Render ulang dari awal dengan sumber dan pengaturan yang sama.
            Tautan video memerlukan koneksi internet.
          </Text>
          <Button
            active
            label="Ekspor ulang"
            onPress={() => {
              setView("Menyiapkan ekspor…");
              engine
                ?.retryExport()
                .then(() => reload((n) => n + 1))
                .catch(() =>
                  setView("Sumber tidak tersedia. Buka kembali proyek."),
                );
            }}
          />
          <Button
            label="Abaikan"
            onPress={() =>
              engine
                ?.discardExport()
                .then(() => setView(""))
                .catch(() => reload((n) => n + 1))
            }
          />
        </>
      )}
      {running && (
        <Button
          label="Batalkan ekspor"
          onPress={() =>
            engine?.cancelExport().catch(() => reload((n) => n + 1))
          }
        />
      )}
    </View>
  );
}
