import { LayerControls, TextOverlays } from "./layer-controls";

import { saveCover } from "../covers";
import { inspectTracks } from "../video-info";
import { CaptionControls } from "./caption-controls";
import { TemplateForm } from "./template-form";
import { bufferFor, formatSpace } from "../preferences";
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
import { useSQLiteContext } from "expo-sqlite";
import { useVideoPlayer, VideoView } from "expo-video";
import { useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { usePreventRemove } from "expo-router";
import {
  clock,
  demo,
  projectSchema,
  initialStyle,
  localSource,
  type ProjectDocument,
} from "../clip";
import { localFile, playbackSource } from "../gallery";
import { saveProject } from "../database/migrations";
import { Button, useAppearance } from "./ui";

type Props = {
  preset?: CaptionStyle;
  uri: string;
  fileName?: string;
  original?: ProjectDocument;
  id?: number;
  close: (saved?: boolean) => void;
};

export default function Editor({
  preset,
  uri,
  fileName,
  original,
  id,
  close,
}: Props) {
  const { s } = useAppearance();
  const [playbackUri] = useState(() =>
    localSource.safeParse(uri).success ? playbackSource(uri) : uri,
  );
  const db = useSQLiteContext();
  const [doc, setDoc] = useState<ProjectDocument>(() =>
    original
      ? preset
        ? applyPreset(original, preset)
        : original
      : {
          ...initialStyle,
          caption: uri === demo ? "Senja hari ini" : "",
          ...preset,
          uri,
          fileName,
          start: 0,
          end: 0,
          duration: 0,
        },
  );
  const [selected, select] = useState("");
  const layers = textLayers(doc);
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
  const [makingTemplate, setMakingTemplate] = useState(false);
  const [info, setInfo] = useState("");
  const [fileSize] = useState(() =>
    localSource.safeParse(uri).success ? localFile(uri).size : null,
  );
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState(uri === demo || preset ? "Teks" : "Potong");

  const preview = usePreferences((state) => state.values.preview);
  const player = useVideoPlayer(
    uri === demo
      ? require("../../assets/senja.mp4")
      : { uri: playbackUri, contentType: "progressive" },
    (p) => {
      p.timeUpdateEventInterval = 0.1;
      p.bufferOptions = bufferFor(preview);
    },
  );
  const { status } = useEvent(player, "statusChange", {
    status: player.status,
  });
  const [dirty, setDirty] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const allowExit = usePreventRemove(!leaving, () => {
    if (!saving) goBack();
  });
  function finish(saved = false) {
    setLeaving(true);
    allowExit();
    close(saved);
  }
  function goBack() {
    if (!dirty) return finish();
    Alert.alert("Tinggalkan editor?", "Perubahan belum disimpan.", [
      { text: "Lanjut edit", style: "cancel" },
      {
        text: "Buang perubahan",
        style: "destructive",
        onPress: () => finish(),
      },
    ]);
  }
  function change(patch: Partial<ProjectDocument>) {
    setDirty(true);
    setDoc((d) => ({ ...d, ...patch }));
    setError("");
  }

  useEventListener(player, "sourceLoad", (event) => {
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
    const start = original && original.start < duration ? original.start : 0;
    change({
      duration,
      start,
      end: Math.min(original?.end ?? duration, duration),
      layers: doc.layers?.map((l) => ({
        ...l,
        start: Math.min(l.start, duration - 1),
        end: Math.min(l.end, duration),
      })),
    });
    player.currentTime = start / 1000;
    setDirty(!!original && !!preset);
    setReady(true);
  });
  useEventListener(player, "timeUpdate", (e) => {
    if (ready && player.playing && e.currentTime * 1000 >= doc.end)
      player.pause();
  });
  async function save() {
    setSaving(true);
    try {
      await db.runAsync(
        saveProject,
        id ?? null,
        JSON.stringify(projectSchema.parse(doc)),
        Date.now(),
      );
      // A missing thumbnail must never turn a successful save into a failed project.
      await saveCover(player, uri, doc.duration).catch(() => undefined);
      finish(true);
    } catch {
      setError("Proyek gagal disimpan. Periksa ruang penyimpanan.");
      setSaving(false);
    }
  }

  return (
    <>
      <View style={[s.row, { padding: 12 }]}>
        <Button
          icon="chevron-back"
          label="Kembali"
          disabled={saving}
          onPress={goBack}
        />
        <Text style={[s.label, { flexGrow: 1, textAlign: "center" }]}>
          9:16
        </Text>
        <Button
          active
          label="Simpan proyek"
          disabled={!ready || saving || status === "error"}
          onPress={save}
        />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.body, { paddingTop: 0 }]}
      >
        <ClipCanvas
          doc={doc}
          hideCaption
          overlays={
            ready ? (
              <TextOverlays
                player={player}
                doc={doc}
                layers={layers}
                active={active}
                select={select}
                change={change}
                editing={tab === "Teks"}
              />
            ) : null
          }
        >
          <VideoView
            player={player}
            nativeControls={false}
            surfaceType="textureView"
            contentFit={doc.fit}
            style={{ position: "absolute", inset: 0 }}
          />
        </ClipCanvas>
        {status === "error" ? (
          <Text style={s.error}>Video gagal diputar. Coba MP4 lain.</Text>
        ) : (
          !ready && !error && <Text style={s.hint}>Memuat video…</Text>
        )}
        {!!error && <Text style={s.error}>{error}</Text>}
        {ready && (
          <>
            <Text style={[s.hint, { textAlign: "center" }]}>{info}</Text>
            <Transport
              player={player}
              doc={doc}
              change={change}
              showTrim={tab === "Potong"}
            />
            <View style={s.row}>
              {["Potong", "Bingkai", "Teks"].map((t) => (
                <Button
                  key={t}
                  label={t}
                  active={tab === t}
                  onPress={() => setTab(t)}
                />
              ))}
            </View>
            {tab !== "Potong" && (
              <View style={s.card}>
                {tab === "Bingkai" && (
                  <View style={s.row}>
                    <Button
                      label="Isi layar"
                      active={doc.fit === "cover"}
                      onPress={() => change({ fit: "cover" })}
                    />
                    <Button
                      label="Pas di layar"
                      active={doc.fit === "contain"}
                      onPress={() => change({ fit: "contain" })}
                    />
                  </View>
                )}
                {tab === "Teks" && (
                  <>
                    <LayerControls
                      player={player}
                      doc={doc}
                      layers={layers}
                      active={active}
                      select={select}
                      change={change}
                    />
                    {active && (
                      <>
                        <CaptionControls doc={active} change={editText} />
                        <Button
                          icon="layers-outline"
                          label="Simpan sebagai template"
                          onPress={() => {
                            player.pause();
                            setMakingTemplate(true);
                          }}
                        />
                      </>
                    )}
                  </>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
      {makingTemplate && (
        <TemplateForm
          seed={active}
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
    </>
  );
}

function Transport({
  player,
  doc,
  change,
  showTrim,
}: {
  player: ReturnType<typeof useVideoPlayer>;
  doc: ProjectDocument;
  change: (patch: Partial<ProjectDocument>) => void;
  showTrim: boolean;
}) {
  const { s } = useAppearance();
  const duration = doc.duration;
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: false });
  const { currentTime } = useEvent(player, "timeUpdate", {
    currentTime: doc.start / 1000,
    bufferedPosition: 0,
    currentLiveTimestamp: null,
    currentOffsetFromLive: null,
  });
  const now = Math.max(
    0,
    Math.min(doc.duration, Math.round(currentTime * 1000)),
  );

  function seek(ms: number) {
    player.pause();
    player.currentTime = Math.max(0, Math.min(doc.duration, ms)) / 1000;
  }

  return (
    <>
      <View style={s.row}>
        <Button
          label={isPlaying ? "Jeda" : "Putar klip"}
          icon={isPlaying ? "pause" : "play"}
          onPress={() => {
            if (isPlaying) return player.pause();
            if (now < doc.start || now >= doc.end)
              player.currentTime = doc.start / 1000;
            player.play();
          }}
        />
        <Text style={s.time}>
          {clock(now)} / {clock(doc.duration)}
        </Text>
      </View>
      <Timeline
        doc={doc}
        player={player}
        now={now}
        trim={showTrim}
        seek={seek}
        change={change}
      />
      {showTrim && (
        <View style={s.card}>
          <Text style={s.hint}>
            Geser pegangan merah muda untuk memotong klip.
          </Text>
          <Text style={s.time}>
            {clock(doc.start)} — {clock(doc.end)}
          </Text>
          <Text style={s.hint}>Durasi klip · {clock(doc.end - doc.start)}</Text>
          <View style={s.row}>
            <Button label="−0,1 dtk" onPress={() => seek(now - 100)} />
            <Button label="+0,1 dtk" onPress={() => seek(now + 100)} />
            <Button
              label="Ulang"
              onPress={() => {
                seek(0);
                change({ start: 0, end: duration });
              }}
            />
          </View>
          <View style={s.row}>
            <Button
              label="Tandai awal"
              disabled={now >= doc.end}
              onPress={() => {
                player.pause();
                change({ start: now });
              }}
            />
            <Button
              label="Tandai akhir"
              disabled={now <= doc.start}
              onPress={() => {
                player.pause();
                change({ end: now });
              }}
            />
          </View>
        </View>
      )}
    </>
  );
}
