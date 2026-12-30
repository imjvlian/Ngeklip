export const createTemplate =
  "INSERT INTO personal_templates(document,updated_at) VALUES (?,?)";
export const editTemplate =
  "UPDATE personal_templates SET document=?, updated_at=? WHERE id=?";
export const removeTemplate = "DELETE FROM personal_templates WHERE id=?";
export const listTemplates =
  "SELECT id,document FROM personal_templates ORDER BY updated_at DESC,id DESC";
export const getTemplate =
  "SELECT id,document FROM personal_templates WHERE id=?";

export function personalKey(id: string) {
  if (!/^mine-[1-9][0-9]*$/.test(id)) return null;
  const key = Number(id.slice(5));
  return Number.isSafeInteger(key) ? key : null;
}
