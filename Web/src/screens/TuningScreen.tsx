import { useMemo, useState, type CSSProperties } from 'react'
import type { BattleBalanceConfig } from '../data/config/battleBalance'
import type { BattleTuningService } from '../services/BattleTuningService'
import { ScreenHeader } from './MenuScreens'

type TuningTab = 'level' | 'enemies' | 'buildings' | 'movement' | 'waves'

interface TuneFieldProps {
  label: string
  hint: string
  value: number
  min: number
  max: number
  step: number
  unit?: string
  onChange: (value: number) => void
}

function TuneField({ label, hint, value, min, max, step, unit, onChange }: TuneFieldProps) {
  const commit = (raw: number) => onChange(Math.min(max, Math.max(min, Number.isFinite(raw) ? raw : min)))
  return <label className="tune-field">
    <span><b>{label}</b><small>{hint}</small></span>
    <input aria-label={`${label}滑杆`} type="range" min={min} max={max} step={step} value={value} onChange={(event) => commit(Number(event.target.value))} />
    <span className="tune-number"><input aria-label={label} type="number" min={min} max={max} step={step} value={value} onChange={(event) => commit(Number(event.target.value))} /><em>{unit}</em></span>
  </label>
}

const enemyLabels: Record<string, string> = { BasicEnemy: '基础敌人', Caterpillar: '线团毛毛虫', Spider: '积木蜘蛛', GiantSoldier: '黑化巨型兵人' }
const buildingLabels: Record<string, string> = { BarrierBlock: '防御积木', BasicTower: '基础弓弩车', ProjectileTower: '连发弓弩车', MagicCannon: '重型弓弩车', RibbonTrap: '丝带陷阱', SoldierTower: '士兵塔' }

