import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const circuit = JSON.parse(
  readFileSync(new URL('../data/circuit.json', import.meta.url), 'utf8'),
) as { steps: { id: string; kind: string; instruction: string }[] }

/** Collects console errors, crashes and any request that leaves the app's own server. */
function watch(page: Page) {
  const problems: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text()}`)
  })
  page.on('pageerror', (e) => problems.push(`crash: ${e.message}`))
  page.on('request', (r) => {
    if (!/^(http:\/\/localhost:4173|data:|blob:)/.test(r.url()))
      problems.push(`external request: ${r.url()}`)
  })
  return problems
}

/** Number of distinct colours in a screenshot of the 3D canvas. */
async function coloursInCanvas(page: Page): Promise<number> {
  const png = await page.locator('canvas').screenshot()
  return page.evaluate(async (base64) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 200
    canvas.height = 150
    const g = canvas.getContext('2d')!
    g.drawImage(image, 0, 0, 200, 150)
    const { data } = g.getImageData(0, 0, 200, 150)
    const colours = new Set<number>()
    for (let i = 0; i < data.length; i += 4)
      colours.add(((data[i]! >> 3) << 10) | ((data[i + 1]! >> 3) << 5) | (data[i + 2]! >> 3))
    return colours.size
  }, png.toString('base64'))
}

test('loads cleanly and draws the 3D scene', async ({ page }) => {
  const problems = watch(page)
  await page.goto('/')
  await expect(page.getByTestId('instruction')).toHaveText(circuit.steps[0]!.instruction)
  await expect(page.locator('canvas')).toBeVisible()
  await expect.poll(() => coloursInCanvas(page), { timeout: 20_000 }).toBeGreaterThan(20)
  expect(problems).toEqual([])
})

test('walks through every step with the Next button', async ({ page }) => {
  const problems = watch(page)
  await page.goto('/')
  const next = page.getByRole('button', { name: 'Next step' })

  for (const [index, step] of circuit.steps.entries()) {
    await test.step(step.id, async () => {
      await expect(page.getByTestId('instruction')).toHaveText(step.instruction)
      await expect(page).toHaveURL(new RegExp(`#/step/${step.id}$`))
      const installs = step.kind === 'part' || step.kind === 'wire'
      await expect(page.getByRole('region', { name: 'Where it goes' })).toHaveCount(
        installs ? 1 : 0,
      )
      if (step.id === 'S21') {
        await expect(page.getByTestId('hole-label-i24')).toBeVisible()
        await expect(page.getByTestId('hole-label-i13')).toBeVisible()
      }
      await page.waitForTimeout(900) // let the insert animation and camera settle
      await page.screenshot({ path: `test-results/steps/${step.id}.png` })
      if (index < circuit.steps.length - 1) await next.click()
    })
  }

  await expect(next).toBeDisabled()
  expect(problems).toEqual([])
})

test('opens a deep link on its step', async ({ page }) => {
  await page.goto('/#/step/S32')
  await expect(page.getByRole('heading', { name: 'Insert the LED' })).toBeVisible()
  await expect(page.getByTestId('hole-label-f6')).toBeVisible()
})

test('lists the short-circuit check first and simulates the LED', async ({ page }) => {
  const problems = watch(page)
  await page.goto('/#/step/S34')
  await page.getByRole('tab', { name: 'Check tab' }).click()
  const tests = page.locator('#check-continuity li')
  await expect(tests.first()).toContainText('Short-circuit check')

  await tests.first().getByRole('button', { name: /^Mark failed/ }).click()
  await expect(page.getByTestId('troubleshooting')).toBeVisible()

  const result = page.getByTestId('sim-result')
  for (const [light, position, led] of [
    ['bright', 'B (automatic)', 'OFF'],
    ['dark', 'B (automatic)', 'ON'],
    ['bright', 'A (override)', 'ON'],
    ['dark', 'A (override)', 'ON'],
  ]) {
    await page.getByRole('button', { name: `Light: ${light}` }).click()
    await page.getByRole('button', { name: `Switch: ${position}` }).click()
    await expect(result).toHaveText(`Red LED: ${led}`)
  }
  expect(problems).toEqual([])
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('shows the step bar and moves on with Next', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('step-bar')).toBeInViewport()
    await page.getByRole('button', { name: 'Next step' }).tap()
    await expect(page.getByTestId('instruction')).toHaveText(circuit.steps[1]!.instruction)
    await expect(page.getByTestId('step-bar')).toBeInViewport()
    // nothing is wider than the screen
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.screenshot({ path: 'test-results/mobile.png' })
  })
})
