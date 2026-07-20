import type { BattleGridDefinition, GridCell } from '../types/game'

export const cellKey = (cell: GridCell): string => `${cell.Col},${cell.Row}`

export function isCellInside(grid: BattleGridDefinition, cell: GridCell): boolean {
  return cell.Col >= 0 && cell.Col < grid.Columns && cell.Row >= 0 && cell.Row < grid.Rows
}

export function worldToCell(grid: BattleGridDefinition, x: number, y: number): GridCell {
  return {
    Col: Math.floor((x - grid.OriginX) / grid.CellSize),
    Row: Math.floor((y - grid.OriginY) / grid.CellSize),
  }
}

export function cellToWorld(grid: BattleGridDefinition, cell: GridCell): { x: number; y: number } {
  return {
    x: grid.OriginX + (cell.Col + 0.5) * grid.CellSize,
    y: grid.OriginY + (cell.Row + 0.5) * grid.CellSize,
  }
}

const neighbors = (grid: BattleGridDefinition, cell: GridCell): GridCell[] => [
  { Col: cell.Col + 1, Row: cell.Row },
  { Col: cell.Col - 1, Row: cell.Row },
  { Col: cell.Col, Row: cell.Row + 1 },
  { Col: cell.Col, Row: cell.Row - 1 },
].filter((candidate) => isCellInside(grid, candidate))

export function findGridPath(
  grid: BattleGridDefinition,
  start: GridCell,
  goal: GridCell,
  blocked: ReadonlySet<string>,
): GridCell[] {
  if (!isCellInside(grid, start) || !isCellInside(grid, goal)) return []
  const startKey = cellKey(start)
  const goalKey = cellKey(goal)
  if (startKey === goalKey) return []

  const queue: GridCell[] = [start]
  const visited = new Set([startKey])
  const previous = new Map<string, string>()
  const cells = new Map([[startKey, start]])

  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const current = queue[cursor]
    for (const next of neighbors(grid, current)) {
      const key = cellKey(next)
      if (visited.has(key) || (blocked.has(key) && key !== goalKey)) continue
      visited.add(key)
      previous.set(key, cellKey(current))
      cells.set(key, next)
      if (key === goalKey) {
        const path: GridCell[] = []
        let step = goalKey
        while (step !== startKey) {
          path.unshift(cells.get(step)!)
          step = previous.get(step)!
        }
        return path
      }
      queue.push(next)
    }
  }
  return []
}
