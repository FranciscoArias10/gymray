const EMAILJS_ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send'

export const EMAILJS_CONFIG = {
  serviceId: process.env.EXPO_PUBLIC_EMAILJS_SERVICE_ID ?? '',
  templateId: process.env.EXPO_PUBLIC_EMAILJS_TEMPLATE_ID ?? '',
  publicKey: process.env.EXPO_PUBLIC_EMAILJS_PUBLIC_KEY ?? '',
}

export function emailConfigured() {
  return !!(
    EMAILJS_CONFIG.serviceId &&
    EMAILJS_CONFIG.templateId &&
    EMAILJS_CONFIG.publicKey
  )
}

/** Envía el código de recuperación por correo. Devuelve null si todo salió bien. */
export async function sendResetCode(email: string, code: string): Promise<string | null> {
  if (!emailConfigured()) {
    return 'El envío de correos no está configurado. Agrega las claves de EmailJS en el archivo .env.'
  }
  try {
    const res = await fetch(EMAILJS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: EMAILJS_CONFIG.serviceId,
        template_id: EMAILJS_CONFIG.templateId,
        user_id: EMAILJS_CONFIG.publicKey,
        template_params: {
          to_email: email,
          to_name: email,
          email,
          reply_to: email,
          code,
          passcode: code,
        },
      }),
    })
    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      return detail
        ? `No se pudo enviar el correo (${res.status}): ${detail}`
        : `No se pudo enviar el correo (${res.status}).`
    }
    return null
  } catch {
    return 'No se pudo conectar con el servicio de correo. Revisa tu conexión.'
  }
}
