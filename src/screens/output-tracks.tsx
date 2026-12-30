import { audioTracks } from "../audio";
import { visibleBeats } from "../beats";
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Pressable,
  Text,
  type GestureResponderEvent as Touch,
} from "react-native";
import { clock, type ProjectDocument } from "../clip";
import { timelineRows, type Block } from "../tracks";
import {
  editBlock,
  zoomWindow,
  snapTime,
  type Handle,
  type WindowRange,
} from "../track-edit";
import { outputDuration } from "../video-layers";
import { useAppearance, brand } from "./ui";
import { Tool } from "./editor-tools";

const fill = {
  primary: "#AC2859",
  clips: "#92306B",
  pip: "#3764A0",
  images: "#9A4722",
  text: "#7434A0",
  source: "#22495D",
  music: "#146058",
};
export type TrackActions = {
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
  const [view, setView] = useState<WindowRange>({ zoom: 1, start: 0 });
  const [preview, setPreview] = useState<{
    block: Block;
    start: number;
    end: number;
    time: number;
  } | null>(null);
  const touch = useRef<Drag | null>(null);
  const pinch = useRef<Pinch | null>(null);
  const lastSeek = useRef(0);
  const rulerStart = useRef<number | null>(null);
  const container = useRef<React.ComponentRef<typeof View>>(null);
  const origin = useRef(0);
  const total = outputDuration(doc);
  const rows = useMemo(() => timelineRows(doc), [doc]);
  const music = audioTracks(doc.audio);
  const track =
    music.find((t) => t.uri === actions.audioUri) ??
    music.find((t) => t.kind !== "voice");
  const beats = useMemo(() => visibleBeats(track, total), [track, total]);
  const boundaries = useMemo(
    () =>
      Array.from(
        new Set([...beats, ...rows.flat().flatMap((b) => [b.start, b.end])]),
      ),
    [rows, beats],
  );
  const span = total / view.zoom;
  const start = clamp(view.start, total - span);
  const scale = width / span;
  const position = (ms: number) => (ms - start) * scale;
  const time = preview?.time ?? Math.min(now, total);
  const tolerance = magnet ? 8 / scale : 0;
  const previous = useRef(now);
  useEffect(() => {
    if (previous.current === now) return;
    previous.current = now;
    if (pinch.current || preview || view.zoom === 1) return;
    if (now < start || now > start + span)
      setView((v) => ({ ...v, start: clamp(now - span / 3, total - span) }));
  }, [now, start, total, span, view.zoom, preview]);
  function zoom(value: number) {
    const focal =
      now >= start && now <= start + span ? (now - start) / span : 0.5;
    setView(zoomWindow({ zoom: view.zoom, start }, total, value, focal));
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
    rulerStart.current = null;
    pinch.current = { ...pair, view: { ...view, start } };
    touch.current = null;
    setPreview(null);
    actions.pause();
    return true;
  }
  function magnify(e: Touch) {
    const pair = fingers(e);
    const initial = pinch.current;
    if (initial && pair)
      setView(
        zoomWindow(
          initial.view,
          total,
          (initial.view.zoom * pair.distance) / initial.distance,
          initial.anchor,
          pair.anchor,
        ),
      );
  }
  function scrub(e: Touch, finish = false) {
    if (
      pinch.current ||
      rulerStart.current === null ||
      (!finish && Math.abs(e.nativeEvent.pageX - rulerStart.current) < 4) ||
      e.nativeEvent.touches.length > 1 ||
      (!finish && Date.now() - lastSeek.current < 90)
    )
      return;
    if (finish) rulerStart.current = null;
    lastSeek.current = Date.now();
    const at = start + e.nativeEvent.locationX / scale;
    actions.seekOutput(clamp(snapTime(at, boundaries, tolerance), total - 1));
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
    for (const other of rows.flat())
      if (other !== b) anchors.push(other.start, other.end);
    touch.current = { block: b, x, y, handle, anchors, scale };
  }
  function slide(e: Touch, finish = false) {
    const drag = touch.current;
    if (!drag || pinch.current) return;
    const { block, handle, x, anchors, scale } = drag;
    const boundary = handle === "end" ? Math.min(0, total - block.end) : 0;
    const delta = (e.nativeEvent.pageX - x) / scale + boundary;
    const result = editBlock(
      doc,
      block,
      handle,
      delta,
      anchors,
      magnet ? 8 / scale : 0,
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
        });
        return;
      }
      setPreview(
        result
          ? { block, start: result.start, end: result.end, time: result.time }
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
      rows.map((row) => (
        <View
          key={keyOf(row[0])}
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
                onResponderMove={(e) => handlers.current.slide(e)}
                onResponderRelease={(e) => handlers.current.slide(e, true)}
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
                    handlers.current.actions.open(b);
                    handlers.current.actions.seekOutput(
                      Math.min(
                        total - 1,
                        b.group === "source" ? handlers.current.time : b.start,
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
    [rows, preview, start, scale, width, total, colors, selected],
  );
  return (
    <View style={{ gap: 4, marginHorizontal: 8 }}>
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
          disabled={view.zoom <= 1}
          onPress={() => zoom(view.zoom / 2)}
        />
        <Pressable
          accessibilityLabel="Kembali ke zoom 1×"
          onPress={() => zoom(1)}
          style={{ paddingVertical: 10 }}
        >
          <Text style={s.time}>{Number(view.zoom.toFixed(1))}×</Text>
        </Pressable>
        <Tool
          name="add-circle-outline"
          label="Perbesar timeline"
          disabled={view.zoom >= 16}
          onPress={() => zoom(view.zoom * 2)}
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
        <Text style={s.hint}>
          {view.zoom === 1
            ? "Hasil · " + clock(total)
            : clock(Math.round(start)) +
              " – " +
              clock(Math.round(start + span))}
        </Text>
        <Text style={s.time}>{clock(time)}</Text>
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
          pinch.current = null;
        }}
        onResponderTerminate={() => {
          pinch.current = null;
          cancel();
        }}
        onResponderTerminationRequest={() => false}
        style={{ gap: 4, overflow: "hidden" }}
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
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(e) =>
            actions.seekOutput(
              clamp(
                time + (e.nativeEvent.actionName === "increment" ? 100 : -100),
                total - 1,
              ),
            )
          }
          onStartShouldSetResponder={() => true}
          onResponderTerminate={() => {
            rulerStart.current = null;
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
        {blocks}
        {markers}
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
      <Text style={s.hint}>
        Geser tepi untuk memangkas atau bagian tengah untuk memindahkan. Cubit
        untuk zoom. Magnet {magnet ? "aktif" : "nonaktif"}.
      </Text>
    </View>
  );
}
