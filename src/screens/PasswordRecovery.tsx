import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { emailConfigured, sendResetCode } from '../emailjs'
import { AlertIcon, CheckIcon } from '../icons'
import type { Gym } from '../store'
import { alpha, colors, fonts, useAccent } from '../theme'
import { Label, PrimaryButton, Sheet, StyledInput } from '../ui'

const CODE_TTL = 10 * 60 * 1000

const newCode = () => String(Math.floor(100000 + Math.random() * 900000))
const onlyDigits = (v: string) => v.replace(/\D/g, '').slice(0, 6)

export default function PasswordRecovery({
  gym,
  onClose,
  onDone,
}: {
  gym: Gym
  onClose: () => void
  onDone: (m: string) => void
}) {
  const accent = useAccent()
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [sentEmail, setSentEmail] = useState('')
  const [sentCode, setSentCode] = useState('')
  const [expiresAt, setExpiresAt] = useState(0)
  const [devMode, setDevMode] = useState(false)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const request = async () => {
    setErr(null)
    const e = email.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(e)) {
      setErr('Escribe un correo válido.')
      return
    }
    if (!gym.accountExists(e)) {
      setErr('No existe una cuenta con ese correo.')
      return
    }
    const generated = newCode()
    setSending(true)
    if (!emailConfigured() && __DEV__) {
      setDevMode(true)
    } else {
      const error = await sendResetCode(e, generated)
      if (error) {
        setSending(false)
        setErr(error)
        return
      }
      setDevMode(false)
    }
    setSending(false)
    setSentEmail(e)
    setSentCode(generated)
    setExpiresAt(Date.now() + CODE_TTL)
    setCode('')
    setStep('code')
  }

  const reset = () => {
    setErr(null)
    if (!sentCode) {
      setErr('Solicita un código nuevo.')
      return
    }
    if (Date.now() > expiresAt) {
      setErr('El código expiró. Solicita uno nuevo.')
      return
    }
    if (code !== sentCode) {
      setErr('El código es incorrecto.')
      return
    }
    if (password.length < 4) {
      setErr('La contraseña debe tener al menos 4 caracteres.')
      return
    }
    if (password !== confirm) {
      setErr('Las contraseñas no coinciden.')
      return
    }
    const error = gym.resetPassword(sentEmail, password)
    if (error) {
      setErr(error)
      return
    }
    onDone('Contraseña actualizada. Ya puedes iniciar sesión.')
  }

  return (
    <Sheet title="Recuperar contraseña" onClose={onClose}>
      {step === 'email' ? (
        <>
          <View style={styles.introBox}>
            <Text style={styles.introText}>
              Escribe el correo de tu cuenta y te enviaremos un código de 6 dígitos para
              restablecer tu contraseña.
            </Text>
          </View>

          <View style={styles.fieldWrap}>
            <Label>Correo de tu cuenta</Label>
            <StyledInput
              autoFocus
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="tu@correo.com"
              value={email}
              onChangeText={(v) => {
                setEmail(v)
                setErr(null)
              }}
              onSubmitEditing={request}
            />
          </View>

          {err && (
            <View style={styles.errBox}>
              <AlertIcon size={16} color={colors.ember} />
              <Text style={styles.errText}>{err}</Text>
            </View>
          )}

          <PrimaryButton
            disabled={sending || email.trim().length === 0}
            style={{ marginTop: 20 }}
            icon={<CheckIcon size={20} color={colors.ink} />}
            onPress={request}
          >
            {sending ? 'Enviando…' : 'Enviar código'}
          </PrimaryButton>
        </>
      ) : (
        <>
          <View style={styles.introBox}>
            <Text style={styles.introText}>
              Enviamos un código a <Text style={[styles.bold, { color: accent }]}>{sentEmail}</Text>.
              Cópialo y pégalo aquí (o escríbelo) para continuar.
            </Text>
          </View>

          {devMode && (
            <View style={[styles.devBox, { borderColor: alpha(accent, 0.5) }]}>
              <Text style={[styles.devTitle, { color: accent }]}>Modo prueba (EmailJS sin configurar)</Text>
              <Text style={styles.devCode}>{sentCode}</Text>
            </View>
          )}

          <View style={styles.fieldWrap}>
            <Label>Código de 6 dígitos</Label>
            <StyledInput
              autoFocus
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChangeText={(v) => {
                setCode(onlyDigits(v))
                setErr(null)
              }}
              inputStyle={styles.codeInput}
            />
          </View>

          <View style={styles.fieldWrap}>
            <Label>Nueva contraseña</Label>
            <StyledInput
              secureTextEntry
              autoCapitalize="none"
              placeholder="Mínimo 4 caracteres"
              value={password}
              onChangeText={(v) => {
                setPassword(v)
                setErr(null)
              }}
            />
          </View>

          <View style={styles.fieldWrap}>
            <Label>Confirmar contraseña</Label>
            <StyledInput
              secureTextEntry
              autoCapitalize="none"
              placeholder="Repite la contraseña"
              value={confirm}
              onChangeText={(v) => {
                setConfirm(v)
                setErr(null)
              }}
              onSubmitEditing={reset}
            />
          </View>

          {err && (
            <View style={styles.errBox}>
              <AlertIcon size={16} color={colors.ember} />
              <Text style={styles.errText}>{err}</Text>
            </View>
          )}

          <PrimaryButton
            disabled={sending || code.length !== 6 || password.length === 0}
            style={{ marginTop: 20 }}
            icon={<CheckIcon size={20} color={colors.ink} />}
            onPress={reset}
          >
            Restablecer contraseña
          </PrimaryButton>

          <View style={styles.footerRow}>
            <Pressable onPress={request} disabled={sending} style={styles.footerBtn}>
              <Text style={[styles.footerText, { color: accent }]}>
                {sending ? 'Reenviando…' : 'Reenviar código'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setStep('email')
                setErr(null)
              }}
              style={styles.footerBtn}
            >
              <Text style={styles.footerText}>Usar otro correo</Text>
            </Pressable>
          </View>
        </>
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  introBox: {
    borderRadius: 16,
    backgroundColor: colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  introText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.fog,
  },
  bold: {
    fontFamily: fonts.sansSemiBold,
  },
  fieldWrap: {
    marginTop: 16,
  },
  codeInput: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
    letterSpacing: 8,
  },
  devBox: {
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  devTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  devCode: {
    marginTop: 4,
    fontFamily: fonts.displayBold,
    fontSize: 30,
    letterSpacing: 6,
    color: colors.bone,
  },
  errBox: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    backgroundColor: alpha(colors.ember, 0.12),
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errText: {
    flex: 1,
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    color: colors.ember,
  },
  footerRow: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  footerBtn: {
    paddingVertical: 8,
  },
  footerText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: colors.fog,
  },
})
