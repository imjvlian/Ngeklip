import Ionicons from "@expo/vector-icons/Ionicons";
import { usePreviewVisible } from "./use-preview-visible";
import { useEffect, useState } from "react";
import { ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { demo, localSource } from "../clip";
import { coverFile, restoreCover } from "../covers";
import { useAppearance } from "./ui";

export function ProjectCover(props: {
  uri: string;
  durationMs: number;
  size?: number;
  visible?: boolean;
}) {
  const active = usePreviewVisible();
  if (!active || props.visible === false) return null;
  return <LoadedCover key={props.uri} {...props} />;
}
function LoadedCover({
  uri,
  durationMs,
  size = 24,
}: {
  uri: string;
  durationMs: number;
  size?: number;
}) {
  const { colors } = useAppearance();
  const [state, setState] = useState<
    "initial" | "missing" | "retry" | "failed"
  >("initial");
  const local = localSource.safeParse(uri).success;
  useEffect(() => {
    if (!local || state !== "missing") return;
    let active = true;
    restoreCover(uri, durationMs, () => active).then(
      () => {
        if (active) setState("retry");
      },
      () => {
        if (active) setState("failed");
      },
    );
    return () => {
      active = false;
    };
  }, [uri, durationMs, state, local]);
  if (state === "missing")
    return <ActivityIndicator size="small" color={colors.accent} />;
  if (state === "failed" || (!local && uri !== demo))
    return (
      <Ionicons
        name={local ? "film-outline" : "link"}
        color={colors.accent}
        size={size}
      />
    );
  return (
    <Image
      key={state}
      style={{ width: "100%", height: "100%" }}
      source={
        uri === demo
          ? require("../../assets/senja.jpg")
          : { uri: coverFile(uri).uri }
      }
      contentFit="cover"
      cachePolicy="none"
      recyclingKey={uri}
      onError={() =>
        setState(local && state === "initial" ? "missing" : "failed")
      }
    />
  );
}
