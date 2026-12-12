/** The hosted game uses Vite's relative base. The downloadable edition embeds the
 * same files as local blob URLs so Phaser and SVG can both use them offline. */
export function artUrl(file: string): string {
  const bundled = (globalThis as { scrubArt?: Record<string, string> }).scrubArt;
  return bundled?.[file] ?? `${import.meta.env.BASE_URL}art/${file}`;
}
