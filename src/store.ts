import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppState } from 'react-native'
import {
  deleteCashMovement,
  deleteClosing,
  deleteEntry,
  deleteStaffAccount,
  deleteStaffMember,
  fetchAccount,
  invokeEdgeFunction,
  saveBilling,
  saveCashMovement,
  saveClient,
  saveClosing,
  saveEntry,
  saveOpening,
  savePayment,
  savePlans,
  setStaffActive,
  updateGym,
  purgeClients,
  type Account,
} from './db'
import { supabase, supabaseConfigured } from './supabase'
import { cleanPersonName } from './validation'

export const SOON_DAYS = 5
export const ACCENTS = ['#c9f23a', '#3ee0ff', '#ff9a3d', '#ff5fa2', '#a98bff']

export type Plan = { id: string; name: string; days: number; price: number }
export type Membership = { planId: string; planName: string; start: number; end: number }
export type Client = {
  id: string
  name: string
  phone: string
  cedula: string
  createdAt: number
  membership?: Membership
}
export type Method = 'efectivo' | 'transferencia'
// day = entrada pagada del día, member = entrada de socio (sin cobro), sale = venta de membresía
export type Kind = 'day' | 'member' | 'sale'
export type Entry = {
  id: string
  clientId: string
  name: string
  amount: number
  method: Method
  kind: Kind
  note?: string
  ts: number
}
export type Closing = { day: string; expected: number; counted: number; ts: number }
export type Opening = { day: string; amount: number; ts: number }

export type StaffMember = {
  id: string
  name: string
  email: string
  password: string
  active: boolean
  createdAt: number
}
export type CashMoveKind = 'deposit' | 'withdrawal'
export type CashMovement = {
  id: string
  kind: CashMoveKind
  amount: number
  note: string
  ts: number
}

export type Payment = {
  id: string
  ts: number
  amount: number
  concept: 'Instalación asistida' | 'Mensualidad'
}
export type Billing = {
  /** El gimnasio contrató la instalación asistida (opcional). Si es false, no hay nada que cobrar por eso. */
  assisted: boolean
  setupFee: number
  setupPaid: boolean
  monthly: number
  trialEnds: number
  paidUntil: number
  suspended: boolean
  payments: Payment[]
}
export type Session =
  | { role: 'admin' }
  | { role: 'gym'; gymId: string }
  | { role: 'receptionist'; gymId: string; staffId: string }
  | null

export const DEFAULT_SETUP = 100
export const DEFAULT_MONTHLY = 15
export const TRIAL_DAYS = 7

export type GymData = {
  id: string
  /** Días tras los que se borra un cliente de un solo día que no volvió (0 = nunca). */
  purgeDays: number
  lastPurge?: { ts: number; count: number }
  email: string
  password: string
  billing: Billing
  name: string
  city: string
  price: number
  accent: string
  logo?: string
  plans: Plan[]
  clients: Client[]
  entries: Entry[]
  closings: Closing[]
  openings: Opening[]
  staff: StaffMember[]
  cashMovements: CashMovement[]
}
type Root = { gyms: GymData[]; session: Session }

const DAY = 86400000
let seq = 0
const uid = (p: string) =>
  `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${(seq++).toString(36)}`

export const DEFAULT_PLANS: Plan[] = [
  { id: 'semanal', name: 'Semanal', days: 7, price: 10 },
  { id: 'mensual', name: 'Mensual', days: 30, price: 25 },
  { id: 'trimestral', name: 'Trimestral', days: 90, price: 65 },
]

