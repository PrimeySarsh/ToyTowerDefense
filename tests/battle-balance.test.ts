import { describe, expect, it } from 'vitest'
import { battleBalance, validateBattleBalance, type BattleBalanceConfig } from '../src/data/config/battleBalance'
import { gameData } from '../src/data/gameData'

describe('battle balance configuration', () => {
  it('accepts the planner-facing default JSON', () => {
    expect(validateBattleBalance()).toEqual([])
  })

  it('feeds configured building and enemy values into game data', () => {
    expect(gameData.buildings.find((item) => item.BuildingId === 'BasicTower')?.BaseStats.AttackDamage)
      .toBe(battleBalance.buildings.BasicTower.baseStats.AttackDamage)
    expect(gameData.enemies.find((item) => item.EnemyId === 'Spider')?.MoveSpeed)
      .toBe(battleBalance.enemies.Spider.MoveSpeed)
  })

  it('reports invalid combat values with readable messages', () => {
    const invalid = structuredClone(battleBalance) as BattleBalanceConfig
    invalid.combatVisuals.towerAimDegreesPerSecond = 0
    invalid.enemyMovement.separationStrength = 0
    invalid.enemyMovement.collisionSolvePasses = 0
    invalid.enemies.Caterpillar.CurrencyDropChance = 2
    expect(validateBattleBalance(invalid)).toEqual(expect.arrayContaining([
      '炮塔转向速度必须大于 0',
      '敌人分离或避障参数无效',
      '敌人 Caterpillar 的金币掉落概率必须在 0 到 1 之间',
    ]))
  })
})
