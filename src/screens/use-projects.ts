import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState, useEffect } from "react";
import { projectSchema } from "../clip";
import type { Project } from "../editor-session";
import { listProjects, type SortKey } from "../database/projects";

type Row = { id: number; name: string; document: string; updated_at: number };

const subscribers = new Set<() => void>();
export function projectsChanged() {
  for (const refresh of subscribers) refresh();
}
export function useProjects(
  limit: number,
  search = "",
  sort: SortKey = "recent",
) {
  const db = useSQLiteContext();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const refresh = () => setRevision((n) => n + 1);
    subscribers.add(refresh);
    return () => {
      subscribers.delete(refresh);
    };
  }, []);
  useFocusEffect(
    useCallback(() => {
      if (!limit) return;
      let active = true;
      db.getAllAsync<Row>(listProjects(sort), search.trim(), limit + 1)
        .then((rows) => {
          if (!active) return;
          setProjects(
            rows.map((row) => ({
              id: row.id,
              name: row.name,
              updatedAt: row.updated_at,
              data: projectSchema.parse(JSON.parse(row.document)),
            })),
          );
          setError("");
        })
        .catch(() => {
          if (active) setError("Gagal membaca proyek.");
        })
        .finally(() => {
          if (active) setLoaded(true);
        });
      return () => {
        active = false;
      };
    }, [db, limit, search, sort, revision]),
  );
  return {
    projects: projects.slice(0, limit),
    hasMore: projects.length > limit,
    loaded,
    error,
    refresh: () => setRevision((n) => n + 1),
  };
}
