import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState, useEffect } from "react";
import { projectSchema } from "../clip";
import type { Project } from "../editor-session";
import {
  listProjects,
  type DurationFilter,
  type SortKey,
} from "../database/projects";

type Row = { id: number; name: string; document: string; updated_at: number };

const subscribers = new Set<() => void>();
export function projectsChanged() {
  for (const refresh of subscribers) refresh();
}
export function useProjects(
  limit: number,
  search = "",
  sort: SortKey = "recent",
  filter: DurationFilter = "all",
) {
  const db = useSQLiteContext();
  const [projects, setProjects] = useState<Project[]>([]);
  const query = JSON.stringify([search, sort, filter]);
  const [resultFor, setResultFor] = useState("");
  const loaded = resultFor === query;
  const [loading, setLoading] = useState(false);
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
      setLoading(true);
      db.getAllAsync<Row>(listProjects(sort, filter), search.trim(), limit + 1)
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
          if (!active) return;
          setProjects([]);
          setError("Gagal membaca proyek.");
        })
        .finally(() => {
          if (active) {
            setResultFor(query);
            setLoading(false);
          }
        });
      return () => {
        active = false;
      };
    }, [db, limit, search, sort, filter, query, revision]),
  );
  return {
    projects: loaded ? projects.slice(0, limit) : [],
    hasMore: loaded && projects.length > limit,
    loaded,
    loading,
    error: loaded ? error : "",
    refresh: () => setRevision((n) => n + 1),
  };
}
