import { requireOptionalNativeModule } from "expo";
import { create } from "zustand";

type Action = "buy" | "price" | "restore";
type Result =
  | { status: "price"; price: string }
  | { status: "verify"; tokens: string[] }
  | { status: "busy" | "cancel" | "empty" | "pending" | "error" };
const billing = requireOptionalNativeModule<{
  available: boolean;
  request: (
    action: Action,
    product: string,
    base: string,
    uid: string,
    price: string,
  ) => Promise<Result>;
}>("NgeklipNova");
const endpoint = process.env.EXPO_PUBLIC_NOVA_VERIFY_URL;
const product = process.env.EXPO_PUBLIC_NOVA_PRODUCT;
const base = process.env.EXPO_PUBLIC_NOVA_BASE;
export const novaEnabled = !!(
  billing?.available &&
  endpoint &&
  /^https:\/\/[a-z0-9.-]+\/nova\/verify$/.test(endpoint) &&
  product &&
  base
);
export const useNova = create<{
  busy: boolean;
  price: string;
  message: string;
}>(() => ({ busy: false, price: "", message: "" }));
let session:
  | {
      uid: string;
      bearer: () => Promise<string>;
      apply: (active: boolean) => void;
    }
  | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;

export function novaSession(next: typeof session) {
  if (!novaEnabled || session?.uid === next?.uid) return;
  session = next;
  clearTimeout(expiry);
  useNova.setState({ busy: false, price: "", message: "" });
  if (next)
    setTimeout(() => {
      if (next === session) void novaRequest("restore", true);
    }, 0);
}

export async function novaRequest(action: Action, silent = false) {
  const owner = session;
  const { price, busy } = useNova.getState();
  if (
    !novaEnabled ||
    !billing ||
    !owner ||
    busy ||
    !product ||
    !base ||
    !endpoint ||
    (action === "buy" && !price)
  )
    return;
  useNova.setState({ busy: true, message: "" });
  const message = (text: string) => {
    if (owner === session && !silent) useNova.setState({ message: text });
  };
  function apply(until: number) {
    if (!owner || owner !== session) return;
    clearTimeout(expiry);
    const remaining = until - Date.now();
    owner.apply(remaining > 0);
    if (remaining > 0)
      expiry = setTimeout(() => apply(until), Math.min(remaining, 2147483647));
  }
  try {
    const result = await billing.request(
      action,
      product,
      base,
      owner.uid,
      price,
    );
    if (owner !== session) return;
    switch (result.status) {
      case "price":
        useNova.setState({ price: result.price });
        return;
      case "cancel":
        return message("Pembelian dibatalkan.");
      case "pending":
        return message("Pembayaran masih diproses oleh Google Play.");
      case "empty":
        apply(0);
        return message("Tidak ada langganan aktif di akun Google Play ini.");
      case "verify": {
        const bearer = await owner.bearer();
        for (const token of result.tokens) {
          if (owner !== session) return;
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 25000);
          try {
            const response = await fetch(endpoint, {
              method: "POST",
              headers: {
                Authorization: "Bearer " + bearer,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ token }),
              signal: controller.signal,
              redirect: "error",
            });
            if (!response.ok) throw Error();
            const data = await response.json();
            if (
              data.plan === "nova" &&
              Number.isSafeInteger(data.expires) &&
              data.expires > Date.now()
            ) {
              apply(data.expires);
              return message("Nova sudah aktif.");
            }
            if (data.plan !== "clipper") throw Error();
          } finally {
            clearTimeout(timer);
          }
        }
        apply(0);
        return message("Langganan belum aktif untuk akun Ngeklip ini.");
      }
      default:
        throw Error();
    }
  } catch {
    if (action === "buy" && owner === session) useNova.setState({ price: "" });
    message(
      "Google Play belum dapat dikonfirmasi. Jika sudah membayar, pilih Pulihkan pembelian.",
    );
  } finally {
    if (owner === session) useNova.setState({ busy: false });
  }
}
