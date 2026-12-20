export interface MeshPalette {
  id: string;
  label: string;
  base: string;
  highlight: string;
  mid: string;
  deep: string;
}

/** Fixed CodeArena green organic mesh palette for ProfileUserCard split banners. */
export const CODEARENA_GREEN_MESH: MeshPalette = {
  id: 'codearena-green',
  label: 'CodeArena Green',
  base: '#15803D',
  highlight: '#69F591',
  mid: '#10B981',
  deep: '#064E3B',
};

/**
 * Builds a layered CSS radial/linear gradient mesh background string (Zero-Network, 60fps).
 */
export function buildMeshBackground(palette: MeshPalette): string {
  return [
    `radial-gradient(110% 85% at 14% 12%, ${palette.highlight} 0%, transparent 56%)`,
    `radial-gradient(95% 90% at 88% 18%, ${palette.deep} 0%, transparent 60%)`,
    `radial-gradient(100% 80% at 62% 58%, ${palette.mid} 0%, transparent 62%)`,
    `radial-gradient(90% 85% at 18% 92%, ${palette.deep} 0%, transparent 58%)`,
    `linear-gradient(135deg, ${palette.base} 0%, ${palette.mid} 52%, ${palette.deep} 100%)`,
  ].join(', ');
}
