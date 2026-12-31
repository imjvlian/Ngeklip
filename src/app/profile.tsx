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
            Level mengikuti jumlah proyek yang tersimpan. Duplikasi menambah
            hitungan dan penghapusan bisa menurunkan level.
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
            : "Mode lokal · Layanan akun belum dikonfigurasi."}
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
      style={({ pressed }) => [s.card, s.row, { opacity: pressed ? 0.7 : 1 }]}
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
          style={[s.row, { padding: 12, gap: 5 }]}
        >
          <Ionicons name="pencil-outline" size={17} color={colors.accent} />
          <Text style={[s.label, { color: colors.accent }]}>Edit profil</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[s.body, { paddingTop: 8 }]}>
        <View
          style={[
            s.card,
            {
              padding: 0,
              overflow: "hidden",
              alignItems: "center",
              gap: 8,
              paddingBottom: 18,
            },
          ]}
        >
          <LinearGradient
            colors={brand.button}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ height: 94, width: "100%", overflow: "hidden" }}
          >
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={{
                  width: 190,
                  height: 190,
                  borderRadius: 100,
                  borderWidth: 14,
                  borderColor: "#FFFFFF20",
                  position: "absolute",
                  right: i * 36 - 65,
                  top: -45 - i * 14,
                }}
              />
            ))}
          </LinearGradient>
          <View
            style={{
              padding: 4,
              marginTop: -56,
              borderRadius: 50,
              backgroundColor: colors.card,
            }}
          >
            <ProfileAvatar size={84} />
          </View>
          <Text
            style={[s.title, { paddingHorizontal: 18, textAlign: "center" }]}
          >
            {displayName}
          </Text>
          <Text style={s.hint}>Profil perangkat · Gratis</Text>
          {!!bio && (
            <Text
              style={[
                s.label,
                {
                  textAlign: "center",
                  paddingHorizontal: 18,
                  fontWeight: "400",
                  lineHeight: 21,
                },
              ]}
            >
              {bio}
            </Text>
          )}
          <View
            style={[
              s.row,
              { width: "100%", marginTop: 9, paddingHorizontal: 12 },
            ]}
          >
            {[
              [stats?.total ?? "–", "Proyek"],
              [favorites, "Favorit"],
              [downloads.length, "Unduhan"],
            ].map(([value, label]) => (
              <View key={label} style={{ flex: 1, alignItems: "center" }}>
                <Text style={[s.title, { fontSize: 22 }]}>{value}</Text>
                <Text style={s.hint}>{label}</Text>
              </View>
            ))}
          </View>
        </View>
        <AccountSummary />
        <Button
          icon="swap-horizontal-outline"
          label="Transfer API key"
          onPress={() =>
            router.push({
              pathname: "/preference",
              params: { section: "transfer" },
            })
          }
        />
        <Button
          icon="layers-outline"
          label="Template Saya"
          onPress={() => router.push("/my-templates")}
        />
        {stats ? (
          <LevelCard count={stats.total} />
        ) : stats === null ? (
          <Text style={s.error}>Statistik proyek belum bisa dibaca.</Text>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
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
            ["Template demo disukai", String(liked.length)],
          ].map(([label, value]) => (
            <View key={label} style={s.row}>
              <Text style={[s.hint, { flex: 1 }]}>{label}</Text>
              <Text style={[s.label, { flexShrink: 1, textAlign: "right" }]}>
                {value}
              </Text>
            </View>
          ))}
        </View>
        <View style={s.card}>
          <View style={s.row}>
            <Ionicons name="diamond-outline" size={21} color={colors.accent} />
            <Text style={s.label}>Supporter</Text>
          </View>
          <Text style={s.hint}>
            Pembelian dan verifikasi Supporter belum tersedia. Level kreator
            tidak mengubah akses akun.
          </Text>
        </View>
      </ScrollView>
      {editing && <EditProfile close={() => setEditing(false)} />}
    </SafeAreaView>
  );
}
