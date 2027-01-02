import { requireOptionalNativeModule } from "expo";
import { File } from "expo-file-system";
import { useSQLiteContext } from "expo-sqlite";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { contentRoot } from "../content-store";
import { readManifest } from "../catalog-client";
import { extensions, parseVisual, type VisualItem } from "../visual-catalog";
import { savedTemplateSchema } from "../edit-template";
import { createTemplate } from "../database/templates";
import { renderAsset } from "../asset-library";
import { Button, useAppearance } from "./ui";
import type { ImageLoader } from "./creator-library";

const native = requireOptionalNativeModule<{
  catalogVisual?: (
    root: string,
    sha: string,
    bytes: number,
    ext: string,
  ) => Promise<string>;
}>("NativeVideo");
export function OnlineAssets(
  props:
    | { type: "template" }
    | {
        type: "gif" | "sticker";
        add: (loader: ImageLoader) => void;
        disabled: boolean;
      },
) {
  const db = useSQLiteContext();
  const { s } = useAppearance();
  const [items, setItems] = useState<VisualItem[]>([]);
  const [limit, setLimit] = useState(6);
  const [message, notify] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  if (!native?.catalogVisual) return null;
  const disabled = busy || (props.type !== "template" && props.disabled);
  async function load() {
    const task = new AbortController();
    active.current = task;
    const timer = setTimeout(() => task.abort(), 15000);
    setBusy(true);
    notify("");
    setItems([]);
    setLimit(6);
    try {
      const raw = await readManifest(contentRoot + "visual.json", task.signal);
      const next = parseVisual(raw).items.filter((i) => i.type === props.type);
      if (task.signal.aborted) return;
      setItems(next);
      if (!next.length) notify("Belum ada pilihan baru.");
    } catch {
      notify("Katalog belum tersedia. Coba lagi nanti.");
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }
  async function choose(item: VisualItem) {
    const task = new AbortController();
    active.current = task;
    setBusy(true);
    notify("");
    try {
      const uri = await native!.catalogVisual!(
        contentRoot,
        item.sha256,
        item.bytes,
        extensions[item.type],
      );
      if (task.signal.aborted) return;
      if (props.type === "template") {
        const data = savedTemplateSchema.parse(
          JSON.parse(await new File(uri).text()),
        );
        if (task.signal.aborted) return;
        const result = await db.runAsync(
          createTemplate,
          JSON.stringify(data),
          Date.now(),
        );
        if (!task.signal.aborted)
          router.push({
            pathname: "/template",
            params: { id: "mine-" + result.lastInsertRowId },
          });
      } else {
        const kind = props.type === "gif" ? "gif" : "png";
        props.add(() => renderAsset(kind, uri));
      }
    } catch {
      notify(
        "Aset belum dapat digunakan. Periksa koneksi dan ruang penyimpanan.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <Button
        icon="cloud-download-outline"
        disabled={disabled}
        label={
          busy
            ? "Memuat…"
            : props.type === "template"
              ? "Cari template daring"
              : props.type === "gif"
                ? "Cari GIF daring"
                : "Cari stiker daring"
        }
        onPress={() => void load()}
      />
      {!!message && <Text style={s.hint}>{message}</Text>}
      {items.slice(0, limit).map((item) => (
        <View key={item.id}>
          <Text style={s.hint}>
            {item.category} · {item.creator}
          </Text>
          <Button
            disabled={disabled}
            label={
              (props.type === "template"
                ? "Simpan ke Template Saya · "
                : "Tambahkan · ") + item.name
            }
            onPress={() => void choose(item)}
          />
        </View>
      ))}
      {items.length > limit && (
        <Button label="Lihat lainnya" onPress={() => setLimit(limit + 6)} />
      )}
    </View>
  );
}
