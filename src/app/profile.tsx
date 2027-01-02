import { account, useAccount } from "../account";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { durationLabel } from "../profile";
import { useCommunity } from "../community-store";
import { usePreferences } from "../preferences-store";
import {
  creatorLevel,
  levels,
  statsQuery,
  type ProfileStats,
} from "../profile";
import { ProfileAvatar } from "../screens/profile-avatar";
import { useFavorites } from "../screens/templates";
import { brand, Button, useAppearance } from "../screens/ui";

function EditProfile({ close }: { close: () => void }) {
  const { s, colors } = useAppearance();
  const { values, save } = usePreferences();
  const [name, setName] = useState(values.displayName);
  const [bio, setBio] = useState(values.bio);
  function cancel() {
    if (name === values.displayName && bio === values.bio) return close();
    Alert.alert("Buang perubahan profil?", "Nama dan bio belum disimpan.", [
      { text: "Lanjut edit", style: "cancel" },
      { text: "Buang", style: "destructive", onPress: close },
    ]);
  }
  return (
    <Modal animationType="slide" onRequestClose={cancel}>
      <SafeAreaView style={s.page}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.body}
        >
          <Text style={s.title}>Edit profil</Text>
          <View style={{ alignItems: "center" }}>
            <ProfileAvatar size={84} name={name} />
          </View>
          <Text style={s.label}>Nama tampilan</Text>
          <TextInput
            style={[s.input, { backgroundColor: colors.card }]}
            accessibilityLabel="Nama tampilan"
            maxLength={40}
            value={name}
            autoCapitalize="words"
            onChangeText={setName}
          />
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Text style={s.label}>Bio</Text>
            <Text style={s.hint}>{bio.length}/140</Text>
          </View>
          <TextInput
            style={[
              s.input,
              {
                backgroundColor: colors.card,
                minHeight: 108,
                textAlignVertical: "top",
              },
            ]}
            accessibilityLabel="Bio"
            multiline
            maxLength={140}
            placeholder="Ceritakan gaya editing kamu"
            placeholderTextColor={colors.muted}
            value={bio}
            onChangeText={setBio}
          />
          <Text style={s.hint}>
            Nama dan bio hanya tersimpan di perangkat ini.
          </Text>
          <View style={s.row}>
            <Button label="Batal" onPress={cancel} />
            <Button
              active
              label="Simpan"
              disabled={!name.trim()}
              onPress={() => {
                if (save({ displayName: name.trim(), bio: bio.trim() })) {
                  Keyboard.dismiss();
                  close();
                }
              }}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function LevelCard({ count }: { count: number }) {
  const { s, colors } = useAppearance();
  const [expanded, setExpanded] = useState(false);
  const level = creatorLevel(count);
  return (
    <View style={s.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
        style={s.row}
      >
        <View
          style={{
            backgroundColor: colors.button,
            padding: 12,
            borderRadius: 16,
          }}
        >
          <Ionicons name="trophy" color={colors.accent} size={24} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.hint}>Level kreator</Text>
          <Text style={[s.label, { fontSize: 19 }]}>
            Lv. {level.number} · {level.title}
          </Text>
        </View>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={18}
          color={colors.muted}
        />
      </Pressable>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Progres level kreator"
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.round(level.progress * 100),
        }}
        style={{
          height: 8,
          backgroundColor: colors.track,
          borderRadius: 8,
          overflow: "hidden",
        }}
      >
        <LinearGradient
          colors={brand.gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{
            height: 8,
            borderRadius: 8,
            width: `${100 * level.progress}%`,
          }}
        />
      </View>
      <Text style={s.hint}>
        {level.next
          ? level.remaining +
            " proyek lagi untuk mencapai " +
            level.next.title +
            "."
          : "Kamu sudah mencapai level tertinggi."}
      </Text>
      {expanded && (
        <>
          <Text style={s.hint}>
            Level mengikuti jumlah proyek lokal dan tidak menentukan paket akun.
            Duplikasi menambah hitungan dan penghapusan bisa menurunkan level.
          </Text>
          {levels.map((entry, i) => (
            <View key={entry.title} style={s.row}>
              <Ionicons
                name={
                  count >= entry.minimum
                    ? "checkmark-circle"
                    : "ellipse-outline"
                }
                color={count >= entry.minimum ? colors.accent : colors.muted}
                size={18}
              />
              <Text style={[s.label, { flex: 1 }]}>
                {i + 1}. {entry.title}
              </Text>
              <Text style={s.hint}>{entry.minimum} proyek</Text>
            </View>
          ))}
        </>
      )}
    </View>
  );
}

