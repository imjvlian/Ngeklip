import { useGestureFrame } from "./use-gesture-frame";
import { audioTracks } from "../audio";
import Ionicons from "@expo/vector-icons/Ionicons";
import { visibleBeats } from "../beats";
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Pressable,
  Alert,
  Text,
  type GestureResponderEvent as Touch,
} from "react-native";
import { clock, type ProjectDocument } from "../clip";
import { timelineRows, type Block } from "../tracks";
import { alignedEdge, visibleBlocks, timelineZoomLimit } from "../track-view";
import {
  editBlock,
  zoomWindow,
  type Handle,
  type WindowRange,
} from "../track-edit";
import { outputDuration } from "../video-layers";
import {
  focusBlock,
  nearBoundary,
  scrubPoint,
  splitBlock,
} from "../timeline-tools";
import { useAppearance, brand } from "./ui";
import { Tool } from "./editor-tools";
import { JoinPanel } from "./join-panel";
import { junctions, editJoin, joinNames, joinMarkers } from "../joins";

const fill = {
  primary: "#AC2859",
  clips: "#92306B",
  pip: "#3764A0",
  images: "#9A4722",
  effects: "#5245A8",
  text: "#7434A0",
  subtitles: "#33528C",
  source: "#22495D",
  music: "#146058",
};
const trackIcon = {
  primary: "film-outline",
  clips: "film-outline",
  pip: "albums-outline",
  images: "image-outline",
  effects: "sparkles-outline",
  text: "text-outline",
  subtitles: "chatbox-ellipses-outline",
  source: "volume-high-outline",
  music: "musical-notes-outline",
} as const;
export type TrackActions = {
  compact: boolean;
  playFrom: (ms: number) => void;
  seekOutput: (ms: number, next?: ProjectDocument) => void;
  open: (b: Block, reveal?: boolean) => void;
  selected?: string;
  audioUri?: string;
  pause: () => void;
};
type Drag = {
  block: Block;
  handle: Handle;
  x: number;
  y: number;
  anchors: number[];
  scale: number;
};
type Pinch = { distance: number; view: WindowRange; anchor: number };
const keyOf = (b: Block) => b.group + b.index;
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

