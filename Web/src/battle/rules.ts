import type { AttributeModifier, BuildingRuntimeStats, Counts, NameStack, RewardEntry } from '../types/game'

export function progressFromWeights(unspawnedWeight: number, aliveWeight: number, totalWeight: number): number {
  if (totalWeight <= 0) return 0
  return Math.max(0, Math.min(1, 1 - (unspawnedWeight + aliveWeight) / totalWeight))
}

export function hasCosts(inventory: Counts, costs: NameStack[]): boolean {
  return costs.every((cost) => (inventory[cost.Id] ?? 0) >= cost.Count)
}

export function applyCosts(inventory: Counts, costs: NameStack[], direction: -1 | 1 = -1): Counts {
  const next = { ...inventory }
  costs.forEach((cost) => {
    next[cost.Id] = Math.max(0, (next[cost.Id] ?? 0) + cost.Count * direction)
  })
  return next
}

export function applyModifiers(base: BuildingRuntimeStats, modifiers: AttributeModifier[]): BuildingRuntimeStats {
  const next = { ...base }
  modifiers.forEach((modifier) => {
    const key = modifier.Attribute
    if (modifier.Operation === 'Add') next[key] += modifier.Value
    if (modifier.Operation === 'Multiply') next[key] *= modifier.Value
    if (modifier.Operation === 'Override') next[key] = modifier.Value
  })
  next.MaxHealth = Math.max(1, next.MaxHealth)
  next.AttackDamage = Math.max(0, next.AttackDamage)
  next.AttackRange = Math.max(0, next.AttackRange)
  next.AttackInterval = Math.max(0.08, next.AttackInterval)
  next.ProjectileSpeed = Math.max(1, next.ProjectileSpeed)
  next.AreaDamageRadius = Math.max(0, next.AreaDamageRadius)
  next.SelfHealPerSecond = Math.max(0, next.SelfHealPerSecond)
  next.AttractionRange = Math.max(0, next.AttractionRange)
  next.TrapTriggerDelay = Math.max(0, next.TrapTriggerDelay)
  return next
}

export function weightedReward(entries: RewardEntry[], random: () => number): { PartId: string; Count: number } | null {
  const eligible = entries.filter((entry) => entry.Weight > 0)
  const total = eligible.reduce((sum, entry) => sum + entry.Weight, 0)
  if (total <= 0) return null
  let roll = random() * total
  const selected = eligible.find((entry) => {
    roll -= entry.Weight
    return roll <= 0
  }) ?? eligible[eligible.length - 1]
  const min = Math.max(0, Math.floor(selected.MinQuantity))
  const max = Math.max(min, Math.floor(selected.MaxQuantity))
  return { PartId: selected.PartId, Count: min + Math.floor(random() * (max - min + 1)) }
}
