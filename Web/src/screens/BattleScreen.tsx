import { useEffect, useMemo, useRef, useState } from 'react'
import { byId, gameData } from '../data/gameData'
import type { BattleEngine } from '../battle/BattleEngine'
import type { BattleLoadout, BattleSnapshot, BuildingDefinition } from '../types/game'
import { ToyIcon } from '../components/ToyIcon'
import { PartChip, formatTime } from './MenuScreens'
import { hasCosts } from '../battle/rules'

const EMPTY_SNAPSHOT: BattleSnapshot = {
  State: 'Inactive', Phase: 'None', Progress: 0, CurrentWave: 0, TotalWaves: 0, PhaseRemainingSeconds: 0,
  CastleHealth: 0, CastleMaxHealth: 1, Currency: 0, Parts: {}, ToyBoxes: {}, BuildingCount: 0, BuildingCapacity: 0,
  BuildingCapacityPurchaseCost: 0, BuildingLevelCap: 1, BuildingLevelCapPurchaseCost: 0,
  SelectedBuilding: null, PlacementBuildingId: null, Paused: false, TimeScale: 1, Message: '', ResultCountdown: 0,
}

const phaseName: Record<string, string> = {
  None: '战斗初始化', Preparing: '准备时间', Buffer: '下一波即将到来', WaveActive: '敌人来袭',
  VictoryDelay: '战斗胜利', Defeat: '城堡失守', ConfigurationError: '配置错误',
}

interface BattleScreenProps {
  loadout: BattleLoadout
  onExit: () => void
}

