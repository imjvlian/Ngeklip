import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useState } from "react";
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  durationLabels,
  sortLabels,
  type DurationFilter,
  type SortKey,
} from "../database/projects";
import { homeLayout } from "../home-layout";
import { brand, useAppearance } from "./ui";

type Props = {
  create: () => void;
  busy: boolean;
  search: string;
  setSearch: (value: string) => void;
  grid: boolean;
  toggleLayout: () => void;
  sort: SortKey;
  setSort: (value: SortKey) => void;
  filter: DurationFilter;
  setFilter: (value: DurationFilter) => void;
};

const shortSort: Record<SortKey, string> = {
  recent: "Terbaru",
  oldest: "Terlama",
  name: "Nama A–Z",
  duration: "Terpanjang",
};

export const ProjectToolbar = memo(function ProjectToolbar({
  create,
  busy,
  search,
  setSearch,
  grid,
  toggleLayout,
  sort,
  setSort,
  filter,
  setFilter,
}: Props) {
  const { colors, s } = useAppearance();
  const { width, fontScale } = useWindowDimensions();
  const { gutter } = homeLayout(width, fontScale);
  const { bottom } = useSafeAreaInsets();
  const [sheet, setSheet] = useState<"sort" | "duration" | null>(null);
  const [focused, setFocused] = useState(false);
  const close = () => setSheet(null);
  const filtered = filter !== "all";
  const compact = (width - 2 * gutter) / fontScale < 230;

  function options<T extends string>(
    labels: Record<T, string>,
    value: T,
    select: (key: T) => void,
  ) {
    return (Object.keys(labels) as T[]).map((key) => {
      const selected = key === value;
      return (
        <Pressable
          key={key}
          accessibilityRole="radio"
          accessibilityState={{ checked: selected }}
          style={({ pressed }) => [
            s.row,
            styles.option,
            {
              backgroundColor:
                selected || pressed ? colors.button : colors.card,
            },
          ]}
          onPress={() => {
            select(key);
            close();
          }}
        >
          <Text
            style={[
              s.label,
              { flex: 1, color: selected ? colors.accent : colors.text },
            ]}
          >
            {labels[key]}
          </Text>
          {selected && (
            <Ionicons name="checkmark-circle" size={22} color={colors.accent} />
          )}
        </Pressable>
      );
    });
  }

  return (
    <View
      style={{
        paddingHorizontal: gutter,
        paddingTop: 16,
        paddingBottom: 8,
        gap: 8,
      }}
    >
      <View style={[s.row, { marginBottom: 4 }]}>
        <Text accessibilityRole="header" style={[s.title, { flex: 1 }]}>
          Proyek saya
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Proyek baru"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={create}
          style={({ pressed }) => ({ opacity: busy || pressed ? 0.65 : 1 })}
        >
          <LinearGradient
            colors={brand.button}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[s.row, styles.add]}
          >
            <Ionicons name="add" size={22} color="white" />
            {!compact && (
              <Text style={[s.label, { color: "white" }]}>Baru</Text>
            )}
          </LinearGradient>
        </Pressable>
      </View>
      <View style={s.row}>
        <View
          style={[
            s.row,
            styles.search,
            {
              backgroundColor: colors.card,
              borderColor: focused ? colors.accent : colors.border,
            },
          ]}
        >
          <Ionicons name="search-outline" size={20} color={colors.muted} />
          <TextInput
            accessibilityLabel="Cari proyek"
            value={search}
            onChangeText={setSearch}
            placeholder="Cari nama proyek"
            placeholderTextColor={colors.muted}
            autoCorrect={false}
            returnKeyType="search"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={{ color: colors.text, fontSize: 15, flex: 1, minHeight: 48 }}
          />
          {!!search && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bersihkan pencarian"
              style={styles.icon}
              onPress={() => setSearch("")}
            >
              <Ionicons name="close-circle" size={20} color={colors.muted} />
            </Pressable>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={grid ? "Tampilan daftar" : "Tampilan grid"}
          onPress={() => {
            Keyboard.dismiss();
            toggleLayout();
          }}
          style={({ pressed }) => [
            styles.icon,
            { backgroundColor: pressed ? colors.button : colors.card },
          ]}
        >
          <Ionicons
            name={grid ? "list" : "grid-outline"}
            size={22}
            color={colors.text}
          />
        </Pressable>
      </View>
      <View style={s.row}>
        {(
          [
            [
              "sort",
              "Urutkan proyek",
              "swap-vertical",
              sortLabels[sort],
              shortSort[sort],
              sort !== "recent",
            ],
            [
              "duration",
              "Filter durasi",
              "time-outline",
              durationLabels[filter],
              filtered ? durationLabels[filter] : "Durasi",
              filtered,
            ],
          ] as const
        ).map(([key, title, icon, full, label, active]) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={title + ", " + full}
            accessibilityState={{ expanded: sheet === key }}
            onPress={() => {
              Keyboard.dismiss();
              setSheet(key);
            }}
            style={({ pressed }) => [
              s.row,
              styles.control,
              {
                backgroundColor:
                  active || pressed ? colors.button : colors.card,
              },
            ]}
          >
            {!compact && (
              <Ionicons
                name={icon}
                size={17}
                color={active ? colors.accent : colors.muted}
              />
            )}
            <Text
              style={[
                s.label,
                {
                  fontSize: 13,
                  flexShrink: 1,
                  color: active ? colors.accent : colors.text,
                },
              ]}
            >
              {label}
            </Text>
            <Ionicons name="chevron-down" size={15} color={colors.muted} />
          </Pressable>
        ))}
      </View>
      {sheet && (
        <Modal
          transparent
          statusBarTranslucent
          animationType="fade"
          onRequestClose={close}
        >
          <View style={styles.scrim}>
            <Pressable
              style={StyleSheet.absoluteFill}
              accessible={false}
              onPress={close}
            />
            <View
              accessibilityViewIsModal
              style={[
                styles.sheet,
                {
                  backgroundColor: colors.card,
                  paddingHorizontal: gutter,
                  paddingBottom: Math.max(16, bottom + 8),
                },
              ]}
            >
              <View style={s.row}>
                <Text
                  accessibilityRole="header"
                  style={[s.section, { flex: 1 }]}
                >
                  {sheet === "sort" ? "Urutkan proyek" : "Filter durasi"}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Tutup"
                  onPress={close}
                  style={styles.icon}
                >
                  <Ionicons name="close" color={colors.text} size={23} />
                </Pressable>
              </View>
              <ScrollView
                style={{ flexGrow: 0 }}
                contentContainerStyle={{ gap: 4 }}
              >
                {sheet === "sort"
                  ? options(sortLabels, sort, setSort)
                  : options(durationLabels, filter, setFilter)}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  icon: {
    height: 48,
    width: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
  },
  add: { minHeight: 48, paddingHorizontal: 14, borderRadius: 15, gap: 4 },
  search: {
    flex: 1,
    borderRadius: 15,
    borderWidth: 1,
    paddingLeft: 13,
    gap: 6,
  },
  control: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 15,
    gap: 5,
    justifyContent: "center",
  },
  scrim: { flex: 1, justifyContent: "flex-end", backgroundColor: "#08041188" },
  sheet: {
    maxHeight: "85%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    gap: 8,
  },
  option: {
    minHeight: 52,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
});
