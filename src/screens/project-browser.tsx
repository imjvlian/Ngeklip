import { ProjectToolbar } from "./project-toolbar";
import { ProjectCard } from "./project-card";
import { homeLayout } from "../home-layout";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useScrollToTop } from "expo-router";
import Storage from "expo-sqlite/kv-store";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  useWindowDimensions,
  Text,
  View,
} from "react-native";
import type { DurationFilter, SortKey } from "../database/projects";
import type { Project } from "../editor-session";
import { Button, useAppearance } from "./ui";
import ProjectActions from "./project-actions";
import { useProjects } from "./use-projects";

type Props = {
  open: (project: Project) => void;
  create: () => void;
  busy: boolean;
  error: string;
};

export default function ProjectBrowser({ open, create, busy, error }: Props) {
  const { s, colors } = useAppearance();
  const [grid, setGrid] = useState(() => {
    try {
      return Storage.getItemSync("project-layout") === "grid";
    } catch {
      return false;
    }
  });
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [filter, setFilter] = useState<DurationFilter>("all");
  const { width, fontScale } = useWindowDimensions();
  const { gutter } = homeLayout(width, fontScale);
  const filtered = !!term || filter !== "all";
  const [selected, setSelected] = useState<Project>();
  const [limit, setLimit] = useState(20);
  const list = useRef<FlatList<Project>>(null);
  useScrollToTop(list);
  const {
    projects,
    hasMore,
    loaded,
    loading,
    error: loadError,
    refresh,
  } = useProjects(limit, term, sort, filter);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search.trim() !== term) {
        setTerm(search.trim());
        resetPage();
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [search, term]);

  function resetPage() {
    setLimit(20);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }
  function clearFilters() {
    Keyboard.dismiss();
    setSearch("");
    setTerm("");
    setFilter("all");
    resetPage();
  }

  function toggleLayout() {
    setGrid(!grid);
    Storage.setItemAsync("project-layout", grid ? "list" : "grid").catch(
      () => {},
    );
  }

  const [visible, setVisible] = useState(new Set<number>());
  const onVisible = useCallback(
    ({ viewableItems }: { viewableItems: { item: { id: number } }[] }) => {
      setVisible(new Set(viewableItems.map((v) => v.item.id)));
    },
    [],
  );
  const options = useCallback((p: Project) => {
    Keyboard.dismiss();
    setSelected(p);
  }, []);

  return (
    <>
      <ProjectToolbar
        create={create}
        busy={busy}
        grid={grid}
        toggleLayout={toggleLayout}
        search={search}
        setSearch={setSearch}
        sort={sort}
        setSort={(value) => {
          if (value !== sort) {
            setSort(value);
            resetPage();
          }
        }}
        filter={filter}
        setFilter={(value) => {
          if (value !== filter) {
            setFilter(value);
            resetPage();
          }
        }}
      />
      {!!error && (
        <Text
          accessibilityRole="alert"
          style={[s.error, { paddingHorizontal: gutter }]}
        >
          {error}
        </Text>
      )}
      {busy && <ActivityIndicator color={colors.accent} />}
      <FlatList
        ref={list}
        key={grid ? "grid" : "list"}
        numColumns={grid ? 2 : 1}
        data={projects}
        initialNumToRender={6}
        windowSize={5}
        maxToRenderPerBatch={6}
        onViewableItemsChanged={onVisible}
        renderItem={({ item }) => (
          <ProjectCard
            visible={visible.has(item.id)}
            project={item}
            grid={grid}
            open={open}
            options={options}
            busy={busy}
          />
        )}
        keyExtractor={(p) => String(p.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        columnWrapperStyle={
          grid ? { justifyContent: "space-between" } : undefined
        }
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingBottom: 20,
          gap: 12,
        }}
        ListEmptyComponent={
          !loaded || (loading && !!loadError) ? (
            <ActivityIndicator color={colors.accent} />
          ) : loadError ? (
            <View style={s.card}>
              <Text accessibilityRole="alert" style={s.error}>
                {loadError}
              </Text>
              <Button label="Coba lagi" onPress={refresh} disabled={loading} />
            </View>
          ) : (
            <View style={{ alignItems: "center", paddingTop: 32, gap: 12 }}>
              <Ionicons
                name={filtered ? "search" : "folder-open-outline"}
                color={colors.muted}
                size={42}
              />
              <Text style={s.label}>
                {filtered ? "Proyek tidak ditemukan" : "Belum ada proyek"}
              </Text>
              <Text style={[s.hint, { textAlign: "center" }]}>
                {filtered
                  ? "Coba nama lain atau ubah filter durasi."
                  : "Mulai dari video galeri atau tautan. Proyek yang disimpan akan muncul di sini."}
              </Text>
              <Button
                label={
                  filtered
                    ? "Atur ulang pencarian dan filter"
                    : "Buat proyek pertama"
                }
                onPress={filtered ? clearFilters : create}
                active
                disabled={busy}
              />
            </View>
          )
        }
        ListFooterComponent={
          hasMore && loading ? (
            <ActivityIndicator color={colors.accent} />
          ) : hasMore ? (
            <Button label="Muat lagi" onPress={() => setLimit((n) => n + 20)} />
          ) : undefined
        }
      />
      {selected && (
        <ProjectActions
          project={selected}
          close={() => setSelected(undefined)}
          changed={refresh}
        />
      )}
    </>
  );
}
