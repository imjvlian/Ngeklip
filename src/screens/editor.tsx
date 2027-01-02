import { PreviewSurface } from "./preview-surface";
import { usePreviewVisible } from "./use-preview-visible";
import { SubtitleAnimations } from "./subtitle-animations";
import { subtitleIndex } from "../subtitles";
import { transitionPlan } from "../joins";
import { EffectsPanel } from "./effects-panel";
import { renderEffects } from "../effects";
import { hasLayerMotion, layerFrame, layerBeats } from "../layer-motion";
import { MotionPanel } from "./motion-panel";
import { CanvasTools } from "./canvas-tools";
import {
  manualTools,
  availableTool,
  panelFor,
  type Section,
} from "../editor-groups";
import { localTrim, type LocalSelection } from "../vod";
import { TranscriptPanel } from "./transcript-panel";
import { ColorPanel } from "./color-panel";
import { ColorVideo } from "./color-video";
import { speedMap } from "../speed";
import { activeCamera } from "../camera";
import { usePosition } from "./use-position";
import { OutputTracks, type TrackActions } from "./output-tracks";
import type { Block } from "../tracks";
import { PicturePanel, Pictures } from "./pictures";
import type { Target } from "./video-layers";
import { AudioPanel, AudioPreview } from "./audio-panel";
import { audioTracks, sourceGain } from "../audio";
import { filtered } from "./sound-preview";
import {
  VideoLayers,
  PrimaryTransform,
  Pips,
  AppendedPreview,
} from "./video-layers";
import {
  outputDuration,
  primaryDuration,
  primaryToOutput,
  primaryElapsed,
  appendedAt,
  pipAt,
  outputToPrimary,
  needsPreviewClock,
} from "../video-layers";
import { releaseAssets, projectAssets } from "../project-assets";
import { useSQLiteContext } from "expo-sqlite";
import { Tool, ToolTabs } from "./editor-tools";
import { ExportSheet } from "./export-sheet";
import { editorHistory, initialHistory } from "../history";
import { SegmentControls } from "./segments";
import {
  playbackTime,
  clipDuration,
  normalizeTrim,
  sections,
} from "../timeline";
import { useProjectSave } from "./use-project-save";
import { LayerControls, TextOverlays } from "./layer-controls";

import { saveCover } from "../covers";
import { inspectTracks } from "../video-info";
import { CaptionControls } from "./caption-controls";
import { TemplateForm } from "./template-form";
import { applyEdit, type EditTemplate } from "../edit-template";
import { deviceBuffer } from "../preview-player";
import { SharedPreview, usePreviewProxy } from "./use-preview-proxy";
import { formatSpace } from "../preferences";
import { usePreferences } from "../preferences-store";
import { ClipCanvas } from "./clip-canvas";
import {
  applyPreset,
  textLayers,
  layerPatch,
  type CaptionStyle,
} from "../presets";
import { Timeline } from "./timeline";
import { useEvent, useEventListener } from "expo";