export function BattleScreen({ loadout, onExit }: BattleScreenProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<BattleEngine | null>(null)
  const onExitRef = useRef(onExit)
  const [snapshot, setSnapshot] = useState(EMPTY_SNAPSHOT)
  const [loading, setLoading] = useState(true)
  onExitRef.current = onExit

  const buildings = useMemo(() => gameData.buildings.filter((building) => building.AlwaysAvailable || (!!building.RequiredDiagramId && loadout.SelectedDiagramIds.includes(building.RequiredDiagramId))), [loadout])

  useEffect(() => {
    let cancelled = false
    let engine: BattleEngine | null = null
    void import('../battle/BattleEngine').then(({ BattleEngine: Engine }) => {
      if (cancelled || !hostRef.current) return
      engine = new Engine(hostRef.current, gameData.config.DefaultBattleLevelId, loadout, (next) => {
        setSnapshot(next)
        setLoading(false)
      }, () => onExitRef.current())
      engineRef.current = engine
    })
    return () => {
      cancelled = true
      engine?.destroy()
      engineRef.current = null
    }
  }, [loadout])

  const attemptExit = () => {
    if (snapshot.State === 'Running' && !window.confirm('确定离开本局战斗吗？本局进度不会保存。')) return
    onExit()
  }
  const canBuild = (building: BuildingDefinition) => {
    if (snapshot.BuildingCapacity > 0 && snapshot.BuildingCount >= snapshot.BuildingCapacity) return false
    return hasCosts(snapshot.Parts, building.PartCosts)
  }
  const selectBuilding = (buildingId: string) => engineRef.current?.selectPlacement(buildingId)
  const onDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    engineRef.current?.buildAtClient(event.clientX, event.clientY)
  }

  return <main className="battle-screen">
    <div className="battle-canvas-shell" ref={hostRef} onDragOver={(event) => event.preventDefault()} onDrop={onDrop} />
    {loading && <div className="battle-loading"><span className="spinner">⚙</span><b>正在铺开玩具桌面…</b></div>}

    <header className="battle-topbar hud-panel">
      <button className="hud-icon-button" onClick={attemptExit} title="返回选关">←</button>
      <div className="castle-meter">
        <span className="castle-mini">♜</span><div><small>玩具城堡</small><div className="meter danger"><i style={{ width: `${snapshot.CastleHealth / snapshot.CastleMaxHealth * 100}%` }} /></div></div><b>{Math.ceil(snapshot.CastleHealth)} / {snapshot.CastleMaxHealth}</b>
      </div>
      <div className="wave-meter">
        <div><small>{phaseName[snapshot.Phase]}</small><b>波次 {snapshot.CurrentWave || '—'} / {snapshot.TotalWaves || '—'}</b></div>
        <div className="meter wave"><i style={{ width: `${snapshot.Progress * 100}%` }} /></div>
        <span>{snapshot.PhaseRemainingSeconds > 0 ? formatTime(snapshot.PhaseRemainingSeconds) : `${Math.floor(snapshot.Progress * 100)}%`}</span>
      </div>
      <div className="currency-pill"><span>●</span><b>{snapshot.Currency}</b><small>金币</small></div>
      <button className={`hud-icon-button ${snapshot.Paused ? 'active' : ''}`} onClick={() => engineRef.current?.togglePause()} title="空格暂停">{snapshot.Paused ? '▶' : 'Ⅱ'}</button>
      <button className="speed-button" onClick={() => engineRef.current?.toggleSpeed()} title="F 切换倍速">{snapshot.TimeScale}×</button>
    </header>

    <aside className="battle-shop hud-panel">
      <div className="hud-heading"><span className="eyebrow">FIELD SHOP</span><h2>战地商店</h2></div>
      <div className="shop-tabs-label">玩具盒</div>
      {gameData.toyBoxRewards.map((box) => <article className="shop-box" key={box.ToyBoxId}>
        <ToyIcon id={box.ToyBoxId} size={48} /><div><strong>{box.DisplayName}</strong><small>背包 ×{snapshot.ToyBoxes[box.ToyBoxId] ?? 0}</small></div>
        <div className="shop-actions"><button onClick={() => engineRef.current?.buyToyBox(box.ToyBoxId)}>买 {box.PurchaseCost}●</button><button disabled={(snapshot.ToyBoxes[box.ToyBoxId] ?? 0) <= 0} onClick={() => engineRef.current?.openToyBox(box.ToyBoxId)}>打开</button></div>
      </article>)}
      <div className="shop-tabs-label">临时扩建</div>
      <button className="shop-upgrade" onClick={() => engineRef.current?.buyBuildingCapacity()}><span>▦</span><div><b>建筑上限 +1</b><small>当前 {snapshot.BuildingCount}/{snapshot.BuildingCapacity}</small></div><strong>{snapshot.BuildingCapacityPurchaseCost}●</strong></button>
      <button className="shop-upgrade" onClick={() => engineRef.current?.buyBuildingLevelCap()}><span>★</span><div><b>等级上限 +1</b><small>当前 Lv.{snapshot.BuildingLevelCap}</small></div><strong>{snapshot.BuildingLevelCapPurchaseCost}●</strong></button>
    </aside>

    <aside className={`building-inspector hud-panel ${snapshot.SelectedBuilding ? 'visible' : ''}`}>
      {snapshot.SelectedBuilding ? <>
        <div className="inspector-title"><ToyIcon id={snapshot.SelectedBuilding.BuildingId} size={64} /><div><span className="eyebrow">SELECTED BUILDING</span><h2>{snapshot.SelectedBuilding.DisplayName}</h2><small>Lv.{snapshot.SelectedBuilding.Level} / {snapshot.BuildingLevelCap}</small></div></div>
        <p>{snapshot.SelectedBuilding.Description}</p>
        <div className="stat-grid"><span><small>生命</small><b>{Math.ceil(snapshot.SelectedBuilding.Health)}/{Math.ceil(snapshot.SelectedBuilding.MaxHealth)}</b></span><span><small>伤害</small><b>{snapshot.SelectedBuilding.AttackDamage.toFixed(1)}</b></span><span><small>范围</small><b>{Math.round(snapshot.SelectedBuilding.AttackRange)}</b></span><span><small>间隔</small><b>{snapshot.SelectedBuilding.AttackInterval.toFixed(2)}s</b></span></div>
        <div className="shop-tabs-label">零件升级</div>
        <div className="upgrade-list">{snapshot.SelectedBuilding.UpgradeOptions.map((option) => {
          const part = byId(gameData.parts, option.PartId, (item) => item.PartId)
          const enabled = snapshot.SelectedBuilding!.Level < snapshot.BuildingLevelCap && (snapshot.Parts[option.PartId] ?? 0) >= option.PartCost
          return <button disabled={!enabled} key={option.PartId} onClick={() => engineRef.current?.upgradeSelected(option.PartId)}><i style={{ background: `#${(part?.Color ?? 0).toString(16).padStart(6, '0')}` }}>{part?.Glyph}</i><span><b>{part?.DisplayName} ×{option.PartCost}</b><small>{option.Label}</small></span><em>升级</em></button>
        })}</div>
        <button className="sell-button" onClick={() => engineRef.current?.sellSelected()}>拆除并返还建造零件</button>
      </> : <div className="inspector-empty"><span>☝</span><b>点击已建建筑</b><small>查看属性、升级或拆除</small></div>}
    </aside>

    <div className="battle-inventory hud-panel">
      <span className="inventory-label">本局零件</span>{gameData.parts.slice(0, 5).map((part) => <PartChip id={part.PartId} counts={snapshot.Parts} key={part.PartId} />)}
    </div>

    <section className="tower-dock hud-panel">
      <div className="dock-handle"><span>拖到格子</span><small>建筑不会改变路线</small></div>
      {buildings.map((building, index) => {
        const enabled = canBuild(building)
        const selected = snapshot.PlacementBuildingId === building.BuildingId
        return <button key={building.BuildingId} draggable={enabled} className={`tower-card ${selected ? 'selected' : ''} ${enabled ? '' : 'disabled'}`}
          onDragStart={(event) => { event.dataTransfer.effectAllowed = 'copy'; event.dataTransfer.setData('text/plain', building.BuildingId); selectBuilding(building.BuildingId) }}
          onClick={() => selectBuilding(building.BuildingId)}>
          <span className="shortcut">{index + 1}</span><ToyIcon id={building.BuildingId} size={60} /><div><strong>{building.DisplayName}</strong><small>{building.PartCosts.map((cost) => `${byId(gameData.parts, cost.Id, (part) => part.PartId)?.DisplayName}×${cost.Count}`).join(' ')}</small></div>
        </button>
      })}
      <button className="cancel-placement" disabled={!snapshot.PlacementBuildingId} onClick={() => engineRef.current?.cancelPlacement()}>Esc<br /><small>取消</small></button>
    </section>

    {snapshot.Message && <div className="battle-toast"><span>✦</span>{snapshot.Message}</div>}
    {snapshot.Paused && snapshot.State === 'Running' && <div className="pause-ribbon"><b>战斗暂停</b><span>按空格或点击右上角继续</span></div>}
    <div className="battle-grid-legend hud-panel" aria-label="战场格子说明">
      <strong>格子说明</strong>
      <span><i className="cell-swatch buildable">✓</i>浅色格：全部建筑</span>
      <span><i className="cell-swatch terrain">▲</i>灰紫地形：绕行</span>
      <span><i className="cell-swatch spawn">↯</i>红色入口：禁建</span>
      <span><i className="cell-swatch castle">♜</i>金色城堡：禁建</span>
      <small>只有固定地形阻挡怪物 · WASD / 拖动移镜</small>
    </div>

    {snapshot.State !== 'Running' && snapshot.State !== 'Inactive' && <div className={`result-overlay ${snapshot.State.toLowerCase()}`}>
      <section className="result-card">
        <span className="result-burst" aria-hidden="true" />
        <div className="result-seal">{snapshot.State === 'Victory' ? '★' : snapshot.State === 'Defeat' ? '!' : '⚙'}</div>
        <span className="eyebrow">{snapshot.State === 'Victory' ? 'TABLE SECURED' : snapshot.State === 'Defeat' ? 'CASTLE LOST' : 'BATTLE STOPPED'}</span>
        <h1>{snapshot.State === 'Victory' ? '桌面保卫成功！' : snapshot.State === 'Defeat' ? '城堡失守' : '配置错误'}</h1>
        <p>{snapshot.Message}</p>
        {snapshot.State === 'Victory' && <small>{Math.ceil(snapshot.ResultCountdown)} 秒后自动返回选关</small>}
        <button className="button primary hero-button" onClick={onExit}>返回关卡选择</button>
      </section>
    </div>}
  </main>
}
