import { useFocusEffect } from "expo-router";
import { Paths } from "expo-file-system";
import { clearVideoCacheAsync, getCurrentVideoCacheSize } from "expo-video";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Alert, Text, View } from "react-native";
import { useCommunity } from "../community-store";
import { imports } from "../gallery";
import { formatSpace } from "../preferences";
import { Button, useAppearance } from "./ui";

type Stats = {
  projects: number;
  videos: number | null;
  cache: number;
  free: number;
};

export function StorageSettings() {
  const db = useSQLiteContext();
  const { s } = useAppearance();
  const { activity, act } = useCommunity();
  const [stats, setStats] = useState<Stats>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, reload] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      db.getFirstAsync<{ total: number }>(
        "SELECT count(*) AS total FROM projects",
      )
        .then((row) => {
          if (!active) return;
          const dir = imports();
          setStats({
            projects: row?.total ?? 0,
            videos: dir.exists ? dir.size : 0,
            cache: getCurrentVideoCacheSize(),
            free: Paths.availableDiskSpace,
          });
          setError("");
        })
        .catch(() => {
          if (active) setError("Ukuran penyimpanan belum bisa dibaca.");
        });
      return () => {
        active = false;
      };
    }, [db, revision]),
  );

  function clearCache() {
    Alert.alert(
      "Bersihkan cache video?",
      "Video impor, proyek dan hasil ekspor tetap tersimpan.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Bersihkan",
          onPress: async () => {
            setBusy(true);
            try {
              await clearVideoCacheAsync();
              reload((n) => n + 1);
            } catch {
              setError(
                "Gagal membersihkan cache. Tutup pemutar dan coba lagi.",
              );
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  }
  return (
    <>
      {stats &&
        [
          ["Proyek", stats.projects],
          ["Salinan video impor", formatSpace(stats.videos)],
          ["Cache pemutar", formatSpace(stats.cache)],
          ["Ruang kosong", formatSpace(stats.free)],
          ["Template unduhan", activity.downloads.length],
        ].map(([label, value]) => (
          <View key={label} style={s.row}>
            <Text style={[s.hint, { flex: 1 }]}>{label}</Text>
            <Text style={s.label}>{value}</Text>
          </View>
        ))}
      {!!error && <Text style={s.error}>{error}</Text>}
      <Button
        icon="trash-outline"
        label={busy ? "Membersihkan…" : "Bersihkan cache video"}
        onPress={clearCache}
        disabled={busy || !stats?.cache}
      />
      <Button
        label="Kosongkan unduhan demo"
        disabled={!activity.downloads.length}
        onPress={() =>
          Alert.alert(
            "Kosongkan unduhan?",
            "Proyek, favorit dan tanda suka tetap tersimpan.",
            [
              { text: "Batal", style: "cancel" },
              {
                text: "Kosongkan",
                style: "destructive",
                onPress: () => {
                  act({ kind: "clearDownloads" });
                },
              },
            ],
          )
        }
      />
    </>
  );
}
