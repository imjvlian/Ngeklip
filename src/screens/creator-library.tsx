import { usePreviewVisible } from "./use-preview-visible";
import { OnlineAssets } from "./online-assets";
import { useState, useRef, useEffect } from "react";
import { Text, TextInput, View, Linking, Alert } from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer } from "expo-video";
import { clock } from "../clip";
import {
  root,
  sources,
  cachedCatalog,
  refreshCatalog,
  previewAudio,
  insertAudio,
} from "../catalog-client";
import { stillListed, type CatalogItem } from "../audio-catalog";
import { type Track } from "../audio";
import { importAudio, deleteAudio } from "../audio-files";
import { imageFile, pickImage } from "../image-files";
import { Button, useAppearance } from "./ui";
import { rewardEnabled } from "../ads-test";
import { RewardStickers } from "./reward-stickers";
import {
  clone,
  previewUri,
  renderAsset,
  canCreate,
  generateSound,
  removeAsset,
  storeAsset,
  toggleStar,
  useShelf,
} from "../asset-library";
import {
  emoji,
  stickers,
  effects,
  findAssets,
  type SavedAsset,
  type PictureAsset,
} from "../creator-assets";
const row = {
  flexDirection: "row",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 6,
} as const;
function error() {
  Alert.alert(
    "Aset tidak tersedia",
    "Periksa format file dan ruang penyimpanan. Pustaka menampung hingga 64 file pribadi.",
  );
}
function Star({ id }: { id: string }) {
  const marked = useShelf((s) => s.stars.includes(id));
  return (
    <Button
      label={marked ? "★" : "☆"}
      active={marked}
      onPress={() => {
        try {
          toggleStar(id);
        } catch {
          error();
        }
      }}
    />
  );
}
function remove(item: SavedAsset) {
  Alert.alert(
    "Hapus dari pustaka?",
    "Proyek yang sudah memakai aset ini tetap menyimpan salinannya.",
    [
      { text: "Batal" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: () => {
          try {
            removeAsset(item);
          } catch {
            error();
          }
        },
      },
    ],
  );
}
function listedInCatalogs(
  item: Pick<CatalogItem, "id" | "version" | "sha256">,
) {
  const lists = sources
    .map((url) => cachedCatalog(url))
    .filter((v) => v !== undefined);
  return !lists.length || lists.some((list) => stillListed(item, list));
}
function duration(ms: number) {
  return ms < 1000 ? ms + " ms" : clock(ms);
}
export function AudioLibrary({
  disabled,
  pause,
  add,
}: {
  disabled: boolean;
  pause: () => void;
  add: (track: Track) => void;
}) {
  const [open, expand] = useState(false);
  return (
    <>
      <Button
        label={open ? "Tutup pustaka" : "Pustaka suara"}
        icon="library-outline"
        onPress={() => {
          pause();
          expand(!open);
        }}
      />
      {open && (
        <AudioCollection
          disabled={disabled}
          pause={pause}
          add={(track) => {
            add(track);
            expand(false);
          }}
        />
      )}
    </>
  );
}
type SoundTab =
  | "Musik"
  | "Ngeklip Library"
  | "Myinstants"
  | "Impor perangkat"
  | "Katalog";
