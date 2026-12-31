import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useRef, useState } from "react";
import {
  Alert,
  Image,
  Keyboard,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSQLiteContext } from "expo-sqlite";
import { initialStyle, type ProjectDocument } from "../clip";
import {
  captureEdit,
  captureProjectEdit,
  savedTemplateSchema,
} from "../edit-template";
import { captionOnly, type CaptionStyle, type Preset } from "../presets";
import {
  createTemplate,
  editTemplate,
  personalKey,
} from "../database/templates";
import { CaptionControls } from "./caption-controls";
import { ClipCanvas } from "./clip-canvas";
import { Button, useAppearance } from "./ui";

type Props = {
  original?: Preset;
  seed?: CaptionStyle;
  project?: ProjectDocument;
  selected?: string;
  close: () => void;
  saved: () => void;
};

export function TemplateForm({
  original,
  seed,
  close,
  saved,
  project,
  selected,
}: Props) {
  const { s, colors } = useAppearance();
  const db = useSQLiteContext();
  const [title, setTitle] = useState(original?.title ?? "");
  const [style, setStyle] = useState<CaptionStyle>(() =>
    captionOnly(
      original?.style ??
        seed ?? { ...initialStyle, caption: "Ceritamu di sini" },
    ),
  );
  const [mode, setMode] = useState<"text" | "combo" | "project">(
    original?.edit
      ? "timeline" in original.edit
        ? "project"
        : "combo"
      : project
        ? "project"
        : "text",
  );
  const combo = mode !== "text";
  const [includeText, include] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const valid = !!title.trim() && (!!style.caption.trim() || combo);
  function changeStyle(patch: Partial<CaptionStyle>) {
    if (pending.current) return;
    setDirty(true);
    setStyle((prev) => ({ ...prev, ...patch }));
  }
  function dismiss() {
    if (pending.current) return;
    if (!dirty) return close();
    Alert.alert("Buang perubahan?", "Perubahan template belum disimpan.", [
      { text: "Lanjut edit", style: "cancel" },
      { text: "Buang", style: "destructive", onPress: close },
    ]);
  }
  async function save() {
    if (!valid || pending.current) return;
    Keyboard.dismiss();
    pending.current = true;
    setBusy(true);
    try {
      const example = {
        ...style,
        caption: style.caption.trim() || "Teks contoh",
      };
      let edit =
        combo && project
          ? (mode === "project" ? captureProjectEdit : captureEdit)(
              project,
              example,
              selected,
              includeText,
            )
          : original?.edit;
      if (edit && original?.edit) {
        const index = edit.exampleIndex;
        const texts = edit.texts.map((t, i) =>
          i === index ? { ...t, style: example } : t,
        );
        edit = { ...edit, texts };
      }
      const document = JSON.stringify(
        savedTemplateSchema.parse(
          edit
            ? {
                version: "timeline" in edit ? 3 : 2,
                title,
                style: example,
                edit,
              }
            : { version: 1, title, style },
        ),
      );
      const result = original
        ? await db.runAsync(
            editTemplate,
            document,
            Date.now(),
            personalKey(original.id),
          )
        : await db.runAsync(createTemplate, document, Date.now());
      if (result.changes !== 1) throw new Error("Missing template");
      saved();
    } catch {
      pending.current = false;
      setBusy(false);
      setError(
        "Template belum tersimpan. Periksa ruang penyimpanan dan coba lagi.",
      );
    }
  }
  return (
    <Modal animationType="slide" onRequestClose={dismiss}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaView style={s.page}>
          <View style={[s.row, { padding: 12 }]}>
            <Button label="Batal" disabled={busy} onPress={dismiss} />
            <Text style={[s.label, { flex: 1, textAlign: "center" }]}>
              {original ? "Ubah template" : "Template baru"}
            </Text>
            <Button
              active
              disabled={!valid || busy}
              label="Simpan"
              onPress={save}
            />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[s.body, { paddingTop: 4 }]}
          >
            <View style={s.card}>
              <Text style={s.label}>Nama template</Text>
              <TextInput
                style={s.input}
                accessibilityLabel="Nama template"
                value={title}
                maxLength={60}
                editable={!busy}
                placeholder="Misalnya, Judul podcast"
                placeholderTextColor={colors.muted}
                onChangeText={(value) => {
                  setDirty(true);
                  setTitle(value);
                }}
              />
            </View>
            {project && (
              <View style={s.card}>
                <View style={[s.row, { flexWrap: "wrap" }]}>
                  {(["project", "combo", "text"] as const).map((value) => (
                    <Button
                      key={value}
                      label={
                        {
                          project: "Proyek lengkap",
                          combo: "Kombinasi edit",
                          text: "Gaya teks",
                        }[value]
                      }
                      active={value === mode}
                      disabled={busy}
                      onPress={() => {
                        setMode(value);
                        setDirty(true);
                      }}
                    />
                  ))}
                </View>
                {combo && (
                  <>
                    <Text style={s.hint}>
                      {mode === "project" ? (
                        "Simpan potongan, kecepatan, transisi, lapisan, efek, gaya subtitle dan campuran audio. Media dan transkrip tidak disalin."
                      ) : (
                        <>
                          Simpan gaya lapisan, animasi, warna, efek, transisi,
                          pengaturan suara video dan gaya subtitle. Posisi waktu
                          menyesuaikan durasi baru. Media dan transkrip tidak
                          disalin.
                        </>
                      )}
                    </Text>
                    {(project.layers?.length ?? 0) > 1 && (
                      <Button
                        active={includeText}
                        label={
                          includeText
                            ? "Isi teks lain ikut disimpan"
                            : "Sertakan isi teks manual lain"
                        }
                        onPress={() => {
                          include(!includeText);
                          setDirty(true);
                        }}
                      />
                    )}
                    <Text style={s.hint}>
                      Teks contoh di bawah disimpan. Teks manual lainnya memakai
                      contoh pengganti kecuali dipilih.
                    </Text>
                  </>
                )}
              </View>
            )}
            <ClipCanvas doc={style} change={changeStyle}>
              <Image
                source={require("../../assets/senja.jpg")}
                style={[
                  StyleSheet.absoluteFill,
                  { width: "100%", height: "100%" },
                ]}
                resizeMode="cover"
              />
            </ClipCanvas>
            <View style={s.card}>
              <Text style={s.label}>Teks contoh dan gaya</Text>
              <CaptionControls
                placeholder="Masukkan teks contoh"
                doc={style}
                change={changeStyle}
              />
              {!style.caption.trim() && !combo && (
                <Text style={s.hint}>
                  Isi teks contoh untuk menyimpan template.
                </Text>
              )}
            </View>
            {!!error && (
              <Text style={s.error} accessibilityRole="alert">
                {error}
              </Text>
            )}
            <Text style={s.hint}>
              Template pribadi hanya tersimpan di perangkat. Video dan tautan
              sumber tidak disertakan.
            </Text>
            <Button
              active
              icon="layers-outline"
              disabled={!valid || busy}
              label={original ? "Simpan perubahan" : "Simpan template"}
              onPress={save}
            />
          </ScrollView>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}
