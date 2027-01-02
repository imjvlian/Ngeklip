import { z } from "zod";

export const categories = [
  "Gaming",
  "Podcast",
  "Edukasi",
  "Hiburan",
  "Vlog",
  "Lainnya",
] as const;
export const creatorSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, "Isi nama tampilan.")
    .max(40, "Nama maksimal 40 karakter.")
    .regex(/^[^\x00-\x1f\x7f]+$/, "Gunakan satu baris untuk nama."),
  username: z
    .string()
    .trim()
    .transform((value) => value.replace(/^@/, "").toLowerCase())
    .pipe(
      z
        .string()
        .regex(
          /^[a-z0-9_]{3,24}$/,
          "Nama pengguna harus terdiri dari 3–24 huruf a–z, angka atau garis bawah.",
        ),
    ),
  bio: z.string().trim().max(140, "Bio maksimal 140 karakter."),
  category: z.enum(["", ...categories]),
});
export type CreatorProfile = z.infer<typeof creatorSchema>;
export const emptyCreator: CreatorProfile = {
  display_name: "",
  username: "",
  bio: "",
  category: "",
};
export const usernameTaken = "Nama pengguna sudah dipakai. Pilih nama lain.";
export function profileError(error: { code?: string } | null) {
  return error?.code === "23505"
    ? usernameTaken
    : "Profil belum tersimpan. Periksa koneksi lalu coba lagi.";
}

export function usernameCandidate(
  raw: string,
  enabled: boolean,
  current?: string,
) {
  if (!enabled) return { state: "idle" } as const;
  const parsed = creatorSchema.shape.username.safeParse(raw);
  if (!parsed.success)
    return { state: raw.trim() ? "invalid" : "empty" } as const;
  if (parsed.data === current) return { state: "own" } as const;
  return { state: "check", candidate: parsed.data } as const;
}

export type UsernameResult = "available" | "taken" | "offline";
export function scheduleUsernameCheck(
  lookup: (signal: AbortSignal) => Promise<boolean>,
  publish: (result: UsernameResult) => void,
) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  function finish(result: UsernameResult) {
    if (controller.signal.aborted) return;
    clearTimeout(timer);
    controller.abort();
    publish(result);
  }
  timer = setTimeout(async () => {
    timer = setTimeout(() => finish("offline"), 8000);
    try {
      finish((await lookup(controller.signal)) ? "available" : "taken");
    } catch {
      finish("offline");
    }
  }, 450);
  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}
