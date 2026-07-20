import Phaser from 'phaser'
import { byId, gameData } from '../data/gameData'
import { battleBalance } from '../data/config/battleBalance'
import { unitIconPaths, unitTextureKey, type UnitIconId } from '../data/unitIconPaths'
import type {
  BattleLoadout,
  BattlePhase,
  BattleSnapshot,
  BattleState,
  BuildingDefinition,
  BuildingRuntimeStats,
  Counts,
  EnemyDefinition,
  FriendlyUnitDefinition,
  GridCell,
  Id,
  LevelDefinition,
  StatusEffect,
} from '../types/game'
import { applyCosts, applyModifiers, hasCosts, progressFromWeights, weightedReward } from './rules'
import { cellKey, cellToWorld, findGridPath, isCellInside, worldToCell } from './grid'

const WORLD_WIDTH = 1600
const WORLD_HEIGHT = 900
const CASTLE_X = 800
const CASTLE_Y = 450
const MAX_ENEMIES = 64
const MAX_PROJECTILES = 48
const MAX_FRIENDLIES = 24

type TargetKind = 'castle' | 'building' | 'friendly'

interface RuntimeTarget {
  kind: TargetKind
  x: number
  y: number
  health: number
  maxHealth: number
  radius: number
  active: boolean
}

interface EnemyRuntime {
  active: boolean
  container: Phaser.GameObjects.Container
  icon: Phaser.GameObjects.Image
  healthBar: Phaser.GameObjects.Rectangle
  definition: EnemyDefinition
  health: number
  attackCooldown: number
  progressWeight: number
  slowUntil: number
  slowMultiplier: number
  stunUntil: number
  path: GridCell[]
  pathTargetKey: string
  pathGridVersion: number
  motionPhase: number
  attackAnimationUntil: number
}

interface BuildingRuntime extends RuntimeTarget {
  kind: 'building'
  instanceId: number
  container: Phaser.GameObjects.Container
  icon: Phaser.GameObjects.Image
  healthBar: Phaser.GameObjects.Rectangle
  cell: GridCell
  definition: BuildingDefinition
  stats: BuildingRuntimeStats
  level: number
  attackCooldown: number
  attackIntervalMultiplier: number
  debuffUntil: number
  statusEffects: StatusEffect[]
  aimRotation: number
}

interface FriendlyRuntime extends RuntimeTarget {
  kind: 'friendly'
  container: Phaser.GameObjects.Container
  icon: Phaser.GameObjects.Image
  healthBar: Phaser.GameObjects.Rectangle
  definition: FriendlyUnitDefinition
  ownerId: number
  homeX: number
  homeY: number
  attackCooldown: number
  motionPhase: number
  attackAnimationUntil: number
}

interface ProjectileRuntime {
  active: boolean
  body: Phaser.GameObjects.Arc
  target: EnemyRuntime | null
  damage: number
  speed: number
  areaRadius: number
  effects: StatusEffect[]
}

interface PendingSpawn {
  spawnAt: number
  enemyId: Id
  progressWeight: number
  spawned: boolean
  edgeIndex: number
}

interface WaveRuntime {
  waveId: Id
  bufferStart: number
  start: number
  end: number
}

interface SceneCallbacks {
  onSnapshot: (snapshot: BattleSnapshot) => void
  onAutoReturn: () => void
}

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const countStacks = (items: Array<{ Id: string; Count: number }>): Counts => {
  const result: Counts = {}
  items.forEach((item) => { result[item.Id] = (result[item.Id] ?? 0) + item.Count })
  return result
}

class SeededRandom {
  constructor(private seed = 0x1a2b3c4d) {}
  next = (): number => {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0
    return this.seed / 0x100000000
  }
}

class BattleScene extends Phaser.Scene {
  private readonly level: LevelDefinition
  private readonly loadout: BattleLoadout
  private readonly callbacks: SceneCallbacks
  private state: BattleState = 'Inactive'
  private phase: BattlePhase = 'None'
  private elapsed = 0
  private phaseRemaining = 0
  private currentWave = 0
  private paused = false
  private timeScale: 1 | 2 = 1
  private currency = 0
  private parts: Counts = {}
  private toyBoxes: Counts = {}
  private buildingCapacity = 0
  private buildingLevelCap = 1
  private castleHealth = 0
  private placementBuildingId: Id | null = null
  private selectedBuilding: BuildingRuntime | null = null
  private message = ''
  private messageUntil = 0
  private totalEnemyWeight = 0
  private unspawnedWeight = 0
  private aliveEnemyWeight = 0
  private resultCountdown = 0
  private autoReturnSent = false
  private nextBuildingId = 1
  private snapshotAccumulator = 0
  private random = new SeededRandom()
  private pendingSpawns: PendingSpawn[] = []
  private waveRuntimes: WaveRuntime[] = []
  private enemies: EnemyRuntime[] = []
  private buildings: BuildingRuntime[] = []
  private friendlies: FriendlyRuntime[] = []
  private projectiles: ProjectileRuntime[] = []
  private castleBody!: Phaser.GameObjects.Container
  private castleHealthBar!: Phaser.GameObjects.Rectangle
  private previewGraphics!: Phaser.GameObjects.Graphics
  private selectedRangeGraphics!: Phaser.GameObjects.Graphics
  private routeGraphics!: Phaser.GameObjects.Graphics
  private gridVersion = 0
  private keys!: Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>
  private draggingCamera = false
  private lastPointer = { x: 0, y: 0 }
  private pendingPauseToggle = false
  private globalKeyHandler = (event: KeyboardEvent) => {
    if (event.code !== 'Space' || event.repeat) return
    event.preventDefault()
    if (this.state === 'Running') this.togglePause()
    else this.pendingPauseToggle = !this.pendingPauseToggle
  }
  private visibilityHandler = () => {
    if (document.hidden && this.state === 'Running') {
      this.paused = true
      this.toast('页面失去焦点，战斗已暂停。')
      this.emitSnapshot()
    }
  }

  constructor(level: LevelDefinition, loadout: BattleLoadout, callbacks: SceneCallbacks) {
    super({ key: 'ToyBattle' })
    this.level = level
    this.loadout = loadout
    this.callbacks = callbacks
  }

  preload(): void {
    window.addEventListener('keydown', this.globalKeyHandler)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', this.globalKeyHandler))
    Object.entries(unitIconPaths).forEach(([id, path]) => {
      const key = unitTextureKey(id as UnitIconId)
      if (!this.textures.exists(key)) this.load.image(key, path)
    })
  }

