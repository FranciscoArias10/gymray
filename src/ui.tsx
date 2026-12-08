import { LinearGradient } from 'expo-linear-gradient'
import { useId, useState, type ComponentRef, type ReactNode, type Ref } from 'react'
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { INPUT_FONT_SCALE_CAP, Text } from './text'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg'
import { BuildingIcon, CashInIcon, CashOutIcon, CloseIcon, CrownIcon, GymRayLogo, TrashIcon } from './icons'
import {
  memberStatus,
  money,
  shortDate,
  timeOf,
  type CashMovement,
  type Client,
  type Entry,
} from './store'
import { alpha, colors, contrastOn, fonts, useAccent, useIsDesktop } from './theme'

/** Renders the signature diagonal-striped circle accent used across hero cards. */
export function StripeCircle({
  size = 192,
  color = colors.ink,
  opacity = 0.25,
  style,
}: {
  size?: number
  color?: string
  opacity?: number
  style?: StyleProp<ViewStyle>
}) {
  const rawId = useId()
  const patternId = `stripe_${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`

  return (
    <View pointerEvents="none" style={[{ width: size, height: size, opacity }, style]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          <Pattern
            id={patternId}
            width={10}
            height={10}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <Rect width={2} height={10} fill={color} />
          </Pattern>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${patternId})`} />
      </Svg>
    </View>
  )
}

/** Bottom-anchored modal sheet on mobile and centered dialog on desktop. */
export function Sheet({
  title,
  onClose,
  scrollEnabled = true,
  children,
}: {
  title: string
  onClose: () => void
  scrollEnabled?: boolean
  children: ReactNode
}) {
  const isDesktop = useIsDesktop()
  const insets = useSafeAreaInsets()

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={[styles.sheetRoot, isDesktop ? styles.sheetRootDesktop : styles.sheetRootMobile]}>
        <Pressable
          accessibilityLabel="Cerrar"
          onPress={onClose}
          style={styles.backdrop}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'web' ? undefined : 'padding'}
          style={isDesktop ? styles.sheetKavDesktop : styles.sheetKavMobile}
        >
          <View
            style={[
              styles.sheetCard,
              isDesktop ? styles.sheetCardDesktop : styles.sheetCardMobile,
            ]}
          >
            {!isDesktop && <View style={styles.dragHandle} />}
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                {title}
              </Text>
              <Pressable
                accessibilityLabel="Cerrar"
                onPress={onClose}
                style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
              >
                <CloseIcon size={16} color={colors.fog} />
              </Pressable>
            </View>
            <ScrollView
              scrollEnabled={scrollEnabled}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.sheetBody,
                { paddingBottom: isDesktop ? 28 : Math.max(insets.bottom + 16, 28) },
              ]}
            >
              {children}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  )
}

/** Renders the gym's custom uploaded photo when set, or falls back to initial, brand logo, or building badge. */
export function GymBadge({
  logo,
  name,
  accent,
  size = 48,
  radius = 16,
  fallback = 'initial',
  style,
}: {
  logo?: string
  name: string
  accent?: string
  size?: number
  radius?: number
  fallback?: 'initial' | 'brand' | 'building'
  style?: StyleProp<ViewStyle>
}) {
  const ctxAccent = useAccent()
  const bg = accent ?? ctxAccent

  if (logo) {
    return (
      <View style={[styles.gymBadgeFrame, { width: size, height: size, borderRadius: radius }, style]}>
        <Image source={{ uri: logo }} style={styles.gymBadgeImg} resizeMode="cover" />
      </View>
    )
  }

  if (fallback === 'brand') {
    return (
      <View style={style}>
        <GymRayLogo size={size} />
      </View>
    )
  }

  return (
    <View
      style={[
        styles.gymBadgeFallback,
        { width: size, height: size, borderRadius: radius, backgroundColor: bg },
        style,
      ]}
    >
      {fallback === 'building' ? (
        <BuildingIcon size={Math.round(size * 0.5)} color={contrastOn(bg)} />
      ) : (
        <Text
          style={[
            styles.gymBadgeInitial,
            { fontSize: Math.round(size * 0.54), color: contrastOn(bg) },
          ]}
        >
          {(name.trim()[0] || 'G').toUpperCase()}
        </Text>
      )}
    </View>
  )
}

/** Circular gradient monogram avatar with optional active member accent ring. */
export function Avatar({
  name,
  size = 44,
  fontSize = 18,
  ring,
  style,
}: {
  name: string
  size?: number
  fontSize?: number
  ring?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const accent = useAccent()
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

  return (
    <LinearGradient
      colors={[colors.panel2, colors.ink]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: ring ? 2 : 1,
          borderColor: ring ? accent : 'rgba(255,255,255,0.1)',
        },
        style,
      ]}
    >
      <Text style={{ fontFamily: fonts.displayBold, fontSize, color: accent }}>{initials}</Text>
    </LinearGradient>
  )
}

/** Styled dark text input matching the design system with dynamic accent focus border. */
export function StyledInput({
  leftIcon,
  containerStyle,
  inputStyle,
  inputRef,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & {
  leftIcon?: ReactNode
  containerStyle?: StyleProp<ViewStyle>
  inputStyle?: StyleProp<TextStyle>
  inputRef?: Ref<ComponentRef<typeof TextInput>>
}) {
  const accent = useAccent()
  const [focused, setFocused] = useState(false)

  return (
    <View
      style={[
        styles.inputBox,
        { borderColor: focused ? accent : 'rgba(255,255,255,0.1)' },
        containerStyle,
      ]}
    >
      {leftIcon && <View style={styles.inputIconLeft}>{leftIcon}</View>}
      <TextInput
        maxFontSizeMultiplier={INPUT_FONT_SCALE_CAP}
        ref={inputRef}
        placeholderTextColor={colors.fog}
        selectionColor={accent}
        onFocus={(e) => {
          setFocused(true)
          onFocus?.(e)
        }}
        onBlur={(e) => {
          setFocused(false)
          onBlur?.(e)
        }}
        style={[
          styles.inputField,
          leftIcon ? { paddingLeft: 0 } : null,
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null,
          inputStyle,
        ]}
        {...props}
      />
    </View>
  )
}

/** Primary display-font action button. */
export function PrimaryButton({
  onPress,
  disabled,
  children,
  icon,
  bgColor,
  textColor = colors.ink,
  style,
}: {
  onPress: () => void
  disabled?: boolean
  children: ReactNode
  icon?: ReactNode
  bgColor?: string
  textColor?: string
  style?: StyleProp<ViewStyle>
}) {
  const accent = useAccent()
  const bg = bgColor ?? accent

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryBtn,
        { backgroundColor: bg },
        disabled && styles.primaryBtnDisabled,
        pressed && !disabled && { transform: [{ scale: 0.98 }] },
        style,
      ]}
    >
      {icon}
      <Text
        style={[styles.primaryBtnText, { color: textColor }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {children}
      </Text>
    </Pressable>
  )
}

/** Pill badge summarizing a client's current membership status. */
export function MemberBadge({ client, compact }: { client: Client; compact?: boolean }) {
  const accent = useAccent()
  const s = memberStatus(client)

  if (s.state === 'none') {
    if (compact) return null
    return (
      <View style={[styles.badge, { backgroundColor: 'rgba(255,255,255,0.06)' }]}>
        <Text style={[styles.badgeText, { color: colors.fog }]}>Sin membresía</Text>
      </View>
    )
  }

  const cfg = {
    active: {
      bg: alpha(accent, 0.15),
      fg: accent,
      label: `${s.plan!.name} · ${s.daysLeft} d`,
    },
    soon: {
      bg: alpha(colors.amber, 0.15),
      fg: colors.amber,
      label: s.daysLeft <= 1 ? 'Vence hoy/mañana' : `Vence en ${s.daysLeft} d`,
    },
    expired: {
      bg: alpha(colors.ember, 0.15),
      fg: colors.ember,
      label: `Venció hace ${-s.daysLeft} d`,
    },
  }[s.state]

  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
      <CrownIcon size={12} color={cfg.fg} />
      <Text style={[styles.badgeText, { color: cfg.fg }]}>{cfg.label}</Text>
    </View>
  )
}

/** Single check-in or membership sale row used in Home and History lists. */
export function EntryRow({
  e,
  onRemove,
  showDate,
}: {
  e: Entry
  onRemove?: () => void
  showDate?: boolean
}) {
  const accent = useAccent()
  const meta = [
    showDate ? shortDate(e.ts) : null,
    timeOf(e.ts),
    e.kind === 'member' ? 'Socio' : e.method === 'efectivo' ? 'Efectivo' : 'Transferencia',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <View style={styles.entryRow}>
      <Avatar name={e.name} size={40} fontSize={17} ring={e.kind === 'sale'} />
      <View style={styles.entryInfo}>
        <Text style={styles.entryName} numberOfLines={1}>
          {e.name}
        </Text>
        <Text style={styles.entryMeta} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      <View style={styles.entryRight}>
        {e.kind === 'member' ? (
          <View style={[styles.includedPill, { backgroundColor: alpha(accent, 0.15) }]}>
            <Text style={[styles.includedText, { color: accent }]}>INCLUIDO</Text>
          </View>
        ) : (
          <View style={styles.entryAmountWrap}>
            <Text style={styles.entryAmount}>{money(e.amount)}</Text>
            {e.kind === 'sale' && !!e.note && (
              <View style={styles.entrySaleNote}>
                <CrownIcon size={11} color={accent} />
                <Text style={[styles.entrySaleText, { color: accent }]}>{e.note}</Text>
              </View>
            )}
          </View>
        )}
      </View>
      {onRemove && (
        <Pressable
          accessibilityLabel="Anular"
          onPress={onRemove}
          style={({ pressed }) => [
            styles.removeBtn,
            pressed && { backgroundColor: alpha(colors.ember, 0.15) },
          ]}
        >
          <TrashIcon size={16} color={colors.fog} />
        </Pressable>
      )}
    </View>
  )
}

/** Single owner cash drawer deposit or withdrawal row used in Home and History lists. */
export function CashMoveRow({
  m,
  onRemove,
  showDate,
}: {
  m: CashMovement
  onRemove?: () => void
  showDate?: boolean
}) {
  const accent = useAccent()
  const isDeposit = m.kind === 'deposit'
  const tone = isDeposit ? accent : colors.amber
  const meta = [
    showDate ? shortDate(m.ts) : null,
    timeOf(m.ts),
    isDeposit ? 'Fondo dejado por dueño' : 'Retiro del dueño',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <View style={styles.entryRow}>
      <View style={[styles.cashMoveBadge, { backgroundColor: alpha(tone, 0.14) }]}>
        {isDeposit ? (
          <CashInIcon size={18} color={tone} />
        ) : (
          <CashOutIcon size={18} color={tone} />
        )}
      </View>
      <View style={styles.entryInfo}>
        <Text style={styles.entryName} numberOfLines={1}>
          {m.note}
        </Text>
        <Text style={styles.entryMeta} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      <View style={styles.entryRight}>
        <View style={styles.entryAmountWrap}>
          <Text style={[styles.entryAmount, { color: tone }]}>
            {isDeposit ? `+${money(m.amount)}` : `-${money(m.amount)}`}
          </Text>
          <Text style={[styles.cashMoveTag, { color: tone }]}>
            {isDeposit ? 'FONDO' : 'RETIRO'}
          </Text>
        </View>
      </View>
      {onRemove && (
        <Pressable
          accessibilityLabel="Anular movimiento"
          onPress={onRemove}
          style={({ pressed }) => [
            styles.removeBtn,
            pressed && { backgroundColor: alpha(colors.ember, 0.15) },
          ]}
        >
          <TrashIcon size={16} color={colors.fog} />
        </Pressable>
      )}
    </View>
  )
}

/** Uppercase section field label. */
export function Label({ children }: { children: string }) {
  return <Text style={styles.fieldLabel}>{children}</Text>
}

const styles = StyleSheet.create({
  sheetRoot: {
    flex: 1,
  },
  sheetRootMobile: {
    justifyContent: 'flex-end',
  },
  sheetRootDesktop: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  sheetKavMobile: {
    width: '100%',
    maxHeight: '90%',
  },
  sheetKavDesktop: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '88%',
  },
  sheetCard: {
    backgroundColor: colors.panel,
    overflow: 'hidden',
  },
  sheetCardMobile: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    maxHeight: '100%',
  },
  sheetCardDesktop: {
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    maxHeight: '100%',
  },
  dragHandle: {
    alignSelf: 'center',
    marginTop: 10,
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 12,
  },
  sheetTitle: {
    flex: 1,
    fontFamily: fonts.displayBold,
    fontSize: 26,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: colors.ink,
  },
  inputIconLeft: {
    paddingLeft: 16,
    paddingRight: 10,
  },
  inputField: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: colors.bone,
    fontFamily: fonts.sansRegular,
    fontSize: 16,
  },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 22,
    paddingVertical: 15,
    paddingHorizontal: 20,
  },
  primaryBtnDisabled: {
    opacity: 0.35,
  },
  primaryBtnText: {
    flexShrink: 1,
    textAlign: 'center',
    fontFamily: fonts.displayBold,
    fontSize: 22,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 11,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  entryInfo: {
    flex: 1,
    minWidth: 0,
  },
  entryName: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
    color: colors.bone,
  },
  entryMeta: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
    marginTop: 2,
  },
  entryRight: {
    alignItems: 'flex-end',
  },
  includedPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  includedText: {
    fontFamily: fonts.sansBold,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  entryAmountWrap: {
    alignItems: 'flex-end',
  },
  entryAmount: {
    fontFamily: fonts.displayBold,
    fontSize: 20,
    lineHeight: 22,
    color: colors.bone,
  },
  entrySaleNote: {
    marginTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  entrySaleText: {
    fontFamily: fonts.sansBold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  removeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashMoveBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashMoveTag: {
    marginTop: 2,
    fontFamily: fonts.sansBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  fieldLabel: {
    marginBottom: 6,
    fontFamily: fonts.sansBold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.fog,
  },
  gymBadgeFrame: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel2,
  },
  gymBadgeImg: {
    width: '100%',
    height: '100%',
  },
  gymBadgeFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  gymBadgeInitial: {
    fontFamily: fonts.displayBold,
  },
})
