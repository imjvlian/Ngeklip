export const backBehavior = "history";

// Keep initial rendering and the first navigation gesture ahead of speculative work.
export function scheduleProjectTab(prepare: () => void) {
  let idle: number | undefined;
  const timer = setTimeout(() => {
    idle = requestIdleCallback(prepare);
  }, 900);
  return () => {
    clearTimeout(timer);
    if (idle !== undefined) cancelIdleCallback(idle);
  };
}
export const tabs = [
  ["index", "Beranda", "home", "home-outline"],
  ["projects", "Proyek", "folder", "folder-outline"],
  ["templates", "Template", "layers", "layers-outline"],
  ["community", "Komunitas", "people", "people-outline"],
  ["settings", "Pengaturan", "settings", "settings-outline"],
] as const;
