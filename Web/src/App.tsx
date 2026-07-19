import { useCallback, useEffect, useRef, useState } from 'react'
import { validateGameData } from './data/gameData'
import { ResearchService } from './services/ResearchService'
import { BattleTuningService } from './services/BattleTuningService'
import type { BattleLoadout, ResearchState } from './types/game'
import {
  LevelSelectScreen,
  LoadoutScreen,
  MainMenu,
  type MenuScreen,
  ResearchScreen,
  StartScreen,
  WarehouseScreen,
} from './screens/MenuScreens'
import { BattleScreen } from './screens/BattleScreen'
import { TuningScreen } from './screens/TuningScreen'

export default function App() {
  const serviceRef = useRef<ResearchService | null>(null)
  if (!serviceRef.current) serviceRef.current = new ResearchService()
  const service = serviceRef.current
  const tuningRef = useRef<BattleTuningService | null>(null)
  if (!tuningRef.current) tuningRef.current = new BattleTuningService()
  const tuningService = tuningRef.current
  const [screen, setScreen] = useState<MenuScreen | 'battle'>('start')
  const [research, setResearch] = useState<ResearchState>(() => service.getState())
  const [loadout, setLoadout] = useState<BattleLoadout | null>(null)
  const [toast, setToast] = useState(service.recoveredCorruptSave ? '检测到损坏存档，已恢复默认进度。' : tuningService.recoveredCorruptConfig ? '检测到损坏的调试配置，已恢复默认参数。' : '')
  const configErrors = useRef(validateGameData()).current

  useEffect(() => service.subscribe(setResearch), [service])
  useEffect(() => {
    const timer = window.setInterval(() => service.tick(), 250)
    return () => window.clearInterval(timer)
  }, [service])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const returnToLevels = useCallback(() => {
    setLoadout(null)
    setScreen('levels')
  }, [])

  const startBattle = (candidate: BattleLoadout) => {
    if (configErrors.length > 0) { setToast('配置校验失败，无法启动战斗。'); return }
    const result = service.consumeLoadout(candidate)
    if (!result.ok) { setToast(result.reason); return }
    setLoadout(candidate)
    setScreen('battle')
  }

  const reset = () => {
    if (!window.confirm('确定清除本地库存、解锁和制作队列吗？')) return
    service.reset()
    setToast('本地进度已重置。')
  }

  if (configErrors.length > 0) return <main className="fatal-screen"><section className="paper-panel"><span className="fatal-icon">⚙</span><span className="eyebrow">CONFIGURATION ERROR</span><h1>玩具桌没有搭好</h1><p>Web 配置存在引用错误，战斗没有启动，也没有修改本地存档。</p><ul>{configErrors.map((error) => <li key={error}>{error}</li>)}</ul></section></main>

  return <>
    {screen === 'start' && <StartScreen onStart={() => setScreen('main')} />}
    {screen === 'main' && <MainMenu state={research} navigate={setScreen} onReset={reset} />}
    {screen === 'warehouse' && <WarehouseScreen state={research} onBack={() => setScreen('main')} />}
    {screen === 'research' && <ResearchScreen state={research} service={service} onBack={() => setScreen('main')} notify={setToast} />}
    {screen === 'tuning' && <TuningScreen service={tuningService} onBack={() => setScreen('main')} notify={setToast} />}
    {screen === 'levels' && <LevelSelectScreen onBack={() => setScreen('main')} onSelect={() => setScreen('loadout')} />}
    {screen === 'loadout' && <LoadoutScreen state={research} onBack={() => setScreen('levels')} onStart={startBattle} notify={setToast} />}
    {screen === 'battle' && loadout && <BattleScreen loadout={loadout} onExit={returnToLevels} />}
    {toast && screen !== 'battle' && <div className="global-toast"><span>✦</span>{toast}</div>}
  </>
}