function AudioCollection({
  disabled,
  pause,
  add,
}: {
  disabled: boolean;
  pause: () => void;
  add: (track: Track) => void;
}) {
  const { s } = useAppearance();
  const [tab, show] = useState<SoundTab>("Ngeklip Library");
  const [catalogUrl, setSource] = useState(sources[0]);
  const lifetime = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  const { files, stars } = useShelf();
  const [query, search] = useState("");
  const [starred, filter] = useState(false);
  const [busy, wait] = useState(false);
  const [playing, setPlaying] = useState("");
  const [limit, more] = useState(6);
  const player = useVideoPlayer(null, (p) => {
    p.volume = 0.65;
  });
  const visible = usePreviewVisible();
  const generation = useRef(0);
  useEffect(() => {
    if (visible) return;
    generation.current++;
    player.pause();
    setPlaying("");
    void player.replaceAsync(null).catch(() => {});
  }, [player, visible]);
  useEffect(() => {
    const sub = player.addListener("playToEnd", () => setPlaying(""));
    const status = player.addListener("statusChange", (e) => {
      if (e.status === "error") {
        setPlaying("");
        error();
      }
    });
    return () => {
      generation.current++;
      sub.remove();
      status.remove();
    };
  }, [player]);
  function stop() {
    generation.current++;
    player.pause();
    setPlaying("");
  }
  async function listen(id: string, uri: () => Promise<string>) {
    stop();
    if (!visible || playing === id) return;
    const token = generation.current;
    pause();
    try {
      const url = await uri();
      if (token !== generation.current) return;
      await player.replaceAsync(url);
      if (token === generation.current) {
        player.play();
        setPlaying(id);
      }
    } catch {
      if (token === generation.current) error();
    }
  }
  const source =
    tab === "Musik" ? "music" : tab === "Myinstants" ? "myinstants" : "sound";
  async function saveFile() {
    stop();
    wait(true);
    try {
      const file = await importAudio(false);
      if (!file) return;
      try {
        await storeAsset({
          type: source,
          file: {
            ...file,
            origin: source === "myinstants" ? "Myinstants" : "Perangkat",
          },
        });
        search("");
        filter(false);
      } finally {
        deleteAudio(file.uri);
      }
    } catch {
      error();
    } finally {
      wait(false);
    }
  }
  function importFile() {
    if (tab !== "Myinstants") return void saveFile();
    Alert.alert(
      "Izin penggunaan",
      "Pastikan kamu memiliki izin untuk menyalin, mengedit dan menerbitkan audio ini, termasuk penggunaan komersial jika diperlukan.",
      [
        { text: "Batal" },
        { text: "Saya punya izin", onPress: () => void saveFile() },
      ],
    );
  }
  const sounds =
    tab === "Ngeklip Library"
      ? effects.map((e, i) => ({
          id: "fx-" + i,
          name: e.name,
          duration: e.ms,
          play: async () => (await generateSound(i, true)).preview,
          insert: async () => (await generateSound(i)).track,
          item: undefined as SavedAsset | undefined,
        }))
      : files.flatMap((item) =>
          item.type === source
            ? [
                {
                  id: item.file.uri,
                  name: item.file.name,
                  duration: item.file.duration,
                  play: async () => previewUri(item),
                  insert: async () => {
                    if (
                      item.file.catalog &&
                      !listedInCatalogs(item.file.catalog)
                    ) {
                      Alert.alert(
                        "Aset ditarik atau diganti",
                        "Pilih versi yang tersedia di katalog. Proyek lama tetap tersimpan.",
                      );
                      return;
                    }
                    return clone(item.file);
                  },
                  item,
                },
              ]
            : [],
        );
  const list = findAssets<(typeof sounds)[number]>(
    sounds,
    query,
    stars,
    starred,
  );
  function switchTab(tab: SoundTab) {
    stop();
    show(tab);
    filter(false);
    search("");
    more(6);
  }
  return (
    <>
      <View style={row}>
        <Button
          label="Musik saya"
          active={tab === "Musik"}
          disabled={busy}
          onPress={() => switchTab("Musik")}
        />
        <Button
          label="Efek suara"
          active={tab !== "Musik" && tab !== "Katalog"}
          disabled={busy}
          onPress={() => switchTab("Ngeklip Library")}
        />
        {root && (
          <Button
            label="Katalog"
            disabled={busy}
            active={tab === "Katalog"}
            onPress={() => switchTab("Katalog")}
          />
        )}
      </View>
      {tab === "Katalog" ? (
        <CatalogPanel
          key={catalogUrl}
          source={catalogUrl}
          switchSource={(url) => {
            stop();
            setSource(url);
          }}
          disabled={disabled || busy}
          files={files}
          stars={stars}
          playing={playing}
          run={async (item, action) => {
            const signal = lifetime.current?.signal;
            if (!signal || signal.aborted) return;
            wait(true);
            try {
              if (action === "preview")
                return await listen(item.id, () =>
                  previewAudio(item, catalogUrl),
                );
              stop();
              const track = await insertAudio(item, signal, catalogUrl);
              if (action === "use") add(track);
              else
                try {
                  await storeAsset({ type: item.type, file: track });
                } finally {
                  deleteAudio(track.uri);
                }
            } catch {
              if (!signal.aborted)
                Alert.alert(
                  "Audio belum tersedia",
                  "Periksa jaringan, integritas file dan ruang penyimpanan. Coba perbarui katalog.",
                );
            } finally {
              if (!signal.aborted) wait(false);
            }
          }}
        />
      ) : (
        <>
          {tab !== "Musik" && (
            <View style={row}>
              {(
                ["Ngeklip Library", "Myinstants", "Impor perangkat"] as const
              ).map((v) => (
                <Button
                  key={v}
                  label={v}
                  active={tab === v}
                  disabled={busy}
                  onPress={() => switchTab(v)}
                />
              ))}
            </View>
          )}
          {tab === "Myinstants" && (
            <>
              <Text style={s.hint}>
                Sumber Myinstants · Impor manual saja. Pencarian di sini hanya
                mencakup file yang kamu simpan. Hak setiap suara mengikuti
                pemiliknya.
              </Text>
              <Button
                label="Buka situs Myinstants"
                icon="open-outline"
                onPress={() => {
                  stop();
                  void Linking.openURL("https://www.myinstants.com/").catch(
                    error,
                  );
                }}
              />
            </>
          )}
          {tab !== "Ngeklip Library" && (
            <>
              <Button
                label={busy ? "Memproses…" : "Simpan file ke pustaka"}
                disabled={busy}
                onPress={importFile}
              />
              <Text style={s.hint}>
                Pilih audio yang boleh kamu gunakan. Salinan tersimpan di
                perangkat hingga dihapus dari pustaka.
              </Text>
            </>
          )}
          <View style={row}>
            <TextInput
              value={query}
              onChangeText={search}
              placeholder="Cari di koleksi ini"
              style={[s.input, { flex: 1 }]}
            />
            <Button
              label="★ Favorit"
              active={starred}
              onPress={() => filter(!starred)}
            />
          </View>
          {!list.length && (
            <Text style={s.hint}>Belum ada audio yang cocok.</Text>
          )}
          {list.slice(0, limit).map((a) => (
            <View key={a.id} style={{ gap: 4 }}>
              <Text style={s.label} numberOfLines={1}>
                {a.name} · {duration(a.duration)}
              </Text>
              <View style={row}>
                <Star id={a.id} />
                <Button
                  label={playing === a.id ? "Stop" : "Putar"}
                  disabled={busy}
                  onPress={() => void listen(a.id, a.play)}
                />
                <Button
                  label="Pakai"
                  disabled={busy || disabled}
                  onPress={async () => {
                    stop();
                    wait(true);
                    try {
                      const track = await a.insert();
                      if (track) add(track);
                    } catch {
                      error();
                    } finally {
                      wait(false);
                    }
                  }}
                />
                {a.item && (
                  <Button
                    label="Hapus"
                    disabled={busy}
                    onPress={() => {
                      stop();
                      remove(a.item!);
                    }}
                  />
                )}
              </View>
            </View>
          ))}
          {list.length > limit && (
            <Button label="Lainnya" onPress={() => more(limit + 6)} />
          )}
        </>
      )}
    </>
  );
}

