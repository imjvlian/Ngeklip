import { useState, useEffect } from "react";
import Storage from "expo-sqlite/kv-store";
import { customId, readCustom } from "../custom-ai";
import { openCodeId, nvidiaId } from "../ai-models";
import { accountModels, api } from "../ai-client";
import { freeBackup, providerLabel } from "../analysis-routing";
import { momentDestination } from "../moments";
import { Text, View } from "react-native";
import { Button, useAppearance } from "./ui";
import { canFallback, family, type FallbackMode } from "../analysis-routing";
import type { ModelChoice } from "../model-preferences";
export function AnalysisFallback({
  choice,
  backup,
  choose,
  mode,
  set,
}: {
  choice: ModelChoice;
  backup?: ModelChoice;
  choose: (v?: ModelChoice) => void;
  mode: FallbackMode;
  set: (v: FallbackMode) => void;
}) {
  const { s } = useAppearance();
  if (!canFallback(choice)) return null;
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>Cadangan analisis</Text>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        {(["off", "family", "free"] as const).map((v) => (
          <Button
            key={v}
            active={mode === v}
            onPress={() => set(v)}
            label={
              { off: "Mati", family: "Sekeluarga", free: "Lintas keluarga" }[v]
            }
          />
        ))}
      </View>
      <Text style={s.hint}>
        {mode === "off"
          ? "Hanya model pilihan."
          : (mode === "family"
              ? "Hanya keluarga " +
                (family(choice.model) ?? "yang dikenali") +
                "."
              : "Utamakan keluarga yang sama, lalu model gratis lain.") +
            " Jika layanan sibuk atau format respons tidak valid, bagian yang gagal bisa dicoba pada maksimal dua model bertarif nol. Bagian berikutnya memakai model yang berhasil. " +
            (choice.provider === "openrouter"
              ? "OpenRouter juga boleh mencoba penyedia lain untuk model yang sama."
              : "")}
      </Text>
      {mode === "free" && (
        <ProviderBackup
          key={choice.provider}
          primary={choice.provider}
          backup={backup}
          choose={choose}
        />
      )}
      {mode === "family" && family(choice.model) === "intellect" && (
        <Text style={s.hint}>
          Jika hanya ada satu Intellect gratis, pilih Lintas keluarga untuk
          mencoba model lain.
        </Text>
      )}
    </View>
  );
}

function ProviderBackup({
  primary,
  backup,
  choose,
}: {
  primary: string;
  backup?: ModelChoice;
  choose: (v?: ModelChoice) => void;
}) {
  const { s } = useAppearance();
  const [ids, setIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [candidate, setCandidate] = useState<ModelChoice>();
  useEffect(() => {
    let live = true;
    async function check() {
      if (!api) return;
      const states = await api.statuses();
      const custom = readCustom(Storage.getItemSync("ai-custom-providers-v1"));
      for (const id of new Set([openCodeId, nvidiaId, ...custom.map(customId)]))
        states[id] = await api.customStatus(id);
      if (live)
        setIds(
          Object.keys(states).filter(
            (id) => id !== primary && states[id] === "saved",
          ),
        );
    }
    check().catch(() => {
      if (live) setNote("Koneksi cadangan belum dapat diperiksa.");
    });
    return () => {
      live = false;
    };
  }, [primary]);
  async function inspect(id: string) {
    setBusy(true);
    setCandidate(undefined);
    setNote("");
    try {
      const data = await accountModels(id, "analysis");
      if (data.status !== "ok") throw Error();
      const pick = freeBackup(id, data.models);
      if (pick) setCandidate(pick);
      else
        setNote(
          "Tidak ada model teks tersedia dengan tarif nol terkonfirmasi.",
        );
    } catch {
      setNote("Katalog belum dapat dimuat.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>Penyedia cadangan lain · opsional</Text>
      {backup ? (
        <>
          <Text style={s.hint}>
            Cadangan pertama · {providerLabel(backup.provider)} · {backup.model}
            {"\n"}
            {momentDestination(backup)}
            {"\n"}Teks, waktu dan data putar ulang yang tersedia dapat
            diteruskan ke layanan ini. Cadangan berikutnya memakai penyedia
            utama.
          </Text>
          <Button
            label="Hapus cadangan lintas penyedia"
            onPress={() => choose(undefined)}
          />
        </>
      ) : (
        <>
          <Text style={s.hint}>
            {ids.length
              ? "Cek katalog memakai kunci masing-masing layanan. Pilih model untuk mengizinkan cadangan lintas penyedia."
              : "Hubungkan penyedia lain di Pengaturan AI untuk menambah cadangan."}
          </Text>
          {ids.map((id) => (
            <Button
              key={id}
              disabled={busy}
              label={"Cek " + providerLabel(id)}
              onPress={() => void inspect(id)}
            />
          ))}
          {!!note && <Text style={s.hint}>{note}</Text>}
          {candidate && (
            <>
              <Text style={s.hint}>
                {candidate.model} · Gratis{"\n"}
                {momentDestination(candidate)}
              </Text>
              <Button
                label={"Gunakan " + providerLabel(candidate.provider)}
                onPress={() => choose(candidate)}
              />
            </>
          )}
        </>
      )}
    </View>
  );
}
