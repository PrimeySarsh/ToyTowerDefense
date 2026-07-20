import { useMemo, useState } from 'react'
import { byId, gameData } from '../data/gameData'
import type { BattleLoadout, Counts, DiagramDefinition, ResearchState } from '../types/game'
import { ToyIcon } from '../components/ToyIcon'
import type { ResearchService } from '../services/ResearchService'

export type MenuScreen = 'start' | 'main' | 'warehouse' | 'research' | 'levels' | 'loadout' | 'tuning'

interface NavProps { onBack: () => void; title: string; eyebrow?: string }
export function ScreenHeader({ onBack, title, eyebrow }: NavProps) {
  return <header className="screen-header paper-panel">
    <button className="button ghost compact" onClick={onBack}>← 返回</button>
    <div><span className="eyebrow">{eyebrow ?? 'TOY TOWER DEFENSE'}</span><h1>{title}</h1></div>
    <div className="header-stitch" aria-hidden="true" />
  </header>
}

export function StartScreen({ onStart }: { onStart: () => void }) {
  return <main className="start-screen">
    <div className="start-screen-shade" aria-hidden="true" />
    <section className="title-card">
      <p className="eyebrow">A TOY KINGDOM DEFENSE STORY</p>
      <h1><span>玩具</span>塔防</h1>
      <p>摆下积木防线，阻挡毛绒军团，守住玩具王国。</p>
      <button className="button primary hero-button" onClick={onStart}>开始游戏 <span>▶</span></button>
      <small>点击开始 · 桌面端鼠标与键盘</small>
    </section>
    <div className="start-version" aria-hidden="true">TOY WORKSHOP · WEB EDITION</div>
  </main>
}

export function MainMenu({ state, navigate, onReset }: { state: ResearchState; navigate: (screen: MenuScreen) => void; onReset: () => void }) {
  const totalBoxes = Object.values(state.ToyBoxInventory).reduce((sum, count) => sum + count, 0)
  return <main className="menu-screen main-menu">
    <div className="menu-brand"><span className="eyebrow">WORKBENCH NO. 01</span><h1>今天搭点什么？</h1><p>城堡在等你，研究所的计时器也没有停。</p></div>
    <div className="menu-cards">
      <button className="menu-card warehouse-card" onClick={() => navigate('warehouse')}>
        <span className="menu-card-number">01</span><span className="card-icon">▤</span><strong>仓库</strong><small>{totalBoxes} 个玩具盒 · {state.UnlockedDiagramIds.length} 张图纸</small>
      </button>
      <button className="menu-card battle-card" onClick={() => navigate('levels')}>
        <span className="menu-card-number">02</span><span className="card-icon">⚑</span><strong>关卡挑战</strong><small>守护桌面中央的玩具城堡</small>
      </button>
      <button className="menu-card research-card" onClick={() => navigate('research')}>
        <span className="menu-card-number">03</span><span className="card-icon">⚙</span><strong>研究所</strong><small>{state.CraftingQueue.length}/5 制作槽正在使用</small>
      </button>
      <button className="menu-card tuning-card" onClick={() => navigate('tuning')}>
        <span className="menu-card-number">04</span><span className="card-icon">⌁</span><strong>策划调试台</strong><small>可视化调整参数 · 自动应用到新战斗</small>
      </button>
    </div>
    <button className="text-button reset-button" onClick={onReset}>重置本地进度</button>
  </main>
}

