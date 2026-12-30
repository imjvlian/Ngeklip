import { useRef, useState } from "react";
import { Alert, Text } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { clipInsert } from "../auto-clip";
import type { ProjectDocument } from "../clip";
import type { Moment } from "../moments";
import { Button, useAppearance } from "./ui";

export function CreateClips({
  doc,
  items,
  pause,
}: {
  doc: ProjectDocument;
  items: Moment[];
  pause: () => void;
}) {
  const db = useSQLiteContext();
  const { s } = useAppearance();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const marked = items.filter((m) => m.saved);
  async function save(selection: Moment[]) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const { sql, params } = clipInsert(doc, selection, Date.now());
      const result = await db.runAsync(sql, params);
      Alert.alert(
        "Klip tersimpan",
        result.changes +
          " proyek baru tersedia di tab Proyek. Buka dari sana untuk mengedit atau mengekspor.",
      );
    } catch (e) {
      Alert.alert(
        "Klip belum dibuat",
        e instanceof RangeError && e.message === "subtitles"
          ? "Waktu subtitle berubah. Buat ulang atau hapus subtitle di proyek ini terlebih dahulu."
          : "Periksa rentang video dan ruang penyimpanan. Proyek sumber tetap utuh.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function confirm(selection: Moment[]) {
    pause();
    Alert.alert(
      "Buat " + selection.length + " proyek klip?",
      "Setiap momen menjadi proyek terpisah yang memakai media sumber yang sama. Proyek ini tetap utuh.\n\n" +
        selection.map((m) => "• " + m.hook).join("\n"),
      [
        { text: "Batal", style: "cancel" },
        { text: "Buat proyek", onPress: () => void save(selection) },
      ],
    );
  }
  return (
    <>
      <Text style={s.hint}>
        Tandai momen untuk membuat klip yang bisa diedit. Media tetap di
        perangkat.
      </Text>
      <Button
        label={
          busy ? "Menyimpan…" : "Buat klip ditandai (" + marked.length + ")"
        }
        icon="cut-outline"
        active
        disabled={!marked.length || busy}
        onPress={() => confirm(marked)}
      />
      {marked.length !== items.length && (
        <Button
          label={"Buat semua klip (" + items.length + ")"}
          disabled={busy}
          onPress={() => confirm(items)}
        />
      )}
    </>
  );
}
