export const unitIconPaths = {
  BarrierBlock: '/assets/icons/units/BarrierBlock.png',
  BasicTower: '/assets/icons/units/BasicTower.png',
  ProjectileTower: '/assets/icons/units/ProjectileTower.png',
  MagicCannon: '/assets/icons/units/MagicCannon.png',
  BatteryBlaster: '/assets/icons/units/MagicCannon.png',
  RibbonTrap: '/assets/icons/units/RibbonTrap.png',
  SoldierTower: '/assets/icons/units/SoldierTower.png',
  Caterpillar: '/assets/icons/units/Caterpillar.png',
  Spider: '/assets/icons/units/Spider.png',
  GiantSoldier: '/assets/icons/units/GiantSoldier.png',
  ToySoldier: '/assets/icons/units/ToySoldier.png',
} as const

export type UnitIconId = keyof typeof unitIconPaths

export const hasUnitIcon = (id: string): id is UnitIconId => id in unitIconPaths

export const unitTextureKey = (id: UnitIconId): string => `unit-icon-${id}`
