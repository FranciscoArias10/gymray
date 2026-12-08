import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Text } from '../text'
import {
  AlertIcon,
  CrownIcon,
  LockIcon,
  SettingsIcon,
  TrashIcon,
  UserPlusIcon,
} from '../icons'
import {
  BLOCK_DAYS,
  GRACE_DAYS,
  billingStatus,
  money,
  shortDate,
  statusLabel,
  type Gym,
} from '../store'
import { alpha, colors, fonts, useAccent, useIsDesktop } from '../theme'
import { Avatar, GymBadge, Label, PrimaryButton, Sheet, StyledInput } from '../ui'
import { SettingsSheet } from './Settings'
import { StaffSheet } from './Staff'

export function BillingBanner({ gym }: { gym: Gym }) {
  const accent = useAccent()
  const isDesktop = useIsDesktop()
  const b = billingStatus(gym)
  const d = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`

  let bg = ''
  let fg: string = colors.ink
  let msg = ''

  if (b.state === 'trial') {
    bg = b.days <= 7 ? alpha(colors.amber, 0.12) : alpha(accent, 0.1)
    fg = b.days <= 7 ? colors.amber : accent
    msg = `Prueba gratis: te quedan ${d(b.days)}.`
  } else if (b.state === 'soon') {
    bg = alpha(colors.amber, 0.12)
    fg = colors.amber
    msg = `Tu servicio vence en ${d(b.days)}. Comunícate con el administrador para renovarlo.`
  } else if (b.stage === 'grace') {
    bg = alpha(colors.ember, 0.12)
    fg = colors.ember
    msg = `Tu servicio venció hace ${d(b.days)}. Tienes ${d(GRACE_DAYS - b.days + 1)} de gracia; después la app pasará a solo lectura. Comunícate con el administrador.`
  } else if (b.stage === 'readonly') {
    bg = colors.ember
    fg = colors.ink
    msg = `Modo solo lectura: puedes ver tus datos, pero no registrar entradas ni cobros. Comunícate con el administrador: se bloqueará en ${d(BLOCK_DAYS - b.days + 1)}.`
  }

  if (!msg) return null

  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: bg, marginHorizontal: isDesktop ? 0 : 20 },
      ]}
    >
      <View style={{ marginTop: 2 }}>
        <AlertIcon size={16} color={fg} />
      </View>
      <Text style={[styles.bannerText, { color: fg }]}>{msg}</Text>
    </View>
  )
}

export function SuspendedScreen({ gym }: { gym: Gym }) {
  return (
    <View style={styles.suspendedWrap}>
      <View style={styles.suspendedBox}>
        <View style={styles.suspendedIcon}>
          <LockIcon size={32} color={colors.ember} />
        </View>
        <Text style={styles.suspendedTitle}>Servicio suspendido</Text>
        <Text style={styles.suspendedBody}>
          El acceso de <Text style={styles.suspendedBold}>{gym.name}</Text> está pausado. Tus
          clientes, entradas y membresías están a salvo y volverás a verlos apenas se registre tu
          pago. Escribe a soporte por WhatsApp para reactivarlo.
        </Text>
        <Pressable
          onPress={gym.logout}
          style={({ pressed }) => [styles.suspendedBtn, pressed && { opacity: 0.75 }]}
        >
          <Text style={styles.suspendedBtnText}>Cerrar sesión</Text>
        </Pressable>
      </View>
    </View>
  )
}

export default function Account({
  gym,
  onToast,
}: {
  gym: Gym
  onToast: (m: string) => void
}) {
  const accent = useAccent()
  const isDesktop = useIsDesktop()
  const [sheet, setSheet] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [addingStaff, setAddingStaff] = useState(false)
  const b = billingStatus(gym)

  const toneBg =
    b.state === 'active' || b.state === 'trial'
      ? alpha(accent, 0.15)
      : b.state === 'soon' || b.stage === 'grace'
        ? alpha(colors.amber, 0.15)
        : alpha(colors.ember, 0.15)
  const toneFg =
    b.state === 'active' || b.state === 'trial'
      ? accent
      : b.state === 'soon' || b.stage === 'grace'
        ? colors.amber
        : colors.ember

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.container,
        isDesktop && styles.containerDesktop,
      ]}
    >
      <View style={!isDesktop && styles.sidePad}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={styles.pageTitle}>Mi cuenta</Text>
        <Text style={styles.pageEmail}>{gym.email}</Text>
      </View>

      <View style={[styles.cardsWrap, isDesktop && styles.cardsWrapDesktop]}>
        <View style={[styles.card, isDesktop ? styles.cardDesktop : styles.cardMobile]}>
          <View style={styles.gymHeader}>
            <GymBadge
              logo={gym.logo}
              name={gym.name}
              accent={accent}
              size={48}
              radius={16}
              fallback="initial"
            />
            <View style={styles.gymMetaWrap}>
              <Text style={styles.gymName} numberOfLines={1}>
                {gym.name}
              </Text>
              <Text style={styles.gymSub} numberOfLines={1}>
                {gym.city || 'Sin ciudad'} · entrada {money(gym.price)} · {gym.plans.length} planes
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => setSheet(true)}
            style={({ pressed }) => [styles.configBtn, pressed && { opacity: 0.75 }]}
          >
            <SettingsIcon size={16} color={colors.bone} />
            <Text style={styles.configBtnText}>Configurar precios y planes</Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.card,
            isDesktop ? styles.cardDesktop : [styles.cardMobile, { marginTop: 12 }],
          ]}
        >
          <View style={styles.serviceTop}>
            <Text style={styles.serviceTitle}>Servicio de la app</Text>
            <View style={[styles.statusPill, { backgroundColor: toneBg }]}>
              <Text style={[styles.statusPillText, { color: toneFg }]}>{statusLabel(gym)}</Text>
            </View>
          </View>
          <View style={styles.serviceRow}>
            <Text style={styles.serviceKey}>
              {b.state === 'trial' ? 'Prueba hasta' : b.state === 'overdue' ? 'Venció el' : 'Pagado hasta'}
            </Text>
            <Text style={styles.serviceVal}>{b.until ? shortDate(b.until) : '—'}</Text>
          </View>
          <View style={styles.infoNote}>
            <View style={{ marginTop: 2 }}>
              <CrownIcon size={16} color={accent} />
            </View>
            <Text style={styles.infoNoteText}>
              Incluye respaldo de tus datos, soporte y actualizaciones. Para renovar o consultar tu
              servicio, comunícate con el administrador.
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.card,
            isDesktop ? styles.cardDesktop : [styles.cardMobile, { marginTop: 12 }],
          ]}
        >
          <Text style={styles.serviceTitle}>Limpieza automática</Text>
          <Text style={styles.purgeBody}>
            {gym.purgeDays
              ? `Los clientes que pagaron un solo día y no vuelven en ${gym.purgeDays} ${gym.purgeDays === 1 ? 'día' : 'días'} se eliminan solos. Sus pagos siguen en la caja, sin nombre. Los socios y los clientes frecuentes nunca se borran.`
              : 'Desactivada: no se borra ningún cliente automáticamente.'}
          </Text>
          {gym.lastPurge && (
            <View style={styles.lastPurgeBox}>
              <Text style={styles.lastPurgeText}>
                Última limpieza:{' '}
                <Text style={styles.lastPurgeBold}>
                  {gym.lastPurge.count}{' '}
                  {gym.lastPurge.count === 1 ? 'cliente eliminado' : 'clientes eliminados'}
                </Text>{' '}
                · {shortDate(gym.lastPurge.ts)}
              </Text>
            </View>
          )}
        </View>

        <View
          style={[
            styles.card,
            isDesktop ? styles.cardDesktop : [styles.cardMobile, { marginTop: 12 }],
          ]}
        >
          <View style={styles.serviceTop}>
            <Text style={styles.serviceTitle}>Recepcionistas</Text>
            <View style={[styles.statusPill, { backgroundColor: alpha(accent, 0.15) }]}>
              <Text style={[styles.statusPillText, { color: accent }]}>
                {gym.staff.filter((s) => s.active).length} activos
              </Text>
            </View>
          </View>
          <Text style={styles.purgeBody}>
            Solo acceden a Hoy y Clientes. No pueden configurar el gimnasio ni eliminar la cuenta.
          </Text>

          {gym.staff.length === 0 ? (
            <View style={styles.staffEmptyBox}>
              <Text style={styles.staffEmptyText}>
                Aún no has creado cuentas de recepcionista.
              </Text>
            </View>
          ) : (
            <View style={styles.staffList}>
              {gym.staff.map((s, idx) => (
                <View key={s.id}>
                  {idx > 0 && <View style={styles.staffDivider} />}
                  <View style={styles.staffRow}>
                    <Avatar name={s.name} size={36} fontSize={14} ring={s.active} />
                    <View style={styles.staffMeta}>
                      <Text style={styles.staffName} numberOfLines={1}>
                        {s.name}
                      </Text>
                      <Text style={styles.staffEmail} numberOfLines={1}>
                        {s.email}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        gym.toggleStaff(s.id)
                        onToast(s.active ? `${s.name} desactivado` : `${s.name} activado`)
                      }}
                      style={[
                        styles.staffStateBtn,
                        {
                          backgroundColor: s.active
                            ? alpha(accent, 0.15)
                            : 'rgba(255,255,255,0.08)',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.staffStateText,
                          { color: s.active ? accent : colors.fog },
                        ]}
                      >
                        {s.active ? 'Activo' : 'Inactivo'}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityLabel={`Eliminar ${s.name}`}
                      onPress={() => {
                        gym.removeStaff(s.id)
                        onToast('Recepcionista eliminado')
                      }}
                      style={({ pressed }) => [
                        styles.staffTrashBtn,
                        pressed && { backgroundColor: alpha(colors.ember, 0.15) },
                      ]}
                    >
                      <TrashIcon size={15} color={colors.fog} />
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          )}

          <Pressable
            onPress={() => setAddingStaff(true)}
            style={({ pressed }) => [
              styles.addStaffBtn,
              { borderColor: alpha(accent, 0.5) },
              pressed && { opacity: 0.8 },
            ]}
          >
            <UserPlusIcon size={16} color={accent} />
            <Text style={[styles.addStaffText, { color: accent }]}>Crear recepcionista</Text>
          </Pressable>
        </View>
      </View>

      <View style={[styles.actionsWrap, isDesktop ? styles.actionsDesktop : styles.sidePad]}>
        <Pressable
          onPress={gym.logout}
          style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.75 }]}
        >
          <Text style={styles.logoutBtnText}>Cerrar sesión</Text>
        </Pressable>
        <Pressable
          onPress={() => setDeleting(true)}
          style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.75 }]}
        >
          <TrashIcon size={16} color={colors.ember} />
          <Text style={styles.deleteBtnText}>Eliminar mi cuenta</Text>
        </Pressable>
      </View>

      {deleting && <DeleteSheet gym={gym} onClose={() => setDeleting(false)} />}
      {addingStaff && (
        <StaffSheet
          gym={gym}
          onClose={() => setAddingStaff(false)}
          onDone={(m) => {
            setAddingStaff(false)
            onToast(m)
          }}
        />
      )}
      {sheet && (
        <SettingsSheet
          gym={gym}
          onClose={() => setSheet(false)}
          onDone={(m) => {
            setSheet(false)
            onToast(m)
          }}
        />
      )}
    </ScrollView>
  )
}

function DeleteSheet({ gym, onClose }: { gym: Gym; onClose: () => void }) {
  const [txt, setTxt] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const ok = txt.trim().toLowerCase() === gym.name.trim().toLowerCase()

  const run = async () => {
    if (saving || !ok) return
    setErr(null)
    setSaving(true)
    const error = await gym.deleteAccount()
    setSaving(false)
    if (error) setErr(error)
  }

  return (
    <Sheet title="Eliminar cuenta" onClose={onClose}>
      <View style={styles.warnBox}>
        <Text style={styles.warnText}>
          Se borrarán de forma permanente el gimnasio{' '}
          <Text style={styles.warnBold}>{gym.name}</Text>, sus {gym.clients.length} clientes,
          membresías, entradas e historial de caja. Esta acción no se puede deshacer.
        </Text>
      </View>

      <View style={styles.confirmInputWrap}>
        <Label>{`Escribe “${gym.name}” para confirmar`}</Label>
        <StyledInput value={txt} onChangeText={setTxt} />
      </View>

      {err && (
        <View style={styles.errBox}>
          <Text style={styles.errText}>{err}</Text>
        </View>
      )}

      <PrimaryButton
        disabled={!ok || saving}
        bgColor={colors.ember}
        style={{ marginTop: 20 }}
        icon={<TrashIcon size={20} color={colors.ink} />}
        onPress={run}
      >
        {saving ? 'Eliminando…' : 'Eliminar definitivamente'}
      </PrimaryButton>

      <Pressable onPress={onClose} style={styles.cancelBtn}>
        <Text style={styles.cancelBtnText}>Cancelar</Text>
      </Pressable>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  banner: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  bannerText: {
    flex: 1,
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  suspendedWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  suspendedBox: {
    maxWidth: 420,
    alignItems: 'center',
  },
  suspendedIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: alpha(colors.ember, 0.15),
    alignItems: 'center',
    justifyContent: 'center',
  },
  suspendedTitle: {
    marginTop: 20,
    fontFamily: fonts.displayExtraBold,
    fontSize: 36,
    lineHeight: 36,
    textTransform: 'uppercase',
    color: colors.bone,
    textAlign: 'center',
  },
  suspendedBody: {
    marginTop: 12,
    fontFamily: fonts.sansRegular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.fog,
    textAlign: 'center',
  },
  suspendedBold: {
    fontFamily: fonts.sansSemiBold,
    color: colors.bone,
  },
  suspendedBtn: {
    marginTop: 24,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  suspendedBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
    color: colors.bone,
  },
  container: {
    paddingTop: 24,
    paddingBottom: 32,
  },
  containerDesktop: {
    width: '100%',
    maxWidth: 896,
    alignSelf: 'center',
    paddingHorizontal: 32,
    paddingTop: 32,
  },
  sidePad: {
    paddingHorizontal: 20,
  },
  pageTitle: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 30,
    lineHeight: 32,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  pageEmail: {
    marginTop: 4,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  cardsWrap: {
    marginTop: 20,
  },
  cardsWrapDesktop: {
    marginTop: 24,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: 20,
  },
  card: {
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: colors.panel,
    padding: 20,
  },
  cardMobile: {
    marginHorizontal: 20,
  },
  cardDesktop: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 280,
  },
  gymHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  gymBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gymBadgeText: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 24,
    color: colors.ink,
  },
  gymMetaWrap: {
    flex: 1,
    minWidth: 0,
  },
  gymName: {
    fontFamily: fonts.displayBold,
    fontSize: 24,
    lineHeight: 26,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  gymSub: {
    marginTop: 4,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  configBtn: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 14,
  },
  configBtnText: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
    color: colors.bone,
  },
  serviceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  serviceTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 20,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  statusPillText: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
  },
  serviceRow: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  serviceKey: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  serviceVal: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
    color: colors.bone,
  },
  infoNote: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 16,
    backgroundColor: colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  infoNoteText: {
    flex: 1,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.fog,
  },
  purgeBody: {
    marginTop: 8,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.fog,
  },
  lastPurgeBox: {
    marginTop: 12,
    borderRadius: 16,
    backgroundColor: colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  lastPurgeText: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.fog,
  },
  lastPurgeBold: {
    fontFamily: fonts.sansSemiBold,
    color: colors.bone,
  },
  actionsWrap: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 10,
  },
  actionsDesktop: {
    maxWidth: 448,
  },
  logoutBtn: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
    color: colors.bone,
  },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: alpha(colors.ember, 0.3),
    paddingVertical: 14,
  },
  deleteBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
    color: colors.ember,
  },
  staffEmptyBox: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  staffEmptyText: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    color: colors.fog,
  },
  staffList: {
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: colors.ink,
    overflow: 'hidden',
  },
  staffDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  staffMeta: {
    flex: 1,
    minWidth: 0,
  },
  staffName: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
    color: colors.bone,
  },
  staffEmail: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  staffStateBtn: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  staffStateText: {
    fontFamily: fonts.sansBold,
    fontSize: 11,
  },
  staffTrashBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addStaffBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 12,
  },
  addStaffText: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
  },
  warnBox: {
    borderRadius: 16,
    backgroundColor: alpha(colors.ember, 0.12),
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  warnText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ember,
  },
  warnBold: {
    fontFamily: fonts.sansBold,
  },
  confirmInputWrap: {
    marginTop: 16,
  },
  cancelBtn: {
    marginTop: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  errBox: {
    marginTop: 14,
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

