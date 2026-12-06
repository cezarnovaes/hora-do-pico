import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const getButton = (page, name) => page.getByRole('button', { name, exact: true });
const compare = (page) => page.getByRole('link', { name: 'Compare', exact: true }).click();
const simulate = (page) => page.getByRole('link', { name: 'Simulation', exact: true }).click();

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('plays, pauses, skips, resets, and supports keyboard timeline scrubbing', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await expect(page.getByRole('heading', { name: 'Station Coffee Shop' })).toBeVisible();
  await page.getByLabel('Simulation speed').selectOption('8');
  await getButton(page, 'Start').click();
  await expect(page.locator('#time')).not.toHaveText('00:00');
  await getButton(page, 'Pause').click();
  await expect(getButton(page, 'Resume')).toBeVisible();
  await getButton(page, 'Jump to end of shift').click();
  await expect(page.locator('#completed')).toHaveText('37');
  await expect(page.getByText('Shift complete')).toBeVisible();
  const time = page.getByRole('slider', { name: 'Timeline' });
  await time.focus();
  await time.press('Home');
  await time.press('ArrowRight');
  await expect(page.locator('#chart-readout')).toHaveText('At 00:01 · 0 orders in queue');
  await getButton(page, 'Reset simulation').click();
  await expect(page.locator('#time')).toHaveText('00:00');
  await expect(page.getByText('Longest wait at Prep')).toBeVisible();
  await page.getByText('View stage breakdown').click();
  await expect(page.getByRole('row', { name: /Prep/ })).toContainText('3m 39s');
  expect(errors).toEqual([]);
});

test('compares paired shifts, persists baseline, and restores mismatched demand parameters', async ({ page }) => {
  await compare(page);
  await getButton(page, 'Pin current scenario').click();
  await simulate(page);
  await page.getByRole('spinbutton', { name: 'Workers in stage 2' }).fill('3');
  await expect(page.getByText('Unapplied changes')).toBeVisible();
  await getButton(page, 'Apply changes').click();
  await compare(page);
  await expect(page.getByText('Paired comparison', { exact: false })).toBeVisible();
  await expect(page.getByRole('row', { name: /Average time/ })).toContainText('−2m 52s');
  await expect(page.getByRole('row', { name: /Within target/ })).toContainText('+32.4 pp');
  const compareTime = page.getByRole('slider', { name: 'Shift timestamp' });
  await compareTime.press('End');
  await expect(page.locator('#compare-readout')).toHaveText('60:00 · Baseline: 0 · Current: 0');
  await page.reload();
  await expect(page.getByText('Paired comparison', { exact: false })).toBeVisible();
  await simulate(page);
  await page.getByRole('spinbutton', { name: 'Orders per hour' }).fill('80');
  await getButton(page, 'Apply changes').click();
  await compare(page);
  await expect(page.getByText('Demand, duration, or target changed.', { exact: false })).toBeVisible();
  await expect(page.getByRole('row', { name: /Average time/ }).getByRole('cell').last()).toHaveText('—');
  await getButton(page, 'Restore baseline parameters').click();
  await expect(page.getByText('Paired comparison', { exact: false })).toBeVisible();
  await expect(page.getByRole('row', { name: /Average time/ })).toContainText('−2m 52s');
  await getButton(page, 'Update baseline').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('row', { name: /Average time/ })).toContainText('−2m 52s');
  await getButton(page, 'Update baseline').click();
  await getButton(page, 'Confirm update').click();
  await expect(page.getByRole('row', { name: /Average time/ })).toContainText('No change');
  await getButton(page, 'Clear baseline').click();
  await expect(getButton(page, 'Pin current scenario')).toBeFocused();
});

test('preserves draft edits across navigation and clarifies applied configuration', async ({ page }) => {
  await page.getByLabel('Workers in stage 2').fill('3');
  await compare(page);
  await expect(page.getByText('You have unapplied changes in the editor.', { exact: false })).toBeVisible();
  await expect(page.getByText('4 workers', { exact: false })).toBeVisible();
  await simulate(page);
  await expect(page.getByLabel('Workers in stage 2')).toHaveValue('3');
  await expect(page.getByText('Unapplied changes')).toBeVisible();
});

