import { coverFile } from "../covers";
import { useState, useRef } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSQLiteContext } from "expo-sqlite";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { localSource } from "../clip";
import { localFile } from "../gallery";
import {
  deleteProject,
  duplicateProject,
  findSource,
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
      const {
        id,
        data: { uri },
      } = project;
      if (action === "delete") {
        let unused = false;
        await db.withExclusiveTransactionAsync(async (tx) => {
          const result = await tx.runAsync(deleteProject, id);
          if (result.changes !== 1) throw new Error("Project not found");
          unused =
            localSource.safeParse(uri).success &&
            !(await tx.getFirstAsync(findSource, uri));
        });
        // Only the last project using a private import can release that file.
        if (unused) {
          try {
            const file = localFile(uri);
            if (file.exists) file.delete();
            const cover = coverFile(uri);
            if (cover.exists) cover.delete();
          } catch {
            Alert.alert(
              "Proyek dihapus",
              "Salinan video di penyimpanan aplikasi belum bisa dibersihkan.",
            );
          }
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
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "#08041188",
        }}
      >
        <Pressable
          style={{ flex: 1 }}
          accessibilityLabel="Tutup"
          accessibilityRole="button"
          onPress={dismiss}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{
            flexGrow: 0,
            maxHeight: "88%",
            backgroundColor: colors.card,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
          }}
          contentContainerStyle={[
            s.body,
            { paddingBottom: Math.max(24, bottom + 12) },
          ]}
        >
          <View style={s.row}>
            <Text
              style={[s.title, { flex: 1, fontSize: 20 }]}
              numberOfLines={2}
            >
              {mode === "rename"
                ? "Ubah nama proyek"
                : mode === "delete"
                  ? "Hapus proyek?"
                  : project.name}
            </Text>
            <Pressable
              onPress={dismiss}
              accessibilityLabel="Tutup"
              accessibilityRole="button"
              style={{ padding: 11 }}
            >
              <Ionicons name="close" color={colors.text} size={24} />
            </Pressable>
          </View>
          {mode === "menu" &&
            (
              [
                ["Ubah nama", "pencil-outline", "rename"],
                ["Duplikasi", "copy-outline", "duplicate"],
                ["Hapus proyek", "trash-outline", "delete"],
              ] as const
            ).map(([label, icon, action]) => (
              <Pressable
                key={action}
                disabled={busy}
                accessibilityRole="button"
                style={[s.row, { minHeight: 48 }]}
                onPress={() => {
                  setError("");
                  if (action === "duplicate") void apply(action);
                  else setMode(action);
                }}
              >
                <Ionicons
                  name={icon}
                  size={22}
                  color={action === "delete" ? colors.error : colors.text}
                />
                <Text
                  style={[
                    s.label,
                    action === "delete" && { color: colors.error },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          {mode === "rename" && (
            <TextInput
              style={s.input}
              accessibilityLabel="Nama proyek"
              autoFocus
              selectTextOnFocus
              value={name}
              maxLength={255}
              editable={!busy}
              onChangeText={setName}
              onSubmitEditing={() => apply("rename")}
            />
          )}
          {mode === "delete" && (
            <Text style={s.hint}>
              Proyek “{project.name}” akan dihapus secara permanen. Video asli
              di galeri dan proyek lain tetap tersimpan.
            </Text>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
          {mode !== "menu" && (
            <View style={s.row}>
              <Button label="Batal" disabled={busy} onPress={dismiss} />
              <Button
                label={mode === "delete" ? "Hapus" : "Simpan"}
                active
                disabled={busy || (mode === "rename" && !name.trim())}
                onPress={() => apply(mode)}
              />
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