export function WarehouseScreen({ state, onBack }: { state: ResearchState; onBack: () => void }) {
  return <main className="menu-screen content-screen">
    <ScreenHeader onBack={onBack} title="仓库" eyebrow="INVENTORY & BLUEPRINTS" />
    <div className="content-grid warehouse-grid">
      <section className="paper-panel content-section wide">
        <div className="section-heading"><div><span className="eyebrow">PART DRAWERS</span><h2>零件抽屉</h2></div><span className="stamp">战斗外库存</span></div>
        <div className="part-shelf">{gameData.parts.map((part) => <article className="part-bin" key={part.PartId}>
          <span className="part-glyph" style={{ background: `#${part.Color.toString(16).padStart(6, '0')}` }}>{part.Glyph}</span>
          <div><strong>{part.DisplayName}</strong><small>{part.Description}</small></div><b>× {state.PartInventory[part.PartId] ?? 0}</b>
        </article>)}</div>
      </section>
      <section className="paper-panel content-section">
        <div className="section-heading"><div><span className="eyebrow">TOY BOX STOCK</span><h2>玩具盒</h2></div></div>
        <div className="box-stock">{gameData.researchToyBoxes.map((box) => <article key={box.ToyBoxId} className="stock-row">
          <ToyIcon id={box.ToyBoxId} size={58} /><span><strong>{box.DisplayName}</strong><small>{state.UnlockedToyBoxIds.includes(box.ToyBoxId) ? '已解锁' : '尚未解锁'}</small></span><b>× {state.ToyBoxInventory[box.ToyBoxId] ?? 0}</b>
        </article>)}</div>
      </section>
      <section className="paper-panel content-section">
        <div className="section-heading"><div><span className="eyebrow">DIAGRAM RACK</span><h2>已解锁图纸</h2></div></div>
        <div className="diagram-list">{gameData.diagrams.map((diagram) => <article key={diagram.DiagramId} className={state.UnlockedDiagramIds.includes(diagram.DiagramId) ? 'diagram-ticket' : 'diagram-ticket locked'}>
          <ToyIcon id={diagram.BuildingId} size={46} /><span><strong>{diagram.DisplayName}</strong><small>{state.UnlockedDiagramIds.includes(diagram.DiagramId) ? '可携带出战' : '前往研究所研发'}</small></span>
        </article>)}</div>
      </section>
    </div>
  </main>
}

type ResearchPage = 'almanac' | 'craft'
type AlmanacType = 'diagram' | 'box'
type CraftType = 'box' | 'diagram'

