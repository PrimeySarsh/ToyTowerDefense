import rawBalance from './battle-balance.json'
import type { BuildingRuntimeStats, NameStack } from '../../types/game'

interface BuildingBalance {
  partCosts: NameStack[]
  baseStats: Partial<BuildingRuntimeStats>
  maxSpawnedFriendlyUnits?: number
  friendlyUnitSpawnRadius?: number
}

interface EnemyBalance {
  MaxHealth: number
  MoveSpeed: number
  AttackDamage: number
  AttackRange: number
  AttackInterval: number
  ProgressWeight: number
  CurrencyDrop: number
  CurrencyDropChance: number
  Radius: number
  TargetBuildingAttackIntervalMultiplier?: number
  TargetBuildingAttackIntervalDebuffSeconds?: number
}

interface WaveBalance {
  DelayBeforeWave: number
  WaveDurationSeconds: number
  EnemyEntries: Array<{ EnemyId: string; Count: number; SpawnInterval: number; SpawnGroup: string }>
}

export interface BattleBalanceConfig {
  combatVisuals: { towerAimDegreesPerSecond: number }
  enemyMovement: {
    separationRadiusScale: number
    separationPadding: number
    separationStrength: number
    collisionSolvePasses: number
    pathSamplesPerCell: number
    nearbyTargetPadding: number
  }
  buildings: Record<string, BuildingBalance>
  enemies: Record<string, EnemyBalance>
  friendlyUnits: Record<string, {
    MaxHealth: number; MoveSpeed: number; AttackDamage: number; AttackRange: number; AttackInterval: number; AggroRange: number; LeashRange: number
  }>
  waves: Record<string, WaveBalance>
  level: {
    castleMaxHealth: number
    startingParts: NameStack[]
    startingCurrency: number
    startingBuildingCapacity: number
    buildingCapacityPurchaseCost: number
    startingBuildingLevelCap: number
    buildingLevelCapPurchaseCost: number
    preparationDurationSeconds: number
    victoryReturnDelaySeconds: number
    grid: { Columns: number; Rows: number; CellSize: number; OriginX: number; OriginY: number }
  }
}

export const battleBalance = rawBalance as BattleBalanceConfig

const finite = (value: number): boolean => Number.isFinite(value)
const positive = (value: number): boolean => finite(value) && value > 0
const nonNegative = (value: number): boolean => finite(value) && value >= 0

export function validateBattleBalance(config: BattleBalanceConfig = battleBalance): string[] {
  const errors: string[] = []
  if (!positive(config.combatVisuals.towerAimDegreesPerSecond)) errors.push('炮塔转向速度必须大于 0')
  if (!positive(config.enemyMovement.separationRadiusScale) || !nonNegative(config.enemyMovement.separationPadding) || !positive(config.enemyMovement.separationStrength) || !Number.isInteger(config.enemyMovement.collisionSolvePasses) || config.enemyMovement.collisionSolvePasses < 1 || !positive(config.enemyMovement.pathSamplesPerCell) || !nonNegative(config.enemyMovement.nearbyTargetPadding)) errors.push('敌人分离或避障参数无效')
  Object.entries(config.buildings).forEach(([id, item]) => {
    if (!positive(item.baseStats.MaxHealth ?? 0)) errors.push(`建筑 ${id} 的生命值必须大于 0`)
    if (!nonNegative(item.baseStats.AttackDamage ?? 0)) errors.push(`建筑 ${id} 的攻击力不能小于 0`)
    if (!nonNegative(item.baseStats.AttackRange ?? 0)) errors.push(`建筑 ${id} 的攻击范围不能小于 0`)
    if (!positive(item.baseStats.AttackInterval ?? 0)) errors.push(`建筑 ${id} 的攻击间隔必须大于 0`)
    item.partCosts.forEach((cost) => { if (!positive(cost.Count)) errors.push(`建筑 ${id} 的零件消耗必须大于 0`) })
  })
  Object.entries(config.enemies).forEach(([id, item]) => {
    if (!positive(item.MaxHealth) || !positive(item.MoveSpeed) || !positive(item.AttackInterval)) errors.push(`敌人 ${id} 的生命、移速和攻击间隔必须大于 0`)
    if (!nonNegative(item.AttackDamage) || !nonNegative(item.AttackRange) || !positive(item.ProgressWeight)) errors.push(`敌人 ${id} 的战斗数值无效`)
    if (item.CurrencyDropChance < 0 || item.CurrencyDropChance > 1) errors.push(`敌人 ${id} 的金币掉落概率必须在 0 到 1 之间`)
  })
  Object.entries(config.waves).forEach(([id, wave]) => {
    if (!nonNegative(wave.DelayBeforeWave) || !positive(wave.WaveDurationSeconds)) errors.push(`波次 ${id} 的时间配置无效`)
    wave.EnemyEntries.forEach((entry) => {
      if (!Number.isInteger(entry.Count) || entry.Count <= 0 || !positive(entry.SpawnInterval)) errors.push(`波次 ${id} 中 ${entry.EnemyId} 的数量或出生间隔无效`)
    })
  })
  const level = config.level
  if (!positive(level.castleMaxHealth) || !positive(level.startingBuildingCapacity) || !positive(level.startingBuildingLevelCap)) errors.push('关卡生命、建筑上限或等级上限无效')
  if (!positive(level.grid.Columns) || !positive(level.grid.Rows) || !positive(level.grid.CellSize)) errors.push('格子地图尺寸无效')
  return errors
}