  create(): void {
    this.drawArena()
    this.routeGraphics = this.add.graphics().setDepth(-8)
    this.drawRoutes()
    this.createCastle()
    this.previewGraphics = this.add.graphics().setDepth(35)
    this.selectedRangeGraphics = this.add.graphics().setDepth(8)
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
    this.cameras.main.centerOn(CASTLE_X, CASTLE_Y)
    this.setupInput()
    this.buildTimeline()

    this.currency = this.level.StartingCurrency
    this.parts = countStacks(this.level.StartingParts)
    this.toyBoxes = countStacks([...this.level.StartingToyBoxes, ...this.loadout.SelectedToyBoxes])
    this.buildingCapacity = this.level.StartingBuildingCapacity
    this.buildingLevelCap = this.level.StartingBuildingLevelCap
    this.castleHealth = this.level.CastleMaxHealth
    this.state = 'Running'
    this.phase = this.level.PreparationDurationSeconds > 0 ? 'Preparing' : 'Buffer'
    if (this.pendingPauseToggle) {
      this.pendingPauseToggle = false
      this.paused = true
      this.toast('战斗已暂停。')
    } else this.toast('拖动建筑卡到浅色格：怪物只会绕开开局已有的固定地形。')
    document.addEventListener('visibilitychange', this.visibilityHandler)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.removeEventListener('visibilitychange', this.visibilityHandler))
    this.emitSnapshot()
  }

  update(_time: number, rawDelta: number): void {
    const realDelta = Math.min(0.05, rawDelta / 1000)
    this.updateCamera(realDelta)
    if (this.state === 'Victory') {
      this.resultCountdown = Math.max(0, this.resultCountdown - realDelta)
      if (this.resultCountdown <= 0 && !this.autoReturnSent) {
        this.autoReturnSent = true
        this.callbacks.onAutoReturn()
      }
    }
    if (this.state === 'Running' && !this.paused) {
      const delta = realDelta * this.timeScale
      this.elapsed += delta
      this.updatePhase()
      this.spawnDueEnemies()
      this.updateBuildings(delta)
      this.updateEnemies(delta)
      this.updateFriendlies(delta)
      this.updateProjectiles(delta)
      this.updateCastleBar()
      this.checkEndConditions()
    }
    if (this.message && this.elapsed > this.messageUntil && this.state === 'Running') this.message = ''
    this.snapshotAccumulator += realDelta
    if (this.snapshotAccumulator >= 0.1) {
      this.snapshotAccumulator = 0
      this.emitSnapshot()
    }
  }

  private drawArena(): void {
    const background = this.add.graphics().setDepth(-20)
    const terrain = this.add.graphics().setDepth(3)
    background.fillStyle(0x9d8e8c, 1).fillRoundedRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 36)
    const grid = this.level.Grid
    const tileGap = 9
    const tileInset = tileGap / 2
    const tileSize = grid.CellSize - tileGap
    const tileColors = [0xc6e4d3, 0xf1ced0, 0xeee7d1, 0xb8ddc9, 0xead0c6]
    for (let row = 0; row < grid.Rows; row += 1) {
      for (let col = 0; col < grid.Columns; col += 1) {
        const x = grid.OriginX + col * grid.CellSize + tileInset
        const y = grid.OriginY + row * grid.CellSize + tileInset
        const cell = { Col: col, Row: row }
        const isCastleCell = cellKey(cell) === cellKey(grid.CastleCell)
        const isSpawnCell = grid.SpawnCells.some((spawn) => cellKey(spawn) === cellKey(cell))
        const isTerrainCell = grid.TerrainBlockedCells.some((blocked) => cellKey(blocked) === cellKey(cell))
        const color = isCastleCell ? 0xf0c56e : isSpawnCell ? 0xe6857f : isTerrainCell ? 0x9d93ad : tileColors[(row * 3 + col * 2 + (row + col) % 3) % tileColors.length]
        background.fillStyle(0x665b5d, 0.34).fillRoundedRect(x, y + 5, tileSize, tileSize, 11)
        background.fillStyle(color, 1).fillRoundedRect(x, y, tileSize, tileSize, 11)
        background.lineStyle(isCastleCell || isSpawnCell || isTerrainCell ? 4 : 2, isCastleCell ? 0x9b702c : isSpawnCell ? 0xa9494b : isTerrainCell ? 0x5f566d : 0xffffff, isCastleCell || isSpawnCell || isTerrainCell ? 0.9 : 0.34).strokeRoundedRect(x + 2, y + 2, tileSize - 4, tileSize - 5, 9)
        if (isCastleCell || isSpawnCell) {
          this.add.text(x + tileSize / 2, y + tileSize / 2, isCastleCell ? '♜\n城堡格 · 禁建' : '↯\n敌人入口 · 禁建', {
            align: 'center', color: isCastleCell ? '#704c23' : '#7c3337', fontFamily: 'Microsoft YaHei', fontSize: '12px', fontStyle: 'bold',
            stroke: isCastleCell ? '#ffe7a8' : '#ffd9d5', strokeThickness: 3,
          }).setOrigin(0.5).setDepth(-9).setAlpha(0.88)
        }
        if (isTerrainCell) {
          const centerX = x + tileSize / 2
          const centerY = y + tileSize / 2
          terrain.fillStyle(0x51495b, 0.22).fillEllipse(centerX, centerY + 25, 72, 24)
          terrain.fillStyle(0x6f667d, 1).fillRoundedRect(centerX - 34, centerY - 18, 68, 45, 9)
          terrain.fillStyle(0xb6adc2, 1).fillRoundedRect(centerX - 27, centerY - 25, 54, 31, 8)
          terrain.lineStyle(3, 0x564d63, 1).strokeRoundedRect(centerX - 34, centerY - 18, 68, 45, 9)
          ;[-17, 0, 17].forEach((offset) => {
            terrain.fillStyle(0xd7d0de, 0.9).fillCircle(centerX + offset, centerY - 17, 5)
            terrain.lineStyle(1, 0xffffff, 0.55).strokeCircle(centerX + offset, centerY - 18, 5)
          })
          this.add.text(centerX, centerY + 20, '固定地形', { color: '#fff8e8', fontFamily: 'Microsoft YaHei', fontSize: '10px', fontStyle: 'bold', stroke: '#4e4658', strokeThickness: 3 }).setOrigin(0.5).setDepth(4)
        }
      }
    }
    background.lineStyle(10, 0x756266, 1).strokeRoundedRect(6, 6, WORLD_WIDTH - 12, WORLD_HEIGHT - 12, 32)
    background.lineStyle(3, 0xf7ecdc, 0.72).strokeRoundedRect(18, 18, WORLD_WIDTH - 36, WORLD_HEIGHT - 36, 24)
    const label = this.add.text(50, 40, 'TOY TABLE · 01', { fontFamily: 'ZCOOL KuaiLe', fontSize: '24px', color: '#6e5b5e', stroke: '#fff6e7', strokeThickness: 4 }).setDepth(-10).setAlpha(0.7)
    label.setRotation(-0.04)
  }

  private createCastle(): void {
    const shadow = this.add.ellipse(0, 37, 132, 40, 0x2d2319, 0.18)
    const blocks = this.add.graphics()
    blocks.fillStyle(0x6c4938, 1).fillRoundedRect(-59, -35, 118, 82, 11)
    blocks.fillStyle(0x7eb59c, 1).fillRoundedRect(-55, -31, 110, 74, 9)
    blocks.fillStyle(0xf1c45d, 1).fillRoundedRect(-54, 9, 108, 34, 7)
    blocks.fillStyle(0xe98572, 1).fillRoundedRect(-25, -46, 50, 83, 7)
    blocks.lineStyle(3, 0x694637, 1).strokeRoundedRect(-25, -46, 50, 83, 7)
    blocks.fillStyle(0x62a5c3, 1).fillRoundedRect(-52, -34, 30, 68, 6)
    blocks.fillStyle(0x62a5c3, 1).fillRoundedRect(22, -34, 30, 68, 6)
    blocks.lineStyle(3, 0x694637, 1).strokeRoundedRect(-52, -34, 30, 68, 6)
    blocks.strokeRoundedRect(22, -34, 30, 68, 6)
    ;[-48, -36, -24, -20, -7, 7, 20, 24, 36, 48].forEach((x, index) => {
      const top = index < 3 || index > 6 ? -43 : -55
      blocks.fillStyle(index < 3 || index > 6 ? 0xf1c45d : 0xe98572, 1).fillRoundedRect(x - 5, top, 10, 12, 3)
    })
    blocks.fillStyle(0x3f7692, 1).fillRoundedRect(-42, -18, 10, 15, 3)
    blocks.fillRoundedRect(32, -18, 10, 15, 3)
    blocks.fillStyle(0x624137, 1).fillRoundedRect(-11, 12, 22, 31, 8)
    blocks.fillStyle(0xf7d976, 1).fillCircle(5, 28, 2.5)
    ;[-39, 0, 39].forEach((x) => {
      blocks.fillStyle(0xffe895, 0.75).fillCircle(x, -29, 4)
      blocks.lineStyle(1, 0xffffff, 0.5).strokeCircle(x, -30, 4)
    })
    const pole = this.add.rectangle(0, -68, 4, 31, 0x694637)
    const flag = this.add.triangle(13, -78, -11, 0, 17, 7, -11, 14, 0x54a9ca).setStrokeStyle(2, 0x694637)
    const title = this.add.text(0, 58, '积木城堡', { fontFamily: 'ZCOOL KuaiLe', fontSize: '18px', color: '#3d2b1f', stroke: '#fff2cf', strokeThickness: 4 }).setOrigin(0.5)
    this.castleBody = this.add.container(CASTLE_X, CASTLE_Y, [shadow, blocks, pole, flag, title]).setDepth(10)
    this.castleHealthBar = this.add.rectangle(CASTLE_X, CASTLE_Y - 92, 112, 9, 0x54a968).setDepth(12).setOrigin(0.5)
    this.add.rectangle(CASTLE_X, CASTLE_Y - 92, 116, 13, 0x2f291f, 0).setStrokeStyle(2, 0x3d2b1f).setDepth(11)
  }

  private setupInput(): void {
    if (!this.input.keyboard) return
    this.keys = {
      up: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      down: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      left: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    }
    this.input.keyboard.on('keydown-F', () => this.toggleSpeed())
    this.input.keyboard.on('keydown-ESC', () => this.cancelPlacement())
    ;['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'].forEach((key, index) => {
      this.input.keyboard?.on(`keydown-${key}`, () => {
        const building = this.availableBuildings()[index]
        if (building) this.selectPlacement(building.BuildingId)
      })
    })
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 1 || pointer.button === 2) {
        this.draggingCamera = true
        this.lastPointer = { x: pointer.x, y: pointer.y }
        return
      }
      if (pointer.button !== 0) return
      if (this.placementBuildingId) this.tryBuild(pointer.worldX, pointer.worldY)
      else {
        this.selectedBuilding = null
        this.drawSelectedRange()
      }
    })
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.draggingCamera) {
        const camera = this.cameras.main
        camera.scrollX -= (pointer.x - this.lastPointer.x) / camera.zoom
        camera.scrollY -= (pointer.y - this.lastPointer.y) / camera.zoom
        this.lastPointer = { x: pointer.x, y: pointer.y }
      }
      this.drawPlacementPreview(pointer.worldX, pointer.worldY)
    })
    this.input.on('pointerup', () => { this.draggingCamera = false })
    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _objects: unknown[], _dx: number, dy: number) => {
      const camera = this.cameras.main
      camera.setZoom(Phaser.Math.Clamp(camera.zoom - dy * 0.001, 0.78, 1.35))
    })
    this.game.canvas.addEventListener('contextmenu', (event) => event.preventDefault())
  }

  private updateCamera(delta: number): void {
    if (!this.keys) return
    const camera = this.cameras.main
    const speed = 420 * delta / camera.zoom
    if (this.keys.left.isDown) camera.scrollX -= speed
    if (this.keys.right.isDown) camera.scrollX += speed
    if (this.keys.up.isDown) camera.scrollY -= speed
    if (this.keys.down.isDown) camera.scrollY += speed
  }

  private buildTimeline(): void {
    let cursor = this.level.PreparationDurationSeconds
    let edgeIndex = 0
    this.level.WaveIds.forEach((waveId) => {
      const wave = byId(gameData.waves, waveId, (item) => item.WaveId)
      if (!wave) return
      const bufferStart = cursor
      cursor += wave.DelayBeforeWave
      const waveStart = cursor
      let lastSpawn = waveStart
      wave.EnemyEntries.forEach((entry, entryIndex) => {
        const enemy = byId(gameData.enemies, entry.EnemyId, (item) => item.EnemyId)
        if (!enemy) return
        for (let i = 0; i < entry.Count; i += 1) {
          const spawnAt = waveStart + i * entry.SpawnInterval + entryIndex * 0.3
          this.pendingSpawns.push({ spawnAt, enemyId: entry.EnemyId, progressWeight: enemy.ProgressWeight, spawned: false, edgeIndex: edgeIndex++ })
          lastSpawn = Math.max(lastSpawn, spawnAt)
          this.totalEnemyWeight += enemy.ProgressWeight
        }
      })
      const waveEnd = Math.max(waveStart + wave.WaveDurationSeconds, lastSpawn)
      this.waveRuntimes.push({ waveId, bufferStart, start: waveStart, end: waveEnd })
      cursor = waveEnd
    })
    this.pendingSpawns.sort((a, b) => a.spawnAt - b.spawnAt)
    this.unspawnedWeight = this.totalEnemyWeight
  }

  private updatePhase(): void {
    if (this.elapsed < this.level.PreparationDurationSeconds) {
      this.phase = 'Preparing'
      this.currentWave = 0
      this.phaseRemaining = this.level.PreparationDurationSeconds - this.elapsed
      return
    }
    for (let i = 0; i < this.waveRuntimes.length; i += 1) {
      const wave = this.waveRuntimes[i]
      if (this.elapsed < wave.start && this.elapsed >= wave.bufferStart) {
        this.phase = 'Buffer'
        this.currentWave = i + 1
        this.phaseRemaining = wave.start - this.elapsed
        return
      }
      if (this.elapsed >= wave.start && (this.elapsed <= wave.end || this.pendingSpawns.some((spawn) => !spawn.spawned && spawn.spawnAt <= wave.end))) {
        this.phase = 'WaveActive'
        this.currentWave = i + 1
        this.phaseRemaining = Math.max(0, wave.end - this.elapsed)
        return
      }
    }
    this.phase = 'WaveActive'
    this.currentWave = this.waveRuntimes.length
    this.phaseRemaining = 0
  }

  private spawnDueEnemies(): void {
    for (const pending of this.pendingSpawns) {
      if (pending.spawned || pending.spawnAt > this.elapsed) continue
      const enemy = this.acquireEnemy(pending.enemyId)
      if (!enemy) {
        this.enterConfigurationError('敌人对象池达到上限，无法继续生成敌人。')
        return
      }
      const spawn = this.edgePosition(pending.edgeIndex)
      enemy.container.setPosition(spawn.x, spawn.y).setVisible(true)
      enemy.active = true
      enemy.health = enemy.definition.MaxHealth
      enemy.attackCooldown = 0
      enemy.progressWeight = pending.progressWeight
      enemy.slowUntil = 0
      enemy.slowMultiplier = 1
      enemy.stunUntil = 0
      enemy.path = []
      enemy.pathTargetKey = ''
      enemy.pathGridVersion = -1
      enemy.attackAnimationUntil = 0
      enemy.icon.setPosition(0, 0).setAngle(0).setAlpha(1)
      enemy.healthBar.setScale(1, 1)
      pending.spawned = true
      this.unspawnedWeight = Math.max(0, this.unspawnedWeight - pending.progressWeight)
      this.aliveEnemyWeight += pending.progressWeight
    }
  }

  private edgePosition(index: number): { x: number; y: number } {
    const cells = this.level.Grid.SpawnCells
    return cellToWorld(this.level.Grid, cells[index % cells.length])
  }

  private acquireEnemy(enemyId: Id): EnemyRuntime | null {
    const definition = byId(gameData.enemies, enemyId, (item) => item.EnemyId)
    if (!definition) return null
    let runtime = this.enemies.find((item) => !item.active && item.definition.EnemyId === enemyId)
    if (!runtime && this.enemies.length < MAX_ENEMIES) {
      const iconSize = definition.Radius * 3.2
      const shadow = this.add.ellipse(0, iconSize * 0.3, iconSize * 0.72, iconSize * 0.25, 0x2a2119, 0.16)
      const icon = this.add.image(0, 0, unitTextureKey(definition.EnemyId as UnitIconId)).setDisplaySize(iconSize, iconSize)
      const healthY = -iconSize * 0.48
      const healthBack = this.add.rectangle(0, healthY, iconSize * 0.72, 5, 0x44352d)
      const healthBar = this.add.rectangle(0, healthY, iconSize * 0.72, 5, 0xdf624d).setOrigin(0.5)
      const container = this.add.container(0, 0, [shadow, icon, healthBack, healthBar]).setDepth(20).setVisible(false)
      runtime = {
        active: false, container, icon, healthBar, definition, health: definition.MaxHealth, attackCooldown: 0,
        progressWeight: 0, slowUntil: 0, slowMultiplier: 1, stunUntil: 0, path: [], pathTargetKey: '',
        pathGridVersion: -1, motionPhase: this.random.next() * Math.PI * 2, attackAnimationUntil: 0,
      }
      this.enemies.push(runtime)
    }
    if (runtime) runtime.definition = definition
    return runtime ?? null
  }

  private updateEnemies(delta: number): void {
    const activeEnemies = this.enemies.filter((enemy) => enemy.active)
    activeEnemies.forEach((enemy) => {
      enemy.attackCooldown -= delta
      if (this.elapsed < enemy.stunUntil) return
      const target = this.findTarget(enemy)
      if (!target) return
      const dist = distance(enemy.container, target)
      if (dist <= enemy.definition.AttackRange + target.radius) {
        if (enemy.attackCooldown <= 0) {
          this.animateEnemyAttack(enemy, target)
          this.damageTarget(target, enemy.definition.AttackDamage, enemy)
          enemy.attackCooldown = enemy.definition.AttackInterval
        }
        if (this.elapsed >= enemy.attackAnimationUntil) enemy.icon.setPosition(0, 0).setAngle(0)
      } else {
        const slow = this.elapsed < enemy.slowUntil ? enemy.slowMultiplier : 1
        const destination = this.navigationPoint(enemy, target)
        this.moveEnemy(enemy, destination, enemy.definition.MoveSpeed * slow * delta, activeEnemies)
      }
      enemy.healthBar.setScale(Math.max(0, enemy.health / enemy.definition.MaxHealth), 1)
    })
    this.resolveEnemyOverlaps(activeEnemies)
  }

  private navigationPoint(enemy: EnemyRuntime, target: RuntimeTarget): { x: number; y: number } {
    const grid = this.level.Grid
    const start = worldToCell(grid, enemy.container.x, enemy.container.y)
    const goal = worldToCell(grid, target.x, target.y)
    const blocked = this.blockedCellKeys()
    const allowedGoal = target.kind === 'building' ? cellKey(goal) : undefined
    if (this.hasClearLine(enemy.container, target, enemy.definition.Radius, blocked, allowedGoal)) {
      enemy.path = []
      return target
    }
    const targetKey = target.kind === 'building'
      ? `building:${(target as BuildingRuntime).instanceId}`
      : target.kind === 'castle' ? 'castle' : `friendly:${cellKey(goal)}`
    if (enemy.pathTargetKey !== targetKey || enemy.pathGridVersion !== this.gridVersion) {
      enemy.path = findGridPath(grid, start, goal, blocked)
      enemy.pathTargetKey = targetKey
      enemy.pathGridVersion = this.gridVersion
    }
    while (enemy.path.length > 0 && distance(enemy.container, cellToWorld(grid, enemy.path[0])) <= grid.CellSize * 0.18) enemy.path.shift()
    for (let index = enemy.path.length - 1; index >= 0; index -= 1) {
      const point = cellToWorld(grid, enemy.path[index])
      if (this.hasClearLine(enemy.container, point, enemy.definition.Radius, blocked, allowedGoal)) return point
    }
    return enemy.path.length > 0 ? cellToWorld(grid, enemy.path[0]) : target
  }

  private hasClearLine(from: { x: number; y: number }, to: { x: number; y: number }, radius: number, blocked: ReadonlySet<string>, allowedCell?: string): boolean {
    const length = distance(from, to)
    const samples = Math.max(1, Math.ceil(length / (this.level.Grid.CellSize / battleBalance.enemyMovement.pathSamplesPerCell)))
    for (let index = 1; index <= samples; index += 1) {
      const ratio = index / samples
      const x = Phaser.Math.Linear(from.x, to.x, ratio)
      const y = Phaser.Math.Linear(from.y, to.y, ratio)
      if (!this.isWalkablePosition(x, y, radius, blocked, allowedCell)) return false
    }
    return true
  }

  private isWalkablePosition(x: number, y: number, radius: number, blocked: ReadonlySet<string> = this.blockedCellKeys(), allowedCell?: string): boolean {
    const grid = this.level.Grid
    const minX = grid.OriginX + radius
    const minY = grid.OriginY + radius
    const maxX = grid.OriginX + grid.Columns * grid.CellSize - radius
    const maxY = grid.OriginY + grid.Rows * grid.CellSize - radius
    if (x < minX || x > maxX || y < minY || y > maxY) return false
    const half = grid.CellSize / 2 + radius
    for (const key of blocked) {
      if (key === allowedCell) continue
      const [Col, Row] = key.split(',').map(Number)
      const center = cellToWorld(grid, { Col, Row })
      if (Math.abs(x - center.x) < half && Math.abs(y - center.y) < half) return false
    }
    return true
  }

  private moveEnemy(enemy: EnemyRuntime, destination: { x: number; y: number }, maxStep: number, activeEnemies: EnemyRuntime[]): void {
    const navigationDistance = distance(enemy.container, destination)
    if (navigationDistance <= 0.01 || maxStep <= 0) return
    const desiredX = (destination.x - enemy.container.x) / navigationDistance
    const desiredY = (destination.y - enemy.container.y) / navigationDistance
    let separationX = 0
    let separationY = 0
    for (const other of activeEnemies) {
      if (other === enemy) continue
      const dx = enemy.container.x - other.container.x
      const dy = enemy.container.y - other.container.y
      const currentDistance = Math.hypot(dx, dy)
      const desiredDistance = (enemy.definition.Radius + other.definition.Radius) * battleBalance.enemyMovement.separationRadiusScale + battleBalance.enemyMovement.separationPadding
      if (currentDistance >= desiredDistance) continue
      const angle = currentDistance > 0.01 ? Math.atan2(dy, dx) : enemy.motionPhase - other.motionPhase
      const strength = (desiredDistance - currentDistance) / desiredDistance
      separationX += Math.cos(angle) * strength
      separationY += Math.sin(angle) * strength
    }
    let directionX = desiredX + separationX * battleBalance.enemyMovement.separationStrength
    let directionY = desiredY + separationY * battleBalance.enemyMovement.separationStrength
    const directionLength = Math.hypot(directionX, directionY) || 1
    directionX /= directionLength
    directionY /= directionLength
    const step = Math.min(navigationDistance, maxStep)
    const blocked = this.blockedCellKeys()
    const move = (dx: number, dy: number): boolean => {
      const nextX = enemy.container.x + dx
      const nextY = enemy.container.y + dy
      if (!this.isWalkablePosition(nextX, nextY, enemy.definition.Radius, blocked)) return false
      enemy.container.setPosition(nextX, nextY)
      return true
    }
    if (!move(directionX * step, directionY * step) && !move(desiredX * step, desiredY * step)) {
      if (!move(desiredX * step, 0)) move(0, desiredY * step)
    }
    this.animateEnemyMovement(enemy)
  }

  private resolveEnemyOverlaps(activeEnemies: EnemyRuntime[]): void {
    for (let pass = 0; pass < battleBalance.enemyMovement.collisionSolvePasses; pass += 1) {
      for (let left = 0; left < activeEnemies.length; left += 1) {
        for (let right = left + 1; right < activeEnemies.length; right += 1) {
          const a = activeEnemies[left]
          const b = activeEnemies[right]
          if (!a.active || !b.active) continue
          let dx = b.container.x - a.container.x
          let dy = b.container.y - a.container.y
          let currentDistance = Math.hypot(dx, dy)
          const minimumDistance = (a.definition.Radius + b.definition.Radius) * battleBalance.enemyMovement.separationRadiusScale + battleBalance.enemyMovement.separationPadding
          if (currentDistance >= minimumDistance) continue
          if (currentDistance < 0.01) {
            const angle = a.motionPhase - b.motionPhase || 0.5
            dx = Math.cos(angle)
            dy = Math.sin(angle)
            currentDistance = 1
          }
          const overlap = minimumDistance - currentDistance
          const normalX = dx / currentDistance
          const normalY = dy / currentDistance
          const aHalf = { x: a.container.x - normalX * overlap / 2, y: a.container.y - normalY * overlap / 2 }
          const bHalf = { x: b.container.x + normalX * overlap / 2, y: b.container.y + normalY * overlap / 2 }
          const canMoveA = this.isWalkablePosition(aHalf.x, aHalf.y, a.definition.Radius)
          const canMoveB = this.isWalkablePosition(bHalf.x, bHalf.y, b.definition.Radius)
          if (canMoveA && canMoveB) {
            a.container.setPosition(aHalf.x, aHalf.y)
            b.container.setPosition(bHalf.x, bHalf.y)
          } else if (canMoveA) {
            const aFull = { x: a.container.x - normalX * overlap, y: a.container.y - normalY * overlap }
            if (this.isWalkablePosition(aFull.x, aFull.y, a.definition.Radius)) a.container.setPosition(aFull.x, aFull.y)
          } else if (canMoveB) {
            const bFull = { x: b.container.x + normalX * overlap, y: b.container.y + normalY * overlap }
            if (this.isWalkablePosition(bFull.x, bFull.y, b.definition.Radius)) b.container.setPosition(bFull.x, bFull.y)
          }
        }
      }
    }
  }

  private blockedCellKeys(): Set<string> {
    return new Set(this.level.Grid.TerrainBlockedCells.map(cellKey))
  }

  private findTarget(enemy: EnemyRuntime): RuntimeTarget | null {
    const attracted = this.buildings.filter((building) => building.active && building.stats.AttractionRange > 0 && distance(enemy.container, building) <= building.stats.AttractionRange)
    if (attracted.length > 0) return this.nearestRuntimeTarget(enemy, attracted)
    const encountered: RuntimeTarget[] = [...this.buildings.filter((item) => item.active), ...this.friendlies.filter((item) => item.active)]
      .filter((target) => distance(enemy.container, target) <= enemy.definition.AttackRange + target.radius + battleBalance.enemyMovement.nearbyTargetPadding)
    return encountered.length > 0 ? this.nearestRuntimeTarget(enemy, encountered) : this.castleTarget()
  }

  private nearestRuntimeTarget(enemy: EnemyRuntime, candidates: RuntimeTarget[]): RuntimeTarget | null {
    return candidates.reduce<RuntimeTarget | null>((best, candidate) => !best || distance(enemy.container, candidate) < distance(enemy.container, best) ? candidate : best, null)
  }

  private castleTarget(): RuntimeTarget {
    return { kind: 'castle', x: CASTLE_X, y: CASTLE_Y, health: this.castleHealth, maxHealth: this.level.CastleMaxHealth, radius: 55, active: this.castleHealth > 0 }
  }

  private damageTarget(target: RuntimeTarget, damage: number, source: EnemyRuntime): void {
    if (target.kind === 'castle') {
      this.castleHealth = Math.max(0, this.castleHealth - damage)
      this.cameras.main.shake(70, 0.002)
      this.tweens.add({ targets: this.castleBody, scaleX: 0.94, scaleY: 0.94, duration: 65, yoyo: true, ease: 'Quad.Out' })
      return
    }
    target.health = Math.max(0, target.health - damage)
    if (target.kind === 'building') {
      const building = target as BuildingRuntime
      if ((source.definition.TargetBuildingAttackIntervalMultiplier ?? 1) > 1) {
        building.attackIntervalMultiplier = source.definition.TargetBuildingAttackIntervalMultiplier ?? 1
        building.debuffUntil = this.elapsed + (source.definition.TargetBuildingAttackIntervalDebuffSeconds ?? 0)
      }
      if (building.health <= 0) this.destroyBuilding(building, false)
    } else if (target.health <= 0) this.releaseFriendly(target as FriendlyRuntime)
  }

  private updateBuildings(delta: number): void {
    this.buildings.filter((building) => building.active).forEach((building) => {
      building.healthBar.setScale(Math.max(0, building.health / building.maxHealth), 1)
      if (building.definition.AttackMode === 'Blocker') return
      building.attackCooldown -= delta
      if (this.elapsed >= building.debuffUntil) building.attackIntervalMultiplier = 1
      if (building.stats.SelfHealPerSecond > 0) building.health = Math.min(building.maxHealth, building.health + building.stats.SelfHealPerSecond * delta)
      if (building.definition.AttackMode === 'SpawnFriendlyUnit') {
        if (building.attackCooldown > 0) return
        const owned = this.friendlies.filter((item) => item.active && item.ownerId === building.instanceId).length
        if (owned < (building.definition.MaxSpawnedFriendlyUnits ?? 1)) {
          this.spawnFriendly(building)
          this.animateBuildingAttack(building)
        }
        building.attackCooldown = building.stats.AttackInterval * building.attackIntervalMultiplier
        return
      }
      const target = this.nearestEnemy(building.x, building.y, building.stats.AttackRange)
      if (!target) return
      const aimed = !building.definition.RotatesToTarget || this.aimBuildingAt(building, target, delta)
      if (building.attackCooldown > 0 || !aimed) return
      if (building.definition.AttackMode === 'InstantDamage') this.damageEnemy(target, building.stats.AttackDamage, building.statusEffects)
      else if (building.definition.AttackMode === 'Trap') this.damageEnemiesInRadius(building.x, building.y, building.stats.AreaDamageRadius, building.stats.AttackDamage, building.statusEffects)
      else if (!this.spawnProjectile(building, target)) {
        this.enterConfigurationError('投射物对象池达到上限，无法继续攻击。')
        return
      }
      this.animateBuildingAttack(building, target)
      building.attackCooldown = (building.stats.AttackInterval + (building.definition.AttackMode === 'Trap' ? building.stats.TrapTriggerDelay : 0)) * building.attackIntervalMultiplier
    })
  }

  private nearestEnemy(x: number, y: number, maxRange: number): EnemyRuntime | null {
    return this.enemies.filter((enemy) => enemy.active && Math.hypot(enemy.container.x - x, enemy.container.y - y) <= maxRange)
      .reduce<EnemyRuntime | null>((best, enemy) => !best || Math.hypot(enemy.container.x - x, enemy.container.y - y) < Math.hypot(best.container.x - x, best.container.y - y) ? enemy : best, null)
  }

  private damageEnemy(enemy: EnemyRuntime, damage: number, effects: StatusEffect[] = []): void {
    if (!enemy.active) return
    enemy.health -= damage
    effects.forEach((effect) => {
      if (effect.EffectType === 'Slow') {
        enemy.slowUntil = Math.max(enemy.slowUntil, this.elapsed + effect.DurationSeconds)
        enemy.slowMultiplier = Math.min(enemy.slowMultiplier, Phaser.Math.Clamp(effect.Magnitude, 0.1, 1))
      } else enemy.stunUntil = Math.max(enemy.stunUntil, this.elapsed + effect.DurationSeconds)
    })
    if (enemy.health <= 0) this.killEnemy(enemy)
  }

  private damageEnemiesInRadius(x: number, y: number, radius: number, damage: number, effects: StatusEffect[]): void {
    this.enemies.filter((enemy) => enemy.active && Math.hypot(enemy.container.x - x, enemy.container.y - y) <= radius).forEach((enemy) => this.damageEnemy(enemy, damage, effects))
    const burst = this.add.circle(x, y, 12, 0xffd76c, 0.55).setDepth(16)
    this.tweens.add({ targets: burst, radius, alpha: 0, duration: 260, onComplete: () => burst.destroy() })
  }

  private killEnemy(enemy: EnemyRuntime): void {
    enemy.active = false
    enemy.container.setVisible(false)
    this.aliveEnemyWeight = Math.max(0, this.aliveEnemyWeight - enemy.progressWeight)
    if (this.random.next() <= enemy.definition.CurrencyDropChance) this.currency += enemy.definition.CurrencyDrop
  }

  private spawnProjectile(building: BuildingRuntime, target: EnemyRuntime): boolean {
    let projectile = this.projectiles.find((item) => !item.active)
    if (!projectile && this.projectiles.length < MAX_PROJECTILES) {
      const body = this.add.circle(0, 0, 7, 0xffe36e).setStrokeStyle(2, 0x6e4a25).setDepth(25).setVisible(false)
      projectile = { active: false, body, target: null, damage: 0, speed: 0, areaRadius: 0, effects: [] }
      this.projectiles.push(projectile)
    }
    if (!projectile) return false
    projectile.active = true
    const dist = Math.max(1, distance(building, target.container))
    const directionX = (target.container.x - building.x) / dist
    const directionY = (target.container.y - building.y) / dist
    projectile.body.setPosition(building.x + directionX * 28, building.y + directionY * 28).setVisible(true)
    projectile.target = target
    projectile.damage = building.stats.AttackDamage
    projectile.speed = building.stats.ProjectileSpeed
    projectile.areaRadius = building.stats.AreaDamageRadius
    projectile.effects = [...building.statusEffects]
    projectile.body.setFillStyle(building.definition.Color)
    return true
  }

  private updateProjectiles(delta: number): void {
    this.projectiles.filter((projectile) => projectile.active).forEach((projectile) => {
      const target = projectile.target
      if (!target?.active) { this.releaseProjectile(projectile); return }
      const dist = distance(projectile.body, target.container)
      const step = projectile.speed * delta
      if (dist <= step + target.definition.Radius) {
        if (projectile.areaRadius > 0) this.damageEnemiesInRadius(target.container.x, target.container.y, projectile.areaRadius, projectile.damage, projectile.effects)
        else this.damageEnemy(target, projectile.damage, projectile.effects)
        this.releaseProjectile(projectile)
        return
      }
      projectile.body.x += (target.container.x - projectile.body.x) / dist * step
      projectile.body.y += (target.container.y - projectile.body.y) / dist * step
    })
  }

  private releaseProjectile(projectile: ProjectileRuntime): void {
    projectile.active = false
    projectile.target = null
    projectile.body.setVisible(false)
  }

  private spawnFriendly(building: BuildingRuntime): void {
    const definition = byId(gameData.friendlyUnits, building.definition.SpawnedFriendlyUnitId ?? '', (item) => item.FriendlyUnitId)
    if (!definition) { this.enterConfigurationError('士兵塔引用的友方单位配置不存在。'); return }
    let unit = this.friendlies.find((item) => !item.active)
    if (!unit && this.friendlies.length < MAX_FRIENDLIES) {
      const shadow = this.add.ellipse(0, 9, 24, 10, 0x2a2119, 0.18)
      const icon = this.add.image(0, -4, unitTextureKey('ToySoldier')).setDisplaySize(44, 44)
      const healthBack = this.add.rectangle(0, -29, 28, 4, 0x44352d)
      const healthBar = this.add.rectangle(0, -29, 28, 4, 0x5db36b).setOrigin(0.5)
      const container = this.add.container(0, 0, [shadow, icon, healthBack, healthBar]).setDepth(18).setVisible(false)
      unit = {
        active: false, kind: 'friendly', x: 0, y: 0, health: 0, maxHealth: 0, radius: 10,
        container, icon, healthBar, definition, ownerId: 0, homeX: 0, homeY: 0, attackCooldown: 0,
        motionPhase: this.random.next() * Math.PI * 2, attackAnimationUntil: 0,
      }
      this.friendlies.push(unit)
    }
    if (!unit) { this.enterConfigurationError('友方单位对象池达到上限。'); return }
    const angle = this.random.next() * Math.PI * 2
    const radius = building.definition.FriendlyUnitSpawnRadius ?? 35
    const x = building.x + Math.cos(angle) * radius
    const y = building.y + Math.sin(angle) * radius
    Object.assign(unit, { active: true, definition, ownerId: building.instanceId, health: definition.MaxHealth, maxHealth: definition.MaxHealth, homeX: x, homeY: y, x, y, attackCooldown: 0, attackAnimationUntil: 0 })
    unit.icon.setPosition(0, -4).setAngle(0)
    unit.container.setPosition(x, y).setScale(0.35).setVisible(true)
    this.tweens.add({ targets: unit.container, scaleX: 1, scaleY: 1, duration: 220, ease: 'Back.Out' })
  }

  private updateFriendlies(delta: number): void {
    this.friendlies.filter((unit) => unit.active).forEach((unit) => {
      unit.x = unit.container.x
      unit.y = unit.container.y
      unit.attackCooldown -= delta
      const target = this.nearestEnemy(unit.x, unit.y, unit.definition.AggroRange)
      const destination = target?.container ?? { x: unit.homeX, y: unit.homeY }
      const dist = distance(unit, destination)
      if (target && dist <= unit.definition.AttackRange + target.definition.Radius) {
        if (unit.attackCooldown <= 0) {
          this.animateFriendlyAttack(unit, target)
          this.damageEnemy(target, unit.definition.AttackDamage, unit.definition.AttackStatusEffects ?? [])
          unit.attackCooldown = unit.definition.AttackInterval
        }
        if (this.elapsed >= unit.attackAnimationUntil) unit.icon.setPosition(0, -4).setAngle(0)
      } else if (dist > 4 && Math.hypot(destination.x - unit.homeX, destination.y - unit.homeY) <= unit.definition.LeashRange) {
        const step = Math.min(dist, unit.definition.MoveSpeed * delta)
        unit.container.x += (destination.x - unit.x) / dist * step
        unit.container.y += (destination.y - unit.y) / dist * step
        this.animateFriendlyMovement(unit)
      }
      unit.healthBar.setScale(Math.max(0, unit.health / unit.maxHealth), 1)
    })
  }

  private releaseFriendly(unit: FriendlyRuntime): void {
    unit.active = false
    unit.container.setVisible(false)
  }

  private checkEndConditions(): void {
    if (this.castleHealth <= 0) {
      this.endBattle('Defeat', '城堡被摧毁了。整理图纸，再试一次吧。')
      return
    }
    if (this.pendingSpawns.every((spawn) => spawn.spawned) && !this.enemies.some((enemy) => enemy.active)) {
      this.endBattle('Victory', '所有敌人都被击退了！桌面安全。')
    }
  }

  private endBattle(state: 'Victory' | 'Defeat', message: string): void {
    if (this.state !== 'Running') return
    this.state = state
    this.phase = state === 'Victory' ? 'VictoryDelay' : 'Defeat'
    this.paused = false
    this.message = message
    this.resultCountdown = state === 'Victory' ? this.level.VictoryReturnDelaySeconds : 0
    this.previewGraphics.clear()
    this.placementBuildingId = null
    this.emitSnapshot()
  }

  private enterConfigurationError(reason: string): void {
    this.state = 'ConfigurationError'
    this.phase = 'ConfigurationError'
    this.message = reason
    this.emitSnapshot()
  }

  private updateCastleBar(): void {
    this.castleHealthBar.setScale(Math.max(0, this.castleHealth / this.level.CastleMaxHealth), 1)
  }

  private createBuildingVisual(definition: BuildingDefinition): { container: Phaser.GameObjects.Container; icon: Phaser.GameObjects.Image; healthBar: Phaser.GameObjects.Rectangle } {
    const shadow = this.add.ellipse(0, 18, 58, 24, 0x2d2319, 0.22)
    const isBlocker = definition.AttackMode === 'Blocker'
    const iconSize = isBlocker ? 78 : 74
    const icon = this.add.image(0, -5, unitTextureKey(definition.BuildingId as UnitIconId)).setDisplaySize(iconSize, iconSize)
    const healthBack = this.add.rectangle(0, -43, 60, 6, 0x44352d)
    const healthBar = this.add.rectangle(0, -43, 60, 6, 0x59ad65).setOrigin(0.5)
    return { container: this.add.container(0, 0, [shadow, icon, healthBack, healthBar]).setDepth(15).setSize(78, 82), icon, healthBar }
  }

  private tryBuild(x: number, y: number): boolean {
    if (!this.placementBuildingId || this.state !== 'Running') return false
    const definition = byId(gameData.buildings, this.placementBuildingId, (item) => item.BuildingId)
    if (!definition) return false
    const cell = worldToCell(this.level.Grid, x, y)
    const availability = this.canBuild(definition, cell)
    if (!availability.ok) { this.toast(availability.reason); return false }
    const snapped = cellToWorld(this.level.Grid, cell)
    this.parts = applyCosts(this.parts, definition.PartCosts)
    const visual = this.createBuildingVisual(definition)
    const container = visual.container.setPosition(snapped.x, snapped.y).setScale(0.35)
    const building: BuildingRuntime = {
      kind: 'building', instanceId: this.nextBuildingId++, active: true, x: snapped.x, y: snapped.y, cell,
      health: definition.BaseStats.MaxHealth, maxHealth: definition.BaseStats.MaxHealth, radius: 28,
      container, icon: visual.icon, healthBar: visual.healthBar, definition, stats: { ...definition.BaseStats }, level: 1, attackCooldown: 0.35,
      attackIntervalMultiplier: 1, debuffUntil: 0, statusEffects: [...(definition.AttackStatusEffects ?? [])],
      aimRotation: 0,
    }
    this.buildings.push(building)
    container.setInteractive({ useHandCursor: true })
    container.on('pointerdown', (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation()
      this.selectedBuilding = building
      this.placementBuildingId = null
      this.previewGraphics.clear()
      this.drawSelectedRange()
      this.emitSnapshot()
    })
    this.tweens.add({ targets: container, scaleX: 1, scaleY: 1, duration: 240, ease: 'Back.Out' })
    this.toast(`${definition.DisplayName} 已搭建。`)
    this.selectedBuilding = building
    this.drawSelectedRange()
    this.emitSnapshot()
    return true
  }

  private canBuild(definition: BuildingDefinition, cell: GridCell): { ok: boolean; reason: string } {
    if (!definition.AlwaysAvailable && (!definition.RequiredDiagramId || !this.loadout.SelectedDiagramIds.includes(definition.RequiredDiagramId))) return { ok: false, reason: '战前没有携带对应图纸。' }
    if (this.buildingCapacity > 0 && this.buildings.filter((item) => item.active).length >= this.buildingCapacity) return { ok: false, reason: '可搭建建筑数量已达上限。' }
    if (!hasCosts(this.parts, definition.PartCosts)) return { ok: false, reason: '本局零件不足。先打开玩具盒吧。' }
    if (!isCellInside(this.level.Grid, cell)) return { ok: false, reason: '这个格子在战场外。' }
    if (cellKey(cell) === cellKey(this.level.Grid.CastleCell)) return { ok: false, reason: '金色城堡格禁止建造。' }
    if (this.level.Grid.SpawnCells.some((spawn) => cellKey(spawn) === cellKey(cell))) return { ok: false, reason: '红色敌人入口格必须保持畅通。' }
    if (this.level.Grid.TerrainBlockedCells.some((blocked) => cellKey(blocked) === cellKey(cell))) return { ok: false, reason: '灰紫色固定地形格不能建造。' }
    if (this.buildings.some((building) => building.active && cellKey(building.cell) === cellKey(cell))) return { ok: false, reason: '这个格子已经被占用。' }
    return { ok: true, reason: '' }
  }

  private destroyBuilding(building: BuildingRuntime, refund: boolean): void {
    if (!building.active) return
    building.active = false
    building.container.destroy()
    this.friendlies.filter((unit) => unit.active && unit.ownerId === building.instanceId).forEach((unit) => this.releaseFriendly(unit))
    if (refund) this.parts = applyCosts(this.parts, building.definition.PartCosts, 1)
    if (this.selectedBuilding === building) this.selectedBuilding = null
    this.drawSelectedRange()
  }

  private drawPlacementPreview(x: number, y: number): void {
    this.previewGraphics.clear()
    if (!this.placementBuildingId || this.state !== 'Running') return
    const definition = byId(gameData.buildings, this.placementBuildingId, (item) => item.BuildingId)
    if (!definition) return
    const cell = worldToCell(this.level.Grid, x, y)
    if (!isCellInside(this.level.Grid, cell)) return
    const center = cellToWorld(this.level.Grid, cell)
    const valid = this.canBuild(definition, cell).ok
    const color = valid ? 0x4aa967 : 0xcf5047
    if (definition.BaseStats.AttackRange > 0) {
      this.previewGraphics.fillStyle(color, 0.1).fillCircle(center.x, center.y, definition.BaseStats.AttackRange)
      this.previewGraphics.lineStyle(3, color, 0.72).strokeCircle(center.x, center.y, definition.BaseStats.AttackRange)
    }
    const size = this.level.Grid.CellSize - 8
    this.previewGraphics.fillStyle(color, 0.26).fillRoundedRect(center.x - size / 2, center.y - size / 2, size, size, 12)
    this.previewGraphics.lineStyle(5, color, 1).strokeRoundedRect(center.x - size / 2, center.y - size / 2, size, size, 12)
    this.previewGraphics.fillStyle(definition.Color, 0.82).fillRoundedRect(center.x - 23, center.y - 30, 46, 60, 10)
  }

  private drawSelectedRange(): void {
    this.selectedRangeGraphics.clear()
    if (!this.selectedBuilding?.active) return
    const building = this.selectedBuilding
    const range = Math.max(building.stats.AttackRange, building.stats.AreaDamageRadius)
    this.selectedRangeGraphics.fillStyle(0x4da7d4, 0.08).fillCircle(building.x, building.y, range)
    this.selectedRangeGraphics.lineStyle(2, 0x4da7d4, 0.55).strokeCircle(building.x, building.y, range)
  }

  private animateEnemyMovement(enemy: EnemyRuntime): void {
    if (this.elapsed < enemy.attackAnimationUntil) return
    const stride = Math.sin(this.elapsed * 10 + enemy.motionPhase)
    enemy.icon.setY(-Math.abs(stride) * 2).setAngle(stride * 4)
  }

  private animateEnemyAttack(enemy: EnemyRuntime, target: RuntimeTarget): void {
    enemy.attackAnimationUntil = this.elapsed + 0.22
    this.tweens.killTweensOf(enemy.icon)
    const dist = Math.max(1, distance(enemy.container, target))
    const x = (target.x - enemy.container.x) / dist * 10
    const y = (target.y - enemy.container.y) / dist * 10
    enemy.icon.setPosition(-x * 0.25, -y * 0.25).setAngle(x * 0.35)
    this.tweens.add({
      targets: enemy.icon, x, y, angle: -x * 0.45, duration: 90, ease: 'Quad.In', yoyo: true,
      onComplete: () => enemy.icon.setPosition(0, 0).setAngle(0),
    })
    const hit = this.add.circle(target.x, target.y, 6, 0xffa247, 0.65).setDepth(28)
    this.tweens.add({ targets: hit, radius: 18, alpha: 0, duration: 180, onComplete: () => hit.destroy() })
  }

  private animateBuildingAttack(building: BuildingRuntime, target?: EnemyRuntime): void {
    this.tweens.killTweensOf(building.icon)
    const trap = building.definition.AttackMode === 'Trap'
    const dist = target ? Math.max(1, distance(building, target.container)) : 1
    const directionX = target ? (target.container.x - building.x) / dist : 0
    const directionY = target ? (target.container.y - building.y) / dist : -1
    building.icon.setPosition(0, -5).setAlpha(1)
    this.tweens.add({
      targets: building.icon,
      x: trap ? 0 : -directionX * 5,
      y: trap ? -9 : -5 - directionY * 5,
      alpha: trap ? 0.72 : 1,
      duration: trap ? 130 : 80,
      ease: 'Quad.Out',
      yoyo: true,
      onComplete: () => building.icon.setPosition(0, -5).setAlpha(1),
    })
    if (!trap && target) {
      const flash = this.add.circle(building.x + directionX * 30, building.y + directionY * 30, 5, 0xffdf73, 0.8).setDepth(28)
      this.tweens.add({ targets: flash, radius: 15, alpha: 0, duration: 140, onComplete: () => flash.destroy() })
    }
  }

  private aimBuildingAt(building: BuildingRuntime, target: EnemyRuntime, delta: number): boolean {
    const desired = Math.atan2(target.container.y - building.y, target.container.x - building.x) + Math.PI / 2
    const difference = Phaser.Math.Angle.Wrap(desired - building.aimRotation)
    const maxStep = Phaser.Math.DegToRad(battleBalance.combatVisuals.towerAimDegreesPerSecond) * delta
    building.aimRotation = Phaser.Math.Angle.Wrap(building.aimRotation + Phaser.Math.Clamp(difference, -maxStep, maxStep))
    building.icon.setRotation(building.aimRotation)
    return Math.abs(difference) <= Phaser.Math.DegToRad(10)
  }

  private animateFriendlyMovement(unit: FriendlyRuntime): void {
    if (this.elapsed < unit.attackAnimationUntil) return
    const stride = Math.sin(this.elapsed * 13 + unit.motionPhase)
    unit.icon.setY(-4 - Math.abs(stride) * 2).setAngle(stride * 5)
  }

  private animateFriendlyAttack(unit: FriendlyRuntime, target: EnemyRuntime): void {
    unit.attackAnimationUntil = this.elapsed + 0.2
    this.tweens.killTweensOf(unit.icon)
    const dist = Math.max(1, distance(unit.container, target.container))
    const x = (target.container.x - unit.container.x) / dist * 8
    const y = -4 + (target.container.y - unit.container.y) / dist * 8
    unit.icon.setPosition(0, -4).setAngle(-10)
    this.tweens.add({
      targets: unit.icon, x, y, angle: 12, duration: 85, ease: 'Quad.In', yoyo: true,
      onComplete: () => unit.icon.setPosition(0, -4).setAngle(0),
    })
  }

  private availableBuildings(): BuildingDefinition[] {
    return gameData.buildings.filter((building) => building.AlwaysAvailable || (!!building.RequiredDiagramId && this.loadout.SelectedDiagramIds.includes(building.RequiredDiagramId)))
  }

  private drawRoutes(): void {
    if (!this.routeGraphics) return
    this.routeGraphics.clear()
  }

  selectPlacement(buildingId: Id): void {
    const definition = this.availableBuildings().find((building) => building.BuildingId === buildingId)
    if (!definition) { this.toast('战前没有携带这张建筑图纸。'); return }
    this.placementBuildingId = buildingId
    this.selectedBuilding = null
    this.selectedRangeGraphics.clear()
    this.toast(`正在放置 ${definition.DisplayName}：选择格子，Esc 取消。`)
    this.emitSnapshot()
  }

  cancelPlacement(): void {
    this.placementBuildingId = null
    this.previewGraphics?.clear()
    this.emitSnapshot()
  }

  buildAtClient(clientX: number, clientY: number): boolean {
    const rect = this.game.canvas.getBoundingClientRect()
    const screenX = (clientX - rect.left) * (this.scale.gameSize.width / rect.width)
    const screenY = (clientY - rect.top) * (this.scale.gameSize.height / rect.height)
    const point = this.cameras.main.getWorldPoint(screenX, screenY)
    return this.tryBuild(point.x, point.y)
  }

  togglePause(): void {
    if (this.state !== 'Running') return
    this.paused = !this.paused
    this.toast(this.paused ? '战斗已暂停。' : '继续战斗！')
    this.emitSnapshot()
  }

  toggleSpeed(): void {
    if (this.state !== 'Running') return
    this.timeScale = this.timeScale === 1 ? 2 : 1
    this.toast(`战斗速度 ${this.timeScale}×`)
    this.emitSnapshot()
  }

  buyToyBox(toyBoxId: Id): void {
    const box = byId(gameData.toyBoxRewards, toyBoxId, (item) => item.ToyBoxId)
    if (!box) { this.toast('这个玩具盒不在本关商店中。'); return }
    if (this.currency < box.PurchaseCost) { this.toast('金币不足。'); return }
    this.currency -= box.PurchaseCost
    this.toyBoxes[toyBoxId] = (this.toyBoxes[toyBoxId] ?? 0) + 1
    this.toast(`购买了 ${box.DisplayName}。`)
    this.emitSnapshot()
  }

  openToyBox(toyBoxId: Id): void {
    const box = byId(gameData.toyBoxRewards, toyBoxId, (item) => item.ToyBoxId)
    if (!box || (this.toyBoxes[toyBoxId] ?? 0) <= 0) { this.toast('没有可打开的玩具盒。'); return }
    this.toyBoxes[toyBoxId] -= 1
    const rewards: Counts = {}
    for (let i = 0; i < box.RollCount; i += 1) {
      const reward = weightedReward(box.RewardEntries, this.random.next)
      if (!reward) continue
      rewards[reward.PartId] = (rewards[reward.PartId] ?? 0) + reward.Count
      this.parts[reward.PartId] = (this.parts[reward.PartId] ?? 0) + reward.Count
    }
    const text = Object.entries(rewards).map(([id, count]) => `${byId(gameData.parts, id, (item) => item.PartId)?.DisplayName ?? id}×${count}`).join('、')
    this.toast(`咔嗒！开出了 ${text || '一团空气'}。`)
    this.emitSnapshot()
  }

  buyBuildingCapacity(): void {
    if (this.currency < this.level.BuildingCapacityPurchaseCost) { this.toast('金币不足。'); return }
    this.currency -= this.level.BuildingCapacityPurchaseCost
    this.buildingCapacity += 1
    this.toast(`建筑上限提升到 ${this.buildingCapacity}。`)
    this.emitSnapshot()
  }

  buyBuildingLevelCap(): void {
    if (this.currency < this.level.BuildingLevelCapPurchaseCost) { this.toast('金币不足。'); return }
    this.currency -= this.level.BuildingLevelCapPurchaseCost
    this.buildingLevelCap += 1
    this.toast(`建筑等级上限提升到 ${this.buildingLevelCap}。`)
    this.emitSnapshot()
  }

  upgradeSelected(partId: Id): void {
    const building = this.selectedBuilding
    if (!building?.active) return
    if (building.level >= this.buildingLevelCap) { this.toast('已达到当前建筑等级上限。'); return }
    const option = building.definition.UpgradeOptions.find((item) => item.PartId === partId)
    if (!option) return
    if ((this.parts[partId] ?? 0) < option.PartCost) { this.toast('升级零件不足。'); return }
    this.parts[partId] -= option.PartCost
    const oldMax = building.stats.MaxHealth
    building.stats = applyModifiers(building.stats, option.Modifiers)
    building.maxHealth = building.stats.MaxHealth
    building.health = Math.min(building.maxHealth, building.health + Math.max(0, building.stats.MaxHealth - oldMax))
    building.statusEffects.push(...(option.AddedStatusEffects ?? []))
    building.level += 1
    this.drawSelectedRange()
    this.toast(`${building.definition.DisplayName} 升到 Lv.${building.level}。`)
    this.emitSnapshot()
  }

  sellSelected(): void {
    if (!this.selectedBuilding?.active) return
    const name = this.selectedBuilding.definition.DisplayName
    this.destroyBuilding(this.selectedBuilding, true)
    this.toast(`拆除了 ${name}，返还建造零件。`)
    this.emitSnapshot()
  }

  private toast(message: string): void {
    this.message = message
    this.messageUntil = this.elapsed + 3
  }

  private emitSnapshot(): void {
    const selected = this.selectedBuilding?.active ? this.selectedBuilding : null
    this.callbacks.onSnapshot({
      State: this.state,
      Phase: this.phase,
      Progress: progressFromWeights(this.unspawnedWeight, this.aliveEnemyWeight, this.totalEnemyWeight),
      CurrentWave: this.currentWave,
      TotalWaves: this.waveRuntimes.length,
      PhaseRemainingSeconds: this.phaseRemaining,
      CastleHealth: this.castleHealth,
      CastleMaxHealth: this.level.CastleMaxHealth,
      Currency: this.currency,
      Parts: { ...this.parts },
      ToyBoxes: { ...this.toyBoxes },
      BuildingCount: this.buildings.filter((item) => item.active).length,
      BuildingCapacity: this.buildingCapacity,
      BuildingCapacityPurchaseCost: this.level.BuildingCapacityPurchaseCost,
      BuildingLevelCap: this.buildingLevelCap,
      BuildingLevelCapPurchaseCost: this.level.BuildingLevelCapPurchaseCost,
      SelectedBuilding: selected ? {
        InstanceId: selected.instanceId,
        BuildingId: selected.definition.BuildingId,
        DisplayName: selected.definition.DisplayName,
        Description: selected.definition.Description,
        Level: selected.level,
        Health: selected.health,
        MaxHealth: selected.maxHealth,
        AttackDamage: selected.stats.AttackDamage,
        AttackRange: selected.stats.AttackRange,
        AttackInterval: selected.stats.AttackInterval * selected.attackIntervalMultiplier,
        UpgradeOptions: selected.definition.UpgradeOptions,
      } : null,
      PlacementBuildingId: this.placementBuildingId,
      Paused: this.paused,
      TimeScale: this.timeScale,
      Message: this.message,
      ResultCountdown: this.resultCountdown,
    })
  }
}