export function ResearchScreen({ state, service, onBack, notify }: { state: ResearchState; service: ResearchService; onBack: () => void; notify: (message: string) => void }) {
  const [page, setPage] = useState<ResearchPage>('almanac')
  const [almanacType, setAlmanacType] = useState<AlmanacType>('diagram')
  const [craftType, setCraftType] = useState<CraftType>('box')
  const [selectedBox, setSelectedBox] = useState('BasicToyBox')
  const [selectedDiagram, setSelectedDiagram] = useState('BasicTower')
  const box = byId(gameData.researchToyBoxes, selectedBox, (item) => item.ToyBoxId) ?? gameData.researchToyBoxes[0]
  const diagram = byId(gameData.diagrams, selectedDiagram, (item) => item.DiagramId) ?? gameData.diagrams[0]

  const run = (result: { ok: boolean; reason: string }) => notify(result.reason)
  return <main className="menu-screen content-screen research-screen">
    <ScreenHeader onBack={onBack} title="玩具研究所" eyebrow="ALMANAC & WORKSHOP" />
    <div className="research-layout">
      <nav className="research-nav wood-panel">
        <button className={page === 'almanac' ? 'active' : ''} onClick={() => setPage('almanac')}><b>图鉴</b><small>收藏与说明</small></button>
        <button className={page === 'craft' ? 'active' : ''} onClick={() => setPage('craft')}><b>研发</b><small>制作与解锁</small></button>
      </nav>
      {page === 'almanac' ? <section className="paper-panel research-body">
        <div className="tab-row"><button className={almanacType === 'diagram' ? 'tab active' : 'tab'} onClick={() => setAlmanacType('diagram')}>图纸</button><button className={almanacType === 'box' ? 'tab active' : 'tab'} onClick={() => setAlmanacType('box')}>玩具盒</button></div>
        <div className="almanac-grid">{almanacType === 'diagram' ? gameData.diagrams.map((item) => {
          const unlocked = state.UnlockedDiagramIds.includes(item.DiagramId)
          return <button key={item.DiagramId} className={`almanac-card ${unlocked ? '' : 'locked'}`} onClick={() => unlocked && setSelectedDiagram(item.DiagramId)}>
            <ToyIcon id={item.BuildingId} size={76} /><strong>{unlocked ? item.DisplayName : '未知图纸'}</strong><small>{unlocked ? item.Description : '在研究所中解锁'}</small><span>{unlocked ? '查看详情 →' : '🔒 未解锁'}</span>
          </button>
        }) : gameData.researchToyBoxes.map((item) => {
          const unlocked = state.UnlockedToyBoxIds.includes(item.ToyBoxId)
          return <button key={item.ToyBoxId} className={`almanac-card ${unlocked ? '' : 'locked'}`} onClick={() => unlocked && setSelectedBox(item.ToyBoxId)}>
            <ToyIcon id={item.ToyBoxId} size={76} /><strong>{unlocked ? item.DisplayName : '未知玩具盒'}</strong><small>{unlocked ? item.Description : '尚未发现'}</small><span>{unlocked ? item.PossiblePartIds.map((id) => byId(gameData.parts, id, (part) => part.PartId)?.DisplayName).join(' · ') : '🔒 未解锁'}</span>
          </button>
        })}</div>
      </section> : <section className="paper-panel research-body craft-body">
        <div className="queue-strip"><div className="queue-label"><span className="eyebrow">CRAFT QUEUE</span><b>制作队列</b><small>所有槽位同时倒计时</small></div>
          {Array.from({ length: gameData.config.CraftingQueueMaxSlots }).map((_, index) => {
            const item = state.CraftingQueue[index]
            return <div className={`queue-slot ${item ? 'filled' : ''} ${item?.Completed ? 'complete' : ''}`} key={item?.QueueId ?? index}>
              {item ? <><ToyIcon id={item.ToyBoxId} size={44} /><strong>{item.ToyBoxName}</strong><small>{item.Completed ? '制作完成！' : formatTime(item.RemainingSeconds)}</small>{item.Completed && <button onClick={() => run(service.claimToyBox(item.QueueId))}>领取</button>}</> : <><span className="empty-plus">＋</span><small>空槽位</small></>}
            </div>
          })}
        </div>
        <div className="tab-row"><button className={craftType === 'box' ? 'tab active' : 'tab'} onClick={() => setCraftType('box')}>玩具盒制作</button><button className={craftType === 'diagram' ? 'tab active' : 'tab'} onClick={() => setCraftType('diagram')}>图纸研发</button></div>
        {craftType === 'box' ? <div className="craft-workbench">
          <div className="craft-selector">{gameData.researchToyBoxes.map((item) => <button key={item.ToyBoxId} disabled={!state.UnlockedToyBoxIds.includes(item.ToyBoxId)} className={selectedBox === item.ToyBoxId ? 'selected' : ''} onClick={() => setSelectedBox(item.ToyBoxId)}><ToyIcon id={item.ToyBoxId} size={54} /><span><b>{item.DisplayName}</b><small>{formatTime(item.CraftDurationSeconds)}</small></span></button>)}</div>
          <div className="workbench-preview"><span className="tape tape-left" /><ToyIcon id={box.ToyBoxId} size={132} /><div><span className="eyebrow">SELECTED RECIPE</span><h2>{box.DisplayName}</h2><p>{box.Description}</p><div className="part-chip-row">{box.PossiblePartIds.map((id) => <PartChip id={id} counts={{}} key={id} hideCount />)}</div><button className="button primary" onClick={() => run(service.enqueueToyBox(box.ToyBoxId))}>加入制作队列 · {formatTime(box.CraftDurationSeconds)}</button></div></div>
        </div> : <div className="craft-workbench">
          <div className="craft-selector">{gameData.diagrams.map((item) => <button key={item.DiagramId} className={selectedDiagram === item.DiagramId ? 'selected' : ''} onClick={() => setSelectedDiagram(item.DiagramId)}><ToyIcon id={item.BuildingId} size={54} /><span><b>{item.DisplayName}</b><small>{state.UnlockedDiagramIds.includes(item.DiagramId) ? '已解锁' : '可研发'}</small></span></button>)}</div>
          <div className="workbench-preview"><ToyIcon id={diagram.BuildingId} size={132} /><div><span className="eyebrow">DIAGRAM RESEARCH</span><h2>{diagram.DisplayName}</h2><p>{diagram.Description}</p><div className="part-chip-row">{diagram.PartCosts.map((cost) => <PartChip id={cost.Id} counts={state.PartInventory} key={cost.Id} required={cost.Count} />)}</div><button className="button primary" disabled={state.UnlockedDiagramIds.includes(diagram.DiagramId)} onClick={() => run(service.researchDiagram(diagram.DiagramId))}>{state.UnlockedDiagramIds.includes(diagram.DiagramId) ? '已经解锁' : '消耗零件研发'}</button></div></div>
        </div>}
      </section>}
    </div>
  </main>
}

