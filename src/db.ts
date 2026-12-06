import { supabase } from './supabase'
import type {
  Billing,
  CashMovement,
  Client,
  Closing,
  Entry,
  GymData,
  Kind,
  Method,
  Opening,
  Payment,
  Plan,
  Session,
  StaffMember,
} from './store'

const DAY = 86400000
const DEFAULT_SETUP = 100
const DEFAULT_MONTHLY = 15
const DEFAULT_ACCENT = '#c9f23a'
const DEFAULT_PLANS: Plan[] = [
  { id: 'semanal', name: 'Semanal', days: 7, price: 10 },
  { id: 'mensual', name: 'Mensual', days: 30, price: 25 },
  { id: 'trimestral', name: 'Trimestral', days: 90, price: 65 },
]

export type Account = { gyms: GymData[]; session: Session }

const num = (v: unknown): number => (typeof v === 'number' ? v : Number(v ?? 0))

const warn = (scope: string, error: { message: string } | null) => {
  if (error) console.warn(`[supabase] ${scope}: ${error.message}`)
}

type GymRow = {
  id: string
  owner_id: string
  name: string
  city: string | null
  price: unknown
  accent: string | null
  logo: string | null
  purge_days: number | null
  last_purge_ts: unknown
  last_purge_count: number | null
  email: string | null
  created_at: unknown
}

type BillingRow = {
  gym_id: string
  assisted: boolean
  setup_fee: unknown
  setup_paid: boolean
  monthly: unknown
  trial_ends: unknown
  paid_until: unknown
  suspended: boolean
}

type PlanRow = { id: string; name: string; days: number; price: unknown }
type ClientRow = {
  id: string
  name: string
  phone: string | null
  cedula: string | null
  created_at: unknown
  membership_plan_id: string | null
  membership_plan_name: string | null
  membership_start: unknown
  membership_end: unknown
}
type EntryRow = {
  id: string
  client_id: string | null
  name: string | null
  amount: unknown
  method: string
  kind: string
  note: string | null
  ts: unknown
}
type ClosingRow = { id: string; day: string; expected: unknown; counted: unknown; ts: unknown }
type OpeningRow = { id: string; day: string; amount: unknown; ts: unknown }
type CashRow = { id: string; kind: string; amount: unknown; note: string | null; ts: unknown }
type MemberRow = {
  id: string
  name: string | null
  email: string | null
  active: boolean
  created_at: unknown
}
type PaymentRow = { id: string; ts: unknown; amount: unknown; concept: string }

const defaultBilling = (): Billing => ({
  assisted: false,
  setupFee: DEFAULT_SETUP,
  setupPaid: false,
  monthly: DEFAULT_MONTHLY,
  trialEnds: 0,
  paidUntil: 0,
  suspended: false,
  payments: [],
})

const mapClient = (r: ClientRow): Client => ({
  id: r.id,
  name: r.name,
  phone: r.phone ?? '',
  cedula: r.cedula ?? '',
  createdAt: num(r.created_at),
  membership:
    r.membership_plan_id && r.membership_end !== null && r.membership_end !== undefined
      ? {
          planId: r.membership_plan_id,
          planName: r.membership_plan_name ?? '',
          start: num(r.membership_start),
          end: num(r.membership_end),
        }
      : undefined,
})

const mapEntry = (r: EntryRow): Entry => ({
  id: r.id,
  clientId: r.client_id ?? '',
  name: r.name ?? '',
  amount: num(r.amount),
  method: (r.method as Method) ?? 'efectivo',
  kind: (r.kind as Kind) ?? 'day',
  note: r.note ?? undefined,
  ts: num(r.ts),
})

const mapClosing = (r: ClosingRow): Closing => ({
  day: r.day,
  expected: num(r.expected),
  counted: num(r.counted),
  ts: num(r.ts),
})

const mapOpening = (r: OpeningRow): Opening => ({
  day: r.day,
  amount: num(r.amount),
  ts: num(r.ts),
})

const mapCash = (r: CashRow): CashMovement => ({
  id: r.id,
  kind: r.kind === 'withdrawal' ? 'withdrawal' : 'deposit',
  amount: num(r.amount),
  note: r.note ?? '',
  ts: num(r.ts),
})

const mapStaff = (r: MemberRow): StaffMember => ({
  id: r.id,
  name: r.name ?? '',
  email: r.email ?? '',
  password: '',
  active: Boolean(r.active),
  createdAt: num(r.created_at),
})

const mapPayment = (r: PaymentRow): Payment => ({
  id: r.id,
  ts: num(r.ts),
  amount: num(r.amount),
  concept: r.concept === 'Instalación asistida' ? 'Instalación asistida' : 'Mensualidad',
})

const mapBilling = (b: BillingRow, payments: Payment[]): Billing => ({
  assisted: Boolean(b.assisted),
  setupFee: num(b.setup_fee),
  setupPaid: Boolean(b.setup_paid),
  monthly: num(b.monthly),
  trialEnds: num(b.trial_ends),
  paidUntil: num(b.paid_until),
  suspended: Boolean(b.suspended),
  payments,
})

