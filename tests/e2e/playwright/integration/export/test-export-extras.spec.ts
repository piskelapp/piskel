import test, { expect } from "@playwright/test";
import fs from 'fs/promises';
import {
  assertColorRows,
  assertCurrentLayer,
  assertFrameCount,
  assertNumberFieldInvalid,
  clickTool,
  downloadGifExport,
  downloadPngExport,
  drawAtPixel,
  getAddFrameButton,
  getAddLayerButton,
  gridFromColorRows,
  openEditor,
  openExportSettingsPanel,
  readPngColorRows,
  selectExportTab,
  setPiskelFromGrid,
  setPrimaryColor,
  testId,
  waitForEditorReady,
} from "../../testutils";

const RESOLUTION_MESSAGE = 'From 1 to 4096 (no decimals)';

// The sprites are 2x2 or 4x4, so that the exported images read at a glance.

/** A 2x2 sprite with two red pixels on a diagonal */
const RED_DIAGONAL = [
  'R.',
  '.R',
];

test.describe('Export extras — GIF loop toggle', () => {

  test('GIF repeat checkbox should be present and toggleable', { tag: ['@export.gif-loop'] }, async ({ page }) => {
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(RED_DIAGONAL));
    await openExportSettingsPanel(page);
    await selectExportTab(page, 'gif');

    // The GIF loops by default: it holds the NETSCAPE2.0 block that sets the loops.
    const repeatCheckbox = testId(page, 'gif-loop-checkbox');
    await expect(repeatCheckbox).toBeChecked();
    expect((await downloadGifExport(page)).file.includes('NETSCAPE2.0')).toBe(true);

    // Uncheck it: the GIF plays once.
    await repeatCheckbox.uncheck();
    await expect(repeatCheckbox).not.toBeChecked();
    expect((await downloadGifExport(page)).file.includes('NETSCAPE2.0')).toBe(false);

    // Check it again: the GIF loops again.
    await repeatCheckbox.check();
    await expect(repeatCheckbox).toBeChecked();
    expect((await downloadGifExport(page)).file.includes('NETSCAPE2.0')).toBe(true);
  });

  test('downloading a GIF should produce a valid file', { tag: ['@export.gif'] }, async ({ page }) => {
    // A frame with two red pixels, and a second one with a blue pixel.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(RED_DIAGONAL));
    await getAddFrameButton(page).click();
    await assertFrameCount(page, 2);
    await setPrimaryColor(page, '#0000FF');
    await clickTool(page, 'tool-pen');
    await drawAtPixel(page, 0, 0);
    await assertColorRows(page, [
      'B.',
      '..',
    ], { frameIndex: 1 });

    // Download the GIF.
    await openExportSettingsPanel(page);
    await selectExportTab(page, 'gif');
    const downloadPromise = page.waitForEvent('download');
    await testId(page, 'gif-download-button').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.gif$/i);

    // It's a GIF file, starting with "GIF87a" or "GIF89a".
    const file = await fs.readFile(await download.path());
    expect(file.subarray(0, 6).toString('ascii')).toMatch(/^GIF8[79]a$/);

    // It has both frames.
    const { frames } = await downloadGifExport(page);
    expect(frames).toEqual([
      RED_DIAGONAL,
      [
        'B.',
        '..',
      ],
    ]);
  });
});

test.describe('Export extras — ZIP layer names', () => {

  test('use layer names checkbox should appear when split by layers is checked', { tag: ['@export.zip-layer-names'] }, async ({ page }) => {
    // A sprite with two layers, so that splitting by layers makes sense.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(RED_DIAGONAL));
    await getAddLayerButton(page).click();
    await assertCurrentLayer(page, 1);

    await openExportSettingsPanel(page);
    await selectExportTab(page, 'zip');
    const splitLayersCheckbox = page.locator('.zip-split-layers-checkbox');
    const useLayerNamesContainer = page.locator('.use-layer-names-container');
    const useLayerNamesCheckbox = page.locator('.zip-use-layer-names-checkbox');

    // Splitting by layers is off by default, and the layer names option is hidden.
    await expect(splitLayersCheckbox).not.toBeChecked();
    await expect(useLayerNamesContainer).toBeHidden();

    // Split by layers: the layer names option shows, and can be checked.
    await splitLayersCheckbox.check();
    await expect(useLayerNamesContainer).toBeVisible();
    await useLayerNamesCheckbox.check();
    await expect(useLayerNamesCheckbox).toBeChecked();

    // Stop splitting by layers: the option is hidden again.
    await splitLayersCheckbox.uncheck();
    await expect(useLayerNamesContainer).toBeHidden();
  });
});

