import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../src/App'

describe('menu flow', () => {
  beforeEach(() => window.localStorage.clear())

  it('navigates from the cover to the main workbench entries', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /开始游戏/ }))
    expect(screen.getByRole('button', { name: /仓库/ })).toBeVisible()
    expect(screen.getByRole('button', { name: /关卡挑战/ })).toBeVisible()
    expect(screen.getByRole('button', { name: /研究所/ })).toBeVisible()
    expect(screen.getByRole('button', { name: /策划调试台/ })).toBeVisible()
  })

  it('keeps the loadout at three diagrams and explains the limit', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /开始游戏/ }))
    fireEvent.click(screen.getByRole('button', { name: /关卡挑战/ }))
    expect(screen.getByRole('complementary', { name: '本关格子规则' })).toBeVisible()
    expect(screen.getByText('绿、粉、奶油色均可放全部建筑与陷阱')).toBeVisible()
    expect(screen.getByText('开局已存在，怪物绕行且不能建造')).toBeVisible()
    expect(screen.getByText('敌人出生位置，禁止建造')).toBeVisible()
    expect(screen.getByText('城堡保护位置，禁止建造')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: /选择关卡/ }))
    expect(screen.getByText('3/3')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: /丝带陷阱图纸/ }))
    expect(screen.getByText('最多携带三张图纸。')).toBeVisible()
    expect(screen.getByText('3/3')).toBeVisible()
  })

  it('auto-applies planner values from the visual tuning screen', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /开始游戏/ }))
    fireEvent.click(screen.getByRole('button', { name: /策划调试台/ }))
    expect(screen.getByRole('heading', { name: '策划调试台' })).toBeVisible()
    fireEvent.change(screen.getByLabelText('城堡生命滑杆'), { target: { value: '750' } })
    expect(screen.getByLabelText('城堡生命')).toHaveValue(750)
    expect(window.localStorage.getItem('toy-tower-defense:web:battle-tuning:v1')).toContain('750')
  })
})
