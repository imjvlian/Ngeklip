import { useEffect, useReducer, useRef, useState } from "react";
import { Alert, AppState, Text, View } from "react-native";
import { Image } from "expo-image";
import { useAccount } from "../account";
import { useContent } from "../content-store";
import { onUnlock, hasUse, applyReward, watchReward } from "../ads-test";
import { renderAsset, stickerPreview } from "../asset-library";
import { Button, useAppearance } from "./ui";
import type { ImageLoader, ImageInsert } from "./creator-library";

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

export function RewardStickers({
  add,
  pause,
  disabled,
}: {
  add: (fn: ImageLoader, apply?: ImageInsert) => void;
  pause: () => void;
  disabled: boolean;
}) {
  const { s } = useAppearance();
  const plan = useAccount((a) => a.plan);
  const allowed = useContent((c) => c.rewarded);
  const owner = useAccount((a) => (a.ready ? (a.user?.id ?? "guest") : null));
  const [, refresh] = useReducer((x: number) => x + 1, 0);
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

  function choose({ id, label }: (typeof stickers)[number]) {
    if (!owner || pending.current || owner !== currentOwner()) return;
    if (plan === "nova" || hasUse(owner, id)) {
      add(
        () => renderAsset("sticker", label),
        (insert) => {
          if (
            !valid.current ||
            owner !== currentOwner() ||
            plan !== useAccount.getState().plan
          )
            return false;
          if (plan === "nova") {
            insert();
            return true;
          }
          const used = applyReward(owner, id, insert);
          refresh();
          return used;
        },
      );
      return;
    }
    if (plan !== "clipper" || !allowed) return;
    pause();
    setMessage("");
    Alert.alert(
      "Buka " + label + " untuk sekali pakai?",
      "Tonton satu iklan sampai selesai untuk menambahkan stiker ini satu kali. Stiker yang sudah dipasang tetap bisa digunakan dan diekspor.\n\nUnity Ads dan ironSource dapat menerima informasi perangkat.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Tonton iklan",
          onPress: async () => {
            if (
              !valid.current ||
              pending.current ||
              !useContent.getState().rewarded ||
              currentOwner() !== owner ||
              useAccount.getState().plan !== "clipper"
            )
              return;
            pending.current = true;
            setBusy(true);
            try {
              await watchReward(owner, id);
              if (!hasUse(owner, id))
                setMessage(
                  "Kami masih memeriksa hasil tontonanmu. Stiker akan terbuka setelah dikonfirmasi.",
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

  if (plan === "unknown") return null;
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>Stiker premium</Text>
      {stickers.map((item) => {
        const available = plan === "nova" || (owner && hasUse(owner, item.id));
        return (
          <View key={item.id} style={{ ...s.row, gap: 8, flexWrap: "wrap" }}>
            <Preview label={item.label} />
            <View style={{ flex: 1 }}>
              <Text style={s.label}>{item.label}</Text>
              <Text style={s.hint}>
                {plan === "nova"
                  ? "Termasuk Nova"
                  : available
                    ? "Siap dipakai sekali"
                    : allowed
                      ? "1 iklan · 1 kali pakai"
                      : "Iklan sementara tidak tersedia"}
              </Text>
            </View>
            <Button
              label={available ? "Pakai" : "Tonton iklan"}
              icon={available ? "add" : "play-circle-outline"}
              disabled={disabled || busy || !owner || (!available && !allowed)}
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
