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
    const name = String(body.name ?? '').trim()
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')

    if (!gymId || !memberId || !email) {
      return json({ error: 'Datos incompletos.' })
    }
    if (password.length < 8) {
      return json({ error: 'La contraseña debe tener al menos 8 caracteres.' })
    }

    const { data: owner } = await admin
      .from('gym_members')
      .select('id')
      .eq('gym_id', gymId)
      .eq('user_id', auth.user.id)
      .eq('role', 'owner')
      .eq('active', true)
      .maybeSingle()

    if (!owner) return json({ error: 'Solo el dueño puede crear cuentas.' }, 403)

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })

    if (createErr || !created.user) {
      return json({ error: createErr?.message ?? 'No se pudo crear el usuario.' })
    }

    const { error: memberErr } = await admin.from('gym_members').insert({
      id: memberId,
      gym_id: gymId,
      user_id: created.user.id,
      role: 'receptionist',
      name: name || email,
      email,
      active: true,
      created_at: Date.now(),
    })

    if (memberErr) {
      await admin.auth.admin.deleteUser(created.user.id)
      return json({ error: memberErr.message })
    }

    return json({ ok: true })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
