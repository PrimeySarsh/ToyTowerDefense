import { describe, expect, it } from 'vitest'
import type { BattleGridDefinition } from '../src/types/game'
import { cellKey, cellToWorld, findGridPath, worldToCell } from '../src/battle/grid'

const grid: BattleGridDefinition = {
  Columns: 5,
  Rows: 5,
  CellSize: 80,
  OriginX: 40,
  OriginY: 20,
  CastleCell: { Col: 4, Row: 2 },
  SpawnCells: [{ Col: 0, Row: 2 }],
  TerrainBlockedCells: [],
}

describe('grid placement and routing', () => {
  it('snaps world positions to cells and back to their centers', () => {
    expect(worldToCell(grid, 202, 181)).toEqual({ Col: 2, Row: 2 })
    expect(cellToWorld(grid, { Col: 2, Row: 2 })).toEqual({ x: 240, y: 220 })
  })

  it('finds the shortest open route', () => {
    const path = findGridPath(grid, { Col: 0, Row: 2 }, { Col: 4, Row: 2 }, new Set())
    expect(path).toHaveLength(4)
    expect(path.at(-1)).toEqual({ Col: 4, Row: 2 })
  })

  it('routes around dedicated blocking blocks', () => {
    const blocked = new Set([cellKey({ Col: 2, Row: 2 })])
    const path = findGridPath(grid, { Col: 0, Row: 2 }, { Col: 4, Row: 2 }, blocked)
    expect(path).toHaveLength(6)
    expect(path.map(cellKey)).not.toContain('2,2')
  })

  it('allows a blocking block itself to be the attack goal', () => {
    const blocked = new Set([cellKey({ Col: 2, Row: 2 })])
    const path = findGridPath(grid, { Col: 0, Row: 2 }, { Col: 2, Row: 2 }, blocked)
    expect(path.map(cellKey)).toEqual(['1,2', '2,2'])
  })

  it('reports no castle route when blocks span the whole board', () => {
    const blocked = new Set(Array.from({ length: 5 }, (_, row) => `2,${row}`))
    expect(findGridPath(grid, { Col: 0, Row: 2 }, { Col: 4, Row: 2 }, blocked)).toEqual([])
  })
})
