import type { Portfolio, FontId } from '../../shared/portfolio'

export const FONT_FAMILY: Record<FontId, string> = {
  serif: '"Fraunces", Georgia, serif',
  sans: '"Inter", system-ui, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, monospace',
}

export function fontStack(font: FontId): string {
  return FONT_FAMILY[font]
}

export function readableAccent(accent: string): string {
  return accent
}

export function densityClass(density: Portfolio['theme']['density']): string {
  return density === 'compact' ? 'density-compact' : 'density-comfortable'
}