export const startOfDay = (ts: number) => {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
export const endOfDay = (ts: number) => startOfDay(ts) + DAY - 1

export const dayKey = (ts: number) => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const money = (n: number) => `$${n.toFixed(2)}`

const WEEKDAYS_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const WEEKDAYS_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const MONTHS_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

export const timeOf = (ts: number) => {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const shortDate = (ts: number) => {
  const d = new Date(ts)
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
}

export const longDate = (ts: number) => {
  const d = new Date(ts)
  return `${WEEKDAYS_LONG[d.getDay()]}, ${d.getDate()} de ${MONTHS_LONG[d.getMonth()]}`
}

export const weekdayShort = (ts: number) => {
  const d = new Date(ts)
  return WEEKDAYS_SHORT[d.getDay()]
}

export type MemberState = 'none' | 'active' | 'soon' | 'expired'
export function memberStatus(c: Client, now = Date.now()) {
  const m = c.membership
  if (!m) return { state: 'none' as MemberState, daysLeft: 0, plan: undefined, end: 0 }
  const plan = { name: m.planName }
  if (now > m.end) {
    return {
      state: 'expired' as MemberState,
      daysLeft: -Math.ceil((now - m.end) / DAY),
      plan,
      end: m.end,
    }
  }
  const daysLeft = Math.ceil((m.end - now) / DAY)
  return { state: (daysLeft <= SOON_DAYS ? 'soon' : 'active') as MemberState, daysLeft, plan, end: m.end }
}

/** Fecha en que vencería la membresía si se vende/renueva ahora. */
export function planEnd(client: Client, plan: Plan, now = Date.now()) {
  const cur = client.membership
  const base = cur && cur.end > now ? cur.end + 1 : startOfDay(now)
  return endOfDay(base + (plan.days - 1) * DAY)
}

/** Inicio (00:00) del día en que se pagó una membresía hace `daysAgo` días. */
export function paidMembershipStart(daysAgo: number, now = Date.now()) {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - daysAgo)
  return d.getTime()
}

/** Vencimiento de una membresía ya pagada que empezó hace `daysAgo` días. */
export function paidMembershipEnd(plan: Plan, daysAgo: number, now = Date.now()) {
  return endOfDay(paidMembershipStart(daysAgo, now) + (plan.days - 1) * DAY)
}

/**
 * Cuándo se borra un cliente de un solo día. Devuelve null si está protegido:
 * tiene o tuvo membresía, o volvió más de una vez (cliente frecuente).
 */
export function purgeDate(g: GymData, c: Client): number | null {
  if (!g.purgeDays || c.membership) return null
  const visits = g.entries.filter((e) => e.clientId === c.id && e.kind !== 'sale')
  if (visits.length > 1) return null
  const last = visits.length ? visits[0].ts : c.createdAt
  return last + g.purgeDays * DAY
}

/** Elimina clientes vencidos de todos los gimnasios. Los pagos quedan en caja, sin datos personales. */
export function purgeStale(r: Root, now = Date.now()): Root {
  let changed = false
  const gyms = r.gyms.map((g) => {
    const gone = g.clients.filter((c) => {
      const d = purgeDate(g, c)
      return d !== null && now >= d
    })
    if (!gone.length) return g
    changed = true
    const ids = new Set(gone.map((c) => c.id))
    return {
      ...g,
      clients: g.clients.filter((c) => !ids.has(c.id)),
      entries: g.entries.map((e) =>
        ids.has(e.clientId) ? { ...e, clientId: 'deleted', name: 'Cliente de un día' } : e,
      ),
      lastPurge: { ts: now, count: gone.length },
    }
  })
  return changed ? { ...r, gyms } : r
}

/** Resumen de ventas y movimientos de efectivo en caja para un día. */
export function cashSummaryForDay(g: GymData, day = dayKey(Date.now())) {
  const entries = g.entries.filter((e) => dayKey(e.ts) === day)
  const moves = g.cashMovements.filter((m) => dayKey(m.ts) === day)
  const openings = (g.openings ?? []).filter((o) => o.day === day)
  const salesTotal = entries.reduce((s, e) => s + e.amount, 0)
  const cashSales = entries
    .filter((e) => e.method === 'efectivo')
    .reduce((s, e) => s + e.amount, 0)
  const transferSales = salesTotal - cashSales
  const opening = openings.reduce((s, o) => s + o.amount, 0)
  const deposits = moves
    .filter((m) => m.kind === 'deposit')
    .reduce((s, m) => s + m.amount, 0)
  const withdrawals = moves
    .filter((m) => m.kind === 'withdrawal')
    .reduce((s, m) => s + m.amount, 0)
  const cashInDrawer = Math.round((opening + cashSales + deposits - withdrawals) * 100) / 100
  return {
    entries,
    moves,
    openings,
    salesTotal,
    cashSales,
    transferSales,
    opening,
    deposits,
    withdrawals,
    cashInDrawer,
  }
}

/** Totales de hoy de un gimnasio (para el resumen multi-sede). */
export function todayStats(g: GymData) {
  const key = dayKey(Date.now())
  const es = g.entries.filter((e) => dayKey(e.ts) === key)
  return {
    total: es.reduce((s, e) => s + e.amount, 0),
    visits: es.filter((e) => e.kind !== 'sale').length,
    members: g.clients.filter((c) => ['active', 'soon'].includes(memberStatus(c).state)).length,
  }
}

export type BillingState = 'trial' | 'active' | 'soon' | 'overdue' | 'suspended'
export type Access = 'full' | 'readonly' | 'blocked'
export type Stage = 'grace' | 'readonly' | 'blocked'

/** Política de cobro: aviso 7 días antes, gracia, solo lectura y bloqueo total. */
export const BILLING_SOON = 7
export const GRACE_DAYS = 5
export const BLOCK_DAYS = 15

/** Un recepcionista solo puede borrar entradas recientes (para corregir errores).
 *  La base de datos aplica la misma regla (migración 0004). */
export const STAFF_EDIT_WINDOW = 15 * 60 * 1000
export const canStaffEditEntry = (ts: number, now = Date.now()) => now - ts <= STAFF_EDIT_WINDOW

export function billingStatus(g: GymData, now = Date.now()) {
  const b = g.billing
  const out = (
    state: BillingState,
    days: number,
    until: number,
    access: Access = 'full',
    stage?: Stage,
  ) => ({
    state,
    days,
    until,
    access,
    stage,
  })
  if (b.suspended) return out('suspended', 0, b.paidUntil, 'blocked')
  if (b.paidUntil > now) {
    const days = Math.ceil((b.paidUntil - now) / DAY)
    return out(days <= BILLING_SOON ? 'soon' : 'active', days, b.paidUntil)
  }
  if (b.trialEnds > now && !b.payments.some((p) => p.concept === 'Mensualidad')) {
    return out('trial', Math.ceil((b.trialEnds - now) / DAY), b.trialEnds)
  }
  const since = Math.max(b.paidUntil, b.trialEnds)
  const days = Math.max(1, Math.ceil((now - since) / DAY))
  if (days > BLOCK_DAYS) return out('overdue', days, since, 'blocked', 'blocked')
  if (days > GRACE_DAYS) return out('overdue', days, since, 'readonly', 'readonly')
  return out('overdue', days, since, 'full', 'grace')
}

export const BILLING_LABEL: Record<BillingState, string> = {
  trial: 'En prueba',
  active: 'Al día',
  soon: 'Por vencer',
  overdue: 'Vencido',
  suspended: 'Suspendido',
}

function initialState(): Root {
  return { gyms: [], session: null }
}

function translateAuthError(raw: string): string {
  const msg = raw.trim()
  const low = msg.toLowerCase()
  if (low.includes('different from the old password') || low.includes('same_password')) {
    return 'La nueva contraseña debe ser diferente a la anterior.'
  }
  if (low.includes('password should be at least') || low.includes('weak_password')) {
    return 'La contraseña debe tener al menos 8 caracteres.'
  }
  if (low.includes('invalid login') || low.includes('invalid_credentials')) {
    return 'Correo o contraseña incorrectos.'
  }
  if (low.includes('email not confirmed')) {
    return 'Debes confirmar tu correo antes de entrar.'
  }
  if (
    low.includes('already registered') ||
    low.includes('already been registered') ||
    low.includes('user already exists') ||
    low.includes('email address has already been registered')
  ) {
    return 'Ese correo ya está registrado.'
  }
  if (
    low.includes('rate limit') ||
    low.includes('security purposes') ||
    low.includes('too many requests')
  ) {
    return 'Por seguridad debes esperar unos segundos antes de volver a intentarlo.'
  }
  if (low.includes('expired') || (low.includes('token') && low.includes('invalid'))) {
    return 'El código es incorrecto o expiró.'
  }
  if (low.includes('unable to validate email') || low.includes('invalid email')) {
    return 'Escribe un correo electrónico válido.'
  }
  if (low.includes('user not found')) {
    return 'No existe una cuenta con ese correo.'
  }
  if (low.includes('not authorized') || low.includes('smtp')) {
    return 'Falta activar el servidor SMTP en Supabase (Authentication → Emails → SMTP Settings).'
  }
  if (low.includes('network request failed') || low.includes('failed to fetch')) {
    return 'Sin conexión a internet. Revisa tu red e inténtalo de nuevo.'
  }
  return msg
}

const EMPTY_GYM: GymData = {
  id: 'empty',
  purgeDays: 2,
  email: '',
  password: '',
  billing: {
    assisted: false,
    setupFee: DEFAULT_SETUP,
    setupPaid: false,
    monthly: DEFAULT_MONTHLY,
    trialEnds: 0,
    paidUntil: 0,
    suspended: false,
    payments: [],
  },
  name: 'GymRay',
  city: '',
  price: 2.5,
  accent: ACCENTS[0],
  plans: DEFAULT_PLANS,
  clients: [],
  entries: [],
  closings: [],
  openings: [],
  staff: [],
  cashMovements: [],
}

export function useGym() {
  const [root, setRoot] = useState<Root>(initialState)
  const [hydrated, setHydrated] = useState(false)
  const hydratedRef = useRef(false)

  const applyAccount = useCallback((account: Account) => {
    setRoot({ gyms: account.gyms, session: account.session })
  }, [])

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getUser()
    if (!data.user) return
    const account = await fetchAccount(data.user.id)
    setRoot({ gyms: account.gyms, session: account.session })
  }, [])

  useEffect(() => {
    let active = true
    const boot = async () => {
      try {
        if (supabaseConfigured) {
          const { data } = await supabase.auth.getSession()
          if (data.session?.user) {
            const account = await fetchAccount(data.session.user.id)
            if (active) applyAccount(account)
          }
        }
      } catch (e) {
        console.warn('[supabase] session', e)
      } finally {
        if (active) {
          hydratedRef.current = true
          setHydrated(true)
        }
      }
    }
    void boot()

    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && active) setRoot(initialState())
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [applyAccount])

  // Limpieza automática de clientes de un solo día (en memoria y en Supabase).
  useEffect(() => {
    const t = setInterval(() => {
      setRoot((r) => {
        const next = purgeStale(r)
        if (next === r) return r
        for (const g of next.gyms) {
          const prev = r.gyms.find((x) => x.id === g.id)
          if (!prev) continue
          const kept = new Set(g.clients.map((c) => c.id))
          const gone = prev.clients.filter((c) => !kept.has(c.id)).map((c) => c.id)
          if (gone.length) void purgeClients(g.id, gone)
        }
        return next
      })
    }, 5 * 60 * 1000)
    return () => clearInterval(t)
  }, [])

  const isOwner = root.session?.role === 'gym'
  const isReceptionist = root.session?.role === 'receptionist'
  const activeId =
    root.session?.role === 'gym' || root.session?.role === 'receptionist'
      ? root.session.gymId
      : root.gyms[0]?.id
  const active = useMemo(
    () => root.gyms.find((g) => g.id === activeId) ?? root.gyms[0] ?? EMPTY_GYM,
    [root.gyms, activeId],
  )
  const staffId = root.session?.role === 'receptionist' ? root.session.staffId : null
  const currentStaff = useMemo(
    () => (staffId ? active.staff.find((s) => s.id === staffId) : undefined),
    [active.staff, staffId],
  )
  const currentGymId =
    root.session?.role === 'gym' || root.session?.role === 'receptionist'
      ? root.session.gymId
      : null

  // Sincronización multi-dispositivo (Realtime + volver a primer plano).
  const lastLocalWriteRef = useRef(0)
  const markLocalWrite = useCallback(() => {
    lastLocalWriteRef.current = Date.now()
  }, [])

  useEffect(() => {
    if (!supabaseConfigured || !root.session) return
    let timer: ReturnType<typeof setTimeout> | null = null
    const scheduleRefresh = () => {
      if (timer) clearTimeout(timer)
      const elapsed = Date.now() - lastLocalWriteRef.current
      const wait = elapsed < 1500 ? 1800 : 600
      timer = setTimeout(() => {
        void refresh()
      }, wait)
    }

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') scheduleRefresh()
    })

    if (!currentGymId) {
      return () => {
        if (timer) clearTimeout(timer)
        sub.remove()
      }
    }

    const tables = [
      'gyms',
      'billing',
      'plans',
      'clients',
      'entries',
      'closings',
      'openings',
      'cash_movements',
      'gym_members',
      'payments',
    ]
    const channel = supabase.channel(`gym-sync-${currentGymId}`)
    for (const table of tables) {
      const filter = table === 'gyms' ? `id=eq.${currentGymId}` : `gym_id=eq.${currentGymId}`
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter },
        scheduleRefresh,
      )
    }
    channel.subscribe()

    return () => {
      if (timer) clearTimeout(timer)
      sub.remove()
      void supabase.removeChannel(channel)
    }
  }, [currentGymId, root.session, refresh])

  /** Aplica un cambio al gimnasio con sesión iniciada (dueño o recepcionista). */
  const upd = useCallback(
    (fn: (g: GymData) => GymData) => {
      markLocalWrite()
      setRoot((r) => {
        const id =
          r.session?.role === 'gym' || r.session?.role === 'receptionist' ? r.session.gymId : null
        if (!id) return r
        return { ...r, gyms: r.gyms.map((g) => (g.id === id ? fn(g) : g)) }
      })
    },
    [markLocalWrite],
  )

  /** Aplica un cambio exclusivo del dueño del gimnasio. */
  const updOwner = useCallback(
    (fn: (g: GymData) => GymData) => {
      markLocalWrite()
      setRoot((r) => {
        if (r.session?.role !== 'gym') return r
        const id = r.session.gymId
        return { ...r, gyms: r.gyms.map((g) => (g.id === id ? fn(g) : g)) }
      })
    },
    [markLocalWrite],
  )

  const addClient = useCallback(
    (data: { name: string; phone: string; cedula: string }) => {
      const client: Client = {
        id: uid('c'),
        createdAt: Date.now(),
        ...data,
        name: cleanPersonName(data.name),
      }
      upd((g) => ({ ...g, clients: [client, ...g.clients] }))
      if (currentGymId) void saveClient(currentGymId, client)
      return client
    },
    [upd, currentGymId],
  )

  /** Entrada de un cliente: pagada del día o gratis si es socio activo. */
  const addEntry = useCallback(
    (client: Client, method: Method, free = false) => {
      const entry: Entry = {
        id: uid('e'),
        clientId: client.id,
        name: client.name,
        amount: free ? 0 : active.price,
        method,
        kind: free ? 'member' : 'day',
        ts: Date.now(),
      }
      upd((g) => ({ ...g, entries: [...g.entries, entry] }))
      if (currentGymId) void saveEntry(currentGymId, entry)
      return entry
    },
    [upd, active.price, currentGymId],
  )

  /** Vende o renueva una membresía. Si sigue vigente, se suma al final de la actual. */
  const sellMembership = useCallback(
    (client: Client, plan: Plan, method: Method, alsoEnter: boolean) => {
      const now = Date.now()
      const cur = client.membership
      const stillValid = !!cur && cur.end > now
      const membership: Membership = {
        planId: plan.id,
        planName: plan.name,
        start: stillValid ? cur!.start : startOfDay(now),
        end: planEnd(client, plan, now),
      }
      const sale: Entry = {
        id: uid('e'),
        clientId: client.id,
        name: client.name,
        amount: plan.price,
        method,
        kind: 'sale',
        note: plan.name,
        ts: now,
      }
      const visit: Entry | null = alsoEnter
        ? { ...sale, id: uid('e'), amount: 0, kind: 'member', note: undefined, ts: now + 1 }
        : null
      upd((g) => ({
        ...g,
        clients: g.clients.map((c) => (c.id === client.id ? { ...c, membership } : c)),
        entries: visit ? [...g.entries, sale, visit] : [...g.entries, sale],
      }))
      if (currentGymId) {
        void saveClient(currentGymId, { ...client, membership })
        void saveEntry(currentGymId, sale)
        if (visit) void saveEntry(currentGymId, visit)
      }
      return { membership, plan }
    },
    [upd, currentGymId],
  )

  /**
   * Carga una membresía que el cliente ya pagó antes de usar la app (por ejemplo, anotada en
   * el cuaderno). Empieza hace `daysAgo` días y no genera venta: ese dinero no entra en la caja
   * de hoy.
   */
  const registerPaidMembership = useCallback(
    (client: Client, plan: Plan, daysAgo: number, alsoEnter: boolean) => {
      const now = Date.now()
      const membership: Membership = {
        planId: plan.id,
        planName: plan.name,
        start: paidMembershipStart(daysAgo, now),
        end: paidMembershipEnd(plan, daysAgo, now),
      }
      const visit: Entry | null =
        alsoEnter && membership.end > now
          ? {
              id: uid('e'),
              clientId: client.id,
              name: client.name,
              amount: 0,
              method: 'efectivo',
              kind: 'member',
              ts: now,
            }
          : null
      upd((g) => ({
        ...g,
        clients: g.clients.map((c) => (c.id === client.id ? { ...c, membership } : c)),
        entries: visit ? [...g.entries, visit] : g.entries,
      }))
      if (currentGymId) {
        void saveClient(currentGymId, { ...client, membership })
        if (visit) void saveEntry(currentGymId, visit)
      }
      return { membership, plan }
    },
    [upd, currentGymId],
  )

  const removeEntry = useCallback(
    (id: string) => {
      upd((g) => ({ ...g, entries: g.entries.filter((e) => e.id !== id) }))
      void deleteEntry(id)
    },
    [upd],
  )

  const closeDay = useCallback(
    (expected: number, counted: number) => {
      const c: Closing = { day: dayKey(Date.now()), expected, counted, ts: Date.now() }
      upd((g) => ({ ...g, closings: [...g.closings.filter((x) => x.day !== c.day), c] }))
      if (currentGymId) void saveClosing(currentGymId, c)
    },
    [upd, currentGymId],
  )

  const openDay = useCallback(
    (amount: number) => {
      const now = Date.now()
      const today = dayKey(now)
      const opening: Opening = {
        day: today,
        amount: Math.round(amount * 100) / 100,
        ts: now,
      }
      updOwner((g) => ({
        ...g,
        closings: g.closings.filter((x) => x.day !== today),
        openings: [...(g.openings ?? []).filter((x) => x.day !== today), opening],
      }))
      if (currentGymId) {
        void saveOpening(currentGymId, opening)
        void deleteClosing(currentGymId, today)
      }
    },
    [updOwner, currentGymId],
  )

  const updateSettings = useCallback(
    (patch: Partial<Pick<GymData, 'name' | 'city' | 'price' | 'accent' | 'logo' | 'plans' | 'purgeDays'>>) => {
      updOwner((g) => ({ ...g, ...patch }))
      if (!currentGymId) return
      const row: Record<string, unknown> = {}
      if (patch.name !== undefined) row.name = patch.name
      if (patch.city !== undefined) row.city = patch.city
      if (patch.price !== undefined) row.price = patch.price
      if (patch.accent !== undefined) row.accent = patch.accent
      if (patch.logo !== undefined) row.logo = patch.logo ?? null
      if (patch.purgeDays !== undefined) row.purge_days = patch.purgeDays
      if (Object.keys(row).length) void updateGym(currentGymId, row)
      if (patch.plans) void savePlans(currentGymId, patch.plans)
    },
    [updOwner, currentGymId],
  )

  // ---------- Recepcionistas (solo dueño) ----------
  const addStaff = useCallback(
    async (d: { name: string; email: string; password: string }): Promise<string | null> => {
      if (root.session?.role !== 'gym') return 'Solo el dueño puede crear cuentas.'
      const gymId = root.session.gymId
      const email = d.email.trim().toLowerCase()
      const name = d.name.trim()
      const memberId = uid('s')
      const { error } = await invokeEdgeFunction('create-staff', {
        gym_id: gymId,
        member_id: memberId,
        name,
        email,
        password: d.password,
      })
      if (error) return translateAuthError(error)
      const member: StaffMember = {
        id: memberId,
        name,
        email,
        password: '',
        active: true,
        createdAt: Date.now(),
      }
      updOwner((g) => ({ ...g, staff: [member, ...g.staff] }))
      return null
    },
    [root.session, updOwner],
  )

  const toggleStaff = useCallback(
    (staffId: string) => {
      const current = active.staff.find((s) => s.id === staffId)
      updOwner((g) => ({
        ...g,
        staff: g.staff.map((s) => (s.id === staffId ? { ...s, active: !s.active } : s)),
      }))
      if (current) void setStaffActive(staffId, !current.active)
    },
    [active.staff, updOwner],
  )

  const removeStaff = useCallback(
    (staffId: string) => {
      const gymId = root.session?.role === 'gym' ? root.session.gymId : null
      updOwner((g) => ({ ...g, staff: g.staff.filter((s) => s.id !== staffId) }))
      if (gymId) void deleteStaffAccount(gymId, staffId)
      else void deleteStaffMember(staffId)
    },
    [root.session, updOwner],
  )

  // ---------- Movimientos de caja (solo dueño) ----------
  const addCashMovement = useCallback(
    (kind: CashMoveKind, amount: number, note: string) => {
      const cleanAmount = Math.round(amount * 100) / 100
      const cleanNote =
        note.trim() || (kind === 'deposit' ? 'Fondo para vueltos' : 'Retiro del dueño')
      const move: CashMovement = {
        id: uid('m'),
        kind,
        amount: cleanAmount,
        note: cleanNote,
        ts: Date.now(),
      }
      updOwner((g) => ({ ...g, cashMovements: [...g.cashMovements, move] }))
      if (currentGymId) void saveCashMovement(currentGymId, move)
      return move
    },
    [updOwner, currentGymId],
  )

  const removeCashMovement = useCallback(
    (id: string) => {
      updOwner((g) => ({
        ...g,
        cashMovements: g.cashMovements.filter((m) => m.id !== id),
      }))
      void deleteCashMovement(id)
    },
    [updOwner],
  )

  // ---------- Cuentas ----------
  const login = useCallback(async (email: string, password: string): Promise<string | null> => {
    if (!supabaseConfigured) {
      return 'Falta configurar Supabase. Añade las claves en .env y reinicia la app.'
    }
    const e = email.trim().toLowerCase()
    const { data, error } = await supabase.auth.signInWithPassword({ email: e, password })
    if (error) return translateAuthError(error.message)
    if (!data.user) return 'No se pudo iniciar sesión.'
    const account = await fetchAccount(data.user.id)
    if (!account.session) {
      await supabase.auth.signOut()
      return 'Tu cuenta no está vinculada a ningún gimnasio.'
    }
    setRoot({ gyms: account.gyms, session: account.session })
    return null
  }, [])

  const logout = useCallback(async () => {
    setRoot(initialState())
    await supabase.auth.signOut().catch(() => {})
  }, [])

  /** Re-autentica al dueño (para confirmar acciones sensibles como borrar un retiro). */
  const verifyPassword = useCallback(
    async (password: string): Promise<boolean> => {
      const email = active.email
      if (!email || !password) return false
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return !error
    },
    [active.email],
  )

  /** Indica si un correo pertenece a una cuenta. */
  const accountExists = useCallback(async (email: string) => {
    const e = email.trim().toLowerCase()
    if (!e) return false
    const { data, error } = await supabase.rpc('email_exists', { p_email: e })
    if (error) {
      console.warn('[supabase] email_exists', error.message)
      return false
    }
    return Boolean(data)
  }, [])

  /** Envía un código OTP de 6 dígitos al correo mediante Supabase Auth. */
  const sendResetCode = useCallback(
    async (email: string): Promise<string | null> => {
      const e = email.trim().toLowerCase()
      if (!(await accountExists(e))) return 'No existe una cuenta con ese correo.'
      if (!root.session) await supabase.auth.signOut().catch(() => {})
      const { error } = await supabase.auth.resetPasswordForEmail(e)
      return error ? translateAuthError(error.message) : null
    },
    [accountExists, root.session],
  )

  /** Limpia cualquier sesión temporal de recuperación si el usuario cierra el modal sin guardar. */
  const cancelRecovery = useCallback(async () => {
    if (!root.session) {
      await supabase.auth.signOut().catch(() => {})
    }
  }, [root.session])

  /** Verifica el código OTP de 6 dígitos en Supabase Auth y actualiza la contraseña. */
  const resetPassword = useCallback(
    async (email: string, code: string, password: string): Promise<string | null> => {
      const e = email.trim().toLowerCase()
      const cleanCode = code.trim()
      const { data: sessionData } = await supabase.auth.getSession()
      const alreadyVerifiedForEmail =
        !root.session && sessionData.session?.user?.email?.toLowerCase() === e

      if (!alreadyVerifiedForEmail) {
        let verifyError = (
          await supabase.auth.verifyOtp({
            email: e,
            token: cleanCode,
            type: 'recovery',
          })
        ).error
        if (verifyError) {
          verifyError = (
            await supabase.auth.verifyOtp({
              email: e,
              token: cleanCode,
              type: 'email',
            })
          ).error
        }
        if (verifyError) return 'El código es incorrecto o expiró.'
      }

      const { error } = await supabase.auth.updateUser({ password })
      if (error) return translateAuthError(error.message)
      await supabase.auth.signOut().catch(() => {})
      setRoot(initialState())
      return null
    },
    [root.session],
  )

  /** Registro público: el gimnasio crea su cuenta y entra con 7 días de prueba. */
  const signup = useCallback(
    async (d: {
      name: string
      city: string
      price: number
      email: string
      password: string
    }): Promise<{ error?: string; notice?: string }> => {
      if (!supabaseConfigured) {
        return { error: 'Falta configurar Supabase. Añade las claves en .env y reinicia la app.' }
      }
      const email = d.email.trim().toLowerCase()
      const { data, error } = await supabase.auth.signUp({
        email,
        password: d.password,
        options: {
          data: {
            gym_name: d.name.trim(),
            gym_city: d.city.trim(),
            gym_price: Math.round(d.price * 100) / 100,
            gym_accent: ACCENTS[root.gyms.length % ACCENTS.length],
            owner_name: d.name.trim(),
          },
        },
      })
      if (error) {
        return { error: translateAuthError(error.message) }
      }
      if (data.session && data.user) {
        const account = await fetchAccount(data.user.id)
        if (!account.session) return { error: 'No se pudo crear el gimnasio.' }
        setRoot({ gyms: account.gyms, session: account.session })
        return {}
      }
      return {
        notice: 'Te enviamos un correo para confirmar tu cuenta. Confírmalo y luego inicia sesión.',
      }
    },
    [root.gyms.length],
  )

  // ---------- Administrador ----------
  const adminCreateGym = useCallback(
    async (d: {
      name: string
      city: string
      price: number
      email: string
      password: string
      assisted: boolean
      setupFee: number
      monthly: number
    }): Promise<string | null> => {
      if (root.session?.role !== 'admin') return 'Solo el administrador puede crear gimnasios.'
      const { error } = await invokeEdgeFunction('admin-create-gym', d)
      if (error) return translateAuthError(error)
      await refresh()
      return null
    },
    [root.session, refresh],
  )

  const registerPayment = useCallback(
    (gymId: string, concept: Payment['concept']) => {
      const gym = root.gyms.find((g) => g.id === gymId)
      if (!gym) return
      const b = gym.billing
      const now = Date.now()
      const amount = concept === 'Instalación asistida' ? b.setupFee : b.monthly
      const payment: Payment = { id: uid('p'), ts: now, amount, concept }
      const next: Billing = {
        ...b,
        payments: [payment, ...b.payments],
        setupPaid: concept === 'Instalación asistida' ? true : b.setupPaid,
        assisted: concept === 'Instalación asistida' ? true : b.assisted,
        // Pagar durante la prueba no le quita los días de prueba que le quedan.
        paidUntil:
          concept === 'Mensualidad'
            ? Math.max(b.paidUntil, b.trialEnds, now) + 30 * DAY
            : b.paidUntil,
        suspended: concept === 'Mensualidad' ? false : b.suspended,
      }
      setRoot((r) => ({
        ...r,
        gyms: r.gyms.map((g) => (g.id === gymId ? { ...g, billing: next } : g)),
      }))
      void saveBilling(gymId, next)
      void savePayment(gymId, payment)
    },
    [root.gyms],
  )

  const setAssisted = useCallback(
    (gymId: string, assisted: boolean) => {
      const gym = root.gyms.find((g) => g.id === gymId)
      if (!gym) return
      const next: Billing = { ...gym.billing, assisted }
      setRoot((r) => ({
        ...r,
        gyms: r.gyms.map((g) => (g.id === gymId ? { ...g, billing: next } : g)),
      }))
      void saveBilling(gymId, next)
    },
    [root.gyms],
  )

  const toggleSuspend = useCallback(
    (gymId: string) => {
      const gym = root.gyms.find((g) => g.id === gymId)
      if (!gym) return
      const next: Billing = { ...gym.billing, suspended: !gym.billing.suspended }
      setRoot((r) => ({
        ...r,
        gyms: r.gyms.map((g) => (g.id === gymId ? { ...g, billing: next } : g)),
      }))
      void saveBilling(gymId, next)
    },
    [root.gyms],
  )

  /** Elimina la cuenta y todos los datos del gimnasio con sesión de dueño. */
  const deleteAccount = useCallback(async (): Promise<string | null> => {
    if (root.session?.role !== 'gym') return 'Solo el dueño puede eliminar la cuenta.'
    const gymId = root.session.gymId
    const { error } = await invokeEdgeFunction('delete-account', { gym_id: gymId })
    if (error) return error
    await supabase.auth.signOut().catch(() => {})
    setRoot(initialState())
    return null
  }, [root.session])

  return {
    ...active,
    hydrated,
    gyms: root.gyms,
    session: root.session,
    isOwner,
    isReceptionist,
    currentStaff,
    addClient,
    addEntry,
    sellMembership,
    registerPaidMembership,
    removeEntry,
    closeDay,
    openDay,
    updateSettings,
    addStaff,
    toggleStaff,
    removeStaff,
    addCashMovement,
    removeCashMovement,
    login,
    logout,
    verifyPassword,
    accountExists,
    sendResetCode,
    cancelRecovery,
    resetPassword,
    signup,
    adminCreateGym,
    registerPayment,
    toggleSuspend,
    setAssisted,
    deleteAccount,
  }
}

export type Gym = ReturnType<typeof useGym>

/** Texto corto del estado de cobro, incluyendo la etapa si ya venció. */
export function statusLabel(g: GymData) {
  const b = billingStatus(g)
  if (b.state === 'overdue') {
    return b.stage === 'blocked' ? 'Bloqueado' : b.stage === 'readonly' ? 'Solo lectura' : 'En gracia'
  }
  return BILLING_LABEL[b.state]
}