function AccountSummary() {
  const { s, colors } = useAppearance();
  const { user, ready } = useAccount();
  if (!account || !ready) {
    return (
      <View style={[s.card, s.row]} accessibilityLiveRegion="polite">
        {account ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <Ionicons
            name="phone-portrait-outline"
            size={22}
            color={colors.muted}
          />
        )}
        <Text style={[s.hint, { flex: 1 }]}>
          {account
            ? "Memeriksa sesi akun…"
            : "Mode lokal · Layanan akun belum tersedia."}
        </Text>
      </View>
    );
  }

  const action = user ? "Kelola akun" : "Masuk atau daftar";
  const detail = user ? user.email : "Salin kunci AI antar-HP pribadi.";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action}
      accessibilityHint={
        user ? "Buka pengaturan akun dan transfer kunci" : detail
      }
      onPress={() => router.push("/account")}
      style={({ pressed }) => [
        s.row,
        { paddingVertical: 13, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View
        style={{
          backgroundColor: colors.button,
          padding: 10,
          borderRadius: 15,
        }}
      >
        <Ionicons
          name={user ? "person-circle-outline" : "log-in-outline"}
          color={colors.accent}
          size={24}
        />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={s.label}>{action}</Text>
        <Text
          style={s.hint}
          numberOfLines={user ? 1 : undefined}
          ellipsizeMode="middle"
        >
          {detail}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

export default function Profile() {
  const plan = useAccount((state) => state.plan);
  const { s, colors } = useAppearance();
  const { displayName, bio } = usePreferences((state) => state.values);
  const { liked, downloads } = useCommunity((state) => state.activity);
  const favorites = useFavorites((state) => state.ids.length);
  const db = useSQLiteContext();
  const [editing, setEditing] = useState(false);
  const [stats, setStats] = useState<ProfileStats | null>();
  useFocusEffect(
    useCallback(() => {
      let active = true;
      db.getFirstAsync<ProfileStats>(statsQuery)
        .then((row) => {
          if (active) setStats(row);
        })
        .catch(() => {
          if (active) setStats(null);
        });
      return () => {
        active = false;
      };
    }, [db]),
  );
  return (
    <SafeAreaView style={s.page}>
      <View style={[s.row, { paddingHorizontal: 12, paddingVertical: 6 }]}>
        <Pressable
          accessibilityLabel="Kembali"
          accessibilityRole="button"
          style={{ padding: 12 }}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
        >
          <Ionicons name="chevron-back" color={colors.text} size={23} />
        </Pressable>
        <Text style={[s.label, { fontSize: 19, flex: 1 }]}>Profil saya</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setEditing(true)}
          style={[s.row, { minHeight: 48, padding: 12, gap: 5 }]}
        >
          <Ionicons name="pencil-outline" size={17} color={colors.accent} />
          <Text style={[s.label, { color: colors.accent }]}>Edit profil</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[s.body, { paddingTop: 8 }]}>
        <LinearGradient
          colors={[colors.accent + "18", colors.card, colors.card]}
          style={[s.card, { gap: 16 }]}
        >
          <View style={[s.row, { gap: 14 }]}>
            <ProfileAvatar size={68} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.title}>{displayName}</Text>
              <View style={[s.row, { gap: 5 }]}>
                <Ionicons
                  name="phone-portrait-outline"
                  color={colors.muted}
                  size={15}
                />
                <Text style={[s.hint, { flex: 1 }]}>
                  Profil lokal · Hanya di HP ini
                </Text>
              </View>
            </View>
          </View>
          {!!bio && (
            <Text
              style={[
                s.hint,
                { color: colors.text, fontSize: 15, lineHeight: 22 },
              ]}
            >
              {bio}
            </Text>
          )}
          <View
            style={[
              s.row,
              {
                paddingTop: 14,
                borderTopWidth: 0.5,
                borderColor: colors.border,
                flexWrap: "wrap",
              },
            ]}
          >
            {[
              [stats?.total ?? "–", "Proyek"],
              [favorites, "Favorit"],
              [downloads.length, "Unduhan"],
            ].map(([value, label]) => (
              <View
                key={label}
                style={{ flexGrow: 1, flexBasis: 76, alignItems: "center" }}
              >
                <Text style={[s.section, { fontSize: 22 }]}>{value}</Text>
                <Text style={s.hint}>{label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>
        <View style={[s.row, { flexWrap: "wrap" }]}>
          <Button
            icon="layers-outline"
            label="Template Saya"
            onPress={() => router.push("/my-templates")}
          />
          <Button
            icon="people-outline"
            label="Komunitas"
            onPress={() => router.navigate("/community")}
          />
        </View>
        {stats ? (
          <LevelCard count={stats.total} />
        ) : stats === null ? (
          <Text style={s.error}>Statistik proyek belum bisa dibaca.</Text>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}

        <Text accessibilityRole="header" style={s.section}>
          Akun dan paket
        </Text>
        <View style={[s.card, { gap: 0, paddingVertical: 4 }]}>
          <AccountSummary />
          {(
            [
              [
                "transfer",
                "swap-horizontal-outline",
                "Transfer API key",
                "Kirim atau terima kunci lokal",
              ],
              [
                "nova",
                "diamond-outline",
                plan === "nova" ? "Nova aktif" : "Paket Gratis",
                "Lihat manfaat dan status Nova",
              ],
            ] as const
          ).map(([section, icon, title, detail]) => (
            <Pressable
              key={section}
              accessibilityRole="button"
              accessibilityLabel={title}
              accessibilityHint={detail}
              onPress={() =>
                router.push({ pathname: "/preference", params: { section } })
              }
              style={({ pressed }) => [
                s.row,
                {
                  borderTopWidth: 0.5,
                  borderColor: colors.border,
                  paddingVertical: 13,
                  opacity: pressed ? 0.65 : 1,
                },
              ]}
            >
              <View
                style={{
                  padding: 10,
                  borderRadius: 14,
                  backgroundColor: colors.button,
                }}
              >
                <Ionicons name={icon} color={colors.accent} size={22} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.label}>{title}</Text>
                <Text style={s.hint}>{detail}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          ))}
        </View>
        <Text style={s.label}>Aktivitas di perangkat</Text>
        <View style={s.card}>
          {[
            ["Total durasi klip", stats ? durationLabel(stats.duration) : "–"],
            [
              "Edit terakhir",
              stats?.lastEdited
                ? new Date(stats.lastEdited).toLocaleString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "–",
            ],
            ["Template contoh yang disukai", String(liked.length)],
          ].map(([label, value]) => (
            <View key={label} style={s.row}>
              <Text style={[s.hint, { flex: 1 }]}>{label}</Text>
              <Text style={[s.label, { flexShrink: 1, textAlign: "right" }]}>
                {value}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
      {editing && <EditProfile close={() => setEditing(false)} />}
    </SafeAreaView>
  );
}
