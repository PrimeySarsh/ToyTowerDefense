import type {
  BuildingRuntimeStats,
  GameData,
  NameStack,
  RewardEntry,
  ToyBoxRewardDefinition,
} from '../types/game'
import { battleBalance, validateBattleBalance } from './config/battleBalance'

const stats = (overrides: Partial<BuildingRuntimeStats>): BuildingRuntimeStats => ({
  MaxHealth: 50,
  AttackDamage: 5,
  AttackRange: 170,
  AttackInterval: 0.8,
  ProjectileSpeed: 360,
  AreaDamageRadius: 0,
  SelfHealPerSecond: 0,
  AttractionRange: 0,
  TrapTriggerDelay: 0.25,
  ...overrides,
})

export const gameData: GameData = {
  config: {
    CraftingQueueMaxSlots: 5,
    DefaultBattleLevelId: 'PrototypeBattle',
    DefaultUnlockedDiagramIds: ['BasicTower', 'ProjectileTower', 'SoldierTower', 'BatteryBlaster', 'RibbonTrap'],
    DefaultUnlockedToyBoxIds: ['BasicToyBox', 'MechanicToyBox', 'EnergyToyBox'],
    DefaultUnlockedPartIds: ['Gear', 'Spring', 'Card', 'Battery', 'Ribbon'],
    DefaultStartingPartInventory: [],
    DefaultStartingToyBoxInventory: [{ Id: 'BasicToyBox', Count: 1 }],
  },
  parts: [
    { PartId: 'Gear', DisplayName: '齿轮', Description: '可靠的机械传动零件。', Color: 0xe6a33d, Glyph: '⚙' },
    { PartId: 'Spring', DisplayName: '弹簧', Description: '让机构更快、更有活力。', Color: 0x5bb7d8, Glyph: '〽' },
    { PartId: 'Card', DisplayName: '卡牌', Description: '写着玩具士兵的行动指令。', Color: 0xd56555, Glyph: '♠' },
    { PartId: 'Battery', DisplayName: '电池', Description: '给魔法炮塔提供闪亮能量。', Color: 0x70b75a, Glyph: '▣' },
    { PartId: 'Ribbon', DisplayName: '丝带', Description: '柔软却十分难缠的彩色丝带。', Color: 0xe16f92, Glyph: '∞' },
    { PartId: 'Wheel', DisplayName: '轮子', Description: '适合机动结构的圆形零件。', Color: 0x7c725f, Glyph: '●' },
    { PartId: 'Star', DisplayName: '星星', Description: '罕见的发光装饰零件。', Color: 0xf0c84b, Glyph: '★' },
    { PartId: 'Dice', DisplayName: '骰子', Description: '充满随机性的派对零件。', Color: 0xf2eee3, Glyph: '⚄' },
  ],
  diagrams: [
    {
      DiagramId: 'BasicTower', DisplayName: '基础弓弩车图纸', BuildingId: 'BasicTower',
      Description: '射速稳定的积木弩塔，适合覆盖主要来路。', RequiredPartIds: ['Gear'],
      PartCosts: [{ Id: 'Gear', Count: 4 }],
    },
    {
      DiagramId: 'ProjectileTower', DisplayName: '连发弓弩车图纸', BuildingId: 'ProjectileTower',
      Description: '快速发射弹丸，单体爆发高。', RequiredPartIds: ['Gear', 'Spring'],
      PartCosts: [{ Id: 'Gear', Count: 3 }, { Id: 'Spring', Count: 2 }],
    },
    {
      DiagramId: 'BatteryBlaster', DisplayName: '重型弓弩车图纸', BuildingId: 'MagicCannon',
      Description: '电池驱动的范围炮塔，专治成群敌人。', RequiredPartIds: ['Battery', 'Gear'],
      PartCosts: [{ Id: 'Battery', Count: 2 }, { Id: 'Gear', Count: 4 }],
    },
    {
      DiagramId: 'RibbonTrap', DisplayName: '丝带陷阱图纸', BuildingId: 'RibbonTrap',
      Description: '缠住附近敌人并造成范围伤害。', RequiredPartIds: ['Ribbon', 'Gear'],
      PartCosts: [{ Id: 'Ribbon', Count: 2 }, { Id: 'Gear', Count: 2 }],
    },
    {
      DiagramId: 'SoldierTower', DisplayName: '士兵塔图纸', BuildingId: 'SoldierTower',
      Description: '持续派出玩具士兵，在城堡外围阻敌。', RequiredPartIds: ['Gear', 'Card'],
      PartCosts: [{ Id: 'Gear', Count: 4 }, { Id: 'Card', Count: 2 }],
    },
  ],
  researchToyBoxes: [
    { ToyBoxId: 'BasicToyBox', DisplayName: '基础玩具盒', Description: '常见零件玩具盒，适合早期制作。', PossiblePartIds: ['Gear', 'Spring', 'Card'], CraftDurationSeconds: 20, Color: '#e9a745' },
    { ToyBoxId: 'MechanicToyBox', DisplayName: '机械玩具盒', Description: '偏向机械结构零件的玩具盒。', PossiblePartIds: ['Gear', 'Wheel', 'Spring'], CraftDurationSeconds: 35, Color: '#57a5b5' },
    { ToyBoxId: 'EnergyToyBox', DisplayName: '能量玩具盒', Description: '更容易开出电池类零件。', PossiblePartIds: ['Battery', 'Gear', 'Star'], CraftDurationSeconds: 45, Color: '#62ac58' },
    { ToyBoxId: 'PartyToyBox', DisplayName: '派对玩具盒', Description: '包含装饰和随机主题零件。', PossiblePartIds: ['Ribbon', 'Dice', 'Card'], CraftDurationSeconds: 50, Color: '#e27a8f' },
    { ToyBoxId: 'RareToyBox', DisplayName: '稀有玩具盒', Description: '有机会获得高级主题零件。', PossiblePartIds: ['Star', 'Battery', 'Dice'], CraftDurationSeconds: 70, Color: '#8972c3' },
  ],
  enemies: [
    { EnemyId: 'BasicEnemy', DisplayName: '基础敌人', ...battleBalance.enemies.BasicEnemy, Color: 0xcb654e, Glyph: '●' },
    { EnemyId: 'Caterpillar', DisplayName: '线团毛毛虫', ...battleBalance.enemies.Caterpillar, Color: 0x8bba59, Glyph: '≈' },
    { EnemyId: 'Spider', DisplayName: '积木蜘蛛', ...battleBalance.enemies.Spider, Color: 0x59506b, Glyph: '✣' },
    { EnemyId: 'GiantSoldier', DisplayName: '黑化巨型兵人', ...battleBalance.enemies.GiantSoldier, Color: 0x373944, Glyph: '◆' },
  ],
  friendlyUnits: [
    { FriendlyUnitId: 'ToySoldier', DisplayName: '玩具士兵', ...battleBalance.friendlyUnits.ToySoldier },
  ],
  waves: [
    {
      WaveId: 'WaveA', ...battleBalance.waves.WaveA,
    },
    {
      WaveId: 'WaveB', ...battleBalance.waves.WaveB,
    },
  ],
  buildings: [
    {
      BuildingId: 'BarrierBlock', DisplayName: '防御积木', Description: '高耐久的诱饵积木。怪物靠近时会攻击它，但它不会改变怪物路线。',
      AlwaysAvailable: true, BlocksPath: false, PartCosts: battleBalance.buildings.BarrierBlock.partCosts, AttackMode: 'Blocker', Color: 0xb97b4d, Glyph: '▦',
      BaseStats: stats(battleBalance.buildings.BarrierBlock.baseStats),
      UpgradeOptions: [
        { PartId: 'Gear', PartCost: 1, Label: '双层纸板：生命 +45', Modifiers: [{ Attribute: 'MaxHealth', Operation: 'Add', Value: 45 }] },
        { PartId: 'Ribbon', PartCost: 1, Label: '捆扎加固：生命 +30', Modifiers: [{ Attribute: 'MaxHealth', Operation: 'Add', Value: 30 }] },
      ],
    },
    {
      BuildingId: 'BasicTower', DisplayName: '基础弓弩车', Description: '使用弓弩车变种外形的稳定即时伤害塔。', RequiredDiagramId: 'BasicTower',
      PartCosts: battleBalance.buildings.BasicTower.partCosts, AttackMode: 'InstantDamage', RotatesToTarget: true, Color: 0xefa84a, Glyph: '▲',
      BaseStats: stats(battleBalance.buildings.BasicTower.baseStats),
      UpgradeOptions: [
        { PartId: 'Gear', PartCost: 1, Label: '加固弩臂：伤害 +3', Modifiers: [{ Attribute: 'AttackDamage', Operation: 'Add', Value: 3 }] },
        { PartId: 'Spring', PartCost: 1, Label: '快速回弹：攻速 +12%', Modifiers: [{ Attribute: 'AttackInterval', Operation: 'Multiply', Value: 0.88 }] },
      ],
    },
    {
      BuildingId: 'ProjectileTower', DisplayName: '连发弓弩车', Description: '使用弓弩车外形，快速发射玩具弓箭。', RequiredDiagramId: 'ProjectileTower',
      PartCosts: battleBalance.buildings.ProjectileTower.partCosts, AttackMode: 'Projectile', RotatesToTarget: true, Color: 0x50a7d4, Glyph: '➤',
      BaseStats: stats(battleBalance.buildings.ProjectileTower.baseStats),
      UpgradeOptions: [
        { PartId: 'Gear', PartCost: 1, Label: '重型弹丸：伤害 +4', Modifiers: [{ Attribute: 'AttackDamage', Operation: 'Add', Value: 4 }] },
        { PartId: 'Spring', PartCost: 1, Label: '强力弹簧：射速 +15%', Modifiers: [{ Attribute: 'AttackInterval', Operation: 'Multiply', Value: 0.85 }, { Attribute: 'ProjectileSpeed', Operation: 'Multiply', Value: 1.15 }] },
      ],
    },
    {
      BuildingId: 'MagicCannon', DisplayName: '重型弓弩车', Description: '使用弓弩车变种外形，慢速发射爆炸电池弹。', RequiredDiagramId: 'BatteryBlaster',
      PartCosts: battleBalance.buildings.MagicCannon.partCosts, AttackMode: 'Projectile', RotatesToTarget: true, Color: 0x69b65d, Glyph: '✦',
      BaseStats: stats(battleBalance.buildings.MagicCannon.baseStats),
      UpgradeOptions: [
        { PartId: 'Battery', PartCost: 1, Label: '过载电池：爆炸 +18', Modifiers: [{ Attribute: 'AreaDamageRadius', Operation: 'Add', Value: 18 }, { Attribute: 'AttackDamage', Operation: 'Add', Value: 3 }] },
        { PartId: 'Gear', PartCost: 2, Label: '精密炮架：射程 +25', Modifiers: [{ Attribute: 'AttackRange', Operation: 'Add', Value: 25 }] },
      ],
    },
    {
      BuildingId: 'RibbonTrap', DisplayName: '丝带陷阱', Description: '触发后伤害并减速一群敌人。', RequiredDiagramId: 'RibbonTrap',
      PartCosts: battleBalance.buildings.RibbonTrap.partCosts, AttackMode: 'Trap', Color: 0xe16f92, Glyph: '∞',
      BaseStats: stats(battleBalance.buildings.RibbonTrap.baseStats),
      AttackStatusEffects: [{ EffectType: 'Slow', DurationSeconds: 2.5, Magnitude: 0.45 }],
      UpgradeOptions: [
        { PartId: 'Ribbon', PartCost: 1, Label: '加长丝带：范围 +16', Modifiers: [{ Attribute: 'AreaDamageRadius', Operation: 'Add', Value: 16 }, { Attribute: 'AttackRange', Operation: 'Add', Value: 10 }] },
        { PartId: 'Spring', PartCost: 1, Label: '弹力机关：冷却 -15%', Modifiers: [{ Attribute: 'AttackInterval', Operation: 'Multiply', Value: 0.85 }] },
      ],
    },
    {
      BuildingId: 'SoldierTower', DisplayName: '士兵塔', Description: '派出会主动迎敌的玩具士兵。', RequiredDiagramId: 'SoldierTower',
      PartCosts: battleBalance.buildings.SoldierTower.partCosts, AttackMode: 'SpawnFriendlyUnit', Color: 0xd45e4e, Glyph: '♟',
      BaseStats: stats(battleBalance.buildings.SoldierTower.baseStats),
      SpawnedFriendlyUnitId: 'ToySoldier', MaxSpawnedFriendlyUnits: battleBalance.buildings.SoldierTower.maxSpawnedFriendlyUnits, FriendlyUnitSpawnRadius: battleBalance.buildings.SoldierTower.friendlyUnitSpawnRadius,
      UpgradeOptions: [
        { PartId: 'Card', PartCost: 1, Label: '增援命令：补兵 +20%', Modifiers: [{ Attribute: 'AttackInterval', Operation: 'Multiply', Value: 0.8 }] },
        { PartId: 'Gear', PartCost: 2, Label: '加固营房：生命 +25', Modifiers: [{ Attribute: 'MaxHealth', Operation: 'Add', Value: 25 }] },
      ],
    },
  ],
  toyBoxRewards: [
    { ToyBoxId: 'BasicToyBox', DisplayName: '基础玩具盒', PurchaseCost: 5, RollCount: 3, RewardEntries: [
      { PartId: 'Gear', Weight: 5, MinQuantity: 1, MaxQuantity: 2 },
      { PartId: 'Spring', Weight: 3, MinQuantity: 1, MaxQuantity: 1 },
      { PartId: 'Card', Weight: 2, MinQuantity: 1, MaxQuantity: 1 },
    ] },
    { ToyBoxId: 'MechanicToyBox', DisplayName: '机械玩具盒', PurchaseCost: 8, RollCount: 3, RewardEntries: [
      { PartId: 'Gear', Weight: 4, MinQuantity: 1, MaxQuantity: 2 },
      { PartId: 'Spring', Weight: 4, MinQuantity: 1, MaxQuantity: 2 },
      { PartId: 'Ribbon', Weight: 1, MinQuantity: 1, MaxQuantity: 1 },
    ] },
    { ToyBoxId: 'EnergyToyBox', DisplayName: '能量玩具盒', PurchaseCost: 9, RollCount: 3, RewardEntries: [
      { PartId: 'Battery', Weight: 5, MinQuantity: 1, MaxQuantity: 2 },
      { PartId: 'Gear', Weight: 3, MinQuantity: 1, MaxQuantity: 1 },
      { PartId: 'Ribbon', Weight: 2, MinQuantity: 1, MaxQuantity: 1 },
    ] },
  ],
  levels: [
    {
      LevelId: 'PrototypeBattle', DisplayName: '桌面保卫战',
      Description: '毛毛虫和积木怪从纸板桌边涌来。守住中央的玩具城堡！',
      CastleMaxHealth: battleBalance.level.castleMaxHealth, WaveIds: ['WaveA', 'WaveB'],
      StartingDiagramIds: ['BasicTower', 'ProjectileTower', 'SoldierTower', 'BatteryBlaster', 'RibbonTrap'],
      StartingToyBoxes: [],
      StartingParts: battleBalance.level.startingParts,
      StartingCurrency: battleBalance.level.startingCurrency, StartingBuildingCapacity: battleBalance.level.startingBuildingCapacity, BuildingCapacityPurchaseCost: battleBalance.level.buildingCapacityPurchaseCost,
      StartingBuildingLevelCap: battleBalance.level.startingBuildingLevelCap, BuildingLevelCapPurchaseCost: battleBalance.level.buildingLevelCapPurchaseCost,
      MaxSelectedDiagrams: 3, MaxSelectedToyBoxes: 3,
      PreparationDurationSeconds: battleBalance.level.preparationDurationSeconds, VictoryReturnDelaySeconds: battleBalance.level.victoryReturnDelaySeconds,
      Grid: {
        ...battleBalance.level.grid,
        CastleCell: { Col: 7, Row: 4 },
        SpawnCells: [
          { Col: 0, Row: 1 }, { Col: 0, Row: 7 }, { Col: 14, Row: 1 }, { Col: 14, Row: 7 },
          { Col: 4, Row: 0 }, { Col: 10, Row: 0 }, { Col: 4, Row: 8 }, { Col: 10, Row: 8 },
        ],
        TerrainBlockedCells: [
          { Col: 3, Row: 2 }, { Col: 3, Row: 3 }, { Col: 6, Row: 1 },
          { Col: 8, Row: 7 }, { Col: 11, Row: 5 }, { Col: 11, Row: 6 },
        ],
      },
    },
  ],
}

