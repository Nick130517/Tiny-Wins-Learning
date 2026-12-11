// Tiny Wins Learning brand tokens (from the brand palette in the plan doc).
export const colors = {
  star: '#FCD00A',
  coral: '#F5544C',
  sky: '#239FF8',
  leaf: '#90DB68',
  lilac: '#B27EE7',
  orange: '#F18B0F',
  ink: '#131C44',
  cream: '#FCF5E0',
  white: '#FFFFFF',
  // derived tints
  creamDeep: '#F4E8C6',
  inkSoft: '#4A5175',
  lockGrey: '#C9C3B0',
  space: '#1B2558',
  spaceDeep: '#131C44',
};

export const fonts = {
  // Fredoka: headings and buttons. Andika: anything a child reads (school-style a and g).
  heading: 'Fredoka_600SemiBold',
  headingBold: 'Fredoka_700Bold',
  body: 'Fredoka_500Medium',
  read: 'Andika_400Regular',
  readBold: 'Andika_700Bold',
};

export const radius = { sm: 12, md: 20, lg: 28, pill: 999 };

// Chunky "sticker" outline used on cards and buttons.
export const outline = { borderWidth: 3, borderColor: colors.ink };

// Offset ink shadow, drawn as a separate view so it looks the same on Android and web.
export const SHADOW_OFFSET = 5;

export const alienPalette = [colors.leaf, colors.sky, colors.lilac, colors.orange, colors.coral, colors.star];
