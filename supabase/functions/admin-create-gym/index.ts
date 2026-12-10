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

    const { data: profile } = await admin
      .from('profiles')
      .select('role')
      .eq('id', auth.user.id)
      .maybeSingle()

    if (profile?.role !== 'admin') return json({ error: 'No autorizado.' }, 403)

    const body = await req.json()
    const name = String(body.name ?? '').trim()
    const city = String(body.city ?? '').trim()
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const price = Number(body.price ?? 0)
    const assisted = Boolean(body.assisted)
    const setupFee = Number(body.setupFee ?? 100)
    const monthly = Number(body.monthly ?? 15)

    if (!name || !email) {
      return json({ error: 'Datos incompletos.' })
    }
    if (password.length < 6) {
      return json({ error: 'La contraseña debe tener al menos 6 caracteres.' })
    }

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        gym_name: name,
        gym_city: city,
        gym_price: price,
        gym_accent: '#c9f23a',
        owner_name: name,
      },
      // La facturación va en app_metadata: solo el service role puede escribirla,
      // así el registro público no puede elegir su propio precio.
      app_metadata: {
        assisted,
        setup_fee: setupFee,
        monthly,
      },
    })

    if (createErr || !created.user) {
      return json({ error: createErr?.message ?? 'No se pudo crear el usuario.' })
    }

    return json({ ok: true })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
