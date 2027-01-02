import { requireOptionalNativeModule } from "expo";
import type { ExportAdPort } from "./ad-policy";

// Public Android LevelPlay identifiers. The test suite never requests a unit.
const appKey = "2b4f84e65";
const rewardedUnit = "4n4q0i4a7qqkqvv7";
const interstitialUnit = "fz0fcuzhlti6bva4";
const native = requireOptionalNativeModule<{
  testEnabled: boolean;
  rewardEnabled?: boolean;
  hasUse(owner: string, asset: string): boolean;
  consumeUse(owner: string, asset: string): boolean;
  prepareExportAd(appKey: string, unit: string): Promise<void>;
  finishExportAd(show: boolean): Promise<void>;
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
export const exportAds: ExportAdPort | undefined =
  native?.rewardEnabled === true &&
  !adsTestEnabled &&
  typeof native.prepareExportAd === "function" &&
  typeof native.finishExportAd === "function"
    ? {
        prepare: () => native.prepareExportAd(appKey, interstitialUnit),
        finish: (show) => native.finishExportAd(show),
      }
    : undefined;
export const rewardEnabled =
  !adsTestEnabled &&
  native?.rewardEnabled === true &&
  typeof native.hasUse === "function" &&
  typeof native.consumeUse === "function";

export function hasUse(owner: string, asset: string) {
  return rewardEnabled && native?.hasUse(owner, asset) === true;
}

// No await between the final entitlement check and the document change.
export function applyReward(owner: string, asset: string, insert: () => void) {
  if (!native || !hasUse(owner, asset)) return false;
  insert();
  native.consumeUse(owner, asset);
  return true;
}

export function onUnlock(refresh: () => void) {
  if (!rewardEnabled || !native) return;
  return native.addListener("assetUnlocked", refresh);
}

export async function watchReward(owner: string, asset: string) {
  if (!rewardEnabled || !native) throw Error("Iklan belum tersedia.");
  if (!hasUse(owner, asset)) {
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
