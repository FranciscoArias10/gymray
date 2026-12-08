import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { LinearGradient } from 'expo-linear-gradient'
import { useState } from 'react'
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type GestureResponderEvent,
} from 'react-native'
import { INPUT_FONT_SCALE_CAP, Text } from '../text'
import { CheckIcon, ImageIcon, PlusIcon, TrashIcon } from '../icons'
import { ACCENTS, type Gym, type Plan } from '../store'
import {
  alpha,
  colors,
  contrastOn,
  fonts,
  hexToHsv,
  hsvToHex,
  normalizeHex,
  useAccent,
} from '../theme'
import { GymBadge, Label, PrimaryButton, Sheet, StyledInput } from '../ui'

const HUE_STOPS = [
  '#ff0000',
  '#ffff00',
  '#00ff00',
  '#00ffff',
  '#0000ff',
  '#ff00ff',
  '#ff0000',
] as const

/** Interactive color selector with quick swatches, 2D saturation/value palette, hue bar, and hex input. */
export function ColorPicker({
  value,
  onChange,
  onDragChange,
}: {
  value: string
  onChange: (c: string) => void
  onDragChange?: (dragging: boolean) => void
}) {
  const [savedHue, setSavedHue] = useState(() => hexToHsv(value).h)
  const [hexDraft, setHexDraft] = useState<string | null>(null)
  const [svSize, setSvSize] = useState({ w: 0, h: 0 })
  const [hueWidth, setHueWidth] = useState(0)

  const parsedHsv = hexToHsv(value)
  // Keep chosen hue when saturation or brightness is 0 (white/gray/black) so the hue bar doesn't jump to red.
  const hsv = parsedHsv.s === 0 || parsedHsv.v === 0 ? { ...parsedHsv, h: savedHue } : parsedHsv
  const pureHueHex = hsvToHex(hsv.h, 1, 1)
  const displayHex = hexDraft ?? (normalizeHex(value) ?? value).toUpperCase()

  const handleSvTouch = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent
    if (!svSize.w || !svSize.h || !Number.isFinite(locationX) || !Number.isFinite(locationY)) {
      return
    }
    const s = Math.max(0, Math.min(1, locationX / svSize.w))
    const v = 1 - Math.max(0, Math.min(1, locationY / svSize.h))
    const hex = hsvToHex(hsv.h, s, v)
    setSavedHue(hsv.h)
    setHexDraft(null)
    onChange(hex)
  }

  const handleHueTouch = (e: GestureResponderEvent) => {
    const { locationX } = e.nativeEvent
    if (!hueWidth || !Number.isFinite(locationX)) return
    const h = Math.max(0, Math.min(360, (locationX / hueWidth) * 360))
    const hex = hsvToHex(h, hsv.s, hsv.v)
    setSavedHue(h)
    setHexDraft(null)
    onChange(hex)
  }

  return (
    <View style={styles.pickerWrap}>
      <View style={styles.colorRow}>
        {ACCENTS.map((c) => {
          const active = value.toLowerCase() === c.toLowerCase()
          return (
            <Pressable
              key={c}
              accessibilityLabel={`Color ${c}`}
              onPress={() => {
                setSavedHue(hexToHsv(c).h)
                setHexDraft(null)
                onChange(c)
              }}
              style={[
                styles.colorRing,
                { borderColor: active ? colors.bone : 'transparent' },
              ]}
            >
              <View style={[styles.colorDot, { backgroundColor: c }]}>
                {active && <CheckIcon size={18} color={contrastOn(c)} strokeWidth={2.3} />}
              </View>
            </Pressable>
          )
        })}
      </View>

      <View style={styles.paletteCard}>
        <View
          onLayout={(e) =>
            setSvSize({
              w: e.nativeEvent.layout.width,
              h: e.nativeEvent.layout.height,
            })
          }
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => {
            onDragChange?.(true)
            handleSvTouch(e)
          }}
          onResponderMove={handleSvTouch}
          onResponderRelease={() => onDragChange?.(false)}
          onResponderTerminate={() => onDragChange?.(false)}
          style={styles.svBox}
        >
          <LinearGradient
            pointerEvents="none"
            colors={['#ffffff', pureHueHex]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.fillAbs}
          />
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(0,0,0,0)', '#000000']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={styles.fillAbs}
          />
          <View
            pointerEvents="none"
            style={[
              styles.svThumb,
              {
                left: `${hsv.s * 100}%`,
                top: `${(1 - hsv.v) * 100}%`,
                backgroundColor: value,
                borderColor: contrastOn(value) === colors.ink ? colors.ink : '#ffffff',
              },
            ]}
          />
        </View>

        <View
          onLayout={(e) => setHueWidth(e.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => {
            onDragChange?.(true)
            handleHueTouch(e)
          }}
          onResponderMove={handleHueTouch}
          onResponderRelease={() => onDragChange?.(false)}
          onResponderTerminate={() => onDragChange?.(false)}
          style={styles.hueTrack}
        >
          <LinearGradient
            pointerEvents="none"
            colors={[...HUE_STOPS]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.fillAbs}
          />
          <View
            pointerEvents="none"
            style={[
              styles.hueThumb,
              {
                left: `${(hsv.h / 360) * 100}%`,
                backgroundColor: pureHueHex,
              },
            ]}
          />
        </View>

        <View style={styles.hexRow}>
          <View style={[styles.hexSwatch, { backgroundColor: value }]} />
          <Text style={styles.hexLabel}>HEX</Text>
          <TextInput
            maxFontSizeMultiplier={INPUT_FONT_SCALE_CAP}
            value={displayHex}
            onChangeText={(raw) => {
              const cleaned = raw.startsWith('#') ? raw : `#${raw}`
              setHexDraft(cleaned.slice(0, 7).toUpperCase())
              const norm = normalizeHex(cleaned)
              if (norm) {
                const nextHsv = hexToHsv(norm)
                if (nextHsv.s > 0 && nextHsv.v > 0) setSavedHue(nextHsv.h)
                onChange(norm)
              }
            }}
            onBlur={() => setHexDraft(null)}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={7}
            placeholder="#D7FF3B"
            placeholderTextColor={colors.fog}
            style={styles.hexInput}
          />
        </View>
      </View>
    </View>
  )
}

