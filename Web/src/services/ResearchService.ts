import { byId, gameData } from '../data/gameData'
import type { BattleLoadout, CraftQueueItem, Counts, Id, ResearchState, SaveDataV1 } from '../types/game'

export const SAVE_KEY = 'toy-tower-defense:web:v1'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const arrayToCounts = (items: Array<{ Id: string; Count: number }>): Counts => Object.fromEntries(items.map((item) => [item.Id, Math.max(0, Math.floor(item.Count))]))
const unique = (items: Id[]): Id[] => [...new Set(items)]

export function makeDefaultState(nowSeconds = Date.now() / 1000): SaveDataV1 {
  return {
    SaveVersion: 1,
    UnlockedDiagramIds: unique(gameData.config.DefaultUnlockedDiagramIds),
    UnlockedToyBoxIds: unique(gameData.config.DefaultUnlockedToyBoxIds),
    UnlockedPartIds: unique(gameData.config.DefaultUnlockedPartIds),
    PartInventory: arrayToCounts(gameData.config.DefaultStartingPartInventory),
    ToyBoxInventory: arrayToCounts(gameData.config.DefaultStartingToyBoxInventory),
    CraftingQueue: [],
    LastSavedUnixSeconds: nowSeconds,
  }
}

export function advanceCraftingQueue(queue: CraftQueueItem[], elapsedSeconds: number): CraftQueueItem[] {
  if (elapsedSeconds <= 0) return queue.map((item) => ({ ...item }))
  return queue.map((item) => {
    if (item.Completed) return { ...item }
    const remaining = Math.max(0, item.RemainingSeconds - elapsedSeconds)
    return { ...item, RemainingSeconds: remaining, Completed: remaining <= 0 }
  })
}

function isSaveData(value: unknown): value is SaveDataV1 {
  if (!value || typeof value !== 'object') return false
  const save = value as Partial<SaveDataV1>
  return save.SaveVersion === 1
    && Array.isArray(save.UnlockedDiagramIds)
    && Array.isArray(save.UnlockedToyBoxIds)
    && Array.isArray(save.UnlockedPartIds)
    && !!save.PartInventory && typeof save.PartInventory === 'object'
    && !!save.ToyBoxInventory && typeof save.ToyBoxInventory === 'object'
    && Array.isArray(save.CraftingQueue)
    && typeof save.LastSavedUnixSeconds === 'number'
}

const cloneState = (state: SaveDataV1): ResearchState => ({
  UnlockedDiagramIds: [...state.UnlockedDiagramIds],
  UnlockedToyBoxIds: [...state.UnlockedToyBoxIds],
  UnlockedPartIds: [...state.UnlockedPartIds],
  PartInventory: { ...state.PartInventory },
  ToyBoxInventory: { ...state.ToyBoxInventory },
  CraftingQueue: state.CraftingQueue.map((item) => ({ ...item })),
  LastSavedUnixSeconds: state.LastSavedUnixSeconds,
})

export class ResearchService {
  private state: SaveDataV1
  private listeners = new Set<(state: ResearchState) => void>()
  private lastTickSeconds: number
  readonly recoveredCorruptSave: boolean

  constructor(
    private readonly storage: StorageLike | null = typeof window === 'undefined' ? null : window.localStorage,
    nowSeconds = Date.now() / 1000,
  ) {
    const loaded = this.load(nowSeconds)
    this.state = loaded.state
    this.recoveredCorruptSave = loaded.recovered
    const offlineElapsed = Math.max(0, nowSeconds - this.state.LastSavedUnixSeconds)
    this.state.CraftingQueue = advanceCraftingQueue(this.state.CraftingQueue, offlineElapsed)
    this.lastTickSeconds = nowSeconds
    this.persist(nowSeconds)
  }

  private load(nowSeconds: number): { state: SaveDataV1; recovered: boolean } {
    const raw = this.storage?.getItem(SAVE_KEY)
    if (!raw) return { state: makeDefaultState(nowSeconds), recovered: false }
    try {
      const parsed: unknown = JSON.parse(raw)
      if (!isSaveData(parsed)) throw new Error('存档结构无效')
      const knownBoxes = new Set(gameData.researchToyBoxes.map((box) => box.ToyBoxId))
      const queue = parsed.CraftingQueue
        .filter((item) => item && knownBoxes.has(item.ToyBoxId) && typeof item.RemainingSeconds === 'number')
        .slice(0, gameData.config.CraftingQueueMaxSlots)
        .map((item) => ({ ...item, RemainingSeconds: Math.max(0, item.RemainingSeconds), Completed: item.Completed || item.RemainingSeconds <= 0 }))
      return {
        state: {
          ...parsed,
          UnlockedDiagramIds: unique(parsed.UnlockedDiagramIds),
          UnlockedToyBoxIds: unique(parsed.UnlockedToyBoxIds),
          UnlockedPartIds: unique(parsed.UnlockedPartIds),
          PartInventory: { ...parsed.PartInventory },
          ToyBoxInventory: { ...parsed.ToyBoxInventory },
          CraftingQueue: queue,
        },
        recovered: false,
      }
    } catch {
      this.storage?.removeItem(SAVE_KEY)
      return { state: makeDefaultState(nowSeconds), recovered: true }
    }
  }

  subscribe(listener: (state: ResearchState) => void): () => void {
    this.listeners.add(listener)
    listener(this.getState())
    return () => this.listeners.delete(listener)
  }

  getState(): ResearchState {
    return cloneState(this.state)
  }

