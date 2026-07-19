export type Id = string
export type Counts = Record<Id, number>

export interface NameStack {
  Id: Id
  Count: number
}

export interface PartDefinition {
  PartId: Id
  DisplayName: string
  Description: string
  Color: number
  Glyph: string
}

export interface DiagramDefinition {
  DiagramId: Id
  DisplayName: string
  Description: string
  RequiredPartIds: Id[]
  PartCosts: NameStack[]
  BuildingId: Id
}

export interface ResearchToyBoxDefinition {
  ToyBoxId: Id
  DisplayName: string
  Description: string
  PossiblePartIds: Id[]
  CraftDurationSeconds: number
  Color: string
}

export type AttackMode = 'InstantDamage' | 'Projectile' | 'Trap' | 'SpawnFriendlyUnit' | 'Blocker'
export type AttributeName =
  | 'AttackDamage'
  | 'AttackRange'
  | 'AttackInterval'
  | 'MaxHealth'
  | 'ProjectileSpeed'
  | 'AreaDamageRadius'
  | 'SelfHealPerSecond'
  | 'AttractionRange'
  | 'TrapTriggerDelay'
export type ModifierOperation = 'Add' | 'Multiply' | 'Override'
export type StatusEffectType = 'Slow' | 'Stun'

export interface AttributeModifier {
  Attribute: AttributeName
  Operation: ModifierOperation
  Value: number
}

export interface StatusEffect {
  EffectType: StatusEffectType
  DurationSeconds: number
  Magnitude: number
}

export interface BuildingRuntimeStats {
  MaxHealth: number
  AttackDamage: number
  AttackRange: number
  AttackInterval: number
  ProjectileSpeed: number
  AreaDamageRadius: number
  SelfHealPerSecond: number
  AttractionRange: number
  TrapTriggerDelay: number
}

export interface BuildingUpgradeOption {
  PartId: Id
  PartCost: number
  Label: string
  Modifiers: AttributeModifier[]
  AddedStatusEffects?: StatusEffect[]
}

export interface BuildingDefinition {
  BuildingId: Id
  DisplayName: string
  Description: string
  RequiredDiagramId?: Id
  AlwaysAvailable?: boolean
  BlocksPath?: boolean
  PartCosts: NameStack[]
  AttackMode: AttackMode
  RotatesToTarget?: boolean
  BaseStats: BuildingRuntimeStats
  UpgradeOptions: BuildingUpgradeOption[]
  AttackStatusEffects?: StatusEffect[]
  SpawnedFriendlyUnitId?: Id
  MaxSpawnedFriendlyUnits?: number
  FriendlyUnitSpawnRadius?: number
  Color: number
  Glyph: string
}

export interface EnemyDefinition {
  EnemyId: Id
  DisplayName: string
  MaxHealth: number
  MoveSpeed: number
  AttackDamage: number
  AttackRange: number
  AttackInterval: number
  ProgressWeight: number
  CurrencyDrop: number
  CurrencyDropChance: number
  TargetBuildingAttackIntervalMultiplier?: number
  TargetBuildingAttackIntervalDebuffSeconds?: number
  Color: number
  Radius: number
  Glyph: string
}

export interface FriendlyUnitDefinition {
  FriendlyUnitId: Id
  DisplayName: string
  MaxHealth: number
  MoveSpeed: number
  AttackDamage: number
  AttackRange: number
  AttackInterval: number
  AggroRange: number
  LeashRange: number
  AttackStatusEffects?: StatusEffect[]
}

export interface WaveEnemyEntry {
  EnemyId: Id
  Count: number
  SpawnInterval: number
  SpawnGroup: string
}

export interface WaveDefinition {
  WaveId: Id
  DelayBeforeWave: number
  WaveDurationSeconds: number
  EnemyEntries: WaveEnemyEntry[]
}

export interface RewardEntry {
  PartId: Id
  Weight: number
  MinQuantity: number
  MaxQuantity: number
}

export interface ToyBoxRewardDefinition {
  ToyBoxId: Id
  DisplayName: string
  PurchaseCost: number
  RollCount: number
  RewardEntries: RewardEntry[]
}

