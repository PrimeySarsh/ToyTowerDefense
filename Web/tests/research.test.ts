import { describe, expect, it, vi } from 'vitest'
import { advanceCraftingQueue, makeDefaultState, ResearchService, SAVE_KEY, type StorageLike } from '../src/services/ResearchService'

class MemoryStorage implements StorageLike {
  private values = new Map<string, string>()
  getItem(key: string) { return this.values.get(key) ?? null }
  setItem(key: string, value: string) { this.values.set(key, value) }
  removeItem(key: string) { this.values.delete(key) }
}

describe('ResearchService', () => {
  it('advances every crafting slot in parallel', () => {
    const queue = [
      { QueueId: 'a', ToyBoxId: 'BasicToyBox', ToyBoxName: '基础', TotalDurationSeconds: 20, RemainingSeconds: 12, Completed: false },
      { QueueId: 'b', ToyBoxId: 'EnergyToyBox', ToyBoxName: '能量', TotalDurationSeconds: 45, RemainingSeconds: 5, Completed: false },
    ]
    const advanced = advanceCraftingQueue(queue, 8)
    expect(advanced[0]).toMatchObject({ RemainingSeconds: 4, Completed: false })
    expect(advanced[1]).toMatchObject({ RemainingSeconds: 0, Completed: true })
    expect(queue[0].RemainingSeconds).toBe(12)
  })

  it('applies offline time and lets completed boxes be claimed', () => {
    const storage = new MemoryStorage()
    const save = makeDefaultState(100)
    save.CraftingQueue.push({ QueueId: 'offline', ToyBoxId: 'BasicToyBox', ToyBoxName: '基础玩具盒', TotalDurationSeconds: 20, RemainingSeconds: 15, Completed: false })
    storage.setItem(SAVE_KEY, JSON.stringify(save))

    const service = new ResearchService(storage, 120)
    expect(service.getState().CraftingQueue[0].Completed).toBe(true)
    expect(service.claimToyBox('offline', 121).ok).toBe(true)
    expect(service.getState().ToyBoxInventory.BasicToyBox).toBe(2)
  })

  it('enforces five crafting slots', () => {
    vi.stubGlobal('crypto', { randomUUID: vi.fn(() => `${Math.random()}`) })
    const service = new ResearchService(new MemoryStorage(), 100)
    for (let index = 0; index < 5; index += 1) expect(service.enqueueToyBox('BasicToyBox', 101 + index).ok).toBe(true)
    expect(service.enqueueToyBox('BasicToyBox', 110)).toEqual({ ok: false, reason: '制作队列已经满了。' })
    vi.unstubAllGlobals()
  })

  it('recovers a corrupt save without throwing', () => {
    const storage = new MemoryStorage()
    storage.setItem(SAVE_KEY, '{not json')
    const service = new ResearchService(storage, 100)
    expect(service.recoveredCorruptSave).toBe(true)
    expect(service.getState().UnlockedDiagramIds).toContain('BasicTower')
    expect(() => JSON.parse(storage.getItem(SAVE_KEY)!)).not.toThrow()
  })

  it('checks and consumes battle toy boxes only when battle starts', () => {
    const service = new ResearchService(new MemoryStorage(), 100)
    const loadout = { SelectedDiagramIds: ['BasicTower'], SelectedToyBoxes: [{ Id: 'BasicToyBox', Count: 1 }] }
    expect(service.canConsumeLoadout(loadout).ok).toBe(true)
    expect(service.getState().ToyBoxInventory.BasicToyBox).toBe(1)
    expect(service.consumeLoadout(loadout, 101).ok).toBe(true)
    expect(service.getState().ToyBoxInventory.BasicToyBox).toBe(0)
    expect(service.consumeLoadout(loadout, 102).ok).toBe(false)
  })
})

