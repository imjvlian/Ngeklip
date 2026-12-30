import { useEvent } from "expo";
import type { VideoPlayer } from "expo-video";
import { Alert, ScrollView, Text, View } from "react-native";
import { clock, type ProjectDocument, type TextLayer } from "../clip";
import { freshLayer, moveLayer, layerPatch } from "../presets";
import { CaptionOverlay } from "./clip-canvas";
import { Button, useAppearance } from "./ui";
import { Timeline } from "./timeline";

type Props = {
  player: VideoPlayer;
  doc: ProjectDocument;
  layers: TextLayer[];
  active?: TextLayer;
  select: (id: string) => void;
  change: (p: Partial<ProjectDocument>) => void;
};

function usePosition(player: VideoPlayer) {
  const { currentTime } = useEvent(player, "timeUpdate", {
    currentTime: player.currentTime,
    bufferedPosition: 0,
    currentLiveTimestamp: null,
    currentOffsetFromLive: null,
  });
  return Math.max(0, Math.round(currentTime * 1000));
}

export function TextOverlays({
  player,
  doc,
  layers,
  active,
  select,
  change,
  editing,
}: Props & { editing: boolean }) {
  const now = Math.min(doc.duration - 1, usePosition(player));
  return (
    <>
      {layers.map((layer) => {
        if (now < layer.start || now >= layer.end || !layer.caption)
          return null;
        return (
          <CaptionOverlay
            key={layer.id}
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
      })}
    </>
  );
}

export function LayerControls({
  player,
  doc,
  layers,
  active,
  select,
  change,
}: Props) {
  const { s } = useAppearance();
  const now = usePosition(player);
  const index = layers.findIndex((l) => l.id === active?.id);
  function seek(ms: number) {
    player.pause();
    player.currentTime = Math.max(0, Math.min(doc.duration, ms)) / 1000;
  }
  function choose(layer: TextLayer) {
    select(layer.id);
    if (now < layer.start || now >= layer.end) seek(layer.start);
  }
  function add(copy?: TextLayer) {
    const next = freshLayer(doc, copy);
    change(layerPatch([...layers, next]));
    choose(next);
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
      {active && (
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
            Waktu tampil · {clock(active.start)} – {clock(active.end)}
          </Text>
          <Timeline
            doc={{
              ...doc,
              segments: undefined,
              start: active.start,
              end: active.end,
            }}
            trim
            compact
            player={player}
            now={Math.min(now, doc.duration)}
            seek={seek}
            change={({ start = active.start, end = active.end }) => {
              change(
                layerPatch(
                  layers.map((l) =>
                    l.id === active.id ? { ...l, start, end } : l,
                  ),
                ),
              );
              if (end !== active.end) seek(end - 1);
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
