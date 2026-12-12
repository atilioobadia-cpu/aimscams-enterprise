import { expect, type Page } from '@playwright/test';

/** Open a row's three-dot menu and return its visible menu items. */
export async function openRowActions(page: Page, triggerName: string) {
  const trigger = page.getByRole('button', { name: triggerName });
  await expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
  await trigger.click();
  const menu = page.getByRole('menu', { name: triggerName });
  await expect(menu).toBeVisible();
  return menu;
}

/** Open a row's three-dot menu and choose one of its items. */
export async function chooseRowAction(page: Page, triggerName: string, itemName: string) {
  const menu = await openRowActions(page, triggerName);
  await menu.getByRole('menuitem', { name: itemName }).click();
}
