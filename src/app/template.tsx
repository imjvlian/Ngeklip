import { projectPresets } from "../project-presets";
import { TemplateMediaPicker } from "../screens/template-media-picker";
import { TemplatePreview } from "../screens/template-preview";
import { projectSlots, slotSummary } from "../edit-template";
import { ProjectCover } from "../screens/project-cover";
import { personalKey } from "../database/templates";
import { useMyTemplates } from "../screens/use-my-templates";
import { community } from "../community";
import { CommunityActions } from "../screens/community";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Redirect,
  router,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  ScrollView,
  useWindowDimensions,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { presets, type Preset } from "../presets";
import { Button, useAppearance } from "../screens/ui";
import { FavoriteButton } from "../screens/templates";
import { TemplateForm } from "../screens/template-form";
import { TemplateBackdrop } from "../screens/template-card";
import { ClipCanvas } from "../screens/clip-canvas";
import { useProjects } from "../screens/use-projects";
import { useOpenEditor } from "../screens/use-open-editor";
import SourceSheet from "../screens/source-sheet";

export default function TemplateRoute() {
  const { id, action } = useLocalSearchParams<{
    id: string;
    action?: string;
  }>();
  const { items, loaded, error, refresh } = useMyTemplates(id ?? "");
  const { s } = useAppearance();
  if (id && personalKey(id) && (!loaded || error))
    return (
      <SafeAreaView style={s.page}>
        <View style={s.body}>
          {error ? (
            <>
              <Text style={s.error}>{error}</Text>
              <Button label="Coba lagi" onPress={refresh} />
              <Button
                label="Template Saya"
                onPress={() => router.replace("/my-templates")}
              />
            </>
          ) : (
            <ActivityIndicator />
          )}
        </View>
      </SafeAreaView>
    );
  const item = [...presets, ...projectPresets, ...community, ...items].find(
    (p) => p.id === id,
  );
  return item ? (
    <Detail
      key={item.id}
      item={item}
      startWithSource={action === "use"}
      refresh={refresh}
    />
  ) : (
    <Redirect href="/templates" />
  );
}

