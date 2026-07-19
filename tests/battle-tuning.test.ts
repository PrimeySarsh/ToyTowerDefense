import { beforeEach, describe, expect, it } from 'vitest'
import { gameData } from '../src/data/gameData'
import { BATTLE_TUNING_STORAGE_KEY, BattleTuningService } from '../src/services/BattleTuningService'

describe('planner battle tuning', () => {
  beforeEach(() => window.localStorage.clear())

  it('applies values to game data and restores them from local storage', () => {
    const service = new BattleTuningService()
    const config = service.getConfig()
    config.level.castleMaxHealth = 725
    config.enemies.Caterpillar.MoveSpeed = 77
    expect(service.apply(config).ok).toBe(true)
    expect(gameData.levels[0].CastleMaxHealth).toBe(725)
    expect(gameData.enemies.find((item) => item.EnemyId === 'Caterpillar')?.MoveSpeed).toBe(77)
    expect(new BattleTuningService().getConfig().level.castleMaxHealth).toBe(725)
  })

  it('rejects invalid values and recovers a corrupt saved configuration', () => {
    const service = new BattleTuningService()
    const invalid = service.getConfig()
    invalid.enemyMovement.separationStrength = 0
    expect(service.apply(invalid)).toEqual({ ok: false, reason: '敌人分离或避障参数无效' })
    window.localStorage.setItem(BATTLE_TUNING_STORAGE_KEY, '{broken')
    const recovered = new BattleTuningService()
    expect(recovered.recoveredCorruptConfig).toBe(true)
    expect(window.localStorage.getItem(BATTLE_TUNING_STORAGE_KEY)).toBeNull()
  })
})
