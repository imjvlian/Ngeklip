import { scanSquadHost } from "../facecam-import";
import { SharedPreview } from "./use-preview-proxy";
import {
  canUseSquad,
  gamingSquad,
  canUseCall,
  speakerCall,
} from "../gaming-squad";
import { templatePoster } from "../template-poster";
import { Image } from "expo-image";
import { LiveTransform } from "./live-transform";
import type { Section } from "../editor-groups";
import { CropWindow } from "./crop-window";
import {
  masks,
  blends,
  maskBox,
  defaultCutout,
  parseKeyColor,
  type Cutout,
  type PipStyle,
} from "../pip-style";
import { engine } from "../export-video";
import { MotionControls } from "./motion-controls";
import { layoutNames, smartLayout, type Layout } from "../smart-layout";
import { cameraAt, cameraPlan, activeCamera, type Camera } from "../camera";
import { ColorVideo } from "./color-video";
import { speedMap, type Speed } from "../speed";
import { clipDuration } from "../timeline";
import { useEvent, useEventListener } from "expo";
import {
  createVideoPlayer,
  useVideoPlayer,
  VideoView,
  type VideoSource,
  type VideoThumbnail,
} from "expo-video";
import {
  createContext,
  memo,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { clock, demo, localSource } from "../clip";
import { GalleryError, localFile, pickVideo, playbackSource } from "../gallery";
import { deviceBuffer, silentPreview } from "../preview-player";
import { pipLayoutTime, previewClock } from "../preview-sync";
import { inspectTracks } from "../video-info";
import {
  appendedAt,
  centered,
  clipOffset,
  clipLength,
  fadeOpacity,
  inset,
  moveItem,
  outputDuration,
  pipAt,
  poseAt,
  primaryDuration,
  type ExtraClip,
  type Montage,
  type Pip,
  type Pose,
  type Transform,
  type Transition,
} from "../video-layers";
import { Button, useAppearance } from "./ui";
import { FacecamControls, FacecamWindow } from "./facecam";

import { hasLayerMotion, layerFrame, type LayerFrame } from "../layer-motion";
type PreviewProps = {
  doc: Montage;
  time: number;
  playing: boolean;
  beats: number[];
};
type ClockCallbacks = {
  volume?: number;
  onTime?: (timeMs: number) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
};
type TransformProps = {
  clipIndex?: number;
  pipIndex?: number;
  frame?: LayerFrame;
  camera?: Camera;
  sourceMs?: number;
  pip?: PipStyle;
  transform?: Transform;
  transition?: Transition;
  time: number;
  duration: number;
  children: ReactNode;
};

export function PrimaryTransform({
  clipIndex,
  pipIndex,
  frame,
  camera,
  sourceMs = 0,
  pip,
  transform: saved = centered,
  transition,
  time,
  duration,
  children,
}: TransformProps) {
  const live = useContext(LiveTransform);
  const transform =
    (pipIndex !== undefined
      ? live?.pip?.[pipIndex]?.transform
      : clipIndex !== undefined
        ? live?.clips?.[clipIndex]?.transform
        : live?.transform) ?? saved;
  const base = poseAt(transform, time, duration);
  const pose = frame
    ? {
        ...base,
        scale: base.scale * frame.scale,
        rotation: base.rotation + frame.rotation,
        y: Math.min(1, Math.max(0, base.y + frame.dy)),
        opacity: (base.opacity ?? 1) * frame.alpha,
      }
    : base;
  const box = maskBox(pip ?? {});
  const plan = useMemo(() => cameraPlan(camera), [camera]);
  const shift = cameraAt(plan, sourceMs);
  const zoom = 1 / (1 - transform.crop * 2);
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          opacity:
            (pose.opacity ?? 1) *
            (transition === "fade" ? fadeOpacity(time, duration) : 1),
          overflow: "hidden",
          backgroundColor: pip ? "transparent" : "black",
          mixBlendMode: pip?.blend === "normal" ? undefined : pip?.blend,
          transform: [
            { translateX: `${(pose.x - 0.5) * 100}%` },
            { translateY: `${(pose.y - 0.5) * 100}%` },
            { rotate: pose.rotation + "deg" },
            { scale: pose.scale },
          ],
        },
      ]}
    >
      <CropWindow crop={transform.frameCrop}>
        <View
          style={{
            position: "absolute",
            overflow: "hidden",
            width: `${100 * box.width}%`,
            height: `${100 * box.height}%`,
            left: `${50 * (1 - box.width)}%`,
            top: `${50 * (1 - box.height)}%`,
            borderRadius: box.round ? "50%" : 0,
          }}
        >
          <View
            style={{
              position: "absolute",
              width: `${100 / box.width}%`,
              height: `${100 / box.height}%`,
              left: `${50 * (1 - 1 / box.width)}%`,
              top: `${50 * (1 - 1 / box.height)}%`,
              transform: plan
                ? [
                    { translateX: `${100 * shift.x * zoom}%` },
                    { translateY: `${100 * shift.y * zoom}%` },
                    { scale: zoom * shift.zoom },
                  ]
                : [{ scale: zoom }],
            }}
          >
            {children}
          </View>
        </View>
      </CropWindow>
    </View>
  );
}

function playerSource(uri: string): VideoSource {
  if (uri === demo) return require("../../assets/senja.mp4");
  if (localSource.safeParse(uri).success) {
    try {
      return localFile(uri).exists
        ? { uri: playbackSource(uri), contentType: "progressive" }
        : null;
    } catch {
      return null;
    }
  }
  return { uri, contentType: "progressive" };
}

type AuxiliaryProps = ClockCallbacks & {
  initialStill?: boolean;
  animatedCaptions?: boolean;
  clip: ExtraClip | Pip;
  sourceMs: number;
  playing: boolean;
  muted: boolean;
};

