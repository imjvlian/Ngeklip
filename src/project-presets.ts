import { gamingSquad, speakerCall } from "./gaming-squad.ts";
import { demo, initialStyle, projectSchema } from "./clip.ts";
import { inset, centered } from "./video-layers.ts";
import {
  captureProjectEdit,
  projectSlots,
  restoreProjectEdit,
  type ProjectEdit,
} from "./edit-template.ts";
import type { Preset } from "./presets.ts";

export const sampleVideo = { uri: demo, duration: 10000 };
export function previewProject(edit: ProjectEdit) {
  const slots = projectSlots(edit);
  // The preview is silent and uses sample art, never a path from a saved project.
  return restoreProjectEdit(
    { ...edit, mix: undefined },
    {
      videos: Array(slots.videos).fill(sampleVideo),
      pip: Array(slots.pip).fill(sampleVideo),
      images: Array.from({ length: slots.images }, (_, i) => ({
        uri: "image:preview" + i + ".png",
        aspect: 1,
      })),
      tracks: [],
    },
  );
}
function example(gaming: boolean): Preset {
  const end = 4000;
  const style = {
    caption: gaming ? "PLAY OF THE DAY" : "SORE INI",
    size: 20 as const,
    color: "#FFFFFF" as const,
    position: "Bawah" as const,
  };
  const video = { ...sampleVideo, start: 0, end };
  const doc = projectSchema.parse({
    ...initialStyle,
    ...video,
    layers: [
      {
        ...style,
        id: "title",
        start: 0,
        end,
        layerMotion: { enter: { kind: "pop", duration: 400, intensity: 1 } },
      },
      ...(gaming
        ? []
        : [
            {
              ...style,
              id: "tag",
              start: 800,
              end: 3500,
              caption: "NGEKLIP",
              position: "Atas",
              color: "#FF76B5",
              size: 16,
            },
          ]),
    ],
    ...(gaming
      ? {
          pip: [
            {
              ...video,
              offset: 0,
              transform: inset,
              facecam: { left: 0.2, top: 0.2, right: 0.75, bottom: 0.75 },
            },
          ],
        }
      : {
          transform: { ...centered, end: { ...centered, scale: 1.22 } },
          effects: [{ kind: "shake", start: 800, end: 1050, intensity: 0.2 }],
        }),
  });
  return {
    id: gaming ? "gaming-cam" : "senja-motion",
    title: gaming ? "Gaming Facecam" : "Senja Bergerak",
    poster: gaming ? ["#542B91", "#16102A"] : ["#A9395B", "#25102B"],
    style,
    edit: captureProjectEdit(doc, style, "title", true),
  };
}
function squad(auto = false): Preset {
  const style = {
    ...initialStyle,
    caption: auto ? "SQUAD AUTO" : "GAMING SQUAD",
  };
  const doc = gamingSquad(
    projectSchema.parse({
      ...initialStyle,
      ...sampleVideo,
      start: 0,
      end: sampleVideo.duration,
    }),
  );
  return {
    id: auto ? "gaming-squad-auto" : "gaming-squad",
    title: auto ? "Gaming Squad Otomatis" : "Gaming Squad",
    poster: auto ? ["#B8335B", "#43204E"] : ["#942DC8", "#301436"],
    style,
    edit: {
      ...captureProjectEdit(doc, style),
      layout: auto ? "gaming-squad-auto" : "gaming-squad",
    },
  };
}
function callPreset(): Preset {
  const style = {
    ...initialStyle,
    caption: "OBROLAN",
    position: "Tengah" as const,
  };
  const doc = speakerCall(
    projectSchema.parse({
      ...initialStyle,
      ...sampleVideo,
      start: 0,
      end: sampleVideo.duration,
    }),
  );
  return {
    id: "speaker-call",
    title: "Obrolan Discord",
    style,
    poster: ["#793393", "#231B50"],
    edit: { ...captureProjectEdit(doc, style), layout: "speaker-call" },
  };
}
export const projectPresets = [
  example(false),
  example(true),
  callPreset(),
  squad(true),
  squad(),
];
