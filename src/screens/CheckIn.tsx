import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Text } from '../text'
import {
  AlertIcon,
  BankIcon,
  CashIcon,
  CheckIcon,
  CrownIcon,
  PlusIcon,
  SearchIcon,
} from '../icons'
import {
  dayKey,
  memberStatus,
  money,
  paidMembershipEnd,
  paidMembershipStart,
  planEnd,
  shortDate,
  timeOf,
  type Client,
  type Gym,
  type Method,
} from '../store'
import { alpha, colors, fonts, useAccent } from '../theme'
import { Avatar, Label, MemberBadge, PrimaryButton, Sheet, StyledInput } from '../ui'
import {
  cleanPersonName,
  hasDuplicateClientName,
  onlyDigits,
  validateCedula,
  validateClientName,
  validatePhone,
} from '../validation'

type Step = { kind: 'search' } | { kind: 'new' } | { kind: 'confirm'; id: string }

function MethodPicker({
  method,
  setMethod,
}: {
  method: Method
  setMethod: (m: Method) => void
}) {
  const accent = useAccent()
  return (
    <View style={styles.methodGrid}>
      {(['efectivo', 'transferencia'] as Method[]).map((m) => {
        const active = method === m
        return (
          <Pressable
            key={m}
            onPress={() => setMethod(m)}
            style={[
              styles.methodBtn,
              active
                ? { borderColor: accent, backgroundColor: alpha(accent, 0.1) }
                : { borderColor: 'rgba(255,255,255,0.1)' },
            ]}
          >
            {m === 'efectivo' ? (
              <CashIcon size={20} color={active ? accent : colors.fog} />
            ) : (
              <BankIcon size={20} color={active ? accent : colors.fog} />
            )}
            <Text style={[styles.methodText, { color: active ? accent : colors.fog }]}>{m}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export default function CheckIn({
  gym,
  initialClientId,
  startNew,
  onClose,
  onDone,
}: {
  gym: Gym
  initialClientId?: string
  startNew?: boolean
  onClose: () => void
  onDone: (msg: string) => void
}) {
  const accent = useAccent()
  const [step, setStep] = useState<Step>(
    initialClientId
      ? { kind: 'confirm', id: initialClientId }
      : startNew
        ? { kind: 'new' }
        : { kind: 'search' },
  )
  const [q, setQ] = useState('')
  const [method, setMethod] = useState<Method>('efectivo')
  const [mode, setMode] = useState<'entry' | 'plan'>('entry')
  const [planId, setPlanId] = useState<string>((gym.plans[1] ?? gym.plans[0])?.id ?? '')
  const [alsoEnter, setAlsoEnter] = useState(true)
  const [alreadyPaid, setAlreadyPaid] = useState(false)
  const [daysAgo, setDaysAgo] = useState(1)
  const [form, setForm] = useState({ name: '', phone: '', cedula: '' })
  const [submitted, setSubmitted] = useState(false)
  const [touched, setTouched] = useState({ name: false, phone: false, cedula: false })

  const results = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return gym.clients.slice(0, 6)
    return gym.clients.filter(
      (c) => c.name.toLowerCase().includes(t) || c.cedula.includes(t) || c.phone.includes(t),
    )
  }, [q, gym.clients])

  if (step.kind === 'confirm') {
    const c: Client | undefined = gym.clients.find((x) => x.id === step.id)
    if (!c) return null
    const s = memberStatus(c)
    const isMember = s.state === 'active' || s.state === 'soon'
    const earlier = gym.entries.filter(
      (e) => e.clientId === c.id && e.kind !== 'sale' && dayKey(e.ts) === dayKey(Date.now()),
    )
    const plan = gym.plans.find((p) => p.id === planId) ?? gym.plans[0]
    // Solo el dueño puede cargar membresías ya pagadas, y solo a quien no tiene una vigente.
    const canLoadPaid = gym.isOwner && !isMember
    const loadingPaid = canLoadPaid && alreadyPaid
    const maxDaysAgo = plan ? Math.max(plan.days - 1, 0) : 0
    const paidDaysAgo = Math.min(daysAgo, maxDaysAgo)

    return (
      <Sheet
        title={
          mode === 'plan'
            ? c.membership
              ? 'Renovar membresía'
              : 'Nueva membresía'
            : 'Registrar entrada'
        }
        onClose={onClose}
      >
        <View style={styles.confirmClientRow}>
          <Avatar name={c.name} size={56} fontSize={20} ring={isMember} />
          <View style={styles.confirmClientMeta}>
            <Text style={styles.confirmClientName} numberOfLines={1}>
              {c.name}
            </Text>
            <View style={styles.confirmBadgesRow}>
              <MemberBadge client={c} />
              {c.membership && (
                <Text style={styles.membershipDateNote}>
                  {s.state === 'expired' ? 'venció' : 'hasta'} {shortDate(c.membership.end)}
                </Text>
              )}
            </View>
          </View>
        </View>

        <View style={styles.modeTabs}>
          {(
            [
              ['entry', 'Entrada'],
              ['plan', c.membership ? 'Renovar' : 'Membresía'],
            ] as const
          ).map(([id, label]) => {
            const active = mode === id
            return (
              <Pressable
                key={id}
                onPress={() => setMode(id)}
                style={[styles.modeTab, active && styles.modeTabActive]}
              >
                <Text style={[styles.modeTabText, active && styles.modeTabTextActive]}>
                  {label}
                </Text>
              </Pressable>
            )
          })}
        </View>

        {mode === 'entry' && (
          <>
            {earlier.length > 0 && (
              <View style={styles.warnBannerAmber}>
                <View style={{ marginTop: 2 }}>
                  <AlertIcon size={16} color={colors.amber} />
                </View>
                <Text style={styles.warnBannerAmberText}>
                  Ya registró una entrada hoy a las {timeOf(earlier[0].ts)}. Verifica que no sea un
                  doble ingreso.
                </Text>
              </View>
            )}

            {isMember ? (
              <>
                <View
                  style={[
                    styles.includedCard,
                    {
                      borderColor: alpha(accent, 0.3),
                      backgroundColor: alpha(accent, 0.07),
                    },
                  ]}
                >
                  <View style={[styles.includedIconCircle, { backgroundColor: accent }]}>
                    <CheckIcon size={28} color={colors.ink} strokeWidth={2.4} />
                  </View>
                  <Text style={[styles.includedTitle, { color: accent }]}>Acceso incluido</Text>
                  <Text style={styles.includedSub}>
                    Membresía {s.plan!.name.toLowerCase()} · quedan {s.daysLeft}{' '}
                    {s.daysLeft === 1 ? 'día' : 'días'}. No se cobra nada.
                  </Text>
                </View>

                {s.state === 'soon' && (
                  <Pressable
                    onPress={() => setMode('plan')}
                    style={styles.upsellBanner}
                  >
                    <AlertIcon size={16} color={colors.amber} />
                    <Text style={styles.upsellText}>
                      Está por vencer. Toca para ofrecerle la renovación.
                    </Text>
                  </Pressable>
                )}

                <PrimaryButton
                  style={{ marginTop: 20 }}
                  icon={<CheckIcon size={22} color={colors.ink} />}
                  onPress={() => {
                    gym.addEntry(c, 'efectivo', true)
                    onDone(`${c.name} ingresó · socio`)
                  }}
                >
                  Registrar entrada
                </PrimaryButton>
              </>
            ) : (
              <>
                {s.state === 'expired' && (
                  <View style={styles.warnBannerEmber}>
                    <View style={{ marginTop: 2 }}>
                      <AlertIcon size={16} color={colors.ember} />
                    </View>
                    <Text style={styles.warnBannerEmberText}>
                      Su membresía venció hace {-s.daysLeft}{' '}
                      {-s.daysLeft === 1 ? 'día' : 'días'}. Cobra la entrada o renueva.
                    </Text>
                  </View>
                )}

                <View style={styles.dayPriceWrap}>
                  <Text style={styles.dayPriceKicker}>Entrada del día</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.dayPriceBig, { color: accent }]}>{money(gym.price)}</Text>
                </View>

                <MethodPicker method={method} setMethod={setMethod} />

                <PrimaryButton
                  style={{ marginTop: 20 }}
                  icon={<CheckIcon size={22} color={colors.ink} />}
                  onPress={() => {
                    const e = gym.addEntry(c, method)
                    onDone(`${c.name} registrado · ${money(e.amount)}`)
                  }}
                >
                  Cobrar y registrar
                </PrimaryButton>

                <Text style={styles.plansHint}>
                  Si viene seguido, la membresía le sale más barata.{' '}
                  <Text
                    onPress={() => setMode('plan')}
                    style={[styles.plansLink, { color: accent }]}
                  >
                    Ver planes
                  </Text>
                </Text>
              </>
            )}
          </>
        )}

        {mode === 'plan' && plan && (
          <>
            <View style={styles.plansStack}>
              {gym.plans.map((p) => {
                const active = p.id === planId
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => setPlanId(p.id)}
                    style={[
                      styles.planOption,
                      active
                        ? { borderColor: accent, backgroundColor: alpha(accent, 0.08) }
                        : { borderColor: 'rgba(255,255,255,0.1)' },
                    ]}
                  >
                    <View
                      style={[
                        styles.radioOuter,
                        active
                          ? { borderColor: accent, backgroundColor: accent }
                          : { borderColor: 'rgba(255,255,255,0.2)' },
                      ]}
                    >
                      {active && <CheckIcon size={12} color={colors.ink} strokeWidth={2.5} />}
                    </View>
                    <View style={styles.planOptionBody}>
                      <Text style={styles.planOptionTitle}>{p.name}</Text>
                      <Text style={styles.planOptionMeta}>
                        {p.days} días · {money(p.price / p.days)} por día
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.planOptionPrice,
                        { color: active ? accent : colors.bone },
                      ]}
                    >
                      {money(p.price)}
                    </Text>
                  </Pressable>
                )
              })}
            </View>

            {canLoadPaid && (
              <Pressable
                onPress={() => setAlreadyPaid(!alreadyPaid)}
                style={[styles.checkboxRow, { marginTop: 12 }]}
              >
                <View
                  style={[
                    styles.checkboxBox,
                    alreadyPaid
                      ? { borderColor: accent, backgroundColor: accent }
                      : { borderColor: 'rgba(255,255,255,0.25)' },
                  ]}
                >
                  {alreadyPaid && <CheckIcon size={14} color={colors.ink} strokeWidth={2.6} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.checkboxLabel}>Ya la pagó antes (estaba en el cuaderno)</Text>
                  <Text style={styles.checkboxHint}>No se cobra en la caja de hoy.</Text>
                </View>
              </Pressable>
            )}

            {loadingPaid && (
              <View style={styles.paidBox}>
                <Text style={styles.paidLabel}>¿Hace cuántos días la pagó?</Text>
                <View style={styles.stepperRow}>
                  <Pressable
                    accessibilityLabel="Un día menos"
                    disabled={paidDaysAgo <= 0}
                    onPress={() => setDaysAgo(Math.max(paidDaysAgo - 1, 0))}
                    style={[styles.stepperBtn, paidDaysAgo <= 0 && { opacity: 0.35 }]}
                  >
                    <Text style={styles.stepperBtnText}>−</Text>
                  </Pressable>
                  <View style={styles.stepperValue}>
                    <Text style={[styles.stepperNum, { color: accent }]}>{paidDaysAgo}</Text>
                    <Text style={styles.stepperUnit}>
                      {paidDaysAgo === 0 ? 'hoy' : paidDaysAgo === 1 ? 'día' : 'días'}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityLabel="Un día más"
                    disabled={paidDaysAgo >= maxDaysAgo}
                    onPress={() => setDaysAgo(Math.min(paidDaysAgo + 1, maxDaysAgo))}
                    style={[styles.stepperBtn, paidDaysAgo >= maxDaysAgo && { opacity: 0.35 }]}
                  >
                    <Text style={styles.stepperBtnText}>+</Text>
                  </Pressable>
                </View>
                <View style={styles.quickRow}>
                  {[7, 15, 30, 60]
                    .filter((n) => n <= maxDaysAgo)
                    .map((n) => {
                      const on = paidDaysAgo === n
                      return (
                        <Pressable
                          key={n}
                          onPress={() => setDaysAgo(n)}
                          style={[
                            styles.quickChip,
                            on
                              ? { borderColor: accent, backgroundColor: alpha(accent, 0.1) }
                              : { borderColor: 'rgba(255,255,255,0.1)' },
                          ]}
                        >
                          <Text style={[styles.quickChipText, { color: on ? accent : colors.fog }]}>
                            {n} días
                          </Text>
                        </Pressable>
                      )
                    })}
                </View>
                <Text style={styles.paidStart}>
                  Empezó el{' '}
                  <Text style={styles.validUntilDate}>
                    {shortDate(paidMembershipStart(paidDaysAgo))}
                  </Text>
                </Text>
              </View>
            )}

            <View style={styles.validUntilRow}>
              <CrownIcon size={16} color={accent} />
              <Text style={styles.validUntilText}>
                {isMember ? 'Se suma al final de la actual. ' : ''}Vigente hasta{' '}
                <Text style={styles.validUntilDate}>
                  {shortDate(loadingPaid ? paidMembershipEnd(plan, paidDaysAgo) : planEnd(c, plan))}
                </Text>
              </Text>
            </View>

            {!loadingPaid && (
              <View style={{ marginTop: 16 }}>
                <MethodPicker method={method} setMethod={setMethod} />
              </View>
            )}

            {!isMember && (
              <Pressable
                onPress={() => setAlsoEnter(!alsoEnter)}
                style={styles.checkboxRow}
              >
                <View
                  style={[
                    styles.checkboxBox,
                    alsoEnter
                      ? { borderColor: accent, backgroundColor: accent }
                      : { borderColor: 'rgba(255,255,255,0.25)' },
                  ]}
                >
                  {alsoEnter && <CheckIcon size={14} color={colors.ink} strokeWidth={2.6} />}
                </View>
                <Text style={styles.checkboxLabel}>Registrar también la entrada de hoy</Text>
              </Pressable>
            )}

            <PrimaryButton
              style={{ marginTop: 20 }}
              icon={<CrownIcon size={22} color={colors.ink} />}
              onPress={() => {
                if (loadingPaid) {
                  const { membership } = gym.registerPaidMembership(
                    c,
                    plan,
                    paidDaysAgo,
                    alsoEnter,
                  )
                  onDone(
                    `Membresía ${plan.name.toLowerCase()} cargada · vence ${shortDate(membership.end)}`,
                  )
                  return
                }
                const { membership } = gym.sellMembership(
                  c,
                  plan,
                  method,
                  !isMember && alsoEnter,
                )
                onDone(
                  `Membresía ${plan.name.toLowerCase()} activa hasta ${shortDate(membership.end)}`,
                )
              }}
            >
              {loadingPaid ? 'Registrar sin cobrar' : `Cobrar ${money(plan.price)}`}
            </PrimaryButton>
          </>
        )}

        {!initialClientId && (
          <Pressable
            onPress={() => {
              setMode('entry')
              setStep({ kind: 'search' })
            }}
            style={styles.secondaryLinkBtn}
          >
            <Text style={styles.secondaryLinkText}>Elegir otro cliente</Text>
          </Pressable>
        )}
      </Sheet>
    )
  }

  if (step.kind === 'new') {
    const baseNameErr = validateClientName(form.name)
    const isDupName =
      !baseNameErr &&
      hasDuplicateClientName(
        form.name,
        gym.clients.map((c) => c.name),
      )
    const nameErr =
      baseNameErr ??
      (isDupName ? 'Ya existe un cliente registrado con este nombre y apellido.' : null)
    const phoneErr =
      validatePhone(form.phone) ??
      (form.phone.length === 10 && gym.clients.some((c) => onlyDigits(c.phone) === form.phone)
        ? 'Ya existe un cliente registrado con este teléfono.'
        : null)
    const cedulaErr =
      validateCedula(form.cedula) ??
      (form.cedula.length === 10 && gym.clients.some((c) => onlyDigits(c.cedula) === form.cedula)
        ? 'Ya existe un cliente registrado con esta cédula.'
        : null)

    const showNameErr = (submitted || touched.name || isDupName) && !!nameErr
    const showPhoneErr = (submitted || touched.phone) && !!phoneErr
    const showCedulaErr = (submitted || touched.cedula) && !!cedulaErr

    const saveNewClient = () => {
      setSubmitted(true)
      if (nameErr || phoneErr || cedulaErr) return
      const c = gym.addClient({
        name: cleanPersonName(form.name),
        phone: form.phone,
        cedula: form.cedula,
      })
      setSubmitted(false)
      setTouched({ name: false, phone: false, cedula: false })
      setStep({ kind: 'confirm', id: c.id })
    }

    return (
      <Sheet title="Cliente nuevo" onClose={onClose}>
        <View style={styles.newForm}>
          <View>
            <Label>Nombre completo</Label>
            <StyledInput
              autoFocus
              value={form.name}
              onChangeText={(name) => setForm({ ...form, name })}
              onBlur={() => setTouched((t) => ({ ...t, name: true }))}
              containerStyle={showNameErr ? styles.inputErrorBorder : undefined}
              placeholder="Ej. Juan Pérez"
            />
            {showNameErr && <Text style={styles.fieldErr}>{nameErr}</Text>}
          </View>
          <View>
            <Label>Teléfono</Label>
            <StyledInput
              keyboardType="phone-pad"
              maxLength={10}
              value={form.phone}
              onChangeText={(phone) => setForm({ ...form, phone: onlyDigits(phone, 10) })}
              onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
              containerStyle={showPhoneErr ? styles.inputErrorBorder : undefined}
              placeholder="0991234567"
            />
            {showPhoneErr && <Text style={styles.fieldErr}>{phoneErr}</Text>}
          </View>
          <View>
            <Label>Cédula</Label>
            <StyledInput
              keyboardType="numeric"
              maxLength={10}
              value={form.cedula}
              onChangeText={(cedula) => setForm({ ...form, cedula: onlyDigits(cedula, 10) })}
              onBlur={() => setTouched((t) => ({ ...t, cedula: true }))}
              containerStyle={showCedulaErr ? styles.inputErrorBorder : undefined}
              placeholder="1710034065"
            />
            {showCedulaErr && <Text style={styles.fieldErr}>{cedulaErr}</Text>}
          </View>
        </View>

        <PrimaryButton style={{ marginTop: 20 }} onPress={saveNewClient}>
          Guardar y continuar
        </PrimaryButton>

        <Pressable
          onPress={() => {
            setSubmitted(false)
            setTouched({ name: false, phone: false, cedula: false })
            setStep({ kind: 'search' })
          }}
          style={styles.secondaryLinkBtn}
        >
          <Text style={styles.secondaryLinkText}>Volver a la búsqueda</Text>
        </Pressable>
      </Sheet>
    )
  }

  return (
    <Sheet title="¿Quién entra?" onClose={onClose}>
      <StyledInput
        autoFocus
        leftIcon={<SearchIcon size={20} color={colors.fog} />}
        placeholder="Nombre, cédula o teléfono"
        value={q}
        onChangeText={setQ}
      />

      <Pressable
        onPress={() => {
          setSubmitted(false)
          setTouched({ name: false, phone: false, cedula: false })
          setForm({ ...form, name: q.trim() && results.length === 0 ? q.trim() : form.name })
          setStep({ kind: 'new' })
        }}
        style={[
          styles.newClientDashBtn,
          { borderColor: alpha(accent, 0.5), backgroundColor: alpha(accent, 0.05) },
        ]}
      >
        <PlusIcon size={20} color={accent} />
        <Text style={[styles.newClientDashText, { color: accent }]}>Cliente nuevo</Text>
      </Pressable>

      <Text style={styles.resultsLabel}>{q ? 'Resultados' : 'Clientes'}</Text>
      <View style={styles.resultsList}>
        {results.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => {
              setMode('entry')
              setStep({ kind: 'confirm', id: c.id })
            }}
            style={({ pressed }) => [
              styles.resultRow,
              pressed && { backgroundColor: 'rgba(255,255,255,0.05)' },
            ]}
          >
            <Avatar name={c.name} />
            <View style={styles.resultMeta}>
              <Text style={styles.resultName} numberOfLines={1}>
                {c.name}
              </Text>
              <Text style={styles.resultPhone}>{c.phone}</Text>
            </View>
            <MemberBadge client={c} compact />
          </Pressable>
        ))}
        {results.length === 0 && (
          <Text style={styles.noMatchText}>No encontramos a nadie con &quot;{q}&quot;.</Text>
        )}
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  methodGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  methodBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
  },
  methodText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
    textTransform: 'capitalize',
  },
  confirmClientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  confirmClientMeta: {
    flex: 1,
    minWidth: 0,
  },
  confirmClientName: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 18,
    color: colors.bone,
  },
  confirmBadgesRow: {
    marginTop: 6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  membershipDateNote: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  modeTabs: {
    marginTop: 20,
    flexDirection: 'row',
    borderRadius: 16,
    backgroundColor: colors.ink,
    padding: 4,
  },
  modeTab: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  modeTabActive: {
    backgroundColor: colors.bone,
  },
  modeTabText: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
    color: colors.fog,
  },
  modeTabTextActive: {
    color: colors.ink,
  },
  warnBannerAmber: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 8,
    borderRadius: 16,
    backgroundColor: alpha(colors.amber, 0.12),
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  warnBannerAmberText: {
    flex: 1,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.amber,
  },
  warnBannerEmber: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 8,
    borderRadius: 16,
    backgroundColor: alpha(colors.ember, 0.12),
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  warnBannerEmberText: {
    flex: 1,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ember,
  },
  includedCard: {
    marginTop: 20,
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
  },
  includedIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  includedTitle: {
    marginTop: 12,
    fontFamily: fonts.displayBold,
    fontSize: 30,
    lineHeight: 32,
    textTransform: 'uppercase',
  },
  includedSub: {
    marginTop: 6,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
    textAlign: 'center',
  },
  upsellBanner: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    backgroundColor: alpha(colors.amber, 0.12),
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  upsellText: {
    flex: 1,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.amber,
  },
  dayPriceWrap: {
    marginVertical: 24,
    alignItems: 'center',
  },
  dayPriceKicker: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    color: colors.fog,
  },
  dayPriceBig: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 84,
    lineHeight: 82,
  },
  plansHint: {
    marginTop: 12,
    textAlign: 'center',
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  plansLink: {
    fontFamily: fonts.sansSemiBold,
    textDecorationLine: 'underline',
  },
  plansStack: {
    marginTop: 20,
    gap: 10,
  },
  planOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planOptionBody: {
    flex: 1,
  },
  planOptionTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 20,
    lineHeight: 22,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  planOptionMeta: {
    marginTop: 3,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  planOptionPrice: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
    lineHeight: 32,
  },
  validUntilRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  validUntilText: {
    flex: 1,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  validUntilDate: {
    fontFamily: fonts.sansSemiBold,
    color: colors.bone,
  },
  checkboxRow: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    backgroundColor: colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxLabel: {
    flex: 1,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.bone,
  },
  checkboxHint: {
    marginTop: 2,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  paidBox: {
    marginTop: 12,
    borderRadius: 16,
    backgroundColor: colors.ink,
    padding: 16,
  },
  paidLabel: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.fog,
  },
  stepperRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stepperBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: {
    fontFamily: fonts.sansBold,
    fontSize: 24,
    color: colors.bone,
  },
  stepperValue: {
    flex: 1,
    alignItems: 'center',
  },
  stepperNum: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 44,
    lineHeight: 46,
  },
  stepperUnit: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
    color: colors.fog,
  },
  quickRow: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  quickChipText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
  },
  paidStart: {
    marginTop: 12,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  secondaryLinkBtn: {
    marginTop: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  secondaryLinkText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  newForm: {
    gap: 12,
  },
  newClientDashBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  newClientDashText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
  },
  resultsLabel: {
    marginTop: 20,
    marginBottom: 8,
    fontFamily: fonts.sansBold,
    fontSize: 12,
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    color: colors.fog,
  },
  resultsList: {
    gap: 4,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  resultMeta: {
    flex: 1,
    minWidth: 0,
  },
  resultName: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
    color: colors.bone,
  },
  resultPhone: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
    marginTop: 1,
  },
  noMatchText: {
    paddingVertical: 24,
    textAlign: 'center',
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  inputErrorBorder: {
    borderColor: colors.ember,
  },
  fieldErr: {
    marginTop: 6,
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    color: colors.ember,
  },
})