export interface LevelDefinition {
  LevelId: Id
  DisplayName: string
  Description: string
  CastleMaxHealth: number
  WaveIds: Id[]
  StartingDiagramIds: Id[]
  StartingToyBoxes: NameStack[]
  StartingParts: NameStack[]
  StartingCurrency: number
  StartingBuildingCapacity: number
  BuildingCapacityPurchaseCost: number
  StartingBuildingLevelCap: number
  BuildingLevelCapPurchaseCost: number
  MaxSelectedDiagrams: number
  MaxSelectedToyBoxes: number
  PreparationDurationSeconds: number
  VictoryReturnDelaySeconds: number
  Grid: BattleGridDefinition
}

export interface GridCell {
  Col: number
  Row: number
}

export interface BattleGridDefinition {
  Columns: number
  Rows: number
  CellSize: number
  OriginX: number
  OriginY: number
  CastleCell: GridCell
  SpawnCells: GridCell[]
  TerrainBlockedCells: GridCell[]
}

export interface GameConfig {
  CraftingQueueMaxSlots: number
  DefaultBattleLevelId: Id
  DefaultUnlockedDiagramIds: Id[]
  DefaultUnlockedToyBoxIds: Id[]
  DefaultUnlockedPartIds: Id[]
  DefaultStartingPartInventory: NameStack[]
  DefaultStartingToyBoxInventory: NameStack[]
}

export interface CraftQueueItem {
  QueueId: string
  ToyBoxId: Id
  ToyBoxName: string
  TotalDurationSeconds: number
  RemainingSeconds: number
  Completed: boolean
}

export interface ResearchState {
  UnlockedDiagramIds: Id[]
  UnlockedToyBoxIds: Id[]
  UnlockedPartIds: Id[]
  PartInventory: Counts
  ToyBoxInventory: Counts
  CraftingQueue: CraftQueueItem[]
  LastSavedUnixSeconds: number
}

export interface SaveDataV1 extends ResearchState {
  SaveVersion: 1
}

export interface BattleLoadout {
  SelectedDiagramIds: Id[]
  SelectedToyBoxes: NameStack[]
}

export type BattleState = 'Inactive' | 'Running' | 'Victory' | 'Defeat' | 'ConfigurationError'
export type BattlePhase = 'None' | 'Preparing' | 'Buffer' | 'WaveActive' | 'VictoryDelay' | 'Defeat' | 'ConfigurationError'

export interface SelectedBuildingSnapshot {
  InstanceId: number
  BuildingId: Id
  DisplayName: string
  Description: string
  Level: number
  Health: number
  MaxHealth: number
  AttackDamage: number
  AttackRange: number
  AttackInterval: number
  UpgradeOptions: BuildingUpgradeOption[]
}

export interface BattleSnapshot {
  State: BattleState
  Phase: BattlePhase
  Progress: number
  CurrentWave: number
  TotalWaves: number
  PhaseRemainingSeconds: number
  CastleHealth: number
  CastleMaxHealth: number
  Currency: number
  Parts: Counts
  ToyBoxes: Counts
  BuildingCount: number
  BuildingCapacity: number
  BuildingCapacityPurchaseCost: number
  BuildingLevelCap: number
  BuildingLevelCapPurchaseCost: number
  SelectedBuilding: SelectedBuildingSnapshot | null
  PlacementBuildingId: Id | null
  Paused: boolean
  TimeScale: 1 | 2
  Message: string
  ResultCountdown: number
}

export interface GameData {
  config: GameConfig
  parts: PartDefinition[]
  diagrams: DiagramDefinition[]
  researchToyBoxes: ResearchToyBoxDefinition[]
  buildings: BuildingDefinition[]
  enemies: EnemyDefinition[]
  friendlyUnits: FriendlyUnitDefinition[]
  waves: WaveDefinition[]
  toyBoxRewards: ToyBoxRewardDefinition[]
  levels: LevelDefinition[]
}

export interface GameEventMap {
  'research:changed': ResearchState
  'battle:snapshot': BattleSnapshot
  'battle:ended': BattleState
}
