import { fetch } from "expo/fetch";
import { useEffect, useRef, useState } from "react";
import { Image, Keyboard, Text, TextInput, View } from "react-native";
import {
  checkCapability,
  type AuthorizedMediaCapability,
  parseTimestamp,
  validateRanges,
  vodErrors,
  VodError,
  youtubeProvider,
  type LocalSelection,
  type VODMetadata,
  type VODReference,
} from "../vod";
import { Button, useAppearance } from "./ui";

const provider = youtubeProvider(fetch);
export function YouTubeSource({
  pick,
  gallery,
  busy,
  initialUrl,
}: {
  pick: (s: LocalSelection) => void;
  gallery: () => void;
  busy: boolean;
  initialUrl: string;
}) {
  const { s, colors } = useAppearance();
  const [url, setUrl] = useState(initialUrl);
  const [ref, setRef] = useState<VODReference>();
  const [metadata, setMetadata] = useState<VODMetadata>();
  const [capability, setCapability] = useState<AuthorizedMediaCapability>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState([{ start: "00:00", end: "" }]);
  const request = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );
  function reset(next: string) {
    request.current?.abort();
    request.current = null;
    setUrl(next);
    setRef(undefined);
    setMetadata(undefined);
    setCapability(undefined);
    setLoading(false);
    setError("");
    setRows([{ start: "00:00", end: "" }]);
  }
  async function inspect() {
    if (request.current) return;
    Keyboard.dismiss();
    setError("");
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const video = await provider.resolve(url);
      if (request.current !== controller) return;
      const cap = await provider.getMediaCapability(video);
      if (request.current !== controller) return;
      setCapability(cap);
      setRef(video);
      const data = await provider.getMetadata(video, controller.signal);
      if (request.current === controller) setMetadata(data);
    } catch (e) {
      if (request.current === controller)
        setError(e instanceof VodError ? e.message : vodErrors.metadata);
    } finally {
      clearTimeout(timer);
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }
  const ranges = () => {
    const result = rows.map((r) => ({
      startMs: parseTimestamp(r.start),
      endMs: parseTimestamp(r.end),
    }));
    return validateRanges(result, metadata?.durationMs);
  };
  let selection: LocalSelection | undefined;
  let problem = "";
  if (ref)
    try {
      selection = { ref, ranges: ranges() };
    } catch {
      problem = vodErrors.range;
    }
  let accessMessage = vodErrors.disabled;
  if (selection && capability) {
    try {
      checkCapability(
        selection.ref,
        capability,
        selection.ranges,
        metadata?.durationMs,
      );
    } catch (e) {
      if (e instanceof VodError) accessMessage = e.message;
    }
  }
  return (
    <>
      <TextInput
        accessibilityLabel="Tautan YouTube"
        placeholder="https://youtu.be/…"
        placeholderTextColor={colors.muted}
        value={url}
        onChangeText={reset}
        style={s.input}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        maxLength={2048}
        onSubmitEditing={() => void inspect()}
      />
      <Text style={s.hint}>
        Saat diperiksa, hanya tautan video tanpa parameter pelacakan yang
        dikirim ke YouTube untuk membaca metadata.
      </Text>
      <Button
        label={
          loading ? "Memeriksa…" : error ? "Periksa lagi" : "Periksa tautan"
        }
        active={!ref}
        disabled={busy || loading || !url.trim()}
        onPress={() => void inspect()}
      />
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      {ref && (
        <>
          <View style={s.row}>
            {metadata?.thumbnailUrl && (
              <Image
                source={{ uri: metadata.thumbnailUrl }}
                style={{ width: 96, height: 54, borderRadius: 8 }}
              />
            )}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.label}>
                {metadata?.title ?? "YouTube · " + ref.providerVideoId}
              </Text>
              {metadata?.channelName && (
                <Text style={s.hint}>{metadata.channelName}</Text>
              )}
            </View>
          </View>
          <Text style={s.label}>Rentang klip</Text>
          <Text style={s.hint}>
            Gunakan menit:detik atau jam:menit:detik. Contoh 01:05.500. Durasi
            diperiksa saat file lokal dibuka.
          </Text>
          {rows.map((row, i) => (
            <View key={i} style={{ gap: 6 }}>
              <View style={s.row}>
                {(["start", "end"] as const).map((field) => (
                  <View key={field} style={{ flex: 1, gap: 4 }}>
                    <Text style={s.hint}>
                      {field === "start" ? "Mulai" : "Akhir"} {i + 1}
                    </Text>
                    <TextInput
                      value={row[field]}
                      accessibilityLabel={
                        (field === "start" ? "Mulai " : "Akhir ") + (i + 1)
                      }
                      maxLength={16}
                      style={s.input}
                      placeholder={field === "start" ? "00:00" : "00:30"}
                      placeholderTextColor={colors.muted}
                      autoCorrect={false}
                      onChangeText={(v) =>
                        setRows((old) =>
                          old.map((r, j) =>
                            i === j ? { ...r, [field]: v } : r,
                          ),
                        )
                      }
                    />
                  </View>
                ))}
              </View>
              {rows.length > 1 && (
                <Button
                  label={"Hapus rentang " + (i + 1)}
                  onPress={() => setRows(rows.filter((_, j) => i !== j))}
                />
              )}
            </View>
          ))}
          {!!problem && rows.every((r) => r.start && r.end) && (
            <Text style={s.error}>{problem}</Text>
          )}
          <Button
            label="Tambah rentang"
            disabled={!selection || rows.length >= 64}
            onPress={() =>
              setRows([...rows, { start: rows[rows.length - 1].end, end: "" }])
            }
          />
          {selection && (
            <Text style={s.label}>
              {selection.ranges.length} rentang ·{" "}
              {(
                selection.ranges.reduce((n, r) => n + r.endMs - r.startMs, 0) /
                1000
              ).toLocaleString("id-ID")}{" "}
              detik
            </Text>
          )}
          <Text style={s.hint}>
            {accessMessage} Jika punya file lengkap yang boleh kamu edit, pilih
            MP4 dengan waktu yang sama. Rentang akan digabung sesuai urutan.
            Tautan tanpa parameter pelacakan disimpan dalam proyek.
          </Text>
          <Button
            icon="images-outline"
            active
            disabled={!selection || busy}
            label="Terapkan rentang ke MP4 galeri"
            onPress={() => {
              if (selection) pick(selection);
            }}
          />
        </>
      )}
      <Button
        label="Impor biasa dari galeri"
        disabled={busy}
        onPress={gallery}
      />
    </>
  );
}
