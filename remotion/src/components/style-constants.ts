/**
 * Infographics Show–inspired style constants
 * Used across all YouTube video components for consistent look.
 */

// ─── Color Palette ───────────────────────────────────────────────
export const COLORS = {
  // Backgrounds
  bgDark: '#1B1D2A',     // deep navy — primary dark background
  bgMid: '#2B3A67',      // medium blue — versatile mid-tone
  bgLight: '#F0F2F5',    // light gray — clean/bright scenes
  bgSlate: '#0F1729',    // near-black — intro/outro

  // Accent colors (bold primaries)
  accent: '#FFD700',     // gold/yellow — signature highlight
  info: '#1E90FF',       // dodger blue — data elements, headers
  danger: '#FF4444',     // red — warnings, negative data
  success: '#00C853',    // green — positive indicators, checkmarks
  purple: '#9B59B6',     // purple — secondary data color
  orange: '#FF8C00',     // orange — tertiary accent

  // Text
  textWhite: '#FFFFFF',
  textLight: '#E8EAF0',  // slightly dimmed white
  textMuted: '#8B92A8',  // gray for secondary text
  textDark: '#1B1D2A',   // dark text on light backgrounds

  // Borders & accents
  borderLight: 'rgba(255, 255, 255, 0.12)',
  borderAccent: 'rgba(255, 215, 0, 0.4)',
  shadow: 'rgba(0, 0, 0, 0.5)',
} as const;

// Chart data colors (in order of use)
export const CHART_COLORS = [
  COLORS.accent,   // gold
  COLORS.info,     // blue
  COLORS.success,  // green
  COLORS.danger,   // red
  COLORS.purple,   // purple
  COLORS.orange,   // orange
] as const;

// ─── Typography ──────────────────────────────────────────────────
export const FONTS = {
  heading: 'Montserrat, Arial, sans-serif',
  body: 'Inter, Arial, sans-serif',
} as const;

export const TEXT_SIZES = {
  hero: 96,        // huge stat numbers
  title: 64,       // scene titles
  heading: 48,     // section headings
  subheading: 36,  // sub-sections
  body: 28,        // body text
  caption: 32,     // subtitle captions
  label: 22,       // data labels, small text
} as const;

export const TEXT_WEIGHTS = {
  black: 900,
  extraBold: 800,
  bold: 700,
  semiBold: 600,
  medium: 500,
  regular: 400,
} as const;

// ─── Layout ──────────────────────────────────────────────────────
export const LAYOUT = {
  captionTop: 50,         // caption Y offset from top
  captionMaxWidth: '80%', // max width of caption bar
  sceneContentTop: 140,   // main content area starts below caption
  scenePadding: 60,       // horizontal padding for content
  bottomMargin: 80,       // space at bottom of frame
} as const;

// ─── Animation Defaults ─────────────────────────────────────────
export const SPRING_CONFIG = {
  snappy: { damping: 14, mass: 0.8, stiffness: 180 },
  gentle: { damping: 18, mass: 1.0, stiffness: 120 },
  bouncy: { damping: 10, mass: 0.6, stiffness: 200 },
  pop: { damping: 12, mass: 0.5, stiffness: 260 },
} as const;

export const ANIM = {
  fadeIn: 8,              // frames for standard fade
  slideIn: 15,            // frames for slide entrance
  stagger: 6,             // frames between staggered items
  crossfade: 12,          // frames for scene crossfade
  countUpDuration: 40,    // frames for number count-up
} as const;

// ─── Scene Types ─────────────────────────────────────────────────
export type SceneType =
  | 'character'     // flat character + key text on clean bg
  | 'data'          // full-screen chart/counter hero
  | 'infographic'   // icons + text + connectors
  | 'illustration'  // AI image background
  | 'kinetic-text'; // bold animated text fills screen

// Background for each scene type
export const SCENE_BACKGROUNDS: Record<SceneType, string> = {
  character: COLORS.bgDark,
  data: COLORS.bgMid,
  infographic: COLORS.bgDark,
  illustration: COLORS.bgSlate, // image covers this anyway
  'kinetic-text': COLORS.bgDark,
};
