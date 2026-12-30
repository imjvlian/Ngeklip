import { useEffect, createContext, useContext } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { fitScale, snapAxis, wrapAngle } from "../caption-transform";
import type { CaptionStyle } from "../presets";

type Change = (patch: Partial<CaptionStyle>) => void;

const CanvasHeight = createContext<number | undefined>(undefined);
function useCanvasSize() {
  const screen = useWindowDimensions();
  const height =
    useContext(CanvasHeight) ??
    Math.min(
      screen.height * 0.43,
      450,
      (Math.max(1, screen.width - 64) * 16) / 9,
    );
  return { height, width: (height * 9) / 16 };
}

export function ClipCanvas({
  doc,
  children,
  change,
  overlays,
  hideCaption = false,
  canvasHeight,
}: {
  doc: CaptionStyle;
  children: React.ReactNode;
  change?: Change;
  overlays?: React.ReactNode;
  hideCaption?: boolean;
  canvasHeight?: number;
}) {
  const size = useCanvasSize();
  return (
    <CanvasHeight.Provider value={canvasHeight}>
      <View
        style={[
          styles.canvas,
          canvasHeight
            ? { height: canvasHeight, width: (canvasHeight * 9) / 16 }
            : size,
        ]}
      >
        {children}
        {!hideCaption && !!doc.caption && (
          <CaptionOverlay doc={doc} change={change} selected={!!change} />
        )}
        {overlays}
      </View>
    </CanvasHeight.Provider>
  );
}

type Props = {
  doc: CaptionStyle;
  change?: Change;
  onSelect?: () => void;
  selected?: boolean;
};

export function CaptionOverlay(props: Props) {
  return props.doc.caption ? <InteractiveText {...props} /> : null;
}

function InteractiveText({
  doc,
  change,
  onSelect,
  selected = !!change,
}: Props) {
  const { height, width } = useCanvasSize();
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
  const dragging = useSharedValue(false);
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
    if (!active.value) scheduleOnRN(select);
    active.value++;
  }
  function finish() {
    "worklet";
    active.value--;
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
      dragging.value = true;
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
    .onEnd(() => {
      "worklet";
      dragging.value = false;
      finish();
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
    .onEnd(finish);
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
      angle.value = wrapAngle(
        rotationOrigin.value + (event.rotation * 180) / Math.PI,
      );
    })
    .onEnd(finish);
  const tap = Gesture.Tap()
    .enabled(!!onSelect)
    .hitSlop(8)
    .onEnd((_, success) => {
      "worklet";
      if (success) scheduleOnRN(select);
    });
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: (x.value - 0.5) * width },
      { translateY: (y.value - 0.5) * height },
      { rotate: angle.value + "deg" },
      { scale: scale.value },
    ],
  }));
  const vertical = useAnimatedStyle(() => ({
    opacity: dragging.value && x.value === 0.5 ? 1 : 0,
  }));
  const horizontal = useAnimatedStyle(() => ({
    opacity: dragging.value && y.value === 0.5 ? 1 : 0,
  }));
  const typography = {
    fontSize: doc.size * ratio,
    fontFamily: doc.font ?? "sans-serif",
    padding: 4 * ratio,
  };
  const caption = (
    <Animated.View
      style={[
        styles.label,
        style,
        { backgroundColor: doc.background === false ? "transparent" : "#000C" },
      ]}
      accessible={!!onSelect}
      accessibilityRole={onSelect ? "button" : undefined}
      accessibilityLabel={doc.caption}
      accessibilityState={{ selected }}
      onAccessibilityTap={onSelect}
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
          doc.shadow && styles.shadow,
        ]}
      >
        {doc.caption}
      </Text>
      {selected && !!change && (
        <View pointerEvents="none" style={styles.outline} />
      )}
    </Animated.View>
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
          gesture={Gesture.Simultaneous(pan, pinch, rotate, tap)}
        >
          {caption}
        </GestureDetector>
      ) : (
        caption
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    alignSelf: "center",
    backgroundColor: "black",
    overflow: "hidden",
    borderRadius: 12,
  },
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
