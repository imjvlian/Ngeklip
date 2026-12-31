import { animationPlan, subtitleFrame } from "../subtitle-animation";
import { currentSubtitles, subtitleIndex } from "../subtitles";
import { memo, useMemo } from "react";
import { captionRange } from "../tracks";
import { layerFrame, layerBeats, type LayerFrame } from "../layer-motion";
import { outputDuration, primaryToOutput } from "../video-layers";
import { usePosition } from "./use-position";
import type { VideoPlayer } from "expo-video";
import { Alert, ScrollView, Text, View } from "react-native";
import { clock, type ProjectDocument, type TextLayer } from "../clip";
import { freshLayer, moveLayer, layerPatch } from "../presets";
import { CaptionOverlay } from "./clip-canvas";
import { Button, useAppearance } from "./ui";
import { Timeline } from "./timeline";

type Props = {
  extra: number | null;
  player: VideoPlayer;
  doc: ProjectDocument;
  layers: TextLayer[];
  active?: TextLayer;
  select: (id: string) => void;
  change: (p: Partial<ProjectDocument>) => void;
};

const TextItem = memo(function TextItem({
  motion,
  layer,
  layers,
  active,
  select,
  change,
  editing,
}: Pick<Props, "layers" | "active" | "select" | "change"> & {
  layer: TextLayer;
  motion?: LayerFrame;
  editing: boolean;
}) {
  return (
    <CaptionOverlay
      motion={motion}
      doc={layer}
      selected={editing && layer.id === active?.id}
      onSelect={editing ? () => select(layer.id) : undefined}
      change={
        editing
          ? (patch) => {
              select(layer.id);
              change(
                layerPatch(
                  layers.map((l) =>
                    l.id === layer.id ? { ...l, ...patch } : l,
                  ),
                ),
              );
            }
          : undefined
      }
    />
  );
});

export function TextOverlays({
  extra,
  player,
  doc,
  layers,
  active,
  select,
  change,
  editing,
}: Props & { editing: boolean }) {
  const sourceTime = Math.min(
    doc.duration - 1,
    usePosition(player, extra === null && (!!layers.length || !!doc.subtitles)),
  );
  const outputTime = Math.min(
    outputDuration(doc) - 1,
    extra ?? primaryToOutput(doc, sourceTime),
  );
  const track = useMemo(() => currentSubtitles(doc), [doc]);
  const beats = useMemo(() => layerBeats(doc), [doc]);
  const plan = useMemo(
    () => animationPlan(doc),
    [doc.subtitles, doc.audio, doc.transcript],
  );
  const index = track ? subtitleIndex(track.cues, outputTime) : -1;
  const cue = track?.cues[index];
  const frame =
    plan && cue ? subtitleFrame(plan, cue, index, outputTime) : undefined;
  return (
    <>
      {layers.map((layer) => {
        const now =
          layer.timing === "output"
            ? outputTime
            : extra === null
              ? sourceTime
              : -1;
        if (now < layer.start || now >= layer.end || !layer.caption)
          return null;
        const range = layer.layerMotion && captionRange(doc, layer);
        return (
          <TextItem
            motion={
              range &&
              layer.layerMotion &&
              layerFrame(
                layer.layerMotion,
                outputTime,
                range.start,
                Math.min(outputDuration(doc), range.end),
                beats,
              )
            }
            key={layer.id}
            layer={layer}
            layers={layers}
            active={active}
            select={select}
            change={change}
            editing={editing}
          />
        );
      })}
      {cue && track && (
        <CaptionOverlay
          frame={frame}
          doc={{ ...track.style, caption: frame?.caption ?? cue[2] }}
        />
      )}
    </>
  );
}

export function LayerControls({
  details,
  onAdd,
  extra,
  seek,
  player,
  doc,
  layers,
  active,
  select,
  change,
}: Props & {
  details: boolean;
  onAdd: () => void;
  seek: (ms: number) => void;
}) {
  const { s } = useAppearance();
  const total = outputDuration(doc);
  const sourceTime = usePosition(player, details && !!active && extra === null);
  function currentTime() {
    return Math.min(
      total - 1,
      extra ?? primaryToOutput(doc, Math.round(player.currentTime * 1000)),
    );
  }
  const now = Math.min(total - 1, extra ?? primaryToOutput(doc, sourceTime));
  const range = active ? captionRange(doc, active) : { start: 0, end: total };
  const start = Math.min(total - 1, range.start);
  const end = Math.max(start + 1, Math.min(total, range.end));
  function setRange(start: number, end: number) {
    change(
      layerPatch(
        layers.map((l) =>
          l.id === active?.id ? { ...l, timing: "output", start, end } : l,
        ),
      ),
    );
  }
  const index = layers.findIndex((l) => l.id === active?.id);
  function choose(layer: TextLayer) {
    select(layer.id);
    const range = captionRange(doc, layer);
    const now = currentTime();
    if (now < range.start || now >= range.end) seek(range.start);
  }
  function add(copy?: TextLayer) {
    const next = freshLayer(doc, copy);
    if (!copy) {
      next.timing = "output";
      next.start = currentTime();
      next.end = total;
    }
    change(layerPatch([...layers, next]));
    choose(next);
    if (!copy) onAdd();
  }
  function remove() {
    const remaining = layers.filter((l) => l.id !== active?.id);
    change(layerPatch(remaining));
    select(remaining.at(-1)?.id ?? "");
  }
  return (
    <>
      <View style={s.row}>
        <Text style={[s.label, { flex: 1 }]}>
          Lapisan teks · {layers.length}
        </Text>
        <Button
          icon="add"
          label="Tambah"
          disabled={layers.length >= 32}
          onPress={() => add()}
        />
      </View>
      {layers.length > 1 && (
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 8 }}
        >
          {layers.map((layer, i) => (
            <Button
              key={layer.id}
              active={layer.id === active?.id}
              label={
                i + 1 + " · " + (layer.caption.trim().slice(0, 14) || "Kosong")
              }
              onPress={() => choose(layer)}
            />
          ))}
        </ScrollView>
      )}
      {details && active && (
        <>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            <Button
              label="Salin"
              disabled={layers.length >= 32}
              onPress={() => add(active)}
            />
            <Button
              label="Mundur"
              disabled={index <= 0}
              onPress={() => change(layerPatch(moveLayer(layers, index, -1)))}
            />
            <Button
              label="Maju"
              disabled={index >= layers.length - 1}
              onPress={() => change(layerPatch(moveLayer(layers, index, 1)))}
            />
            <Button
              label="Hapus"
              onPress={() =>
                Alert.alert("Hapus lapisan teks?", active.caption, [
                  { text: "Batal", style: "cancel" },
                  { text: "Hapus", style: "destructive", onPress: remove },
                ])
              }
            />
          </View>
          <Text style={s.hint}>
            Waktu hasil · {clock(start)} – {clock(end)}
          </Text>
          <Timeline
            doc={{
              ...doc,
              segments: undefined,
              duration: total,
              start,
              end,
            }}
            trim
            compact
            player={player}
            now={now}
            seek={seek}
            change={(patch) => {
              setRange(patch.start ?? start, patch.end ?? end);
              if (patch.end !== undefined) seek(patch.end - 1);
            }}
          />
          <Button
            label="Sepanjang hasil"
            onPress={() => {
              setRange(0, total);
              seek(0);
            }}
          />
          <Text style={s.hint}>
            Geser batas waktu teks. Lapisan terakhir tampil paling depan.
          </Text>
        </>
      )}
    </>
  );
}
