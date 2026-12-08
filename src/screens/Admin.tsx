import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Text } from '../text'
import {
  CheckIcon,
  ChevronIcon,
  CrownIcon,
  GymRayLogo,
  LockIcon,
  PlusIcon,
} from '../icons'
import {
  BLOCK_DAYS,
  DEFAULT_MONTHLY,
  DEFAULT_SETUP,
  GRACE_DAYS,
  billingStatus,
  dayKey,
  money,
  shortDate,
  statusLabel,
  todayStats,
  type BillingState,
  type Gym,
  type GymData,
} from '../store'
import { alpha, colors, fonts, useAccent, useIsDesktop } from '../theme'
import { GymBadge, Label, PrimaryButton, Sheet, StripeCircle, StyledInput } from '../ui'

const toneBgMap: Record<BillingState, string> = {
  active: alpha(colors.volt, 0.15),
  trial: colors.skyBg,
  soon: alpha(colors.amber, 0.15),
  overdue: alpha(colors.ember, 0.15),
  suspended: 'rgba(255,255,255,0.1)',
}

const toneFgMap: Record<BillingState, string> = {
  active: colors.volt,
  trial: colors.sky,
  soon: colors.amber,
  overdue: colors.ember,
  suspended: colors.fog,
}

function StatusChip({ g }: { g: GymData }) {
  const b = billingStatus(g)
  const extra =
    b.state === 'trial' || b.state === 'soon' || (b.state === 'overdue' && b.stage === 'grace')
      ? ` · ${b.days} d`
      : ''
  const isGrace = b.state === 'overdue' && b.stage === 'grace'
  const bg = isGrace ? alpha(colors.amber, 0.15) : toneBgMap[b.state]
  const fg = isGrace ? colors.amber : toneFgMap[b.state]

  return (
    <View style={[styles.statusChip, { backgroundColor: bg }]}>
      <Text style={[styles.statusChipText, { color: fg }]}>
        {statusLabel(g)}
        {extra}
      </Text>
    </View>
  )
}

function NewGymSheet({
  gym,
  onClose,
  onDone,
}: {
  gym: Gym
  onClose: () => void
  onDone: (m: string) => void
}) {
  const accent = useAccent()
  const [f, setF] = useState({
    name: '',
    city: '',
    email: '',
    password: '123456',
    price: '2.50',
    setup: String(DEFAULT_SETUP),
    monthly: String(DEFAULT_MONTHLY),
  })
  const [assisted, setAssisted] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const n = (v: string) => parseFloat(v.replace(',', '.'))
  const valid =
    f.name.trim().length > 1 &&
    /^\S+@\S+\.\S+$/.test(f.email.trim()) &&
    f.password.length >= 6 &&
    n(f.price) > 0 &&
    (!assisted || n(f.setup) > 0) &&
    n(f.monthly) >= 0

  return (
    <Sheet title="Nuevo gimnasio" onClose={onClose}>
      <View style={styles.formStack}>
        <View>
          <Label>Nombre</Label>
          <StyledInput
            autoFocus
            placeholder="Ej. Titan Fitness"
            value={f.name}
            onChangeText={(name) => setF({ ...f, name })}
          />
        </View>
        <View style={styles.twoCol}>
          <View style={styles.flex1}>
            <Label>Ciudad</Label>
            <StyledInput value={f.city} onChangeText={(city) => setF({ ...f, city })} />
          </View>
          <View style={styles.flex1}>
            <Label>Entrada del día $</Label>
            <StyledInput
              keyboardType="decimal-pad"
              value={f.price}
              onChangeText={(price) => setF({ ...f, price })}
            />
          </View>
        </View>
        <View>
          <Label>Correo del dueño</Label>
          <StyledInput
            keyboardType="email-address"
            autoCapitalize="none"
            value={f.email}
            onChangeText={(email) => setF({ ...f, email })}
          />
        </View>
        <View>
          <Label>Contraseña inicial</Label>
          <StyledInput
            autoCapitalize="none"
            placeholder="Mínimo 6 caracteres"
            value={f.password}
            onChangeText={(password) => setF({ ...f, password })}
          />
        </View>

        <View style={styles.billingDividerBlock}>
          <View>
            <Label>Mensualidad $</Label>
            <StyledInput
              keyboardType="decimal-pad"
              value={f.monthly}
              onChangeText={(monthly) => setF({ ...f, monthly })}
            />
          </View>

          <Pressable
            onPress={() => setAssisted(!assisted)}
            style={[
              styles.assistedToggle,
              assisted
                ? { borderColor: accent, backgroundColor: alpha(accent, 0.08) }
                : { borderColor: 'rgba(255,255,255,0.1)' },
            ]}
          >
            <View
              style={[
                styles.toggleCircle,
                assisted
                  ? { borderColor: accent, backgroundColor: accent }
                  : { borderColor: 'rgba(255,255,255,0.2)' },
              ]}
            >
              {assisted && <CheckIcon size={12} color={colors.ink} strokeWidth={2.5} />}
            </View>
            <View style={styles.flex1}>
              <Text style={styles.assistedTitle}>Contrató instalación asistida</Text>
              <Text style={styles.assistedSub}>
                Tú configuras, cargas sus clientes y capacitas. Cobro único.
              </Text>
            </View>
          </Pressable>

          {assisted && (
            <View>
              <Label>Precio de instalación asistida $</Label>
              <StyledInput
                keyboardType="decimal-pad"
                value={f.setup}
                onChangeText={(setup) => setF({ ...f, setup })}
              />
            </View>
          )}
        </View>
      </View>

      {err && (
        <View style={styles.errBox}>
          <Text style={styles.errText}>{err}</Text>
        </View>
      )}

      <Text style={styles.trialHint}>
        Empieza con 30 días de prueba. Tú le entregas el correo y la contraseña.
      </Text>

      <PrimaryButton
        disabled={!valid || saving}
        style={{ marginTop: 16 }}
        onPress={async () => {
          if (saving) return
          setErr(null)
          setSaving(true)
          const e = await gym.adminCreateGym({
            name: f.name.trim(),
            city: f.city.trim(),
            email: f.email.trim(),
            password: f.password,
            price: n(f.price),
            assisted,
            setupFee: assisted ? n(f.setup) : DEFAULT_SETUP,
            monthly: n(f.monthly),
          })
          setSaving(false)
          if (e) setErr(e)
          else onDone(`${f.name.trim()} agregado`)
        }}
      >
        {saving ? 'Creando…' : 'Crear cuenta'}
      </PrimaryButton>
    </Sheet>
  )
}

