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
import type {
  DurationFilter,
  SortKey,
  ProjectSummary,
} from "../database/projects";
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

export default function ProjectBrowser({
  open,
  create,
  busy: editorBusy,
  error: editorError,
}: Props) {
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
  const list = useRef<FlatList<ProjectSummary>>(null);
  useScrollToTop(list);
  const {
    projects,
    hasMore,
    loaded,
    loading,
    error: loadError,
    refresh,
    select,
    opening,
    selectionError,
  } = useProjects(limit, term, sort, filter);
  const busy = editorBusy || opening;
  const error = editorError || selectionError;
  const resetPage = useCallback(() => {
    setLimit(20);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);
  const chooseSort = useCallback(
    (value: SortKey) => {
      if (value !== sort) {
        setSort(value);
        resetPage();
      }
    },
    [sort, resetPage],
  );
  const chooseFilter = useCallback(
    (value: DurationFilter) => {
      if (value !== filter) {
        setFilter(value);
        resetPage();
      }
    },
    [filter, resetPage],
  );
  useEffect(() => {
    if (search.trim() === term) return;
    const timer = setTimeout(() => {
      setTerm(search.trim());
      resetPage();
    }, 180);
    return () => clearTimeout(timer);
  }, [search, term, resetPage]);
  function clearFilters() {
    Keyboard.dismiss();
    setSearch("");
    setTerm("");
    setFilter("all");
    resetPage();
  }

  const toggleLayout = useCallback(() => {
    setGrid(!grid);
    Storage.setItemAsync("project-layout", grid ? "list" : "grid").catch(
      () => {},
    );
  }, [grid]);

  const [visible, setVisible] = useState(new Set<number>());
  const onVisible = useCallback(
    ({ viewableItems }: { viewableItems: { item: { id: number } }[] }) => {
      setVisible(new Set(viewableItems.map((v) => v.item.id)));
    },
    [],
  );
  const openSummary = useCallback(
    (p: ProjectSummary) => void select(p, open),
    [select, open],
  );
  const options = useCallback(
    (p: ProjectSummary) => {
      Keyboard.dismiss();
      void select(p, setSelected);
    },
    [select],
  );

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
        setSort={chooseSort}
        filter={filter}
        setFilter={chooseFilter}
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
        initialNumToRender={grid ? 2 : 4}
        windowSize={5}
        maxToRenderPerBatch={grid ? 2 : 4}
        onViewableItemsChanged={onVisible}
        renderItem={({ item }) => (
          <ProjectCard
            visible={visible.has(item.id)}
            project={item}
            grid={grid}
            open={openSummary}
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
