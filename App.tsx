import {
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
  Barlow_700Bold,
} from '@expo-google-fonts/barlow'
import {
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
  BarlowCondensed_800ExtraBold,
} from '@expo-google-fonts/barlow-condensed'
import { useFonts } from 'expo-font'
import { StatusBar } from 'expo-status-bar'
import * as Updates from 'expo-updates'
import { useEffect, useRef, useState } from 'react'
import { Animated, AppState, Platform, Pressable, StyleSheet, View } from 'react-native'
import { Text } from './src/text'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  ClockIcon,
  GymRayLogo,
  HomeIcon,
  LogOutIcon,
  PlusIcon,
  SettingsIcon,
  UsersIcon,
  type IconProps,
} from './src/icons'
import Account, { SuspendedScreen } from './src/screens/Account'
import Admin from './src/screens/Admin'
import CashMove from './src/screens/CashMove'
import CheckIn from './src/screens/CheckIn'
import Clients from './src/screens/Clients'
import CloseCash from './src/screens/CloseCash'
import History from './src/screens/History'
import Home from './src/screens/Home'
import Login from './src/screens/Login'
import OpenCash from './src/screens/OpenCash'
import { ACCENTS, billingStatus, useGym, type CashMoveKind, type Gym } from './src/store'
import { AccentContext, alpha, colors, fonts, useAccent, useIsDesktop } from './src/theme'
import { GymBadge } from './src/ui'

type Tab = 'home' | 'clients' | 'history' | 'account'

const tabs: { id: Tab; label: string; Icon: (p: IconProps) => React.JSX.Element }[] = [
  { id: 'home', label: 'Hoy', Icon: HomeIcon },
  { id: 'clients', label: 'Clientes', Icon: UsersIcon },
  { id: 'history', label: 'Historial', Icon: ClockIcon },
  { id: 'account', label: 'Cuenta', Icon: SettingsIcon },
]

function Sidebar({
  gym,
  tab,
  setTab,
  visibleTabs,
  onCheckIn,
  readOnly,
  isReceptionist,
  userLabel,
}: {
  gym: Gym
  tab: Tab
  setTab: (t: Tab) => void
  visibleTabs: typeof tabs
  onCheckIn: () => void
  readOnly: boolean
  isReceptionist: boolean
  userLabel?: string
}) {
  const accent = useAccent()

  return (
    <View style={styles.sidebar}>
      <View style={styles.sidebarBrand}>
        <GymBadge
          logo={gym.logo}
          name={gym.name}
          accent={accent}
          size={44}
          radius={14}
          fallback="brand"
        />
        <View style={styles.sidebarBrandText}>
          <Text style={styles.sidebarGymName} numberOfLines={1}>
            {gym.name}
          </Text>
          <Text style={styles.sidebarCity} numberOfLines={1}>
            {gym.city || 'GymRay'}
          </Text>
        </View>
      </View>

      <Pressable
        onPress={onCheckIn}
        style={({ pressed }) => [
          styles.sidebarCta,
          readOnly ? styles.sidebarCtaReadOnly : { backgroundColor: accent },
          pressed && { transform: [{ scale: 0.98 }] },
        ]}
      >
        <PlusIcon size={20} color={readOnly ? colors.fog : colors.ink} />
        <Text
          style={[
            styles.sidebarCtaText,
            { color: readOnly ? colors.fog : colors.ink },
          ]}
        >
          {readOnly ? 'Solo lectura' : 'Registrar entrada'}
        </Text>
      </Pressable>

      <View style={styles.sidebarNav}>
        {visibleTabs.map(({ id, label, Icon }) => {
          const active = tab === id
          return (
            <Pressable
              key={id}
              onPress={() => setTab(id)}
              style={({ pressed }) => [
                styles.sidebarNavItem,
                active && styles.sidebarNavItemActive,
                !active && pressed && { backgroundColor: 'rgba(255,255,255,0.05)' },
              ]}
            >
              <Icon size={20} color={active ? accent : colors.fog} />
              <Text
                style={[
                  styles.sidebarNavLabel,
                  { color: active ? colors.bone : colors.fog },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      <View style={styles.sidebarFooter}>
        <View style={styles.sidebarBrandFoot}>
          <GymRayLogo size={24} />
          <Text style={styles.sidebarWordmark}>
            GYM<Text style={{ color: accent }}>RAY</Text>
          </Text>
        </View>
        {isReceptionist && !!userLabel && (
          <View style={[styles.roleChip, { backgroundColor: alpha(accent, 0.14) }]}>
            <Text style={[styles.roleChipText, { color: accent }]} numberOfLines={1}>
              Recepcionista · {userLabel}
            </Text>
          </View>
        )}
        <Pressable
          onPress={gym.logout}
          style={({ pressed }) => [
            styles.sidebarLogoutBtn,
            pressed && { opacity: 0.78, transform: [{ scale: 0.98 }] },
          ]}
        >
          <LogOutIcon size={18} color={colors.bone} />
          <Text style={styles.sidebarLogoutText}>Cerrar sesión</Text>
        </Pressable>
      </View>
    </View>
  )
}

function ToastPill({ message, isDesktop }: { message: string; isDesktop: boolean }) {
  const accent = useAccent()
  const insets = useSafeAreaInsets()
  const anim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    anim.setValue(0)
    Animated.timing(anim, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start()
  }, [message, anim])

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  })
  const scale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1],
  })

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.toast,
        isDesktop ? styles.toastDesktop : styles.toastMobile,
        {
          top: Math.max(insets.top + 12, 20),
          backgroundColor: accent,
          opacity: anim,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      <Text style={styles.toastText}>{message}</Text>
    </Animated.View>
  )
}

