import { requireOptionalNativeModule } from "expo";
import { createWorkQueue } from "./work-queue";
const native = requireOptionalNativeModule<{
  exportStatus?: () => Promise<{ state: string }>;
}>("NativeVideo");
export const mediaQueue = createWorkQueue(
  async () => (await native?.exportStatus?.())?.state === "running",
);
export const waitingForMedia = "Menunggu pekerjaan sebelumnya selesai…";
