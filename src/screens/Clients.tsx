import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Text } from '../text'
import { PlusIcon, SearchIcon } from '../icons'
import { memberStatus, purgeDate, type Gym } from '../store'
import { colors, fonts, useAccent, useIsDesktop } from '../theme'
import { Avatar, MemberBadge, StyledInput } from '../ui'

type Filter = 'all' | 'members' | 'soon' | 'expired' | 'none'

export default function Clients({
  gym,
  onPick,
  onNew,
}: {
  gym: Gym
  onPick: (id: string) => void
  onNew: () => void
}) {
  const accent = useAccent()
  const isDesktop = useIsDesktop()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const t = q.trim().toLowerCase()

  const rows = gym.clients.map((c) => {
    const mine = gym.entries.filter((e) => e.clientId === c.id && e.kind !== 'sale')
    const last = mine.length ? Math.max(...mine.map((e) => e.ts)) : 0
    return { c, s: memberStatus(c), visits: mine.length, last, purge: purgeDate(gym, c) }
  })

  const counts: Record<Filter, number> = {
    all: rows.length,
    members: rows.filter((r) => r.s.state === 'active' || r.s.state === 'soon').length,
    soon: rows.filter((r) => r.s.state === 'soon').length,
    expired: rows.filter((r) => r.s.state === 'expired').length,
    none: rows.filter((r) => r.s.state === 'none').length,
  }
  const chips: { id: Filter; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'members', label: 'Socios' },
    { id: 'soon', label: 'Por vencer' },
    { id: 'expired', label: 'Vencidas' },
    { id: 'none', label: 'Sin membresía' },
  ]

  const list = rows
    .filter(({ c, s }) => {
      if (t && !(c.name.toLowerCase().includes(t) || c.cedula.includes(t) || c.phone.includes(t))) {
        return false
      }
      if (filter === 'members') return s.state === 'active' || s.state === 'soon'
      if (filter === 'all') return true
      return s.state === filter
    })
    .sort((a, b) => b.last - a.last)

  const purgeIn = (ts: number) => {
    const h = Math.ceil((ts - Date.now()) / 3600000)
    return h <= 24 ? `en ${Math.max(h, 1)} h` : `en ${Math.ceil(h / 24)} d`
  }

  const ago = (ts: number) => {
    if (!ts) return 'Sin visitas'
    const days = Math.floor((Date.now() - ts) / 86400000)
    return days === 0 ? 'Hoy' : days === 1 ? 'Ayer' : `Hace ${days} días`
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.container, isDesktop && styles.containerDesktop]}
    >
      <View style={[styles.headerRow, !isDesktop && styles.sidePad]}>
        <View>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={styles.title}>Clientes</Text>
          <Text style={styles.subtitle}>
            {counts.members} socios activos de {counts.all}
          </Text>
        </View>
        <Pressable
          onPress={onNew}
          style={({ pressed }) => [
            styles.newBtn,
            { backgroundColor: accent },
            pressed && { transform: [{ scale: 0.95 }] },
          ]}
        >
          <PlusIcon size={16} color={colors.ink} />
          <Text style={styles.newBtnText}>Nuevo</Text>
        </Pressable>
      </View>

      <View style={[styles.searchWrap, !isDesktop && styles.sideMargin]}>
        <StyledInput
          leftIcon={<SearchIcon size={20} color={colors.fog} />}
          placeholder="Buscar por nombre, cédula o teléfono"
          value={q}
          onChangeText={setQ}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.chipsRow,
          !isDesktop && styles.sidePad,
        ]}
      >
        {chips.map((ch) => {
          const active = filter === ch.id
          return (
            <Pressable
              key={ch.id}
              onPress={() => setFilter(ch.id)}
              style={[
                styles.chip,
                active
                  ? { borderColor: accent, backgroundColor: accent }
                  : { borderColor: 'rgba(255,255,255,0.1)' },
              ]}
            >
              <Text style={[styles.chipLabel, { color: active ? colors.ink : colors.fog }]}>
                {ch.label}
              </Text>
              <Text
                style={[
                  styles.chipCount,
                  { color: active ? 'rgba(13,14,11,0.6)' : 'rgba(141,147,132,0.7)' },
                ]}
              >
                {counts[ch.id]}
              </Text>
            </Pressable>
          )
        })}
      </ScrollView>

      {isDesktop ? (
        <View style={styles.desktopGrid}>
          {list.map(({ c, s, visits, last, purge }) => (
            <Pressable
              key={c.id}
              onPress={() => onPick(c.id)}
              style={({ pressed }) => [
                styles.desktopCard,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Avatar name={c.name} ring={s.state === 'active' || s.state === 'soon'} />
              <View style={styles.clientInfo}>
                <Text style={styles.clientName} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={styles.clientMeta}>
                  {visits} visitas · {ago(last)}
                  {purge !== null && (
                    <Text style={styles.purgeWarn}> · se borra {purgeIn(purge)}</Text>
                  )}
                </Text>
              </View>
              <MemberBadge client={c} />
            </Pressable>
          ))}
          {list.length === 0 && <Text style={styles.emptyDesktop}>Sin resultados.</Text>}
        </View>
      ) : (
        <View style={[styles.mobileList, styles.sideMargin]}>
          {list.map(({ c, s, visits, last, purge }, idx) => (
            <View key={c.id}>
              {idx > 0 && <View style={styles.divider} />}
              <Pressable
                onPress={() => onPick(c.id)}
                style={({ pressed }) => [
                  styles.mobileRow,
                  pressed && { backgroundColor: 'rgba(255,255,255,0.05)' },
                ]}
              >
                <Avatar name={c.name} ring={s.state === 'active' || s.state === 'soon'} />
                <View style={styles.clientInfo}>
                  <Text style={styles.clientName} numberOfLines={1}>
                    {c.name}
                  </Text>
                  <Text style={styles.clientMeta}>
                    {visits} visitas · {ago(last)}
                    {purge !== null && (
                      <Text style={styles.purgeWarn}> · se borra {purgeIn(purge)}</Text>
                    )}
                  </Text>
                </View>
                <MemberBadge client={c} />
              </Pressable>
            </View>
          ))}
          {list.length === 0 && <Text style={styles.emptyMobile}>Sin resultados.</Text>}
        </View>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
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
  sidePad: {
    paddingHorizontal: 20,
  },
  sideMargin: {
    marginHorizontal: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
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
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  newBtnText: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
    color: colors.ink,
  },
  searchWrap: {
    marginTop: 20,
  },
  chipsRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipLabel: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
  },
  chipCount: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
  },
  mobileList: {
    marginTop: 16,
    overflow: 'hidden',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: colors.panel,
  },
  mobileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  desktopGrid: {
    marginTop: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  desktopCard: {
    width: '49%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: colors.panel,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  clientInfo: {
    flex: 1,
    minWidth: 0,
  },
  clientName: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
    color: colors.bone,
  },
  clientMeta: {
    marginTop: 2,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  purgeWarn: {
    color: colors.amber,
  },
  emptyMobile: {
    paddingHorizontal: 16,
    paddingVertical: 40,
    textAlign: 'center',
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  emptyDesktop: {
    width: '100%',
    paddingVertical: 40,
    textAlign: 'center',
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
})

