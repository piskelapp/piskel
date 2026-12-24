import test, { expect } from "@playwright/test";
import { assertSizeFieldInvalid, assertSpriteSize, assertTooltip, isSettingsDrawerExpanded, moveMouseAway, openEditor, openResizeSettingsPanel, testId } from "../../testutils";

const SIZE_MESSAGE = "From 1 to 4096 (no decimals)";

test('Test an invalid resize size is shown and disables the Resize button', { tag: ['@settings.resize-invalid', '@settings.resize-ratio'] }, async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));

  await openEditor(page);
  await openResizeSettingsPanel(page);
  const widthInput = page.locator('[name="resize-width"]');
  const heightInput = page.locator('[name="resize-height"]');
  const resizeButton = testId(page, "resize-button");
  const widthError = testId(page, "resize-width-error");

  // The panel opens with valid sizes: no error, the button is enabled.
  await assertSizeFieldInvalid(page, "resize-width", false);
  await assertSizeFieldInvalid(page, "resize-height", false);
  await expect(resizeButton).toBeEnabled();

  // A width above 4096 is invalid: even with "Maintain aspect ratio" on, the height keeps its value.
  await widthInput.fill("4097");
  await assertSizeFieldInvalid(page, "resize-width", true);
  await assertSizeFieldInvalid(page, "resize-height", false);
  await expect(heightInput).toHaveValue("32");
  await expect(resizeButton).toBeDisabled();

  // Typing doesn't open the error's tooltip: hovering the icon does.
  await assertTooltip(page, null);
  await widthError.hover();
  await assertTooltip(page, SIZE_MESSAGE);

  // Back to a valid width: both errors go away, and the tooltip under the mouse closes.
  await widthInput.fill("32");
  await assertSizeFieldInvalid(page, "resize-width", false);
  await assertSizeFieldInvalid(page, "resize-height", false);
  await assertTooltip(page, null);
  await expect(resizeButton).toBeEnabled();
  await moveMouseAway(page);

  // An empty width, 0, a decimal or letters: only the width is invalid, the height
  // keeps its value (even for "12abc", which starts with a number).
  for (const value of ["", "0", "12.5", "12abc", "abc"]) {
    await widthInput.fill(value);
    await assertSizeFieldInvalid(page, "resize-width", true);
    await assertSizeFieldInvalid(page, "resize-height", false);
    await expect(heightInput).toHaveValue("32");
    await expect(resizeButton).toBeDisabled();
  }

  // Tab from the field to its error icon: the focus opens the tooltip, leaving closes it.
  await widthInput.focus();
  await page.keyboard.press("Tab");
  await expect(widthError).toBeFocused();
  await assertTooltip(page, SIZE_MESSAGE);
  await widthInput.focus();
  await assertTooltip(page, null);

  // Pressing Enter in the invalid field doesn't resize the sprite or close the drawer.
  await widthInput.press("Enter");
  await assertSpriteSize(page, 32, 32);
  expect(await isSettingsDrawerExpanded(page)).toBe(true);

  // An invalid height is shown too.
  await page.locator('.resize-ratio-checkbox').uncheck();
  await widthInput.fill("64");
  await heightInput.fill("0");
  await assertSizeFieldInvalid(page, "resize-width", false);
  await assertSizeFieldInvalid(page, "resize-height", true);
  await expect(resizeButton).toBeDisabled();

  // Turning the ratio back on with a too large width leaves the height as it is.
  await heightInput.fill("48");
  await widthInput.fill("5000");
  await page.locator('.resize-ratio-checkbox').check();
  await expect(heightInput).toHaveValue("48");
  await assertSizeFieldInvalid(page, "resize-height", false);
  await page.locator('.resize-ratio-checkbox').uncheck();

  // Valid sizes again: the sprite can be resized.
  await widthInput.fill("64");
  await heightInput.fill("48");
  await expect(resizeButton).toBeEnabled();
  await resizeButton.click();
  await assertSpriteSize(page, 64, 48);
  expect(errors).toEqual([]);
});