import { useVideoPlayer, VideoView } from "expo-video";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useReducer,
  useRef,
} from "react";
import {
  Alert,
  ScrollView,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { usePreventRemove } from "expo-router";
import {
  clock,
  demo,
  initialStyle,
  localSource,
  type ProjectDocument,
} from "../clip";
import { localFile, playbackSource } from "../gallery";

import { Button, useAppearance } from "./ui";

type Props = {
  downloaded?: boolean;
  selection?: LocalSelection;
  startInAI?: boolean;
  preset?: CaptionStyle;
  editTemplate?: EditTemplate;
  uri: string;
  fileName?: string;
  original?: ProjectDocument;
  id?: number;
  close: (saved?: boolean) => void;
};

export default function Editor({
  downloaded,
  selection,
  startInAI,
  preset,
  editTemplate,
  uri,
  fileName,
  original,
  id,
  close,
}: Props) {
  const { s, colors } = useAppearance();
  const [fullscreen, expand] = useState(false);
  const [area, measure] = useState({ width: 340, height: 650 });
  const panel = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const controlsY = useRef(0);
  const revealControls = useRef(!!startInAI);
  const canvasHeight = Math.max(
    72,
    Math.min(
      (area.width * 16) / 9,
      fullscreen
        ? area.height - 54
        : Math.min(area.height * 0.5, area.height - 310),
    ),
  );
  const locateControls = useCallback((event: LayoutChangeEvent) => {
    controlsY.current = event.nativeEvent.layout.y;
    if (revealControls.current) {
      revealControls.current = false;
      panel.current?.scrollTo({ y: controlsY.current, animated: true });
    }
  }, []);
  function choose(name: Section, reveal = true) {
    setQuick(undefined);
    if (name === "Potong") {
      jumpPrimary();
      setVideoTarget({ group: "primary", index: 0 });
    }
    setSection(name);
    if (reveal) setCompact(false);
    revealControls.current =
      reveal && (compact || (name === "Potong") !== (tab === "Potong"));
    if (!reveal) return;
    if (!revealControls.current)
      panel.current?.scrollTo({
        y: controlsY.current,
        animated: true,
      });
  }

  const [playbackUri] = useState(() =>
    localSource.safeParse(uri).success ? playbackSource(uri) : uri,
  );
  const [history, dispatch] = useReducer(editorHistory, null, () =>
    initialHistory(
      original
        ? preset && !editTemplate
          ? applyPreset(original, preset)
          : original
        : {
            ...initialStyle,
            caption: uri === demo ? "Senja hari ini" : "",
            ...(editTemplate ? { caption: "" } : preset),
            uri,
            fileName,
            start: 0,
            end: 0,
            duration: 0,
          },
    ),
  );
  const { doc } = history;
  const db = useSQLiteContext();
  const [assets] = useState(() => new Set(projectAssets(original ?? doc)));
  const [extra, setExtra] = useState<number | null>(null);
  const [playingExtra, setPlayingExtra] = useState(false);
  const primary = primaryDuration(doc);
  const total = outputDuration(doc);
  const appended = extra !== null && total > primary;
  function pause() {
    player.pause();
    setPlayingExtra(false);
  }
  function seekOutput(ms: number, next = doc) {
    pause();
    const size = outputDuration(next);
    ms = Math.max(0, Math.min(size - 1, ms));
    if (ms >= primaryDuration(next) && ms > 0) {
      setExtra(ms);
      return;
    }
    setExtra(null);
    player.currentTime = outputToPrimary(next, ms) / 1000;
  }
  function playFrom(ms: number) {
    seekOutput(ms);
    if (ms >= primary && total > primary) setPlayingExtra(true);
    else player.play();
  }
  function advance() {
    if (total > primary && !appended) {
      player.pause();
      setExtra(primary);
      setPlayingExtra(true);
    }
  }
  function jumpPrimary() {
    setExtra(null);
    setPlayingExtra(false);
  }

  const [videoTarget, setVideoTarget] = useState<Target>({
    group: "primary",
    index: 0,
  });
  const [audioUri, setAudioUri] = useState("");
  const music = audioTracks(doc.audio);
  const audioIndex = music.findIndex((t) => t.uri === audioUri);
  const [imageIndex, setImageIndex] = useState(0);
  const [requestedEffect, selectEffect] = useState(0);
  const [motionTarget, setMotionTarget] = useState<string | null>(null);
  const effectIndex = Math.max(
    0,
    Math.min(requestedEffect, (doc.effects?.length ?? 0) - 1),
  );
  const [cueIndex, setCueIndex] = useState(0);
  const [selected, select] = useState("");
  const layers = useMemo(() => textLayers(doc), [doc]);
  const active = layers.find((layer) => layer.id === selected) ?? layers[0];
  function editText(patch: Partial<CaptionStyle>) {
    change(
      layerPatch(
        layers.map((layer) =>
          layer.id === active?.id ? { ...layer, ...patch } : layer,
        ),
      ),
    );
  }
  const visible = usePreviewVisible();
  const [speechBusy, setSpeechBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const previewActive = visible && !exporting && !speechBusy;
  const [makingTemplate, setMakingTemplate] = useState(false);
  const [info, setInfo] = useState("");
  const [fileSize] = useState(() =>
    localSource.safeParse(uri).success ? localFile(uri).size : null,
  );
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [compact, setCompact] = useState(!startInAI && uri !== demo && !preset);
  const [quick, setQuick] = useState<Block>();
  const [requested, setSection] = useState<Section>(
    startInAI ? "Transkrip" : uri === demo || preset ? "Tulis" : "Potong",
  );
  const context = {
    pip: videoTarget.group === "pip" && !!doc.pip?.[videoTarget.index],
    clip: videoTarget.group === "clips" && !!doc.clips?.[videoTarget.index],
    track: audioIndex >= 0,
    text: !!active,
  };
  const section = availableTool(requested, context);
  const tab = panelFor(section);

  const preview = usePreferences((state) => state.values.preview);
  const player = useVideoPlayer(
    uri === demo
      ? require("../../assets/senja.mp4")
      : { uri: playbackUri, contentType: "progressive" },
    (p) => {
      p.bufferOptions = deviceBuffer("main", preview);
      p.preservesPitch = true;
      p.audioMixingMode = "mixWithOthers";
    },
  );
  const proxy = usePreviewProxy(
    player,
    uri,
    playbackUri,
    ready && previewActive && !saving && !appended,
    !!doc.pip?.length,
  );
  const analyzed =
    hasLayerMotion(doc) ||
    !!doc.effects?.some((e) => e.intensity > 0) ||
    !!activeCamera(doc) ||
    !!doc.subtitles?.animation ||
    !!doc.segments?.some((p) => p.entry) ||
    !!doc.clips?.[0]?.entry;
  useEffect(() => {
    if (!previewActive) {
      player.pause();
      setPlayingExtra(false);
    }
    player.timeUpdateEventInterval = !previewActive
      ? 0
      : analyzed
        ? 1 / 30
        : 0.1;
  }, [player, analyzed, previewActive]);
  const length = clipDuration(doc);
  const rates = useMemo(() => speedMap(length, doc.speed), [length, doc.speed]);
  const syncRate = useCallback(
    (ms: number) => {
      const rate = rates.stepAt(primaryElapsed(doc, ms)).rate;
      if (Math.abs(player.playbackRate - rate) > 0.0001)
        player.playbackRate = rate;
    },
    [rates, doc, player],
  );
  useEffect(() => {
    if (ready) syncRate(player.currentTime * 1000);
  }, [ready, player, syncRate]);
  const initialStatus = useMemo(() => ({ status: player.status }), [player]);
  const { status } = useEvent(player, "statusChange", initialStatus);
  const [dirty, setDirty] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const store = useProjectSave(
    id,
    doc,
    ready && dirty && !saving && !leaving && !confirming,
  );
  function travel(type: "undo" | "redo") {
    setQuick(undefined);
    pause();
    jumpPrimary();
    setDirty(true);
    dispatch({ type });
  }
  const allowExit = usePreventRemove(!leaving, () => {
    if (!saving) goBack();
  });
  function finish(saved = false) {
    setLeaving(true);
    allowExit();
    void releaseAssets(db, assets).catch(() =>
      Alert.alert("Salinan media belum bisa dibersihkan."),
    );
    close(saved || store.hasProject);
  }
  function goBack() {
    if (fullscreen) {
      expand(false);
      return;
    }
    if (store.pending.current || saving) return;
    if ((!dirty && !(original && preset)) || store.saved || !ready)
      return finish();
    setConfirming(true);
    Alert.alert(
      "Tinggalkan editor?",
      "Perubahan terakhir belum tersimpan. Simpan otomatis sebelumnya tetap ada.",
      [
        {
          text: "Lanjut edit",
          style: "cancel",
          onPress: () => setConfirming(false),
        },
        {
          text: "Simpan",
          onPress: () => {
            setConfirming(false);
            void save();
          },
        },
        {
          text: "Buang perubahan",
          style: "destructive",
          onPress: () => finish(),
        },
      ],
    );
  }
  function change(patch: Partial<ProjectDocument>) {
    setQuick(undefined);
    setDirty(true);
    dispatch({ type: "edit", patch });
    setError("");
  }

  useEventListener(player, "sourceLoad", (event) => {
    if (ready) return;
    const track = inspectTracks(event.availableVideoTracks);
    if (track.error) return setError(track.error);
    const duration = Math.round(event.duration * 1000);
    if (!Number.isSafeInteger(duration) || duration <= 0)
      return setError("Durasi video tidak tersedia.");
    setInfo(
      [
        clock(duration).split(".")[0],
        ...(track.details ?? []),
        fileSize ? formatSpace(fileSize) : null,
      ]
        .filter(Boolean)
        .join(" · "),
    );
    let trim;
    try {
      trim = selection ? localTrim(selection, duration) : undefined;
    } catch {
      return setError(
        "Rentang melebihi durasi file lokal (" +
          clock(duration) +
          "). Kembali dan pilih rentang yang lebih pendek atau file lengkap.",
      );
    }
    const start =
      trim?.start ??
      (original && original.start < duration ? original.start : 0);
    const loaded: ProjectDocument = {
      ...doc,
      version: 1,
      duration,
      ...normalizeTrim(doc, {
        start,
        end: Math.min(original?.end ?? duration, duration),
      }),
      ...trim,
      layers: doc.layers?.map((l) =>
        l.timing === "output"
          ? l
          : {
              ...l,
              start: Math.min(l.start, duration - 1),
              end: Math.min(l.end, duration),
            },
      ),
    };
    dispatch({ type: "load", doc: loaded });
    let applied = false;
    let initialPosition = start;
    if (editTemplate) {
      try {
        const patch = applyEdit(loaded, editTemplate);
        if ("timeline" in editTemplate) {
          dispatch({ type: "load", doc: patch });
          initialPosition = patch.start;
        } else dispatch({ type: "edit", patch });
        const focus = patch.layers?.[editTemplate.exampleIndex];
        if (focus) select(focus.id);
        applied = true;
      } catch {
        Alert.alert(
          "Template tidak cocok",
          "Proyek dibuka tanpa kombinasi edit.",
        );
      }
    }
    player.currentTime = initialPosition / 1000;
    // Opening an existing project with a template is a preview until the user saves or edits.
    setDirty(!!trim || !!downloaded || (applied && !original));
    setReady(true);
  });
  useEventListener(player, "timeUpdate", (e) => {
    if (!ready || !previewActive) return;
    const ms = Math.round(e.currentTime * 1000);
    if (typeof doc.speed === "object") syncRate(ms);
    if (!player.playing) return;
    const next = playbackTime(doc, ms);
    if (next === null) {
      player.pause();
      advance();
    } else if (next !== ms) player.currentTime = next / 1000;
  });
  useEventListener(player, "playToEnd", () => {
    if (previewActive) advance();
  });
  async function save() {
    if (saving || store.pending.current) return;
    pause();
    setSaving(true);
    if (!(await store.persist())) {
      setSaving(false);
      return;
    }
    await saveCover(player, uri, doc.duration).catch(() => undefined);
    finish(true);
  }
  return (
    <SharedPreview.Provider value={proxy}>
      <View
        style={{ flex: 1 }}
        onLayout={(e) => measure(e.nativeEvent.layout)}
        pointerEvents={saving ? "none" : "auto"}
      >
        {!fullscreen && (
          <View
            style={[
              s.row,
              { paddingHorizontal: 6, paddingVertical: 4, gap: 0 },
            ]}
          >
            <Tool
              name="chevron-back"
              label="Kembali"
              disabled={saving || store.writing}
              onPress={goBack}
            />
            <Tool
              name="arrow-undo"
              label="Urungkan"
              disabled={!history.past.length}
              onPress={() => travel("undo")}
            />
            <Tool
              name="arrow-redo"
              label="Ulangi"
              disabled={!history.future.length}
              onPress={() => travel("redo")}
            />
            <Text
              numberOfLines={1}
              style={[s.hint, { flex: 1, textAlign: "center" }]}
            >
              {compact
                ? "Timeline"
                : tab === "Teks" && active
                  ? "Teks " + (layers.indexOf(active) + 1)
                  : tab === "Audio"
                    ? audioIndex < 0
                      ? "Suara asli"
                      : "Audio " + (audioIndex + 1)
                    : tab === "Gambar" && doc.images?.length
                      ? "Gambar " + (imageIndex + 1)
                      : tab === "Bingkai" || tab === "Warna"
                        ? context.pip
                          ? "PiP " + (videoTarget.index + 1)
                          : videoTarget.group === "clips"
                            ? "Klip " + (videoTarget.index + 2)
                            : "Utama"
                        : tab === "AI"
                          ? "Momen"
                          : section}
            </Text>
            <Tool
              name="layers-outline"
              label="Simpan proyek sebagai template"
              disabled={!ready || saving || status === "error"}
              onPress={() => {
                pause();
                setMakingTemplate(true);
              }}
            />
            <Tool
              name={store.saved ? "cloud-done-outline" : "save-outline"}
              label="Simpan proyek"
              disabled={!ready || saving || store.writing || status === "error"}
              onPress={save}
            />
            <View style={{ marginHorizontal: 5 }}>
              <Button
                label="Ekspor"
                active
                icon="arrow-up"
                disabled={!ready || saving || status === "error"}
                onPress={() => {
                  pause();
                  setExporting(true);
                }}
              />
            </View>
          </View>
        )}
        <View
          style={{
            backgroundColor: fullscreen ? "#000" : colors.page,
            justifyContent: "center",
            flexGrow: fullscreen ? 1 : 0,
          }}
        >
          <ClipCanvas
            canvasHeight={canvasHeight}
            doc={doc}
            hideCaption
            overlays={
              ready && previewActive ? (
                <TextOverlays
                  extra={appended ? extra : null}
                  player={player}
                  doc={doc}
                  layers={layers}
                  active={active}
                  select={select}
                  change={change}
                  editing={!fullscreen && !compact && tab === "Teks"}
                />
              ) : null
            }
          >
            <CanvasTools
              doc={doc}
              player={player}
              extra={appended ? extra : null}
              target={
                !ready || !previewActive || fullscreen || compact
                  ? undefined
                  : tab === "Gambar"
                    ? { group: "images", index: imageIndex }
                    : tab === "Bingkai" || tab === "Warna"
                      ? videoTarget
                      : undefined
              }
              change={change}
              pause={pause}
            >
              {(previewDoc) =>
                previewActive && (
                  <PreviewSurface height={canvasHeight} doc={previewDoc}>
                    <PreviewVideo
                      player={player}
                      doc={previewDoc}
                      extra={appended ? Math.min(total, extra!) : null}
                      playingExtra={playingExtra}
                      onTime={setExtra}
                      onEnd={() => setPlayingExtra(false)}
                      onError={(msg) => {
                        setError(msg);
                        jumpPrimary();
                      }}
                    />
                  </PreviewSurface>
                )
              }
            </CanvasTools>
          </ClipCanvas>
        </View>
        {status === "error" ? (
          <Text style={s.error}>Video gagal diputar. Coba MP4 lain.</Text>
        ) : (
          !ready && !error && <Text style={s.hint}>Memuat video…</Text>
        )}
        {!!error && <Text style={s.error}>{error}</Text>}
        {ready && (
          <>
            <PlayBar
              extra={appended ? extra : null}
              playingExtra={playingExtra}
              setPlayingExtra={setPlayingExtra}
              restart={jumpPrimary}
              player={player}
              doc={doc}
              fullscreen={fullscreen}
              toggle={() => expand((v) => !v)}
            />
            {!fullscreen && (
              <>
                <ScrollView
                  ref={panel}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  contentContainerStyle={{
                    paddingHorizontal: 12,
                    gap: 9,
                    paddingBottom: 24,
                  }}
                >
                  {store.failed ? (
                    <Text style={s.error}>
                      Gagal menyimpan. Periksa ruang kosong lalu tekan Simpan
                      proyek.
                    </Text>
                  ) : null}
                  <Transport
                    jumpPrimary={jumpPrimary}
                    player={player}
                    doc={doc}
                    change={change}
                    showTrim={!compact && tab === "Potong"}
                    locateControls={locateControls}
                    extra={appended ? extra : null}
                    actions={{
                      compact,
                      playFrom,
                      seekOutput,
                      pause,
                      audioUri:
                        compact && quick?.group === "music"
                          ? music[quick.index]?.uri
                          : audioUri,
                      selected: compact
                        ? quick && quick.group + quick.index
                        : tab === "Efek"
                          ? (motionTarget ?? "effects" + effectIndex)
                          : tab === "Subtitle"
                            ? "subtitles" + cueIndex
                            : tab === "Audio"
                              ? audioIndex < 0
                                ? "source0"
                                : "music" + audioIndex
                              : tab === "Gambar"
                                ? "images" + imageIndex
                                : tab === "Bingkai" || tab === "Warna"
                                  ? videoTarget.group + videoTarget.index
                                  : tab === "Teks"
                                    ? "text" + layers.indexOf(active)
                                    : undefined,
                      open: (block, reveal = true) => {
                        const { group, index } = block;
                        if (
                          compact &&
                          (!reveal ||
                            quick?.group !== group ||
                            quick.index !== index)
                        ) {
                          setQuick(block);
                          return;
                        }
                        if (group === "effects") {
                          setMotionTarget(null);
                          selectEffect(index);
                          choose("Efek", reveal);
                        } else if (
                          !compact &&
                          tab === "Efek" &&
                          motionTarget &&
                          [
                            "primary",
                            "clips",
                            "pip",
                            "images",
                            "text",
                          ].includes(group)
                        ) {
                          setMotionTarget(
                            group + (group === "primary" ? 0 : index),
                          );
                          choose("Efek", reveal);
                        } else if (group === "subtitles") {
                          setCueIndex(index);
                          choose("Subtitle", reveal);
                        } else if (group === "text") {
                          select(layers[index].id);
                          choose("Tulis", reveal);
                        } else if (group === "images") {
                          setImageIndex(index);
                          choose("Gambar", reveal);
                        } else if (group === "music" || group === "source") {
                          setAudioUri(
                            group === "music" ? (music[index]?.uri ?? "") : "",
                          );
                          choose("Mixer", reveal);
                        } else {
                          setVideoTarget({ group, index });
                          choose(tab === "Warna" ? "Warna" : "Bingkai", reveal);
                        }
                      },
                    }}
                  />
                  {!compact && tab !== "Potong" && (
                    <View style={s.card} onLayout={locateControls}>
                      {tab === "Gambar" && (
                        <PicturePanel
                          doc={doc}
                          index={imageIndex}
                          select={setImageIndex}
                          pause={pause}
                          change={change}
                          onImport={(uri) => assets.add(uri)}
                          seek={seekOutput}
                          current={() =>
                            appended
                              ? extra!
                              : primaryToOutput(
                                  doc,
                                  Math.round(player.currentTime * 1000),
                                )
                          }
                        />
                      )}
                      {(tab === "Transkrip" ||
                        tab === "AI" ||
                        tab === "Subtitle") && (
                        <TranscriptPanel
                          suspendPreview={setSpeechBusy}
                          panel={tab}
                          cueIndex={cueIndex}
                          selectCue={setCueIndex}
                          go={(to) => choose(to)}
                          doc={doc}
                          change={change}
                          pause={pause}
                          seek={seekOutput}
                        />
                      )}
                      {tab === "Audio" && (
                        <AudioPanel
                          section={section}
                          selectedUri={audioUri}
                          onSelect={(uri) => {
                            setAudioUri(uri);
                            if (section === "Tambah") choose("Mixer");
                          }}
                          current={() =>
                            appended
                              ? extra!
                              : primaryToOutput(
                                  doc,
                                  Math.round(player.currentTime * 1000),
                                )
                          }
                          doc={doc}
                          change={change}
                          pause={pause}
                          onImport={(uri) => assets.add(uri)}
                          seek={seekOutput}
                        />
                      )}
                      {tab === "Efek" && (
                        <EffectTools
                          motionTarget={motionTarget}
                          setMotionTarget={setMotionTarget}
                          doc={doc}
                          player={player}
                          extra={appended ? extra : null}
                          change={change}
                          seek={seekOutput}
                          play={playFrom}
                          pause={pause}
                          index={effectIndex}
                          select={selectEffect}
                        />
                      )}
                      {tab === "Warna" && (
                        <ColorPanel
                          doc={doc}
                          target={videoTarget}
                          select={setVideoTarget}
                          change={change}
                          seek={seekOutput}
                        />
                      )}
                      {tab === "Bingkai" && (
                        <VideoLayers
                          section={section}
                          selection={videoTarget}
                          setSelection={setVideoTarget}
                          doc={doc}
                          change={change}
                          onSeek={seekOutput}
                          onImport={(uri) => assets.add(uri)}
                        />
                      )}
                      {tab === "Animasi" && (
                        <LiveSubtitleAnimations
                          doc={doc}
                          change={change}
                          player={player}
                          extra={appended ? extra : null}
                          ai={() =>
                            choose(doc.transcript ? "Subtitle" : "Transkrip")
                          }
                          play={playFrom}
                        />
                      )}
                      {tab === "Teks" && (
                        <>
                          {active && (
                            <View style={s.row}>
                              {manualTools.map((item) => (
                                <Button
                                  key={item}
                                  label={item}
                                  active={section === item}
                                  onPress={() => choose(item)}
                                />
                              ))}
                            </View>
                          )}
                          <LayerControls
                            details={section === "Lapisan"}
                            onAdd={() => choose("Tulis")}
                            extra={appended ? extra : null}
                            seek={seekOutput}
                            player={player}
                            doc={doc}
                            layers={layers}
                            active={active}
                            select={select}
                            change={change}
                          />
                          {active && (
                            <>
                              {section !== "Lapisan" && (
                                <CaptionControls
                                  doc={active}
                                  change={editText}
                                  styleOnly={section === "Gaya"}
                                  textOnly={section === "Tulis"}
                                />
                              )}
                            </>
                          )}
                          {section === "Gaya" && (
                            <Button
                              icon="layers-outline"
                              label="Simpan sebagai template"
                              onPress={() => {
                                pause();
                                setMakingTemplate(true);
                              }}
                            />
                          )}
                        </>
                      )}
                    </View>
                  )}
                  <Text style={s.hint}>
                    {info}
                    {proxy ? " · Pratinjau ringan" : ""} ·{" "}
                    {store.writing
                      ? "Menyimpan…"
                      : store.saved
                        ? "Tersimpan"
                        : dirty
                          ? "Menunggu penyimpanan otomatis…"
                          : "Simpan otomatis aktif"}
                  </Text>
                </ScrollView>
                <ToolTabs
                  selection={quick}
                  apply={(tool) => {
                    if (!quick) return;
                    pause();
                    const { group, index } = quick;
                    if (tool === "Gerak") {
                      setMotionTarget(
                        group + (group === "primary" ? 0 : index),
                      );
                      choose("Efek");
                      return;
                    }
                    if (
                      group === "primary" ||
                      group === "clips" ||
                      group === "pip"
                    )
                      setVideoTarget({ group, index });
                    if (group === "text") select(layers[index].id);
                    if (group === "images") setImageIndex(index);
                    if (group === "music" || group === "source")
                      setAudioUri(
                        group === "music" ? (music[index]?.uri ?? "") : "",
                      );
                    if (group === "subtitles") setCueIndex(index);
                    if (group === "effects") {
                      selectEffect(index);
                      setMotionTarget(null);
                    }
                    choose(tool);
                  }}
                  section={section}
                  context={context}
                  compact={compact}
                  timeline={() => {
                    setQuick(undefined);
                    revealControls.current = false;
                    setCompact(true);
                    panel.current?.scrollTo({ y: 0, animated: true });
                  }}
                  choose={(name) => {
                    if (name === "Warna") {
                      const now = appended
                        ? extra!
                        : primaryToOutput(
                            doc,
                            Math.round(player.currentTime * 1000),
                          );
                      const pip =
                        videoTarget.group === "pip"
                          ? doc.pip?.[videoTarget.index]
                          : undefined;
                      if (!pip || pipAt(pip, now) === null) {
                        const clip = appendedAt(doc, now);
                        setVideoTarget(
                          clip
                            ? { group: "clips", index: clip.index }
                            : { group: "primary", index: 0 },
                        );
                      }
                    }
                    choose(name);
                  }}
                />
              </>
            )}
          </>
        )}
      </View>
      {exporting && <ExportSheet doc={doc} close={() => setExporting(false)} />}
      {makingTemplate && (
        <TemplateForm
          seed={active}
          project={doc}
          selected={active?.id}
          close={() => setMakingTemplate(false)}
          saved={() => {
            setMakingTemplate(false);
            Alert.alert(
              "Template tersimpan",
              "Buka Template Saya untuk memakainya kembali.",
            );
          }}
        />
      )}
    </SharedPreview.Provider>
  );
}

const GalleryControls = memo(SubtitleAnimations);
function LiveSubtitleAnimations({
  player,
  extra,
  ...props
}: Omit<React.ComponentProps<typeof SubtitleAnimations>, "ms"> & {
  player: ReturnType<typeof useVideoPlayer>;
  extra: number | null;
}) {
  const now = usePosition(player, extra === null);
  const time = extra ?? primaryToOutput(props.doc, now);
  const cues = props.doc.subtitles?.cues;
  const cue = cues && cues[subtitleIndex(cues, time)];
  return <GalleryControls {...props} ms={cue?.[0] ?? time} />;
}
function EffectTools({
  motionTarget,
  setMotionTarget,
  player,
  extra,
  ...props
}: Omit<React.ComponentProps<typeof EffectsPanel>, "now"> & {
  motionTarget: string | null;
  setMotionTarget: (target: string | null) => void;
  player: ReturnType<typeof useVideoPlayer>;
  extra: number | null;
}) {
  const { s } = useAppearance();
  const now = usePosition(player, extra === null && !motionTarget);
  return (
    <>
      <View style={s.row}>
        <Button
          label="Efek video"
          active={!motionTarget}
          onPress={() => setMotionTarget(null)}
        />
        <Button
          label="Animasi lapisan"
          active={!!motionTarget}
          onPress={() => setMotionTarget(motionTarget ?? "primary0")}
        />
      </View>
      {motionTarget ? (
        <MotionPanel
          {...props}
          target={motionTarget}
          choose={setMotionTarget}
        />
      ) : (
        <EffectsPanel
          {...props}
          now={extra ?? primaryToOutput(props.doc, now)}
        />
      )}
    </>
  );
}

function Transport({
  jumpPrimary,
  player,
  doc,
  change,
  showTrim,
  locateControls,
  extra,
  actions,
}: {
  player: ReturnType<typeof useVideoPlayer>;
  doc: ProjectDocument;
  change: (patch: Partial<ProjectDocument>) => void;
  jumpPrimary: () => void;
  showTrim: boolean;
  locateControls: (event: LayoutChangeEvent) => void;
  extra: number | null;
  actions: TrackActions;
}) {
  const { s } = useAppearance();
  const duration = doc.duration;
  const now = Math.min(doc.duration, usePosition(player));
  const seek = useCallback(
    (ms: number) => {
      jumpPrimary();
      player.pause();
      player.currentTime = Math.max(0, Math.min(doc.duration, ms)) / 1000;
    },
    [player, doc.duration, jumpPrimary],
  );

  // Only redraw the cut panel when the active section or available tools change.
  const parts = useMemo(() => sections(doc), [doc]);
  const index = parts.findIndex((p) => p.start <= now && now < p.end);
  const canSplit = index >= 0 && parts[index].start < now && parts.length < 64;
  const canStart = now < doc.end,
    canEnd = now > doc.start;
  const trimControls = useMemo(() => {
    const readTime = () =>
      Math.max(0, Math.min(duration, Math.round(player.currentTime * 1000)));
    return (
      showTrim && (
        <View style={s.card} onLayout={locateControls}>
          <SegmentControls
            doc={doc}
            index={index}
            canSplit={canSplit}
            readTime={readTime}
            seek={seek}
            change={change}
          />
          <Text style={s.hint}>
            Geser pegangan merah muda untuk memotong klip.
          </Text>
          <Text style={s.time}>
            {clock(doc.start)} — {clock(doc.end)}
          </Text>
          <Text style={s.hint}>
            Durasi klip · {clock(primaryDuration(doc))}
          </Text>
          <View style={s.row}>
            <Button label="−0,1 dtk" onPress={() => seek(readTime() - 100)} />
            <Button label="+0,1 dtk" onPress={() => seek(readTime() + 100)} />
            <Button
              label="Ulang"
              onPress={() => {
                seek(0);
                change({ start: 0, end: duration, segments: undefined });
              }}
            />
          </View>
          <View style={s.row}>
            <Button
              label="Tandai awal"
              disabled={!canStart}
              onPress={() => {
                player.pause();
                const ms = readTime();
                if (ms < doc.end) change({ start: ms });
              }}
            />
            <Button
              label="Tandai akhir"
              disabled={!canEnd}
              onPress={() => {
                player.pause();
                const ms = readTime();
                if (ms > doc.start) change({ end: ms });
              }}
            />
          </View>
        </View>
      )
    );
  }, [
    showTrim,
    locateControls,
    s,
    doc,
    player,
    duration,
    change,
    seek,
    index,
    canSplit,
    canStart,
    canEnd,
  ]);

  return (
    <>
      <Timeline
        doc={doc}
        player={player}
        now={now}
        trim={showTrim}
        seek={seek}
        change={change}
      />
      <OutputTracks
        doc={doc}
        now={extra ?? primaryToOutput(doc, now)}
        actions={actions}
        change={change}
      />
      {trimControls}
    </>
  );
}

function TimeReadout({
  player,
  doc,
  extra,
}: {
  player: ReturnType<typeof useVideoPlayer>;
  doc: ProjectDocument;
  extra: number | null;
}) {
  const { s } = useAppearance();
  const now = usePosition(player, extra === null);
  return (
    <Text style={[s.time, { flex: 1 }]}>
      {clock(extra ?? primaryToOutput(doc, now))} / {clock(outputDuration(doc))}
    </Text>
  );
}
function PlayBar({
  extra,
  playingExtra,
  setPlayingExtra,
  restart,
  doc,
  player,
  fullscreen,
  toggle,
}: {
  doc: ProjectDocument;
  player: ReturnType<typeof useVideoPlayer>;
  extra: number | null;
  playingExtra: boolean;
  setPlayingExtra: (v: boolean) => void;
  restart: () => void;
  fullscreen: boolean;
  toggle: () => void;
}) {
  const { s } = useAppearance();
  const initialPlaying = useMemo(
    () => ({ isPlaying: player.playing }),
    [player],
  );
  const { isPlaying } = useEvent(player, "playingChange", initialPlaying);
  const playing = extra === null ? isPlaying : playingExtra;
  function togglePlay() {
    if (extra !== null) {
      if (extra < outputDuration(doc)) {
        setPlayingExtra(!playingExtra);
        return;
      }
      restart();
      player.currentTime = outputToPrimary(doc, 0) / 1000;
      player.play();
      return;
    }
    if (isPlaying) return player.pause();
    const now = Math.round(player.currentTime * 1000);
    const next = playbackTime(doc, now) ?? playbackTime(doc, 0) ?? doc.start;
    if (next !== now) player.currentTime = next / 1000;
    player.play();
  }
  return (
    <View style={[s.row, { paddingHorizontal: 10, gap: 2 }]}>
      <Tool
        name={playing ? "pause" : "play"}
        label={playing ? "Jeda" : "Putar klip"}
        onPress={togglePlay}
      />
      <TimeReadout player={player} doc={doc} extra={extra} />
      <Tool
        name="play-back-outline"
        label="Awal klip"
        onPress={() => {
          player.pause();
          restart();
          player.currentTime = (playbackTime(doc, 0) ?? doc.start) / 1000;
        }}
      />
      <Tool
        name={fullscreen ? "contract-outline" : "expand-outline"}
        label={fullscreen ? "Tutup layar penuh" : "Layar penuh"}
        onPress={toggle}
      />
    </View>
  );
}
const SourceVideo = memo(function SourceVideo({
  player,
  fit,
}: {
  player: ReturnType<typeof useVideoPlayer>;
  fit: ProjectDocument["fit"];
}) {
  return (
    <VideoView
      player={player}
      nativeControls={false}
      surfaceType="textureView"
      contentFit={fit}
      style={{ position: "absolute", inset: 0 }}
    />
  );
});

function PreviewVideo({
  doc,
  player,
  extra,
  playingExtra,
  onTime,
  onEnd,
  onError,
}: {
  doc: ProjectDocument;
  player: ReturnType<typeof useVideoPlayer>;
  extra: number | null;
  playingExtra: boolean;
  onTime: (t: number) => void;
  onEnd: () => void;
  onError: (msg: string) => void;
}) {
  const initialPlaying = useMemo(
    () => ({ isPlaying: player.playing }),
    [player],
  );
  const { isPlaying } = useEvent(player, "playingChange", initialPlaying);
  const now = usePosition(player, extra === null && needsPreviewClock(doc));
  const time = extra ?? primaryToOutput(doc, now);
  const playing = extra === null ? isPlaying : playingExtra;
  const joins = useMemo(() => transitionPlan(doc), [doc]);
  const beats = useMemo(() => layerBeats(doc), [doc]);
  const effects = useMemo(
    () => renderEffects(doc.effects, outputDuration(doc)),
    [doc],
  );
  const sourceMs = activeCamera(doc) ? now : 0;
  const motionTime =
    doc.layerMotion ||
    doc.transform?.end ||
    doc.transform?.points?.length ||
    doc.transition === "fade"
      ? time
      : 0;
  const primary = useMemo(
    () => (
      <PrimaryTransform
        camera={activeCamera(doc)}
        frame={
          doc.layerMotion &&
          layerFrame(
            doc.layerMotion,
            motionTime,
            0,
            primaryDuration(doc),
            beats,
          )
        }
        sourceMs={sourceMs}
        transform={doc.transform}
        transition={doc.transition}
        time={motionTime}
        duration={primaryDuration(doc)}
      >
        <ColorVideo grade={doc.grade}>
          <SourceVideo
            player={player}
            fit={activeCamera(doc)?.mode === "speaker" ? "contain" : doc.fit}
          />
        </ColorVideo>
      </PrimaryTransform>
    ),
    [doc, player, sourceMs, motionTime, beats],
  );
  const frame = joins.find((p) => Math.abs(time - p.cut) < p.half);
  return (
    <>
      <ColorVideo
        effects={effects}
        time={time}
        join={
          frame ? [frame.effect, (time - frame.cut) / frame.half] : undefined
        }
      >
        {primary}
        {extra !== null && (
          <AppendedPreview
            beats={beats}
            volume={
              filtered(doc.audio?.source)
                ? 0
                : sourceGain(doc.audio, time, outputDuration(doc))
            }
            doc={doc}
            time={time}
            playing={playing}
            onTime={onTime}
            onEnd={onEnd}
            onError={onError}
          />
        )}
      </ColorVideo>
      <AudioPreview doc={doc} player={player} time={time} playing={playing} />
      <Pips doc={doc} time={time} playing={playing} beats={beats} />
      <Pictures doc={doc} time={time} beats={beats} />
    </>
  );
}
