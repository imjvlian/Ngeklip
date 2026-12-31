import type { LocalSelection } from "./vod";
import type { CaptionStyle } from "./presets";
import { createStore } from "zustand/vanilla";
import type { ProjectDocument } from "./clip";

export type Project = {
  id: number;
  name: string;
  updatedAt: number;
  data: ProjectDocument;
};
export type Session = {
  editTemplate?: import("./edit-template").EditTemplate;
  downloaded?: ProjectDocument;
  selection?: LocalSelection;
  startInAI?: boolean;
  uri: string;
  preset?: CaptionStyle;
  project?: Project;
  fileName?: string;
};

// Keep video URLs and caption text out of route parameters and navigation history.
export const editorSession = createStore<{ current: Session | null }>(() => ({
  current: null,
}));