export function AuxiliaryVideo(props: AuxiliaryProps) {
  const shared = useContext(SharedPreview);
  const proxy =
    props.muted && shared?.key === props.clip.uri ? shared.uri : undefined;
  const [failed, setFailed] = useState<string>();
  if (proxy && failed !== proxy)
    return (
      <LayerPlayer
        key={proxy}
        {...props}
        proxy={proxy}
        onError={() => setFailed(proxy)}
      />
    );
  return <LayerPlayer key={props.clip.uri} {...props} />;
}
function LayerPlayer({
  proxy,
  initialStill,
  animatedCaptions,
  clip,
  sourceMs,
  playing,
  muted,
  volume = 1,
  onTime,
  onEnd,
  onError,
}: AuxiliaryProps & { proxy?: string }) {
  const source = useMemo<VideoSource>(
    () =>
      proxy
        ? { uri: proxy, contentType: "progressive" }
        : playerSource(clip.uri),
    [clip.uri, proxy],
  );
  const player = useVideoPlayer(source, (p) => {
    p.preservesPitch = true;
    p.audioMixingMode = "mixWithOthers";
    if (muted) silentPreview(p, "layer");
    else p.bufferOptions = deviceBuffer("layer");
    p.volume = muted ? 0 : Math.max(0, Math.min(volume, 1));
    p.timeUpdateEventInterval = muted ? 0 : 0.1;
  });
  // Both the template base and PiP are silent, independently decoded surfaces.
  const [firstFrame, setFirstFrame] = useState(false);
  const [poster, setPoster] = useState<VideoThumbnail>();
  const analyzed = animatedCaptions || ("fit" in clip && !!activeCamera(clip));
  useEffect(() => {
    player.timeUpdateEventInterval = muted ? 0 : analyzed ? 1 / 30 : 0.1;
  }, [player, muted, analyzed]);
  const initialStatus = useMemo(() => ({ status: player.status }), [player]);
  const { status } = useEvent(player, "statusChange", initialStatus);
  const sync = useMemo(previewClock, [player]);
  useEffect(() => {
    player.volume = muted ? 0 : Math.max(0, Math.min(volume, 1));
  }, [player, muted, volume]);
  // A first-frame callback can precede actual composition on Android.
  const wantPoster = muted && !playing && (initialStill || !firstFrame);
  const still =
    wantPoster && clip.uri === demo && sourceMs === 0
      ? require("../../assets/senja.jpg")
      : undefined;
  useEffect(() => {
    if (wantPoster && !still && status === "readyToPlay")
      return templatePoster(player, sourceMs, setPoster);
  }, [wantPoster, still, player, status, sourceMs]);
  const speed = "fit" in clip ? clip.speed : undefined;
  const map = useMemo(
    () => speedMap(clip.end - clip.start, speed),
    [clip.start, clip.end, speed],
  );
  const rate = map.stepAt(sourceMs - clip.start).rate;
  useEffect(() => {
    player.playbackRate = rate;
  }, [player, rate]);
  const finished = useRef(false);
  const initialized = useRef(false);
  const pausedTarget = useRef<number | null>(null);
  const errorHandler = useRef(onError);
  useEffect(() => {
    errorHandler.current = onError;
  }, [onError]);

  useEffect(() => {
    if (!playing || status !== "readyToPlay") sync.reset();
    if (!source || status === "error") {
      errorHandler.current?.(
        "Video tambahan tidak bisa diputar. Periksa sumber dan dukungan codec.",
      );
      return;
    }
    if (playing) pausedTarget.current = null;
    if (status !== "readyToPlay") {
      if (!playing) player.pause();
      return;
    }
    if (playing && !sync.due(sourceMs, rate, performance.now())) return;
    if (
      !initialized.current ||
      (playing
        ? Math.abs(player.currentTime * 1000 - sourceMs) >
          (muted && rate === 1 ? 180 : 350)
        : pausedTarget.current !== sourceMs)
    ) {
      // A seek may emit loading → ready again for the same paused frame.
      pausedTarget.current = playing ? null : sourceMs;
      if (initialized.current || sourceMs !== 0 || player.currentTime !== 0)
        player.currentTime = sourceMs / 1000;
      initialized.current = true;
      finished.current = false;
    }
    if (playing && !finished.current) {
      if (!player.playing) player.play();
    } else if (player.playing) player.pause();
  }, [player, playing, status, sourceMs, source, rate, sync, muted]);

  function finish() {
    if (!playing || finished.current) return;
    finished.current = true;
    player.pause();
    onEnd?.();
  }
  useEventListener(player, "playToEnd", finish);
  useEventListener(player, "timeUpdate", (event) => {
    if (!playing || !initialized.current || finished.current || !onTime) return;
    const ms = Math.round(event.currentTime * 1000);
    if (ms >= clip.end) finish();
    else if (ms >= clip.start) onTime(map.toOutput(ms - clip.start));
  });
  const fit =
    "fit" in clip
      ? activeCamera(clip)?.mode === "speaker"
        ? "contain"
        : clip.fit
      : "cover";
  const surface = useMemo(
    () => (
      <ColorVideo
        grade={clip.grade}
        cutout={"offset" in clip ? clip.cutout : undefined}
      >
        {/* NativeColor can lay its direct child out at full canvas size.
            Keep the source window inside a React Native positioning layer. */}
        <View collapsable={false} style={StyleSheet.absoluteFill}>
          <FacecamWindow
            discord={"offset" in clip && clip.discord}
            crop={"offset" in clip ? clip.facecam : undefined}
          >
            <VideoView
              player={player}
              onFirstFrameRender={muted ? () => setFirstFrame(true) : undefined}
              contentFit={fit}
              style={StyleSheet.absoluteFill}
              surfaceType="textureView"
              nativeControls={false}
            />
            {wantPoster && (still || poster) && (
              <Image
                pointerEvents="none"
                style={StyleSheet.absoluteFill}
                source={still ?? poster}
                cachePolicy="none"
                contentFit={fit}
              />
            )}
          </FacecamWindow>
        </View>
      </ColorVideo>
    ),
    [clip, player, muted, wantPoster, still, poster, fit],
  );
  if (!source || status === "error")
    return (
      <View style={styles.failure}>
        <Text style={styles.warning}>Video tidak tersedia</Text>
      </View>
    );
  return (
    <>
      {surface}
      {!still &&
        !poster &&
        (status === "loading" || (wantPoster && !firstFrame)) && (
          <ActivityIndicator style={StyleSheet.absoluteFill} color="#fff" />
        )}
    </>
  );
}

