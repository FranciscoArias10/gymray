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

    const body = await req.json().catch(() => ({}))
    const gymId = String(body.gym_id ?? '')

    const { data: owned } = await admin
      .from('gyms')
      .select('id')
      .eq('id', gymId)
      .eq('owner_id', auth.user.id)
      .maybeSingle()

    if (!owned) return json({ error: 'No autorizado.' }, 403)

    // Recepcionistas de este gimnasio: se borran sus usuarios si no pertenecen
    // a ningún otro gimnasio, para no dejar cuentas sueltas que aún pueden entrar.
    const { data: staff } = await admin
      .from('gym_members')
      .select('user_id')
      .eq('gym_id', gymId)
      .eq('role', 'receptionist')
    const staffIds = [...new Set((staff ?? []).map((m) => m.user_id as string))].filter(
      (id) => id !== auth.user!.id,
    )

    await admin.from('gyms').delete().eq('id', gymId)

    for (const id of staffIds) {
      const { count } = await admin
        .from('gym_members')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', id)
      if (!count) await admin.auth.admin.deleteUser(id)
    }

    await admin.auth.admin.deleteUser(auth.user.id)

    return json({ ok: true })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