const buildingBalanceKeys: Record<string, keyof typeof battleBalance.buildings> = {
  BarrierBlock: 'BarrierBlock', BasicTower: 'BasicTower', ProjectileTower: 'ProjectileTower',
  MagicCannon: 'MagicCannon', RibbonTrap: 'RibbonTrap', SoldierTower: 'SoldierTower',
}

export function refreshGameDataFromBattleBalance(): void {
  gameData.enemies.forEach((enemy) => {
    const configured = battleBalance.enemies[enemy.EnemyId]
    if (configured) Object.assign(enemy, configured)
  })
  gameData.friendlyUnits.forEach((unit) => {
    const configured = battleBalance.friendlyUnits[unit.FriendlyUnitId]
    if (configured) Object.assign(unit, configured)
  })
  gameData.waves.forEach((wave) => {
    const configured = battleBalance.waves[wave.WaveId]
    if (!configured) return
    wave.DelayBeforeWave = configured.DelayBeforeWave
    wave.WaveDurationSeconds = configured.WaveDurationSeconds
    wave.EnemyEntries = structuredClone(configured.EnemyEntries)
  })
  gameData.buildings.forEach((building) => {
    const key = buildingBalanceKeys[building.BuildingId]
    const configured = key ? battleBalance.buildings[key] : undefined
    if (!configured) return
    building.PartCosts = structuredClone(configured.partCosts)
    building.BaseStats = stats(configured.baseStats)
    if (configured.maxSpawnedFriendlyUnits !== undefined) building.MaxSpawnedFriendlyUnits = configured.maxSpawnedFriendlyUnits
    if (configured.friendlyUnitSpawnRadius !== undefined) building.FriendlyUnitSpawnRadius = configured.friendlyUnitSpawnRadius
  })
  const level = gameData.levels[0]
  level.CastleMaxHealth = battleBalance.level.castleMaxHealth
  level.StartingParts = structuredClone(battleBalance.level.startingParts)
  level.StartingCurrency = battleBalance.level.startingCurrency
  level.StartingBuildingCapacity = battleBalance.level.startingBuildingCapacity
  level.BuildingCapacityPurchaseCost = battleBalance.level.buildingCapacityPurchaseCost
  level.StartingBuildingLevelCap = battleBalance.level.startingBuildingLevelCap
  level.BuildingLevelCapPurchaseCost = battleBalance.level.buildingLevelCapPurchaseCost
  level.PreparationDurationSeconds = battleBalance.level.preparationDurationSeconds
  level.VictoryReturnDelaySeconds = battleBalance.level.victoryReturnDelaySeconds
}