export function OutputTracks({
  doc,
  now,
  actions,
  change,
}: {
  doc: ProjectDocument;
  now: number;
  actions: TrackActions;
  change: (p: Partial<ProjectDocument>) => void;
}) {
  const { s, colors } = useAppearance();
  const [width, setWidth] = useState(1);
  const [magnet, toggle] = useState(true);
  const [scrubbing, scrubTo] = useState<{ time: number; guide?: number }>();
  const [view, setView] = useState<WindowRange>({ zoom: 1, start: 0 });
  const [preview, setPreview] = useState<{
    block: Block;
    start: number;
    end: number;
    time: number;
    guide?: number;
  } | null>(null);
  const frame = useGestureFrame();
  const touch = useRef<Drag | null>(null);
  const pinch = useRef<Pinch | null>(null);
  const lastSeek = useRef(0);
  const rulerStart = useRef<number | null>(null);
  const container = useRef<React.ComponentRef<typeof View>>(null);
  const origin = useRef(0);
  const total = outputDuration(doc);
  const zoomLimit = timelineZoomLimit(total);
  const rows = useMemo(() => timelineRows(doc), [doc]);
  const cuts = useMemo(() => junctions(doc), [doc]);
  const [index, selectJoin] = useState<number | null>(null);
  const point = index === null ? undefined : cuts[index];
  function openJoin(i: number) {
    actions.pause();
    selectJoin(i);
  }
  const music = useMemo(() => audioTracks(doc.audio), [doc.audio]);
  const track =
    music.find((t) => t.uri === actions.audioUri) ??
    music.find((t) => t.kind !== "voice");
  const beats = useMemo(() => visibleBeats(track, total), [track, total]);
  const boundaries = useMemo(
    () =>
      Array.from(
        new Set([...beats, ...rows.flat().flatMap((b) => [b.start, b.end])]),
      )
        .filter((t) => t >= 0 && t < total)
        .sort((a, b) => a - b),
    [rows, beats, total],
  );
  const zoomLevel = Math.min(zoomLimit, view.zoom);
  const span = total / zoomLevel;
  const start = clamp(view.start, total - span);
  const scale = width / span;
  const position = (ms: number) => (ms - start) * scale;
  const time = scrubbing?.time ?? preview?.time ?? Math.min(now, total);
  const tolerance = magnet ? Math.min(250, 8 / scale) : 0;
  const chosen = useMemo(
    () =>
      actions.selected
        ? rows.flat().find((b) => keyOf(b) === actions.selected)
        : undefined,
    [rows, actions.selected],
  );
  const current =
    chosen ?? rows[0].find((b) => b.start <= time && time < b.end);
  const before = nearBoundary(boundaries, time, -1);
  const after = nearBoundary(boundaries, time, 1);
  function cut() {
    if (!current) return;
    actions.pause();
    const patch = splitBlock(doc, current, Math.round(time));
    if (!patch) {
      Alert.alert(
        "Belum bisa dibelah",
        current.group === "subtitles"
          ? "Pilih subtitle dengan minimal dua kata dan tempatkan penanda di tengah blok."
          : "Periksa batas jumlah lapisan atau geser penanda sedikit agar durasi tetap sesuai.",
      );
      return;
    }
    change(patch);
    const next = { ...doc, ...patch };
    const right = timelineRows(next)
      .flat()
      .find((b) => b.group === current.group && b.index === current.index + 1);
    if (actions.compact && right) actions.open(right, false);
    actions.seekOutput(right?.start ?? time, next);
  }
  const visibleRows = useMemo(
    () =>
      rows.map((row) =>
        visibleBlocks(row, start, span, width, actions.selected),
      ),
    [rows, start, span, width, actions.selected],
  );
  const guide = scrubbing?.guide ?? preview?.guide;
  const previous = useRef(now);
  useEffect(() => {
    if (previous.current === now) return;
    previous.current = now;
    if (
      pinch.current ||
      rulerStart.current !== null ||
      preview ||
      view.zoom === 1
    )
      return;
    if (now < start || now > start + span)
      setView((v) => ({ ...v, start: clamp(now - span / 3, total - span) }));
  }, [now, start, total, span, view.zoom, preview]);
  function zoom(value: number) {
    const focal =
      now >= start && now <= start + span ? (now - start) / span : 0.5;
    setView(
      zoomWindow(
        { zoom: zoomLevel, start },
        total,
        value,
        focal,
        focal,
        zoomLimit,
      ),
    );
  }
  function page(direction: number) {
    actions.pause();
    setView({
      ...view,
      start: clamp(start + direction * span * 0.7, total - span),
    });
  }
  function fingers(e: Touch) {
    const [a, b] = e.nativeEvent.touches;
    if (!a || !b) return;
    return {
      distance: Math.max(1, Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY)),
      anchor: clamp(((a.pageX + b.pageX) / 2 - origin.current) / width, 1),
    };
  }
  function capture(e: Touch) {
    const pair = fingers(e);
    if (!pair) return false;
    frame.cancel();
    rulerStart.current = null;
    scrubTo(undefined);
    pinch.current = { ...pair, view: { zoom: zoomLevel, start } };
    touch.current = null;
    setPreview(null);
    actions.pause();
    return true;
  }
  function magnify(e: Touch) {
    const pair = fingers(e);
    const initial = pinch.current;
    if (initial && pair)
      frame.queue(() =>
        setView(
          zoomWindow(
            initial.view,
            total,
            (initial.view.zoom * pair.distance) / initial.distance,
            initial.anchor,
            pair.anchor,
            zoomLimit,
          ),
        ),
      );
  }
  function scrub(e: Touch, finish = false) {
    if (
      pinch.current ||
      rulerStart.current === null ||
      (!finish && Math.abs(e.nativeEvent.pageX - rulerStart.current) < 4) ||
      e.nativeEvent.touches.length > 1
    )
      return;
    if (finish) rulerStart.current = null;
    const at = start + clamp(e.nativeEvent.locationX, width) / scale;
    if (finish) {
      frame.cancel();
      applyScrub(at, true);
    } else frame.queue(() => applyScrub(at, false));
  }
  function applyScrub(at: number, finish: boolean) {
    const hit = scrubPoint(at, boundaries, tolerance, total);
    scrubTo((old) =>
      finish
        ? undefined
        : old?.time === hit.time && old.guide === hit.guide
          ? old
          : hit,
    );
    if (!finish && Date.now() - lastSeek.current < 75) return;
    lastSeek.current = Date.now();
    actions.seekOutput(hit.time);
  }
  function begin(b: Block, e: Touch, left: number, size: number) {
    if (pinch.current) return;
    const { pageX: x, pageY: y } = e.nativeEvent;
    const offset = x - origin.current - left;
    const edge = Math.min(17, size * 0.3);
    const handle =
      offset <= edge ? "start" : offset >= size - edge ? "end" : "move";
    const anchors =
      b.group === "music"
        ? [0, total, now]
        : [
            0,
            total,
            now,
            ...beats.filter(
              (t) => t >= start - tolerance && t <= start + span + tolerance,
            ),
          ];
    if (magnet) {
      // Limit the hot drag loop to boundaries near the visible window.
      const low = Math.min(b.start, start) - span - tolerance;
      const high = Math.max(b.end, start + span) + span + tolerance;
      for (const row of rows)
        for (const other of row) {
          if (other === b || other.end < low) continue;
          if (other.start > high) break;
          anchors.push(other.start, other.end);
        }
    }
    touch.current = { block: b, x, y, handle, anchors, scale };
  }
  function slide(pageX: number, finish = false) {
    const drag = touch.current;
    if (!drag || pinch.current) return;
    const { block, handle, x, anchors, scale } = drag;
    const boundary = handle === "end" ? Math.min(0, total - block.end) : 0;
    const delta = (pageX - x) / scale + boundary;
    const result = editBlock(
      doc,
      block,
      handle,
      delta,
      anchors,
      magnet ? Math.min(250, 8 / scale) : 0,
    );
    if (!finish) {
      if (
        result &&
        handle === "start" &&
        (block.group === "primary" || block.group === "clips")
      ) {
        // Track the finger until release, then close the gap on the video track.
        const edge = block.end - (result.end - result.start);
        setPreview({
          block,
          start: edge,
          end: block.end,
          time: Math.max(0, edge),
          guide: magnet
            ? alignedEdge(handle, edge, block.end, anchors)
            : undefined,
        });
        return;
      }
      setPreview(
        result
          ? {
              block,
              start: result.start,
              end: result.end,
              time: result.time,
              guide: magnet
                ? alignedEdge(handle, result.start, result.end, anchors)
                : undefined,
            }
          : null,
      );
      return;
    }
    touch.current = null;
    setPreview(null);
    if (!result) return;
    change(result.patch);
    actions.open(
      { ...block, index: result.index, start: result.start, end: result.end },
      false,
    );
    actions.seekOutput(result.time, { ...doc, ...result.patch });
  }
  function cancel() {
    frame.cancel();
    touch.current = null;
    setPreview(null);
  }
  // Keep block geometry stable during playback. Gesture handlers need the latest playhead.
  const handlers = useRef({ begin, slide, actions, time });
  useLayoutEffect(() => {
    handlers.current = { begin, slide, actions, time };
  });
  const selected = actions.selected;
  const markers = useMemo(() => {
    const nodes = [];
    let last = -5;
    for (const ms of beats) {
      const left = (ms - start) * scale;
      if (left > width) break;
      if (left < 0 || left - last < 4) continue;
      last = left;
      nodes.push(
        <View
          pointerEvents="none"
          key={ms}
          style={{
            position: "absolute",
            left,
            top: 0,
            bottom: 0,
            width: 1,
            zIndex: 3,
            backgroundColor: "#FFB18F88",
          }}
        >
          <View
            style={{ width: 3, height: 11, backgroundColor: colors.accent }}
          />
        </View>,
      );
    }
    return nodes;
  }, [beats, start, scale, width, colors.accent]);
  const ticks = useMemo(
    () =>
      Array.from({ length: 25 }, (_, i) => (
        <View
          pointerEvents="none"
          key={i}
          style={{
            height: i % 6 ? 5 : 13,
            width: 1,
            backgroundColor: colors.text,
            opacity: i % 6 ? 0.35 : 0.75,
          }}
        />
      )),
    [colors.text],
  );
  const blocks = useMemo(
    () =>
      visibleRows.map((row, i) => (
        <View
          key={keyOf(rows[i][0])}
          style={{
            height: 36,
            borderRadius: 6,
            backgroundColor: colors.button,
            overflow: "hidden",
          }}
        >
          {row.map((b) => {
            const id = keyOf(b);
            const dragging = preview?.block === b;
            const visible = dragging ? preview : b;
            const left = (visible.start - start) * scale;
            const right = (Math.min(total, visible.end) - start) * scale;
            const size = Math.max(6, right - left);
            if (!dragging && (left >= width || right < 0)) return null;
            const editable = b.group !== "source";
            const audio = b.group === "music" ? music[b.index] : undefined;
            const edge = Math.min(17, size * 0.3);
            const shade =
              selected === id || dragging ? brand.pink : "#ffffff88";
            return (
              <View
                key={id}
                style={{
                  position: "absolute",
                  left,
                  width: size,
                  height: 36,
                  zIndex: dragging ? 3 : 1,
                }}
                onTouchStart={(e) => handlers.current.begin(b, e, left, size)}
                onMoveShouldSetResponderCapture={(e) => {
                  const d = touch.current;
                  if (
                    !editable ||
                    !d ||
                    pinch.current ||
                    e.nativeEvent.touches.length !== 1
                  )
                    return false;
                  const dx = Math.abs(e.nativeEvent.pageX - d.x);
                  return dx > 5 && dx > Math.abs(e.nativeEvent.pageY - d.y);
                }}
                onResponderGrant={() => handlers.current.actions.pause()}
                onResponderMove={({ nativeEvent: { pageX } }) =>
                  frame.queue(() => handlers.current.slide(pageX))
                }
                onResponderRelease={(e) => {
                  frame.cancel();
                  handlers.current.slide(e.nativeEvent.pageX, true);
                }}
                onResponderTerminate={cancel}
                onResponderTerminationRequest={(e) =>
                  e.nativeEvent.touches.length > 1
                }
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={b.label + " · " + clock(b.start)}
                  accessibilityState={{ selected: selected === id }}
                  onPress={() => {
                    touch.current = null;
                    if (pinch.current) return;
                    if (size < 48 && view.zoom < zoomLimit) {
                      const zoom = Math.min(
                        zoomLimit,
                        Math.max(
                          view.zoom * 2,
                          (total * 0.35) / (b.end - b.start),
                        ),
                      );
                      setView({
                        zoom,
                        start: clamp(
                          b.start - (total / zoom) * 0.2,
                          total - total / zoom,
                        ),
                      });
                    }
                    handlers.current.actions.open(b);
                    handlers.current.actions.seekOutput(
                      Math.min(
                        total - 1,
                        handlers.current.time >= b.start &&
                          handlers.current.time < b.end
                          ? handlers.current.time
                          : b.start,
                      ),
                    );
                  }}
                  style={{
                    flex: 1,
                    justifyContent: "center",
                    overflow: "hidden",
                    borderRadius: 6,
                    backgroundColor: fill[b.group],
                    borderWidth: selected === id || dragging ? 2 : 1,
                    borderColor: dragging
                      ? "white"
                      : selected === id
                        ? brand.pink
                        : colors.card,
                  }}
                >
                  {audio && audio.peaks.length > 0 && !dragging && (
                    <View
                      pointerEvents="none"
                      style={{
                        position: "absolute",
                        bottom: 0,
                        left: -(audio.inPoint ?? 0) * scale,
                        width: audio.duration * scale,
                        height: 28,
                        flexDirection: "row",
                        alignItems: "center",
                      }}
                    >
                      {audio.peaks.map((peak, index) => (
                        <View
                          key={index}
                          style={{
                            height: Math.max(1, peak * 28),
                            flex: 1,
                            backgroundColor: "#ADFFF844",
                            borderRightWidth: 0.5,
                            borderColor: fill.music,
                          }}
                        />
                      ))}
                    </View>
                  )}
                  {editable &&
                    (["left", "right"] as const).map((side) => (
                      <View
                        pointerEvents="none"
                        key={side}
                        style={{
                          position: "absolute",
                          [side]: 0,
                          width: edge,
                          height: "100%",
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: "#0002",
                        }}
                      >
                        <View
                          style={{
                            height: 15,
                            width: 2,
                            borderRadius: 1,
                            backgroundColor: shade,
                          }}
                        />
                      </View>
                    ))}
                  <Text
                    numberOfLines={1}
                    style={{
                      marginLeft: Math.max(0, -left),
                      paddingHorizontal: editable ? edge + 3 : 7,
                      color: "white",
                      fontSize: 12,
                      fontWeight: "600",
                    }}
                  >
                    {b.label}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      )),
    [
      rows,
      visibleRows,
      preview,
      start,
      scale,
      width,
      total,
      colors,
      selected,
      music,
      view.zoom,
      zoomLimit,
      frame,
    ],
  );
  return (
    <View style={{ gap: 4, marginHorizontal: 8 }}>
      {point && (
        <JoinPanel
          key={point.index}
          point={point}
          count={cuts.length}
          choose={selectJoin}
          close={() => selectJoin(null)}
          apply={(entry, all, play) => {
            change(editJoin(doc, point.index, entry, all));
            selectJoin(null);
            if (play)
              actions.playFrom(
                Math.max(
                  0,
                  point.cut - Math.min(point.half, (entry?.ms ?? 0) / 2) - 500,
                ),
              );
            else actions.seekOutput(point.cut);
          }}
        />
      )}
      <View style={[s.row, { gap: 0, justifyContent: "space-between" }]}>
        <Tool
          name="magnet-outline"
          label={magnet ? "Matikan magnet" : "Aktifkan magnet"}
          active={magnet}
          onPress={() => toggle(!magnet)}
        />
        <Tool
          name="remove-circle-outline"
          label="Perkecil timeline"
          disabled={zoomLevel <= 1}
          onPress={() => zoom(zoomLevel / 2)}
        />
        <Pressable
          accessibilityLabel="Kembali ke zoom 1×"
          onPress={() => zoom(1)}
          style={{ paddingVertical: 10 }}
        >
          <Text style={s.time}>{Number(zoomLevel.toFixed(1))}×</Text>
        </Pressable>
        <Tool
          name="add-circle-outline"
          label="Perbesar timeline"
          disabled={zoomLevel >= zoomLimit}
          onPress={() => zoom(zoomLevel * 2)}
        />
        <Tool
          name="chevron-back"
          label="Geser ke kiri"
          disabled={start <= 0}
          onPress={() => page(-1)}
        />
        <Tool
          name="chevron-forward"
          label="Geser ke kanan"
          disabled={start + span >= total}
          onPress={() => page(1)}
        />
      </View>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[s.hint, { flex: 1 }]}
        >
          {zoomLevel === 1
            ? "Hasil · " + clock(total)
            : clock(Math.round(start)) +
              " – " +
              clock(Math.round(start + span))}
        </Text>
        <Text style={[s.time, guide !== undefined && { color: colors.accent }]}>
          {guide !== undefined ? "Magnet · " + clock(guide) : clock(time)}
        </Text>
      </View>
      <View style={[s.row, { gap: 2 }]}>
        <Tool
          name="play-skip-back-outline"
          showLabel
          label="Sebelum"
          disabled={before === undefined}
          onPress={() => before !== undefined && actions.seekOutput(before)}
        />
        <Tool
          name="scan-outline"
          showLabel
          label="Fokus"
          disabled={!current || current.start >= total}
          onPress={() => {
            if (!current) return;
            actions.pause();
            setView(focusBlock(current, total, zoomLimit));
            if (time < current.start || time >= current.end)
              actions.seekOutput(current.start);
          }}
        />
        {current?.group === "music" || current?.group === "source" ? (
          <Tool
            name="options-outline"
            showLabel
            label="Mixer"
            onPress={() => actions.open(current)}
          />
        ) : (
          <Tool
            name="cut-outline"
            showLabel
            label="Belah"
            disabled={
              !current ||
              time <= current.start ||
              time >= current.end ||
              time >= total
            }
            onPress={cut}
          />
        )}
        <Tool
          name="play-skip-forward-outline"
          showLabel
          label="Sesudah"
          disabled={after === undefined}
          onPress={() => after !== undefined && actions.seekOutput(after)}
        />
      </View>
      <View style={{ flexDirection: "row", gap: 5 }}>
        <View style={{ gap: 4 }}>
          <View
            style={{
              height: 28,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Ionicons name="time-outline" size={16} color={colors.text} />
          </View>
          {!!cuts.length && (
            <Tool
              name="git-compare-outline"
              label="Pilih transisi terdekat"
              onPress={() =>
                openJoin(
                  cuts.reduce((best, p) =>
                    Math.abs(p.cut - time) < Math.abs(best.cut - time)
                      ? p
                      : best,
                  ).index,
                )
              }
            />
          )}
          {rows.map((row) => {
            const first = row[0];
            const group = first.group;
            const active =
              group === "subtitles"
                ? selected?.startsWith("subtitles") === true
                : row.some((b) => keyOf(b) === selected);
            const voice =
              group === "music" && music[first.index]?.kind === "voice";
            return (
              <Pressable
                key={keyOf(first)}
                accessibilityRole="button"
                accessibilityLabel={
                  "Pilih trek " +
                  (group === "subtitles" ? "subtitle" : first.label)
                }
                accessibilityState={{ selected: active }}
                onPress={() => {
                  actions.pause();
                  const block =
                    row.find((b) => b.end > now) ?? row[row.length - 1];
                  actions.open(block);
                  actions.seekOutput(
                    clamp(
                      Math.max(block.start, Math.min(block.end - 1, now)),
                      total - 1,
                    ),
                  );
                }}
                style={{
                  width: 34,
                  height: 36,
                  borderRadius: 6,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: active ? brand.pink : colors.button,
                }}
              >
                <Ionicons
                  name={voice ? "mic-outline" : trackIcon[group]}
                  size={17}
                  color={active ? "white" : colors.text}
                />
              </Pressable>
            );
          })}
        </View>
        <View
          ref={container}
          collapsable={false}
          onLayout={(e) => {
            setWidth(Math.max(1, e.nativeEvent.layout.width));
            container.current?.measureInWindow((x) => (origin.current = x));
          }}
          onStartShouldSetResponderCapture={capture}
          onResponderMove={magnify}
          onResponderRelease={() => {
            frame.flush();
            pinch.current = null;
          }}
          onResponderTerminate={() => {
            pinch.current = null;
            cancel();
          }}
          onResponderTerminationRequest={() => false}
          style={{ flex: 1, gap: 4, overflow: "hidden" }}
        >
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="Posisi hasil akhir"
            accessibilityValue={{
              min: 0,
              max: total,
              now: Math.min(time, total),
              text: clock(time),
            }}
            accessibilityActions={[
              { name: "increment" },
              { name: "decrement" },
            ]}
            onAccessibilityAction={(e) =>
              actions.seekOutput(
                clamp(
                  time +
                    (e.nativeEvent.actionName === "increment" ? 100 : -100),
                  total - 1,
                ),
              )
            }
            onStartShouldSetResponder={() => true}
            onResponderTerminate={() => {
              frame.cancel();
              rulerStart.current = null;
              scrubTo(undefined);
            }}
            onResponderGrant={(event) => {
              rulerStart.current = event.nativeEvent.pageX;
              touch.current = null;
              actions.pause();
              lastSeek.current = Date.now();
            }}
            onResponderMove={(e) => scrub(e)}
            onResponderRelease={(e) => scrub(e, true)}
            onResponderTerminationRequest={(e) =>
              e.nativeEvent.touches.length > 1
            }
            style={{
              height: 28,
              backgroundColor: colors.button,
              borderRadius: 6,
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              paddingHorizontal: 2,
            }}
          >
            {ticks}
          </View>
          {!!cuts.length && (
            <View style={{ height: 44, overflow: "hidden" }}>
              {joinMarkers(cuts, start, scale, width).map(
                ({ point: p, left, count }) => {
                  return (
                    <Pressable
                      key={p.index}
                      accessibilityRole="button"
                      accessibilityLabel={
                        "Transisi " +
                        (p.index + 1) +
                        " · " +
                        (p.entry ? joinNames[p.entry.effect] : "Tanpa")
                      }
                      onPress={() => openJoin(p.index)}
                      style={{
                        position: "absolute",
                        left,
                        width: 40,
                        height: 44,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: colors.button,
                        borderRadius: 9,
                      }}
                    >
                      <Ionicons
                        name={p.entry ? "git-compare" : "add"}
                        color={p.entry ? colors.accent : colors.text}
                        size={19}
                      />
                      <Text style={[s.hint, { fontSize: 10 }]}>
                        {count > 1
                          ? count + "×"
                          : p.entry
                            ? Math.min(p.entry.ms, p.half * 2) + "ms"
                            : p.index + 1}
                      </Text>
                    </Pressable>
                  );
                },
              )}
            </View>
          )}
          {blocks}
          {markers}
          {guide !== undefined &&
            position(guide) >= 0 &&
            position(guide) <= width && (
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: clamp(position(guide) - 1, width - 2),
                  width: 2,
                  backgroundColor: brand.pink,
                  zIndex: 5,
                }}
              >
                <View
                  style={{
                    height: 8,
                    width: 8,
                    borderRadius: 4,
                    backgroundColor: brand.pink,
                    alignSelf: "center",
                  }}
                />
              </View>
            )}
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: position(time) - 1,
              width: 2,
              backgroundColor: "#FFB18F",
              zIndex: 4,
            }}
          />
        </View>
      </View>
      <Text style={s.hint}>
        {actions.compact
          ? "Ketuk blok untuk alat cepat, ketuk lagi untuk detail. "
          : ""}
        Geser penggaris untuk mencari waktu. Cubit untuk zoom. Magnet{" "}
        {magnet ? "aktif" : "nonaktif"}.
      </Text>
    </View>
  );
}