export function AppendedPreview({
  beats,
  doc,
  time,
  playing,
  volume,
  onTime,
  onEnd,
  onError,
}: PreviewProps & ClockCallbacks) {
  const active = appendedAt(doc, time);
  if (!active) return null;
  const { clip, offset, index, last, sourceMs } = active;
  const duration = clipLength(clip);
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: "black" }]}
    >
      <PrimaryTransform
        clipIndex={index}
        camera={activeCamera(clip)}
        frame={
          clip.layerMotion &&
          layerFrame(clip.layerMotion, time, offset, offset + duration, beats)
        }
        sourceMs={sourceMs}
        transform={clip.transform}
        transition={clip.transition}
        time={time - offset}
        duration={duration}
      >
        <AuxiliaryVideo
          key={index + ":" + clip.uri}
          animatedCaptions={
            hasLayerMotion(doc) ||
            !!doc.effects?.some((e) => e.intensity > 0) ||
            !!doc.subtitles?.animation ||
            !!clip.entry ||
            !!doc.clips?.[index + 1]?.entry
          }
          muted={false}
          volume={volume}
          clip={clip}
          sourceMs={sourceMs}
          playing={playing}
          onTime={(elapsed) => onTime?.(elapsed + offset)}
          onError={onError}
          onEnd={() => {
            onTime?.(offset + duration);
            if (last) onEnd?.();
          }}
        />
      </PrimaryTransform>
    </View>
  );
}

const PipTime = createContext(0);

function PipPlayer({ clip, playing }: { clip: Pip; playing: boolean }) {
  const time = useContext(PipTime);
  const sourceMs = pipAt(clip, time);
  if (sourceMs === null) return null;
  return (
    <AuxiliaryVideo
      initialStill={time === 0}
      clip={clip}
      muted
      sourceMs={sourceMs}
      playing={playing}
    />
  );
}

const PipLayout = memo(function PipLayout({
  clip,
  index,
  time,
  playing,
  total,
  beats,
}: Omit<PreviewProps, "doc"> & { clip: Pip; index: number; total: number }) {
  const duration = Math.min(total - clip.offset, clip.end - clip.start);
  return (
    <PrimaryTransform
      pipIndex={index}
      pip={clip}
      frame={
        clip.layerMotion &&
        layerFrame(
          clip.layerMotion,
          time,
          clip.offset,
          clip.offset + duration,
          beats,
        )
      }
      transform={clip.transform}
      time={time - clip.offset}
      duration={duration}
    >
      <PipPlayer clip={clip} playing={playing} />
    </PrimaryTransform>
  );
});

export function Pips({ doc, time, playing, beats }: PreviewProps) {
  const live = useContext(LiveTransform);
  const total = useMemo(
    () => (doc.pip?.length ? outputDuration(doc) : 0),
    [doc],
  );
  return (
    <PipTime.Provider value={time}>
      {doc.pip?.map((clip, index) => {
        if (pipAt(clip, time) === null) return null;
        return (
          <PipLayout
            key={index + ":" + clip.uri}
            index={index}
            clip={clip}
            time={pipLayoutTime(clip, time, live?.pip?.[index]?.transform)}
            total={total}
            playing={playing}
            beats={beats}
          />
        );
      })}
    </PipTime.Provider>
  );
}

export async function readDuration(uri: string) {
  const source = playerSource(uri);
  if (!source) throw new GalleryError("Salinan video tidak ditemukan.");
  const player = createVideoPlayer(source);
  try {
    silentPreview(player, "probe");
    return await new Promise<number>((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new GalleryError("Video terlalu lama dimuat.")),
        15000,
      );
      function loaded(duration: number) {
        clearTimeout(timeout);
        const length = Math.round(duration * 1000);
        if (Number.isSafeInteger(length) && length > 0) resolve(length);
        else reject(new GalleryError("Durasi video tidak tersedia."));
      }
      function fail(message: string) {
        clearTimeout(timeout);
        reject(new GalleryError(message));
      }
      player.addListener("sourceLoad", (event) => {
        const track = inspectTracks(event.availableVideoTracks);
        if (track.error) fail(track.error);
        else loaded(event.duration);
      });
      player.addListener("statusChange", (event) => {
        if (event.status === "error") fail("Video tidak bisa diputar.");
      });
      if (player.status === "error") fail("Video tidak bisa diputar.");
      else if (player.status === "readyToPlay" && player.duration > 0) {
        const track = inspectTracks(player.availableVideoTracks);
        if (track.error) fail(track.error);
        else loaded(player.duration);
      }
    });
  } finally {
    player.release();
  }
}

type Props = {
  section: Section;
  selection: Target;
  setSelection: (t: Target) => void;
  doc: Montage;
  change: (patch: Partial<Montage>) => void;
  onSeek?: (time: number, next?: Montage) => void;
  onImport?: (uri: string) => void;
};
type Group = "primary" | "clips" | "pip";
export type Target = { group: Group; index: number };
const primary: Target = { group: "primary", index: 0 };

