import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { launchImageLibraryAsync } from "expo-image-picker";
import { imageKey } from "./clip";
import { imports } from "./gallery";

export function imageFile(key: string) {
  return new File(imports(), imageKey.parse(key).slice(6));
}

export async function pickImage() {
  const result = await launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: false,
    quality: 1,
  });
  if (result.canceled) return;
  const { uri, width, height } = result.assets[0];
  const context = ImageManipulator.manipulate(uri);
  try {
    if (Math.max(width, height) > 1280)
      context.resize(width > height ? { width: 1280 } : { height: 1280 });
    const bitmap = await context.renderAsync();
    try {
      if (
        !bitmap.width ||
        !bitmap.height ||
        Math.max(bitmap.width, bitmap.height) > 1280
      )
        throw Error("Ukuran gambar tidak didukung.");
      const png = await bitmap.saveAsync({ format: SaveFormat.PNG });
      const key = imageKey.parse(
        "image:" +
          Date.now() +
          "-" +
          Math.random().toString(36).slice(2) +
          ".png",
      );
      imports().create({ idempotent: true, intermediates: true });
      await new File(png.uri).move(imageFile(key));
      return { uri: key, aspect: bitmap.width / bitmap.height };
    } finally {
      bitmap.release();
    }
  } finally {
    context.release();
  }
}