export async function fetchGym(id: string): Promise<GymData | null> {
  const [gym, billing, plans, clients, entries, closings, openings, cash, members, payments] =
    await Promise.all([
      supabase.from('gyms').select('*').eq('id', id).maybeSingle(),
      supabase.from('billing').select('*').eq('gym_id', id).maybeSingle(),
      supabase.from('plans').select('*').eq('gym_id', id).order('sort', { ascending: true }),
      supabase.from('clients').select('*').eq('gym_id', id).order('created_at', { ascending: false }),
      supabase.from('entries').select('*').eq('gym_id', id).order('ts', { ascending: true }),
      supabase.from('closings').select('*').eq('gym_id', id),
      supabase.from('openings').select('*').eq('gym_id', id),
      supabase
        .from('cash_movements')
        .select('*')
        .eq('gym_id', id)
        .order('ts', { ascending: true }),
      supabase
        .from('gym_members')
        .select('*')
        .eq('gym_id', id)
        .eq('role', 'receptionist')
        .order('created_at', { ascending: false }),
      supabase.from('payments').select('*').eq('gym_id', id).order('ts', { ascending: false }),
    ])

  if (gym.error || !gym.data) {
    warn('fetchGym', gym.error)
    return null
  }

  const g = gym.data as GymRow
  const planRows = (plans.data ?? []) as PlanRow[]
  const paymentRows = (payments.data ?? []) as PaymentRow[]

  return {
    id: g.id,
    purgeDays: g.purge_days ?? 0,
    lastPurge:
      g.last_purge_ts !== null && g.last_purge_ts !== undefined
        ? { ts: num(g.last_purge_ts), count: g.last_purge_count ?? 0 }
        : undefined,
    email: g.email ?? '',
    password: '',
    name: g.name,
    city: g.city ?? '',
    price: num(g.price),
    accent: g.accent ?? DEFAULT_ACCENT,
    logo: g.logo ?? undefined,
    plans: planRows.length
      ? planRows.map((p) => ({ id: p.id, name: p.name, days: p.days, price: num(p.price) }))
      : DEFAULT_PLANS.map((p) => ({ ...p })),
    clients: ((clients.data ?? []) as ClientRow[]).map(mapClient),
    entries: ((entries.data ?? []) as EntryRow[]).map(mapEntry),
    closings: ((closings.data ?? []) as ClosingRow[]).map(mapClosing),
    openings: ((openings.data ?? []) as OpeningRow[]).map(mapOpening),
    staff: ((members.data ?? []) as MemberRow[]).map(mapStaff),
    cashMovements: ((cash.data ?? []) as CashRow[]).map(mapCash),
    billing: billing.data
      ? mapBilling(billing.data as BillingRow, paymentRows.map(mapPayment))
      : defaultBilling(),
  }
}

export async function fetchAccount(userId: string): Promise<Account> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle()

  if (profile?.role === 'admin') {
    const { data } = await supabase
      .from('gyms')
      .select('id')
      .order('created_at', { ascending: true })
    const ids = ((data ?? []) as { id: string }[]).map((g) => g.id)
    const gyms = await Promise.all(ids.map((id) => fetchGym(id)))
    return {
      gyms: gyms.filter((g): g is GymData => Boolean(g)),
      session: { role: 'admin' },
    }
  }

  const { data: memberships } = await supabase
    .from('gym_members')
    .select('*')
    .eq('user_id', userId)
    .eq('active', true)
    .order('created_at', { ascending: true })

  const member = ((memberships ?? []) as { id: string; gym_id: string; role: string }[])[0]
  if (!member) return { gyms: [], session: null }

  const gym = await fetchGym(member.gym_id)
  if (!gym) return { gyms: [], session: null }

  if (member.role === 'owner') {
    return { gyms: [gym], session: { role: 'gym', gymId: gym.id } }
  }
  return { gyms: [gym], session: { role: 'receptionist', gymId: gym.id, staffId: member.id } }
}

export async function updateGym(id: string, patch: Record<string, unknown>) {
  const { error } = await supabase.from('gyms').update(patch).eq('id', id)
  warn('updateGym', error)
}

export async function savePlans(gymId: string, plans: Plan[]) {
  const del = await supabase.from('plans').delete().eq('gym_id', gymId)
  warn('savePlans.delete', del.error)
  if (!plans.length) return
  const { error } = await supabase.from('plans').insert(
    plans.map((p, index) => ({
      id: p.id.startsWith(`${gymId}-`) ? p.id : `${gymId}-${p.id}`,
      gym_id: gymId,
      name: p.name,
      days: p.days,
      price: p.price,
      sort: index,
    })),
  )
  warn('savePlans.insert', error)
}

export async function saveClient(gymId: string, c: Client) {
  const { error } = await supabase.from('clients').upsert({
    id: c.id,
    gym_id: gymId,
    name: c.name,
    phone: c.phone,
    cedula: c.cedula,
    created_at: c.createdAt,
    membership_plan_id: c.membership?.planId ?? null,
    membership_plan_name: c.membership?.planName ?? null,
    membership_start: c.membership?.start ?? null,
    membership_end: c.membership?.end ?? null,
  })
  warn('saveClient', error)
}

