import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { creators, reportReasons, type CommunityItem } from "../community";
import { useCommunity } from "../community-store";
import { Cover } from "./templates";
import { Button, useAppearance } from "./ui";

type Creator = (typeof creators)[number];
export function Avatar({
  creator,
  size = 42,
}: {
  creator: Creator;
  size?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: creator.color,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        style={{ color: "white", fontSize: size * 0.38, fontWeight: "900" }}
      >
        {creator.name
          .split(" ")
          .map((n) => n[0])
          .join("")}
      </Text>
    </View>
  );
}
export function creatorProfile(creator: Creator) {
  Keyboard.dismiss();
  router.push({ pathname: "/creator", params: { id: creator.id } });
}
function Like({ item }: { item: CommunityItem }) {
  const { colors, s } = useAppearance();
  const { activity, act } = useCommunity();
  const liked = activity.liked.includes(item.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={(liked ? "Batal suka " : "Suka ") + item.title}
      accessibilityState={{ selected: liked }}
      onPress={() => act({ kind: "liked", id: item.id })}
      style={[s.row, { gap: 5, minHeight: 44, paddingHorizontal: 5 }]}
    >
      <Ionicons
        name={liked ? "thumbs-up" : "thumbs-up-outline"}
        size={18}
        color={liked ? colors.accent : colors.muted}
      />
      <Text style={[s.hint, liked && { color: colors.accent }]}>
        {item.likes + Number(liked)}
      </Text>
    </Pressable>
  );
}
export function CommunityGrid({ items }: { items: CommunityItem[] }) {
  const { s, colors } = useAppearance();
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 16,
      }}
    >
      {items.map((item) => (
        <View key={item.id} style={{ width: "48%" }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"Buka " + item.title + " oleh " + item.creator}
            onPress={() => {
              Keyboard.dismiss();
              router.push({ pathname: "/template", params: { id: item.id } });
            }}
            style={{ gap: 7 }}
          >
            <Cover item={item} />
            <Text style={s.label} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={s.hint}>{item.category} · 9:16</Text>
          </Pressable>
          <View style={[s.row, { justifyContent: "space-between", gap: 2 }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                creatorProfile(creators.find((c) => c.id === item.creator)!)
              }
              style={{ flex: 1, justifyContent: "center", minHeight: 44 }}
            >
              <Text
                numberOfLines={1}
                style={{ fontWeight: "600", color: colors.accent }}
              >
                @{item.creator}
              </Text>
            </Pressable>
            <Like item={item} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function CommunityActions({ item }: { item: CommunityItem }) {
  const { s, colors } = useAppearance();
  const { activity, act } = useCommunity();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState<(typeof reportReasons)[number]>("Spam");
  const creator = creators.find((c) => c.id === item.creator)!;
  const stored = activity.downloads.includes(item.id);
  const report = activity.reports.find((r) => r.id === item.id);
  return (
    <View style={s.card}>
      <View style={s.row}>
        <Pressable
          accessibilityRole="button"
          onPress={() => creatorProfile(creator)}
          style={[s.row, { flex: 1 }]}
        >
          <Avatar creator={creator} />
          <View style={{ flex: 1 }}>
            <Text style={s.label}>{creator.name}</Text>
            <Text style={s.hint}>@{creator.id} · Demo</Text>
          </View>
        </Pressable>
        <Like item={item} />
      </View>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <Button
          icon={stored ? "checkmark-circle" : "download-outline"}
          label={stored ? "Hapus unduhan" : "Unduh"}
          onPress={() => act({ kind: "downloads", id: item.id })}
        />
        <Button
          icon="flag-outline"
          label={report ? "Lihat laporan" : "Laporkan"}
          onPress={() => setReporting(!reporting)}
        />
      </View>
      <Text style={s.hint}>
        {stored
          ? "Tersedia di Template → Unduhan."
          : "Unduh untuk menambahkan gaya demo ke koleksi lokal."}{" "}
        Suka dan laporan hanya tersimpan di perangkat.
      </Text>
      {reporting &&
        (report ? (
          <Text style={s.hint}>
            Laporan lokal · {report.reason}. Belum dikirim ke moderator.
          </Text>
        ) : (
          <>
            <Text style={s.label}>Alasan laporan</Text>
            {reportReasons.map((option) => (
              <Pressable
                key={option}
                onPress={() => setReason(option)}
                accessibilityRole="radio"
                accessibilityState={{ checked: reason === option }}
                style={[s.row, { minHeight: 44 }]}
              >
                <Ionicons
                  name={
                    reason === option ? "radio-button-on" : "radio-button-off"
                  }
                  color={colors.accent}
                  size={21}
                />
                <Text style={s.label}>{option}</Text>
              </Pressable>
            ))}
            <Button
              active
              label="Simpan laporan lokal"
              onPress={() => act({ kind: "report", id: item.id, reason })}
            />
          </>
        ))}
    </View>
  );
}
