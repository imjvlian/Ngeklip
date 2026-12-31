/** Dimensions in dp. Leave the next card in view to suggest horizontal scrolling. */
export function homeLayout(width: number, fontScale: number) {
  const compact = width < 390;
  const gutter = compact ? 16 : 20;
  const gap = compact ? 12 : 16;
  const railGap = 12;
  const content = width - gutter * 2;
  const largeText = fontScale >= 1.2;
  const peek = largeText ? 12 : 24;
  const cardWidth = Math.min(largeText ? 372 : 336, content - peek - railGap);
  const templateWidth = Math.min(
    largeText ? 184 : 158,
    Math.max(
      largeText ? 148 : 120,
      Math.floor((content - peek - railGap * 2) / 2),
    ),
  );
  return { gutter, gap, railGap, cardWidth, templateWidth, radius: 18 };
}
