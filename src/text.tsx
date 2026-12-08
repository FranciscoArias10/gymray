import { createContext, useContext, type ComponentRef, type Ref } from 'react'
import { StyleSheet, Text as RNText, type TextProps } from 'react-native'

/**
 * Caps how much the user's system font size (Android "Tamaño de fuente", iOS Dynamic Type)
 * can enlarge text. Body text still grows noticeably for readability; giant display headings
 * and numbers, which are already large and would break layouts, grow very little.
 */
export function fontScaleCap(fontSize: number): number {
  if (fontSize >= 40) return 1.05
  if (fontSize >= 24) return 1.15
  if (fontSize >= 18) return 1.25
  return 1.35
}

/** Body text max multiplier, for TextInputs and other text outside this wrapper. */
export const INPUT_FONT_SCALE_CAP = 1.3

const InsideText = createContext(false)

/**
 * Drop-in replacement for React Native's Text that respects the user's font size setting
 * within limits that keep the layout intact. Nested Text without its own fontSize inherits
 * its parent's limit.
 */
export function Text({
  maxFontSizeMultiplier,
  style,
  ref,
  ...props
}: TextProps & { ref?: Ref<ComponentRef<typeof RNText>> }) {
  const nested = useContext(InsideText)
  let cap = maxFontSizeMultiplier
  if (cap === undefined) {
    const fontSize = StyleSheet.flatten(style)?.fontSize
    if (fontSize !== undefined) cap = fontScaleCap(fontSize)
    else if (!nested) cap = fontScaleCap(14)
  }

  const el = <RNText ref={ref} style={style} maxFontSizeMultiplier={cap} {...props} />
  return nested ? el : <InsideText.Provider value>{el}</InsideText.Provider>
}
