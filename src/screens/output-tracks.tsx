import { useMemo, useRef, useState } from "react";
import {
  View,
  Pressable,
  Text,
  type GestureResponderEvent,
} from "react-native";
import { clock, type ProjectDocument } from "../clip";
import { trackRows, shiftBlock, type Block } from "../tracks";
import { outputDuration } from "../video-layers";
import { useAppearance, brand } from "./ui";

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
  seekOutput: (ms: number) => void;
  open: (b: Block, reveal?: boolean) => void;
  selected?: string;
  pause: () => void;
};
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
  const [preview, setPreview] = useState<{
    block: Block;
    delta: number;
  } | null>(null);
  const touch = useRef({ x: 0, y: 0, last: 0 });
  const total = outputDuration(doc);
  const rows = useMemo(() => trackRows(doc), [doc]);
  const moved = preview && shiftBlock(doc, preview.block, preview.delta);
  const position = (time: number) =>
    Math.max(0, Math.min(width, (width * time) / total));
  const time = moved?.time ?? Math.min(now, total);
  function scrub(e: GestureResponderEvent, finish = false) {
    if (!finish && Date.now() - touch.current.last < 90) return;
    touch.current.last = Date.now();
    actions.seekOutput(
      Math.max(
        0,
        Math.min(
          total - 1,
          Math.round((total * e.nativeEvent.locationX) / width),
        ),
      ),
    );
  }
  function slide(b: Block, e: GestureResponderEvent, finish = false) {
    const delta = Math.round(
      ((e.nativeEvent.pageX - touch.current.x) * total) / width,
    );
    if (!finish) {
      setPreview({ block: b, delta });
      return;
    }
    setPreview(null);
    const result = shiftBlock(doc, b, delta);
    if (!result) return;
    change(result.patch);
    actions.open({ ...b, index: result.index, start: result.time }, false);
    actions.seekOutput(result.time);
  }
  return (
    <View style={{ gap: 4, marginHorizontal: 8 }}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.hint}>Hasil · {clock(total)}</Text>
        <Text style={s.time}>
          {preview ? preview.block.label.slice(0, 12) + " · " : ""}
          {clock(time)}
        </Text>
      </View>
      <View
        onLayout={(e) => setWidth(Math.max(1, e.nativeEvent.layout.width))}
        style={{ gap: 4, overflow: "hidden" }}
      >
        <View
          accessibilityRole="adjustable"
          accessibilityLabel="Posisi hasil akhir"
          accessibilityValue={{
            min: 0,
            max: total,
            now: time,
            text: clock(time),
          }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(e) =>
            actions.seekOutput(
              Math.max(
                0,
                Math.min(
                  total - 1,
                  time +
                    (e.nativeEvent.actionName === "increment" ? 100 : -100),
                ),
              ),
            )
          }
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => scrub(e, true)}
          onResponderMove={(e) => scrub(e)}
          onResponderRelease={(e) => scrub(e, true)}
          onResponderTerminationRequest={() => false}
          style={{
            height: 26,
            backgroundColor: colors.button,
            borderRadius: 6,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            paddingHorizontal: 2,
          }}
        >
          {Array.from({ length: 25 }, (_, i) => (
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
          ))}
        </View>
        {rows.map((row) => (
          <View
            key={row[0].group + row[0].index}
            style={{
              height: 34,
              borderRadius: 6,
              backgroundColor: colors.button,
              overflow: "hidden",
            }}
          >
            {row.map((b) => {
              const id = b.group + b.index;
              const dragging = preview?.block === b;
              const start = dragging && moved ? moved.time : b.start;
              const left = Math.min(Math.max(0, width - 6), position(start));
              const size = Math.max(
                6,
                position(start + b.end - b.start) - left,
              );
              const movable = b.group !== "source" && b.group !== "primary";
              return (
                <View
                  key={id}
                  style={{
                    position: "absolute",
                    left,
                    width: size,
                    height: 34,
                    zIndex: dragging ? 3 : 1,
                  }}
                  onTouchStart={(e) => {
                    touch.current = {
                      x: e.nativeEvent.pageX,
                      y: e.nativeEvent.pageY,
                      last: 0,
                    };
                  }}
                  onMoveShouldSetResponderCapture={(e) => {
                    const dx = Math.abs(e.nativeEvent.pageX - touch.current.x);
                    return (
                      movable &&
                      dx > 6 &&
                      dx > Math.abs(e.nativeEvent.pageY - touch.current.y)
                    );
                  }}
                  onResponderGrant={actions.pause}
                  onResponderMove={(e) => slide(b, e)}
                  onResponderRelease={(e) => slide(b, e, true)}
                  onResponderTerminate={() => setPreview(null)}
                  onResponderTerminationRequest={() => false}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={b.label + " · " + clock(start)}
                    accessibilityState={{ selected: actions.selected === id }}
                    onPress={() => {
                      actions.open(b);
                      actions.seekOutput(
                        Math.min(
                          total - 1,
                          b.group === "source" ? time : b.start,
                        ),
                      );
                    }}
                    style={{
                      flex: 1,
                      justifyContent: "center",
                      overflow: "hidden",
                      borderRadius: 6,
                      backgroundColor: fill[b.group],
                      borderWidth: actions.selected === id || dragging ? 2 : 1,
                      borderColor: dragging
                        ? "white"
                        : actions.selected === id
                          ? brand.pink
                          : colors.card,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        paddingHorizontal: 6,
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
        ))}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: Math.min(width - 2, position(time)),
            width: 2,
            backgroundColor: "#FFB18F",
            zIndex: 4,
          }}
        />
      </View>
      <Text style={s.hint}>
        Geser penggaris untuk melihat hasil. Ketuk jalur untuk mengedit atau
        geser lapisan untuk memindahkannya.
      </Text>
    </View>
  );
}
