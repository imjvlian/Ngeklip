import { sourceActions } from "./source-actions";
import type { ProjectDocument } from "../clip";
import { YouTubeSource } from "./youtube-source";
import type { LocalSelection } from "../vod";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, useAppearance } from "./ui";

type Props = {
  screen: "create" | "link" | "youtube";
  youtube: () => void;
  openDownload: (doc: ProjectDocument) => void;
  importSelection: (selection: LocalSelection) => void;
  close: () => void;
  ai: () => void;
  gallery: () => void;
  link: () => void;
  demo: () => void;
  url: string;
  setUrl: (url: string) => void;
  submit: () => void;
  error: string;
  busy: boolean;
};

export default function SourceSheet({
  screen,
  youtube,
  openDownload,
  importSelection,
  close,
  ai,
  gallery,
  link,
  demo,
  url,
  setUrl,
  submit,
  error,
  busy,
}: Props) {
  const { s, colors, scheme } = useAppearance();
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal
      transparent
      animationType="fade"
      onRequestClose={close}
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
          onPress={close}
          accessibilityLabel="Tutup"
          accessibilityRole="button"
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{
            flexGrow: 0,
            maxHeight: "90%",
            backgroundColor: colors.card,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
          }}
          contentContainerStyle={[
            s.body,
            { paddingBottom: Math.max(24, bottom + 14) },
          ]}
        >
          <View style={s.row}>
            <Text style={[s.title, { flex: 1, fontSize: 22 }]}>
              {screen === "create"
                ? "Proyek Baru"
                : screen === "youtube"
                  ? "YouTube"
                  : "Tautan MP4"}
            </Text>
            <Pressable
              accessibilityLabel="Tutup"
              accessibilityRole="button"
              onPress={close}
              style={{ padding: 11 }}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
          </View>
          {screen === "youtube" ? (
            <>
              <YouTubeSource
                done={close}
                initialUrl={url}
                busy={busy}
                openDownload={openDownload}
                pick={importSelection}
                gallery={gallery}
              />
              {!!error && (
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
              )}
            </>
          ) : screen === "create" ? (
            <>
              <Text style={s.hint}>Pilih sumber untuk memulai proyek.</Text>
              {sourceActions({ gallery, link, youtube, ai }).map(
                ([label, icon, action, hint, light, dark]) => {
                  const tint = scheme === "dark" ? dark : light;
                  return (
                    <Pressable
                      key={label}
                      accessibilityRole="button"
                      accessibilityLabel={label}
                      accessibilityHint={hint}
                      disabled={busy}
                      onPress={action}
                      style={({ pressed }) => [
                        s.row,
                        { minHeight: 64, opacity: busy || pressed ? 0.55 : 1 },
                      ]}
                    >
                      <View
                        style={{
                          backgroundColor: tint + "1A",
                          borderRadius: 14,
                          width: 46,
                          height: 46,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Ionicons name={icon} size={23} color={tint} />
                      </View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={s.label}>{label}</Text>
                        <Text style={s.hint}>{hint}</Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={colors.muted}
                      />
                    </Pressable>
                  );
                },
              )}
              <Button
                icon="play"
                label="Coba editor dengan Senja"
                onPress={demo}
                disabled={busy}
              />
            </>
          ) : (
            <>
              <Text style={s.hint}>
                Untuk halaman video YouTube, pilih YouTube. Tautan MP4 harus
                langsung membuka file video.
              </Text>
              <TextInput
                autoFocus
                value={url}
                onChangeText={setUrl}
                editable={!busy}
                style={s.input}
                placeholderTextColor={colors.muted}
                accessibilityLabel="URL video MP4"
                placeholder="https://contoh.id/video.mp4"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                onSubmitEditing={submit}
              />
              {!!error && (
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
              )}
              <Text style={s.hint}>
                Gunakan HTTPS yang mendukung akses sebagian. URL disimpan
                bersama proyek di perangkat.
              </Text>
              <Button
                icon="arrow-forward"
                active
                label={busy ? "Memeriksa video…" : "Buka editor"}
                disabled={busy || !url.trim()}
                onPress={submit}
              />
              {!!error && (
                <Button
                  icon="images-outline"
                  label="Pilih video dari galeri"
                  disabled={busy}
                  onPress={gallery}
                />
              )}
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