function AppShell() {
  const [fontsLoaded, fontError] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
  })
  const gym = useGym()
  const isDesktop = useIsDesktop()
  const insets = useSafeAreaInsets()

  const [tab, setTab] = useState<Tab>('home')
  const [checkIn, setCheckIn] = useState<{ clientId?: string; startNew?: boolean } | null>(null)
  const [closing, setClosing] = useState(false)
  const [opening, setOpening] = useState(false)
  const [cashMove, setCashMove] = useState<CashMoveKind | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])

  // Descarga y aplica actualizaciones OTA (EAS Update) automáticamente en el APK instalado.
  useEffect(() => {
    if (Platform.OS === 'web' || __DEV__ || !Updates.isEnabled) return
    let checking = false
    let lastCheck = 0

    const syncUpdate = async () => {
      const now = Date.now()
      if (checking || now - lastCheck < 60_000) return
      checking = true
      lastCheck = now
      try {
        const res = await Updates.checkForUpdateAsync()
        if (res.isAvailable) {
          const fetched = await Updates.fetchUpdateAsync()
          if (fetched.isNew) {
            await Updates.reloadAsync()
          }
        }
      } catch {
        // Ignorado en Expo Go o sin red; la app sigue funcionando con la versión instalada.
      } finally {
        checking = false
      }
    }

    void syncUpdate()
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncUpdate()
    })
    return () => sub.remove()
  }, [])

  // Al cambiar de cuenta se vuelve a la pantalla inicial.
  const sessionKey = !gym.session
    ? 'none'
    : gym.session.role === 'admin'
      ? 'admin'
      : gym.session.role === 'receptionist'
        ? `r:${gym.session.gymId}:${gym.session.staffId}`
        : gym.session.gymId
  useEffect(() => {
    setTab('home')
    setCheckIn(null)
    setClosing(false)
    setOpening(false)
    setCashMove(null)
  }, [sessionKey])

  if ((!fontsLoaded && !fontError) || !gym.hydrated) {
    return <View style={styles.loadingScreen} />
  }

  const role = gym.session?.role
  const isGymUser = role === 'gym' || role === 'receptionist'
  const isReceptionist = role === 'receptionist'
  const access = isGymUser ? billingStatus(gym).access : 'full'
  const suspended = access === 'blocked'
  const readOnly = access === 'readonly'
  const accent = isGymUser ? gym.accent : ACCENTS[0]
  const visibleTabs = isReceptionist
    ? tabs.filter((t) => t.id === 'home' || t.id === 'clients')
    : tabs
  const safeTab: Tab = isReceptionist && tab !== 'home' && tab !== 'clients' ? 'home' : tab

  const guarded = (open: { clientId?: string; startNew?: boolean }) => {
    if (readOnly) {
      setToast('Solo lectura: comunícate con el administrador para reactivar tu servicio.')
    } else {
      setCheckIn(open)
    }
  }

  let body: React.ReactNode
  if (!gym.session) {
    body = (
      <View style={styles.mainPane}>
        <Login gym={gym} />
      </View>
    )
  } else if (role === 'admin') {
    body = (
      <View style={styles.mainPane}>
        <Admin gym={gym} onToast={setToast} />
      </View>
    )
  } else if (suspended) {
    body = (
      <View style={styles.mainPane}>
        <SuspendedScreen gym={gym} />
      </View>
    )
  } else {
    body = (
      <>
        {isDesktop && (
          <Sidebar
            gym={gym}
            tab={safeTab}
            setTab={setTab}
            visibleTabs={visibleTabs}
            onCheckIn={() => guarded({})}
            readOnly={readOnly}
            isReceptionist={isReceptionist}
            userLabel={gym.currentStaff?.name}
          />
        )}

        <View style={styles.mainPane}>
          {safeTab === 'home' && (
            <Home
              gym={gym}
              isReceptionist={isReceptionist}
              onCheckIn={() => guarded({})}
              onClose={() => setClosing(true)}
              onPick={(id) => guarded({ clientId: id })}
              onSwitch={isReceptionist ? undefined : () => setTab('account')}
              onCashMove={isReceptionist ? undefined : (kind) => setCashMove(kind)}
              onOpenCash={isReceptionist ? undefined : () => setOpening(true)}
              onToast={setToast}
              readOnly={readOnly}
            />
          )}
          {safeTab === 'clients' && (
            <Clients
              gym={gym}
              onPick={(id) => guarded({ clientId: id })}
              onNew={() => guarded({ startNew: true })}
            />
          )}
          {!isReceptionist && safeTab === 'history' && <History gym={gym} />}
          {!isReceptionist && safeTab === 'account' && <Account gym={gym} onToast={setToast} />}
        </View>

        {!isDesktop && (
          <View
            style={[
              styles.bottomNavWrap,
              { marginBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            <View style={styles.bottomNav}>
              {visibleTabs.map(({ id, label, Icon }) => {
                const active = safeTab === id
                return (
                  <Pressable
                    key={id}
                    onPress={() => setTab(id)}
                    style={[
                      styles.bottomTab,
                      active && { backgroundColor: accent },
                    ]}
                  >
                    <Icon size={22} color={active ? colors.ink : colors.fog} />
                    <Text
                      style={[
                        styles.bottomTabLabel,
                        { color: active ? colors.ink : colors.fog },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>
        )}

        {checkIn && (
          <CheckIn
            key={gym.id}
            gym={gym}
            initialClientId={checkIn.clientId}
            startNew={checkIn.startNew}
            onClose={() => setCheckIn(null)}
            onDone={(m) => {
              setCheckIn(null)
              setToast(m)
              if (!checkIn.clientId && !checkIn.startNew) setTab('home')
            }}
          />
        )}

        {closing && (
          <CloseCash
            key={gym.id}
            gym={gym}
            onClose={() => setClosing(false)}
            onDone={(m) => {
              setClosing(false)
              setToast(m)
            }}
            onOpenCash={() => {
              setClosing(false)
              setOpening(true)
            }}
          />
        )}

        {opening && (
          <OpenCash
            key={gym.id}
            gym={gym}
            onClose={() => setOpening(false)}
            onDone={(m) => {
              setOpening(false)
              setToast(m)
            }}
          />
        )}

        {!isReceptionist && cashMove && (
          <CashMove
            key={`${gym.id}-${cashMove}`}
            gym={gym}
            initialKind={cashMove}
            onClose={() => setCashMove(null)}
            onDone={(m) => {
              setCashMove(null)
              setToast(m)
            }}
          />
        )}
      </>
    )
  }

  return (
    <AccentContext.Provider value={accent}>
      <View
        style={[
          styles.shell,
          { paddingTop: insets.top },
          isDesktop && isGymUser && !suspended && styles.shellRow,
        ]}
      >
        {body}
        {toast && <ToastPill message={toast} isDesktop={isDesktop} />}
      </View>
    </AccentContext.Provider>
  )
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AppShell />
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  shell: {
    flex: 1,
    backgroundColor: colors.ink,
    position: 'relative',
  },
  shellRow: {
    flexDirection: 'row',
  },
  mainPane: {
    flex: 1,
    minWidth: 0,
  },
  sidebar: {
    width: 288,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.08)',
    backgroundColor: alpha(colors.panel, 0.6),
    padding: 20,
  },
  sidebarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sidebarBrandText: {
    flex: 1,
    minWidth: 0,
  },
  sidebarGymName: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 20,
    lineHeight: 20,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  sidebarCity: {
    marginTop: 4,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  sidebarCta: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    paddingVertical: 14,
  },
  sidebarCtaReadOnly: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  sidebarCtaText: {
    fontFamily: fonts.displayBold,
    fontSize: 20,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  sidebarNav: {
    marginTop: 24,
    gap: 4,
  },
  sidebarNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sidebarNavItemActive: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  sidebarNavLabel: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
  },
  sidebarFooter: {
    marginTop: 'auto',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 16,
  },
  sidebarBrandFoot: {
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sidebarWordmark: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 18,
    lineHeight: 18,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  roleChip: {
    alignSelf: 'flex-start',
    marginBottom: 6,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  roleChipText: {
    fontFamily: fonts.sansBold,
    fontSize: 11,
  },
  sidebarLogoutBtn: {
    marginTop: 12,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: colors.panel2,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  sidebarLogoutText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
    color: colors.bone,
  },
  bottomNavWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  bottomNav: {
    flexDirection: 'row',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: alpha(colors.panel, 0.96),
    padding: 6,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: 20,
    paddingVertical: 8,
  },
  bottomTabLabel: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
  },
  toast: {
    position: 'absolute',
    zIndex: 40,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  toastMobile: {
    left: 20,
    right: 20,
  },
  toastDesktop: {
    right: 32,
    width: 384,
  },
  toastText: {
    textAlign: 'center',
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
})
