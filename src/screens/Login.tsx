import { LinearGradient } from 'expo-linear-gradient'
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react'
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native'
import { Text } from '../text'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { GymRayLogo } from '../icons'
import { type Gym } from '../store'
import { alpha, colors, fonts, useAccent, useIsDesktop } from '../theme'
import { PrimaryButton, StripeCircle, StyledInput } from '../ui'
import PasswordRecovery from './PasswordRecovery'

const gymBg = require('../assets/gym-bg.png')
const BG_W = 1264
const BG_H = 848

export default function Login({ gym }: { gym: Gym }) {
  const accent = useAccent()
  const isDesktop = useIsDesktop()
  const insets = useSafeAreaInsets()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [f, setF] = useState({ name: '', city: '', price: '', email: '', password: '' })
  const [err, setErr] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [recovery, setRecovery] = useState(false)
  const [bgSize, setBgSize] = useState({ w: 0, h: 0 })
  const [kbExtraPad, setKbExtraPad] = useState(0)
  const kbAnim = useRef(new Animated.Value(0)).current
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const scrollViewportHRef = useRef(0)
  const formYRef = useRef(0)
  const formHRef = useRef(0)
  const focusedRef = useRef(false)
  const activeExtraYRef = useRef(0)
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null)
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null)
  const cityRef = useRef<ComponentRef<typeof TextInput>>(null)
  const priceRef = useRef<ComponentRef<typeof TextInput>>(null)
  const price = parseFloat(f.price.replace(',', '.'))

  const scrollFormIntoView = useCallback(
    (extraY = 0) => {
      if (isDesktop) return
      const vh = scrollViewportHRef.current
      const fy = formYRef.current
      const fh = formHRef.current
      const topSafeMargin = 48
      if (vh > 0 && fh > 0) {
        // Desplaza solo lo necesario para que el botón ENTRAR quede justo encima del teclado,
        // respetando siempre un margen superior amplio para no pegar las pestañas a la barra de estado.
        const neededY = fy + fh + 24 - vh + extraY
        const maxTopY = Math.max(fy - topSafeMargin + extraY, 0)
        const targetY = Math.max(0, Math.min(neededY, maxTopY))
        scrollRef.current?.scrollTo({ y: targetY, animated: true })
      } else {
        scrollRef.current?.scrollTo({ y: Math.max(fy - topSafeMargin, 0), animated: true })
      }
    },
    [isDesktop],
  )

  useEffect(() => {
    if (isDesktop) return

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.visualViewport) {
      const vv = window.visualViewport
      const onViewportResize = () => {
        const diff = Math.max(0, window.innerHeight - vv.height)
        scrollViewportHRef.current = vv.height
        setKbExtraPad(diff > 90 ? diff + 20 : 0)
        if (diff > 90 && focusedRef.current) {
          setTimeout(() => scrollFormIntoView(activeExtraYRef.current), 60)
        }
      }
      vv.addEventListener('resize', onViewportResize)
      return () => vv.removeEventListener('resize', onViewportResize)
    }

    const showSub = Keyboard.addListener('keyboardDidShow', () => {
      setKbExtraPad(20)
      if (focusedRef.current) {
        setTimeout(() => scrollFormIntoView(activeExtraYRef.current), 60)
      }
    })
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKbExtraPad(0)
      scrollRef.current?.scrollTo({ y: 0, animated: true })
    })
    return () => {
      showSub.remove()
      hideSub.remove()
    }
  }, [isDesktop, scrollFormIntoView])

  const handleFieldFocus = (extraY = 0) => {
    focusedRef.current = true
    activeExtraYRef.current = extraY
    setTimeout(() => scrollFormIntoView(extraY), 90)
    setTimeout(() => scrollFormIntoView(extraY), 260)
  }

  const handleFieldBlur = () => {
    focusedRef.current = false
    activeExtraYRef.current = 0
  }

  useEffect(() => {
    let active = true
    let loop: Animated.CompositeAnimation | null = null

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!active || reduced) return
        loop = Animated.loop(
          Animated.sequence([
            Animated.timing(kbAnim, {
              toValue: 1,
              duration: 26000,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(kbAnim, {
              toValue: 0,
              duration: 26000,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
          ]),
        )
        loop.start()
      })
      .catch(() => {})

    return () => {
      active = false
      loop?.stop()
    }
  }, [kbAnim])

  const hasSize = bgSize.w > 0 && bgSize.h > 0
  const coverScale = hasSize ? Math.max(bgSize.w / BG_W, bgSize.h / BG_H) : 1
  const rw = hasSize ? BG_W * coverScale : 400
  const rh = hasSize ? BG_H * coverScale : 400

  const kbScale = kbAnim.interpolate({ inputRange: [0, 1], outputRange: [1.04, 1.16] })
  const kbTranslateX = kbAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -0.025 * rw] })
  const kbTranslateY = kbAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -0.015 * rh] })

  const submit = async () => {
    if (busy) return
    setErr(null)
    setNotice(null)
    if (mode === 'login') {
      setBusy(true)
      setErr(await gym.login(f.email, f.password))
      setBusy(false)
      return
    }
    if (f.name.trim().length < 2) {
      setErr('Escribe el nombre de tu gimnasio.')
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) {
      setErr('Escribe un correo válido.')
      return
    }
    if (f.password.length < 6) {
      setErr('La contraseña debe tener al menos 6 caracteres.')
      return
    }
    if (!(price > 0)) {
      setErr('Escribe un precio de entrada válido.')
      return
    }
    setBusy(true)
    const res = await gym.signup({
      name: f.name.trim(),
      city: f.city.trim(),
      price: Math.round(price * 100) / 100,
      email: f.email.trim(),
      password: f.password,
    })
    setBusy(false)
    setErr(res.error ?? null)
    setNotice(res.notice ?? null)
  }

  return (
    <View style={styles.screenRoot}>
      <View
        pointerEvents="none"
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout
          if (width !== bgSize.w || height !== bgSize.h) {
            setBgSize({ w: width, h: height })
          }
        }}
        style={styles.bgLayer}
      >
        <Animated.Image
          source={gymBg}
          resizeMode={hasSize ? undefined : 'cover'}
          style={[
            styles.bgImageBase,
            hasSize
              ? {
                  width: rw,
                  height: rh,
                  left: (bgSize.w - rw) * 0.7,
                  top: (bgSize.h - rh) * 0.88,
                }
              : styles.bgImageFallback,
            {
              transform: [
                { scale: kbScale },
                { translateX: kbTranslateX },
                { translateY: kbTranslateY },
              ],
            },
          ]}
        />
        <LinearGradient
          start={isDesktop ? { x: 0, y: 0.5 } : { x: 0.5, y: 0 }}
          end={isDesktop ? { x: 1, y: 0.5 } : { x: 0.5, y: 1 }}
          colors={
            isDesktop
              ? ['rgba(13,14,11,0.7)', 'rgba(13,14,11,0.15)', 'rgba(13,14,11,0.3)']
              : ['rgba(13,14,11,0.3)', 'rgba(13,14,11,0.7)', colors.ink]
          }
          locations={[0, 0.5, 1]}
          style={styles.bgGradient}
        />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        keyboardVerticalOffset={Platform.OS === 'android' ? 12 : 0}
        style={styles.flex1}
      >
        <ScrollView
          ref={scrollRef}
          onLayout={(e) => {
            scrollViewportHRef.current = e.nativeEvent.layout.height
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.root,
            isDesktop
              ? styles.rootDesktop
              : [
                  styles.rootMobile,
                  { paddingBottom: Math.max(insets.bottom + 24, 32) + kbExtraPad },
                ],
          ]}
        >
          <View style={isDesktop ? styles.leftColDesktop : styles.heroMobile}>
            <StripeCircle
              size={256}
              color={accent}
              opacity={0.2}
              style={styles.heroStripes}
            />
            <View style={styles.brandRow}>
              <GymRayLogo size={64} />
              <Text style={styles.brandWordmark}>
                GYM<Text style={{ color: accent }}>RAY</Text>
              </Text>
            </View>
            <Text style={[styles.heroTitle, isDesktop && styles.heroTitleDesktop]}>
              {'ADIÓS AL\n'}
              <Text style={{ color: accent }}>CUADERNO</Text>
            </Text>
            <Text style={styles.heroSub}>
              Entradas, membresías y caja de tu gimnasio en un solo lugar.
            </Text>
          </View>

          <View
            onLayout={(e) => {
              formYRef.current = e.nativeEvent.layout.y
              formHRef.current = e.nativeEvent.layout.height
            }}
            style={[
              isDesktop ? styles.rightColDesktop : styles.formMobile,
              isDesktop && Platform.OS === 'web'
                ? ({ backdropFilter: 'blur(4px)' } as unknown as ViewStyle)
                : null,
            ]}
          >
            <View style={[styles.panelWrap, isDesktop && styles.maxWidthMd]}>
              <View style={styles.tabs}>
                {(
                  [
                    ['login', 'Iniciar sesión'],
                    ['signup', 'Crear mi gimnasio'],
                  ] as const
                ).map(([id, label]) => {
                  const active = mode === id
                  return (
                    <Pressable
                      key={id}
                      onPress={() => {
                        setMode(id)
                        setErr(null)
                        setNotice(null)
                      }}
                      style={[styles.tabBtn, active && styles.tabBtnActive]}
                    >
                      <Text
                        style={[styles.tabText, active && styles.tabTextActive]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.6}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>

              <View style={styles.formStack}>
                {mode === 'signup' && (
                  <>
                    <StyledInput
                      placeholder="Nombre del gimnasio"
                      returnKeyType="next"
                      blurOnSubmit={false}
                      value={f.name}
                      onFocus={() => handleFieldFocus(0)}
                      onBlur={handleFieldBlur}
                      onSubmitEditing={() => cityRef.current?.focus()}
                      onChangeText={(name) => setF({ ...f, name })}
                    />
                    <View style={styles.twoCol}>
                      <StyledInput
                        inputRef={cityRef}
                        containerStyle={styles.flex1}
                        placeholder="Ciudad"
                        returnKeyType="next"
                        blurOnSubmit={false}
                        value={f.city}
                        onFocus={() => handleFieldFocus(0)}
                        onBlur={handleFieldBlur}
                        onSubmitEditing={() => priceRef.current?.focus()}
                        onChangeText={(city) => setF({ ...f, city })}
                      />
                      <StyledInput
                        inputRef={priceRef}
                        containerStyle={styles.flex1}
                        keyboardType="decimal-pad"
                        placeholder="Entrada $"
                        returnKeyType="next"
                        blurOnSubmit={false}
                        value={f.price}
                        onFocus={() => handleFieldFocus(0)}
                        onBlur={handleFieldBlur}
                        onSubmitEditing={() => emailRef.current?.focus()}
                        onChangeText={(nextPrice) => setF({ ...f, price: nextPrice })}
                      />
                    </View>
                  </>
                )}

                <StyledInput
                  inputRef={emailRef}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  returnKeyType="next"
                  blurOnSubmit={false}
                  placeholder="Correo"
                  value={f.email}
                  onFocus={() => handleFieldFocus(0)}
                  onBlur={handleFieldBlur}
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  onChangeText={(email) => setF({ ...f, email })}
                />
                <StyledInput
                  inputRef={passwordRef}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="password"
                  returnKeyType="done"
                  placeholder="Contraseña"
                  value={f.password}
                  onFocus={() => handleFieldFocus(mode === 'signup' ? 28 : 0)}
                  onBlur={handleFieldBlur}
                  onSubmitEditing={submit}
                  onChangeText={(password) => setF({ ...f, password })}
                />

                {mode === 'login' && (
                  <Pressable
                    onPress={() => {
                      setRecovery(true)
                      setErr(null)
                      setNotice(null)
                    }}
                    style={styles.forgotBtn}
                  >
                    <Text style={[styles.forgotText, { color: accent }]}>
                      ¿Olvidaste tu contraseña?
                    </Text>
                  </Pressable>
                )}

                {notice && (
                  <View style={[styles.noticeBox, { backgroundColor: alpha(accent, 0.12) }]}>
                    <Text style={[styles.noticeText, { color: accent }]}>{notice}</Text>
                  </View>
                )}

                {err && (
                  <View style={styles.errBox}>
                    <Text style={styles.errText}>{err}</Text>
                  </View>
                )}

                <PrimaryButton disabled={busy} onPress={submit}>
                  {busy
                    ? mode === 'login'
                      ? 'Entrando…'
                      : 'Creando…'
                    : mode === 'login'
                      ? 'Entrar'
                      : 'Empezar 30 días gratis'}
                </PrimaryButton>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {recovery && (
        <PasswordRecovery
          gym={gym}
          onClose={() => setRecovery(false)}
          onDone={(m) => {
            setRecovery(false)
            setMode('login')
            setNotice(m)
          }}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: colors.ink,
    overflow: 'hidden',
    position: 'relative',
  },
  bgLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    backgroundColor: colors.ink,
  },
  bgImageBase: {
    position: 'absolute',
    opacity: 0.95,
  },
  bgImageFallback: {
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  bgGradient: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  flex1: {
    flex: 1,
  },
  root: {
    flexGrow: 1,
  },
  rootMobile: {
    paddingHorizontal: 24,
    paddingTop: 44,
    paddingBottom: 32,
  },
  rootDesktop: {
    flexDirection: 'row',
    minHeight: '100%',
  },
  heroMobile: {
    position: 'relative',
  },
  leftColDesktop: {
    flex: 1,
    justifyContent: 'center',
    overflow: 'hidden',
    paddingHorizontal: 80,
    position: 'relative',
  },
  heroStripes: {
    position: 'absolute',
    right: -64,
    top: -64,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandWordmark: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 36,
    lineHeight: 38,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  heroTitle: {
    marginTop: 24,
    fontFamily: fonts.displayExtraBold,
    fontSize: 54,
    lineHeight: 49,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  heroTitleDesktop: {
    fontSize: 88,
    lineHeight: 79,
  },
  heroSub: {
    marginTop: 12,
    maxWidth: 300,
    fontFamily: fonts.sansRegular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.fog,
  },
  formMobile: {
    marginTop: 28,
  },
  rightColDesktop: {
    flex: 1,
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(13,14,11,0.45)',
    paddingHorizontal: 64,
    paddingVertical: 40,
  },
  panelWrap: {
    width: '100%',
  },
  maxWidthMd: {
    maxWidth: 448,
  },
  tabs: {
    flexDirection: 'row',
    borderRadius: 16,
    backgroundColor: colors.panel,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: {
    backgroundColor: colors.bone,
  },
  tabText: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
    textAlign: 'center',
    color: colors.fog,
  },
  tabTextActive: {
    color: colors.ink,
  },
  formStack: {
    marginTop: 16,
    gap: 12,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 12,
  },
  errBox: {
    borderRadius: 16,
    backgroundColor: alpha(colors.ember, 0.12),
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  errText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.ember,
  },
  noticeBox: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  noticeText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    paddingVertical: 2,
  },
  forgotText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
  },
})