export function TuningScreen({ service, onBack, notify }: { service: BattleTuningService; onBack: () => void; notify: (message: string) => void }) {
  const [config, setConfig] = useState(() => service.getConfig())
  const [tab, setTab] = useState<TuningTab>('level')
  const [enemyId, setEnemyId] = useState('Caterpillar')
  const [buildingId, setBuildingId] = useState('BasicTower')
  const [waveId, setWaveId] = useState('WaveA')
  const [savedPulse, setSavedPulse] = useState(0)

  const update = (mutate: (next: BattleBalanceConfig) => void) => {
    const next = structuredClone(config)
    mutate(next)
    const result = service.apply(next)
    if (!result.ok) { notify(result.reason); return }
    setConfig(next)
    setSavedPulse((value) => value + 1)
  }
  const reset = () => {
    if (!window.confirm('确定恢复全部战斗参数为默认值吗？')) return
    setConfig(service.reset())
    setSavedPulse((value) => value + 1)
    notify('战斗参数已恢复默认值。')
  }

  const enemy = config.enemies[enemyId]
  const building = config.buildings[buildingId]
  const wave = config.waves[waveId]
  const preview = useMemo(() => {
    const basic = config.buildings.BasicTower.baseStats
    const totalEnemies = Object.values(config.waves).flatMap((item) => item.EnemyEntries).reduce((sum, item) => sum + item.Count, 0)
    return {
      towerDps: ((basic.AttackDamage ?? 0) / Math.max(0.01, basic.AttackInterval ?? 1)).toFixed(1),
      travelSeconds: (620 / Math.max(1, enemy.MoveSpeed)).toFixed(1),
      crowdGap: Math.round(enemy.Radius * 2 * config.enemyMovement.separationRadiusScale + config.enemyMovement.separationPadding),
      totalEnemies,
    }
  }, [config, enemy])
  const enemyPreviewStyle = { '--enemy-speed': `${Math.max(1.2, 8 - enemy.MoveSpeed / 12)}s`, '--enemy-gap': `${Math.min(45, preview.crowdGap / 2)}px` } as CSSProperties

  return <main className="menu-screen content-screen tuning-screen">
    <ScreenHeader onBack={onBack} title="策划调试台" eyebrow="LIVE BALANCE WORKBENCH" />
    <div className="tuning-layout">
      <nav className="tuning-tabs wood-panel" aria-label="参数分类">
        {([['level', '关卡'], ['enemies', '怪物'], ['buildings', '建筑'], ['movement', '移动碰撞'], ['waves', '波次']] as Array<[TuningTab, string]>).map(([id, label], index) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}><span>0{index + 1}</span><b>{label}</b></button>)}
        <div className="tuning-auto-save" key={savedPulse}><i>●</i><b>自动应用中</b><small>新开始的战斗立即读取</small></div>
        <button className="tuning-reset" onClick={reset}>↺ 恢复默认参数</button>
      </nav>

      <section className="tuning-editor paper-panel">
        {tab === 'level' && <>
          <div className="tuning-section-title"><span className="eyebrow">LEVEL FOUNDATION</span><h2>关卡基础参数</h2><p>控制单局节奏、初始资源和城堡容错。</p></div>
          <div className="tune-fields">
            <TuneField label="城堡生命" hint="敌人的最终攻击目标" value={config.level.castleMaxHealth} min={100} max={2000} step={25} unit="HP" onChange={(value) => update((next) => { next.level.castleMaxHealth = value })} />
            <TuneField label="初始金币" hint="开局可购买玩具盒与扩建" value={config.level.startingCurrency} min={0} max={100} step={1} unit="枚" onChange={(value) => update((next) => { next.level.startingCurrency = value })} />
            <TuneField label="建筑上限" hint="开局允许同时存在的建筑数" value={config.level.startingBuildingCapacity} min={1} max={30} step={1} unit="座" onChange={(value) => update((next) => { next.level.startingBuildingCapacity = value })} />
            <TuneField label="准备时间" hint="第一波出现前的布置时间" value={config.level.preparationDurationSeconds} min={0.5} max={20} step={0.5} unit="秒" onChange={(value) => update((next) => { next.level.preparationDurationSeconds = value })} />
          </div>
        </>}

        {tab === 'enemies' && <>
          <div className="tuning-section-title"><span className="eyebrow">ENEMY DATA</span><h2>怪物参数</h2><p>选择一种怪物，修改后的战斗数值即时保存。</p></div>
          <div className="tuning-selector">{Object.keys(config.enemies).map((id) => <button key={id} className={enemyId === id ? 'active' : ''} onClick={() => setEnemyId(id)}>{enemyLabels[id] ?? id}</button>)}</div>
          <div className="tune-fields two-column">
            <TuneField label="最大生命" hint="怪物可承受的总伤害" value={enemy.MaxHealth} min={5} max={500} step={1} unit="HP" onChange={(value) => update((next) => { next.enemies[enemyId].MaxHealth = value })} />
            <TuneField label="移动速度" hint="向城堡推进的速度" value={enemy.MoveSpeed} min={5} max={160} step={1} unit="px/s" onChange={(value) => update((next) => { next.enemies[enemyId].MoveSpeed = value })} />
            <TuneField label="攻击伤害" hint="单次攻击造成的伤害" value={enemy.AttackDamage} min={0} max={50} step={1} unit="点" onChange={(value) => update((next) => { next.enemies[enemyId].AttackDamage = value })} />
            <TuneField label="攻击间隔" hint="数值越小攻击越快" value={enemy.AttackInterval} min={0.2} max={5} step={0.05} unit="秒" onChange={(value) => update((next) => { next.enemies[enemyId].AttackInterval = value })} />
            <TuneField label="攻击距离" hint="接触目标前的触发距离" value={enemy.AttackRange} min={5} max={90} step={1} unit="px" onChange={(value) => update((next) => { next.enemies[enemyId].AttackRange = value })} />
            <TuneField label="金币掉落" hint="击败后掉落数量" value={enemy.CurrencyDrop} min={0} max={30} step={1} unit="枚" onChange={(value) => update((next) => { next.enemies[enemyId].CurrencyDrop = value })} />
          </div>
        </>}

        {tab === 'buildings' && <>
          <div className="tuning-section-title"><span className="eyebrow">BUILDING DATA</span><h2>建筑参数</h2><p>攻击塔数值会同步到建造卡与下一场战斗。</p></div>
          <div className="tuning-selector">{Object.keys(config.buildings).map((id) => <button key={id} className={buildingId === id ? 'active' : ''} onClick={() => setBuildingId(id)}>{buildingLabels[id] ?? id}</button>)}</div>
          <div className="tune-fields two-column">
            <TuneField label="最大生命" hint="建筑被摧毁前的耐久" value={building.baseStats.MaxHealth ?? 50} min={10} max={500} step={5} unit="HP" onChange={(value) => update((next) => { next.buildings[buildingId].baseStats.MaxHealth = value })} />
            <TuneField label="攻击伤害" hint="每次命中的基础伤害" value={building.baseStats.AttackDamage ?? 0} min={0} max={100} step={1} unit="点" onChange={(value) => update((next) => { next.buildings[buildingId].baseStats.AttackDamage = value })} />
            <TuneField label="攻击范围" hint="蓝色射程圈对应半径" value={building.baseStats.AttackRange ?? 0} min={0} max={360} step={5} unit="px" onChange={(value) => update((next) => { next.buildings[buildingId].baseStats.AttackRange = value })} />
            <TuneField label="攻击间隔" hint="数值越小攻击越快" value={building.baseStats.AttackInterval ?? 1} min={0.15} max={8} step={0.05} unit="秒" onChange={(value) => update((next) => { next.buildings[buildingId].baseStats.AttackInterval = value })} />
          </div>
        </>}

        {tab === 'movement' && <>
          <div className="tuning-section-title"><span className="eyebrow">STEERING & COLLISION</span><h2>移动与碰撞</h2><p>控制怪物分散程度、无重叠解算和绕开固定地形时的平滑度。</p></div>
          <div className="tune-fields">
            <TuneField label="碰撞半径倍率" hint="越大怪物彼此间隔越明显" value={config.enemyMovement.separationRadiusScale} min={0.8} max={2.5} step={0.05} unit="×" onChange={(value) => update((next) => { next.enemyMovement.separationRadiusScale = value })} />
            <TuneField label="额外间距" hint="在碰撞半径之外增加空隙" value={config.enemyMovement.separationPadding} min={0} max={30} step={1} unit="px" onChange={(value) => update((next) => { next.enemyMovement.separationPadding = value })} />
            <TuneField label="分离力度" hint="重叠后彼此推开的响应强度" value={config.enemyMovement.separationStrength} min={0.2} max={3} step={0.05} unit="×" onChange={(value) => update((next) => { next.enemyMovement.separationStrength = value })} />
            <TuneField label="碰撞解算轮数" hint="越高越能消除大量怪物汇聚时的重叠" value={config.enemyMovement.collisionSolvePasses} min={1} max={12} step={1} unit="轮" onChange={(value) => update((next) => { next.enemyMovement.collisionSolvePasses = Math.round(value) })} />
            <TuneField label="避障精度" hint="每个格子的路径检测采样数" value={config.enemyMovement.pathSamplesPerCell} min={2} max={12} step={1} unit="次" onChange={(value) => update((next) => { next.enemyMovement.pathSamplesPerCell = value })} />
            <TuneField label="沿途警戒" hint="怪物多近时会转而攻击建筑" value={config.enemyMovement.nearbyTargetPadding} min={0} max={80} step={1} unit="px" onChange={(value) => update((next) => { next.enemyMovement.nearbyTargetPadding = value })} />
          </div>
        </>}

        {tab === 'waves' && <>
          <div className="tuning-section-title"><span className="eyebrow">WAVE SCHEDULE</span><h2>波次参数</h2><p>调整波次时长、波前等待以及各类怪物数量。</p></div>
          <div className="tuning-selector">{Object.keys(config.waves).map((id) => <button key={id} className={waveId === id ? 'active' : ''} onClick={() => setWaveId(id)}>{id === 'WaveA' ? '第一波' : id === 'WaveB' ? '第二波' : id}</button>)}</div>
          <div className="tune-fields two-column">
            <TuneField label="波前等待" hint="上一阶段结束后的缓冲" value={wave.DelayBeforeWave} min={0} max={20} step={0.5} unit="秒" onChange={(value) => update((next) => { next.waves[waveId].DelayBeforeWave = value })} />
            <TuneField label="波次时长" hint="该波计划持续时间" value={wave.WaveDurationSeconds} min={5} max={120} step={1} unit="秒" onChange={(value) => update((next) => { next.waves[waveId].WaveDurationSeconds = value })} />
            {wave.EnemyEntries.map((entry, index) => <TuneField key={`${entry.EnemyId}-${index}`} label={`${enemyLabels[entry.EnemyId] ?? entry.EnemyId}数量`} hint="本波生成总数" value={entry.Count} min={1} max={60} step={1} unit="只" onChange={(value) => update((next) => { next.waves[waveId].EnemyEntries[index].Count = Math.round(value) })} />)}
          </div>
        </>}
      </section>

      <aside className="tuning-preview paper-panel">
        <div className="tuning-section-title"><span className="eyebrow">LIVE PREVIEW</span><h2>实际变化预览</h2><p>调整滑杆时自动刷新。重新进入战斗即可验证完整效果。</p></div>
        <div className="tuning-preview-stage" style={enemyPreviewStyle}>
          <div className="preview-path" />
          <div className="preview-terrain"><i /><i /><i /></div>
          <div className="preview-castle"><i /><b>城堡</b></div>
          <div className="preview-enemy-pack"><i>●</i><i>●</i><i>●</i></div>
        </div>
        <div className="preview-metrics">
          <span><small>基础塔 DPS</small><b>{preview.towerDps}</b></span>
          <span><small>{enemyLabels[enemyId]}抵达时间</small><b>约 {preview.travelSeconds}s</b></span>
          <span><small>怪物视觉间距</small><b>{preview.crowdGap}px</b></span>
          <span><small>两波总敌人</small><b>{preview.totalEnemies}</b></span>
        </div>
        <div className="tuning-note"><b>自动应用规则</b><p>参数每次修改都会保存到当前浏览器。已开始的战斗保持原数值；返回选关并重新开始即可载入最新配置。</p></div>
      </aside>
    </div>
  </main>
}
