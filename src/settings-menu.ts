export const settingsGroups = [
  ["Akun", ["account", "nova"]],
  [
    "Preferensi",
    ["appearance", "preview", "export", "storage", "notifications"],
  ],
  ["Kecerdasan buatan", ["providers", "models", "transfer"]],
  ["Lainnya", ["privacy", "help", "support", "about"]],
] as const;

export const settingsItems = {
  account: ["Akun dan keamanan", "shield-checkmark-outline"],
  nova: ["Langganan Nova", "diamond-outline"],
  appearance: ["Tampilan", "contrast-outline"],
  preview: ["Pratinjau video", "play-circle-outline"],
  export: ["Preferensi ekspor", "cloud-upload-outline"],
  storage: ["Penyimpanan", "folder-outline"],
  notifications: ["Notifikasi", "notifications-outline"],
  providers: ["Penyedia AI", "key-outline"],
  models: ["Model AI", "sparkles-outline"],
  transfer: ["Transfer API key", "swap-horizontal-outline"],
  privacy: ["Privasi dan penggunaan", "lock-closed-outline"],
  help: ["Bantuan", "help-circle-outline"],
  support: ["Dukung lewat Trakteer", "heart"],
  about: ["Tentang Ngeklip", "information-circle-outline"],
} as const;

export type SettingsItem = keyof typeof settingsItems;
export type SettingsPage = Exclude<SettingsItem, "support" | "account">;
export function isSettingsPage(value: unknown): value is SettingsPage {
  return (
    typeof value === "string" &&
    Object.hasOwn(settingsItems, value) &&
    value !== "support" &&
    value !== "account"
  );
}

export function promoStatus(enabled: boolean, allowed: boolean) {
  if (!enabled) return "Promo nonaktif";
  return allowed ? "Promo aktif" : "Diblokir Android";
}
