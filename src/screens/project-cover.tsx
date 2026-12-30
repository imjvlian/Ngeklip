import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image } from "react-native";
import { demo, localSource } from "../clip";
import { coverFile, restoreCover } from "../covers";
import { useAppearance } from "./ui";

export function ProjectCover({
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
  useFocusEffect(
    useCallback(() => {
      if (!local || state !== "missing") return;
      let active = true;
      restoreCover(uri, durationMs).then(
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
    }, [uri, durationMs, state, local]),
  );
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
      resizeMode="cover"
      onError={() =>
        setState(local && state === "initial" ? "missing" : "failed")
      }
    />
  );
}
