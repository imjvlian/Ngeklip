export const cleanupImports = "DELETE FROM pending_imports WHERE expires<=?";
export const migrations = [
  `CREATE TABLE projects (
    id INTEGER PRIMARY KEY,
    document TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `ALTER TABLE projects ADD COLUMN title TEXT;
   CREATE INDEX projects_recent ON projects(updated_at DESC, id DESC);
   CREATE VIEW project_library AS
   SELECT id, document, updated_at,
     coalesce(title, nullif(trim(json_extract(document, '$.caption')), ''),
       nullif(trim(json_extract(document, '$.fileName')), ''), 'Proyek ' || id) AS name
   FROM projects;`,
  `CREATE TABLE personal_templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    document TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX personal_templates_recent ON personal_templates(updated_at DESC,id DESC);`,
  `CREATE TABLE pending_imports (
    owner TEXT NOT NULL,
    video TEXT NOT NULL,
    expires INTEGER NOT NULL,
    remaining TEXT NOT NULL,
    PRIMARY KEY(owner,video)
  );`,
];

export const saveProject = `INSERT INTO projects(id,document,updated_at)
  VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET
  document=excluded.document, updated_at=excluded.updated_at`;