export function Adjust({
  title,
  value,
  min,
  max,
  step,
  apply,
  show = (v) => Math.round(v * 100) + "%",
}: {
  title: string;
  value: number;
  min: number;
  max: number;
  step: number;
  apply: (n: number) => void;
  show?: (n: number) => string;
}) {
  const { s } = useAppearance();
  function shift(sign: number) {
    apply(
      Math.min(max, Math.max(min, Number((value + sign * step).toFixed(4)))),
    );
  }
  return (
    <View style={s.row}>
      <View style={{ flex: 1 }}>
        <Text style={s.hint}>{title}</Text>
        <Text style={s.time}>{show(value)}</Text>
      </View>
      <View style={s.row}>
        <View style={{ minWidth: 44 }}>
          <Button label="−" disabled={value <= min} onPress={() => shift(-1)} />
        </View>
        <View style={{ minWidth: 44 }}>
          <Button label="+" disabled={value >= max} onPress={() => shift(1)} />
        </View>
      </View>
    </View>
  );
}

function ChromaColor({
  value,
  apply,
}: {
  value: string;
  apply: (color: string) => void;
}) {
  const { s, colors } = useAppearance();
  const [text, setText] = useState(value);
  const color = parseKeyColor(text);
  function submit() {
    if (color && color !== value.toUpperCase()) apply(color);
  }
  return (
    <>
      <Text style={s.hint}>Warna yang dihapus</Text>
      <View style={[s.row, styles.wrap]}>
        {(
          [
            ["Hijau", "#00FF00"],
            ["Biru", "#0000FF"],
            ["Magenta", "#FF00FF"],
          ] as const
        ).map(([label, preset]) => (
          <Button
            key={preset}
            label={label}
            active={value.toUpperCase() === preset}
            onPress={() => {
              setText(preset);
              if (value.toUpperCase() !== preset) apply(preset);
            }}
          />
        ))}
      </View>
      <View style={s.row}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: color ?? value,
          }}
        />
        <TextInput
          style={[s.input, { flex: 1 }]}
          accessibilityLabel="Warna latar heksadesimal"
          autoCorrect={false}
          autoCapitalize="characters"
          autoComplete="off"
          selectTextOnFocus
          value={text}
          onChangeText={setText}
          returnKeyType="done"
          onSubmitEditing={submit}
        />
        <Button
          label="Terapkan"
          disabled={!color || color === value.toUpperCase()}
          onPress={submit}
        />
      </View>
      {!color && (
        <Text style={s.error}>
          Masukkan enam digit heksadesimal, misalnya #00FF00.
        </Text>
      )}
    </>
  );
}

function CutoutControls({
  value,
  apply,
}: {
  value?: Cutout;
  apply: (cutout?: Cutout) => void;
}) {
  const { s } = useAppearance();
  const supported = !!engine?.supportsCutout;
  function select(mode: Cutout["mode"]) {
    if (mode !== value?.mode) apply({ ...(value ?? defaultCutout), mode });
  }
  return (
    <>
      <Text style={s.label}>Hapus latar PiP</Text>
      <View style={[s.row, styles.wrap]}>
        <Button
          label="Nonaktif"
          active={!value}
          onPress={() => {
            if (value) apply();
          }}
        />
        <Button
          label="Chroma key"
          active={value?.mode === "chroma"}
          disabled={!supported}
          onPress={() => select("chroma")}
        />
        <Button
          label="Orang"
          active={value?.mode === "person"}
          disabled={!supported}
          onPress={() => select("person")}
        />
      </View>
      {!supported ? (
        <Text style={s.hint}>Perbarui Ngeklip untuk menghapus latar PiP.</Text>
      ) : value?.mode === "person" ? (
        <Text style={s.hint}>
          Gunakan video dengan orang sebagai subjek. Ngeklip memisahkan orang
          dari latar di perangkat, tanpa internet.
        </Text>
      ) : value?.mode === "chroma" ? (
        <>
          <Text style={s.hint}>
            Pilih warna latar setelah koreksi warna. Naikkan toleransi untuk
            menghapus lebih banyak warna serupa.
          </Text>
          <ChromaColor
            key={value.color}
            value={value.color}
            apply={(color) => apply({ ...value, color })}
          />
          <Adjust
            title="Toleransi warna"
            min={0}
            max={1}
            step={0.05}
            value={value.tolerance}
            apply={(tolerance) => apply({ ...value, tolerance })}
          />
          <Adjust
            title="Kelembutan tepi"
            min={0}
            max={1}
            step={0.05}
            value={value.softness}
            apply={(softness) => apply({ ...value, softness })}
          />
          <Button
            label="Atur ulang chroma key"
            icon="refresh-outline"
            onPress={() => apply(defaultCutout)}
          />
        </>
      ) : null}
    </>
  );
}

function LayoutControls({
  doc,
  index,
  reverse,
  flip,
  apply,
}: {
  doc: Montage;
  index: number;
  reverse: boolean;
  flip: (v: boolean) => void;
  apply: (patch: Partial<Montage>, at: number) => void;
}) {
  const { s } = useAppearance();
  const pip = doc.pip![index];
  const short = pip.offset > 0 || pip.end - pip.start < primaryDuration(doc);
  return (
    <>
      <Text style={s.hint}>
        Mengganti bingkai dan keyframe Utama serta{" "}
        {pip.discord
          ? "Discord"
          : pip.facecam
            ? "Facecam"
            : "PiP " + (index + 1)}
        . Waktu dan audio tetap.{" "}
        {short ? "Podcast menutup setengah layar hanya selama PiP tampil." : ""}
      </Text>
      <View style={[s.row, styles.wrap]}>
        <Button
          label={reverse ? "Sisi sebaliknya" : "Sisi otomatis"}
          icon="swap-vertical-outline"
          active={reverse}
          onPress={() => flip(!reverse)}
        />
        {(Object.keys(layoutNames) as Layout[]).map((layout) => (
          <Button
            key={layout}
            label={layoutNames[layout]}
            onPress={() => {
              const patch = smartLayout(doc, index, layout, reverse);
              if (patch) apply(patch, pip.offset);
            }}
          />
        ))}
      </View>
    </>
  );
}

