import { useScrollToTop } from "expo-router";
import { useOpenEditor } from "./use-open-editor";
import { useProjects } from "./use-projects";
import ProjectBrowser from "./project-browser";
import { useRef } from "react";
import {
  Image,
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { clock, demo, localSource } from "../clip";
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

  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(list);
  const {
    projects,
    loaded,
    error: loadError,
  } = useProjects(projectsOnly ? 0 : 3);
  const {
    open,
    playDemo,
    importVideo,
    busy,
    error,
    sheet,
    showSheet,
    closeSheet,
    url,
    setUrl,
  } = useOpenEditor();
  const cover = {
    width: 154,
    height: 86,
    borderRadius: 10,
  };
  const cards = projects.map((p) => (
    <Pressable
      key={p.id}
      accessibilityRole="button"
      disabled={!!busy}
      onPress={() => open(p)}
      style={[s.card, { width: 178, gap: 8, padding: 12 }]}
    >
      {p.data.uri === demo ? (
        <Image source={require("../../assets/senja.jpg")} style={cover} />
      ) : (
        <View
          style={{
            ...cover,
            backgroundColor: colors.button,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Ionicons
            name={
              localSource.safeParse(p.data.uri).success
                ? "film-outline"
                : "link"
            }
            color={colors.accent}
            size={24}
          />
        </View>
      )}
      <View>
        <Text numberOfLines={1} style={s.label}>
          {p.name}
        </Text>
        <Text style={s.hint}>
          9:16 · {clock(p.data.end - p.data.start).split(".")[0]}
        </Text>
        <Text style={s.hint} numberOfLines={1}>
          Diedit{" "}
          {new Date(p.updatedAt).toLocaleString("id-ID", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </Text>
      </View>
    </Pressable>
  ));
  return (
    <SafeAreaView style={s.page} edges={["top", "left", "right"]}>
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
          contentContainerStyle={s.body}
        >
          <HomeHeader
            disabled={!!busy}
            create={() => showSheet("create")}
            gallery={importVideo}
            link={() => showSheet("link")}
          />
          {busy && !sheet && (
            <View style={s.row}>
              <ActivityIndicator color={colors.accent} />
              <Text style={s.hint}>
                {busy === "gallery" ? "Mengimpor video…" : "Memeriksa video…"}
              </Text>
            </View>
          )}
          <SectionTitle title="Proyek terbaru" href="/projects" />
          {!!(error || loadError) && !sheet && (
            <Text accessibilityRole="alert" style={s.error}>
              {error || loadError}
            </Text>
          )}
          {!loaded ? (
            <ActivityIndicator color={colors.accent} />
          ) : !projects.length ? (
            !loadError && <DemoRow onPress={playDemo} disabled={!!busy} />
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginHorizontal: -20 }}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
            >
              {cards}
            </ScrollView>
          )}
          <SectionTitle title="Template pilihan" href="/templates" />
          <Templates featured disabled={!!busy} />
        </ScrollView>
      )}
      {sheet && (
        <SourceSheet
          screen={sheet}
          close={closeSheet}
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
