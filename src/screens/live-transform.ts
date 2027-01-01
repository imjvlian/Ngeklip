import { createContext } from "react";
import type { ProjectDocument } from "../clip";

// A transient canvas edit should not invalidate the playback document.
export const LiveTransform = createContext<
  Partial<ProjectDocument> | undefined
>(undefined);