export function VideoLayers({
  section,
  selection,
  setSelection,
  doc,
  change,
  onSeek,
  onImport,
}: Props) {
  const { s } = useAppearance();
  const [selectedAt, setAt] = useState(0);
  const [cursor, setCursor] = useState(50);
  useEffect(() => setAt(0), [selection.group, selection.index]);
  const [busy, setBusy] = useState(false);
  const [reverse, flip] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef({ doc, onImport, change, onSeek });
  const pending = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    latest.current = { doc, onImport, change, onSeek };
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const { clips = [], pip = [] } = doc;
  const { group, index } =
    selection.group !== "primary" && !doc[selection.group]?.[selection.index]
      ? primary
      : selection;
  const clip = group === "clips" ? clips[index] : undefined;
  const overlay = group === "pip" ? pip[index] : undefined;
  const current = clip ?? overlay ?? doc;
  const transform = current.transform ?? centered;
  const points = transform.points ?? [];
  const point = points.find((p) => p.at === selectedAt);
  const at = point || (selectedAt === 100 && transform.end) ? selectedAt : 0;
  const pose =
    point ?? (at === 100 && transform.end ? transform.end : transform);
  const speed = (clip ?? doc).speed ?? 1;
  function setSpeed(speed: Speed) {
    const patch = clip
      ? { clips: clips.map((c, i) => (i === index ? { ...c, speed } : c)) }
      : { speed };
    change(patch);
    setAt(0);
    onSeek?.(offset, { ...doc, ...patch });
  }
  const offset = overlay?.offset ?? (clip ? clipOffset(doc, index) : 0);
  const duration = clip
    ? clipLength(clip)
    : overlay
      ? current.end - current.start
      : primaryDuration(doc);
  const total = outputDuration(doc);
  const fade = (clip ?? doc).transition === "fade";
  const count = group === "clips" ? clips.length : pip.length;

  function select(target: Target) {
    setSelection(target);
    setAt(0);
    onSeek?.(
      target.group === "clips"
        ? clipOffset(doc, target.index)
        : target.group === "pip"
          ? pip[target.index].offset
          : 0,
    );
  }

  function editVideo(
    patch: Pick<
      Partial<ExtraClip>,
      "camera" | "fit" | "transition" | "transform"
    >,
  ) {
    if (clip)
      change({
        clips: clips.map((item, i) =>
          i === index ? { ...item, ...patch } : item,
        ),
      });
    else if (overlay && patch.transform) {
      const next = patch.transform;
      change({
        pip: pip.map((item, i) =>
          i === index ? { ...item, transform: next } : item,
        ),
      });
    } else if (!overlay) change(patch);
  }

  const [scanMessage, setScanMessage] = useState("");
  async function scanHost(recheck = false, call = false) {
    if (pending.current) return;
    const target = recheck ? overlay : undefined;
    const source = target ?? doc;
    pending.current = true;
    setBusy(true);
    setScanMessage("Mencari facecam di perangkat…");
    try {
      const area = await scanSquadHost(
        source.uri,
        source.start,
        source.end,
        call,
      );
      if (!mounted.current) return;
      if (latest.current.doc !== doc) {
        setScanMessage("Proyek berubah. Ulangi pencarian facecam.");
        return;
      }
      if (call) {
        const next = speakerCall(doc, area);
        change({ fit: next.fit, transform: next.transform, pip: next.pip });
        setSelection(primary);
        setAt(0);
        onSeek?.(0, next);
        setScanMessage(
          area
            ? "Pembicara ditemukan. Periksa posisi peserta di lapisan Discord."
            : "Pembicara belum terdeteksi. Bingkai memakai tengah rekaman.",
        );
        return;
      }
      if (!area) {
        setScanMessage(
          target
            ? "Facecam belum ditemukan. Posisi sebelumnya tetap dipakai."
            : "Facecam belum ditemukan. Pilih Gaming Squad untuk mengatur posisi secara manual.",
        );
        return;
      }
      if (target) {
        editPip({ facecam: area });
      } else {
        const next = gamingSquad(doc, area);
        change({ fit: next.fit, transform: next.transform, pip: next.pip });
        setAt(0);
        onSeek?.(0, next);
      }
      const x = (area.left + area.right) / 2,
        y = (area.top + area.bottom) / 2;
      const side = x < 0.33 ? "kiri" : x > 0.67 ? "kanan" : "";
      const vertical = y < 0.33 ? "atas" : y > 0.67 ? "bawah" : "";
      setScanMessage(
        "Facecam ditemukan di " +
          ([side, vertical].filter(Boolean).join(" ") || "tengah") +
          ".",
      );
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function editPip(patch: PipStyle & Pick<Pip, "facecam">) {
    change({
      pip: pip.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    });
  }
  function updatePose(patch: Partial<Pose>) {
    editVideo({
      transform: point
        ? {
            ...transform,
            points: points.map((p) => (p === point ? { ...p, ...patch } : p)),
          }
        : at === 100 && transform.end
          ? { ...transform, end: { ...transform.end, ...patch } }
          : { ...transform, ...patch },
    });
  }
  function showPose(percent: number) {
    setAt(percent);
    const edge = fade && !overlay ? Math.min(300, Math.floor(duration / 2)) : 0;
    onSeek?.(
      Math.max(
        offset,
        Math.min(
          total - 1,
          offset +
            (percent === 100
              ? duration - 1 - edge
              : percent === 0
                ? edge
                : Math.min(
                    duration - 1,
                    Math.round((duration * percent) / 100),
                  )),
        ),
      ),
    );
  }

  async function addClip(asPip = false) {
    if (pending.current || (asPip ? pip.length >= 2 : clips.length >= 12))
      return;
    pending.current = true;
    setBusy(true);
    setError("");
    let imported: string | undefined;
    try {
      const video = await pickVideo();
      if (!video) return;
      imported = video.uri;
      if (!mounted.current) return;
      const duration = await readDuration(video.uri);
      if (!mounted.current) return;
      const active = latest.current;
      if (asPip) {
        const overlays = active.doc.pip ?? [];
        if (overlays.length >= 2)
          throw new GalleryError("Maksimal dua lapisan PiP.");
        const next = {
          uri: video.uri,
          start: 0,
          end: duration,
          duration,
          offset: 0,
          transform: { ...inset },
        };
        active.onImport?.(video.uri);
        active.change({ pip: [...overlays, next] });
        imported = undefined;
        setSelection({ group: "pip", index: overlays.length });
        setAt(0);
        active.onSeek?.(0);
        return;
      }
      const list = active.doc.clips ?? [];
      if (list.length >= 12)
        throw new GalleryError("Maksimal 12 klip tambahan.");
      active.onImport?.(video.uri);
      active.change({
        clips: [
          ...list,
          { uri: video.uri, start: 0, end: duration, duration, fit: "cover" },
        ],
      });
      imported = undefined;
      setSelection({ group: "clips", index: list.length });
      setAt(0);
      active.onSeek?.(outputDuration(active.doc));
    } catch (e) {
      if (mounted.current)
        setError(
          e instanceof GalleryError
            ? e.message
            : "Gagal menambahkan video. Periksa ruang penyimpanan.",
        );
    } finally {
      if (imported) {
        try {
          const file = localFile(imported);
          if (file.exists) file.delete();
        } catch {
          if (mounted.current)
            setError("Salinan sementara tidak bisa dibersihkan.");
        }
      }
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function duplicate() {
    const source = clip ?? doc;
    const copy = {
      uri: source.uri,
      start: source.start,
      end: source.end,
      duration: source.duration,
      offset,
      transform: { ...inset },
    };
    change({ pip: [...pip, copy] });
    setSelection({ group: "pip", index: pip.length });
    setAt(0);
    onSeek?.(offset);
  }

  function move(delta: number) {
    const target = index + delta;
    if (clip) {
      const next = moveItem(clips, index, target);
      change({ clips: next });
      onSeek?.(clipOffset({ ...doc, clips: next }, target));
    } else if (overlay) change({ pip: moveItem(pip, index, target) });
    setSelection({ group, index: target });
  }

  function trimExtra(start: number, end: number) {
    if (!clip) return;
    const next = clips.map((item, i) =>
      i === index ? { ...item, start, end } : item,
    );
    change({ clips: next });
    onSeek?.(
      offset +
        (clip.start === start ? Math.max(0, clipLength(next[index]) - 100) : 0),
      { ...doc, clips: next },
    );
  }
  function remove() {
    if (clip) {
      const next = clips.filter((_, i) => i !== index);
      const end = outputDuration({ ...doc, clips: next });
      change({
        clips: next,
        pip: pip.map((p) =>
          p.offset < end
            ? p
            : { ...p, offset: Math.max(0, end - (p.end - p.start)) },
        ),
      });
    } else if (overlay) change({ pip: pip.filter((_, i) => index !== i) });
    select(primary);
  }

  return (
    <>
      <Text style={s.label}>
        {section} · {clock(total)}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        <Button
          label="Utama"
          active={group === "primary"}
          onPress={() => select(primary)}
        />
        {clips.map((item, i) => (
          <Button
            key={i}
            label={"Klip " + (i + 2) + " · " + clock(clipLength(item))}
            active={group === "clips" && index === i}
            onPress={() => select({ group: "clips", index: i })}
          />
        ))}
        {pip.map((_, i) => (
          <Button
            key={"pip" + i}
            label={
              pip[i].discord
                ? "Discord"
                : pip[i].facecam
                  ? "Facecam"
                  : "PiP " + (i + 1)
            }
            active={group === "pip" && index === i}
            onPress={() => select({ group: "pip", index: i })}
          />
        ))}
      </ScrollView>
      {section === "Bingkai" && !clip && (
        <>
          <Text style={s.label}>Tata letak cerdas</Text>
          {canUseCall(doc) && (
            <>
              <Button
                label="Obrolan Discord"
                disabled={busy}
                onPress={() => void scanHost(false, true)}
              />
              <Text style={s.hint}>
                Pembicara besar di atas, peserta di bawah. Bingkai utama dan
                lapisan kamera akan diganti.
              </Text>
            </>
          )}
          {canUseSquad(doc) && (
            <>
              <Button
                label="Gaming Squad Otomatis"
                disabled={busy}
                onPress={() => void scanHost()}
              />
              <Button
                disabled={busy}
                label="Gaming Squad"
                onPress={() => {
                  const next = gamingSquad(doc);
                  change({
                    fit: next.fit,
                    transform: next.transform,
                    pip: next.pip,
                  });
                  setAt(0);
                  onSeek?.(0, next);
                }}
              />
              <Text style={s.hint}>
                Susun facecam, baris Discord dan gameplay dari satu rekaman
                16:9.
              </Text>
            </>
          )}
          {overlay?.facecam && !overlay.discord && (
            <Button
              disabled={busy}
              label="Deteksi ulang facecam"
              onPress={() => void scanHost(true)}
            />
          )}
          {!!scanMessage && <Text style={s.hint}>{scanMessage}</Text>}
          {pip.length > 0 ? (
            <LayoutControls
              doc={doc}
              index={
                overlay
                  ? index
                  : Math.max(
                      0,
                      pip.findIndex((p) => !!p.facecam),
                    )
              }
              reverse={reverse}
              flip={flip}
              apply={(patch, at) => {
                change(patch);
                setAt(0);
                onSeek?.(at, { ...doc, ...patch });
              }}
            />
          ) : (
            <Text style={s.hint}>
              Tambahkan video pendamping untuk Gaming, Podcast atau Reaction.
              Audio tetap dari video utama.
            </Text>
          )}
          {pip.length < 2 && (
            <Button
              label={busy ? "Membaca video…" : "Tambah PiP dari galeri"}
              icon="add-outline"
              disabled={busy}
              onPress={() => addClip(true)}
            />
          )}
        </>
      )}
      {overlay?.facecam && (section === "Susun" || section === "Bingkai") && (
        <FacecamControls
          discord={overlay.discord}
          crop={overlay.facecam}
          change={(facecam) => editPip({ facecam })}
          remove={remove}
          only={pip.length === 1}
        />
      )}
      {section === "Susun" && (
        <>
          <View style={[s.row, styles.wrap]}>
            <Button
              label={busy ? "Membaca video…" : "Tambah klip"}
              icon="add-outline"
              disabled={busy || clips.length >= 12}
              onPress={() => addClip()}
            />
            {!overlay && (
              <Button
                label="Salin ke PiP"
                icon="copy-outline"
                disabled={pip.length >= 2 || busy}
                onPress={duplicate}
              />
            )}
          </View>
        </>
      )}
      {!!error && (
        <Text style={s.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
      {section === "Susun" && (
        <>
          <Text style={s.hint}>
            {overlay
              ? "PiP " +
                (index + 1) +
                " · Video di atas klip lain, tanpa suara."
              : "Klip " +
                (clip ? index + 2 : 1) +
                " · " +
                clock(duration) +
                " · " +
                (clip
                  ? "Diputar setelah klip sebelumnya."
                  : "Klip utama selalu diputar pertama.")}
          </Text>
          {group !== "primary" && (
            <View style={[s.row, styles.wrap]}>
              <Button
                label={overlay ? "Turunkan" : "Ke kiri"}
                disabled={index === 0}
                onPress={() => move(-1)}
              />
              <Button
                label={overlay ? "Naikkan" : "Ke kanan"}
                disabled={index === count - 1}
                onPress={() => move(1)}
              />
              <Button label="Hapus" icon="trash-outline" onPress={remove} />
            </View>
          )}
        </>
      )}
      {section === "Kamera" && (
        <>
          {!overlay && (
            <MotionControls
              key={group + index + (clip ?? doc).uri}
              source={clip ?? doc}
              pause={() => onSeek?.(offset)}
              apply={(camera) => editVideo({ camera })}
            />
          )}
        </>
      )}
      {section === "Susun" && (
        <>
          {clip && (
            <>
              <Adjust
                title="Awal klip"
                value={clip.start}
                step={100}
                min={0}
                max={clip.end - 1}
                show={clock}
                apply={(start) => trimExtra(start, clip.end)}
              />
              <Adjust
                title="Akhir klip"
                value={clip.end}
                step={100}
                min={clip.start + 1}
                max={clip.duration}
                show={clock}
                apply={(end) => trimExtra(clip.start, end)}
              />
            </>
          )}
        </>
      )}
      {section === "Kecepatan" && (
        <>
          {!overlay && (
            <>
              <Text style={s.label}>Kecepatan klip</Text>
              <View style={[s.row, styles.wrap]}>
                {[0.5, 0.75, 1, 1.5, 2].map((n) => (
                  <Button
                    key={n}
                    label={n + "×"}
                    active={speed === n}
                    onPress={() => setSpeed(n)}
                  />
                ))}
                <Button
                  label={
                    typeof speed === "object" && !Array.isArray(speed)
                      ? "Ubah kurva"
                      : "Kurva"
                  }
                  active={typeof speed === "object"}
                  onPress={() => {
                    if (typeof speed === "number") setSpeed([speed, 0.5, 2]);
                    else if (!Array.isArray(speed)) {
                      const map = speedMap(
                        clip ? clip.end - clip.start : clipDuration(doc),
                        speed,
                      );
                      setSpeed(
                        [0, 0.5, 1].map(
                          (t) =>
                            map.stepAt(map.toSource(t * map.duration)).rate,
                        ) as [number, number, number],
                      );
                    }
                  }}
                />
              </View>
              {Array.isArray(speed) &&
                speed.map((value, i) => (
                  <Adjust
                    key={i}
                    title={["Awal", "Tengah", "Akhir"][i]}
                    min={0.5}
                    max={2}
                    step={0.25}
                    value={value}
                    show={(v) => v + "×"}
                    apply={(v) => {
                      const next: [number, number, number] = [
                        speed[0],
                        speed[1],
                        speed[2],
                      ];
                      next[i] = v;
                      setSpeed(next);
                    }}
                  />
                ))}
            </>
          )}
        </>
      )}
      {overlay ? (
        <>
          {section === "Latar" && (
            <>
              <CutoutControls
                key={index + ":" + overlay.uri}
                value={overlay.cutout}
                apply={(cutout) => editPip({ cutout })}
              />
            </>
          )}
          {section === "Masker" && (
            <>
              <Text style={s.label}>Masker PiP</Text>
              <View style={[s.row, styles.wrap]}>
                {masks.map((mask, i) => (
                  <Button
                    key={mask}
                    label={["Tanpa", "Lingkaran", "Persegi", "Oval"][i]}
                    active={(overlay.mask ?? "none") === mask}
                    onPress={() => editPip({ mask })}
                  />
                ))}
              </View>
              {overlay.mask && overlay.mask !== "none" && (
                <Adjust
                  title="Ukuran masker"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={overlay.maskSize ?? 1}
                  apply={(maskSize) => editPip({ maskSize })}
                />
              )}
              <Text style={s.label}>Blend mode</Text>
              <View style={[s.row, styles.wrap]}>
                {blends.map((blend) => (
                  <Button
                    key={blend}
                    label={blend[0].toUpperCase() + blend.slice(1)}
                    active={(overlay.blend ?? "normal") === blend}
                    onPress={() => editPip({ blend })}
                  />
                ))}
              </View>
              {Platform.OS === "android" &&
                Platform.Version < 29 &&
                overlay.blend &&
                overlay.blend !== "normal" && (
                  <Text style={s.hint}>
                    Pratinjau blend mode memerlukan Android 10 atau lebih baru.
                    Efek tetap diterapkan saat ekspor.
                  </Text>
                )}
              <Button
                label="Atur ulang masker dan blend"
                icon="refresh-outline"
                onPress={() =>
                  editPip({
                    mask: undefined,
                    maskSize: undefined,
                    blend: undefined,
                  })
                }
              />
            </>
          )}
          {section === "Susun" && (
            <>
              <Adjust
                title="Mulai PiP"
                value={overlay.offset}
                step={500}
                min={0}
                max={Math.max(0, total - 1)}
                show={clock}
                apply={(offset) => {
                  change({
                    pip: pip.map((p, i) =>
                      i === index ? { ...p, offset } : p,
                    ),
                  });
                  onSeek?.(offset);
                }}
              />
            </>
          )}
        </>
      ) : (
        <>
          {section === "Bingkai" && (
            <>
              <View style={[s.row, styles.wrap]}>
                <Button
                  label="Isi layar"
                  active={(clip ?? doc).fit === "cover"}
                  onPress={() => editVideo({ fit: "cover" })}
                />
                <Button
                  label="Pas di layar"
                  active={(clip ?? doc).fit === "contain"}
                  onPress={() => editVideo({ fit: "contain" })}
                />
              </View>
            </>
          )}
          {section === "Susun" && (
            <>
              <Button
                label={
                  fade ? "Pudar di kedua ujung · Aktif" : "Pudar di kedua ujung"
                }
                active={fade}
                onPress={() =>
                  editVideo({ transition: fade ? "none" : "fade" })
                }
              />
              <Text style={s.hint}>
                Untuk transisi antarklip, belah video atau tambah klip lalu
                ketuk + di atas sambungan pada timeline.
              </Text>
            </>
          )}
        </>
      )}
      {section === "Bingkai" && (
        <>
          <Text style={s.label}>Posisi dan gerak</Text>
          {transform.end ? (
            <>
              <Text style={s.label}>Keyframe · {at}%</Text>
              <View style={[s.row, styles.wrap]}>
                {[0, ...points.map((p) => p.at), 100].map((n) => (
                  <Button
                    key={n}
                    label={n === 0 ? "Awal" : n === 100 ? "Akhir" : n + "%"}
                    active={at === n}
                    onPress={() => showPose(n)}
                  />
                ))}
              </View>
              <Adjust
                title="Posisi titik baru"
                min={1}
                max={99}
                value={cursor}
                step={1}
                show={(v) =>
                  v + "% · " + clock(Math.round((v * duration) / 100))
                }
                apply={(v) => {
                  setCursor(v);
                  onSeek?.(
                    offset +
                      Math.min(duration - 1, Math.round((duration * v) / 100)),
                  );
                }}
              />
              <View style={[s.row, styles.wrap]}>
                <Button
                  label={"Tambah " + cursor + "%"}
                  disabled={points.some((p) => p.at === cursor)}
                  onPress={() => {
                    const next = {
                      ...poseAt(transform, cursor, 100),
                      at: cursor,
                    };
                    editVideo({
                      transform: {
                        ...transform,
                        points: [...points, next].sort((a, b) => a.at - b.at),
                      },
                    });
                    showPose(cursor);
                  }}
                />
                {point && (
                  <Button
                    label={"Hapus " + point.at + "%"}
                    onPress={() => {
                      editVideo({
                        transform: {
                          ...transform,
                          points: points.filter((p) => p !== point),
                        },
                      });
                      showPose(0);
                    }}
                  />
                )}
                <Button
                  label="Hapus gerak"
                  onPress={() => {
                    editVideo({
                      transform: {
                        ...transform,
                        end: undefined,
                        points: undefined,
                      },
                    });
                    showPose(0);
                  }}
                />
              </View>
            </>
          ) : (
            <Button
              label="Tambah keyframe akhir"
              icon="diamond-outline"
              onPress={() => {
                editVideo({
                  transform: {
                    ...transform,
                    end: poseAt(transform, 0, duration),
                  },
                });
                showPose(100);
              }}
            />
          )}
          <Adjust
            title="Opasitas"
            value={pose.opacity ?? 1}
            min={0}
            max={1}
            step={0.05}
            apply={(opacity) => updatePose({ opacity })}
          />
          <Adjust
            title="Horizontal"
            value={pose.x}
            min={0}
            max={1}
            step={0.05}
            apply={(x) => updatePose({ x })}
          />
          <Adjust
            title="Vertikal"
            value={pose.y}
            min={0}
            max={1}
            step={0.05}
            apply={(y) => updatePose({ y })}
          />
          <Adjust
            title="Skala"
            value={pose.scale}
            min={0.1}
            max={4}
            step={0.1}
            apply={(scale) => updatePose({ scale })}
          />
          <Adjust
            title="Rotasi"
            value={pose.rotation}
            min={-180}
            max={180}
            step={15}
            show={(n) => n + "°"}
            apply={(rotation) => updatePose({ rotation })}
          />
          <Adjust
            title="Pangkas tiap sisi"
            value={transform.crop}
            min={0}
            max={0.4}
            step={0.05}
            apply={(crop) => editVideo({ transform: { ...transform, crop } })}
          />
          <Button
            label="Atur ulang bingkai dan gerak"
            icon="refresh-outline"
            onPress={() => {
              editVideo({
                transform: overlay ? { ...inset } : { ...centered },
              });
              setAt(0);
            }}
          />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { flexWrap: "wrap" },
  failure: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#201C27",
  },
  warning: { color: "#fff", textAlign: "center" },
});
