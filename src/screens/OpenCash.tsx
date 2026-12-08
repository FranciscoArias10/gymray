import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Text } from '../text'
import { CheckIcon } from '../icons'
import { cashSummaryForDay, dayKey, money, type Gym } from '../store'
import { alpha, colors, fonts, useAccent } from '../theme'
import { Label, PrimaryButton, Sheet, StyledInput } from '../ui'

export default function OpenCash({
  gym,
  onClose,
  onDone,
}: {
  gym: Gym
  onClose: () => void
  onDone: (m: string) => void
}) {
  const accent = useAccent()
  const today = dayKey(Date.now())
  const existing = gym.openings.find((o) => o.day === today)
  const summary = cashSummaryForDay(gym, today)

  const [val, setVal] = useState(existing ? String(existing.amount) : '')
  const amount = parseFloat(val.replace(',', '.'))
  const has = !Number.isNaN(amount) && amount >= 0
  const drawerNow = Math.round((summary.cashInDrawer - summary.opening + (has ? amount : 0)) * 100) / 100

  return (
    <Sheet title="Apertura de caja" onClose={onClose}>
      <View style={styles.summaryGrid}>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Ventas en efectivo hoy</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.summaryValue, { color: accent }]}>{money(summary.cashSales)}</Text>
        </View>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Transferencias</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.summaryValue, { color: colors.bone }]}>{money(summary.transferSales)}</Text>
        </View>
      </View>

      <View style={styles.inputSection}>
        <Label>Efectivo con el que abres caja</Label>
        <StyledInput
          autoFocus
          keyboardType="decimal-pad"
          placeholder="0.00"
          value={val}
          onChangeText={setVal}
          inputStyle={styles.countInput}
        />
      </View>

      {has && (
        <View style={[styles.previewBox, { backgroundColor: alpha(accent, 0.1) }]}>
          <Text style={[styles.previewText, { color: accent }]}>
            Efectivo en caja al abrir: {money(drawerNow)}
          </Text>
        </View>
      )}

      <PrimaryButton
        disabled={!has}
        style={{ marginTop: 20 }}
        icon={<CheckIcon size={22} color={colors.ink} />}
        onPress={() => {
          gym.openDay(amount)
          onDone(`Caja abierta · ${money(amount)} de fondo inicial`)
        }}
      >
        {existing ? 'Actualizar apertura' : 'Abrir caja'}
      </PrimaryButton>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  summaryGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryBox: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: colors.ink,
    padding: 16,
  },
  summaryLabel: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  summaryValue: {
    marginTop: 4,
    fontFamily: fonts.displayBold,
    fontSize: 30,
    lineHeight: 32,
  },
  inputSection: {
    marginTop: 20,
  },
  countInput: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
  },
  previewBox: {
    marginTop: 12,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  previewText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
  },
})
