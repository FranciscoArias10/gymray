import AsyncStorage from '@react-native-async-storage/async-storage'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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

export const ADMIN_LOGIN = { email: 'admin@gymray.app', password: 'admin123' }
export const DEFAULT_SETUP = 100
export const DEFAULT_MONTHLY = 15
export const TRIAL_DAYS = 30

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
type Root = { gyms: GymData[]; session: Session; adminPassword?: string }

const KEY = 'gymray-v1'
const DAY = 86400000
let seq = 0
const uid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`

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

function emailTaken(gyms: GymData[], email: string): boolean {
  const normalized = email.trim().toLowerCase()
  if (normalized === ADMIN_LOGIN.email.toLowerCase()) return true
  return gyms.some(
    (g) =>
      g.email.toLowerCase() === normalized ||
      g.staff.some((s) => s.email.toLowerCase() === normalized),
  )
}

export function useGym() {
  const [root, setRoot] = useState<Root>(initialState)
  const [hydrated, setHydrated] = useState(false)
  const hydratedRef = useRef(false)

  useEffect(() => {
    let mounted = true
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!mounted || !raw) return
        try {
          const parsed = JSON.parse(raw) as Root
          if (Array.isArray(parsed.gyms)) {
            const gyms = parsed.gyms.map((g) => ({
              ...g,
              purgeDays: g.purgeDays ?? 2,
              openings: g.openings ?? [],
              staff: g.staff ?? [],
              cashMovements: g.cashMovements ?? [],
            }))
            let session = parsed.session ?? null
            if (session?.role === 'gym') {
              const targetGymId = session.gymId
              const found = gyms.find((g) => g.id === targetGymId)
              if (!found) session = null
            } else if (session?.role === 'receptionist') {
              const targetGymId = session.gymId
              const targetStaffId = session.staffId
              const found = gyms.find((g) => g.id === targetGymId)
              const staff = found?.staff.find((s) => s.id === targetStaffId)
              if (!found || !staff || !staff.active) session = null
            }
            setRoot(purgeStale({ gyms, session, adminPassword: parsed.adminPassword }))
          }
        } catch {}
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) {
          hydratedRef.current = true
          setHydrated(true)
        }
      })
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!hydrated || !hydratedRef.current) return
    AsyncStorage.setItem(KEY, JSON.stringify(root)).catch(() => {})
  }, [root, hydrated])

  // Limpieza automática de clientes de un solo día.
  useEffect(() => {
    const t = setInterval(() => setRoot((r) => purgeStale(r)), 5 * 60 * 1000)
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

  /** Aplica un cambio al gimnasio con sesión iniciada (dueño o recepcionista). */
  const upd = useCallback((fn: (g: GymData) => GymData) => {
    setRoot((r) => {
      const id =
        r.session?.role === 'gym' || r.session?.role === 'receptionist' ? r.session.gymId : null
      if (!id) return r
      return { ...r, gyms: r.gyms.map((g) => (g.id === id ? fn(g) : g)) }
    })
  }, [])

  /** Aplica un cambio exclusivo del dueño del gimnasio. */
  const updOwner = useCallback((fn: (g: GymData) => GymData) => {
    setRoot((r) => {
      if (r.session?.role !== 'gym') return r
      const id = r.session.gymId
      return { ...r, gyms: r.gyms.map((g) => (g.id === id ? fn(g) : g)) }
    })
  }, [])

  const addClient = useCallback(
    (data: { name: string; phone: string; cedula: string }) => {
      const client: Client = {
        id: uid('c'),
        createdAt: Date.now(),
        ...data,
        name: cleanPersonName(data.name),
      }
      upd((g) => ({ ...g, clients: [client, ...g.clients] }))
      return client
    },
    [upd],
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
      return entry
    },
    [upd, active.price],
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
      return { membership, plan }
    },
    [upd],
  )

  const removeEntry = useCallback(
    (id: string) => upd((g) => ({ ...g, entries: g.entries.filter((e) => e.id !== id) })),
    [upd],
  )

  const closeDay = useCallback(
    (expected: number, counted: number) => {
      const c: Closing = { day: dayKey(Date.now()), expected, counted, ts: Date.now() }
      upd((g) => ({ ...g, closings: [...g.closings.filter((x) => x.day !== c.day), c] }))
    },
    [upd],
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
    },
    [updOwner],
  )

  const updateSettings = useCallback(
    (patch: Partial<Pick<GymData, 'name' | 'city' | 'price' | 'accent' | 'logo' | 'plans' | 'purgeDays'>>) =>
      updOwner((g) => ({ ...g, ...patch })),
    [updOwner],
  )

  // ---------- Recepcionistas (solo dueño) ----------
  const addStaff = useCallback(
    (d: { name: string; email: string; password: string }): string | null => {
      if (root.session?.role !== 'gym') return 'Solo el dueño puede crear cuentas.'
      const email = d.email.trim().toLowerCase()
      if (emailTaken(root.gyms, email)) return 'Ese correo ya está registrado.'
      const member: StaffMember = {
        id: uid('s'),
        name: d.name.trim(),
        email,
        password: d.password,
        active: true,
        createdAt: Date.now(),
      }
      updOwner((g) => ({ ...g, staff: [member, ...g.staff] }))
      return null
    },
    [root.gyms, root.session, updOwner],
  )

  const toggleStaff = useCallback(
    (staffId: string) =>
      updOwner((g) => ({
        ...g,
        staff: g.staff.map((s) => (s.id === staffId ? { ...s, active: !s.active } : s)),
      })),
    [updOwner],
  )

  const removeStaff = useCallback(
    (staffId: string) =>
      updOwner((g) => ({ ...g, staff: g.staff.filter((s) => s.id !== staffId) })),
    [updOwner],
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
      return move
    },
    [updOwner],
  )

  const removeCashMovement = useCallback(
    (id: string) =>
      updOwner((g) => ({
        ...g,
        cashMovements: g.cashMovements.filter((m) => m.id !== id),
      })),
    [updOwner],
  )

  // ---------- Cuentas ----------
  const login = useCallback(
    (email: string, password: string): string | null => {
      const e = email.trim().toLowerCase()
      if (e === ADMIN_LOGIN.email && password === (root.adminPassword ?? ADMIN_LOGIN.password)) {
        setRoot((r) => ({ ...r, session: { role: 'admin' } }))
        return null
      }
      const g = root.gyms.find((x) => x.email.toLowerCase() === e && x.password === password)
      if (g) {
        setRoot((r) => ({ ...r, session: { role: 'gym', gymId: g.id } }))
        return null
      }
      for (const gym of root.gyms) {
        const staff = gym.staff.find((s) => s.email.toLowerCase() === e && s.password === password)
        if (staff) {
          if (!staff.active) {
            return 'Tu cuenta está desactivada. Comunícate con el dueño del gimnasio.'
          }
          setRoot((r) => ({
            ...r,
            session: { role: 'receptionist', gymId: gym.id, staffId: staff.id },
          }))
          return null
        }
      }
      return 'Correo o contraseña incorrectos.'
    },
    [root.gyms, root.adminPassword],
  )

  const logout = useCallback(() => setRoot((r) => ({ ...r, session: null })), [])

  /** Indica si un correo pertenece a una cuenta (admin, dueño o recepcionista). */
  const accountExists = useCallback(
    (email: string) => {
      const e = email.trim().toLowerCase()
      if (e === ADMIN_LOGIN.email) return true
      return root.gyms.some(
        (g) =>
          g.email.toLowerCase() === e ||
          g.staff.some((s) => s.email.toLowerCase() === e),
      )
    },
    [root.gyms],
  )

  /** Cambia la contraseña de la cuenta asociada a un correo. */
  const resetPassword = useCallback(
    (email: string, password: string): string | null => {
      const e = email.trim().toLowerCase()
      if (!e) return 'Escribe un correo válido.'
      if (e === ADMIN_LOGIN.email) {
        setRoot((r) => ({ ...r, adminPassword: password }))
        return null
      }
      const exists = root.gyms.some(
        (g) =>
          g.email.toLowerCase() === e ||
          g.staff.some((s) => s.email.toLowerCase() === e),
      )
      if (!exists) return 'No existe una cuenta con ese correo.'
      setRoot((r) => ({
        ...r,
        gyms: r.gyms.map((g) => {
          if (g.email.toLowerCase() === e) return { ...g, password }
          if (g.staff.some((s) => s.email.toLowerCase() === e)) {
            return {
              ...g,
              staff: g.staff.map((s) => (s.email.toLowerCase() === e ? { ...s, password } : s)),
            }
          }
          return g
        }),
      }))
      return null
    },
    [root.gyms],
  )

  const makeGym = (
    d: {
      name: string
      city: string
      price: number
      email: string
      password: string
      assisted?: boolean
      setupFee?: number
      monthly?: number
    },
    accentIdx: number,
  ): GymData => ({
    id: uid('g'),
    purgeDays: 2,
    name: d.name,
    city: d.city,
    price: d.price,
    accent: ACCENTS[accentIdx % ACCENTS.length],
    email: d.email,
    password: d.password,
    billing: {
      assisted: d.assisted ?? false,
      setupFee: d.setupFee ?? DEFAULT_SETUP,
      setupPaid: false,
      monthly: d.monthly ?? DEFAULT_MONTHLY,
      trialEnds: Date.now() + TRIAL_DAYS * DAY,
      paidUntil: 0,
      suspended: false,
      payments: [],
    },
    plans: DEFAULT_PLANS.map((p) => ({ ...p })),
    clients: [],
    entries: [],
    closings: [],
    openings: [],
    staff: [],
    cashMovements: [],
  })

  /** Registro público: el gimnasio crea su cuenta y entra con 30 días de prueba. */
  const signup = useCallback(
    (d: { name: string; city: string; price: number; email: string; password: string }): string | null => {
      if (emailTaken(root.gyms, d.email)) {
        return 'Ese correo ya está registrado.'
      }
      const g = makeGym({ ...d, email: d.email.trim() }, root.gyms.length)
      setRoot((r) => ({ gyms: [...r.gyms, g], session: { role: 'gym', gymId: g.id } }))
      return null
    },
    [root.gyms],
  )

  // ---------- Administrador ----------
  const adminCreateGym = useCallback(
    (d: {
      name: string
      city: string
      price: number
      email: string
      password: string
      assisted: boolean
      setupFee: number
      monthly: number
    }): string | null => {
      if (emailTaken(root.gyms, d.email)) {
        return 'Ese correo ya está registrado.'
      }
      const g = makeGym({ ...d, email: d.email.trim() }, root.gyms.length)
      setRoot((r) => ({ ...r, gyms: [...r.gyms, g] }))
      return null
    },
    [root.gyms],
  )

  const registerPayment = useCallback((gymId: string, concept: Payment['concept']) => {
    setRoot((r) => ({
      ...r,
      gyms: r.gyms.map((g) => {
        if (g.id !== gymId) return g
        const b = g.billing
        const now = Date.now()
        const amount = concept === 'Instalación asistida' ? b.setupFee : b.monthly
        const payment: Payment = { id: uid('p'), ts: now, amount, concept }
        return {
          ...g,
          billing: {
            ...b,
            payments: [payment, ...b.payments],
            setupPaid: concept === 'Instalación asistida' ? true : b.setupPaid,
            assisted: concept === 'Instalación asistida' ? true : b.assisted,
            paidUntil: concept === 'Mensualidad' ? Math.max(b.paidUntil, now) + 30 * DAY : b.paidUntil,
            suspended: concept === 'Mensualidad' ? false : b.suspended,
          },
        }
      }),
    }))
  }, [])

  const setAssisted = useCallback((gymId: string, assisted: boolean) => {
    setRoot((r) => ({
      ...r,
      gyms: r.gyms.map((g) => (g.id === gymId ? { ...g, billing: { ...g.billing, assisted } } : g)),
    }))
  }, [])

  const toggleSuspend = useCallback((gymId: string) => {
    setRoot((r) => ({
      ...r,
      gyms: r.gyms.map((g) =>
        g.id === gymId ? { ...g, billing: { ...g.billing, suspended: !g.billing.suspended } } : g,
      ),
    }))
  }, [])

  /** Elimina la cuenta y todos los datos del gimnasio con sesión de dueño. */
  const deleteAccount = useCallback(() => {
    setRoot((r) => {
      if (r.session?.role !== 'gym') return r
      const id = r.session.gymId
      return { gyms: r.gyms.filter((g) => g.id !== id), session: null }
    })
  }, [])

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
    accountExists,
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
