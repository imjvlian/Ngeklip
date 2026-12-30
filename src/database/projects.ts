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

export function listProjects(sort: SortKey) {
  return `SELECT id, name, document, updated_at FROM project_library
    WHERE instr(lower(name), lower(?)) > 0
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
