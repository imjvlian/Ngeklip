import { releaseAssets, projectAssets } from "../project-assets";
import { clock } from "../clip";
import { outputDuration } from "../video-layers";
import { ProjectCover } from "./project-cover";
import { useState, useRef } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSQLiteContext } from "expo-sqlite";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  deleteProject,
  duplicateProject,
  renameProject,
} from "../database/projects";
import type { Project } from "../editor-session";
import { Button, useAppearance } from "./ui";

export default function ProjectActions({
  project,
  close,
  changed,
}: {
  project: Project;
  close: () => void;
  changed: () => void;
}) {
  const { s, colors } = useAppearance();
  const { bottom } = useSafeAreaInsets();
  const db = useSQLiteContext();
  const [mode, setMode] = useState<"menu" | "rename" | "delete">("menu");
  const [name, setName] = useState(project.name);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState("");

  function dismiss() {
    if (!pending.current) close();
  }
  async function apply(action: "rename" | "duplicate" | "delete") {
    if (pending.current) return;
    if (action === "rename" && !name.trim())
      return setError("Masukkan nama proyek.");
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const { id } = project;
      if (action === "delete") {
        const result = await db.runAsync(deleteProject, id);
        if (result.changes !== 1) throw new Error("Missing project");
        try {
          await releaseAssets(db, projectAssets(project.data));
        } catch {
          Alert.alert(
            "Proyek dihapus",
            "Sebagian salinan media belum bisa dibersihkan.",
          );
        }
      } else {
        const result =
          action === "rename"
            ? await db.runAsync(renameProject, name.trim(), Date.now(), id)
            : await db.runAsync(duplicateProject, Date.now(), id);
        if (result.changes !== 1) throw new Error("Project not found");
      }
      changed();
      close();
    } catch {
      pending.current = false;
      setBusy(false);
      setError("Perubahan gagal disimpan. Coba lagi.");
    }
  }
  return (
    <Modal
      transparent
      animationType="fade"
      onRequestClose={dismiss}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessible={false}
          onPress={dismiss}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          style={[styles.sheet, { backgroundColor: colors.card }]}
          contentContainerStyle={[
            s.body,
            { paddingTop: 14, paddingBottom: Math.max(24, bottom + 12) },
          ]}
        >
          <View style={s.row}>
            {mode === "menu" && (
              <View style={[styles.cover, { backgroundColor: colors.button }]}>
                <ProjectCover
                  uri={project.data.uri}
                  durationMs={project.data.duration}
                />
              </View>
            )}
            <View style={{ flex: 1, gap: 4 }}>
              <Text
                accessibilityRole="header"
                style={s.section}
                numberOfLines={mode === "menu" ? 2 : undefined}
              >
                {mode === "rename"
                  ? "Ubah nama proyek"
                  : mode === "delete"
                    ? "Hapus proyek?"
                    : project.name}
              </Text>
              {mode === "menu" && (
                <Text style={s.hint}>
                  9:16 · {clock(outputDuration(project.data)).split(".")[0]}
                </Text>
              )}
            </View>
            <Pressable
              onPress={dismiss}
              disabled={busy}
              accessibilityLabel="Tutup"
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.close,
                { backgroundColor: pressed ? colors.button : colors.page },
              ]}
            >
              <Ionicons name="close" color={colors.text} size={22} />
            </Pressable>
          </View>
          {mode === "menu" && (
            <>
              <View style={[styles.group, { backgroundColor: colors.page }]}>
                {(
                  [
                    ["Ubah nama", "pencil-outline", "rename"],
                    ["Duplikasi", "copy-outline", "duplicate"],
                  ] as const
                ).map(([label, icon, action]) => (
                  <Pressable
                    key={action}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityHint={
                      action === "duplicate"
                        ? "Buat salinan proyek dengan media yang sama"
                        : "Masukkan nama baru"
                    }
                    style={({ pressed }) => [
                      s.row,
                      styles.action,
                      pressed && { backgroundColor: colors.button },
                    ]}
                    onPress={() => {
                      setError("");
                      if (action === "duplicate") void apply(action);
                      else setMode(action);
                    }}
                  >
                    <Ionicons name={icon} size={21} color={colors.accent} />
                    <Text style={[s.label, { flex: 1 }]}>{label}</Text>
                    {action === "rename" && (
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={colors.muted}
                      />
                    )}
                  </Pressable>
                ))}
              </View>
              <Pressable
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Hapus proyek"
                accessibilityHint="Buka konfirmasi penghapusan"
                onPress={() => {
                  setError("");
                  setMode("delete");
                }}
                style={({ pressed }) => [
                  s.row,
                  styles.action,
                  {
                    borderRadius: 16,
                    backgroundColor: colors.error + (pressed ? "26" : "10"),
                  },
                ]}
              >
                <Ionicons name="trash-outline" size={21} color={colors.error} />
                <Text style={[s.label, { flex: 1, color: colors.error }]}>
                  Hapus proyek
                </Text>
              </Pressable>
            </>
          )}
          {mode === "rename" && (
            <TextInput
              style={s.input}
              accessibilityLabel="Nama proyek"
              autoFocus
              returnKeyType="done"
              placeholder="Nama proyek"
              placeholderTextColor={colors.muted}
              selectTextOnFocus
              value={name}
              maxLength={255}
              editable={!busy}
              onChangeText={(text) => {
                setName(text);
                setError("");
              }}
              onSubmitEditing={() => apply("rename")}
            />
          )}
          {mode === "delete" && (
            <Text style={[s.hint, { color: colors.text }]}>
              Proyek “{project.name}” akan dihapus secara permanen. Video asli
              di galeri dan proyek lain tetap tersimpan.
            </Text>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
          {busy && (
            <Text style={s.hint} accessibilityLiveRegion="polite">
              {mode === "menu"
                ? "Menduplikasi proyek…"
                : mode === "delete"
                  ? "Menghapus proyek…"
                  : "Menyimpan nama…"}
            </Text>
          )}
          {mode !== "menu" && (
            <View
              style={[
                s.row,
                { minHeight: 48, flexWrap: "wrap", alignItems: "stretch" },
              ]}
            >
              <Button label="Batal" disabled={busy} onPress={dismiss} />
              {mode === "delete" ? (
                <Pressable
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityHint="Hapus proyek secara permanen"
                  style={({ pressed }) => [
                    styles.confirm,
                    {
                      backgroundColor: colors.error,
                      opacity: pressed || busy ? 0.65 : 1,
                    },
                  ]}
                  onPress={() => apply("delete")}
                >
                  <Text style={[s.label, { color: colors.card }]}>Hapus</Text>
                </Pressable>
              ) : (
                <Button
                  label="Simpan"
                  active
                  disabled={busy || !name.trim()}
                  onPress={() => apply("rename")}
                />
              )}
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "#08041199",
  },
  sheet: {
    flexGrow: 0,
    maxHeight: "88%",
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  cover: {
    width: 50,
    height: 62,
    borderRadius: 12,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  close: {
    height: 48,
    width: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
  },
  group: { borderRadius: 16, overflow: "hidden" },
  action: {
    minHeight: 54,
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 14,
  },
  confirm: {
    flexGrow: 1,
    minHeight: 48,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
});