function DetailSheet({
  gym,
  id,
  onClose,
  onToast,
}: {
  gym: Gym
  id: string
  onClose: () => void
  onToast: (m: string) => void
}) {
  const accent = useAccent()
  const g = gym.gyms.find((x) => x.id === id)
  if (!g) return null
  const b = g.billing
  const st = billingStatus(g)
  const stats = todayStats(g)
  const needsSetup = b.assisted && !b.setupPaid

  return (
    <Sheet title={g.name} onClose={onClose}>
      <View style={styles.detailTop}>
        <Text style={styles.detailSub} numberOfLines={1}>
          {g.city || 'Sin ciudad'} · {g.email}
        </Text>
        <StatusChip g={g} />
      </View>

      <View style={styles.detailStats}>
        {[
          { n: g.clients.length, l: 'Clientes' },
          { n: stats.visits, l: 'Visitas hoy' },
          { n: stats.members, l: 'Socios' },
        ].map((x) => (
          <View key={x.l} style={styles.detailStatCard}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={styles.detailStatNum}>{x.n}</Text>
            <Text style={styles.detailStatLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{x.l}</Text>
          </View>
        ))}
      </View>

      <View style={styles.detailBillingCard}>
        <View style={styles.detailRow}>
          <Text style={styles.detailRowKey}>Instalación asistida</Text>
          <Text style={styles.detailRowVal}>
            {!b.assisted ? 'No contratada' : b.setupPaid ? 'Pagada' : `Pendiente ${money(b.setupFee)}`}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailRowKey}>Mensualidad</Text>
          <Text style={styles.detailRowVal}>{money(b.monthly)}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailRowKey}>
            {st.state === 'trial' ? 'Prueba hasta' : st.state === 'overdue' ? 'Venció el' : 'Pagado hasta'}
          </Text>
          <Text style={styles.detailRowVal}>{st.until ? shortDate(st.until) : '—'}</Text>
        </View>
      </View>

      {st.state === 'overdue' && (
        <View style={styles.overdueNotice}>
          <Text style={styles.overdueNoticeText}>
            {st.stage === 'grace' &&
              `En gracia: lleva ${st.days} d vencido. A los ${GRACE_DAYS} días pasa a solo lectura y a los ${BLOCK_DAYS} se bloquea.`}
            {st.stage === 'readonly' &&
              `Solo lectura: lleva ${st.days} d vencido. Se bloquea por completo a los ${BLOCK_DAYS} días (en ${BLOCK_DAYS - st.days + 1}).`}
            {st.stage === 'blocked' &&
              `Bloqueado: lleva ${st.days} d vencido. Sus datos están guardados; se reactiva apenas registres el pago.`}
          </Text>
        </View>
      )}

      <View style={styles.detailActions}>
        {needsSetup && (
          <PrimaryButton
            icon={<CheckIcon size={20} color={colors.ink} />}
            onPress={() => {
              gym.registerPayment(g.id, 'Instalación asistida')
              onToast(`Instalación cobrada · ${money(b.setupFee)}`)
            }}
          >
            {`Cobrar instalación asistida ${money(b.setupFee)}`}
          </PrimaryButton>
        )}

        {!b.assisted && (
          <Pressable
            onPress={() => {
              gym.setAssisted(g.id, true)
              onToast('Instalación asistida ofrecida: queda pendiente de cobro')
            }}
            style={[styles.offerAssistedBtn, { borderColor: alpha(accent, 0.5) }]}
          >
            <PlusIcon size={16} color={accent} />
            <Text style={[styles.offerAssistedText, { color: accent }]}>
              Ofrecer instalación asistida ({money(b.setupFee)})
            </Text>
          </Pressable>
        )}

        {!needsSetup ? (
          <PrimaryButton
            icon={<CrownIcon size={20} color={colors.ink} />}
            onPress={() => {
              gym.registerPayment(g.id, 'Mensualidad')
              onToast(`Mensualidad registrada · ${money(b.monthly)}`)
            }}
          >
            {`Registrar mensualidad ${money(b.monthly)} (+30 días)`}
          </PrimaryButton>
        ) : (
          <Pressable
            onPress={() => {
              gym.registerPayment(g.id, 'Mensualidad')
              onToast(`Mensualidad registrada · ${money(b.monthly)}`)
            }}
            style={styles.secondaryActionBtn}
          >
            <CrownIcon size={20} color={colors.bone} />
            <Text style={styles.secondaryActionText}>
              Registrar mensualidad {money(b.monthly)} (+30 días)
            </Text>
          </Pressable>
        )}

        {needsSetup && (
          <Pressable
            onPress={() => {
              gym.setAssisted(g.id, false)
              onToast('Instalación asistida quitada de lo pendiente')
            }}
            style={styles.removeAssistedBtn}
          >
            <Text style={styles.removeAssistedText}>
              El gimnasio no la quiere: quitar de lo pendiente
            </Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => {
            gym.toggleSuspend(g.id)
            onToast(b.suspended ? 'Acceso reactivado' : 'Acceso suspendido')
          }}
          style={[
            styles.suspendBtn,
            {
              borderColor: b.suspended ? alpha(accent, 0.5) : alpha(colors.ember, 0.4),
            },
          ]}
        >
          <LockIcon size={16} color={b.suspended ? accent : colors.ember} />
          <Text
            style={[
              styles.suspendText,
              { color: b.suspended ? accent : colors.ember },
            ]}
          >
            {b.suspended ? 'Reactivar acceso' : 'Suspender acceso'}
          </Text>
        </Pressable>
      </View>

      <Text style={styles.paymentsHeading}>Pagos recibidos</Text>
      {b.payments.length === 0 ? (
        <View style={styles.emptyPaymentsBox}>
          <Text style={styles.emptyPaymentsText}>Aún no ha pagado nada.</Text>
        </View>
      ) : (
        <View style={styles.paymentsList}>
          {[...b.payments]
            .sort((a, c) => c.ts - a.ts)
            .map((p, idx) => (
              <View key={p.id}>
                {idx > 0 && <View style={styles.divider} />}
                <View style={styles.paymentRow}>
                  <View>
                    <Text style={styles.paymentConcept}>{p.concept}</Text>
                    <Text style={styles.paymentDate}>{shortDate(p.ts)}</Text>
                  </View>
                  <Text style={styles.paymentAmount}>{money(p.amount)}</Text>
                </View>
              </View>
            ))}
        </View>
      )}
    </Sheet>
  )
}

