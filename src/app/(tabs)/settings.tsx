import { Onboarding } from "../../screens/onboarding";
import { AiSettings } from "../../screens/ai-settings";
import { ProfileAvatar } from "../../screens/profile-avatar";
import { router, useScrollToTop } from "expo-router";
import Constants from "expo-constants";
import { useRef, useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Alert,
  Keyboard,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppearance, Button } from "../../screens/ui";
import { StorageSettings } from "../../screens/storage-settings";
import { usePreferences } from "../../preferences-store";
import { bufferFor } from "../../preferences";

const themes = [
  ["system", "Ikuti sistem", "phone-portrait-outline"],
  ["light", "Terang", "sunny-outline"],
  ["dark", "Gelap", "moon-outline"],
] as const;

function Section({
  title,
  icon,
  summary,
  children,
  initial = false,
}: {
  title: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  summary: string;
  children: React.ReactNode;
  initial?: boolean;
}) {
  const { s, colors } = useAppearance();
  const [open, setOpen] = useState(initial);
  return (
    <View style={[s.card, { paddingVertical: 0, gap: 0 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(!open);
        }}
        style={[s.row, { minHeight: 74, paddingVertical: 12 }]}
      >
        <View
          style={{
            padding: 10,
            backgroundColor: colors.button,
            borderRadius: 13,
          }}
        >
          <Ionicons name={icon} size={21} color={colors.accent} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.label}>{title}</Text>
          <Text style={s.hint}>{summary}</Text>
        </View>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          color={colors.muted}
        />
      </Pressable>
      {open && (
        <View
          style={{
            gap: 14,
            paddingBottom: 18,
            paddingTop: 12,
            borderTopWidth: 0.5,
            borderColor: colors.border,
          }}
        >
          {children}
        </View>
      )}
    </View>
  );
}

function Options<T extends string>({
  title,
  values,
  current,
  choose,
}: {
  title: string;
  values: readonly T[];
  current: T;
  choose: (value: T) => void;
}) {
  const { s } = useAppearance();
  return (
    <View style={{ gap: 9 }}>
      <Text style={s.label}>{title}</Text>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        {values.map((value) => (
          <Button
            key={value}
            label={value}
            active={value === current}
            onPress={() => choose(value)}
          />
        ))}
      </View>
    </View>
  );
}

