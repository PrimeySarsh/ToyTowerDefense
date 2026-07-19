import { describe, expect, it } from 'vitest'
import { applyCosts, applyModifiers, hasCosts, progressFromWeights, weightedReward } from '../src/battle/rules'

describe('battle rules', () => {
  it('computes progress from unspawned and alive weights', () => {
    expect(progressFromWeights(40, 10, 100)).toBe(0.5)
    expect(progressFromWeights(0, 0, 100)).toBe(1)
    expect(progressFromWeights(0, 0, 0)).toBe(0)
  })

  it('applies additive, multiplicative and override modifiers safely', () => {
    const base = { MaxHealth: 50, AttackDamage: 8, AttackRange: 100, AttackInterval: 1, ProjectileSpeed: 300, AreaDamageRadius: 0, SelfHealPerSecond: 0, AttractionRange: 0, TrapTriggerDelay: 0.2 }
    const modified = applyModifiers(base, [
      { Attribute: 'AttackDamage', Operation: 'Add', Value: 4 },
      { Attribute: 'AttackInterval', Operation: 'Multiply', Value: 0.8 },
      { Attribute: 'AttackRange', Operation: 'Override', Value: 150 },
    ])
    expect(modified).toMatchObject({ AttackDamage: 12, AttackInterval: 0.8, AttackRange: 150 })
    expect(base.AttackDamage).toBe(8)
  })

  it('selects deterministic weighted rewards and quantity ranges', () => {
    const rolls = [0.76, 0.99]
    const result = weightedReward([
      { PartId: 'Gear', Weight: 3, MinQuantity: 1, MaxQuantity: 1 },
      { PartId: 'Spring', Weight: 1, MinQuantity: 1, MaxQuantity: 2 },
    ], () => rolls.shift() ?? 0)
    expect(result).toEqual({ PartId: 'Spring', Count: 2 })
  })

  it('consumes and refunds only the provided construction costs', () => {
    const inventory = { Gear: 5, Spring: 2 }
    const costs = [{ Id: 'Gear', Count: 2 }]
    expect(hasCosts(inventory, costs)).toBe(true)
    const spent = applyCosts(inventory, costs)
    expect(spent).toEqual({ Gear: 3, Spring: 2 })
    expect(applyCosts(spent, costs, 1)).toEqual(inventory)
  })
})
