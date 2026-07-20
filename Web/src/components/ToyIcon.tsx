import { hasUnitIcon, unitIconPaths } from '../data/unitIconPaths'

interface ToyIconProps {
  id: string
  size?: number
  className?: string
}

const palette: Record<string, [string, string, string]> = {
  BarrierBlock: ['#b97b4d', '#e7bd7d', '#654229'],
  BasicTower: ['#efaa4d', '#ffe7a7', '#6d472b'],
  ProjectileTower: ['#53a8d2', '#ccefff', '#31536d'],
  MagicCannon: ['#6ab45d', '#dbf3ae', '#355e35'],
  BatteryBlaster: ['#6ab45d', '#dbf3ae', '#355e35'],
  RibbonTrap: ['#df7291', '#ffd4df', '#773c55'],
  SoldierTower: ['#d65f4d', '#ffd29d', '#6a302b'],
  BasicToyBox: ['#e7a446', '#ffdf8c', '#77492a'],
  MechanicToyBox: ['#58a6b5', '#c7edf0', '#315d64'],
  EnergyToyBox: ['#65ad59', '#d8f0b9', '#386233'],
  PartyToyBox: ['#df7890', '#ffd0dd', '#793d50'],
  RareToyBox: ['#8b74c2', '#ded5f6', '#4e3d74'],
}

export function ToyIcon({ id, size = 72, className = '' }: ToyIconProps) {
  if (hasUnitIcon(id)) return (
    <img
      aria-hidden="true"
      className={`toy-unit-icon ${className}`.trim()}
      draggable={false}
      height={size}
      src={unitIconPaths[id]}
      width={size}
    />
  )

  const [main, light, dark] = palette[id] ?? ['#c98a50', '#f7deb3', '#69482e']
  const isBox = id.includes('ToyBox')
  const isTrap = id.includes('Ribbon')
  const isSoldier = id.includes('Soldier')
  const isCannon = id.includes('Magic') || id.includes('Battery')
  const isBarrier = id === 'BarrierBlock'

  if (isBarrier) return (
    <svg className={className} width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
      <ellipse cx="40" cy="68" rx="29" ry="7" fill="#3c2b1f" opacity=".18" />
      <path d="m13 30 27-14 27 14v31L40 73 13 61Z" fill={main} stroke={dark} strokeWidth="4" strokeLinejoin="round" />
      <path d="m13 30 27 12 27-12M40 42v31M25 24l28 12M24 66V36M56 66V36" fill="none" stroke={dark} strokeWidth="3" />
      <path d="M18 45h17m10 0h17M18 55h17m10 0h17" stroke={light} strokeWidth="5" strokeLinecap="round" opacity=".8" />
    </svg>
  )

  if (isBox) return (
    <svg className={className} width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
      <ellipse cx="40" cy="67" rx="29" ry="7" fill="#3c2b1f" opacity=".18" />
      <path d="M13 27 40 15l27 12v35L40 72 13 62Z" fill={main} stroke={dark} strokeWidth="4" strokeLinejoin="round" />
      <path d="m13 27 27 12 27-12M40 39v33" fill="none" stroke={dark} strokeWidth="4" />
      <path d="M35 17c-7-10-17-7-16-1 1 7 12 7 21 10M45 17c7-10 17-7 16-1-1 7-12 7-21 10" fill={light} stroke={dark} strokeWidth="3" />
      <circle cx="40" cy="40" r="7" fill={light} stroke={dark} strokeWidth="3" />
    </svg>
  )

  if (isTrap) return (
    <svg className={className} width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
      <ellipse cx="40" cy="65" rx="31" ry="8" fill="#3c2b1f" opacity=".18" />
      <circle cx="40" cy="43" r="27" fill={light} stroke={dark} strokeWidth="4" />
      <path d="M18 51c16-34 28 30 45-13M17 36c22 29 27-31 47 6" fill="none" stroke={main} strokeWidth="8" strokeLinecap="round" />
    </svg>
  )

  if (isSoldier) return (
    <svg className={className} width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
      <ellipse cx="40" cy="68" rx="27" ry="7" fill="#3c2b1f" opacity=".18" />
      <path d="M22 61h36l-5-27H27Z" fill={main} stroke={dark} strokeWidth="4" />
      <circle cx="40" cy="25" r="13" fill={light} stroke={dark} strokeWidth="4" />
      <path d="M25 23c3-19 29-19 31 0Z" fill={main} stroke={dark} strokeWidth="4" />
      <path d="M33 27h2m10 0h2" stroke={dark} strokeWidth="4" strokeLinecap="round" />
    </svg>
  )

  return (
    <svg className={className} width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
      <ellipse cx="40" cy="69" rx="29" ry="7" fill="#3c2b1f" opacity=".18" />
      <path d="M21 64h38l-5-31H26Z" fill={main} stroke={dark} strokeWidth="4" strokeLinejoin="round" />
      <circle cx="40" cy="28" r="19" fill={light} stroke={dark} strokeWidth="4" />
      {isCannon
        ? <><path d="m41 28 20-13" stroke={dark} strokeWidth="9" strokeLinecap="round" /><circle cx="63" cy="14" r="7" fill={main} stroke={dark} strokeWidth="3" /></>
        : <><path d="M27 30h26" stroke={dark} strokeWidth="6" strokeLinecap="round" /><path d="m45 20 12 10-12 10" fill={main} stroke={dark} strokeWidth="3" /></>}
      <circle cx="40" cy="28" r="5" fill={main} />
    </svg>
  )
}
