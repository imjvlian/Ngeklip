import { memo, useEffect, useRef, useState, useMemo } from "react";
import { layerFrame, type LayerFrame } from "../layer-motion";
import { Text, View } from "react-native";
import { Image } from "expo-image";
import { CropWindow } from "./crop-window";
import { clock, type Picture, type ProjectDocument } from "../clip";
import { imageFile, pickImage } from "../image-files";
import {
  ArtLibrary,
  type ImageLoader,
  type ImageInsert,
} from "./creator-library";
import { frameIndex } from "../creator-assets";
import { moveItem, outputDuration } from "../video-layers";
import { Adjust } from "./video-layers";
import { Button, useAppearance } from "./ui";

const PictureView = memo(function PictureView({
  p,
  sample,
  cell,
  frame,
}: {
  p: Picture;
  sample?: boolean;
  cell: number;
  frame?: LayerFrame;
}) {
  const source = useMemo(
    () =>
      sample
        ? require("../../assets/icons/ic_launcher_foreground.png")
        : { uri: imageFile(p.uri).uri },
    [p.uri, sample],
  );
  const cols = p.sprite?.cols ?? 1;
  const rows = Math.ceil((p.sprite?.count ?? 1) / cols);
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        width: `${p.width * 100}%`,
        aspectRatio: p.aspect,
        left: `${(p.x - p.width / 2) * 100}%`,
        top: `${(p.y + (frame?.dy ?? 0) - (p.width * 9) / 32 / p.aspect) * 100}%`,
        opacity: frame?.alpha ?? 1,
        transform: [
          { rotate: `${p.rotation + (frame?.rotation ?? 0)}deg` },
          { scale: frame?.scale ?? 1 },
        ],
      }}
    >
      <CropWindow crop={p.frameCrop}>
        <Image
          source={source}
          contentFit={p.sprite ? "fill" : "contain"}
          cachePolicy="none"
          style={{
            position: "absolute",
            left: `${-100 * (cell % cols)}%`,
            top: `${-100 * Math.floor(cell / cols)}%`,
            width: `${100 * cols}%`,
            height: `${100 * rows}%`,
          }}
        />
      </CropWindow>
    </View>
  );
});

export function Pictures({
  sample,
  beats,
  doc,
  time,
}: {
  doc: ProjectDocument;
  time: number;
  beats: number[];
  sample?: boolean;
}) {
  return (
    <>
      {doc.images?.map((p, i) =>
        time >= p.start && time < p.end ? (
          <PictureView
            sample={sample}
            key={p.uri + i}
            p={p}
            cell={p.sprite ? frameIndex(p.sprite, time - p.start) : 0}
            frame={
              p.layerMotion &&
              layerFrame(
                p.layerMotion,
                time,
                p.start,
                Math.min(outputDuration(doc), p.end),
                beats,
              )
            }
          />
        ) : null,
      )}
    </>
  );
}

type Props = {
  doc: ProjectDocument;
  index: number;
  select: (i: number) => void;
  change: (patch: Partial<ProjectDocument>) => void;
  onImport: (uri: string) => void;
  seek: (ms: number) => void;
  current: () => number;
  pause: () => void;
};
export function PicturePanel(props: Props) {
  const { doc, index, select, change, seek } = props;
  const { s } = useAppearance();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef<Props | null>(props);
  useEffect(() => {
    latest.current = props;
    return () => {
      latest.current = null;
    };
  }, [props]);
  const images = doc.images ?? [];
  const total = outputDuration(doc);
  const pos = Math.min(index, images.length - 1);
  const p = images[pos];
  function patch(values: Partial<Picture>) {
    change({
      images: images.map((v, i) => (i === pos ? { ...v, ...values } : v)),
    });
    seek(
      Math.min(
        total - 1,
        values.end !== undefined ? values.end - 1 : (values.start ?? p.start),
      ),
    );
  }
  async function add(load: ImageLoader = pickImage, apply?: ImageInsert) {
    props.pause();
    const current = props.current();
    setBusy(true);
    setError("");
    try {
      const file = await load();
      if (!file) return;
      const active = latest.current;
      const list = active?.doc.images ?? [];
      if (!active || list.length >= 6) {
        imageFile(file.uri).delete();
        return;
      }
      const end = outputDuration(active.doc);
      const start = Math.min(
        Math.max(0, Math.round(current)),
        Math.max(0, end - 1000),
      );
      const insert = () => {
        active.onImport(file.uri);
        active.change({
          images: [
            ...list,
            {
              ...file,
              start,
              end: Math.min(
                end,
                start + Math.max(3000, file.sprite?.duration ?? 0),
              ),
              x: 0.5,
              y: 0.5,
              width: Math.min(0.5, Math.max(0.05, file.aspect)),
              rotation: 0,
            },
          ],
        });
      };
      if (!apply) insert();
      else if (!apply(insert)) {
        imageFile(file.uri).delete();
        return;
      }
      active.select(list.length);
      active.seek(start);
    } catch {
      if (latest.current)
        setError("Aset gagal diimpor. Periksa format, ukuran dan durasi GIF.");
    } finally {
      if (latest.current) setBusy(false);
    }
  }
  function move(to: number) {
    change({ images: moveItem(images, pos, to) });
    select(to);
  }
  return (
    <>
      <Text style={s.label}>Gambar · {images.length}/6</Text>
      <Button
        label={busy ? "Memuat…" : "Tambah gambar"}
        icon="image-outline"
        disabled={busy || images.length >= 6}
        onPress={() => add()}
      />
      <ArtLibrary
        add={add}
        pause={props.pause}
        disabled={busy || images.length >= 6}
      />
      {!!error && <Text style={s.error}>{error}</Text>}
      {!p ? (
        <Text style={s.hint}>
          Pilih foto atau logo transparan dari galeri. Gambar muncul di atas
          video dan di bawah teks.
        </Text>
      ) : (
        <>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {images.map((item, i) => (
              <Button
                key={i}
                active={pos === i}
                label={(item.sprite ? "GIF " : "Gambar ") + (i + 1)}
                onPress={() => {
                  select(i);
                  seek(Math.min(total - 1, item.start));
                }}
              />
            ))}
          </View>
          <View style={s.row}>
            <Button
              label="Turun"
              disabled={pos === 0}
              onPress={() => move(pos - 1)}
            />
            <Button
              label="Naik"
              disabled={pos === images.length - 1}
              onPress={() => move(pos + 1)}
            />
            <Button
              label="Hapus"
              onPress={() => {
                change({ images: images.filter((_, i) => i !== pos) });
                select(0);
              }}
            />
          </View>
          <Adjust
            title="Mulai"
            min={0}
            max={Math.min(total, p.end) - 1}
            step={100}
            value={p.start}
            apply={(start) => patch({ start })}
            show={clock}
          />
          <Adjust
            title="Selesai"
            min={p.start + 1}
            max={Math.max(total, p.start + 1)}
            step={100}
            value={p.end}
            apply={(end) => patch({ end })}
            show={clock}
          />
          {(["width", "x", "y"] as const).map((k) => (
            <Adjust
              key={k}
              title={{ width: "Lebar", x: "Horizontal", y: "Vertikal" }[k]}
              min={k === "width" ? 0.05 : 0}
              max={1}
              step={0.05}
              value={p[k]}
              apply={(value) => patch({ [k]: value })}
            />
          ))}
          <Adjust
            title="Rotasi"
            min={-180}
            max={180}
            step={5}
            value={p.rotation}
            apply={(rotation) => patch({ rotation })}
            show={(v) => v + "°"}
          />
        </>
      )}
    </>
  );
}