export class BattleEngine {
  private readonly game: Phaser.Game
  private readonly scene: BattleScene

  constructor(parent: HTMLElement, levelId: Id, loadout: BattleLoadout, onSnapshot: (snapshot: BattleSnapshot) => void, onAutoReturn: () => void) {
    const level = byId(gameData.levels, levelId, (item) => item.LevelId)
    if (!level) throw new Error(`找不到关卡：${levelId}`)
    this.scene = new BattleScene(level, loadout, { onSnapshot, onAutoReturn })
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: 1280,
      height: 720,
      backgroundColor: '#8eba71',
      antialias: true,
      render: { pixelArt: false, roundPixels: false },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: this.scene,
      banner: false,
    })
  }

  destroy(): void { this.game.destroy(true) }
  selectPlacement(id: Id): void { this.scene.selectPlacement(id) }
  cancelPlacement(): void { this.scene.cancelPlacement() }
  buildAtClient(x: number, y: number): boolean { return this.scene.buildAtClient(x, y) }
  togglePause(): void { this.scene.togglePause() }
  toggleSpeed(): void { this.scene.toggleSpeed() }
  buyToyBox(id: Id): void { this.scene.buyToyBox(id) }
  openToyBox(id: Id): void { this.scene.openToyBox(id) }
  buyBuildingCapacity(): void { this.scene.buyBuildingCapacity() }
  buyBuildingLevelCap(): void { this.scene.buyBuildingLevelCap() }
  upgradeSelected(partId: Id): void { this.scene.upgradeSelected(partId) }
  sellSelected(): void { this.scene.sellSelected() }
}
