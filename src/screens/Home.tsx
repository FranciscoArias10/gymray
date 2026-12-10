import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Text } from '../text'
import {
  AlertIcon,
  BankIcon,
  BoltIcon,
  CashIcon,
  CashInIcon,
  CashOutIcon,
  ChevronIcon,
  CrownIcon,
  LockIcon,
  LogOutIcon,
  PlusIcon,
  TrashIcon,
  UnlockIcon,
} from '../icons'
import {
  canStaffEditEntry,
  cashSummaryForDay,
  dayKey,
  longDate,
  memberStatus,
  money,
  timeOf,
  type CashMoveKind,
  type CashMovement,
  type Gym,
} from '../store'
import { alpha, colors, contrastOn, fonts, useAccent, useIsDesktop } from '../theme'
import {
  Avatar,
  CashMoveRow,
  EntryRow,
  GymBadge,
  Label,
  MemberBadge,
  PrimaryButton,
  Sheet,
  StripeCircle,
  StyledInput,
} from '../ui'
import { BillingBanner } from './Account'

export default function Home({
  gym,
  onCheckIn,
  onClose,
  onPick,
  onSwitch,
  onCashMove,
  onOpenCash,
  onToast,
  isReceptionist,
  readOnly,
}: {
  gym: Gym
  onCheckIn: () => void
  onClose: () => void
  onPick: (id: string) => void
  onSwitch?: () => void
  onCashMove?: (kind: CashMoveKind) => void
  onOpenCash?: () => void
  onToast?: (m: string) => void
  isReceptionist?: boolean
  readOnly: boolean
}) {
  const accent = useAccent()
  const isDesktop = useIsDesktop()
  const [pendingDeleteMove, setPendingDeleteMove] = useState<CashMovement | null>(null)

  const pulseAnim = useRef(new Animated.Value(1)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.35, duration: 850, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 850, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [pulseAnim])

  const today = dayKey(Date.now())
  const summary = cashSummaryForDay(gym, today)
  const entries = [...summary.entries].sort((a, b) => b.ts - a.ts)
  const moves = [...summary.moves].sort((a, b) => b.ts - a.ts)
  const timeline = [
    ...entries.map((e) => ({ kind: 'entry' as const, ts: e.ts, item: e })),
    ...moves.map((m) => ({ kind: 'move' as const, ts: m.ts, item: m })),
  ].sort((a, b) => b.ts - a.ts)
  const hasCashMoves = summary.opening > 0 || summary.deposits > 0 || summary.withdrawals > 0
  const dayN = entries.filter((e) => e.kind === 'day').length
  const memberN = entries.filter((e) => e.kind === 'member').length
  const saleN = entries.filter((e) => e.kind === 'sale').length
  const closed = gym.closings.find((c) => c.day === today)
  const closedPillFg = contrastOn(accent) === colors.ink ? accent : colors.bone
  const dateLabel = longDate(Date.now())

  const attention = gym.clients
    .map((c) => ({ c, s: memberStatus(c) }))
    .filter(({ s }) => s.state === 'soon' || (s.state === 'expired' && s.daysLeft >= -10))
    .sort((a, b) => a.s.daysLeft - b.s.daysLeft)
  const activeMembers = gym.clients.filter((c) =>
    ['active', 'soon'].includes(memberStatus(c).state),
  ).length

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.container,
        isDesktop && styles.containerDesktop,
      ]}
    >
      <View style={[styles.header, !isDesktop && styles.sidePad]}>
        <Pressable
          accessibilityLabel={onSwitch ? 'Ir a mi cuenta' : undefined}
          disabled={!onSwitch}
          onPress={onSwitch}
          style={styles.headerLeft}
        >
          {!isDesktop && (
            <GymBadge
              logo={gym.logo}
              name={gym.name}
              accent={accent}
              size={44}
              radius={14}
              fallback="brand"
            />
          )}
          <View style={styles.headerTitles}>
            <Text
              style={[styles.gymTitle, isDesktop && styles.gymTitleDesktop]}
              numberOfLines={1}
            >
              {gym.name}
            </Text>
            <Text style={[styles.gymSub, isDesktop && styles.gymSubDesktop]} numberOfLines={1}>
              {gym.city ? `${gym.city} · ` : ''}
              {dateLabel}
            </Text>
          </View>
        </Pressable>

        <View style={styles.headerRight}>
          <View style={styles.membersPill}>
            <CrownIcon size={14} color={accent} />
            <Text style={styles.membersPillText}>
              <Text style={styles.membersPillBold}>{activeMembers}</Text> socios
            </Text>
          </View>
          {isReceptionist && !isDesktop && (
            <Pressable
              accessibilityLabel="Cerrar sesión"
              onPress={gym.logout}
              style={({ pressed }) => [styles.logoutMiniBtn, pressed && { opacity: 0.75 }]}
            >
              <LogOutIcon size={16} color={colors.fog} />
            </Pressable>
          )}
        </View>
      </View>

      <BillingBanner gym={gym} />

      <View style={[styles.grid, isDesktop && styles.gridDesktop]}>
        <View style={isDesktop ? styles.leftCol : undefined}>
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: accent,
                marginHorizontal: isDesktop ? 0 : 20,
                marginTop: isDesktop ? 0 : 20,
                padding: isDesktop ? 28 : 20,
              },
            ]}
          >
            <StripeCircle
              size={192}
              color={colors.ink}
              opacity={0.25}
              style={styles.heroStripes}
            />
            <View style={styles.heroTopRow}>
              <Text style={styles.heroKicker}>Caja de hoy</Text>
              {closed ? (
                <View style={styles.closedPill}>
                  <LockIcon size={13} color={closedPillFg} />
                  <Text style={[styles.closedPillText, { color: closedPillFg }]}>Cerrado</Text>
                </View>
              ) : (
                <View style={styles.livePill}>
                  <Animated.View style={[styles.liveDot, { opacity: pulseAnim }]} />
                  <Text style={styles.livePillText}>Abierto</Text>
                </View>
              )}
            </View>

            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.heroTotal, isDesktop && styles.heroTotalDesktop]}>
              {money(summary.salesTotal)}
            </Text>

            <View style={styles.heroSubGrid}>
              <View style={styles.heroSubCard}>
                <View style={styles.heroSubLabelRow}>
                  <CashIcon size={16} color="rgba(13,14,11,0.65)" />
                  <Text style={styles.heroSubLabel}>
                    {hasCashMoves ? 'Efectivo en caja' : 'Efectivo'}
                  </Text>
                </View>
                <Text style={styles.heroSubVal}>{money(summary.cashInDrawer)}</Text>
              </View>
              <View style={styles.heroSubCard}>
                <View style={styles.heroSubLabelRow}>
                  <BankIcon size={16} color="rgba(13,14,11,0.65)" />
                  <Text style={styles.heroSubLabel}>Transferencia</Text>
                </View>
                <Text style={styles.heroSubVal}>{money(summary.transferSales)}</Text>
              </View>
            </View>

            {hasCashMoves && (
              <View style={styles.cashMovesStrip}>
                <Text style={styles.cashMovesStripText}>
                  Ventas {money(summary.cashSales)}
                  {summary.opening > 0 ? `  ·  Apertura +${money(summary.opening)}` : ''}
                  {summary.deposits > 0 ? `  ·  Fondo +${money(summary.deposits)}` : ''}
                  {summary.withdrawals > 0 ? `  ·  Retiros -${money(summary.withdrawals)}` : ''}
                </Text>
              </View>
            )}
          </View>

          <View style={[styles.statsGrid, !isDesktop && styles.sideMargin]}>
            {[
              { n: dayN, l: `Entradas ${money(gym.price)}` },
              { n: memberN, l: 'Socios' },
              { n: saleN, l: 'Membresías' },
            ].map((x) => (
              <View key={x.l} style={styles.statCard}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={styles.statNum}>{x.n}</Text>
                <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                  {x.l}
                </Text>
              </View>
            ))}
          </View>

          <View style={!isDesktop ? styles.sidePad : undefined}>
            <Pressable
              onPress={onCheckIn}
              style={({ pressed }) => [
                styles.checkInBtn,
                readOnly ? styles.checkInBtnReadOnly : styles.checkInBtnActive,
                pressed && { transform: [{ scale: 0.98 }] },
              ]}
            >
              <Text
                style={[
                  styles.checkInBtnText,
                  { color: readOnly ? colors.fog : colors.ink },
                ]}
              >
                {readOnly ? 'Solo lectura' : 'Registrar entrada'}
              </Text>
              <View
                style={[
                  styles.checkInIconCircle,
                  { backgroundColor: readOnly ? 'rgba(255,255,255,0.08)' : colors.ink },
                ]}
              >
                {readOnly ? (
                  <LockIcon size={20} color={colors.fog} />
                ) : (
                  <PlusIcon size={24} color={accent} />
                )}
              </View>
            </Pressable>

            {!isReceptionist && !readOnly && onCashMove && (
              <View style={styles.cashActionRow}>
                <Pressable
                  onPress={() => onCashMove('deposit')}
                  style={({ pressed }) => [
                    styles.cashActionBtn,
                    {
                      borderColor: alpha(accent, 0.35),
                      backgroundColor: alpha(accent, 0.08),
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <CashInIcon size={18} color={accent} />
                  <Text style={styles.cashActionText}>Dejar fondo</Text>
                </Pressable>
                <Pressable
                  onPress={() => onCashMove('withdrawal')}
                  style={({ pressed }) => [
                    styles.cashActionBtn,
                    {
                      borderColor: alpha(colors.amber, 0.4),
                      backgroundColor: alpha(colors.amber, 0.1),
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <CashOutIcon size={18} color={colors.amber} />
                  <Text style={[styles.cashActionText, { color: colors.amber }]}>
                    Retirar dinero
                  </Text>
                </Pressable>
              </View>
            )}

            {attention.length > 0 && (
              <View style={styles.attentionBox}>
                <View style={styles.attentionHeader}>
                  <AlertIcon size={18} color={colors.amber} />
                  <Text style={styles.attentionTitle}>Membresías por renovar</Text>
                  <View style={styles.attentionCountPill}>
                    <Text style={styles.attentionCountText}>{attention.length}</Text>
                  </View>
                </View>
                <View style={styles.attentionList}>
                  {attention.slice(0, 5).map(({ c }) => (
                    <Pressable
                      key={c.id}
                      onPress={() => onPick(c.id)}
                      style={({ pressed }) => [
                        styles.attentionRow,
                        pressed && { backgroundColor: 'rgba(255,255,255,0.05)' },
                      ]}
                    >
                      <Avatar name={c.name} size={36} fontSize={15} />
                      <Text style={styles.attentionName} numberOfLines={1}>
                        {c.name}
                      </Text>
                      <MemberBadge client={c} />
                      <ChevronIcon size={16} color={colors.fog} />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </View>
        </View>

        <View style={[isDesktop ? styles.rightCol : styles.sidePad]}>
          <View style={[styles.movementsHeader, isDesktop && { marginTop: 0 }]}>
            <Text style={styles.movementsTitle}>Movimientos de hoy</Text>
            <Text style={styles.movementsCount}>{timeline.length} en total</Text>
          </View>

          {timeline.length === 0 ? (
            <View style={styles.emptyBox}>
              <BoltIcon size={28} color={colors.fog} />
              <Text style={styles.emptyText}>
                Aún no hay entradas hoy. Cuando llegue el primer cliente, toca el botón de registrar.
              </Text>
            </View>
          ) : (
            <View style={styles.entriesCard}>
              {timeline.map((row, idx) => (
                <View key={row.item.id}>
                  {idx > 0 && <View style={styles.divider} />}
                  {row.kind === 'entry' ? (
                    <EntryRow
                      e={row.item}
                      onRemove={
                        closed ||
                        readOnly ||
                        (isReceptionist && !canStaffEditEntry(row.item.ts))
                          ? undefined
                          : () => gym.removeEntry(row.item.id)
                      }
                    />
                  ) : (
                    <CashMoveRow
                      m={row.item}
                      onRemove={
                        readOnly || isReceptionist
                          ? undefined
                          : () => {
                              if (
                                row.item.kind === 'deposit' &&
                                summary.cashInDrawer - row.item.amount < -0.001
                              ) {
                                onToast?.(
                                  'No puedes eliminar este fondo porque ese efectivo ya fue retirado de caja.',
                                )
                                return
                              }
                              setPendingDeleteMove(row.item)
                            }
                      }
                    />
                  )}
                </View>
              ))}
            </View>
          )}

          {!readOnly &&
            (closed && !isReceptionist ? (
              <View style={styles.cashToggleRow}>
                <Pressable
                  onPress={() => onOpenCash?.()}
                  style={({ pressed }) => [
                    styles.openCashBtn,
                    {
                      borderColor: alpha(accent, 0.45),
                      backgroundColor: alpha(accent, 0.14),
                    },
                    pressed && { transform: [{ scale: 0.98 }], opacity: 0.85 },
                  ]}
                >
                  <UnlockIcon size={18} color={accent} />
                  <Text style={[styles.closeCashBtnText, { color: accent }]}>Abrir caja</Text>
                </Pressable>
                <Pressable
                  onPress={onClose}
                  style={({ pressed }) => [
                    styles.closeCashBtn,
                    styles.cashToggleItem,
                    pressed && { transform: [{ scale: 0.98 }], opacity: 0.85 },
                  ]}
                >
                  <LockIcon size={18} color={colors.bone} />
                  <Text style={styles.closeCashBtnText}>Ver cierre</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [
                  styles.closeCashBtn,
                  pressed && { transform: [{ scale: 0.98 }], opacity: 0.85 },
                ]}
              >
                <LockIcon size={18} color={colors.bone} />
                <Text style={styles.closeCashBtnText}>
                  {closed ? 'Ver cierre de caja' : 'Cerrar caja del día'}
                </Text>
              </Pressable>
            ))}
        </View>
      </View>

      {pendingDeleteMove && (
        <DeleteCashMoveSheet
          gym={gym}
          move={pendingDeleteMove}
          onClose={() => setPendingDeleteMove(null)}
          onDone={(msg) => {
            setPendingDeleteMove(null)
            onToast?.(msg)
          }}
        />
      )}
    </ScrollView>
  )
}

function DeleteCashMoveSheet({
  gym,
  move,
  onClose,
  onDone,
}: {
  gym: Gym
  move: CashMovement
  onClose: () => void
  onDone: (msg: string) => void
}) {
  const [pwd, setPwd] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const isWithdrawal = move.kind === 'withdrawal'

  const confirm = async () => {
    if (saving) return
    setErr(null)
    if (isWithdrawal) {
      setSaving(true)
      const ok = await gym.verifyPassword(pwd)
      setSaving(false)
      if (!ok) {
        setErr('Contraseña incorrecta.')
        return
      }
    }
    gym.removeCashMovement(move.id)
    onDone(
      isWithdrawal
        ? 'Retiro eliminado · efectivo devuelto a caja'
        : 'Fondo eliminado de caja',
    )
  }

  return (
    <Sheet
      title={isWithdrawal ? 'Eliminar retiro de caja' : 'Eliminar fondo de caja'}
      onClose={onClose}
    >
      <View style={styles.deleteWarnBox}>
        <Text style={styles.deleteWarnText}>
          {isWithdrawal
            ? `Vas a eliminar el retiro de ${money(move.amount)} (${move.note}) registrado a las ${timeOf(move.ts)}. Ese monto volverá a sumarse al efectivo en caja.`
            : `Vas a eliminar el fondo de ${money(move.amount)} (${move.note}) registrado a las ${timeOf(move.ts)}. Ese monto se descontará del efectivo en caja.`}
        </Text>
      </View>

      {isWithdrawal && (
        <View style={styles.deletePwdWrap}>
          <Label>Contraseña del dueño para confirmar</Label>
          <StyledInput
            secureTextEntry
            autoCapitalize="none"
            placeholder="Ingresa tu contraseña"
            value={pwd}
            onChangeText={(v) => {
              setPwd(v)
              setErr(null)
            }}
            onSubmitEditing={() => {
              if (pwd.length > 0) confirm()
            }}
          />
          {err && (
            <View style={styles.deleteErrBox}>
              <Text style={styles.deleteErrText}>{err}</Text>
            </View>
          )}
        </View>
      )}

      <PrimaryButton
        disabled={saving || (isWithdrawal && pwd.length === 0)}
        bgColor={colors.ember}
        style={{ marginTop: 20 }}
        icon={<TrashIcon size={18} color={colors.ink} />}
        onPress={confirm}
      >
        {saving ? 'Verificando…' : 'Confirmar eliminación'}
      </PrimaryButton>

      <Pressable onPress={onClose} style={styles.deleteCancelBtn}>
        <Text style={styles.deleteCancelText}>Cancelar</Text>
      </Pressable>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 28,
  },
  containerDesktop: {
    width: '100%',
    maxWidth: 1152,
    alignSelf: 'center',
    paddingHorizontal: 32,
    paddingTop: 16,
    paddingBottom: 40,
  },
  sidePad: {
    paddingHorizontal: 20,
  },
  sideMargin: {
    marginHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 24,
    paddingBottom: 4,
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoBox: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitles: {
    flex: 1,
    minWidth: 0,
  },
  gymTitle: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 26,
    lineHeight: 26,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  gymTitleDesktop: {
    fontSize: 40,
    lineHeight: 40,
  },
  gymSub: {
    marginTop: 3,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    textTransform: 'capitalize',
    color: colors.fog,
  },
  gymSubDesktop: {
    marginTop: 6,
    fontSize: 14,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  membersPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: colors.panel,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  logoutMiniBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: colors.panel,
    alignItems: 'center',
    justifyContent: 'center',
  },
  membersPillText: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  membersPillBold: {
    fontFamily: fonts.sansSemiBold,
    color: colors.bone,
  },
  grid: {},
  gridDesktop: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 32,
  },
  leftCol: {
    flex: 5,
    minWidth: 0,
  },
  rightCol: {
    flex: 6,
    minWidth: 0,
  },
  heroCard: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 32,
  },
  heroStripes: {
    position: 'absolute',
    right: -40,
    top: -40,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroKicker: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    color: 'rgba(13,14,11,0.6)',
  },
  closedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    backgroundColor: colors.ink,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  closedPillText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(13,14,11,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.ink,
  },
  livePillText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
    color: colors.ink,
  },
  heroTotal: {
    marginTop: 12,
    fontFamily: fonts.displayExtraBold,
    fontSize: 80,
    lineHeight: 74,
    letterSpacing: -1,
    color: colors.ink,
  },
  heroTotalDesktop: {
    fontSize: 96,
    lineHeight: 88,
  },
  heroSubGrid: {
    marginTop: 18,
    flexDirection: 'row',
    gap: 8,
  },
  heroSubCard: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: 'rgba(13,14,11,0.1)',
    padding: 12,
  },
  heroSubLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroSubLabel: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
    color: 'rgba(13,14,11,0.65)',
  },
  heroSubVal: {
    marginTop: 4,
    fontFamily: fonts.displayBold,
    fontSize: 24,
    lineHeight: 26,
    color: colors.ink,
  },
  cashMovesStrip: {
    marginTop: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(13,14,11,0.1)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cashMovesStripText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
    color: 'rgba(13,14,11,0.8)',
  },
  statsGrid: {
    marginTop: 10,
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: colors.panel,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  statNum: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
    lineHeight: 32,
    color: colors.bone,
  },
  statLabel: {
    marginTop: 4,
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    lineHeight: 14,
    color: colors.fog,
  },
  checkInBtn: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 26,
    paddingVertical: 12,
    paddingLeft: 24,
    paddingRight: 12,
  },
  checkInBtnActive: {
    backgroundColor: colors.bone,
  },
  checkInBtnReadOnly: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: colors.panel,
  },
  checkInBtnText: {
    fontFamily: fonts.displayBold,
    fontSize: 28,
    lineHeight: 30,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  checkInIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashActionRow: {
    marginTop: 10,
    flexDirection: 'row',
    gap: 10,
  },
  cashActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
  },
  cashActionText: {
    fontFamily: fonts.sansBold,
    fontSize: 13,
    color: colors.bone,
  },
  attentionBox: {
    marginTop: 24,
    overflow: 'hidden',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: alpha(colors.amber, 0.25),
    backgroundColor: alpha(colors.amber, 0.06),
  },
  attentionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  attentionTitle: {
    flex: 1,
    fontFamily: fonts.displayBold,
    fontSize: 18,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.amber,
  },
  attentionCountPill: {
    borderRadius: 999,
    backgroundColor: alpha(colors.amber, 0.2),
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  attentionCountText: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    color: colors.amber,
  },
  attentionList: {
    paddingHorizontal: 6,
    paddingBottom: 6,
  },
  attentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  attentionName: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
    color: colors.bone,
  },
  movementsHeader: {
    marginTop: 28,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  movementsTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 20,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  movementsCount: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  emptyBox: {
    borderRadius: 24,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 24,
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: {
    marginTop: 12,
    textAlign: 'center',
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.fog,
  },
  entriesCard: {
    overflow: 'hidden',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: colors.panel,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  closeCashBtn: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 14,
  },
  closeCashBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
    color: colors.bone,
  },
  cashToggleRow: {
    marginTop: 20,
    flexDirection: 'row',
    gap: 10,
  },
  cashToggleItem: {
    flex: 1,
    marginTop: 0,
  },
  openCashBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 22,
    borderWidth: 1,
    paddingVertical: 14,
  },
  deleteWarnBox: {
    borderRadius: 16,
    backgroundColor: alpha(colors.ember, 0.12),
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  deleteWarnText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ember,
  },
  deletePwdWrap: {
    marginTop: 16,
  },
  deleteErrBox: {
    marginTop: 10,
    borderRadius: 12,
    backgroundColor: alpha(colors.ember, 0.12),
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  deleteErrText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: colors.ember,
  },
  deleteCancelBtn: {
    marginTop: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  deleteCancelText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
})

