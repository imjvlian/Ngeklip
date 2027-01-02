import { useEffect, useReducer, useRef, useState } from "react";
import { Alert, AppState, Text, View } from "react-native";
import { Image } from "expo-image";
import { useAccount } from "../account";
import { onUnlock, remainingMs, watchReward } from "../ads-test";
import { renderAsset, stickerPreview } from "../asset-library";
import { Button, useAppearance } from "./ui";
import type { ImageLoader } from "./creator-library";

const stickers = [
  { id: "sticker:clutch", label: "CLUTCH" },
  { id: "sticker:ggwp", label: "GGWP" },
];

function Preview({ label }: { label: string }) {
  const [uri, setUri] = useState<string>();
  useEffect(() => {
    let active = true;
    const file = stickerPreview(label);
    void file
      .then((f) => {
        if (active) setUri(f?.uri);
      })
      .catch(() => {});
    return () => {
      active = false;
      void file.then((f) => f?.delete()).catch(() => {});
    };
  }, [label]);
  return uri ? (
    <Image source={{ uri }} style={{ width: 64, height: 64 }} />
  ) : null;
}

function currentOwner() {
  const { ready, user } = useAccount.getState();
  return ready ? (user?.id ?? "guest") : null;
}

function timeLeft(ms: number) {
  const mins = Math.ceil(ms / 60000);
  return [
    Math.floor(mins / 60) && Math.floor(mins / 60) + " jam",
    mins % 60 && (mins % 60) + " menit",
  ]
    .filter(Boolean)
    .join(" ");
}

export function RewardStickers({
  add,
  pause,
  disabled,
}: {
  add: (fn: ImageLoader) => void;
  pause: () => void;
  disabled: boolean;
}) {
  const { s } = useAppearance();
  const owner = useAccount((a) => (a.ready ? (a.user?.id ?? "guest") : null));
  const [revision, refresh] = useReducer((x: number) => x + 1, 0);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const valid = useRef(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    valid.current = true;
    const sub = onUnlock(() => {
      setMessage("");
      refresh();
    });
    const foreground = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      valid.current = false;
      sub?.remove();
      foreground.remove();
    };
  }, []);
  useEffect(() => {
    if (!owner) return;
    const remaining = stickers
      .map(({ id }) => remainingMs(owner, id))
      .filter(Boolean);
    if (!remaining.length) return;
    const timer = setTimeout(refresh, Math.min(60000, ...remaining));
    return () => clearTimeout(timer);
  }, [owner, revision]);

  function choose({ id, label }: (typeof stickers)[number]) {
    if (!owner || pending.current || owner !== currentOwner()) return;
    if (remainingMs(owner, id)) {
      add(async () =>
        owner === currentOwner() && remainingMs(owner, id)
          ? renderAsset("sticker", label)
          : undefined,
      );
      return;
    }
    pause();
    setMessage("");
    Alert.alert(
      "Buka " + label + " selama 24 jam?",
      "Lanjutkan hanya jika pengujian Rewarded sudah aktif untuk perangkat ini di LevelPlay. Jika belum, iklan nyata bisa tampil.\n\nSatu iklan membuka stiker ini selama 24 jam di perangkat ini. Unity Ads dan ironSource dapat menerima informasi perangkat. Proyek lama tetap bisa diekspor.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Sudah terdaftar, tonton",
          onPress: async () => {
            if (!valid.current || pending.current || currentOwner() !== owner)
              return;
            pending.current = true;
            setBusy(true);
            try {
              await watchReward(owner, id);
              if (!remainingMs(owner, id))
                setMessage(
                  "Akses belum terkonfirmasi. Stiker akan terbuka jika konfirmasi diterima.",
                );
            } catch {
              setMessage(
                "Iklan belum tersedia. Coba lagi nanti atau pilih stiker gratis.",
              );
            } finally {
              pending.current = false;
              setBusy(false);
              refresh();
            }
          },
        },
      ],
    );
  }

  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>Stiker premium</Text>
      {stickers.map((item) => {
        const ms = owner ? remainingMs(owner, item.id) : 0;
        return (
          <View key={item.id} style={{ ...s.row, gap: 8, flexWrap: "wrap" }}>
            <Preview label={item.label} />
            <View style={{ flex: 1 }}>
              <Text style={s.label}>{item.label}</Text>
              <Text style={s.hint}>
                {ms ? "Sisa " + timeLeft(ms) : "1 iklan · 24 jam"}
              </Text>
            </View>
            <Button
              label={ms ? "Pakai" : "Buka 24 jam"}
              icon={ms ? "add" : "play-circle-outline"}
              disabled={disabled || busy || !owner}
              onPress={() => choose(item)}
            />
          </View>
        );
      })}
      {busy && <Text style={s.hint}>Menyiapkan iklan…</Text>}
      {!!message && (
        <Text accessibilityRole="alert" style={s.hint}>
          {message}
        </Text>
      )}
    </View>
  );
}