  tick(nowSeconds = Date.now() / 1000): void {
    const elapsed = Math.max(0, nowSeconds - this.lastTickSeconds)
    this.lastTickSeconds = nowSeconds
    if (elapsed <= 0 || !this.state.CraftingQueue.some((item) => !item.Completed)) return
    const beforeCompleted = this.state.CraftingQueue.filter((item) => item.Completed).length
    this.state.CraftingQueue = advanceCraftingQueue(this.state.CraftingQueue, elapsed)
    const afterCompleted = this.state.CraftingQueue.filter((item) => item.Completed).length
    if (afterCompleted !== beforeCompleted || Math.floor(nowSeconds) !== Math.floor(nowSeconds - elapsed)) this.commit(nowSeconds)
    else this.emit()
  }

  enqueueToyBox(toyBoxId: Id, nowSeconds = Date.now() / 1000): { ok: boolean; reason: string } {
    const box = byId(gameData.researchToyBoxes, toyBoxId, (item) => item.ToyBoxId)
    if (!box) return { ok: false, reason: '找不到这个玩具盒。' }
    if (!this.state.UnlockedToyBoxIds.includes(toyBoxId)) return { ok: false, reason: '这个玩具盒还没有解锁。' }
    if (this.state.CraftingQueue.length >= gameData.config.CraftingQueueMaxSlots) return { ok: false, reason: '制作队列已经满了。' }
    const queueId = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${nowSeconds}-${Math.random()}`
    this.state.CraftingQueue.push({
      QueueId: queueId,
      ToyBoxId: box.ToyBoxId,
      ToyBoxName: box.DisplayName,
      TotalDurationSeconds: box.CraftDurationSeconds,
      RemainingSeconds: box.CraftDurationSeconds,
      Completed: false,
    })
    this.commit(nowSeconds)
    return { ok: true, reason: `${box.DisplayName} 已加入制作队列。` }
  }

  claimToyBox(queueId: string, nowSeconds = Date.now() / 1000): { ok: boolean; reason: string } {
    const index = this.state.CraftingQueue.findIndex((item) => item.QueueId === queueId)
    if (index < 0) return { ok: false, reason: '制作项已经不存在。' }
    const item = this.state.CraftingQueue[index]
    if (!item.Completed) return { ok: false, reason: '玩具盒还没有制作完成。' }
    this.state.CraftingQueue.splice(index, 1)
    this.state.ToyBoxInventory[item.ToyBoxId] = (this.state.ToyBoxInventory[item.ToyBoxId] ?? 0) + 1
    this.commit(nowSeconds)
    return { ok: true, reason: `领取了 ${item.ToyBoxName} ×1。` }
  }

  researchDiagram(diagramId: Id, nowSeconds = Date.now() / 1000): { ok: boolean; reason: string } {
    const diagram = byId(gameData.diagrams, diagramId, (item) => item.DiagramId)
    if (!diagram) return { ok: false, reason: '找不到这张图纸。' }
    if (this.state.UnlockedDiagramIds.includes(diagramId)) return { ok: false, reason: '这张图纸已经解锁。' }
    const missing = diagram.PartCosts.find((cost) => (this.state.PartInventory[cost.Id] ?? 0) < cost.Count)
    if (missing) return { ok: false, reason: `零件不足：还需要 ${missing.Id} ×${missing.Count}。` }
    diagram.PartCosts.forEach((cost) => { this.state.PartInventory[cost.Id] -= cost.Count })
    this.state.UnlockedDiagramIds.push(diagramId)
    this.commit(nowSeconds)
    return { ok: true, reason: `成功研发 ${diagram.DisplayName}。` }
  }

  canConsumeLoadout(loadout: BattleLoadout): { ok: boolean; reason: string } {
    if (loadout.SelectedDiagramIds.length < 1) return { ok: false, reason: '至少选择一张图纸。' }
    if (loadout.SelectedDiagramIds.length > 3) return { ok: false, reason: '最多携带三张图纸。' }
    if (loadout.SelectedToyBoxes.reduce((sum, item) => sum + item.Count, 0) < 1) return { ok: false, reason: '至少携带一个玩具盒。' }
    if (loadout.SelectedToyBoxes.reduce((sum, item) => sum + item.Count, 0) > 3) return { ok: false, reason: '最多携带三个玩具盒。' }
    const locked = loadout.SelectedDiagramIds.find((id) => !this.state.UnlockedDiagramIds.includes(id))
    if (locked) return { ok: false, reason: `图纸 ${locked} 尚未解锁。` }
    const missing = loadout.SelectedToyBoxes.find((item) => (this.state.ToyBoxInventory[item.Id] ?? 0) < item.Count)
    if (missing) return { ok: false, reason: `${missing.Id} 库存不足。` }
    return { ok: true, reason: '' }
  }

  consumeLoadout(loadout: BattleLoadout, nowSeconds = Date.now() / 1000): { ok: boolean; reason: string } {
    const valid = this.canConsumeLoadout(loadout)
    if (!valid.ok) return valid
    loadout.SelectedToyBoxes.forEach((item) => { this.state.ToyBoxInventory[item.Id] -= item.Count })
    this.commit(nowSeconds)
    return { ok: true, reason: '' }
  }

  reset(nowSeconds = Date.now() / 1000): void {
    this.state = makeDefaultState(nowSeconds)
    this.lastTickSeconds = nowSeconds
    this.commit(nowSeconds)
  }

  private commit(nowSeconds: number): void {
    this.persist(nowSeconds)
    this.emit()
  }

  private persist(nowSeconds: number): void {
    this.state.LastSavedUnixSeconds = nowSeconds
    this.storage?.setItem(SAVE_KEY, JSON.stringify(this.state))
  }

  private emit(): void {
    const snapshot = this.getState()
    this.listeners.forEach((listener) => listener(snapshot))
  }
}
