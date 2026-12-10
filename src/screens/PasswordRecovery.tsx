import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Text } from '../text'
import { AlertIcon, CheckIcon } from '../icons'
import type { Gym } from '../store'
import { alpha, colors, fonts, useAccent } from '../theme'
import { Label, PrimaryButton, Sheet, StyledInput } from '../ui'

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
    setSending(true)
    const error = await gym.sendResetCode(e)
    setSending(false)
    if (error) {
      setErr(error)
      return
    }
    setSentEmail(e)
    setCode('')
    setStep('code')
  }

  const reset = async () => {
    setErr(null)
    if (code.length !== 6) {
      setErr('Escribe el código de 6 dígitos.')
      return
    }
    if (password.length < 8) {
      setErr('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (password !== confirm) {
      setErr('Las contraseñas no coinciden.')
      return
    }
    setSending(true)
    const error = await gym.resetPassword(sentEmail, code, password)
    setSending(false)
    if (error) {
      setErr(error)
      return
    }
    onDone('Contraseña actualizada. Ya puedes iniciar sesión.')
  }

  const handleClose = () => {
    void gym.cancelRecovery()
    onClose()
  }

  return (
    <Sheet title="Recuperar contraseña" onClose={handleClose}>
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
              Si <Text style={[styles.bold, { color: accent }]}>{sentEmail}</Text> tiene una cuenta,
              te llegará un código en unos segundos. Revisa también la carpeta de spam y escríbelo
              aquí para continuar.
            </Text>
          </View>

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
              placeholder="Mínimo 8 caracteres"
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
            {sending ? 'Guardando…' : 'Restablecer contraseña'}
          </PrimaryButton>

          <View style={styles.footerRow}>
            <Pressable onPress={request} disabled={sending} style={styles.footerBtn}>
              <Text style={[styles.footerText, { color: accent }]}>
                {sending ? 'Reenviando…' : 'Reenviar código'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                void gym.cancelRecovery()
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
