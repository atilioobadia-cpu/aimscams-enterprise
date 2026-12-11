import { expect, type Locator, type Page } from '@playwright/test';

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Locate a shared PopupSelect trigger by its aria-label prefix. */
export function popupTrigger(page: Page, label: string) {
  return page.getByRole('combobox', { name: new RegExp(`^${escapeRegExp(label)}:`) });
}

/** Open a shared PopupSelect and return its listbox. */
export async function openPopupSelect(page: Page, label: string) {
  const trigger = popupTrigger(page, label);
  await expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  const menu = page.getByRole('listbox', { name: label, exact: true });
  await expect(menu).toBeVisible();
  return { trigger, menu };
}

/** Choose an option with pointer input and verify the selection is reflected. */
export async function choosePopupOption(page: Page, label: string, optionLabel: string) {
  const { trigger, menu } = await openPopupSelect(page, label);
  const option = menu.getByRole('option', { name: optionLabel, exact: true });
  await expect(option).toBeVisible();
  await expect(option).toHaveAttribute('aria-selected', optionLabel === (await trigger.textContent())?.trim() ? 'true' : 'false');
  await option.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toContainText(optionLabel);
  return trigger;
}

/** Choose an option with keyboard input and verify each menu interaction. */
export async function choosePopupOptionWithKeyboard(page: Page, label: string, optionLabel: string) {
  const trigger = popupTrigger(page, label);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  const menu = page.getByRole('listbox', { name: label, exact: true });
  await expect(menu).toBeVisible();

  const options = menu.getByRole('option');
  const optionCount = await options.count();
  expect(optionCount).toBeGreaterThan(0);
  let targetIndex = -1;
  for (let index = 0; index < optionCount; index += 1) {
    if ((await options.nth(index).textContent())?.trim() === optionLabel) {
      targetIndex = index;
      break;
    }
  }
  expect(targetIndex).toBeGreaterThanOrEqual(0);

  await page.keyboard.press('Home');
  await expect(options.first()).toBeFocused();
  for (let index = 0; index < targetIndex; index += 1) {
    await page.keyboard.press('ArrowDown');
  }
  await expect(options.nth(targetIndex)).toBeFocused();
  await expect(options.nth(targetIndex)).toHaveAttribute('aria-selected', 'false');
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toContainText(optionLabel);
  await expect(trigger).toBeFocused();
  return trigger;
}

/** Read the current selection from a PopupSelect trigger. */
export async function selectedPopupLabel(trigger: Locator) {
  return (await trigger.textContent())?.trim() ?? '';
}
