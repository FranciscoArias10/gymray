import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Text } from '../text'
import { dayKey, longDate, money, weekdayShort, type Gym } from '../store'
import { alpha, colors, fonts, useAccent, useIsDesktop } from '../theme'
import { EntryRow, CashMoveRow } from '../ui'

export default function History({ gym }: { gym: Gym }) {
  const accent = useAccent()
  const isDesktop = useIsDesktop()

  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date()
      d.setDate(d.getDate() - (6 - i))
      const ts = d.getTime()
      const key = dayKey(ts)
      const entries = gym.entries
        .filter((e) => dayKey(e.ts) === key)
        .sort((a, b) => b.ts - a.ts)
      const moves = gym.cashMovements
        .filter((m) => dayKey(m.ts) === key)
        .sort((a, b) => b.ts - a.ts)
      const timeline = [
        ...entries.map((e) => ({ kind: 'entry' as const, ts: e.ts, item: e })),
        ...moves.map((m) => ({ kind: 'move' as const, ts: m.ts, item: m })),
      ].sort((a, b) => b.ts - a.ts)
      const sales = entries.filter((e) => e.kind === 'sale').reduce((s, e) => s + e.amount, 0)
      const total = entries.reduce((s, e) => s + e.amount, 0)
      return {
        key,
        short: weekdayShort(ts),
        long: longDate(ts),
        entries,
        timeline,
        total,
        sales,
        daily: total - sales,
      }
    })
  }, [gym.entries, gym.cashMovements])

  const [sel, setSel] = useState(days[6].key)
  const day = days.find((d) => d.key === sel) ?? days[6]
  const max = Math.max(...days.map((d) => d.total), 1)
  const week = days.reduce((s, d) => s + d.total, 0)
  const weekSales = days.reduce((s, d) => s + d.sales, 0)
  const weekVisits = days.reduce(
    (s, d) => s + d.entries.filter((e) => e.kind !== 'sale').length,
    0,
  )
  const closing = gym.closings.find((c) => c.day === sel)

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.container, isDesktop && styles.containerDesktop]}
    >
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={styles.title}>Historial</Text>
      <Text style={styles.subtitle}>Ingresos y asistencia de la semana</Text>

      <View style={[styles.grid, isDesktop && styles.gridDesktop]}>
        <View style={[styles.chartCard, isDesktop && styles.halfCol]}>
          <Text style={styles.chartKicker}>Últimos 7 días</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.weekTotal, { color: accent }]}>{money(week)}</Text>

          <View style={styles.pillsRow}>
            <View style={styles.pillMuted}>
              <Text style={styles.pillMutedText}>
                <Text style={styles.pillMutedBold}>{weekVisits}</Text> visitas
              </Text>
            </View>
            <View style={[styles.pillAccent, { backgroundColor: alpha(accent, 0.12) }]}>
              <Text style={[styles.pillAccentText, { color: accent }]}>
                {money(weekSales)} en membresías
              </Text>
            </View>
          </View>

          <View style={styles.chartBars}>
            {days.map((d) => {
              const active = d.key === sel
              const hPct = Math.max((d.total / max) * 100, 5)
              const salesPct = d.total ? (d.sales / d.total) * 100 : 0
              return (
                <Pressable
                  key={d.key}
                  onPress={() => setSel(d.key)}
                  style={styles.barCol}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.barAmount,
                      { color: active ? accent : 'transparent' },
                    ]}
                  >
                    {money(d.total)}
                  </Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: `${hPct}%`,
                          backgroundColor: active ? accent : 'rgba(255,255,255,0.1)',
                        },
                      ]}
                    >
                      {salesPct > 0 && (
                        <View
                          style={[
                            styles.barSalesSlice,
                            {
                              height: `${salesPct}%`,
                              backgroundColor: active
                                ? 'rgba(13,14,11,0.35)'
                                : alpha(accent, 0.45),
                            },
                          ]}
                        />
                      )}
                    </View>
                  </View>
                  <Text
                    style={[
                      styles.barDay,
                      active
                        ? { fontFamily: fonts.sansBold, color: colors.bone }
                        : { fontFamily: fonts.sansRegular, color: colors.fog },
                    ]}
                  >
                    {d.short}
                  </Text>
                </Pressable>
              )
            })}
          </View>

          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, { backgroundColor: 'rgba(255,255,255,0.25)' }]} />
              <Text style={styles.legendText}>Entradas del día</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, { backgroundColor: alpha(accent, 0.6) }]} />
              <Text style={styles.legendText}>Membresías vendidas</Text>
            </View>
          </View>
        </View>

        <View style={isDesktop ? styles.halfCol : undefined}>
          <View style={[styles.dayHeader, isDesktop && { marginTop: 0 }]}>
            <Text style={styles.dayTitle}>{day.long}</Text>
            <Text style={styles.dayTotal}>{money(day.total)}</Text>
          </View>

          {closing && (
            <View
              style={[
                styles.closingBanner,
                {
                  backgroundColor:
                    closing.counted === closing.expected
                      ? alpha(accent, 0.1)
                      : alpha(colors.ember, 0.12),
                },
              ]}
            >
              <Text
                style={[
                  styles.closingText,
                  { color: closing.counted === closing.expected ? accent : colors.ember },
                ]}
              >
                Caja cerrada: esperado {money(closing.expected)}, contado {money(closing.counted)}
                {closing.counted !== closing.expected &&
                  ` (${closing.counted > closing.expected ? 'sobran' : 'faltan'} ${money(Math.abs(closing.counted - closing.expected))})`}
              </Text>
            </View>
          )}

          {day.timeline.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>Sin movimientos este día.</Text>
            </View>
          ) : (
            <View style={styles.entriesCard}>
              {day.timeline.map((row, idx) => (
                <View key={row.item.id}>
                  {idx > 0 && <View style={styles.divider} />}
                  {row.kind === 'entry' ? (
                    <EntryRow e={row.item} />
                  ) : (
                    <CashMoveRow m={row.item} />
                  )}
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 28,
  },
  containerDesktop: {
    width: '100%',
    maxWidth: 1152,
    alignSelf: 'center',
    paddingHorizontal: 32,
    paddingTop: 32,
  },
  title: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 30,
    lineHeight: 32,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  subtitle: {
    marginTop: 4,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  grid: {},
  gridDesktop: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 32,
  },
  halfCol: {
    flex: 1,
    minWidth: 0,
    marginTop: 0,
  },
  chartCard: {
    marginTop: 20,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: colors.panel,
    padding: 20,
  },
  chartKicker: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    color: colors.fog,
  },
  weekTotal: {
    marginTop: 4,
    fontFamily: fonts.displayExtraBold,
    fontSize: 56,
    lineHeight: 58,
  },
  pillsRow: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillMuted: {
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillMutedText: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  pillMutedBold: {
    fontFamily: fonts.sansBold,
    color: colors.bone,
  },
  pillAccent: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillAccentText: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
  },
  chartBars: {
    marginTop: 24,
    height: 150,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  barCol: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  barAmount: {
    fontFamily: fonts.sansBold,
    fontSize: 10,
  },
  barTrack: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  barSalesSlice: {
    width: '100%',
  },
  barDay: {
    fontSize: 12,
    textTransform: 'capitalize',
  },
  legendRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendBox: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  legendText: {
    fontFamily: fonts.sansRegular,
    fontSize: 11,
    color: colors.fog,
  },
  dayHeader: {
    marginTop: 28,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  dayTitle: {
    flex: 1,
    fontFamily: fonts.displayBold,
    fontSize: 20,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  dayTotal: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  closingBanner: {
    marginBottom: 12,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  closingText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
  },
  emptyBox: {
    borderRadius: 24,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 24,
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  entriesCard: {
    overflow: 'hidden',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: colors.panel,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
})

