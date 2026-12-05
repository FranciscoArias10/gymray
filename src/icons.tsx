import { useId, type ReactNode } from 'react'
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect } from 'react-native-svg'
import { colors } from './theme'

export type IconProps = {
  size?: number
  color?: string
  strokeWidth?: number
}

const makeIcon = (children: ReactNode) =>
  function Icon({ size = 20, color = colors.bone, strokeWidth = 1.9 }: IconProps) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <G
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {children}
        </G>
      </Svg>
    )
  }

/** Official GymRay barbell-and-lightning emblem ported from Figma Make gymray-b.svg. */
export function GymRayLogo({ size = 44 }: { size?: number }) {
  const rawId = useId()
  const clipId = `gymray_clip_${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`

  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" fill="none">
      <Defs>
        <ClipPath id={clipId}>
          <Rect width={512} height={512} rx={118} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${clipId})`}>
        <Rect width={512} height={512} fill="#0d0e0b" />
        <Rect
          x={30}
          y={30}
          width={452}
          height={452}
          rx={92}
          fill="none"
          stroke="#c9f23a"
          strokeOpacity={0.18}
          strokeWidth={6}
        />
        <Line
          x1={70}
          y1={256}
          x2={442}
          y2={256}
          stroke="#c9f23a"
          strokeWidth={22}
          strokeLinecap="round"
        />
        <Rect x={78} y={150} width={34} height={212} rx={12} fill="#c9f23a" />
        <Rect x={116} y={184} width={26} height={144} rx={12} fill="#c9f23a" />
        <Rect x={400} y={150} width={34} height={212} rx={12} fill="#c9f23a" />
        <Rect x={370} y={184} width={26} height={144} rx={12} fill="#c9f23a" />
        <G transform="translate(256, 256) scale(0.74) translate(-256, -256)">
          <Path
            d="M300 56 L138 284 L234 284 L206 456 L376 222 L280 222 Z"
            fill="#0d0e0b"
            stroke="#0d0e0b"
            strokeWidth={58}
            strokeLinejoin="round"
          />
          <Path
            d="M300 56 L138 284 L234 284 L206 456 L376 222 L280 222 Z"
            fill="#f1f2ea"
            stroke="#f1f2ea"
            strokeWidth={14}
            strokeLinejoin="round"
          />
        </G>
      </G>
    </Svg>
  )
}

export const HomeIcon = makeIcon(
  <>
    <Path d="M3 11.5 12 4l9 7.5" />
    <Path d="M5.5 10v9.5h13V10" />
  </>,
)

export const UsersIcon = makeIcon(
  <>
    <Circle cx="9" cy="8" r="3.5" />
    <Path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" />
    <Path d="M16 4.7a3.5 3.5 0 0 1 0 6.6" />
    <Path d="M18 14.8c1.9.6 3.1 2.3 3.5 5.2" />
  </>,
)

export const ClockIcon = makeIcon(
  <>
    <Circle cx="12" cy="12" r="9" />
    <Path d="M12 7v5l3.2 2" />
  </>,
)

export const PlusIcon = makeIcon(<Path d="M12 5v14M5 12h14" />)

export const SearchIcon = makeIcon(
  <>
    <Circle cx="11" cy="11" r="6.5" />
    <Path d="m20 20-4.2-4.2" />
  </>,
)

export const CheckIcon = makeIcon(<Path d="m5 12.5 4.5 4.5L19 7.5" />)

export const CloseIcon = makeIcon(<Path d="M6 6l12 12M18 6 6 18" />)

export const CashIcon = makeIcon(
  <>
    <Rect x="3" y="6.5" width="18" height="11" rx="2" />
    <Circle cx="12" cy="12" r="2.5" />
  </>,
)

export const BankIcon = makeIcon(
  <>
    <Path d="M3 9.5 12 4l9 5.5" />
    <Path d="M5 10v7M9.7 10v7M14.3 10v7M19 10v7M3 20h18" />
  </>,
)

export const LockIcon = makeIcon(
  <>
    <Rect x="5" y="11" width="14" height="9" rx="2" />
    <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </>,
)

export const TrashIcon = makeIcon(
  <>
    <Path d="M4 7h16M10 11v6M14 11v6" />
    <Path d="M6 7l1 12.5h10L18 7M9 7V4.5h6V7" />
  </>,
)

export const PhoneIcon = makeIcon(
  <Path d="M6 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5l1.5-2 4 1.5v3a2 2 0 0 1-2 2C10.4 20 4 13.6 4 5.5a2 2 0 0 1 2-2Z" />,
)

export const BoltIcon = makeIcon(<Path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z" />)

export const CrownIcon = makeIcon(<Path d="m3.5 8 4.5 4 4-6.5 4 6.5 4.5-4-1.8 10H5.3L3.5 8Z" />)

export const ChevronIcon = makeIcon(<Path d="m9 6 6 6-6 6" />)

export const AlertIcon = makeIcon(
  <>
    <Path d="M12 4 2.8 19.5h18.4L12 4Z" />
    <Path d="M12 10v4.5M12 17.2v.1" />
  </>,
)

export const BuildingIcon = makeIcon(
  <>
    <Path d="M5 20.5V5.5a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 15 5.5v15" />
    <Path d="M15 10h3.5A1.5 1.5 0 0 1 20 11.5v9" />
    <Path d="M3 20.5h18M8.5 8h3M8.5 12h3M8.5 16h3" />
  </>,
)

export const SettingsIcon = makeIcon(
  <>
    <Circle cx="12" cy="12" r="3" />
    <Path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" />
  </>,
)

export const CashInIcon = makeIcon(
  <>
    <Path d="M12 4v11m0 0-4-4m4 4 4-4" />
    <Path d="M4 17.5v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1" />
  </>,
)

export const CashOutIcon = makeIcon(
  <>
    <Path d="M12 15V4m0 0-4 4m4-4 4 4" />
    <Path d="M4 17.5v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1" />
  </>,
)

export const UserPlusIcon = makeIcon(
  <>
    <Circle cx="9" cy="8" r="3.5" />
    <Path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" />
    <Path d="M19 8v6M16 11h6" />
  </>,
)

export const LogOutIcon = makeIcon(
  <>
    <Path d="M9 20H5.5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2H9" />
    <Path d="m16 16 4-4-4-4M20 12H9" />
  </>,
)

export const ImageIcon = makeIcon(
  <>
    <Rect x={3} y={4} width={18} height={16} rx={3} />
    <Circle cx={8.5} cy={9.5} r={1.5} />
    <Path d="m21 15-4.5-4.5a1.5 1.5 0 0 0-2.1 0L7 18" />
  </>,
)

export const UnlockIcon = makeIcon(
  <>
    <Rect x="5" y="11" width="14" height="9.5" rx="2.5" />
    <Path d="M8 11V8a4 4 0 0 1 7.4-2.1" />
  </>,
)
