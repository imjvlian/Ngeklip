import type { ProjectDocument } from "./clip";
import { normalizeTrim } from "./timeline.ts";
import { followFacecamTrim } from "./facecam.ts";

type History = {
  past: ProjectDocument[];
  doc: ProjectDocument;
  future: ProjectDocument[];
};
type Action =
  | { type: "load"; doc: ProjectDocument }
  | { type: "edit"; patch: Partial<ProjectDocument> }
  | { type: "undo" | "redo" };
export function initialHistory(doc: ProjectDocument): History {
  return { past: [], doc, future: [] };
}
export function editorHistory(state: History, event: Action): History {
  const { doc, past, future } = state;
  switch (event.type) {
    case "load":
      return initialHistory(event.doc);
    case "undo":
      return past.length
        ? {
            doc: past[past.length - 1],
            past: past.slice(0, -1),
            future: [doc, ...future],
          }
        : state;
    case "redo":
      return future.length
        ? { doc: future[0], past: [...past, doc], future: future.slice(1) }
        : state;
    case "edit": {
      const patch = normalizeTrim(doc, event.patch);
      return {
        doc: followFacecamTrim(doc, patch),
        past: [...past.slice(-39), doc],
        future: [],
      };
    }
  }
}
