import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Text } from '../text'
import { AlertIcon, CashInIcon, CashOutIcon } from '../icons'
import { cashSummaryForDay, dayKey, money, type CashMoveKind, type Gym } from '../store'
import { alpha, colors, fonts, useAccent } from '../theme'
import { Label, PrimaryButton, Sheet, StyledInput } from '../ui'

const DEPOSIT_AMOUNTS = [5, 10, 20, 50]
const WITHDRAW_AMOUNTS = [10, 20, 50]
const DEPOSIT_NOTES = ['Fondo para vueltos', 'Caja chica', 'Cambio']
const WITHDRAW_NOTES = ['Retiro del dueño', 'Depósito banco', 'Pago gastos']

export default function CashMove({
  gym,
  initialKind = 'deposit',
  onClose,
  onDone,
}: {
  gym: Gym
  initialKind?: CashMoveKind
  onClose: () => void
  onDone: (m: string) => void
}) {
  const accent = useAccent()
  const [kind, setKind] = useState<CashMoveKind>(initialKind)
  const [val, setVal] = useState('')
  const [note, setNote] = useState('')

  const summary = cashSummaryForDay(gym, dayKey(Date.now()))
  const amount = parseFloat(val.replace(',', '.'))
  const validAmount = !Number.isNaN(amount) && amount > 0
  const insufficient = kind === 'withdrawal' && validAmount && amount > summary.cashInDrawer + 0.001
  const nextCash =
    kind === 'deposit'
      ? Math.round((summary.cashInDrawer + (validAmount ? amount : 0)) * 100) / 100
      : Math.round((summary.cashInDrawer - (validAmount ? amount : 0)) * 100) / 100

  const presets = kind === 'deposit' ? DEPOSIT_NOTES : WITHDRAW_NOTES

  return (
    <Sheet
      title={kind === 'deposit' ? 'Dejar dinero en caja' : 'Retirar de caja'}
      onClose={onClose}
    >
      <View style={styles.tabs}>
        {(
          [
            ['deposit', 'Dejar fondo'],
            ['withdrawal', 'Retirar caja'],
          ] as const
        ).map(([id, label]) => {
          const active = kind === id
          return (
            <Pressable
              key={id}
              onPress={() => setKind(id)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
            </Pressable>
          )
        })}
      </View>

      <View style={styles.drawerCard}>
        <Text style={styles.drawerLabel}>Efectivo en caja ahora</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.drawerValue, { color: accent }]}>{money(summary.cashInDrawer)}</Text>
        <Text style={styles.drawerMeta}>
          Ventas {money(summary.cashSales)}
          {summary.deposits > 0 ? ` · Fondo +${money(summary.deposits)}` : ''}
          {summary.withdrawals > 0 ? ` · Retiros -${money(summary.withdrawals)}` : ''}
        </Text>
      </View>

      <View style={styles.fieldWrap}>
        <Label>Monto ($)</Label>
        <StyledInput
          autoFocus
          keyboardType="decimal-pad"
          placeholder="0.00"
          value={val}
          onChangeText={setVal}
          inputStyle={styles.amountInput}
        />
        <View style={styles.quickRow}>
          {(kind === 'deposit' ? DEPOSIT_AMOUNTS : WITHDRAW_AMOUNTS).map((n) => (
            <Pressable
              key={n}
              onPress={() => setVal(String(n))}
              style={({ pressed }) => [styles.quickChip, pressed && { opacity: 0.75 }]}
            >
              <Text style={styles.quickChipText}>{`$${n}`}</Text>
            </Pressable>
          ))}
          {kind === 'withdrawal' && summary.cashInDrawer > 0 && (
            <Pressable
              onPress={() => setVal(summary.cashInDrawer.toFixed(2))}
              style={({ pressed }) => [
                styles.quickChip,
                { borderColor: alpha(colors.amber, 0.45) },
                pressed && { opacity: 0.75 },
              ]}
            >
              <Text style={[styles.quickChipText, { color: colors.amber }]}>
                {`Todo (${money(summary.cashInDrawer)})`}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.fieldWrap}>
        <Label>Motivo (opcional)</Label>
        <StyledInput
          placeholder={
            kind === 'deposit' ? 'Ej. Fondo para vueltos' : 'Ej. Retiro del dueño'
          }
          value={note}
          onChangeText={setNote}
        />
        <View style={styles.quickRow}>
          {presets.map((p) => {
            const active = note === p
            return (
              <Pressable
                key={p}
                onPress={() => setNote(p)}
                style={[
                  styles.quickChip,
                  active && { borderColor: accent, backgroundColor: alpha(accent, 0.1) },
                ]}
              >
                <Text style={[styles.quickChipText, active && { color: accent }]}>{p}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      {insufficient && (
        <View style={styles.warnBox}>
          <AlertIcon size={16} color={colors.ember} />
          <Text style={styles.warnText}>
            No hay suficiente efectivo en caja (disponible {money(summary.cashInDrawer)}).
          </Text>
        </View>
      )}

      {validAmount && !insufficient && (
        <View
          style={[
            styles.previewBox,
            {
              backgroundColor:
                kind === 'deposit' ? alpha(accent, 0.1) : alpha(colors.amber, 0.12),
            },
          ]}
        >
          <Text
            style={[
              styles.previewText,
              { color: kind === 'deposit' ? accent : colors.amber },
            ]}
          >
            Quedará en caja: {money(nextCash)}
          </Text>
        </View>
      )}

      <PrimaryButton
        disabled={!validAmount || insufficient}
        bgColor={kind === 'deposit' ? accent : colors.amber}
        style={{ marginTop: 20 }}
        icon={
          kind === 'deposit' ? (
            <CashInIcon size={20} color={colors.ink} />
          ) : (
            <CashOutIcon size={20} color={colors.ink} />
          )
        }
        onPress={() => {
          const m = gym.addCashMovement(kind, amount, note)
          onDone(
            kind === 'deposit'
              ? `Fondo agregado · +${money(m.amount)}`
              : `Retiro registrado · -${money(m.amount)}`,
          )
        }}
      >
        {kind === 'deposit'
          ? `Dejar${validAmount ? ` ${money(amount)}` : ''}`
          : `Retirar${validAmount ? ` ${money(amount)}` : ''}`}
      </PrimaryButton>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    borderRadius: 16,
    backgroundColor: colors.ink,
    padding: 4,
  },
  tab: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: colors.bone,
  },
  tabText: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
    color: colors.fog,
  },
  tabTextActive: {
    color: colors.ink,
  },
  drawerCard: {
    marginTop: 16,
    borderRadius: 16,
    backgroundColor: colors.ink,
    padding: 16,
  },
  drawerLabel: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  drawerValue: {
    marginTop: 4,
    fontFamily: fonts.displayBold,
    fontSize: 32,
    lineHeight: 34,
  },
  drawerMeta: {
    marginTop: 6,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  fieldWrap: {
    marginTop: 16,
  },
  amountInput: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
  },
  quickRow: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  quickChipText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
    color: colors.fog,
  },
  warnBox: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    backgroundColor: alpha(colors.ember, 0.12),
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  warnText: {
    flex: 1,
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: colors.ember,
  },
  previewBox: {
    marginTop: 14,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  previewText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
  },
})

