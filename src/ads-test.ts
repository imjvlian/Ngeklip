import { requireOptionalNativeModule } from "expo";

// Public Android LevelPlay identifiers. The test suite never requests a unit.
const appKey = "2b4f84e65";
const rewardedUnit = "4n4q0i4a7qqkqvv7";
const native = requireOptionalNativeModule<{
  testEnabled: boolean;
  rewardEnabled?: boolean;
  remainingMs(owner: string, asset: string): number;
  watchReward(
    appKey: string,
    unit: string,
    owner: string,
    asset: string,
  ): Promise<void>;
  addListener(event: "assetUnlocked", callback: () => void): { remove(): void };
  openTestSuite(appKey: string): Promise<void>;
}>("NgeklipAds");

export const adsTestEnabled = native?.testEnabled === true;
export const rewardEnabled = !adsTestEnabled && native?.rewardEnabled === true;

export function remainingMs(owner: string, asset: string) {
  return rewardEnabled && native ? native.remainingMs(owner, asset) : 0;
}

export function onUnlock(refresh: () => void) {
  if (!rewardEnabled || !native) return;
  return native.addListener("assetUnlocked", refresh);
}

export async function watchReward(owner: string, asset: string) {
  if (!rewardEnabled || !native) throw Error("Iklan belum tersedia.");
  if (!remainingMs(owner, asset)) {
    await native.watchReward(appKey, rewardedUnit, owner, asset);
  }
}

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
