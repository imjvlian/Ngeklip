import { requireOptionalNativeModule } from "expo";

// Public Android LevelPlay identifier. No dashboard credentials or ad unit
// requests are needed for the integration suite.
const appKey = "2b4f84e65";
const native = requireOptionalNativeModule<{
  testEnabled: boolean;
  openTestSuite(appKey: string): Promise<void>;
}>("NgeklipAds");

export const adsTestEnabled = native?.testEnabled === true;

let pending: Promise<void> | undefined;

export function openAdsTestSuite(): Promise<void> {
  if (!adsTestEnabled || !native) {
    return Promise.reject(new Error("Pengujian iklan tidak tersedia."));
  }
  pending ??= Promise.resolve()
    .then(() => native.openTestSuite(appKey))
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
