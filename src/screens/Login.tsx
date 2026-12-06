import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native'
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
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [f, setF] = useState({ name: '', city: '', price: '', email: '', password: '' })
  const [err, setErr] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [recovery, setRecovery] = useState(false)
  const [bgSize, setBgSize] = useState({ w: 0, h: 0 })
  const kbAnim = useRef(new Animated.Value(0)).current
  const price = parseFloat(f.price.replace(',', '.'))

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
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex1}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.root,
            isDesktop ? styles.rootDesktop : styles.rootMobile,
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
                      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
                    </Pressable>
                  )
                })}
              </View>

              <View style={styles.formStack}>
                {mode === 'signup' && (
                  <>
                    <StyledInput
                      placeholder="Nombre del gimnasio"
                      value={f.name}
                      onChangeText={(name) => setF({ ...f, name })}
                    />
                    <View style={styles.twoCol}>
                      <StyledInput
                        containerStyle={styles.flex1}
                        placeholder="Ciudad"
                        value={f.city}
                        onChangeText={(city) => setF({ ...f, city })}
                      />
                      <StyledInput
                        containerStyle={styles.flex1}
                        keyboardType="decimal-pad"
                        placeholder="Entrada $"
                        value={f.price}
                        onChangeText={(nextPrice) => setF({ ...f, price: nextPrice })}
                      />
                    </View>
                  </>
                )}

                <StyledInput
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="Correo"
                  value={f.email}
                  onChangeText={(email) => setF({ ...f, email })}
                />
                <StyledInput
                  secureTextEntry
                  autoCapitalize="none"
                  placeholder="Contraseña"
                  value={f.password}
                  onChangeText={(password) => setF({ ...f, password })}
                  onSubmitEditing={submit}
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
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: colors.bone,
  },
  tabText: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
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