type Filter = 'all' | BillingState

export default function Admin({
  gym,
  onToast,
}: {
  gym: Gym
  onToast: (m: string) => void
}) {
  const accent = useAccent()
  const isDesktop = useIsDesktop()
  const [filter, setFilter] = useState<Filter>('all')
  const [sel, setSel] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const rows = gym.gyms.map((g) => ({ g, s: billingStatus(g) }))
  const now = Date.now()
  const last30 = rows.reduce(
    (a, { g }) =>
      a +
      g.billing.payments
        .filter((p) => p.ts > now - 30 * 86400000)
        .reduce((x, p) => x + p.amount, 0),
    0,
  )
  const mrr = rows
    .filter(({ s }) => s.state === 'active' || s.state === 'soon')
    .reduce((a, { g }) => a + g.billing.monthly, 0)
  const pending =
    rows.filter(({ s }) => s.state === 'overdue').reduce((a, { g }) => a + g.billing.monthly, 0) +
    rows
      .filter(({ g }) => g.billing.assisted && !g.billing.setupPaid)
      .reduce((a, { g }) => a + g.billing.setupFee, 0)
  const count = (st: BillingState) => rows.filter(({ s }) => s.state === st).length
  const todayKey = dayKey(now)
  const visitsToday = gym.gyms.reduce(
    (a, g) => a + g.entries.filter((e) => dayKey(e.ts) === todayKey && e.kind !== 'sale').length,
    0,
  )

  const chips: { id: Filter; label: string; n: number }[] = [
    { id: 'all', label: 'Todos', n: rows.length },
    { id: 'active', label: 'Al día', n: count('active') },
    { id: 'trial', label: 'En prueba', n: count('trial') },
    { id: 'soon', label: 'Por vencer', n: count('soon') },
    { id: 'overdue', label: 'Vencidos', n: count('overdue') },
    { id: 'suspended', label: 'Suspendidos', n: count('suspended') },
  ]
  const list = rows.filter(({ s }) => filter === 'all' || s.state === filter)

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.container, isDesktop && styles.containerDesktop]}
    >
      <View style={[styles.headerRow, !isDesktop && styles.sidePad]}>
        <View style={styles.headerBrand}>
          <GymRayLogo size={48} />
          <View style={styles.headerText}>
            <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              GymRay · Administrador
            </Text>
            <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              Mis gimnasios
            </Text>
          </View>
        </View>
        <Pressable
          onPress={gym.logout}
          style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.75 }]}
        >
          <Text style={styles.logoutText}>Salir</Text>
        </Pressable>
      </View>

      <View style={[styles.grid, isDesktop && styles.gridDesktop]}>
        <View style={isDesktop ? styles.leftCol : undefined}>
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: accent,
                marginHorizontal: isDesktop ? 0 : 20,
                marginTop: isDesktop ? 0 : 20,
              },
            ]}
          >
            <StripeCircle
              size={192}
              color={colors.ink}
              opacity={0.25}
              style={styles.heroStripes}
            />
            <Text style={styles.heroKicker}>Ingreso mensual recurrente</Text>
            <Text style={styles.heroAmount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
              {money(mrr)}
            </Text>
            <Text style={styles.heroSub}>
              {count('active') + count('soon')} gimnasios pagando mensualidad
            </Text>

            <View style={styles.heroSubGrid}>
              <View style={styles.heroSubCard}>
                <Text style={styles.heroSubLabel}>Cobrado en 30 días</Text>
                <Text style={styles.heroSubVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
                  {money(last30)}
                </Text>
              </View>
              <View style={styles.heroSubCard}>
                <Text style={styles.heroSubLabel}>Por cobrar</Text>
                <Text style={styles.heroSubVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
                  {money(pending)}
                </Text>
              </View>
            </View>
          </View>

          <View style={[styles.statsRow, !isDesktop && styles.sideMargin]}>
            {[
              { n: rows.length, l: 'Gimnasios' },
              { n: visitsToday, l: 'Visitas hoy' },
              { n: count('overdue') + count('suspended'), l: 'Con deuda' },
            ].map((x) => (
              <View key={x.l} style={styles.statCard}>
                <Text style={styles.statNum} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
                  {x.n}
                </Text>
                <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                  {x.l}
                </Text>
              </View>
            ))}
          </View>

          <View style={[styles.addGymWrap, !isDesktop && styles.sideMargin]}>
            <Pressable
              onPress={() => setAdding(true)}
              style={[
                styles.addGymBtn,
                { borderColor: alpha(accent, 0.5), backgroundColor: alpha(accent, 0.05) },
              ]}
            >
              <PlusIcon size={20} color={accent} />
              <Text style={[styles.addGymText, { color: accent }]}>Agregar gimnasio</Text>
            </Pressable>
          </View>
        </View>

        <View style={isDesktop ? styles.rightCol : undefined}>
          {isDesktop ? (
            <View style={styles.chipsWrapDesktop}>
              {chips.map((c) => {
                const on = filter === c.id
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setFilter(c.id)}
                    style={[
                      styles.chip,
                      on
                        ? { borderColor: accent, backgroundColor: accent }
                        : { borderColor: 'rgba(255,255,255,0.1)' },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: on ? colors.ink : colors.fog }]}>
                      {c.label}
                    </Text>
                    <Text
                      style={[
                        styles.chipCount,
                        { color: on ? 'rgba(13,14,11,0.6)' : 'rgba(141,147,132,0.7)' },
                      ]}
                    >
                      {c.n}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.chipsRowMobile, styles.sidePad]}
            >
              {chips.map((c) => {
                const on = filter === c.id
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setFilter(c.id)}
                    style={[
                      styles.chip,
                      on
                        ? { borderColor: accent, backgroundColor: accent }
                        : { borderColor: 'rgba(255,255,255,0.1)' },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: on ? colors.ink : colors.fog }]}>
                      {c.label}
                    </Text>
                    <Text
                      style={[
                        styles.chipCount,
                        { color: on ? 'rgba(13,14,11,0.6)' : 'rgba(141,147,132,0.7)' },
                      ]}
                    >
                      {c.n}
                    </Text>
                  </Pressable>
                )
              })}
            </ScrollView>
          )}

          <View style={[styles.gymsList, !isDesktop && styles.sideMargin]}>
            {list.map(({ g }) => (
              <Pressable
                key={g.id}
                onPress={() => setSel(g.id)}
                style={({ pressed }) => [
                  styles.gymCard,
                  pressed && { transform: [{ scale: 0.99 }], opacity: 0.9 },
                ]}
              >
                <GymBadge
                  logo={g.logo}
                  name={g.name}
                  accent={g.accent}
                  size={48}
                  radius={16}
                  fallback="building"
                />
                <View style={styles.gymCardInfo}>
                  <Text style={styles.gymCardTitle} numberOfLines={1}>
                    {g.name}
                  </Text>
                  <Text style={styles.gymCardSub} numberOfLines={1}>
                    {g.city || 'Sin ciudad'} · {g.clients.length} clientes ·{' '}
                    {money(g.billing.monthly)}/mes
                  </Text>
                </View>
                <StatusChip g={g} />
                <ChevronIcon size={16} color={colors.fog} />
              </Pressable>
            ))}
            {list.length === 0 && (
              <View style={styles.emptyGymsBox}>
                <Text style={styles.emptyGymsText}>
                  {gym.gyms.length === 0
                    ? 'Aún no hay gimnasios registrados. Usa «Agregar gimnasio» o crea uno desde el inicio.'
                    : 'No hay gimnasios en este estado.'}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      <View style={[styles.policyBox, !isDesktop && styles.sideMargin]}>
        <Text style={styles.policyText}>
          <Text style={styles.policyBold}>Política de cobro:</Text> aviso 7 días antes, {GRACE_DAYS}{' '}
          días de gracia, solo lectura hasta el día {BLOCK_DAYS} y bloqueo total después. Al
          registrar el pago se reactiva al instante.
        </Text>
      </View>

      {sel && <DetailSheet gym={gym} id={sel} onClose={() => setSel(null)} onToast={onToast} />}
      {adding && (
        <NewGymSheet
          gym={gym}
          onClose={() => setAdding(false)}
          onDone={(m) => {
            setAdding(false)
            onToast(m)
          }}
        />
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  container: {
    paddingTop: 24,
    paddingBottom: 32,
  },
  containerDesktop: {
    width: '100%',
    maxWidth: 1152,
    alignSelf: 'center',
    paddingHorizontal: 32,
    paddingTop: 32,
  },
  sidePad: {
    paddingHorizontal: 20,
  },
  sideMargin: {
    marginHorizontal: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerBrand: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  kicker: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    color: colors.fog,
  },
  title: {
    marginTop: 4,
    fontFamily: fonts.displayExtraBold,
    fontSize: 30,
    lineHeight: 32,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  logoutBtn: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  logoutText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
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
    padding: 20,
  },
  heroStripes: {
    position: 'absolute',
    right: -40,
    top: -40,
  },
  heroKicker: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    color: 'rgba(13,14,11,0.6)',
  },
  heroAmount: {
    marginTop: 8,
    fontFamily: fonts.displayExtraBold,
    fontSize: 72,
    lineHeight: 66,
    color: colors.ink,
  },
  heroSub: {
    marginTop: 8,
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: 'rgba(13,14,11,0.7)',
  },
  heroSubGrid: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 8,
  },
  heroSubCard: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: 'rgba(13,14,11,0.1)',
    padding: 12,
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
  statsRow: {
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
    color: colors.fog,
  },
  addGymWrap: {
    marginTop: 16,
  },
  addGymBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 14,
  },
  addGymText: {
    fontFamily: fonts.sansBold,
    fontSize: 15,
  },
  chipsRowMobile: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 8,
  },
  chipsWrapDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
  },
  chipCount: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
  },
  gymsList: {
    marginTop: 16,
    gap: 10,
  },
  gymCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: colors.panel,
    padding: 16,
  },
  gymColorBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gymCardInfo: {
    flex: 1,
    minWidth: 0,
  },
  gymCardTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 20,
    lineHeight: 22,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  gymCardSub: {
    marginTop: 4,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  statusChip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusChipText: {
    fontFamily: fonts.sansBold,
    fontSize: 11,
  },
  emptyGymsBox: {
    borderRadius: 24,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 24,
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyGymsText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  policyBox: {
    marginTop: 24,
    borderRadius: 16,
    backgroundColor: colors.panel,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  policyText: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.fog,
  },
  policyBold: {
    fontFamily: fonts.sansBold,
    color: colors.bone,
  },
  resetBtn: {
    marginTop: 24,
    alignItems: 'center',
    paddingVertical: 6,
  },
  resetText: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
    textDecorationLine: 'underline',
  },
  formStack: {
    gap: 12,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 12,
  },
  billingDividerBlock: {
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: 12,
    gap: 12,
  },
  assistedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  toggleCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assistedTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
    color: colors.bone,
  },
  assistedSub: {
    marginTop: 2,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  errBox: {
    marginTop: 12,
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
  trialHint: {
    marginTop: 12,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  detailTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailSub: {
    flex: 1,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  detailStats: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 10,
  },
  detailStatCard: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: colors.ink,
    padding: 12,
  },
  detailStatNum: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
    lineHeight: 32,
    color: colors.bone,
  },
  detailStatLabel: {
    marginTop: 4,
    fontFamily: fonts.sansRegular,
    fontSize: 11,
    color: colors.fog,
  },
  detailBillingCard: {
    marginTop: 16,
    borderRadius: 16,
    backgroundColor: colors.ink,
    padding: 16,
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailRowKey: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  detailRowVal: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
    color: colors.bone,
  },
  overdueNotice: {
    marginTop: 12,
    borderRadius: 16,
    backgroundColor: alpha(colors.ember, 0.1),
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  overdueNoticeText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ember,
  },
  detailActions: {
    marginTop: 16,
    gap: 10,
  },
  offerAssistedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 22,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 14,
  },
  offerAssistedText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    paddingVertical: 14,
  },
  secondaryActionText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
    color: colors.bone,
  },
  removeAssistedBtn: {
    paddingVertical: 4,
    alignItems: 'center',
  },
  removeAssistedText: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
    textDecorationLine: 'underline',
  },
  suspendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 22,
    borderWidth: 1,
    paddingVertical: 14,
  },
  suspendText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
  },
  paymentsHeading: {
    marginTop: 24,
    marginBottom: 8,
    fontFamily: fonts.displayBold,
    fontSize: 18,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  emptyPaymentsBox: {
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 16,
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyPaymentsText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  paymentsList: {
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  paymentConcept: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
    color: colors.bone,
  },
  paymentDate: {
    marginTop: 2,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  paymentAmount: {
    fontFamily: fonts.displayBold,
    fontSize: 20,
    color: colors.bone,
  },
})

