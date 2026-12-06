import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    const url = Deno.env.get('SUPABASE_URL')!
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')

    const admin = createClient(url, service)
    const { data: auth } = await admin.auth.getUser(token)
    if (!auth.user) return json({ error: 'No autenticado.' }, 401)

    const body = await req.json()
    const gymId = String(body.gym_id ?? '')
    const memberId = String(body.member_id ?? '')
    if (!gymId || !memberId) return json({ error: 'Datos incompletos.' })

    const { data: owner } = await admin
      .from('gym_members')
      .select('id')
      .eq('gym_id', gymId)
      .eq('user_id', auth.user.id)
      .eq('role', 'owner')
      .eq('active', true)
      .maybeSingle()

    if (!owner) return json({ error: 'Solo el dueño puede eliminar cuentas.' }, 403)

    const { data: member } = await admin
      .from('gym_members')
      .select('id, user_id, role')
      .eq('id', memberId)
      .eq('gym_id', gymId)
      .maybeSingle()

    if (!member) return json({ error: 'Cuenta no encontrada.' })
    if (member.role === 'owner') return json({ error: 'No puedes eliminar al dueño.' }, 403)

    const { error: deleteErr } = await admin.auth.admin.deleteUser(member.user_id)
    if (deleteErr) return json({ error: deleteErr.message })

    return json({ ok: true })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
