import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Image } from "react-native";
import { demo, localSource } from "../clip";
import { coverFile } from "../covers";
import { useAppearance } from "./ui";

export function ProjectCover({
  uri,
  size = 24,
}: {
  uri: string;
  size?: number;
}) {
  const { colors } = useAppearance();
  const [failed, setFailed] = useState(false);
  const local = localSource.safeParse(uri).success;
  const source =
    uri === demo
      ? require("../../assets/senja.jpg")
      : local
        ? { uri: coverFile(uri).uri }
        : null;
  if (failed || !source)
    return (
      <Ionicons
        name={local ? "film-outline" : "link"}
        color={colors.accent}
        size={size}
      />
    );
  return (
    <Image
      style={{ width: "100%", height: "100%" }}
      source={source}
      resizeMode="cover"
      onError={() => setFailed(true)}
    />
  );
}
