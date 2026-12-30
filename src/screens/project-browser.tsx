import Ionicons from "@expo/vector-icons/Ionicons";
import { useScrollToTop } from "expo-router";
import Storage from "expo-sqlite/kv-store";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { clock, demo, localSource } from "../clip";
import { sortLabels, type SortKey } from "../database/projects";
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
  const [sorting, setSorting] = useState(false);
  const [selected, setSelected] = useState<Project>();
  const [limit, setLimit] = useState(20);
  const list = useRef<FlatList<Project>>(null);
  useScrollToTop(list);
  const {
    projects,
    hasMore,
    loaded,
    error: loadError,
    refresh,
  } = useProjects(limit, term, sort);
  useEffect(() => {
    const timer = setTimeout(() => {
      setTerm(search.trim());
      setLimit(20);
      list.current?.scrollToOffset({ offset: 0, animated: false });
    }, 180);
    return () => clearTimeout(timer);
  }, [search]);

  function toggleLayout() {
    setGrid(!grid);
    Storage.setItemAsync("project-layout", grid ? "list" : "grid").catch(
      () => {},
    );
  }

  function card({ item: p }: { item: Project }) {
    const cover = {
      width: grid ? ("100%" as const) : 64,
      height: grid ? 102 : 78,
      borderRadius: 12,
    };
    return (
      <View
        style={[
          s.card,
          { padding: 10, gap: 6 },
          grid ? { width: "48%" } : s.row,
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"Buka proyek " + p.name}
          disabled={busy}
          style={({ pressed }) => [
            grid ? { gap: 8 } : [s.row, { flex: 1 }],
            { opacity: pressed ? 0.65 : 1 },
          ]}
          onPress={() => open(p)}
        >
          <View
            style={[
              cover,
              {
                overflow: "hidden",
                backgroundColor: colors.button,
                alignItems: "center",
                justifyContent: "center",
              },
            ]}
          >
            {p.data.uri === demo ? (
              <Image
                source={require("../../assets/senja.jpg")}
                style={{ width: "100%", height: "100%" }}
              />
            ) : (
              <Ionicons
                name={
                  localSource.safeParse(p.data.uri).success
                    ? "film-outline"
                    : "link"
                }
                size={grid ? 30 : 23}
                color={colors.accent}
              />
            )}
            <Text
              style={{
                position: "absolute",
                bottom: 5,
                right: 5,
                paddingVertical: 2,
                paddingHorizontal: 5,
                borderRadius: 5,
                backgroundColor: "#100C19D9",
                color: "white",
                fontSize: 11,
                fontVariant: ["tabular-nums"],
              }}
            >
              {clock(p.data.end - p.data.start).split(".")[0]}
            </Text>
          </View>
          <View style={grid ? { gap: 3 } : { flex: 1, gap: 4 }}>
            <Text style={s.label} numberOfLines={1}>
              {p.name}
            </Text>
            <Text style={[s.hint, { fontSize: 12 }]} numberOfLines={1}>
              9:16 ·{" "}
              {new Date(p.updatedAt).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"Opsi proyek " + p.name}
          disabled={busy}
          style={[
            {
              width: 44,
              height: 44,
              alignItems: "center",
              justifyContent: "center",
            },
            grid && { position: "absolute", top: 8, right: 8 },
          ]}
          onPress={() => {
            Keyboard.dismiss();
            setSelected(p);
          }}
        >
          <View
            style={{
              borderRadius: 18,
              padding: 6,
              backgroundColor: grid ? "#100C19CB" : "transparent",
            }}
          >
            <Ionicons
              name="ellipsis-horizontal"
              color={grid ? "white" : colors.text}
              size={20}
            />
          </View>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      <View style={[s.body, { paddingBottom: 10, gap: 10 }]}>
        <View style={s.row}>
          <Text style={[s.title, { flex: 1 }]}>Proyek saya</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Proyek baru"
            disabled={busy}
            onPress={create}
            style={{
              padding: 10,
              backgroundColor: colors.button,
              borderRadius: 15,
            }}
          >
            <Ionicons name="add" color={colors.accent} size={26} />
          </Pressable>
        </View>
        <View
          style={[
            s.row,
            s.input,
            { backgroundColor: colors.card, paddingVertical: 0 },
          ]}
        >
          <Ionicons name="search-outline" size={20} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            accessibilityLabel="Cari proyek"
            placeholder="Cari nama proyek"
            placeholderTextColor={colors.muted}
            style={{ color: colors.text, flex: 1, minHeight: 48 }}
            returnKeyType="search"
            autoCorrect={false}
            onFocus={() => setSorting(false)}
          />
          {!!search && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bersihkan pencarian"
              hitSlop={10}
              onPress={() => setSearch("")}
            >
              <Ionicons name="close-circle" color={colors.muted} size={20} />
            </Pressable>
          )}
        </View>
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"Urutkan proyek, " + sortLabels[sort]}
            accessibilityState={{ expanded: sorting }}
            onPress={() => {
              Keyboard.dismiss();
              setSorting(!sorting);
            }}
            style={[s.row, { minHeight: 44 }]}
          >
            <Ionicons name="swap-vertical" size={18} color={colors.text} />
            <Text style={[s.label, { fontSize: 14 }]}>{sortLabels[sort]}</Text>
            <Ionicons
              name={sorting ? "chevron-up" : "chevron-down"}
              size={15}
              color={colors.muted}
            />
          </Pressable>
          <Pressable
            accessibilityLabel={grid ? "Tampilan daftar" : "Tampilan grid"}
            accessibilityRole="button"
            onPress={toggleLayout}
            style={{ padding: 11 }}
          >
            <Ionicons
              name={grid ? "list" : "grid-outline"}
              size={22}
              color={colors.text}
            />
          </Pressable>
        </View>
        {sorting && (
          <View style={[s.card, { gap: 0, paddingVertical: 4 }]}>
            {(Object.keys(sortLabels) as SortKey[]).map((key) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected: sort === key }}
                style={[s.row, { minHeight: 44 }]}
                onPress={() => {
                  setSort(key);
                  setLimit(20);
                  setSorting(false);
                  list.current?.scrollToOffset({ offset: 0, animated: false });
                }}
              >
                <Text
                  style={[
                    s.label,
                    {
                      flex: 1,
                      color: key === sort ? colors.accent : colors.text,
                    },
                  ]}
                >
                  {sortLabels[key]}
                </Text>
                {key === sort && (
                  <Ionicons name="checkmark" size={18} color={colors.accent} />
                )}
              </Pressable>
            ))}
          </View>
        )}
        {!!(error || loadError) && (
          <Text accessibilityRole="alert" style={s.error}>
            {error || loadError}
          </Text>
        )}
        {busy && <ActivityIndicator color={colors.accent} />}
      </View>
      <FlatList
        ref={list}
        key={grid ? "grid" : "list"}
        numColumns={grid ? 2 : 1}
        data={projects}
        renderItem={card}
        keyExtractor={(p) => String(p.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        columnWrapperStyle={
          grid ? { justifyContent: "space-between" } : undefined
        }
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 20,
          gap: 12,
        }}
        ListEmptyComponent={
          !loaded ? (
            <ActivityIndicator color={colors.accent} />
          ) : loadError ? undefined : (
            <View style={{ alignItems: "center", paddingTop: 32, gap: 12 }}>
              <Ionicons
                name={term ? "search" : "folder-open-outline"}
                color={colors.muted}
                size={42}
              />
              <Text style={s.label}>
                {term ? "Proyek tidak ditemukan" : "Belum ada proyek"}
              </Text>
              <Button
                label={term ? "Bersihkan pencarian" : "Buat proyek pertama"}
                onPress={term ? () => setSearch("") : create}
                active
                disabled={busy}
              />
            </View>
          )
        }
        ListFooterComponent={
          hasMore ? (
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
