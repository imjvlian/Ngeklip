import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { projectSchema } from "../clip";
import type { Project } from "../editor-session";
import { listProjects, type SortKey } from "../database/projects";

type Row = { id: number; name: string; document: string; updated_at: number };

export function useProjects(
  limit: number,
  search = "",
  sort: SortKey = "recent",
) {
  const db = useSQLiteContext();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [revision, refresh] = useState(0);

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
    refresh: () => refresh((n) => n + 1),
  };
}
