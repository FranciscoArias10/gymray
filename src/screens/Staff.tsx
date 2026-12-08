import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Text } from '../text'
import { UserPlusIcon } from '../icons'
import { type Gym } from '../store'
import { alpha, colors, fonts } from '../theme'
import { Label, PrimaryButton, Sheet, StyledInput } from '../ui'

export function StaffSheet({
  gym,
  onClose,
  onDone,
}: {
  gym: Gym
  onClose: () => void
  onDone: (m: string) => void
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const valid =
    name.trim().length >= 2 &&
    /^\S+@\S+\.\S+$/.test(email.trim()) &&
    password.length >= 6

  const submit = async () => {
    if (saving) return
    setErr(null)
    setSaving(true)
    const error = await gym.addStaff({ name, email, password })
    setSaving(false)
    if (error) {
      setErr(error)
      return
    }
    onDone('Recepcionista creado')
  }

  return (
    <Sheet title="Nuevo recepcionista" onClose={onClose}>
      <View style={styles.formStack}>
        <View>
          <Label>Nombre completo</Label>
          <StyledInput
            autoFocus
            placeholder="Ej. Sofía Torres"
            value={name}
            onChangeText={setName}
          />
        </View>
        <View>
          <Label>Correo de acceso</Label>
          <StyledInput
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="recepcion@migym.com"
            value={email}
            onChangeText={setEmail}
          />
        </View>
        <View>
          <Label>Contraseña</Label>
          <StyledInput
            autoCapitalize="none"
            placeholder="Mínimo 6 caracteres"
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={() => {
              if (valid) submit()
            }}
          />
        </View>
      </View>

      <View style={styles.infoBox}>
        <Text style={styles.infoText}>
          Tendrá acceso únicamente a Hoy y Clientes para registrar entradas, socios y membresías. No
          podrá ver Historial, cambiar la configuración, mover efectivo del dueño ni eliminar la
          cuenta del gimnasio.
        </Text>
      </View>

      {err && (
        <View style={styles.errBox}>
          <Text style={styles.errText}>{err}</Text>
        </View>
      )}

      <PrimaryButton
        disabled={!valid || saving}
        style={{ marginTop: 20 }}
        icon={<UserPlusIcon size={20} color={colors.ink} />}
        onPress={submit}
      >
        {saving ? 'Creando…' : 'Crear recepcionista'}
      </PrimaryButton>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  formStack: {
    gap: 12,
  },
  infoBox: {
    marginTop: 16,
    borderRadius: 16,
    backgroundColor: colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  infoText: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.fog,
  },
  errBox: {
    marginTop: 12,
    borderRadius: 16,
    backgroundColor: alpha(colors.ember, 0.12),
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.ember,
  },
})