export function LevelSelectScreen({ onBack, onSelect }: { onBack: () => void; onSelect: () => void }) {
  const level = gameData.levels[0]
  return <main className="menu-screen content-screen level-screen">
    <ScreenHeader onBack={onBack} title="关卡挑战" eyebrow="CHOOSE YOUR BATTLE" />
    <section className="level-map paper-panel">
      <div className="dashed-route" aria-hidden="true" />
      <button className="level-node active" onClick={onSelect}><span className="level-pin">1</span><div><span className="eyebrow">PLAYABLE LEVEL</span><strong>{level.DisplayName}</strong><small>{level.Description}</small></div><b>选择关卡 →</b></button>
      <div className="level-node locked"><span className="level-pin">2</span><div><span className="eyebrow">COMING SOON</span><strong>积木峡谷</strong><small>更多关卡正在搭建中</small></div><b>🔒</b></div>
      <div className="level-node locked third"><span className="level-pin">3</span><div><span className="eyebrow">COMING SOON</span><strong>玩具阁楼</strong><small>更多关卡正在搭建中</small></div><b>🔒</b></div>
      <aside className="level-build-guide" aria-label="本关格子规则">
        <div><span className="eyebrow">BUILDING GUIDE</span><h2>本关格子规则</h2></div>
        <ul>
          <li><i className="cell-swatch buildable">✓</i><span><b>马卡龙浅色格</b><small>绿、粉、奶油色均可放全部建筑与陷阱</small></span></li>
          <li><i className="cell-swatch terrain">▲</i><span><b>灰紫固定地形</b><small>开局已存在，怪物绕行且不能建造</small></span></li>
          <li><i className="cell-swatch spawn">↯</i><span><b>珊瑚红入口格</b><small>敌人出生位置，禁止建造</small></span></li>
          <li><i className="cell-swatch castle">♜</i><span><b>金色城堡格</b><small>城堡保护位置，禁止建造</small></span></li>
        </ul>
        <p>怪物持续向城堡推进，只绕开灰紫色固定地形；玩家放置的建筑不会改变路线。</p>
      </aside>
    </section>
  </main>
}

