import { accountHash, verify } from "./verify.mjs";
const scenarios = [
  ["Pembelian selesai", "ACTIVE"],
  ["Pulihkan di HP kedua", "ACTIVE", "restore"],
  ["Menunggu pembayaran", "PENDING"],
  ["Masa tenggang", "IN_GRACE_PERIOD"],
  ["Dibatalkan, masih berlaku", "CANCELED"],
  ["Masa aktif habis", "EXPIRED"],
  ["Pembayaran ditangguhkan", "ON_HOLD"],
  ["Dijeda", "PAUSED"],
  ["Akun berbeda", "ACTIVE", "other"],
  ["Paket berbeda", "ACTIVE", "wrong"],
  ["Tanggal sudah lewat", "ACTIVE", "past"],
  ["Konfirmasi gagal", "ACTIVE", "fail"],
];

export async function simulate() {
  return Promise.all(
    scenarios.map(async ([label, state, mode]) => {
      let acknowledgements = 0;
      const now = Date.now();
      const play = {
        get: async () => ({
          testPurchase: {},
          subscriptionState: "SUBSCRIPTION_STATE_" + state,
          acknowledgementState:
            "ACKNOWLEDGEMENT_STATE_" +
            (mode === "restore" ? "ACKNOWLEDGED" : "PENDING"),
          externalAccountIdentifiers: {
            obfuscatedExternalAccountId: accountHash(
              mode === "other" ? "other" : "demo",
            ),
          },
          lineItems: [
            {
              productId: "nova",
              offerDetails: {
                basePlanId: mode === "wrong" ? "annual" : "monthly",
              },
              autoRenewingPlan: { autoRenewEnabled: state !== "CANCELED" },
              expiryTime: new Date(
                now + (mode === "past" ? -1 : 86400000),
              ).toISOString(),
            },
          ],
        }),
        ack: async () => {
          if (mode === "fail") throw Error();
          acknowledgements++;
        },
      };
      try {
        const { plan } = await verify({
          uid: "demo",
          token: "demo",
          product: "nova",
          base: "monthly",
          now,
          play,
          sandbox: true,
        });
        return { label, plan, acknowledgements };
      } catch {
        return { label, plan: "retry", acknowledgements };
      }
    }),
  );
}
if (import.meta.main) console.table(await simulate());
