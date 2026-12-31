import { useEffect, useState } from "react";
import { StyleSheet, Text, View, Pressable } from "react-native";
import { CropHandles } from "./crop-handles";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useAnimatedReaction,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { fitScale, snapAxis, snapRotation } from "../caption-transform";
import type { CaptionProps } from "./clip-canvas";
import { CropWindow } from "./crop-window";
export function InteractiveText({
  motion,
  doc,
  frame,
  change,
  onSelect,
  selected = !!change,
  height,
  width,
}: CaptionProps & { height: number; width: number }) {
  const ratio = height / 360;
  const initialX = doc.x ?? 0.5;
  const initialY =
    doc.y ??
    (doc.position === "Atas" ? 0.15 : doc.position === "Tengah" ? 0.5 : 0.85);
  const initialScale = doc.scale ?? 1;
  const initialAngle = doc.rotation ?? 0;
  const x = useSharedValue(initialX);
  const y = useSharedValue(initialY);
  const scale = useSharedValue(initialScale);
  const angle = useSharedValue(initialAngle);
  const panOrigin = useSharedValue({ x: initialX, y: initialY });
  const scaleOrigin = useSharedValue(initialScale);
  const rotationOrigin = useSharedValue(initialAngle);
  const active = useSharedValue(0);
  const cancelled = useSharedValue(false);
  const [crop, setCrop] = useState(false);
  const [draft, preview] = useState<typeof doc.frameCrop>();
  const [size, measure] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!selected) {
      setCrop(false);
      preview(undefined);
    }
  }, [selected]);
  const [readout, setReadout] = useState("");
  useAnimatedReaction(
    () =>
      active.value > 0
        ? Math.round(angle.value) + "° · " + Math.round(scale.value * 100) + "%"
        : "",
    (next, prev) => {
      if (next !== prev) scheduleOnRN(setReadout, next);
    },
  );
  const axis = useAnimatedStyle(() => ({
    opacity: active.value > 0 ? 1 : 0,
    transform: [
      { translateX: (x.value - 0.5) * width },
      { translateY: (y.value - 0.5) * height },
      { rotate: angle.value + "deg" },
    ],
  }));
  useEffect(() => {
    x.value = initialX;
    y.value = initialY;
    scale.value = initialScale;
    angle.value = initialAngle;
  }, [initialX, initialY, initialScale, initialAngle, x, y, scale, angle]);

  function select() {
    onSelect?.();
  }
  function commit(
    nextX: number,
    nextY: number,
    nextScale: number,
    nextAngle: number,
  ) {
    if (
      nextX === initialX &&
      nextY === initialY &&
      nextScale === initialScale &&
      nextAngle === initialAngle
    )
      return;
    change?.({ x: nextX, y: nextY, scale: nextScale, rotation: nextAngle });
  }
  function start() {
    "worklet";
    if (!active.value) {
      cancelled.value = false;
      scheduleOnRN(select);
    }
    active.value++;
  }
  function finish(success: boolean) {
    "worklet";
    if (!success) cancelled.value = true;
    active.value--;
    if (!active.value && cancelled.value) {
      x.value = initialX;
      y.value = initialY;
      scale.value = initialScale;
      angle.value = initialAngle;
      return;
    }
    if (!active.value)
      scheduleOnRN(commit, x.value, y.value, scale.value, angle.value);
  }
  const pan = Gesture.Pan()
    .enabled(!!change)
    .minDistance(3)
    .averageTouches(true)
    .hitSlop(8)
    .onStart(() => {
      "worklet";
      start();

      panOrigin.value = { x: x.value, y: y.value };
    })
    .onUpdate((event) => {
      "worklet";
      x.value = snapAxis(panOrigin.value.x + event.translationX / width, width);
      y.value = snapAxis(
        panOrigin.value.y + event.translationY / height,
        height,
      );
    })
    .onEnd((_, success) => {
      "worklet";

      finish(success);
    });
  const pinch = Gesture.Pinch()
    .enabled(!!change && selected)
    .hitSlop(96)
    .onStart(() => {
      "worklet";
      start();
      scaleOrigin.value = scale.value;
    })
    .onUpdate((event) => {
      "worklet";
      scale.value = fitScale(scaleOrigin.value * event.scale);
    })
    .onEnd((_, success) => {
      "worklet";
      finish(success);
    });
  const rotate = Gesture.Rotation()
    .enabled(!!change && selected)
    .hitSlop(96)
    .onStart(() => {
      "worklet";
      start();
      rotationOrigin.value = angle.value;
    })
    .onUpdate((event) => {
      "worklet";
      angle.value = snapRotation(
        rotationOrigin.value + (event.rotation * 180) / Math.PI,
      );
    })
    .onEnd((_, success) => {
      "worklet";
      finish(success);
    });
  const hold = Gesture.LongPress()
    .enabled(!!change && selected)
    .minDuration(500)
    .onEnd((_, success) => {
      "worklet";
      if (success) scheduleOnRN(setCrop, true);
    });
  const tap = Gesture.Tap()
    .enabled(!!onSelect)
    .hitSlop(8)
    .onEnd((_, success) => {
      "worklet";
      if (success) scheduleOnRN(select);
    });
  const style = useAnimatedStyle(() => ({
    opacity: motion?.alpha ?? 1,
    transform: [
      { translateX: (x.value - 0.5) * width },
      { translateY: (y.value - 0.5 + (motion?.dy ?? 0)) * height },
      { rotate: angle.value + (motion?.rotation ?? 0) + "deg" },
      { scale: scale.value * (motion?.scale ?? 1) },
    ],
  }));
  const vertical = useAnimatedStyle(() => ({
    opacity: active.value > 0 && x.value === 0.5 ? 1 : 0,
  }));
  const horizontal = useAnimatedStyle(() => ({
    opacity: active.value > 0 && y.value === 0.5 ? 1 : 0,
  }));
  const typography = {
    fontSize: doc.size * ratio,
    fontFamily: doc.font ?? "sans-serif",
    padding: 4 * ratio,
  };
  const cropping = crop && selected && !!change;
  const zoom = Math.min(
    4,
    (width * 0.8) / Math.max(size.width, 1),
    (height * 0.62) / Math.max(size.height, 1),
  );
  const renderLabel = (cropped: boolean) => (
    <Animated.View
      onLayout={
        change
          ? (e) => {
              const { width, height } = e.nativeEvent.layout;
              measure({ width, height });
            }
          : undefined
      }
      style={[
        styles.label,
        cropping
          ? { transform: [{ scale: zoom }] }
          : frame
            ? {
                opacity: frame.alpha,
                transform: [
                  { translateX: (initialX - 0.5) * width },
                  { translateY: (initialY - 0.5) * height + frame.y * ratio },
                  { rotate: initialAngle + "deg" },
                  { scale: initialScale * frame.scale },
                ],
              }
            : style,
        {
          backgroundColor:
            cropped || doc.background === false ? "transparent" : "#000C",
        },
      ]}
      accessible={!!onSelect}
      accessibilityRole={onSelect ? "button" : undefined}
      accessibilityLabel={doc.caption}
      accessibilityState={{ selected }}
      onAccessibilityTap={onSelect}
    >
      {cropped && (
        <Text
          allowFontScaling={false}
          style={[styles.text, typography, { opacity: 0 }]}
        >
          {doc.caption}
        </Text>
      )}
      <CaptionContent
        cropped={cropped}
        doc={cropping && draft ? { ...doc, frameCrop: draft } : doc}
      >
        {doc.stroke &&
          [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ].map(([dx, dy], i) => (
            <Text
              accessible={false}
              key={i}
              allowFontScaling={false}
              style={[
                styles.text,
                typography,
                styles.stroke,
                {
                  transform: [
                    { translateX: dx * ratio },
                    { translateY: dy * ratio },
                  ],
                },
              ]}
            >
              {doc.caption}
            </Text>
          ))}
        <Text
          allowFontScaling={false}
          style={[
            styles.text,
            typography,
            { color: doc.color },
            frame?.glow
              ? {
                  textShadowColor: frame.accent,
                  textShadowRadius: frame.glow * ratio,
                  textShadowOffset: { width: 0, height: 0 },
                }
              : doc.shadow && styles.shadow,
          ]}
        >
          {frame?.to ? (
            <>
              {doc.caption.slice(0, frame.from)}
              <Text style={{ color: frame.accent }}>
                {doc.caption.slice(frame.from, frame.to)}
              </Text>
              {doc.caption.slice(frame.to)}
            </>
          ) : (
            doc.caption
          )}
        </Text>
      </CaptionContent>
      {selected && !!change && (
        <View pointerEvents="none" style={styles.outline} />
      )}
    </Animated.View>
  );
  const caption = renderLabel(!!doc.frameCrop || !!(cropping && draft));
  if (cropping && change)
    return (
      <View
        style={[
          StyleSheet.absoluteFill,
          styles.center,
          { backgroundColor: "#100819da", zIndex: 10 },
        ]}
      >
        {caption}
        <View
          style={{
            position: "absolute",
            width: size.width * zoom,
            height: size.height * zoom,
          }}
        >
          <CropHandles
            crop={draft ?? doc.frameCrop}
            preview={preview}
            commit={(frameCrop) => change({ frameCrop })}
          />
        </View>
        <View style={{ position: "absolute", bottom: 4, flexDirection: "row" }}>
          <Pressable onPress={() => change({ frameCrop: undefined })}>
            <Text style={styles.action}>Reset</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setCrop(false);
              preview(undefined);
            }}
          >
            <Text style={styles.action}>Selesai</Text>
          </Pressable>
        </View>
      </View>
    );
  return (
    <View
      pointerEvents={change || onSelect ? "box-none" : "none"}
      style={[StyleSheet.absoluteFill, styles.center]}
    >
      {change && (
        <>
          <Animated.View
            pointerEvents="none"
            style={[styles.guide, { width: 92, height: 1 }, axis]}
          />
          {!!readout && (
            <Text
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 10,
                backgroundColor: "#130D20DE",
                color: "white",
                fontWeight: "700",
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 12,
                zIndex: 8,
              }}
            >
              {readout}
            </Text>
          )}
          <Animated.View
            pointerEvents="none"
            style={[styles.guide, { height: "100%", width: 1 }, vertical]}
          />
          <Animated.View
            pointerEvents="none"
            style={[styles.guide, { width: "100%", height: 1 }, horizontal]}
          />
        </>
      )}
      {change || onSelect ? (
        <GestureDetector
          gesture={Gesture.Simultaneous(pan, pinch, rotate, tap, hold)}
        >
          {caption}
        </GestureDetector>
      ) : (
        caption
      )}
    </View>
  );
}

function CaptionContent({
  cropped,
  doc,
  children,
}: {
  cropped: boolean;
  doc: CaptionProps["doc"];
  children: React.ReactNode;
}) {
  if (!cropped) return <>{children}</>;
  return (
    <CropWindow crop={doc.frameCrop}>
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: doc.background === false ? "transparent" : "#000C",
            borderRadius: 5,
          },
        ]}
      >
        {children}
      </View>
    </CropWindow>
  );
}

const styles = StyleSheet.create({
  action: { padding: 10, color: "white", fontWeight: "bold" },
  center: { justifyContent: "center", alignItems: "center" },
  label: { maxWidth: "92%", borderRadius: 5 },
  text: { fontWeight: "900", textAlign: "center", includeFontPadding: false },
  stroke: { ...StyleSheet.absoluteFill, color: "#000" },
  shadow: {
    textShadowColor: "#000",
    textShadowRadius: 3,
    textShadowOffset: { width: 1, height: 2 },
  },
  guide: { position: "absolute", backgroundColor: "#FF76B5" },
  outline: {
    ...StyleSheet.absoluteFill,
    borderRadius: 5,
    borderColor: "#FF76B5",
    borderWidth: 1,
  },
});
