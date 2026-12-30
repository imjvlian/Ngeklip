import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { accountModels, api } from "../ai-client";
import { rankedModels, openCodeId } from "../ai-models";
import { providerLabel } from "../analysis-routing";
import type { ModelChoice } from "../model-preferences";
import { momentDestination } from "../moments";
import { Button, useAppearance } from "./ui";
type Option = { choice: ModelChoice; label: string };
export function LinkModelSwitch({
  choose,
}: {
  choose: (c: ModelChoice) => void;
}) {
  const { s, colors } = useAppearance();
  const [options, set] = useState<Option[]>(),
    [query, search] = useState(""),
    [busy, loading] = useState(false),
    [note, message] = useState("");
  async function find() {
    if (!api || busy) return;
    loading(true);
    message("");
    const rows: Option[] = [],
      failed: string[] = [];
    try {
      for (const provider of ["openrouter", openCodeId]) {
        try {
          const status =
            provider === openCodeId
              ? await api.customStatus(provider)
              : (await api.statuses())[provider];
          if (status !== "saved") continue;
          const r = await accountModels(provider, "analysis");
          if (r.status !== "ok") throw Error();
          for (const { model: m, supported, price } of rankedModels(
            provider,
            r.models,
            "analysis",
          )) {
            if (!supported || price !== "Gratis" || m.unverified || m.paidText)
              continue;
            const choice: ModelChoice = {
              provider,
              model: m.id,
              protocol: m.protocol,
              route: m.route,
              freeOnly: true,
            };
            if (momentDestination(choice))
              rows.push({
                choice,
                label: [providerLabel(provider), m.source, m.id]
                  .filter(Boolean)
                  .join(" · "),
              });
          }
        } catch {
          failed.push(providerLabel(provider));
        }
      }
      set(rows);
      if (failed.length) message("Katalog gagal dimuat · " + failed.join(", "));
    } finally {
      loading(false);
    }
  }
  const list = options?.filter((o) =>
    query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .every((t) => o.label.toLowerCase().includes(t)),
  );
  return (
    <View style={{ gap: 8 }}>
      <Button
        label={
          busy
            ? "Memeriksa katalog…"
            : options
              ? "Tutup daftar model"
              : "Ganti model gratis untuk sesi ini"
        }
        disabled={busy}
        onPress={() => {
          if (options) {
            set(undefined);
            search("");
            message("");
          } else void find();
        }}
      />
      {!!note && <Text style={s.hint}>{note}</Text>}
      {list && (
        <>
          <Text style={s.hint}>
            OpenRouter dan OpenCode · {list.length} pilihan. Bagian yang selesai
            tetap tersimpan selama sesi ini. Pilihan utama tidak berubah.
          </Text>
          <TextInput
            value={query}
            onChangeText={search}
            placeholder="Cari model atau penyedia"
            placeholderTextColor={colors.muted}
            style={s.input}
            autoCapitalize="none"
          />
          {list.map(({ choice, label }, i) => (
            <Button
              key={i}
              label={label}
              onPress={() => {
                choose(choice);
                set(undefined);
                search("");
              }}
            />
          ))}
        </>
      )}
    </View>
  );
}
