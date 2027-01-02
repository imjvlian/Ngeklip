import { mediaQueue, waitingForMedia } from "../media-queue";
import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { AppState, Text, View } from "react-native";
import { engine } from "../export-video";
import { Button, useAppearance } from "./ui";
export function ExportRecovery() {
  const { s } = useAppearance();
  const queued = useRef<symbol | null>(null);
  const [view, setView] = useState("");
  const [revision, reload] = useState(0);
  useFocusEffect(
    useCallback(() => {
      if (!engine?.interrupted) return;
      let active = true;
      let timer: ReturnType<typeof setTimeout>;
      let monitored = false;
      async function refresh() {
        if (queued.current) return;
        clearTimeout(timer);
        try {
          const status = await engine!.exportStatus();
          const interrupted =
            status.state === "idle" && (await engine!.interrupted());
          if (!active || AppState.currentState === "background") return;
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
        else clearTimeout(timer);
      });
      return () => {
        queued.current = null;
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
            Ekspor ulang dari awal dengan video dan pengaturan yang sama. Tautan
            video memerlukan koneksi internet.
          </Text>
          <Button
            active
            label="Ekspor ulang"
            onPress={async () => {
              if (!engine || queued.current) return;
              const token = Symbol();
              queued.current = token;
              setView("Menyiapkan ekspor…");
              let release: (() => void) | undefined;
              try {
                release = await mediaQueue.acquire(
                  () => queued.current === token,
                  () => setView(waitingForMedia),
                );
                if (!release || queued.current !== token) return;
                queued.current = null;
                await engine.retryExport();
                reload((n) => n + 1);
              } catch {
                queued.current = null;
                setView("Sumber tidak tersedia. Buka kembali proyek.");
              } finally {
                release?.();
              }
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
      {view === waitingForMedia && (
        <Button
          label="Batalkan antrean"
          onPress={() => {
            queued.current = null;
            reload((n) => n + 1);
          }}
        />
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
