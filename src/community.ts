import type { Preset } from "./presets";
import { z } from "zod";

export const creators = [
  {
    id: "nara",
    name: "Nara Pagi",
    bio: "Catatan perjalanan dan potongan suasana kota.",
    color: "#883756",
  },
  {
    id: "rio",
    name: "Rio Putar",
    bio: "Sorotan permainan dan momen penuh energi.",
    color: "#5743B0",
  },
  {
    id: "sela",
    name: "Studio Sela",
    bio: "Percakapan pendek dan cerita sehari-hari.",
    color: "#11666E",
  },
] as const;
export type CommunityItem = Preset & {
  creator: (typeof creators)[number]["id"];
  category: string;
  likes: number;
  published: number;
};

export const community: CommunityItem[] = [
  {
    id: "kota",
    title: "Lampu Kota",
    creator: "nara",
    category: "Vlog",
    likes: 124,
    published: 4,
    poster: ["#33307C", "#AD375A"],
    style: {
      caption: "Kota setelah hujan",
      position: "Bawah",
      size: 20,
      color: "#FFD057",
    },
  },
  {
    id: "arena",
    title: "Arena",
    creator: "rio",
    category: "Gaming",
    likes: 208,
    published: 2,
    poster: ["#682EC8", "#140F32"],
    style: {
      caption: "RONDE TERAKHIR",
      position: "Tengah",
      size: 24,
      color: "#FFFFFF",
    },
  },
  {
    id: "bincang",
    title: "Ruang Bicara",
    creator: "sela",
    category: "Podcast",
    likes: 96,
    published: 6,
    poster: ["#175957", "#0D2032"],
    style: {
      caption: "Tanya sebentar",
      position: "Bawah",
      size: 16,
      color: "#FFB18F",
    },
  },
  {
    id: "pagi",
    title: "Pagi di Pantai",
    creator: "nara",
    category: "Vlog",
    likes: 76,
    published: 5,
    poster: ["#A34640", "#5A173F"],
    style: {
      caption: "Pukul 06.15",
      position: "Atas",
      size: 20,
      color: "#FFFFFF",
    },
  },
  {
    id: "replay",
    title: "Putar Ulang",
    creator: "rio",
    category: "Gaming",
    likes: 151,
    published: 1,
    poster: ["#304694", "#1C1230"],
    style: {
      caption: "MAIN LAGI?",
      position: "Tengah",
      size: 24,
      color: "#FF76B5",
    },
  },
  {
    id: "jeda",
    title: "Satu Menit",
    creator: "sela",
    category: "Podcast",
    likes: 84,
    published: 3,
    poster: ["#793659", "#20142F"],
    style: {
      caption: "Sebelum kita mulai",
      position: "Atas",
      size: 16,
      color: "#CD9BFF",
    },
  },
];

export const reportReasons = [
  "Spam",
  "Hak cipta",
  "Konten tidak pantas",
  "Lainnya",
] as const;
const knownId = z.string().refine((id) => community.some((t) => t.id === id));
const schema = z.strictObject({
  liked: z.array(knownId),
  downloads: z.array(knownId),
  reports: z.array(
    z.strictObject({ id: knownId, reason: z.enum(reportReasons) }),
  ),
});
export type Activity = z.infer<typeof schema>;
export function readActivity(raw: string | null): Activity {
  try {
    return schema.parse(JSON.parse(raw ?? "{}"));
  } catch {
    return { liked: [], downloads: [], reports: [] };
  }
}
export type Action =
  | { kind: "liked" | "downloads"; id: string }
  | { kind: "report"; id: string; reason: (typeof reportReasons)[number] }
  | { kind: "clearDownloads" };
export function updateActivity(current: Activity, action: Action): Activity {
  if (action.kind === "clearDownloads") return { ...current, downloads: [] };
  const { id, kind } = action;
  if (kind === "report") {
    return schema.parse({
      ...current,
      reports: [
        ...current.reports.filter((r) => r.id !== id),
        { id, reason: action.reason },
      ],
    });
  }
  const ids = current[kind];
  return schema.parse({
    ...current,
    [kind]: ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids],
  });
}

export const filters = ["Populer", "Terbaru", "Disukai"] as const;
export function creatorCollection(id: string, liked: readonly string[]) {
  const items = community.filter((item) => item.creator === id);
  const likes = items.reduce(
    (total, item) => total + item.likes + Number(liked.includes(item.id)),
    0,
  );
  return { items, likes };
}

export function explore(
  query: string,
  filter: (typeof filters)[number],
  liked: string[],
) {
  const term = query.trim().toLowerCase();
  return community
    .filter((item) => {
      const creator = creators.find((c) => c.id === item.creator)!;
      return (
        (filter !== "Disukai" || liked.includes(item.id)) &&
        [
          item.title,
          item.category,
          creator.name,
          creator.id,
          "@" + creator.id,
        ].some((s) => s.toLowerCase().includes(term))
      );
    })
    .sort((a, b) =>
      filter === "Terbaru"
        ? b.published - a.published
        : filter === "Disukai"
          ? liked.indexOf(a.id) - liked.indexOf(b.id)
          : b.likes - a.likes,
    );
}
