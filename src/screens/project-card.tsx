import { memo } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { clock } from "../clip";
import type { ProjectSummary } from "../database/projects";

import { ProjectCover } from "./project-cover";
import { useAppearance } from "./ui";

const editedDate = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
type Props = {
  visible: boolean;
  project: ProjectSummary;
  grid: boolean;
  busy: boolean;
  open: (project: ProjectSummary) => void;
  options: (project: ProjectSummary) => void;
};

export const ProjectCard = memo(function ProjectCard({
  visible,
  project,
  grid,
  busy,
  open,
  options,
}: Props) {
  const { s, colors } = useAppearance();
  const { name, updatedAt } = project;
  const duration = clock(project.outputMs).split(".")[0];
  const edited = editedDate.format(updatedAt);

  return (
    <View
      style={[
        styles.card,
        grid ? styles.grid : styles.list,
        { backgroundColor: colors.card },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Buka proyek " + name}
        accessibilityHint={`9:16, durasi ${duration}, diedit ${edited}`}
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={() => open(project)}
        style={({ pressed }) => [
          grid ? styles.gridBody : styles.listBody,
          { opacity: pressed || busy ? 0.65 : 1 },
        ]}
      >
        <View
          style={[
            styles.cover,
            grid ? styles.gridCover : styles.listCover,
            { backgroundColor: colors.button },
          ]}
        >
          <ProjectCover
            visible={visible}
            uri={project.uri}
            durationMs={project.duration}
            size={grid ? 30 : 24}
          />
          {grid && (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.badge, styles.gridRatio]}
            >
              9:16
            </Text>
          )}
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[styles.badge, styles.duration]}
          >
            {duration}
          </Text>
        </View>
        <View style={[styles.details, grid && styles.gridDetails]}>
          <Text numberOfLines={2} style={s.label}>
            {name}
          </Text>
          <Text style={s.hint}>Diedit {edited}</Text>
          {!grid && (
            <Text
              style={[
                styles.badge,
                { backgroundColor: colors.button, color: colors.muted },
              ]}
            >
              9:16
            </Text>
          )}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Opsi proyek " + name}
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={() => options(project)}
        style={({ pressed }) => [
          styles.options,
          grid && styles.gridOptions,
          { opacity: pressed || busy ? 0.65 : 1 },
        ]}
      >
        <View
          style={[
            styles.more,
            { backgroundColor: grid ? "#100C19DC" : colors.button },
          ]}
        >
          <Ionicons
            name="ellipsis-horizontal"
            size={19}
            allowFontScaling={false}
            color={grid ? "white" : colors.text}
          />
        </View>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: 18 },
  list: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 4,
  },
  grid: { width: "48%" },
  listBody: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    paddingRight: 0,
  },
  gridBody: { flexGrow: 1, gap: 10, padding: 8 },
  cover: {
    overflow: "hidden",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  listCover: { width: 80, height: 88 },
  gridCover: { width: "100%", aspectRatio: 1.12 },
  badge: {
    alignSelf: "flex-start",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: "#100C19DC",
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  gridRatio: { position: "absolute", top: 8, left: 6, maxWidth: "48%" },
  duration: {
    position: "absolute",
    bottom: 5,
    right: 5,
    maxWidth: "90%",
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  details: { flexShrink: 1, gap: 4 },
  gridDetails: { paddingHorizontal: 4, paddingBottom: 4 },
  options: {
    width: 48,
    height: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  gridOptions: { position: "absolute", top: 6, right: 6 },
  more: { padding: 6, borderRadius: 16 },
});
