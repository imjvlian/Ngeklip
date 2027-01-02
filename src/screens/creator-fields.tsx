import type { useUsernameCheck } from "./use-username-check";
import { Text, TextInput, View, Pressable } from "react-native";
import { categories, type CreatorProfile } from "../creator-profile";
import { useAppearance } from "./ui";
import { ProfileAvatar } from "./profile-avatar";

export function CreatorFields({
  check,
  value,
  onChange,
  disabled = false,
  guest = false,
}: {
  check: ReturnType<typeof useUsernameCheck>;
  value: CreatorProfile;
  onChange: (v: CreatorProfile) => void;
  disabled?: boolean;
  guest?: boolean;
}) {
  const { s, colors } = useAppearance();
  const update = (patch: Partial<CreatorProfile>) =>
    onChange({ ...value, ...patch });
  return (
    <>
      <View style={[s.row, { gap: 14 }]}>
        <ProfileAvatar
          size={60}
          name={value.display_name.trim() || "Kreator Ngeklip"}
        />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.section} numberOfLines={1}>
            {value.display_name.trim() || "Profil kreator"}
          </Text>
          {!guest && (
            <Text style={s.hint} numberOfLines={1}>
              @
              {value.username.trim().replace(/^@/, "").toLowerCase() ||
                "namapengguna"}
            </Text>
          )}
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={s.label}>Nama tampilan</Text>
        <TextInput
          accessibilityLabel="Nama tampilan"
          style={s.input}
          placeholder="Misalnya, Raka Putra"
          placeholderTextColor={colors.muted}
          autoCapitalize="words"
          autoComplete="name"
          maxLength={40}
          editable={!disabled}
          value={value.display_name}
          onChangeText={(display_name) => update({ display_name })}
        />
      </View>
      {!guest && (
        <View style={{ gap: 6 }}>
          <Text style={s.label}>Nama pengguna</Text>
          <TextInput
            accessibilityLabel="Nama pengguna"
            style={s.input}
            placeholder="raka_klip"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            maxLength={25}
            editable={!disabled}
            value={value.username}
            onChangeText={(username) =>
              update({ username: username.replace(/^@/, "").toLowerCase() })
            }
          />
          <Text
            accessibilityLiveRegion="polite"
            style={
              ["invalid", "taken", "offline"].includes(check.state ?? "")
                ? s.error
                : s.hint
            }
          >
            {check.state === "available"
              ? "Nama pengguna tersedia."
              : check.state === "taken"
                ? "Nama pengguna sudah dipakai. Pilih nama lain."
                : check.state === "checking"
                  ? "Memeriksa nama pengguna…"
                  : check.state === "offline"
                    ? "Nama pengguna belum bisa diperiksa."
                    : check.state === "own"
                      ? "Nama pengguna kamu saat ini."
                      : "3–24 karakter. Gunakan huruf a–z, angka atau garis bawah."}
          </Text>
          {check.state === "offline" && (
            <Pressable
              accessibilityRole="button"
              disabled={disabled}
              onPress={check.retry}
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <Text style={[s.label, { color: colors.accent }]}>Coba lagi</Text>
            </Pressable>
          )}
        </View>
      )}
      {!guest && (
        <View style={{ gap: 8 }}>
          <Text style={s.label}>Konten utama (opsional)</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {categories.map((category) => {
              const selected = value.category === category;
              return (
                <Pressable
                  key={category}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled }}
                  disabled={disabled}
                  onPress={() => update({ category: selected ? "" : category })}
                  style={{
                    borderRadius: 22,
                    borderWidth: 1,
                    borderColor: selected ? colors.accent : colors.border,
                    backgroundColor: selected
                      ? colors.accent + "15"
                      : colors.page,
                    paddingHorizontal: 14,
                    minHeight: 44,
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={[
                      s.label,
                      { color: selected ? colors.accent : colors.text },
                    ]}
                  >
                    {category}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      <View style={{ gap: 6 }}>
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Text style={s.label}>Bio (opsional)</Text>
          <Text style={s.hint}>{value.bio.length}/140</Text>
        </View>
        <TextInput
          accessibilityLabel="Bio"
          style={[s.input, { minHeight: 78, textAlignVertical: "top" }]}
          multiline
          maxLength={140}
          placeholder="Ceritakan tentang kontenmu"
          placeholderTextColor={colors.muted}
          editable={!disabled}
          value={value.bio}
          onChangeText={(bio) => update({ bio })}
        />
      </View>
    </>
  );
}
