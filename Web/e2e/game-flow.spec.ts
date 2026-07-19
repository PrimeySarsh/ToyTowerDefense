import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
})

test('start, loadout, drag tower, upgrade and sell', async ({ page }) => {
  await page.getByRole('button', { name: /开始游戏/ }).click()
  await page.getByRole('button', { name: /关卡挑战/ }).click()
  await page.getByRole('button', { name: /选择关卡/ }).click()
  await page.getByRole('button', { name: /进入战斗/ }).click()

  await expect(page.locator('canvas')).toBeVisible({ timeout: 15_000 })
  await page.keyboard.press('Space')
  await expect(page.getByText('战斗暂停', { exact: true })).toBeVisible()

  const tower = page.locator('.tower-card').filter({ hasText: '基础弓弩车' })
  const dataTransfer = await page.evaluateHandle(() => new DataTransfer())
  await tower.dispatchEvent('dragstart', { dataTransfer })
  await page.locator('.battle-canvas-shell').dispatchEvent('drop', { dataTransfer, clientX: 430, clientY: 400 })
  await expect(page.locator('.shop-upgrade').filter({ hasText: '当前 1/12' })).toBeVisible()
  await expect(page.getByText('Lv.1 / 2')).toBeVisible()

  await page.locator('.upgrade-list button').filter({ hasText: '齿轮' }).click()
  await expect(page.getByText('Lv.2 / 2')).toBeVisible()
  await page.getByRole('button', { name: /拆除并返还建造零件/ }).click()
  await expect(page.locator('.shop-upgrade').filter({ hasText: '当前 0/12' })).toBeVisible()
})

test('craft queue is persistent across a reload', async ({ page }) => {
  await page.getByRole('button', { name: /开始游戏/ }).click()
  await page.getByRole('button', { name: /研究所/ }).click()
  await page.getByRole('button', { name: '研发' }).click()
  await page.getByRole('button', { name: /加入制作队列/ }).click()
  await expect(page.locator('.queue-slot.filled')).toHaveCount(1)
  await page.reload()
  await page.getByRole('button', { name: /开始游戏/ }).click()
  await page.getByRole('button', { name: /研究所/ }).click()
  await page.getByRole('button', { name: '研发' }).click()
  await expect(page.locator('.queue-slot.filled')).toHaveCount(1)
})
