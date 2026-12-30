import { outputDuration } from "../video-layers";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { projectSchema, type ProjectDocument } from "../clip";
import { saveProject } from "../database/migrations";

export function useProjectSave(
  id: number | undefined,
  doc: ProjectDocument,
  enabled: boolean,
) {
  const db = useSQLiteContext();
  const row = useRef(id);
  const [saved, setSaved] = useState<ProjectDocument>();
  const [writing, setWriting] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);
  const persist = useCallback(async () => {
    if (pending.current) return false;
    pending.current = true;
    setWriting(true);
    try {
      const json = JSON.stringify({
        ...projectSchema.parse(doc),
        outputMs: outputDuration(doc),
      });
      const result = await db.runAsync(
        saveProject,
        row.current ?? null,
        json,
        Date.now(),
      );
      row.current ??= result.lastInsertRowId;
      setSaved(doc);
      setFailed(false);
      return true;
    } catch {
      setFailed(true);
      return false;
    } finally {
      pending.current = false;
      setWriting(false);
    }
  }, [db, doc]);
  useEffect(() => {
    if (!enabled || saved === doc || writing || failed) return;
    const timer = setTimeout(() => void persist(), 1200);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") void persist();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [enabled, doc, saved, writing, failed, persist]);
  return {
    persist,
    pending,
    writing,
    failed,
    saved: saved === doc,
    hasProject: row.current !== undefined,
  };
}