export function LoadoutScreen({ state, onBack, onStart, notify }: { state: ResearchState; onBack: () => void; onStart: (loadout: BattleLoadout) => void; notify: (message: string) => void }) {
  const level = gameData.levels[0]
  const unlocked = gameData.diagrams.filter((item) => state.UnlockedDiagramIds.includes(item.DiagramId))
  const [diagrams, setDiagrams] = useState<string[]>(unlocked.slice(0, level.MaxSelectedDiagrams).map((item) => item.DiagramId))
  const [boxes, setBoxes] = useState<Counts>(() => {
    const first = gameData.researchToyBoxes.find((item) => (state.ToyBoxInventory[item.ToyBoxId] ?? 0) > 0)
    return first ? { [first.ToyBoxId]: 1 } : {}
  })
  const boxCount = Object.values(boxes).reduce((sum, count) => sum + count, 0)
  const toggleDiagram = (id: string) => {
    if (diagrams.includes(id)) setDiagrams(diagrams.filter((item) => item !== id))
    else if (diagrams.length < level.MaxSelectedDiagrams) setDiagrams([...diagrams, id])
    else notify('最多携带三张图纸。')
  }
  const changeBox = (id: string, delta: number) => {
    if (delta > 0 && boxCount >= level.MaxSelectedToyBoxes) { notify('最多携带三个玩具盒。'); return }
    const nextCount = Math.max(0, Math.min(state.ToyBoxInventory[id] ?? 0, (boxes[id] ?? 0) + delta))
    setBoxes({ ...boxes, [id]: nextCount })
  }
  const loadout = useMemo<BattleLoadout>(() => ({ SelectedDiagramIds: diagrams, SelectedToyBoxes: Object.entries(boxes).filter(([, count]) => count > 0).map(([Id, Count]) => ({ Id, Count })) }), [diagrams, boxes])
  return <main className="menu-screen content-screen loadout-screen">
    <ScreenHeader onBack={onBack} title="战前装配" eyebrow={level.DisplayName.toUpperCase()} />
    <div className="loadout-layout">
      <section className="paper-panel loadout-section"><div className="section-heading"><div><span className="eyebrow">DIAGRAM DECK</span><h2>选择图纸</h2></div><b>{diagrams.length}/{level.MaxSelectedDiagrams}</b></div>
        <p className="section-help">图纸是建造权限，不会在战斗中消耗。</p>
        <div className="loadout-cards">{unlocked.map((diagram) => <button key={diagram.DiagramId} className={diagrams.includes(diagram.DiagramId) ? 'loadout-card selected' : 'loadout-card'} onClick={() => toggleDiagram(diagram.DiagramId)}><ToyIcon id={diagram.BuildingId} size={72} /><strong>{diagram.DisplayName}</strong><small>{diagram.Description}</small><span>{diagrams.includes(diagram.DiagramId) ? '✓ 已装配' : '点击装配'}</span></button>)}</div>
      </section>
      <section className="paper-panel loadout-section boxes"><div className="section-heading"><div><span className="eyebrow">TOY BOX BAG</span><h2>携带玩具盒</h2></div><b>{boxCount}/{level.MaxSelectedToyBoxes}</b></div>
        <p className="section-help">成功进入战斗后从仓库扣除，开盒会获得本局零件。</p>
        <div className="loadout-boxes">{gameData.researchToyBoxes.filter((box) => state.UnlockedToyBoxIds.includes(box.ToyBoxId)).map((box) => <article key={box.ToyBoxId}><ToyIcon id={box.ToyBoxId} size={66} /><span><strong>{box.DisplayName}</strong><small>仓库 ×{state.ToyBoxInventory[box.ToyBoxId] ?? 0}</small></span><div className="stepper"><button onClick={() => changeBox(box.ToyBoxId, -1)}>−</button><b>{boxes[box.ToyBoxId] ?? 0}</b><button onClick={() => changeBox(box.ToyBoxId, 1)}>＋</button></div></article>)}</div>
        <div className="loadout-summary"><span className="eyebrow">READY CHECK</span><h3>{diagrams.length >= 1 && boxCount >= 1 ? '装配完成，可以出发' : '还需要图纸和玩具盒'}</h3><p>战场初始提供基础零件；玩具盒可以补充升级和高阶建筑所需零件。</p><button className="button danger hero-button" disabled={diagrams.length < 1 || boxCount < 1} onClick={() => onStart(loadout)}>进入战斗 ⚔</button></div>
      </section>
    </div>
  </main>
}

export function PartChip({ id, counts, required, hideCount = false }: { id: string; counts: Counts; required?: number; hideCount?: boolean }) {
  const part = byId(gameData.parts, id, (item) => item.PartId)
  return <span className="part-chip" title={part?.Description}><i style={{ background: `#${(part?.Color ?? 0xc98a50).toString(16).padStart(6, '0')}` }}>{part?.Glyph ?? '?'}</i>{part?.DisplayName ?? id}{!hideCount && <b>{required ? `${counts[id] ?? 0}/${required}` : `×${counts[id] ?? 0}`}</b>}</span>
}

export const formatTime = (seconds: number) => {
  const safe = Math.max(0, Math.ceil(seconds))
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
}

export function diagramToBuilding(diagram: DiagramDefinition) { return byId(gameData.buildings, diagram.BuildingId, (item) => item.BuildingId) }