test('edits stages via drag and keyboard and remembers per-preset configurations', async ({ page }) => {
  await getButton(page, 'Add stage').click();
  await expect(page.getByRole('textbox', { name: 'Stage 4 name' })).toBeFocused();
  await page.getByRole('textbox', { name: 'Stage 4 name' }).fill('Quality check');
  await getButton(page, 'Move stage 4 up').press('Enter');
  await expect(page.getByRole('textbox', { name: 'Stage 3 name' })).toHaveValue('Quality check');
  await page.locator('[data-edit-stage="2"] .stage-grip').dragTo(page.locator('[data-edit-stage="0"]'));
  await expect(page.getByRole('textbox', { name: 'Stage 1 name' })).toHaveValue('Quality check');
  await getButton(page, 'Remove stage 3').click();
  await getButton(page, 'Apply changes').click();
  await expect(page.getByRole('heading', { name: 'Quality check' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Prep' })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Demo scenario' }).selectOption('truck');
  await expect(page.getByRole('heading', { name: 'Plaza Food Truck' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Grill' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Demo scenario' }).selectOption('cafe');
  await expect(page.getByRole('heading', { name: 'Quality check' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Quality check' })).toBeVisible();
});

test('validates hidden fields, escapes rendered stage names, and exports CSV', async ({ page }) => {
  await page.getByText('More parameters').click();
  await page.getByRole('spinbutton', { name: 'Random seed' }).fill('0');
  await page.getByText('More parameters').click();
  await getButton(page, 'Apply changes').click();
  await expect(page.locator('#advanced')).toHaveAttribute('open', '');
  await page.getByRole('spinbutton', { name: 'Random seed' }).fill('42');
  const name = '<b>Kitchen</b>';
  await page.getByRole('textbox', { name: 'Stage 2 name' }).fill(name);
  await getButton(page, 'Apply changes').click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(page.locator('.station h3 b')).toHaveCount(0);
  const waiting = page.waitForEvent('download');
  await getButton(page, 'Export CSV').click();
  const download = await waiting;
  expect(download.suggestedFilename()).toBe('rushhour-sim-cafe.csv');
  const contents = await readFile(await download.path(), 'utf8');
  expect(contents).toContain('"stage_enter_s"');
  expect(contents).toContain(name);
  expect(contents.trim().split('\r\n')).toHaveLength(112);
});

test('mobile layout preserves navigation, editing, and comparison with zero horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole('heading', { name: 'Live operation' })).toBeVisible();
  await getButton(page, 'Configure').click();
  await expect(page.getByRole('complementary', { name: 'Configure operation' })).toBeFocused();
  await expect(page.getByRole('spinbutton', { name: 'Orders per hour' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await compare(page);
  await getButton(page, 'Pin current scenario').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await simulate(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.getByLabel('Stage 1 name').fill('Superlongcustomstagename');
  await getButton(page, 'Apply changes').click();
  const station = page.locator('.station').first();
  const name = station.getByRole('heading');
  expect((await name.boundingBox()).height).toBeLessThan((await station.boundingBox()).height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('accessible guide and primary views pass automated WCAG AA checks', async ({ page }) => {
  const scan = () => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  expect((await scan()).violations).toEqual([]);
  await getButton(page, 'How to use').click();
  await expect(page.getByRole('dialog', { name: 'How to use' })).toBeVisible();
  expect((await scan()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(getButton(page, 'How to use')).toBeFocused();
  await compare(page);
  await getButton(page, 'Pin current scenario').click();
  await simulate(page);
  await page.getByLabel('Workers in stage 2').fill('3');
  await getButton(page, 'Apply changes').click();
  await compare(page);
  expect((await scan()).violations).toEqual([]);
});