export default function Settings() {
  const [guide, setGuide] = useState(false);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(list);
  const { s, colors, mode, scheme, select } = useAppearance();
  const { values, save } = usePreferences();
  const buffer = bufferFor(values.preview);
  return (
    <SafeAreaView style={s.page} edges={["top", "left", "right"]}>
      <ScrollView
        ref={list}
        contentContainerStyle={[s.body, { gap: 12 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Text style={[s.title, { marginBottom: 6 }]}>Pengaturan</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buka profil saya"
          onPress={() => router.push("/profile")}
          style={[s.card, s.row]}
        >
          <ProfileAvatar size={48} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={s.label}>
              {values.displayName}
            </Text>
            <Text style={s.hint}>Profil saya · Level dan aktivitas</Text>
          </View>
          <Ionicons name="chevron-forward" color={colors.muted} size={19} />
        </Pressable>
        <Section
          initial
          icon="contrast-outline"
          title="Tampilan"
          summary={
            mode === "system"
              ? "Ikuti sistem · " + (scheme === "dark" ? "Gelap" : "Terang")
              : mode === "dark"
                ? "Gelap"
                : "Terang"
          }
        >
          <View accessibilityRole="radiogroup">
            {themes.map(([key, label, icon]) => {
              const selected = key === mode;
              const color = selected ? colors.accent : colors.text;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => select(key)}
                  style={[s.row, { minHeight: 50 }]}
                >
                  <Ionicons name={icon} size={20} color={color} />
                  <Text style={[s.label, { color, flex: 1 }]}>{label}</Text>
                  <Ionicons
                    name={selected ? "radio-button-on" : "radio-button-off"}
                    size={22}
                    color={selected ? color : colors.muted}
                  />
                </Pressable>
              );
            })}
          </View>
        </Section>
        <Section
          icon="play-circle-outline"
          title="Pratinjau video"
          summary={"Buffer · " + values.preview}
        >
          <Options
            title="Penggunaan memori"
            current={values.preview}
            values={["Hemat", "Seimbang", "Lancar"] as const}
            choose={(preview) => save({ preview })}
          />
          <Text style={s.hint}>
            Target buffer {buffer.maxBufferBytes / 1048576} MiB atau{" "}
            {buffer.preferredForwardBufferDuration} detik saat membuka editor.
            Pilih Hemat untuk membatasi penggunaan memori. Kualitas ekspor tetap
            sama.
          </Text>
        </Section>
        <Section
          icon="film-outline"
          title="Preferensi ekspor"
          summary={
            values.resolution + " · " + values.fps + " fps · " + values.bitrate
          }
        >
          <Text style={s.hint}>
            Pilihan awal untuk ekspor di aplikasi Android Ngeklip. Kamu bisa
            mengubahnya saat mengekspor video.
          </Text>
          <Options
            title="Resolusi vertikal 9:16"
            values={["720p", "1080p"] as const}
            current={values.resolution}
            choose={(resolution) => save({ resolution })}
          />
          <Options
            title="Frame rate (fps)"
            values={["24", "30", "60"] as const}
            current={values.fps}
            choose={(fps) => save({ fps })}
          />
          <Options
            title="Bitrate video"
            values={["Otomatis", "4 Mbps", "8 Mbps", "12 Mbps"] as const}
            current={values.bitrate}
            choose={(bitrate) => save({ bitrate })}
          />
          <Text style={s.label}>Format</Text>
          <Text style={s.hint}>{values.format}</Text>
        </Section>
        <Section
          icon="folder-outline"
          title="Penyimpanan"
          summary="Video, cache dan unduhan"
        >
          <StorageSettings />
        </Section>
        <Section
          icon="sparkles-outline"
          title="Penyedia AI"
          summary="Model, kunci pribadi dan uji koneksi"
        >
          <AiSettings />
        </Section>
        <Section
          icon="diamond-outline"
          title="Supporter"
          summary="Belum tersedia"
        >
          <Text style={s.hint}>
            Pembelian satu kali dan pemulihan pembelian akan tersedia setelah
            integrasi pembayaran selesai.
          </Text>
        </Section>
        <View style={s.card}>
          <View style={s.row}>
            <Ionicons name="heart" color={colors.accent} size={21} />
            <Text style={s.label}>Dukung pengembang</Text>
          </View>
          <Text style={s.hint}>
            Traktir @devbyjvlian untuk mendukung pengembangan Ngeklip. Dukungan
            ini sukarela dan tidak membuka fitur premium.
          </Text>
          <Button
            label="Dukung lewat Trakteer"
            icon="open-outline"
            onPress={() => {
              void Linking.openURL("https://trakteer.id/devbyjvlian").catch(
                () =>
                  Alert.alert(
                    "Trakteer tidak bisa dibuka",
                    "Buka trakteer.id/devbyjvlian di browser untuk memberi dukungan.",
                  ),
              );
            }}
          />
        </View>
        <Section
          icon="shield-checkmark-outline"
          title="Privasi dan penggunaan"
          summary="Data lokal dan izin sumber"
        >
          <Text style={s.label}>Data di perangkat</Text>
          <Text style={s.hint}>
            Ngeklip menyimpan proyek, salinan video impor, nama profil, pilihan
            tema dan aktivitas demo di perangkat. Hapus proyek di tab Proyek
            untuk melepaskan salinan video yang tidak dipakai lagi.
          </Text>
          <Text style={s.label}>Tautan dan komunitas</Text>
          <Text style={s.hint}>
            Pemutar menghubungi server video saat kamu membuka tautan. URL
            tersimpan bersama proyek, jadi hindari tautan yang memuat token
            rahasia. Laporan demo tidak dikirim ke moderator.
          </Text>
          <Text style={s.label}>Izin sumber</Text>
          <Text style={s.hint}>
            Gunakan video yang kamu miliki atau diizinkan untuk diedit. Ngeklip
            tidak mendukung pengambilan media yang dilindungi DRM.
          </Text>
        </Section>
        <Section
          icon="information-circle-outline"
          title="Tentang Ngeklip"
          summary={"Versi " + (Constants.expoConfig?.version ?? "pengembangan")}
        >
          <Text style={s.hint}>
            Studio klip vertikal untuk Android. Komunitas saat ini memakai
            profil dan template contoh.
          </Text>
          <Button label="Lihat panduan awal" onPress={() => setGuide(true)} />
          {guide && <Onboarding close={() => setGuide(false)} />}
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}
