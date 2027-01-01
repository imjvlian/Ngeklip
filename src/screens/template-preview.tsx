import { gameplayTransform } from "../gaming-squad";
import { FacecamExample } from "./template-card";
import { PreviewSurface } from "./preview-surface";
import { useState, useMemo, useEffect } from "react";
import { usePreviewVisible } from "./use-preview-visible";
import { View, Text, Pressable } from "react-native";
import { clock, type ProjectDocument } from "../clip";
import type { ProjectEdit } from "../edit-template";
import { previewProject } from "../project-presets";
import { ClipCanvas, CaptionOverlay } from "./clip-canvas";
import { AuxiliaryVideo, PrimaryTransform, Pips } from "./video-layers";
import {
  outputDuration,
  appendedAt,
  outputToPrimary,
  primaryDuration,
  clipLength,
} from "../video-layers";
import { activeCamera } from "../camera";
import { layerBeats, layerFrame } from "../layer-motion";
import { renderEffects } from "../effects";
import { transitionPlan } from "../joins";
import { Pictures } from "./pictures";
import { ColorVideo } from "./color-video";
import { Button, useAppearance } from "./ui";

export function TemplatePreview({
  edit,
  doc,
  canvasHeight,
}: {
  edit: ProjectEdit;
  doc?: ProjectDocument;
  canvasHeight: number;
}) {
  const { s } = useAppearance();
  const data = useMemo(() => {
    try {
      return doc ?? previewProject(edit);
    } catch {
      return null;
    }
  }, [doc, edit]);
  if (!data)
    return (
      <Text style={s.hint}>Pilih media pengganti untuk melihat pratinjau.</Text>
    );
  return (
    <Playback
      doc={data}
      sample={!doc}
      showFacecamExample={!doc && edit.layout === "gaming-cam"}
      height={canvasHeight}
    />
  );
}
function Playback({
  doc,
  sample,
  showFacecamExample,
  height,
}: {
  doc: ProjectDocument;
  sample: boolean;
  showFacecamExample: boolean;
  height: number;
}) {
  const { s, colors } = useAppearance();
  const visible = usePreviewVisible();
  const [ms, seek] = useState(0);
  const [playing, play] = useState(false);
  const total = outputDuration(doc);
  const time = Math.min(ms, total - 1);
  const beats = useMemo(() => layerBeats(doc), [doc]);
  const effects = useMemo(
    () => renderEffects(doc.effects, total),
    [doc, total],
  );
  const joins = useMemo(() => transitionPlan(doc), [doc]);
  const join = joins.find((j) => Math.abs(time - j.cut) < j.half);
  const part = appendedAt(doc, time);
  const clip = part?.clip ?? doc;
  const offset = part?.offset ?? 0;
  const duration = part ? clipLength(part.clip) : primaryDuration(doc);
  const sourceMs = part?.sourceMs ?? outputToPrimary(doc, time);
  useEffect(() => {
    seek(0);
    play(false);
  }, [doc]);
  useEffect(() => {
    if (!playing) return;
    if (!visible) {
      play(false);
      return;
    }
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now(),
        delta = now - last;
      last = now;
      seek((t) => Math.min(total, t + delta));
    }, 66);
    return () => clearInterval(timer);
  }, [playing, total, visible]);
  useEffect(() => {
    if (ms >= total) play(false);
  }, [ms, total]);
  if (!visible) return null;
  return (
    <View style={{ width: "100%", gap: 8 }}>
      <ClipCanvas canvasHeight={height} doc={doc} hideCaption>
        <PreviewSurface height={height} doc={doc}>
          <ColorVideo
            effects={effects}
            time={time}
            join={
              join ? [join.effect, (time - join.cut) / join.half] : undefined
            }
          >
            <PrimaryTransform
              camera={activeCamera(clip)}
              sourceMs={sourceMs}
              transform={
                showFacecamExample ? gameplayTransform(false) : clip.transform
              }
              transition={clip.transition}
              time={time - offset}
              duration={duration}
              frame={
                clip.layerMotion &&
                layerFrame(
                  clip.layerMotion,
                  time,
                  offset,
                  offset + duration,
                  beats,
                )
              }
            >
              <AuxiliaryVideo
                key={(part?.index ?? -1) + clip.uri}
                initialStill={time === 0}
                muted
                clip={clip}
                playing={playing}
                sourceMs={sourceMs}
              />
            </PrimaryTransform>
          </ColorVideo>
          {showFacecamExample ? (
            <FacecamExample />
          ) : (
            <Pips beats={beats} doc={doc} time={time} playing={playing} />
          )}
          <Pictures doc={doc} sample={sample} beats={beats} time={time} />
        </PreviewSurface>
        {doc.layers?.map((l) =>
          time >= l.start && time < l.end ? (
            <CaptionOverlay
              key={l.id}
              doc={l}
              motion={
                l.layerMotion &&
                layerFrame(l.layerMotion, time, l.start, l.end, beats)
              }
            />
          ) : null,
        )}
      </ClipCanvas>
      <View style={s.row}>
        <Button
          label={playing ? "Jeda" : "Putar"}
          icon={playing ? "pause" : "play"}
          onPress={() => {
            if (ms >= total) seek(0);
            play(!playing);
          }}
        />
        <Text style={s.hint}>
          {clock(ms).slice(0, -4)} / {clock(total).slice(0, -4)}
        </Text>
      </View>
      <Seek time={ms} total={total} color={colors.accent} seek={seek} />
      <Text style={s.hint}>
        {showFacecamExample
          ? "Ilustrasi posisi facecam"
          : sample
            ? "Contoh Senja"
            : "Media pilihan"}{" "}
        · Pratinjau tanpa suara
      </Text>
    </View>
  );
}
function Seek({
  time,
  total,
  color,
  seek,
}: {
  time: number;
  total: number;
  color: string;
  seek: (ms: number) => void;
}) {
  const [width, setWidth] = useState(0);
  return (
    <Pressable
      accessibilityRole="adjustable"
      accessibilityLabel="Posisi pratinjau"
      accessibilityValue={{ min: 0, max: total, now: time }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) =>
        seek(
          Math.max(
            0,
            Math.min(
              total,
              time + (e.nativeEvent.actionName === "increment" ? 1000 : -1000),
            ),
          ),
        )
      }
      style={{ paddingVertical: 10 }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onPress={(e) =>
        width &&
        seek(
          Math.max(
            0,
            Math.min(
              total,
              Math.round((e.nativeEvent.locationX * total) / width),
            ),
          ),
        )
      }
    >
      <View
        pointerEvents="none"
        style={{ height: 5, borderRadius: 5, backgroundColor: "#8885" }}
      >
        <View
          style={{
            width: `${(time * 100) / total}%`,
            height: 5,
            borderRadius: 5,
            backgroundColor: color,
          }}
        />
      </View>
    </Pressable>
  );
}
