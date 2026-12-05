import { createContext, useContext } from 'react'
import { useWindowDimensions } from 'react-native'

export const colors = {
  bgOuter: '#070806',
  ink: '#0d0e0b',
  panel: '#171913',
  panel2: '#20231b',
  line: '#272a21',
  fog: '#8d9384',
  bone: '#f1f2ea',
  volt: '#c9f23a',
  ember: '#ff6b4a',
  amber: '#ffc24a',
  sky: '#7dd3fc',
  skyBg: 'rgba(56, 189, 248, 0.15)',
} as const

export const fonts = {
  sansRegular: 'Barlow_400Regular',
  sansMedium: 'Barlow_500Medium',
  sansSemiBold: 'Barlow_600SemiBold',
  sansBold: 'Barlow_700Bold',
  displaySemiBold: 'BarlowCondensed_600SemiBold',
  displayBold: 'BarlowCondensed_700Bold',
  displayExtraBold: 'BarlowCondensed_800ExtraBold',
} as const

/** Converts a 6-digit hex color into an rgba() string with the given opacity. */
export function alpha(hex: string, opacity: number): string {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return hex
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${opacity})`
}

export const AccentContext = createContext<string>(colors.volt)

/** Returns the active brand accent color for the current gym or default theme. */
export function useAccent(): string {
  return useContext(AccentContext)
}

export const DESKTOP_BREAKPOINT = 1024

/** Returns true when the viewport width meets or exceeds the desktop layout breakpoint. */
export function useIsDesktop(): boolean {
  const { width } = useWindowDimensions()
  return width >= DESKTOP_BREAKPOINT
}

/** Normalizes a partial or shorthand hex color (#rgb or #rrggbb) to lowercase #rrggbb, or null if invalid. */
export function normalizeHex(raw: string): string | null {
  const clean = raw.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return (
      '#' +
      clean
        .split('')
        .map((c) => c + c)
        .join('')
        .toLowerCase()
    )
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toLowerCase()}`
  }
  return null
}

/** Converts a hex color (#rrggbb) to HSV components (h: 0..360, s: 0..1, v: 0..1). */
export function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const norm = normalizeHex(hex) ?? colors.volt
  const r = parseInt(norm.slice(1, 3), 16) / 255
  const g = parseInt(norm.slice(3, 5), 16) / 255
  const b = parseInt(norm.slice(5, 7), 16) / 255

  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min

  let h = 0
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60
    else if (max === g) h = ((b - r) / d + 2) * 60
    else h = ((r - g) / d + 4) * 60
  }

  const s = max === 0 ? 0 : d / max
  return { h, s, v: max }
}

/** Converts HSV components (h: 0..360, s: 0..1, v: 0..1) into a lowercase #rrggbb hex string. */
export function hsvToHex(h: number, s: number, v: number): string {
  const hue = ((h % 360) + 360) % 360
  const sat = Math.max(0, Math.min(1, s))
  const val = Math.max(0, Math.min(1, v))

  const c = val * sat
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1))
  const m = val - c

  let r1 = 0
  let g1 = 0
  let b1 = 0
  if (hue < 60) [r1, g1, b1] = [c, x, 0]
  else if (hue < 120) [r1, g1, b1] = [x, c, 0]
  else if (hue < 180) [r1, g1, b1] = [0, c, x]
  else if (hue < 240) [r1, g1, b1] = [0, x, c]
  else if (hue < 300) [r1, g1, b1] = [x, 0, c]
  else [r1, g1, b1] = [c, 0, x]

  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0')
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`
}

/** Returns '#0d0e0b' (dark ink) or '#ffffff' depending on which yields better contrast on the given hex color. */
export function contrastOn(hex: string): string {
  const norm = normalizeHex(hex)
  if (!norm) return colors.ink
  const r = parseInt(norm.slice(1, 3), 16)
  const g = parseInt(norm.slice(3, 5), 16)
  const b = parseInt(norm.slice(5, 7), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.55 ? colors.ink : '#ffffff'
}