async function pickGymPhoto(): Promise<string | null> {
  try {
    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
      if (!perm.granted) {
        Alert.alert(
          'Permiso necesario',
          'Autoriza el acceso a tus fotos para subir la imagen del gimnasio.',
        )
        return null
      }
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    })
    if (res.canceled || !res.assets?.length) return null

    const rendered = await ImageManipulator.manipulate(res.assets[0].uri)
      .resize({ width: 256 })
      .renderAsync()
    const saved = await rendered.saveAsync({
      compress: 0.75,
      format: SaveFormat.JPEG,
      base64: true,
    })

    if (!saved.base64) {
      Alert.alert('No se pudo procesar la foto', 'Prueba con otra imagen.')
      return null
    }
    return `data:image/jpeg;base64,${saved.base64}`
  } catch {
    Alert.alert('Error al cargar foto', 'No se pudo leer la imagen seleccionada.')
    return null
  }
}

export { Label } from '../ui'

export function SettingsSheet({
  gym,
  onClose,
  onDone,
}: {
  gym: Gym
  onClose: () => void
  onDone: (m: string) => void
}) {
  const accent = useAccent()
  const [f, setF] = useState({
    name: gym.name,
    city: gym.city,
    price: String(gym.price),
    accent: gym.accent,
    logo: gym.logo,
    purge: String(gym.purgeDays ?? 2),
  })
  const [draggingColor, setDraggingColor] = useState(false)
  const [pickingPhoto, setPickingPhoto] = useState(false)
  const [plans, setPlans] = useState(
    gym.plans.map((p) => ({
      id: p.id,
      name: p.name,
      days: String(p.days),
      price: String(p.price),
    })),
  )
  const num = (v: string) => parseFloat(v.replace(',', '.'))
  const setPlan = (i: number, patch: Partial<(typeof plans)[number]>) =>
    setPlans(plans.map((p, k) => (k === i ? { ...p, ...patch } : p)))
  const plansOk =
    plans.length > 0 &&
    plans.every((p) => p.name.trim().length > 0 && num(p.days) >= 1 && num(p.price) > 0)
  const valid =
    f.name.trim().length > 1 &&
    num(f.price) > 0 &&
    plansOk &&
    !Number.isNaN(num(f.purge)) &&
    num(f.purge) >= 0

  return (
    <Sheet title="Configuración" onClose={onClose} scrollEnabled={!draggingColor}>
      <View style={styles.formGroup}>
        <View>
          <Label>Foto / logo del gimnasio</Label>
          <View style={styles.photoCard}>
            <GymBadge
              logo={f.logo}
              name={f.name || gym.name}
              accent={f.accent}
              size={64}
              radius={20}
              fallback="initial"
            />
            <View style={styles.photoMeta}>
              <Text style={styles.photoHint}>
                {f.logo
                  ? 'Se muestra en lugar de la letra inicial del gimnasio.'
                  : 'Sube una imagen cuadrada o logo; si no subes una, se muestra la inicial.'}
              </Text>
              <View style={styles.photoBtns}>
                <Pressable
                  disabled={pickingPhoto}
                  onPress={async () => {
                    setPickingPhoto(true)
                    try {
                      const dataUri = await pickGymPhoto()
                      if (dataUri) setF((prev) => ({ ...prev, logo: dataUri }))
                    } finally {
                      setPickingPhoto(false)
                    }
                  }}
                  style={({ pressed }) => [
                    styles.photoBtn,
                    { borderColor: alpha(f.accent, 0.5), backgroundColor: alpha(f.accent, 0.14) },
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <ImageIcon size={15} color={f.accent} />
                  <Text style={[styles.photoBtnText, { color: f.accent }]}>
                    {pickingPhoto ? 'Cargando...' : f.logo ? 'Cambiar foto' : 'Subir foto'}
                  </Text>
                </Pressable>
                {f.logo && (
                  <Pressable
                    onPress={() => setF((prev) => ({ ...prev, logo: undefined }))}
                    style={({ pressed }) => [
                      styles.photoRemoveBtn,
                      pressed && { opacity: 0.75 },
                    ]}
                  >
                    <TrashIcon size={14} color={colors.ember} />
                    <Text style={styles.photoRemoveText}>Quitar</Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>
        </View>
        <View>
          <Label>Nombre</Label>
          <StyledInput value={f.name} onChangeText={(name) => setF({ ...f, name })} />
        </View>
        <View style={styles.twoCol}>
          <View style={styles.col}>
            <Label>Ciudad</Label>
            <StyledInput value={f.city} onChangeText={(city) => setF({ ...f, city })} />
          </View>
          <View style={styles.col}>
            <Label>Entrada del día ($)</Label>
            <StyledInput
              keyboardType="decimal-pad"
              value={f.price}
              onChangeText={(price) => setF({ ...f, price })}
            />
          </View>
        </View>
        <View>
          <Label>Color de la marca</Label>
          <ColorPicker
            value={f.accent}
            onChange={(nextAccent) => setF({ ...f, accent: nextAccent })}
            onDragChange={setDraggingColor}
          />
        </View>
        <View>
          <Label>Borrar clientes de un solo día tras (días)</Label>
          <StyledInput
            keyboardType="number-pad"
            value={f.purge}
            onChangeText={(purge) => setF({ ...f, purge })}
          />
          <Text style={styles.purgeHint}>
            Si pagó un solo día y no volvió en ese plazo, se elimina. Pon 0 para no borrar nunca.
            Los socios y los clientes frecuentes nunca se borran.
          </Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Planes de membresía</Text>
      <View style={styles.plansList}>
        {plans.map((p, i) => (
          <View key={p.id} style={styles.planCard}>
            <View style={styles.planHeader}>
              <TextInput
                maxFontSizeMultiplier={INPUT_FONT_SCALE_CAP}
                value={p.name}
                onChangeText={(name) => setPlan(i, { name })}
                placeholder="Nombre"
                placeholderTextColor={colors.fog}
                style={styles.planNameInput}
              />
              {plans.length > 1 && (
                <Pressable
                  accessibilityLabel="Quitar plan"
                  onPress={() => setPlans(plans.filter((_, k) => k !== i))}
                  style={({ pressed }) => [
                    styles.removePlanBtn,
                    pressed && { backgroundColor: alpha(colors.ember, 0.15) },
                  ]}
                >
                  <TrashIcon size={16} color={colors.fog} />
                </Pressable>
              )}
            </View>
            <View style={styles.planMetaGrid}>
              <View style={styles.planMiniBox}>
                <TextInput
                  maxFontSizeMultiplier={INPUT_FONT_SCALE_CAP}
                  keyboardType="number-pad"
                  value={p.days}
                  onChangeText={(days) => setPlan(i, { days })}
                  placeholder="30"
                  placeholderTextColor={colors.fog}
                  style={styles.planMiniInput}
                />
                <Text style={styles.planMiniUnit}>días</Text>
              </View>
              <View style={styles.planMiniBox}>
                <Text style={styles.planMiniUnit}>$</Text>
                <TextInput
                  maxFontSizeMultiplier={INPUT_FONT_SCALE_CAP}
                  keyboardType="decimal-pad"
                  value={p.price}
                  onChangeText={(price) => setPlan(i, { price })}
                  placeholder="0.00"
                  placeholderTextColor={colors.fog}
                  style={styles.planMiniInput}
                />
              </View>
            </View>
          </View>
        ))}
      </View>

      <Pressable
        onPress={() =>
          setPlans([...plans, { id: `p${Date.now().toString(36)}`, name: '', days: '30', price: '' }])
        }
        style={({ pressed }) => [
          styles.addPlanBtn,
          { borderColor: alpha(accent, 0.5) },
          pressed && { opacity: 0.8 },
        ]}
      >
        <PlusIcon size={16} color={accent} />
        <Text style={[styles.addPlanText, { color: accent }]}>Agregar plan</Text>
      </Pressable>

      <Text style={styles.disclaimer}>
        Los cambios de precio no afectan membresías ya vendidas.
      </Text>

      <PrimaryButton
        disabled={!valid}
        style={styles.saveBtn}
        onPress={() => {
          gym.updateSettings({
            name: f.name.trim(),
            city: f.city.trim(),
            price: Math.round(num(f.price) * 100) / 100,
            accent: f.accent,
            logo: f.logo,
            purgeDays: Math.round(num(f.purge)),
            plans: plans.map((p) => ({
              id: p.id,
              name: p.name.trim(),
              days: Math.round(num(p.days)),
              price: Math.round(num(p.price) * 100) / 100,
            })) as Plan[],
          })
          onDone('Configuración guardada')
        }}
      >
        Guardar cambios
      </PrimaryButton>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  pickerWrap: {
    gap: 10,
  },
  colorRow: {
    flexDirection: 'row',
    gap: 10,
  },
  colorRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorDot: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paletteCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.ink,
    padding: 12,
    gap: 12,
  },
  svBox: {
    position: 'relative',
    height: 148,
    borderRadius: 12,
    overflow: 'hidden',
  },
  fillAbs: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  svThumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2.5,
    marginLeft: -11,
    marginTop: -11,
  },
  hueTrack: {
    position: 'relative',
    height: 28,
    borderRadius: 14,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  hueThumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2.5,
    borderColor: '#ffffff',
    marginLeft: -11,
    top: 3,
  },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    backgroundColor: colors.panel,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  hexSwatch: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  hexLabel: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: colors.fog,
  },
  hexInput: {
    flex: 1,
    fontFamily: fonts.sansSemiBold,
    fontSize: 15,
    letterSpacing: 0.6,
    color: colors.bone,
    paddingVertical: 2,
  },
  photoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.ink,
    padding: 12,
  },
  photoMeta: {
    flex: 1,
    gap: 8,
  },
  photoHint: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    lineHeight: 16,
    color: colors.fog,
  },
  photoBtns: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  photoBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
  },
  photoRemoveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: alpha(colors.ember, 0.35),
    backgroundColor: alpha(colors.ember, 0.1),
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  photoRemoveText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: colors.ember,
  },
  formGroup: {
    gap: 12,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 12,
  },
  col: {
    flex: 1,
  },
  sectionTitle: {
    marginTop: 24,
    marginBottom: 8,
    fontFamily: fonts.displayBold,
    fontSize: 20,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.bone,
  },
  plansList: {
    gap: 10,
  },
  planCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: colors.ink,
    padding: 12,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  planNameInput: {
    flex: 1,
    fontFamily: fonts.displayBold,
    fontSize: 20,
    textTransform: 'uppercase',
    color: colors.bone,
    paddingVertical: 2,
  },
  removePlanBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planMetaGrid: {
    marginTop: 8,
    flexDirection: 'row',
    gap: 8,
  },
  planMiniBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 12,
    backgroundColor: colors.panel,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  planMiniInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.bone,
    paddingVertical: 0,
  },
  planMiniUnit: {
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.fog,
  },
  addPlanBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 12,
  },
  addPlanText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
  },
  disclaimer: {
    marginTop: 8,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.fog,
  },
  purgeHint: {
    marginTop: 6,
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.fog,
  },
  saveBtn: {
    marginTop: 20,
  },
})