const ids = <T,>(items: T[], pick: (item: T) => string): Set<string> => new Set(items.map(pick))

export function validateGameData(data: GameData = gameData): string[] {
  const errors: string[] = validateBattleBalance()
  const partIds = ids(data.parts, (item) => item.PartId)
  const diagramIds = ids(data.diagrams, (item) => item.DiagramId)
  const boxIds = ids(data.researchToyBoxes, (item) => item.ToyBoxId)
  const buildingIds = ids(data.buildings, (item) => item.BuildingId)
  const enemyIds = ids(data.enemies, (item) => item.EnemyId)
  const friendlyIds = ids(data.friendlyUnits, (item) => item.FriendlyUnitId)
  const waveIds = ids(data.waves, (item) => item.WaveId)
  const levelIds = ids(data.levels, (item) => item.LevelId)

  const requireIds = (owner: string, values: string[], valid: Set<string>) => values.forEach((value) => {
    if (!valid.has(value)) errors.push(`${owner} 引用了不存在的 ID：${value}`)
  })
  const requireStacks = (owner: string, values: NameStack[], valid: Set<string>) => requireIds(owner, values.map((item) => item.Id), valid)
  const requireRewards = (owner: string, values: RewardEntry[]) => requireIds(owner, values.map((item) => item.PartId), partIds)

  requireIds('默认关卡', [data.config.DefaultBattleLevelId], levelIds)
  requireIds('默认图纸', data.config.DefaultUnlockedDiagramIds, diagramIds)
  requireIds('默认玩具盒', data.config.DefaultUnlockedToyBoxIds, boxIds)
  requireIds('默认零件', data.config.DefaultUnlockedPartIds, partIds)
  requireStacks('默认零件库存', data.config.DefaultStartingPartInventory, partIds)
  requireStacks('默认玩具盒库存', data.config.DefaultStartingToyBoxInventory, boxIds)

  data.diagrams.forEach((diagram) => {
    requireIds(`图纸 ${diagram.DiagramId}`, diagram.RequiredPartIds, partIds)
    requireStacks(`图纸 ${diagram.DiagramId}`, diagram.PartCosts, partIds)
    requireIds(`图纸 ${diagram.DiagramId}`, [diagram.BuildingId], buildingIds)
  })
  data.researchToyBoxes.forEach((box) => requireIds(`玩具盒 ${box.ToyBoxId}`, box.PossiblePartIds, partIds))
  data.buildings.forEach((building) => {
    if (building.RequiredDiagramId) requireIds(`建筑 ${building.BuildingId}`, [building.RequiredDiagramId], diagramIds)
    if (!building.RequiredDiagramId && !building.AlwaysAvailable) errors.push(`建筑 ${building.BuildingId} 没有图纸且未标记为常驻建筑`)
    requireStacks(`建筑 ${building.BuildingId}`, building.PartCosts, partIds)
    requireIds(`建筑 ${building.BuildingId} 升级`, building.UpgradeOptions.map((option) => option.PartId), partIds)
    if (building.SpawnedFriendlyUnitId) requireIds(`建筑 ${building.BuildingId}`, [building.SpawnedFriendlyUnitId], friendlyIds)
  })
  data.waves.forEach((wave) => requireIds(`波次 ${wave.WaveId}`, wave.EnemyEntries.map((entry) => entry.EnemyId), enemyIds))
  data.toyBoxRewards.forEach((box: ToyBoxRewardDefinition) => {
    requireIds(`战斗玩具盒 ${box.ToyBoxId}`, [box.ToyBoxId], boxIds)
    requireRewards(`战斗玩具盒 ${box.ToyBoxId}`, box.RewardEntries)
    if (box.RewardEntries.reduce((sum, entry) => sum + Math.max(0, entry.Weight), 0) <= 0) errors.push(`战斗玩具盒 ${box.ToyBoxId} 没有有效权重`)
  })
  data.levels.forEach((level) => {
    requireIds(`关卡 ${level.LevelId}`, level.WaveIds, waveIds)
    requireIds(`关卡 ${level.LevelId}`, level.StartingDiagramIds, diagramIds)
    requireStacks(`关卡 ${level.LevelId} 零件`, level.StartingParts, partIds)
    requireStacks(`关卡 ${level.LevelId} 玩具盒`, level.StartingToyBoxes, boxIds)
    const grid = level.Grid
    const inGrid = (cell: { Col: number; Row: number }) => cell.Col >= 0 && cell.Col < grid.Columns && cell.Row >= 0 && cell.Row < grid.Rows
    if (grid.Columns < 3 || grid.Rows < 3 || grid.CellSize <= 0) errors.push(`关卡 ${level.LevelId} 的格子地图尺寸无效`)
    if (!inGrid(grid.CastleCell)) errors.push(`关卡 ${level.LevelId} 的城堡格超出地图`)
    grid.SpawnCells.forEach((cell) => { if (!inGrid(cell)) errors.push(`关卡 ${level.LevelId} 的出生格超出地图：${cell.Col},${cell.Row}`) })
    grid.TerrainBlockedCells.forEach((cell) => { if (!inGrid(cell)) errors.push(`关卡 ${level.LevelId} 的固定地形格超出地图：${cell.Col},${cell.Row}`) })
  })
  return errors
}

export const byId = <T,>(items: T[], id: string, pick: (item: T) => string): T | undefined => items.find((item) => pick(item) === id)
