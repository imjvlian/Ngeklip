import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { savedTemplateSchema } from "../edit-template";
import { listTemplates, getTemplate, personalKey } from "../database/templates";
import type { Preset } from "../presets";

type Row = { id: number; document: string };

export function useMyTemplates(id?: string) {
  const db = useSQLiteContext();
  const [items, setItems] = useState<Preset[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [revision, refresh] = useState(0);
  useFocusEffect(
    useCallback(() => {
      const key = id === undefined ? null : personalKey(id);
      if (id !== undefined && !key) return;
      let active = true;
      const query = key
        ? db.getAllAsync<Row>(getTemplate, key)
        : db.getAllAsync<Row>(listTemplates);
      query
        .then((rows) => {
          if (!active) return;
          const next: Preset[] = [];
          for (const row of rows) {
            try {
              const saved = savedTemplateSchema.parse(JSON.parse(row.document));
              next.push({
                id: "mine-" + row.id,
                title: saved.title,
                style: saved.style,
                edit: saved.version !== 1 ? saved.edit : undefined,
                poster: ["#552389", "#2A1232"],
              });
            } catch {
              // An unsupported document must not hide other saved templates.
              continue;
            }
          }
          setItems(next);
          setError(
            next.length === rows.length
              ? ""
              : "Ada template yang tidak dapat dibaca.",
          );
        })
        .catch(() => {
          if (active) setError("Gagal membaca template pribadi.");
        })
        .finally(() => {
          if (active) setLoaded(true);
        });
      return () => {
        active = false;
      };
    }, [db, id, revision]),
  );
  return { items, loaded, error, refresh: () => refresh((value) => value + 1) };
}
