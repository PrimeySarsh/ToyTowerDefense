/**
 * Web 美术目录只根据 Content/_Main 下的资产文件夹整理。
 * SourceAsset 仅用于标记项目里已有的美术；浏览器不会直接加载 .uasset。
 * 当素材被导出为 PNG/WebP/GLB 后，只需填写 BrowserPath，玩法代码无需修改。
 */
export interface WebAssetEntry {
  Id: string
  DisplayName: string
  Category: 'Building' | 'Enemy' | 'Friendly' | 'Projectile' | 'Background'
  SourceAsset: string
  BrowserPath: string | null
  ProceduralFallback: string
}

export const assetCatalog: WebAssetEntry[] = [
  { Id: 'Castle', DisplayName: '城堡', Category: 'Building', SourceAsset: 'Content/_Main/Art/Buildings/城堡/城堡.uasset', BrowserPath: null, ProceduralFallback: 'cardboard-castle' },
  { Id: 'BarrierBlock', DisplayName: '防御积木', Category: 'Building', SourceAsset: '', BrowserPath: '/assets/icons/units/BarrierBlock.png', ProceduralFallback: 'cardboard-defense-block' },
  { Id: 'BasicTower', DisplayName: '弓弩车·基础型', Category: 'Building', SourceAsset: 'Content/_Main/Art/Buildings/弓弩车_变种_01/弓弩车_变种_01.uasset', BrowserPath: '/assets/icons/units/BasicTower.png', ProceduralFallback: 'yellow-crossbow' },
  { Id: 'ProjectileTower', DisplayName: '弓弩车·连发型', Category: 'Building', SourceAsset: 'Content/_Main/Art/Buildings/弓弩车/弓弩车.uasset', BrowserPath: '/assets/icons/units/ProjectileTower.png', ProceduralFallback: 'blue-crossbow' },
  { Id: 'MagicCannon', DisplayName: '弓弩车·重型', Category: 'Building', SourceAsset: 'Content/_Main/Art/Buildings/弓弩车_变种_03/弓弩车_变种_03.uasset', BrowserPath: '/assets/icons/units/MagicCannon.png', ProceduralFallback: 'green-heavy-crossbow' },
  { Id: 'RibbonTrap', DisplayName: '丝带陷阱', Category: 'Building', SourceAsset: 'Content/_Main/Blueprint/ManualValidation/BP_TTD_RibbonTrap.uasset', BrowserPath: '/assets/icons/units/RibbonTrap.png', ProceduralFallback: 'pink-ribbon-trap' },
  { Id: 'SoldierTower', DisplayName: '兵人塔', Category: 'Building', SourceAsset: 'Content/_Main/Art/Buildings/兵人塔/兵人塔.uasset', BrowserPath: '/assets/icons/units/SoldierTower.png', ProceduralFallback: 'red-soldier-tower' },
  { Id: 'ArrowProjectile', DisplayName: '弓箭', Category: 'Projectile', SourceAsset: 'Content/_Main/Art/Buildings/弓箭/箭塔子弹.uasset', BrowserPath: null, ProceduralFallback: 'toy-arrow' },
  { Id: 'Caterpillar', DisplayName: '线团毛毛虫', Category: 'Enemy', SourceAsset: 'Content/_Main/Art/Buildings/线团毛毛虫/毛毛虫.uasset', BrowserPath: '/assets/icons/units/Caterpillar.png', ProceduralFallback: 'green-yarn-caterpillar' },
  { Id: 'Spider', DisplayName: '积木蜘蛛', Category: 'Enemy', SourceAsset: 'Content/_Main/Art/Buildings/积木蜘蛛/蜘蛛.uasset', BrowserPath: '/assets/icons/units/Spider.png', ProceduralFallback: 'purple-block-spider' },
  { Id: 'GiantSoldier', DisplayName: '黑化巨型兵人', Category: 'Enemy', SourceAsset: 'Content/_Main/Art/Buildings/黑化兵人/黑化巨型兵人.uasset', BrowserPath: '/assets/icons/units/GiantSoldier.png', ProceduralFallback: 'dark-toy-soldier' },
  { Id: 'ToySoldier', DisplayName: '玩具士兵', Category: 'Friendly', SourceAsset: '', BrowserPath: '/assets/icons/units/ToySoldier.png', ProceduralFallback: 'blue-wind-up-soldier' },
  { Id: 'StartBackground', DisplayName: '开始界面背景', Category: 'Background', SourceAsset: 'Content/_Main/UI/Backgrounds/开始界面背景.uasset', BrowserPath: null, ProceduralFallback: 'orange-sunburst-paper' },
  { Id: 'MainBackground', DisplayName: '主界面背景', Category: 'Background', SourceAsset: 'Content/_Main/UI/Backgrounds/主界面背景图.uasset', BrowserPath: null, ProceduralFallback: 'wood-workbench' },
  { Id: 'BattleBackground', DisplayName: '战斗界面背景', Category: 'Background', SourceAsset: 'Content/_Main/UI/Backgrounds/战斗界面背景图.uasset', BrowserPath: null, ProceduralFallback: 'green-cardboard-arena' },
  { Id: 'OptionsBackground', DisplayName: '选项背景', Category: 'Background', SourceAsset: 'Content/_Main/UI/Backgrounds/选项背景图.uasset', BrowserPath: null, ProceduralFallback: 'cream-grid-paper' },
]

export const findAsset = (id: string) => assetCatalog.find((asset) => asset.Id === id)