function CatalogPanel({
  source,
  switchSource,
  disabled,
  files,
  stars,
  playing,
  run,
}: {
  source: string;
  switchSource: (url: string) => void;
  disabled: boolean;
  files: SavedAsset[];
  stars: string[];
  playing: string;
  run: (item: CatalogItem, action: "preview" | "use" | "save") => Promise<void>;
}) {
  const { s } = useAppearance();
  const [data, setData] = useState(() => cachedCatalog(source));
  const [loading, setLoading] = useState(true);
  const [failed, fail] = useState(false);
  const [request, retry] = useState(0);
  const [type, choose] = useState<CatalogItem["type"]>("sound");
  const [term, search] = useState("");
  const [favorites, filter] = useState(false);
  const [limit, more] = useState(6);
  useEffect(() => {
    const controller = new AbortController();
    let alive = true;
    const timer = setTimeout(() => controller.abort(), 15000);
    setLoading(true);
    fail(false);
    void refreshCatalog(controller.signal, source)
      .then((next) => {
        if (alive) setData(next);
      })
      .catch(() => {
        if (alive) fail(true);
      })
      .finally(() => {
        clearTimeout(timer);
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [request, source]);
  const items =
    data?.items.filter(
      (a) =>
        a.type === type &&
        (!favorites || stars.includes("catalog-" + a.id)) &&
        [a.name, a.category, a.creator]
          .join(" ")
          .toLowerCase()
          .includes(term.trim().toLowerCase()),
    ) ?? [];
  return (
    <>
      <View style={row}>
        {sources.length > 1 &&
          sources.map((url, i) => (
            <Button
              key={url}
              disabled={disabled}
              label={i === 0 ? "Ngeklip" : "Katalog lainnya"}
              active={source === url}
              onPress={() => switchSource(url)}
            />
          ))}
        <Button
          label="SFX"
          active={type === "sound"}
          onPress={() => {
            choose("sound");
            more(6);
          }}
        />
        <Button
          label="Musik"
          active={type === "music"}
          onPress={() => {
            choose("music");
            more(6);
          }}
        />
        <Button
          label="★ Favorit"
          active={favorites}
          onPress={() => filter(!favorites)}
        />
        <Button
          label={loading ? "Memuat…" : "Perbarui"}
          disabled={loading || disabled}
          onPress={() => retry(request + 1)}
        />
      </View>
      {failed && (
        <Text style={s.hint}>
          {data ? "Menampilkan katalog terakhir. " : ""}Gagal memperbarui
          katalog. Cek koneksi lalu coba lagi.
        </Text>
      )}
      <TextInput
        style={s.input}
        value={term}
        placeholder="Judul, kategori atau kreator"
        onChangeText={(q) => {
          search(q);
          more(6);
        }}
      />
      <Text style={s.hint}>
        Putar mengunduh satu file untuk pratinjau. Simpan ke Musik saya atau
        Impor perangkat untuk akses offline.
      </Text>
      {!loading && data && !items.length && (
        <Text style={s.hint}>
          {data.items.length === 0
            ? "Belum ada audio yang diterbitkan. Efek bawaan tetap tersedia."
            : "Tidak ada hasil. Coba jenis lain atau hapus filter."}
        </Text>
      )}
      {items.slice(0, limit).map((item) => {
        const saved = files.some(
          (a) => a.type !== "picture" && a.file.catalog?.sha256 === item.sha256,
        );
        return (
          <View key={item.id} style={{ gap: 4 }}>
            <Text style={s.label}>
              {item.name} · {duration(item.duration)}
            </Text>
            <Text style={s.hint}>
              {item.category} · {item.creator} · {item.license} ·{" "}
              {Math.ceil(item.bytes / 1024)} KiB
            </Text>
            <View style={row}>
              <Star id={"catalog-" + item.id} />
              <Button
                label={playing === item.id ? "Stop" : "Putar"}
                disabled={disabled}
                onPress={() => void run(item, "preview")}
              />
              <Button
                label={saved ? "Tersimpan" : "Simpan"}
                disabled={disabled || saved || files.length >= 64}
                onPress={() => void run(item, "save")}
              />
              <Button
                label="Pakai"
                disabled={disabled}
                onPress={() => void run(item, "use")}
              />
            </View>
          </View>
        );
      })}
      {items.length > limit && (
        <Button label="Lainnya" onPress={() => more(limit + 6)} />
      )}
    </>
  );
}
export type ImageInsert = (insert: () => void) => boolean;
export type ImageLoader = () => Promise<PictureAsset | undefined>;
export function ArtLibrary({
  add,
  disabled,
  pause,
}: {
  add: (fn: ImageLoader, apply?: ImageInsert) => void;
  disabled: boolean;
  pause: () => void;
}) {
  const { s } = useAppearance();
  const [open, expand] = useState(false);
  const [tab, choose] = useState("Stiker");
  const [busy, wait] = useState(false);
  const files = useShelf((s) => s.files);
  const [page, go] = useState(0);
  const pictures = files.filter((item) => item.type === "picture");
  const lastPage = Math.max(0, Math.ceil(pictures.length / 6) - 1);
  const current = Math.min(page, lastPage);
  async function save(gif: boolean) {
    wait(true);
    pause();
    try {
      const item = gif ? await renderAsset("gif") : await pickImage();
      if (!item) return;
      try {
        await storeAsset({
          type: "picture",
          file: item,
          name: (gif ? "GIF" : "Gambar") + " " + (files.length + 1),
        });
        go(0);
      } finally {
        imageFile(item.uri).delete();
      }
    } catch {
      error();
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Button
        label={open ? "Tutup aset" : "Aset kreator"}
        icon="sparkles-outline"
        onPress={() => {
          pause();
          expand(!open);
        }}
      />
      {open && (
        <>
          <View style={row}>
            {["Stiker", "Emoji", "GIF", "Aset saya"].map((t) => (
              <Button
                key={t}
                label={t}
                active={tab === t}
                onPress={() => choose(t)}
              />
            ))}
          </View>
          {!canCreate && (
            <Text style={s.hint}>
              Perbarui Ngeklip untuk menambahkan stiker, emoji dan GIF.
            </Text>
          )}
          {(tab === "Emoji" || tab === "Stiker") && (
            <View style={row}>
              {(tab === "Emoji" ? emoji : stickers).map((label) => (
                <Button
                  key={label}
                  label={label}
                  disabled={!canCreate || disabled}
                  onPress={() =>
                    add(() =>
                      renderAsset(tab === "Emoji" ? "emoji" : "sticker", label),
                    )
                  }
                />
              ))}
            </View>
          )}
          {tab === "Stiker" && canCreate && rewardEnabled && (
            <RewardStickers add={add} pause={pause} disabled={disabled} />
          )}
          {tab === "GIF" && (
            <>
              <Text style={s.hint}>
                GIF milikmu · hingga 4 MiB, 1280 piksel per sisi dan 6 detik.
                Animasi disampel hingga 48 frame berulang.
              </Text>
              <Button
                label="Impor GIF"
                disabled={disabled || !canCreate}
                onPress={() => add(() => renderAsset("gif"))}
              />
            </>
          )}
          {(tab === "Stiker" || tab === "GIF") && (
            <OnlineAssets
              key={tab}
              type={tab === "GIF" ? "gif" : "sticker"}
              disabled={disabled || busy}
              add={add}
            />
          )}
          {tab === "Aset saya" && (
            <>
              <Text style={s.hint}>
                Simpan logo, gambar transparan dan GIF untuk proyek lain. Hapus
                di sini untuk membuang salinan pustaka.
              </Text>
              <View style={row}>
                <Button
                  disabled={busy}
                  label="Simpan gambar"
                  onPress={() => save(false)}
                />
                <Button
                  disabled={busy || !canCreate}
                  label="Simpan GIF"
                  onPress={() => save(true)}
                />
              </View>
              {lastPage > 0 && (
                <View style={row}>
                  <Button
                    label="Sebelumnya"
                    disabled={!current}
                    onPress={() => go(current - 1)}
                  />
                  <Text style={s.hint}>
                    {current + 1}/{lastPage + 1}
                  </Text>
                  <Button
                    label="Berikutnya"
                    disabled={current >= lastPage}
                    onPress={() => go(current + 1)}
                  />
                </View>
              )}
              {pictures.slice(current * 6, current * 6 + 6).map(
                (item) =>
                  item.type === "picture" && (
                    <View key={item.file.uri} style={row}>
                      <View
                        style={{ width: 44, height: 44, overflow: "hidden" }}
                      >
                        <Image
                          source={{ uri: previewUri(item) }}
                          contentFit={item.file.sprite ? "fill" : "contain"}
                          style={{
                            width: 44 * (item.file.sprite?.cols ?? 1),
                            height:
                              44 *
                              (item.file.sprite
                                ? Math.ceil(
                                    item.file.sprite.count /
                                      item.file.sprite.cols,
                                  )
                                : 1),
                          }}
                        />
                      </View>
                      <Button
                        label={item.name}
                        disabled={disabled}
                        onPress={() => add(() => clone(item.file))}
                      />
                      <Button
                        label="Hapus"
                        disabled={busy}
                        onPress={() => remove(item)}
                      />
                    </View>
                  ),
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