test.describe('Export extras — scale slider', () => {

  test('scale slider should sync with width/height inputs', { tag: ['@export.scale', '@export.resolution'] }, async ({ page }) => {
    // A 2x2 sprite with a red pixel: at a scale of 1, the export is 2x2.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows([
      'R.',
      '..',
    ]));
    await openExportSettingsPanel(page);
    const widthInput = testId(page, 'export-width-input');
    const heightInput = testId(page, 'export-height-input');
    await expect(widthInput).toHaveValue('2');
    await expect(heightInput).toHaveValue('2');

    // A scale of 2 makes it 4x4.
    await testId(page, 'export-scale-slider').fill('2');
    await expect(widthInput).toHaveValue('4');
    await expect(heightInput).toHaveValue('4');

    // The PNG tab shows that size, and the PNG has each pixel twice as large.
    await selectExportTab(page, 'png');
    await expect(page.locator('.png-export-dimension-info')).toContainText('4');
    const downloadPromise = page.waitForEvent('download');
    await testId(page, 'png-download-button').click();
    const download = await downloadPromise;
    expect(readPngColorRows(await fs.readFile(await download.path()))).toEqual([
      'RR..',
      'RR..',
      '....',
      '....',
    ]);
  });

  test('changing width input should update scale and height', { tag: ['@export.resolution', '@export.resolution-invalid'] }, async ({ page }) => {
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows([
      'R...',
      '....',
      '....',
      '....',
    ]));
    await openExportSettingsPanel(page);

    // Type a width of 8, twice the size of the sprite: the height follows, and the
    // scale is 2.
    const widthInput = testId(page, 'export-width-input');
    await widthInput.fill('8');
    await widthInput.dispatchEvent('change');
    await expect(testId(page, 'export-height-input')).toHaveValue('8');
    await expect(testId(page, 'export-scale-text')).toContainText('2');
    await assertNumberFieldInvalid(page, 'export-width-input', 'export-width-error', false, RESOLUTION_MESSAGE);

    // Letters in the width: it shows the error icon, the height and the scale stay.
    await widthInput.fill('abc');
    await assertNumberFieldInvalid(page, 'export-width-input', 'export-width-error', true, RESOLUTION_MESSAGE);
    await assertNumberFieldInvalid(page, 'export-height-input', 'export-height-error', false, RESOLUTION_MESSAGE);
    await expect(testId(page, 'export-height-input')).toHaveValue('8');
    await expect(testId(page, 'export-scale-text')).toContainText('2');

    // The PNG export keeps the last valid resolution, 8x8.
    const png = await downloadPngExport(page);
    expect(png.width).toBe(8);
    expect(png.height).toBe(8);

    // Moving the scale slider to 3 replaces the letters with a valid 12x12 resolution:
    // neither field shows the error icon any more.
    await testId(page, 'export-scale-slider').fill('3');
    await expect(widthInput).toHaveValue('12');
    await expect(testId(page, 'export-height-input')).toHaveValue('12');
    await expect(testId(page, 'export-scale-text')).toContainText('3');
    await assertNumberFieldInvalid(page, 'export-width-input', 'export-width-error', false, RESOLUTION_MESSAGE);
    await assertNumberFieldInvalid(page, 'export-height-input', 'export-height-error', false, RESOLUTION_MESSAGE);

    // Letters in the height, then the scale slider back to 2: the height is valid again too.
    const heightInput = testId(page, 'export-height-input');
    await heightInput.fill('abc');
    await assertNumberFieldInvalid(page, 'export-height-input', 'export-height-error', true, RESOLUTION_MESSAGE);
    await testId(page, 'export-scale-slider').fill('2');
    await expect(widthInput).toHaveValue('8');
    await expect(heightInput).toHaveValue('8');
    await assertNumberFieldInvalid(page, 'export-width-input', 'export-width-error', false, RESOLUTION_MESSAGE);
    await assertNumberFieldInvalid(page, 'export-height-input', 'export-height-error', false, RESOLUTION_MESSAGE);
  });

  test('a width larger than 4096 is invalid and the exports keep the last valid size', { tag: ['@export.resolution', '@export.resolution-invalid'] }, async ({ page }) => {
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows([
      'R...',
      '....',
      '....',
      '....',
    ]));
    await openExportSettingsPanel(page);

    const widthInput = testId(page, 'export-width-input');
    await widthInput.fill('8');
    await widthInput.dispatchEvent('change');
    await expect(testId(page, 'export-height-input')).toHaveValue('8');

    // Just over the limit: the width shows the error icon, the height and the scale stay.
    await widthInput.fill('4097');
    await assertNumberFieldInvalid(page, 'export-width-input', 'export-width-error', true, RESOLUTION_MESSAGE);
    await assertNumberFieldInvalid(page, 'export-height-input', 'export-height-error', false, RESOLUTION_MESSAGE);
    await expect(testId(page, 'export-height-input')).toHaveValue('8');
    await expect(testId(page, 'export-scale-text')).toContainText('2');

    // A huge width: the GIF and PNG exports are still 8x8.
    await widthInput.fill('99999999999');
    await assertNumberFieldInvalid(page, 'export-width-input', 'export-width-error', true, RESOLUTION_MESSAGE);
    const gif = await downloadGifExport(page);
    expect(gif.width).toBe(8);
    expect(gif.height).toBe(8);
    const png = await downloadPngExport(page);
    expect(png.width).toBe(8);
    expect(png.height).toBe(8);

    // The limit itself is valid, and the height follows.
    await widthInput.fill('4096');
    await expect(testId(page, 'export-height-input')).toHaveValue('4096');
    await assertNumberFieldInvalid(page, 'export-width-input', 'export-width-error', false, RESOLUTION_MESSAGE);
    await assertNumberFieldInvalid(page, 'export-height-input', 'export-height-error', false, RESOLUTION_MESSAGE);
  });

  test('the scale slider and the resolution should stop at 4096 for a large sprite', { tag: ['@export.scale', '@export.resolution-invalid'] }, async ({ page }) => {
    // A sprite 1 pixel wide and 130 pixels tall: the largest scale within 4096 is 31x.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(Array(130).fill('R')));
    await openExportSettingsPanel(page);
    const widthInput = testId(page, 'export-width-input');
    const heightInput = testId(page, 'export-height-input');

    // Move the scale slider to its end: it stops at 31x, a 31x4030 resolution.
    await testId(page, 'export-scale-slider').press('End');
    await expect(widthInput).toHaveValue('31');
    await expect(heightInput).toHaveValue('4030');
    await expect(testId(page, 'export-scale-text')).toContainText('31');

    // A width of 32 is valid, but makes the height 4160: the height shows the
    // error icon, and the PNG export keeps the last valid resolution.
    await widthInput.fill('32');
    await expect(heightInput).toHaveValue('4160');
    await assertNumberFieldInvalid(page, 'export-width-input', 'export-width-error', false, RESOLUTION_MESSAGE);
    await assertNumberFieldInvalid(page, 'export-height-input', 'export-height-error', true, RESOLUTION_MESSAGE);
    const png = await downloadPngExport(page);
    expect(png.width).toBe(31);
    expect(png.height).toBe(4030);

    // Press End on the slider, which already shows 31x: the resolution is
    // 31x4030 again, and neither field shows the error icon.
    await testId(page, 'export-scale-slider').press('End');
    await expect(widthInput).toHaveValue('31');
    await expect(heightInput).toHaveValue('4030');
    await assertNumberFieldInvalid(page, 'export-width-input', 'export-width-error', false, RESOLUTION_MESSAGE);
    await assertNumberFieldInvalid(page, 'export-height-input', 'export-height-error', false, RESOLUTION_MESSAGE);
  });

  test('the saved scale and a typed resolution should stay within the scale slider and 4096', { tag: ['@export.scale', '@export.free-scale', '@export.saved'] }, async ({ page }) => {
    // Export a 2x2 sprite at 32x: the scale of 32 is saved.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(['R.', '..']));
    await openExportSettingsPanel(page);
    await testId(page, 'export-scale-slider').fill('32');
    await expect(testId(page, 'export-width-input')).toHaveValue('64');

    // Reload, switch to a sprite 130 pixels wide and 1 pixel tall, and open the
    // export drawer again: the slider stops at 31x, and the saved scale gives way to it.
    await page.reload();
    await waitForEditorReady(page);
    await setPiskelFromGrid(page, gridFromColorRows(['R'.repeat(130)]));
    await openExportSettingsPanel(page);
    const widthInput = testId(page, 'export-width-input');
    await expect(widthInput).toHaveValue('4030');
    await expect(testId(page, 'export-scale-text')).toContainText('31');

    // Type a width of 4096, a scale of 31.5x: the width stays, the height follows.
    await widthInput.fill('4096');
    await widthInput.dispatchEvent('change');
    await expect(widthInput).toHaveValue('4096');
    await expect(testId(page, 'export-height-input')).toHaveValue('32');
    await expect(testId(page, 'export-scale-text')).toContainText('31.5');
    const png = await downloadPngExport(page);
    expect(png.width).toBe(4096);

    // Reload with the 2x2 sprite: the saved scale is still 32x.
    await page.reload();
    await waitForEditorReady(page);
    await setPiskelFromGrid(page, gridFromColorRows(['R.', '..']));
    await openExportSettingsPanel(page);
    await expect(testId(page, 'export-width-input')).toHaveValue('64');
    await expect(testId(page, 'export-scale-text')).toContainText('32');
  });

  test('a sprite larger than 4096 should be exported at its own size', { tag: ['@export.resolution-invalid'] }, async ({ page }) => {
    // A sprite 4100 pixels wide and 1 pixel tall, as an imported image can be:
    // the export drawer opens at 1x, with a valid resolution.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(['R'.repeat(4100)]));
    await openExportSettingsPanel(page);
    const widthInput = testId(page, 'export-width-input');
    await expect(widthInput).toHaveValue('4100');
    await expect(testId(page, 'export-height-input')).toHaveValue('1');
    const message = 'From 1 to 4100 (no decimals)';
    await assertNumberFieldInvalid(page, 'export-width-input', 'export-width-error', false, message);

    // One more pixel is invalid; the PNG export stays at the sprite's size.
    await widthInput.fill('4101');
    await assertNumberFieldInvalid(page, 'export-width-input', 'export-width-error', true, message);
    const png = await downloadPngExport(page);
    expect(png.width).toBe(4100);
    expect(png.height).toBe(1);
  });
});
