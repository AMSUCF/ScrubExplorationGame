/** The hosted game uses Vite's relative base. The downloadable edition embeds the
 * same files as local blob URLs so Phaser and SVG can both use them offline. */
export function assetUrl(file: string): string {
  const bundled = (globalThis as { scrubAssets?: Record<string, string> }).scrubAssets;
  return bundled?.[file] ?? `${import.meta.env.BASE_URL}${file}`;
}

export function artUrl(file: string): string {
  return assetUrl('art/' + file);
}
