import { ExportRecovery } from "./export-recovery";
import { FirstVisit } from "./onboarding";
import { ProjectCover } from "./project-cover";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useScrollToTop } from "expo-router";
import { refreshContent, useContent } from "../content-store";
import { useOpenEditor } from "./use-open-editor";
import { useProjects } from "./use-projects";
import ProjectBrowser from "./project-browser";
import { useRef, useState, useCallback } from "react";
import {
  FlatList,
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { clock } from "../clip";
import { homeLayout } from "../home-layout";

import { useAppearance } from "./ui";
import { HomeHeader, SectionTitle, DemoRow } from "./home";
import SourceSheet from "./source-sheet";
import { Templates } from "./templates";

export default function Library({
  projectsOnly = false,
}: {
  projectsOnly?: boolean;
}) {
  const { colors, s } = useAppearance();
  const announcement = useContent((c) => c.announcement);
  useFocusEffect(
    useCallback(() => {
      if (!projectsOnly) void refreshContent();
    }, [projectsOnly]),
  );
  const { width, fontScale } = useWindowDimensions();
  const layout = homeLayout(width, fontScale);

  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(list);
  const {
    projects,
    loaded,
    error: loadError,
    select,
    selectionError,
    opening,
  } = useProjects(projectsOnly ? 0 : 3);
  const {
    open,
    playDemo,
    importVideo,
    openDownload,
    importSelection,
    importAI,
    busy: editorBusy,
    error,
    sheet,
    showSheet,
    closeSheet,
    url,
    setUrl,
  } = useOpenEditor();
  const busy = editorBusy || opening;
  const cardWidth =
    projects.length === 1
      ? Math.min(width - layout.gutter * 2, 400)
      : layout.cardWidth;
  const [visible, setVisible] = useState(new Set<number>());
  const onVisible = useCallback(
    ({ viewableItems }: { viewableItems: { item: { id: number } }[] }) =>
      setVisible(new Set(viewableItems.map((v) => v.item.id))),
    [],
  );
  const card = ({ item: p }: { item: (typeof projects)[number] }) => {
    const duration = clock(p.outputMs).split(".")[0];
    const edited = new Date(p.updatedAt).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
    return (
      <Pressable
        key={p.id}
        accessibilityRole="button"
        accessibilityLabel={`Buka proyek ${p.name}, 9:16, durasi ${duration}, diedit ${edited}`}
        accessibilityState={{ disabled: !!busy }}
        disabled={!!busy}
        onPress={() => void select(p, open)}
        style={({ pressed }) => [
          s.card,
          s.row,
          styles.project,
          {
            width: cardWidth,
            borderRadius: layout.radius,
            opacity: pressed || busy ? 0.7 : 1,
          },
        ]}
      >
        <View style={[styles.cover, { backgroundColor: colors.button }]}>
          <ProjectCover
            visible={visible.has(p.id)}
            uri={p.uri}
            durationMs={p.duration}
          />
          <Text style={styles.duration} numberOfLines={1} adjustsFontSizeToFit>
            {duration}
          </Text>
        </View>
        <View style={styles.details}>
          <Text numberOfLines={1} style={s.label}>
            {p.name}
          </Text>
          <Text style={s.hint}>Diedit {edited}</Text>
          <View style={styles.actions}>
            <Text
              style={[
                styles.ratio,
                { backgroundColor: colors.button, color: colors.muted },
              ]}
            >
              9:16
            </Text>
            <View style={styles.resume}>
              <Text style={[styles.resumeLabel, { color: colors.accent }]}>
                Lanjut edit
              </Text>
              <Ionicons name="arrow-forward" size={15} color={colors.accent} />
            </View>
          </View>
        </View>
      </Pressable>
    );
  };
  return (
    <SafeAreaView style={s.page} edges={["top", "left", "right"]}>
      {!projectsOnly && (
        <FirstVisit
          scroll={list}
          launch={(path) => {
            if (path === "create") showSheet("create");
            else if (path === "youtube") showSheet("youtube");
            else if (path === "demo") playDemo();
            else void importVideo();
          }}
        />
      )}
      {projectsOnly ? (
        <ProjectBrowser
          open={open}
          create={() => {
            Keyboard.dismiss();
            showSheet("create");
          }}
          busy={!!busy}
          error={sheet ? "" : error}
        />
      ) : (
        <ScrollView
          ref={list}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            s.body,
            { paddingHorizontal: layout.gutter, gap: layout.gap },
          ]}
        >
          <HomeHeader
            youtube={() => showSheet("youtube")}
            disabled={!!busy}
            create={() => showSheet("create")}
            gallery={importVideo}
            ai={importAI}
            link={() => showSheet("link")}
          />
          <ExportRecovery />
          {!!announcement && (
            <View style={s.card}>
              <Text style={s.label}>Kabar Ngeklip</Text>
              <Text style={s.hint}>{announcement}</Text>
            </View>
          )}
          {busy && !sheet && (
            <View style={s.row}>
              <ActivityIndicator color={colors.accent} />
              <Text style={s.hint}>
                {busy === "gallery" ? "Mengimpor video…" : "Memeriksa video…"}
              </Text>
            </View>
          )}
          <SectionTitle title="Proyek terbaru" href="/projects" />
          {!!(error || selectionError || loadError) && !sheet && (
            <Text accessibilityRole="alert" style={s.error}>
              {error || selectionError || loadError}
            </Text>
          )}
          {!loaded ? (
            <ActivityIndicator color={colors.accent} />
          ) : !projects.length ? (
            !loadError && <DemoRow onPress={playDemo} disabled={!!busy} />
          ) : (
            <FlatList
              data={projects}
              keyExtractor={(p) => String(p.id)}
              renderItem={card}
              onViewableItemsChanged={onVisible}
              key={projects[0].id}
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={cardWidth + layout.railGap}
              decelerationRate="fast"
              style={{ marginHorizontal: -layout.gutter }}
              contentContainerStyle={{
                paddingHorizontal: layout.gutter,
                gap: layout.railGap,
              }}
            />
          )}
          <SectionTitle title="Template pilihan" href="/templates" />
          <Templates featured disabled={!!busy} />
        </ScrollView>
      )}
      {sheet && (
        <SourceSheet
          youtube={() => showSheet("youtube")}
          openDownload={openDownload}
          importSelection={importSelection}
          screen={sheet}
          close={closeSheet}
          ai={importAI}
          gallery={importVideo}
          link={() => showSheet("link")}
          demo={playDemo}
          busy={!!busy}
          url={url}
          setUrl={setUrl}
          submit={() => open()}
          error={error}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  project: { padding: 10, gap: 12 },
  cover: {
    width: 80,
    height: 88,
    borderRadius: 12,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  duration: {
    position: "absolute",
    right: 5,
    bottom: 5,
    maxWidth: "90%",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: "#100C19DC",
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  details: { flex: 1, gap: 3 },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    marginTop: 5,
    gap: 8,
  },
  ratio: {
    fontSize: 12,
    fontWeight: "700",
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  resume: { flexDirection: "row", alignItems: "center", gap: 4 },
  resumeLabel: { fontSize: 13, fontWeight: "700", flexShrink: 1 },
});
