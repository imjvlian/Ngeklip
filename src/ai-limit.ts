export type LimitInfo = {
  status: string;
  limitKind?: string;
  retrySeconds?: number;
};
const causes: Record<string, string> = {
  daily: "Kuota harian habis.",
  minute: "Batas permintaan per menit tercapai.",
  newAccount: "Penyedia membatasi permintaan akun baru.",
  shared: "Kapasitas bersama penyedia model sedang penuh.",
  byok: "Penyedia membatasi kunci yang terhubung.",
  upstream: "Penyedia model sedang membatasi permintaan.",
  tooLarge:
    "Permintaan melebihi kapasitas token. Perpendek masukan sebelum mencoba lagi.",
  tokens: "Kuota token sementara habis.",
  requests: "Kuota permintaan sementara habis.",
  capacity: "Model sedang sibuk.",
};
export function limitMessage(reply: LimitInfo, stage: string) {
  const kind = reply.limitKind ?? "unknown";
  const reason = Object.hasOwn(causes, kind)
    ? causes[kind]
    : "Penyedia membatasi permintaan tanpa merinci penyebabnya.";
  const delay = reply.retrySeconds;
  const hint =
    kind === "tooLarge"
      ? ""
      : delay && Number.isSafeInteger(delay) && delay > 0 && delay <= 604800
        ? " Tunggu setidaknya " +
          (delay < 60 ? delay + " detik" : Math.ceil(delay / 60) + " menit") +
          " sebelum mencoba lagi."
        : " Coba lagi nanti.";
  return stage + " (429) · " + reason + hint;
}
