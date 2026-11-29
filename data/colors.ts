export const COLOR_HEX_MAP: Record<string, string> = {
  black: '#111827',
  'deep black': '#0a0a0a',
  'solid black': '#000000',
  white: '#FFFFFF',
  tan: '#D29054',
  brown: '#633B18',
  navy: '#1E3A8A',
  'navy blue': '#1E3A8A',
  blue: '#2563EB',
  'sky blue': '#38BDF8',
  teal: '#0D9488',
  olive: '#556B2F',
  grey: '#6B7280',
  gray: '#6B7280',
  'slate grey': '#64748B',
  'slate gray': '#64748B',
  'charcoal grey': '#374151',
  'charcoal gray': '#374151',
  maroon: '#800000',
  pink: '#EC4899',
  'pastel pink': '#F9A8D4',
  'dusty rose': '#FDA4AF',
  mauve: '#C084FC',
  plum: '#581C87',
  purple: '#7E22CE',
  lilac: '#C4B5FD',
  lavender: '#E9D5FF',
  red: '#DC2626',
  'red & navy': '#B91C1C',
  'yellow & blue': '#FBBF24',
  'fluorescent yellow': '#EAB308',
  camel: '#C19A6B',
  coffee: '#4A2E18',
  peach: '#FDBA74',
  rust: '#B45309',
  silver: '#D1D5DB',
  green: '#16A34A',
  neutral: '#E5E7EB',
  beige: '#E8DCCA',
  orange: '#F97316',
  yellow: '#EAB308',
  gold: '#D97706',
  cream: '#FFFDD0',
};

export interface SavedColor {
  name: string;
  hex: string;
}

export const DEFAULT_SAVED_COLORS: SavedColor[] = [
  { name: 'Black', hex: '#111827' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Navy', hex: '#1E3A8A' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Sky Blue', hex: '#38BDF8' },
  { name: 'Tan', hex: '#D29054' },
  { name: 'Brown', hex: '#633B18' },
  { name: 'Olive', hex: '#556B2F' },
  { name: 'Grey', hex: '#6B7280' },
  { name: 'Maroon', hex: '#800000' },
  { name: 'Red', hex: '#DC2626' },
  { name: 'Pink', hex: '#EC4899' },
  { name: 'Green', hex: '#16A34A' },
  { name: 'Yellow', hex: '#EAB308' },
  { name: 'Orange', hex: '#F97316' },
  { name: 'Purple', hex: '#7E22CE' },
  { name: 'Beige', hex: '#E8DCCA' },
  { name: 'Cream', hex: '#FFFDD0' },
];

const CUSTOM_COLOR_HEX_MAP: Record<string, string> = {};

export function registerCustomColors(colors: SavedColor[]) {
  if (!Array.isArray(colors)) return;
  colors.forEach((c) => {
    if (c?.name && c?.hex) {
      CUSTOM_COLOR_HEX_MAP[c.name.trim().toLowerCase()] = c.hex.trim();
    }
  });
}

export function getColorHex(name: string, customHex?: string): string {
  if (customHex && /^#[0-9a-fA-F]{3,8}$/.test(customHex.trim())) {
    return customHex.trim();
  }
  if (!name) return '#4B5563';
  const clean = name.trim().toLowerCase();
  return CUSTOM_COLOR_HEX_MAP[clean] || COLOR_HEX_MAP[clean] || '#4B5563';
}

export function getColorStyle(name: string, customHex?: string): React.CSSProperties {
  if (customHex && /^#[0-9a-fA-F]{3,8}$/.test(customHex.trim())) {
    return { backgroundColor: customHex.trim() };
  }
  if (!name) return { backgroundColor: '#4B5563' };
  const clean = name.trim().toLowerCase();
  if (CUSTOM_COLOR_HEX_MAP[clean]) {
    return { backgroundColor: CUSTOM_COLOR_HEX_MAP[clean] };
  }
  if (clean === 'red & navy') {
    return { background: 'linear-gradient(135deg, #DC2626 50%, #1E3A8A 50%)' };
  }
  if (clean === 'yellow & blue') {
    return { background: 'linear-gradient(135deg, #FBBF24 50%, #2563EB 50%)' };
  }
  return { backgroundColor: COLOR_HEX_MAP[clean] || '#4B5563' };
}