function Detail({
  item,
  startWithSource,
  refresh,
}: {
  item: Preset;
  startWithSource: boolean;
  refresh: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const owned = personalKey(item.id) !== null;
  const { width, height } = useWindowDimensions();
  const previewHeight = Math.max(
    1,
    Math.min(height * 0.39, 400, ((width - 80) * 16) / 9),
  );
  const { s, colors } = useAppearance();
  const shared = community.find((t) => t.id === item.id);
  const full = item.edit && "timeline" in item.edit ? item.edit : undefined;
  const need = full && projectSlots(full);
  const multi =
    !!need &&
    (need.videos > 1 || need.pip > 0 || need.images > 0 || need.tracks > 0);
  const [pick, setPick] = useState(false);
  const [slots, setSlots] = useState(startWithSource && !!full);
  const [limit, setLimit] = useState(10);
  const [query, setQuery] = useState("");
  const {
    projects,
    hasMore,
    loaded,
    error: loadError,
    select,
    opening,
    selectionError,
  } = useProjects(pick ? limit : 0, query);
  const {
    open,
    openPrepared,
    playDemo,
    importVideo,
    openDownload,
    importSelection,
    importAI,
    busy: editorBusy,
    error: editorError,
    sheet,
    showSheet,
    closeSheet,
    url,
    setUrl,
  } = useOpenEditor(item.style, item.edit, startWithSource && !full);
  const busy = editorBusy || opening;
  const error = editorError || selectionError;
  useFocusEffect(
    useCallback(() => {
      if (!pick) return;
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (!busy) setPick(false);
          return true;
        },
      );
      return () => subscription.remove();
    }, [pick, busy]),
  );
  function back() {
    if (busy) return;
    if (pick) return setPick(false);
    if (router.canGoBack()) router.back();
    else router.replace("/templates");
  }
  return (
    <SafeAreaView style={s.page}>
      <View style={[s.row, { paddingHorizontal: 14, paddingVertical: 8 }]}>
        <Pressable
          accessibilityLabel="Kembali"
          accessibilityRole="button"
          onPress={back}
          style={{ padding: 12 }}
        >
          <Ionicons name="chevron-back" color={colors.text} size={24} />
        </Pressable>
        <Text numberOfLines={1} style={[s.label, { flex: 1, fontSize: 18 }]}>
          {pick ? "Pilih proyek" : item.title}
        </Text>
        <FavoriteButton preset={item} />
      </View>
      <ScrollView
        key={pick ? "projects" : "preview"}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.body, { paddingTop: 8 }]}
      >
        {busy && !sheet && <ActivityIndicator color={colors.accent} />}
        {!sheet && !!error && (
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
        )}
        {pick ? (
          <>
            <Text style={s.hint}>
              {full ? (
                "Pilih proyek dengan " +
                slotSummary(full) +
                ". Media dipakai sesuai urutan untuk membuat proyek baru. Proyek asal tetap utuh."
              ) : (
                <>
                  Gaya {item.title} akan diterapkan di editor. Teks yang sudah
                  ada tetap dipakai. Perubahan berlaku setelah kamu menyimpan
                  proyek.
                </>
              )}
            </Text>
            <TextInput
              accessibilityLabel="Cari nama proyek"
              style={s.input}
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                setLimit(10);
              }}
              placeholder="Cari nama proyek"
              placeholderTextColor={colors.muted}
            />
            {!loaded ? (
              <ActivityIndicator color={colors.accent} />
            ) : loadError ? (
              <Text style={s.error}>{loadError}</Text>
            ) : (
              !projects.length && (
                <Text style={s.hint}>
                  {query.trim()
                    ? "Proyek tidak ditemukan."
                    : "Belum ada proyek. Mulai dengan video dari galeri atau tautan MP4."}
                </Text>
              )
            )}
            {projects.map((project) => (
              <Pressable
                key={project.id}
                accessibilityRole="button"
                disabled={!!busy}
                onPress={() => void select(project, open)}
                style={[s.row, s.card]}
              >
                <View
                  style={{
                    width: 54,
                    height: 42,
                    overflow: "hidden",
                    borderRadius: 8,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ProjectCover
                    key={project.uri + project.updatedAt}
                    uri={project.uri}
                    durationMs={project.duration}
                    size={22}
                  />
                </View>
                <Text style={[s.label, { flex: 1 }]} numberOfLines={1}>
                  {project.name}
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.muted}
                />
              </Pressable>
            ))}
            {hasMore && (
              <Button
                label="Muat lagi"
                disabled={!!busy}
                onPress={() => setLimit((n) => n + 10)}
              />
            )}
            {!multi && item.id !== "gaming-cam" && (
              <Button
                active
                label="Buat proyek baru"
                disabled={!!busy}
                onPress={() => showSheet("create")}
              />
            )}
          </>
        ) : (
          <>
            <View
              style={[
                s.card,
                { alignItems: "center", backgroundColor: colors.card, gap: 12 },
              ]}
            >
              {full ? (
                !slots &&
                !editing &&
                !sheet && (
                  <TemplatePreview edit={full} canvasHeight={previewHeight} />
                )
              ) : (
                <>
                  <ClipCanvas doc={item.style} canvasHeight={previewHeight}>
                    <TemplateBackdrop item={item} />
                  </ClipCanvas>
                  <View
                    style={[
                      s.row,
                      { flexWrap: "wrap", justifyContent: "center" },
                    ]}
                  >
                    <Text style={s.hint}>
                      9:16 · Teks di {item.style.position.toLowerCase()} ·
                      Ukuran {item.style.size}
                    </Text>
                  </View>
                </>
              )}
            </View>
            <View style={{ gap: 4 }}>
              <Text style={s.hint}>
                {owned
                  ? "Template Saya"
                  : shared
                    ? "Komunitas · Contoh"
                    : "Katalog Ngeklip"}{" "}
                ·{" "}
                {full
                  ? "Proyek lengkap"
                  : item.edit
                    ? "Kombinasi"
                    : "Gaya teks"}
              </Text>
              <Text style={s.section}>{item.title}</Text>
              {item.id === "gaming-cam" && (
                <Text style={s.hint}>
                  Pilih satu rekaman gameplay horizontal dengan kamera pemain.
                  Ngeklip mendeteksi wajah di perangkat dan menampilkannya
                  selebar layar di atas gameplay.
                </Text>
              )}
              {item.id === "speaker-call" && (
                <Text style={s.hint}>
                  Untuk rekaman panggilan 16:9 dengan pembicara besar dan
                  deretan peserta di bawah. Sesuaikan posisi peserta di Bingkai
                  → Discord.
                </Text>
              )}
              {item.id === "gaming-squad-auto" && (
                <Text style={s.hint}>
                  Pilih rekaman horizontal. Ngeklip mencari facecam utama di
                  perangkat. Jika wajah kurang jelas, periksa posisi di Bingkai.
                  Baris Discord bisa digeser terpisah.
                </Text>
              )}
              {item.id === "gaming-squad" && (
                <Text style={s.hint}>
                  Pilih satu rekaman 16:9. Facecam di atas, baris Discord di
                  tengah dan gameplay di bawah. Sesuaikan area sumber di
                  Bingkai.
                </Text>
              )}
            </View>
            {full && (
              <Button
                active
                label={
                  item.id === "gaming-cam"
                    ? "Pilih rekaman gameplay"
                    : "Pilih media per slot"
                }
                icon="layers-outline"
                disabled={!!busy}
                onPress={() => setSlots(true)}
              />
            )}
            {!multi && item.id !== "gaming-cam" && (
              <Button
                label="Gunakan di video baru"
                icon="add"
                active={!full}
                disabled={!!busy}
                onPress={() => showSheet("create")}
              />
            )}
            <Button
              label={full ? "Pakai media dari proyek" : "Terapkan ke proyek"}
              icon="folder-open-outline"
              disabled={!!busy}
              onPress={() => setPick(true)}
            />
            {owned && (
              <Button
                label="Ubah template"
                icon="create-outline"
                disabled={!!busy}
                onPress={() => setEditing(true)}
              />
            )}
            {!multi && item.id !== "gaming-cam" && (
              <Button
                label="Coba dengan video Senja"
                icon="play"
                disabled={!!busy}
                onPress={playDemo}
              />
            )}
            {shared && <CommunityActions item={shared} />}
            {!item.edit && (
              <Text style={s.hint}>
                Template ini mengatur posisi, warna dan ukuran teks. Kamu bisa
                mengubah semuanya di editor.
              </Text>
            )}
          </>
        )}
        {item.edit && (
          <View style={s.card}>
            <Text style={s.label}>
              {full ? "Proyek" : "Kombinasi"} · {item.edit.texts.length} teks ·{" "}
              {item.edit.effects.length} efek
            </Text>
            <Text style={s.hint}>
              {full ? (
                <>
                  {full.layout === "gaming-cam"
                    ? "Durasi mengikuti gameplay"
                    : "Durasi " +
                      (full.duration / 1000).toFixed(1) +
                      " dtk"}{" "}
                  ·{" "}
                  {(full.timeline.segments?.length || 1) +
                    full.timeline.clips.length}{" "}
                  klip ·{" "}
                  {full.layout === "gaming-cam" ? 1 : full.visual.pip.length}{" "}
                  PiP · {full.visual.images.length} gambar{"\n"}Media yang
                  dibutuhkan · {slotSummary(full)}
                  {"\n"}Ganti media untuk melihat susunan lapisan sebelum
                  membuat proyek baru.
                </>
              ) : (
                <>
                  Pratinjau menampilkan contoh teks. Gaya mengikuti urutan
                  lapisan dan durasi proyek. Efek tersimpan mengganti trek efek
                  tujuan. Isi teks lama tetap dipakai. PiP dan gambar memerlukan
                  lapisan tujuan. Urungkan satu kali untuk membatalkan.
                </>
              )}
            </Text>
          </View>
        )}
      </ScrollView>
      {slots && full && (
        <TemplateMediaPicker
          edit={full}
          close={() => setSlots(false)}
          ready={(doc) => {
            if (!openPrepared(doc)) return false;
            setSlots(false);
            return true;
          }}
        />
      )}
      {editing && owned && (
        <TemplateForm
          original={item}
          close={() => setEditing(false)}
          saved={() => {
            setEditing(false);
            refresh();
          }}
        />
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
