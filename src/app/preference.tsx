import { LegalLinks } from "../screens/legal-links";
import { router, useLocalSearchParams, Redirect } from "expo-router";
import { useMemo } from "react";
import Constants from "expo-constants";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, ScrollView, Text, View, Switch } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppearance, Button } from "../screens/ui";
import { StorageSettings } from "../screens/storage-settings";
import { NovaSettings } from "../screens/nova";
import { AiSettings } from "../screens/ai-settings";
import { replayGuide } from "../screens/onboarding";
import { PromoSettings } from "../screens/promo-settings";
import { AdsTestSettings } from "../screens/ads-test-settings";
import { adsTestEnabled } from "../ads-test";
import { usePreferences } from "../preferences-store";
import { previewQualities } from "../preferences";
import { deviceBuffer } from "../preview-player";
import { isSettingsPage, settingsItems } from "../settings-menu";

const themes = [
  ["system", "Ikuti sistem", "phone-portrait-outline"],
  ["light", "Terang", "sunny-outline"],
  ["dark", "Gelap", "moon-outline"],
] as const;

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

export default function Preference() {
  const { section, guide } = useLocalSearchParams<{
    section: string;
    guide?: string;
  }>();
  const { s, colors, mode, select } = useAppearance();
  const { values, save } = usePreferences();
  const buffer = useMemo(
    () => deviceBuffer("main", values.preview),
    [values.preview],
  );
  if (!isSettingsPage(section)) return <Redirect href="/settings" />;
  const [title, icon] = settingsItems[section];
  const instruction =
    guide === "1" &&
    (
      {
        preview:
          "Pilih kualitas pratinjau dan penggunaan memori. Pengaturan ini tidak mengubah hasil ekspor.",
        export:
          "Pilih resolusi dan laju bingkai awal. Kamu masih bisa mengubahnya saat menyimpan video.",
        providers:
          "Pilih penyedia, simpan kunci API, lalu uji koneksinya. Setelah kembali, panduan akan memeriksa kunci yang tersimpan.",
        models:
          "Pilih model untuk analisis momen. Periksa tarifnya sebelum memilih.",
      } as Partial<Record<string, string>>
    )[section];
  return (
    <SafeAreaView style={s.page}>
      <View style={[s.row, { paddingHorizontal: 12, paddingVertical: 8 }]}>
        <Pressable
          accessibilityLabel="Kembali"
          accessibilityRole="button"
          style={({ pressed }) => ({
            padding: 12,
            borderRadius: 24,
            backgroundColor: pressed ? colors.button : undefined,
          })}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/settings")
          }
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text
          style={[s.title, { fontSize: 21, flex: 1 }]}
          accessibilityRole="header"
        >
          {title}
        </Text>
        <Ionicons
          name={icon}
          size={22}
          color={colors.accent}
          style={{ marginRight: 10 }}
        />
      </View>
      <ScrollView
        key={section}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[s.body, { paddingTop: 8 }]}
      >
        {instruction && (
          <View style={s.card}>
            <Text style={[s.label, { color: colors.accent }]}>
              Panduan awal
            </Text>
            <Text style={s.hint}>{instruction}</Text>
            <Button
              icon="arrow-back"
              label="Kembali ke panduan"
              onPress={() => router.back()}
            />
          </View>
        )}
        <View style={s.card}>
          {section === "appearance" && (
            <>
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
            </>
          )}
          {section === "preview" && (
            <>
              <Options
                title="Resolusi pratinjau"
                current={values.previewQuality}
                values={previewQualities}
                choose={(previewQuality) => save({ previewQuality })}
              />
              <Text style={s.hint}>
                Otomatis menyesuaikan resolusi dengan memori dan jumlah lapisan.
                Pilihan ini membatasi detail pratinjau sesuai ukuran layar. Teks
                dan hasil ekspor tetap tajam.
              </Text>
              <Options
                title="Salinan ringan untuk pratinjau"
                current={values.proxyMode}
                values={["Otomatis", "Nonaktif"] as const}
                choose={(proxyMode) => save({ proxyMode })}
              />
              <Text style={s.hint}>
                Untuk video lokal beresolusi tinggi, editor dapat membuat
                salinan sementara di perangkat. Ekspor tetap memakai video asli.
              </Text>
              <Options
                title="Penggunaan memori"
                current={values.preview}
                values={["Hemat", "Seimbang", "Lancar"] as const}
                choose={(preview) => save({ preview })}
              />
              <Text style={s.hint}>
                Target pratinjau utama {buffer.maxBufferBytes / 1048576} MiB
                atau {buffer.preferredForwardBufferDuration} detik. Target
                menyesuaikan memori yang tersedia saat editor dibuka. Kualitas
                ekspor tetap sama.
              </Text>
            </>
          )}
          {section === "export" && (
            <>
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
            </>
          )}
          {section === "storage" && <StorageSettings />}
          {section === "notifications" && <PromoSettings />}
          {(section === "providers" ||
            section === "models" ||
            section === "transfer") && <AiSettings page={section} />}
          {section === "nova" && (
            <>
              <NovaSettings />
              <Text style={s.label}>Dukungan sukarela</Text>
              <Text style={s.hint}>
                Dukungan lewat Trakteer terpisah dari langganan dan tidak
                mengubah paket.
              </Text>
            </>
          )}
          {section === "privacy" && (
            <>
              <LegalLinks />
              <Text style={s.section}>Bantu tingkatkan Ngeklip</Text>
              <Text style={s.hint}>
                Kedua pilihan ini opsional. Aplikasi hanya mengirim jumlah
                keberhasilan atau kegagalan impor, analisis, transkripsi dan
                ekspor ke AWS di Sydney. Tidak ada nama, ID akun, tautan, media,
                isi transkrip atau pesan kesalahan yang disertakan.
              </Text>
              {(["usageStats", "errorStats"] as const).map((key) => {
                const label =
                  key === "usageStats"
                    ? "Statistik penggunaan"
                    : "Laporan kegagalan";
                return (
                  <View key={key} style={s.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.label}>{label}</Text>
                      <Text style={s.hint}>
                        {key === "usageStats"
                          ? "Hitung berapa kali fitur berhasil digunakan."
                          : "Hitung jenis kendala, seperti batas permintaan atau model gagal diunduh."}
                      </Text>
                    </View>
                    <Switch
                      accessibilityLabel={label}
                      value={values[key]}
                      onValueChange={(value) => void save({ [key]: value })}
                      trackColor={{ false: colors.track, true: colors.accent }}
                    />
                  </View>
                );
              })}
              <Text style={s.hint}>
                Alamat IP diperlukan untuk koneksi, tetapi tidak disimpan dalam
                statistik. Hitungan di HP hanya ada di memori. Mematikan pilihan
                menghapus hitungan yang belum dikirim. Total harian yang sudah
                digabung dijadwalkan untuk dihapus setelah 30 hari.
              </Text>
              <Text style={s.label}>Data di perangkat</Text>
              <Text style={s.hint}>
                Ngeklip menyimpan proyek, salinan video impor, nama profil,
                pilihan tema dan aktivitas komunitas di perangkat. Hapus proyek
                di tab Proyek untuk melepaskan salinan video yang tidak dipakai
                lagi.
              </Text>
              <Text style={s.label}>Tautan dan komunitas</Text>
              <Text style={s.hint}>
                Pemutar menghubungi server video saat kamu membuka tautan. URL
                tersimpan bersama proyek, jadi hindari tautan yang memuat token
                rahasia. Laporan hanya disimpan di perangkat dan tidak dikirim
                ke moderator.
              </Text>
              <Text style={s.label}>Izin sumber</Text>
              <Text style={s.hint}>
                Gunakan video yang kamu miliki atau diizinkan untuk diedit.
                Ngeklip tidak mendukung pengambilan media yang dilindungi DRM.
              </Text>
            </>
          )}
          {section === "help" && (
            <>
              <Text style={s.label}>Mulai membuat klip</Text>
              <Text style={s.hint}>
                Pilih Galeri untuk video di HP, Tautan untuk file MP4 langsung,
                atau YouTube untuk rekaman publik.
              </Text>
              <Button
                label="Lihat panduan awal"
                icon="play-circle-outline"
                onPress={replayGuide}
              />
              <Text style={s.label}>Analisis gagal?</Text>
              <Text style={s.hint}>
                Coba Cek caption tanpa AI di panel YouTube. Untuk masalah
                koneksi AI, buka Penyedia AI, pilih layanan lalu ketuk Uji
                koneksi.
              </Text>
              <Button
                label="Buka Penyedia AI"
                onPress={() =>
                  router.push({
                    pathname: "/preference",
                    params: { section: "providers" },
                  })
                }
              />
            </>
          )}
          {section === "about" && (
            <>
              <Text style={s.section}>
                Ngeklip
                {Constants.expoConfig?.version &&
                  " · " + Constants.expoConfig.version}
              </Text>
              <Text style={s.hint}>
                Studio klip vertikal untuk Android. Komunitas saat ini memakai
                profil dan template contoh.
              </Text>
              <Button label="Lihat panduan awal" onPress={replayGuide} />
              {adsTestEnabled && <AdsTestSettings />}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
