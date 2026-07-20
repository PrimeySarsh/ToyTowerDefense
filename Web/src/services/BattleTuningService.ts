import { battleBalance, validateBattleBalance, type BattleBalanceConfig } from '../data/config/battleBalance'
import { refreshGameDataFromBattleBalance } from '../data/gameData'

export const BATTLE_TUNING_STORAGE_KEY = 'toy-tower-defense:web:battle-tuning:v1'

interface BattleTuningSave {
  Version: 1
  Config: BattleBalanceConfig
  SavedAt: number
}

const clone = <T,>(value: T): T => structuredClone(value)
const DEFAULT_BATTLE_BALANCE = clone(battleBalance)

export class BattleTuningService {
  private readonly defaults: BattleBalanceConfig
  recoveredCorruptConfig = false

  constructor(private readonly storage: Storage | null = typeof window === 'undefined' ? null : window.localStorage) {
    this.defaults = clone(DEFAULT_BATTLE_BALANCE)
    this.load()
  }

  getConfig(): BattleBalanceConfig {
    return clone(battleBalance)
  }

  getDefaults(): BattleBalanceConfig {
    return clone(this.defaults)
  }

  apply(config: BattleBalanceConfig): { ok: boolean; reason: string } {
    const errors = validateBattleBalance(config)
    if (errors.length > 0) return { ok: false, reason: errors[0] }
    Object.assign(battleBalance, clone(config))
    refreshGameDataFromBattleBalance()
    this.persist()
    return { ok: true, reason: '参数已自动应用，新开始的战斗会使用当前配置。' }
  }

  reset(): BattleBalanceConfig {
    Object.assign(battleBalance, clone(this.defaults))
    refreshGameDataFromBattleBalance()
    this.storage?.removeItem(BATTLE_TUNING_STORAGE_KEY)
    return this.getConfig()
  }

  private load(): void {
    const raw = this.storage?.getItem(BATTLE_TUNING_STORAGE_KEY)
    if (!raw) {
      Object.assign(battleBalance, clone(this.defaults))
      refreshGameDataFromBattleBalance()
      return
    }
    try {
      const saved = JSON.parse(raw) as BattleTuningSave
      if (saved.Version !== 1 || !saved.Config || validateBattleBalance(saved.Config).length > 0) throw new Error('invalid tuning save')
      Object.assign(battleBalance, clone(saved.Config))
      refreshGameDataFromBattleBalance()
    } catch {
      this.recoveredCorruptConfig = true
      this.storage?.removeItem(BATTLE_TUNING_STORAGE_KEY)
      Object.assign(battleBalance, clone(this.defaults))
      refreshGameDataFromBattleBalance()
    }
  }

  private persist(): void {
    const save: BattleTuningSave = { Version: 1, Config: this.getConfig(), SavedAt: Date.now() }
    this.storage?.setItem(BATTLE_TUNING_STORAGE_KEY, JSON.stringify(save))
  }
}
