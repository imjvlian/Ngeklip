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
  gallery,
  link,
  demo,
  url,
  setUrl,
  submit,
  error,
  busy,
}: Props) {
  const { s, colors } = useAppearance();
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
                  ? "YouTube VOD"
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
              <Button
                active
                icon="images-outline"
                label="Pilih video dari galeri"
                onPress={gallery}
                disabled={busy}
              />
              <Text style={s.hint}>
                Ngeklip menyimpan salinan video di perangkat. Video asli tetap
                di galeri.
              </Text>
              <Button
                icon="logo-youtube"
                label="Tautan YouTube VOD"
                onPress={youtube}
                disabled={busy}
              />
              <Button
                icon="link"
                label="Masukkan tautan MP4"
                onPress={link}
                disabled={busy}
              />
              <Button
                icon="play"
                label="Coba editor dengan Senja"
                onPress={demo}
                disabled={busy}
              />
            </>
          ) : (
            <>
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
              <Text style={s.hint}>
                Gunakan tautan HTTPS langsung yang mendukung akses sebagian. URL
                akan tersimpan bersama proyek di perangkat.
              </Text>
              {!!error && (
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
              )}
              <Button
                icon="arrow-forward"
                active
                label={busy ? "Memeriksa video…" : "Buka editor"}
                disabled={busy}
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
