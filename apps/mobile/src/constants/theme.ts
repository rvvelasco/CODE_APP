/**
 * Colores de la app (claro y oscuro). El acento es provisorio hasta tener la
 * marca del cliente: se cambia acá y se propaga a toda la app.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#1B1B1F',
    background: '#FFFFFF',
    backgroundElement: '#F4F2F3',
    backgroundSelected: '#E8E4E6',
    textSecondary: '#62606A',
    acento: '#A8395F',
    acentoSuave: '#F7E6EC',
    textoSobreAcento: '#FFFFFF',
    exito: '#1E7F4F',
    alerta: '#9A6100',
    error: '#B3261E',
    borde: '#DDD8DB',
  },
  dark: {
    text: '#F4F2F3',
    background: '#111013',
    backgroundElement: '#1E1C20',
    backgroundSelected: '#2B282D',
    textSecondary: '#B3AFB8',
    acento: '#E58BA8',
    acentoSuave: '#3A2230',
    textoSobreAcento: '#1B1B1F',
    exito: '#6FCF97',
    alerta: '#F2C46B',
    error: '#F2B8B5',
    borde: '#3A373C',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radio = 14;
export const MaxContentWidth = 800;
