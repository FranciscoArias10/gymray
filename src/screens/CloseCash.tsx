import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Text } from '../text'
import { CheckIcon, UnlockIcon } from '../icons'
import { cashSummaryForDay, dayKey, money, type Gym } from '../store'
import { alpha, colors, fonts, useAccent } from '../theme'
import { Label, PrimaryButton, Sheet, StyledInput } from '../ui'

export default function CloseCash({
  gym,
  onClose,
  onDone,
  onOpenCash,
}: {
  gym: Gym
  onClose: () => void
  onDone: (m: string) => void
  onOpenCash?: () => void
}) {
  const accent = useAccent()
  const today = dayKey(Date.now())
  const existing = gym.closings.find((c) => c.day === today)
  const summary = cashSummaryForDay(gym, today)
  const expected = summary.cashInDrawer
  const transfer = summary.transferSales
  const hasCashMoves = summary.opening > 0 || summary.deposits > 0 || summary.withdrawals > 0

  const [val, setVal] = useState(existing ? String(existing.counted) : '')
  const counted = parseFloat(val.replace(',', '.'))
  const has = !Number.isNaN(counted)
  const diff = has ? Math.round((counted - expected) * 100) / 100 : 0

  return (
    <Sheet title="Cierre de caja" onClose={onClose}>
      <View style={styles.summaryGrid}>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Efectivo esperado</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.summaryValue, { color: accent }]}>{money(expected)}</Text>
        </View>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Transferencias</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.summaryValue, { color: colors.bone }]}>{money(transfer)}</Text>
        </View>
      </View>

      {hasCashMoves && (
        <View style={styles.breakdownCard}>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownKey}>Ventas en efectivo</Text>
            <Text style={styles.breakdownVal}>{money(summary.cashSales)}</Text>
          </View>
          {summary.opening > 0 && (
            <View style={styles.breakdownRow}>
              <Text style={styles.breakdownKey}>+ Fondo de apertura</Text>
              <Text style={[styles.breakdownVal, { color: accent }]}>
                +{money(summary.opening)}
              </Text>
            </View>
          )}
          {summary.deposits > 0 && (
            <View style={styles.breakdownRow}>
              <Text style={styles.breakdownKey}>+ Fondo dejado (vueltos)</Text>
              <Text style={[styles.breakdownVal, { color: accent }]}>
                +{money(summary.deposits)}
              </Text>
            </View>
          )}
          {summary.withdrawals > 0 && (
            <View style={styles.breakdownRow}>
              <Text style={styles.breakdownKey}>- Retiros del dueño</Text>
              <Text style={[styles.breakdownVal, { color: colors.amber }]}>
                -{money(summary.withdrawals)}
              </Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.inputSection}>
        <Label>Efectivo contado en caja</Label>
        <StyledInput
          keyboardType="decimal-pad"
          placeholder="0.00"
          value={val}
          onChangeText={setVal}
          inputStyle={styles.countInput}
        />
      </View>

      {has && (
        <View
          style={[
            styles.diffBox,
            { backgroundColor: diff === 0 ? alpha(accent, 0.1) : alpha(colors.ember, 0.12) },
          ]}
        >
          <Text style={[styles.diffText, { color: diff === 0 ? accent : colors.ember }]}>
            {diff === 0
              ? 'Cuadra perfecto. No hay diferencia.'
              : diff > 0
                ? `Sobran ${money(diff)} en caja.`
                : `Faltan ${money(-diff)} en caja.`}
          </Text>
        </View>
      )}

      <PrimaryButton
        disabled={!has}
        style={{ marginTop: 20 }}
        icon={<CheckIcon size={22} color={colors.ink} />}
        onPress={() => {
          gym.closeDay(expected, counted)
          onDone(`Caja cerrada · ${money(summary.salesTotal)} en ventas del día`)
        }}
      >
        {existing ? 'Actualizar cierre' : 'Cerrar caja'}
      </PrimaryButton>

      {existing && gym.isOwner && (
        <Pressable
          onPress={() => onOpenCash?.()}
          style={({ pressed }) => [
            styles.reopenBtn,
            {
              borderColor: alpha(accent, 0.45),
              backgroundColor: alpha(accent, 0.12),
            },
            pressed && { transform: [{ scale: 0.98 }], opacity: 0.85 },
          ]}
        >
          <UnlockIcon size={18} color={accent} />
          <Text style={[styles.reopenBtnText, { color: accent }]}>Abrir caja</Text>
        </Pressable>
      )}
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
  breakdownCard: {
    marginTop: 10,
    borderRadius: 16,
    backgroundColor: colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 6,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownKey: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    color: colors.fog,
  },
  breakdownVal: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: colors.bone,
  },
  inputSection: {
    marginTop: 20,
  },
  countInput: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
  },
  diffBox: {
    marginTop: 12,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  diffText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
  },
  reopenBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 22,
    borderWidth: 1,
    paddingVertical: 14,
  },
  reopenBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
  },
})

