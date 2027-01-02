import { sweepCovers } from "../covers";
import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState, useEffect, useMemo, useRef } from "react";
import { projectSchema } from "../clip";
import type { Project } from "../editor-session";
import {
  listProjects,
  projectDetail,
  reconcileSummaries,
  type ProjectSummary,
  type DurationFilter,
  type SortKey,
} from "../database/projects";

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
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const pending = useRef<symbol | null>(null);
  const [opening, setOpening] = useState(false);
  const [selectionError, setSelectionError] = useState("");
  const select = useCallback(
    async (item: ProjectSummary, action: (p: Project) => void) => {
      if (pending.current) return;
      const token = Symbol();
      pending.current = token;
      setOpening(true);
      setSelectionError("");
      try {
        const row = await db.getFirstAsync<{ document: string }>(
          projectDetail,
          item.id,
          item.updatedAt,
          item.name,
        );
        if (pending.current !== token) return;
        if (!row) {
          setSelectionError("Proyek berubah. Pilih kembali dari daftar.");
          setRevision((n) => n + 1);
          return;
        }
        const data = projectSchema.parse(JSON.parse(row.document));
        action({
          id: item.id,
          name: item.name,
          updatedAt: item.updatedAt,
          data,
        });
      } catch {
        if (pending.current === token)
          setSelectionError("Proyek belum bisa dibuka. Coba lagi.");
      } finally {
        if (pending.current === token) {
          pending.current = null;
          setOpening(false);
        }
      }
    },
    [db],
  );
  useFocusEffect(
    useCallback(() => {
      setOpening(false);
      setSelectionError("");
      return () => {
        pending.current = null;
      };
    }, [search, sort, filter]),
  );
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
    if (!limit) return;
    const refresh = () => setRevision((n) => n + 1);
    subscribers.add(refresh);
    return () => {
      subscribers.delete(refresh);
    };
  }, [!!limit]);
  useFocusEffect(
    useCallback(() => {
      if (!limit) return;
      let active = true;
      setLoading(true);
      db.getAllAsync<ProjectSummary>(
        listProjects(sort, filter, true),
        search.trim(),
        limit + 1,
      )
        .then((rows) => {
          if (!active) return;
          setProjects((previous) => reconcileSummaries(previous, rows));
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
    select,
    opening,
    selectionError,
    hasMore: loaded && projects.length > limit,
    loaded,
    loading,
    error: loaded ? error : "",
    refresh: () => setRevision((n) => n + 1),
  };
}