export async function deleteClient(id: string) {
  const { error } = await supabase.from('clients').delete().eq('id', id)
  warn('deleteClient', error)
}

export async function saveEntry(gymId: string, e: Entry) {
  const { error } = await supabase.from('entries').upsert({
    id: e.id,
    gym_id: gymId,
    client_id: e.clientId,
    name: e.name,
    amount: e.amount,
    method: e.method,
    kind: e.kind,
    note: e.note ?? null,
    ts: e.ts,
  })
  warn('saveEntry', error)
}

export async function deleteEntry(id: string) {
  const { error } = await supabase.from('entries').delete().eq('id', id)
  warn('deleteEntry', error)
}

export async function saveClosing(gymId: string, c: Closing) {
  const { error } = await supabase.from('closings').upsert({
    id: `${gymId}-${c.day}`,
    gym_id: gymId,
    day: c.day,
    expected: c.expected,
    counted: c.counted,
    ts: c.ts,
  })
  warn('saveClosing', error)
}

export async function deleteClosing(gymId: string, day: string) {
  const { error } = await supabase
    .from('closings')
    .delete()
    .eq('gym_id', gymId)
    .eq('day', day)
  warn('deleteClosing', error)
}

export async function saveOpening(gymId: string, o: Opening) {
  const { error } = await supabase.from('openings').upsert({
    id: `${gymId}-${o.day}`,
    gym_id: gymId,
    day: o.day,
    amount: o.amount,
    ts: o.ts,
  })
  warn('saveOpening', error)
}

export async function saveCashMovement(gymId: string, m: CashMovement) {
  const { error } = await supabase.from('cash_movements').upsert({
    id: m.id,
    gym_id: gymId,
    kind: m.kind,
    amount: m.amount,
    note: m.note,
    ts: m.ts,
  })
  warn('saveCashMovement', error)
}

export async function deleteCashMovement(id: string) {
  const { error } = await supabase.from('cash_movements').delete().eq('id', id)
  warn('deleteCashMovement', error)
}

export async function setStaffActive(id: string, active: boolean) {
  const { error } = await supabase.from('gym_members').update({ active }).eq('id', id)
  warn('setStaffActive', error)
}

export async function deleteStaffMember(id: string) {
  const { error } = await supabase.from('gym_members').delete().eq('id', id)
  warn('deleteStaffMember', error)
}

export async function invokeEdgeFunction<T = { ok?: boolean; error?: string }>(
  name: string,
  body: Record<string, unknown>,
): Promise<{ data: T | null; error: string | null }> {
  const { data: sessionData } = await supabase.auth.getSession()
  const token = sessionData.session?.access_token
  const { data, error } = await supabase.functions.invoke(name, {
    body,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
  if (error) {
    let detail: string | null = null
    const ctx = (error as { context?: { json?: () => Promise<{ error?: string }> } }).context
    if (ctx && typeof ctx.json === 'function') {
      const parsed = await ctx.json().catch(() => null)
      if (parsed && typeof parsed.error === 'string') detail = parsed.error
    }
    return { data: null, error: detail ?? error.message ?? 'Error de conexión con el servidor.' }
  }
  const typed = (data ?? null) as (T & { error?: string }) | null
  if (typed && typeof typed.error === 'string') {
    return { data: null, error: typed.error }
  }
  return { data: typed, error: null }
}

export async function deleteStaffAccount(gymId: string, memberId: string) {
  const { error } = await invokeEdgeFunction('delete-staff', {
    gym_id: gymId,
    member_id: memberId,
  })
  if (error) console.warn(`[supabase] deleteStaffAccount: ${error}`)
}

export async function saveBilling(gymId: string, b: Billing) {
  const { error } = await supabase.from('billing').upsert({
    gym_id: gymId,
    assisted: b.assisted,
    setup_fee: b.setupFee,
    setup_paid: b.setupPaid,
    monthly: b.monthly,
    trial_ends: b.trialEnds,
    paid_until: b.paidUntil,
    suspended: b.suspended,
  })
  warn('saveBilling', error)
}

export async function savePayment(gymId: string, p: Payment) {
  const { error } = await supabase.from('payments').upsert({
    id: p.id,
    gym_id: gymId,
    ts: p.ts,
    amount: p.amount,
    concept: p.concept,
  })
  warn('savePayment', error)
}

export async function purgeClients(gymId: string, clientIds: string[]) {
  if (!clientIds.length) return
  const deleted = await supabase.from('clients').delete().in('id', clientIds)
  warn('purgeClients.delete', deleted.error)
  const updated = await supabase
    .from('entries')
    .update({ client_id: 'deleted', name: 'Cliente de un día' })
    .eq('gym_id', gymId)
    .in('client_id', clientIds)
  warn('purgeClients.entries', updated.error)
  const stamped = await supabase
    .from('gyms')
    .update({
      last_purge_ts: Date.now(),
      last_purge_count: clientIds.length,
    })
    .eq('id', gymId)
  warn('purgeClients.gym', stamped.error)
}

export const TRIAL_MS = 30 * DAY
