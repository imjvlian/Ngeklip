export const sortLabels = {
  recent: "Terbaru diedit",
  oldest: "Terlama diedit",
  name: "Nama A–Z",
  duration: "Durasi terpanjang",
};
export type SortKey = keyof typeof sortLabels;

export const durationSql = `coalesce(json_extract(document, '$.outputMs'), coalesce((SELECT sum(json_extract(value, '$.end') - json_extract(value, '$.start')) FROM json_each(document, '$.clips')),0) + coalesce(
    (SELECT sum(json_extract(value, '$.end') - json_extract(value, '$.start'))
      FROM json_each(document, '$.segments')),
    json_extract(document, '$.end') - json_extract(document, '$.start')))`;

const orders: Record<SortKey, string> = {
  recent: "updated_at DESC, id DESC",
  oldest: "updated_at ASC, id ASC",
  name: "name COLLATE NOCASE, id DESC",
  duration: durationSql + " DESC, id DESC",
};

export const durationLabels = {
  all: "Semua durasi",
  short: "< 30 detik",
  medium: "30–60 detik",
  long: "> 60 detik",
};
export type DurationFilter = keyof typeof durationLabels;

// Use the final timeline length, including edits, before applying the page limit.
const durationWhere: Record<DurationFilter, string> = {
  all: "",
  short: " AND " + durationSql + " < 30000",
  medium: " AND " + durationSql + " BETWEEN 30000 AND 60000",
  long: " AND " + durationSql + " > 60000",
};

export type ProjectSummary = {
  id: number;
  name: string;
  updatedAt: number;
  uri: string;
  duration: number;
  outputMs: number;
};

// Preserve references for memoized cards without keeping a second list or any edit documents.
export function reconcileSummaries(
  previous: ProjectSummary[],
  rows: ProjectSummary[],
) {
  let unchanged = previous.length === rows.length;
  const next = rows.map((row, i) => {
    const old = previous[i];
    if (
      old &&
      old.id === row.id &&
      old.updatedAt === row.updatedAt &&
      old.name === row.name &&
      old.uri === row.uri &&
      old.duration === row.duration &&
      old.outputMs === row.outputMs
    )
      return old;
    unchanged = false;
    return row;
  });
  return unchanged ? previous : next;
}

const summaryColumns = `id, name, updated_at AS updatedAt,
  json_extract(document, '$.uri') AS uri,
  json_extract(document, '$.duration') AS duration,
  ${durationSql} AS outputMs`;

// Guard against a stale tap after deletion, replacement or a concurrent edit.
export const projectDetail = `SELECT document FROM project_library
  WHERE id = ? AND updated_at = ? AND name = ?`;

export function listProjects(
  sort: SortKey,
  filter: DurationFilter = "all",
  summary = false,
) {
  return `SELECT ${summary ? summaryColumns : "id, name, document, updated_at"} FROM project_library
    WHERE instr(lower(name), lower(?)) > 0${durationWhere[filter]}
    ORDER BY ${orders[sort]} LIMIT ?`;
}

export const renameProject =
  "UPDATE projects SET title = ?, updated_at = ? WHERE id = ?";
export const duplicateProject = `INSERT INTO projects (title, document, updated_at)
  SELECT 'Salinan ' || name, document, ? FROM project_library WHERE id = ?`;
export const deleteProject = "DELETE FROM projects WHERE id = ?";
export const findSource = `SELECT id FROM projects WHERE json_extract(document, '$.uri') = ?1 OR json_extract(document, '$.audio.track.uri') = ?1
 OR EXISTS (SELECT 1 FROM json_each(document, '$.audio.tracks') WHERE json_extract(value, '$.uri') = ?1)
 OR EXISTS (SELECT 1 FROM json_each(document, '$.clips') WHERE json_extract(value, '$.uri') = ?1)
 OR EXISTS (SELECT 1 FROM json_each(document, '$.images') WHERE json_extract(value, '$.uri') = ?1)
 OR EXISTS (SELECT 1 FROM json_each(document, '$.pip') WHERE json_extract(value, '$.uri') = ?1) LIMIT 1`;
