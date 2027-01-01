import { sweepCovers } from "../covers";
import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState, useEffect, useMemo, useRef } from "react";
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
  const previous = useRef<Project[]>([]);
  useEffect(() => {
    if (!limit) return;
    const id = requestIdleCallback(() => {
      try {
        sweepCovers();
      } catch {
        /* cache maintenance is optional */
      }
    });
    return () => cancelIdleCallback(id);
  }, [!!limit]);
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
          const cache = new Map(previous.current.map((p) => [p.id, p]));
          const next = rows.map((row) => {
            const old = cache.get(row.id);
            if (
              old &&
              old.updatedAt === row.updated_at &&
              old.name === row.name
            )
              return old;
            return {
              id: row.id,
              name: row.name,
              updatedAt: row.updated_at,
              data: projectSchema.parse(JSON.parse(row.document)),
            };
          });
          previous.current = next;
          setProjects(next);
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
    projects: useMemo(
      () => (loaded ? projects.slice(0, limit) : []),
      [loaded, projects, limit],
    ),
    hasMore: loaded && projects.length > limit,
    loaded,
    loading,
    error: loaded ? error : "",
    refresh: () => setRevision((n) => n + 1),
  };
}
