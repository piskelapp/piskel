import test, { expect, Page } from "@playwright/test";
import {
  openEditor,
  getCurrentPiskelFrameCount,
  getCurrentFrameIndex,
  testId,
  setPrimaryColor,
  drawAtPixel,
  clickTool,
  getFrameTiles,
  getAddFrameButton,
  assertCurrentFrame,
  assertCurrentLayer,
  assertFrameCount,
  assertFrameNumbers,
  assertFrameThumbnail,
  createThreeFrames,
  deleteFrame,
  doubleClickDeleteFrame,
  getAddLayerButton,
  gridFromRows,
  PIXEL_IN_FIRST_COLUMN,
  PIXEL_IN_SECOND_COLUMN,
  PIXEL_IN_THIRD_COLUMN,
  assertColorRows,
  readPixelRows,
  selectBottomLayer,
  selectFrame,
  setPiskelFromGrid,
  assertHiddenFrames,
  dragFrame,
  duplicateFrame,
  toggleFrameVisibility,
  undo,
  waitForGrid,
} from "../../testutils";

/** An empty 10x10 frame */
const EMPTY = [
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
];

/** 10x10 frames with a single red, green or blue pixel at (0,0) */
const RED_FRAME = [
  'R.........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
];
const GREEN_FRAME = [
  'G.........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
];
const BLUE_FRAME = [
  'B.........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
];

/** Draw a red, a green and a blue frame (or only the first `count` ones), with a pixel at (0,0). */
const drawRedGreenBlueFrames = async (page: Page, count = 3) => {
  const frames: [string, string[]][] = [
    ['#FF0000', RED_FRAME],
    ['#00FF00', GREEN_FRAME],
    ['#0000FF', BLUE_FRAME],
  ];
  await setPiskelFromGrid(page, gridFromRows(EMPTY));
  await clickTool(page, 'tool-pen');
  for (let i = 0; i < count; i++) {
    if (i > 0) {
      await getAddFrameButton(page).click();
      await assertFrameCount(page, i + 1);
    }
    const [color, grid] = frames[i];
    await setPrimaryColor(page, color);
    await drawAtPixel(page, 0, 0);
    await assertColorRows(page, grid, { frameIndex: i });
  }
};

test.describe('Frame operations', () => {

  test('should start with one frame', { tag: ['@frames.at-least-one'] }, async ({ page }) => {
    await openEditor(page);
    expect(await getCurrentPiskelFrameCount(page)).toBe(1);
    await assertFrameCount(page, 1);
  });

  test('should add a new frame', { tag: ['@frames.add'] }, async ({ page }) => {
    await openEditor(page);

    await getAddFrameButton(page).click();

    expect(await getCurrentPiskelFrameCount(page)).toBe(2);
    await assertFrameCount(page, 2);
  });

  test('should select a frame by clicking', { tag: ['@frames.select'] }, async ({ page }) => {
    await openEditor(page);

    // Add a second frame
    await getAddFrameButton(page).click();
    expect(await getCurrentPiskelFrameCount(page)).toBe(2);

    // Click on the first frame tile (index 0)
    await selectFrame(page, 0);
    expect(await getCurrentFrameIndex(page)).toBe(0);

    // Click on the second frame tile (index 1)
    await selectFrame(page, 1);
    expect(await getCurrentFrameIndex(page)).toBe(1);
  });

  test('should duplicate a frame', { tag: ['@frames.duplicate'] }, async ({ page }) => {
    // Draw a red pixel in the first frame, so the copy has content.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromRows(EMPTY));
    await clickTool(page, 'tool-pen');
    await setPrimaryColor(page, '#FF0000');
    await drawAtPixel(page, 0, 0);
    await assertColorRows(page, RED_FRAME);

    // Duplicate it with the button of its tile.
    await getFrameTiles(page).nth(0).hover();
    await testId(page, 'duplicate-frame-button').nth(0).click();
    await assertFrameCount(page, 2);

    // The copy has the same red pixel.
    await assertColorRows(page, RED_FRAME, { frameIndex: 1 });
  });

  test('should delete the last frame', { tag: ['@frames.delete'] }, async ({ page }) => {
    await openEditor(page);

    // Add a second frame
    await getAddFrameButton(page).click();
    expect(await getCurrentPiskelFrameCount(page)).toBe(2);

    // Hover on frame tile 1 and delete it
    await deleteFrame(page, 1);

    expect(await getCurrentPiskelFrameCount(page)).toBe(1);
    await assertFrameCount(page, 1);
  });

  test('should delete the first frame and keep the second', { tag: ['@frames.delete'] }, async ({ page }) => {
    // Draw a red pixel in the first frame.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromRows(EMPTY));
    await clickTool(page, 'tool-pen');
    await setPrimaryColor(page, '#FF0000');
    await drawAtPixel(page, 0, 0);
    await assertColorRows(page, RED_FRAME);

    // Add a second frame, with a green pixel.
    await getAddFrameButton(page).click();
    await assertFrameCount(page, 2);
    await setPrimaryColor(page, '#00FF00');
    await drawAtPixel(page, 0, 0);
    await assertColorRows(page, GREEN_FRAME, { frameIndex: 1 });

    // Delete the red frame: only the green one is left.
    await deleteFrame(page, 0);
    await assertFrameCount(page, 1);
    expect(await getCurrentPiskelFrameCount(page)).toBe(1);
    await assertColorRows(page, GREEN_FRAME);
  });

  test('should delete a middle frame', { tag: ['@frames.delete'] }, async ({ page }) => {
    // Draw a red, a green and a blue frame.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromRows(EMPTY));
    await clickTool(page, 'tool-pen');
    await setPrimaryColor(page, '#FF0000');
    await drawAtPixel(page, 0, 0);
    await assertColorRows(page, RED_FRAME, { frameIndex: 0 });
    await getAddFrameButton(page).click();
    await assertFrameCount(page, 2);
    await setPrimaryColor(page, '#00FF00');
    await drawAtPixel(page, 0, 0);
    await assertColorRows(page, GREEN_FRAME, { frameIndex: 1 });
    await getAddFrameButton(page).click();
    await assertFrameCount(page, 3);
    await setPrimaryColor(page, '#0000FF');
    await drawAtPixel(page, 0, 0);
    await assertColorRows(page, BLUE_FRAME, { frameIndex: 2 });

    // Delete the green frame: the red and the blue ones are left.
    await deleteFrame(page, 1);
    await assertFrameCount(page, 2);
    await assertColorRows(page, RED_FRAME, { frameIndex: 0 });
    await assertColorRows(page, BLUE_FRAME, { frameIndex: 1 });
  });

  test('should delete two frames on a double click', { tag: ['@frames.delete', '@frames.fast-clicks'] }, async ({ page }) => {
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));

    // Draw a red, a green and a blue frame.
    await openEditor(page);
    await drawRedGreenBlueFrames(page);

    // Double-click the delete action of the red frame: the first click deletes
    // it, the second one deletes the green frame, which moved up under the pointer.
    await doubleClickDeleteFrame(page, 0);
    await assertFrameCount(page, 1);
    expect(await getCurrentPiskelFrameCount(page)).toBe(1);
    await assertColorRows(page, BLUE_FRAME);
    expect(errors).toEqual([]);
  });

  test('should keep the last frame on a double click', { tag: ['@frames.at-least-one', '@frames.fast-clicks'] }, async ({ page }) => {
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));

    // Draw a red and a green frame.
    await openEditor(page);
    await drawRedGreenBlueFrames(page, 2);

    // Double-click the delete action of the red frame: the first click deletes
    // it, the second one lands on the green frame, the only one left.
    await doubleClickDeleteFrame(page, 0);
    await assertFrameCount(page, 1);
    expect(await getCurrentPiskelFrameCount(page)).toBe(1);
    await assertColorRows(page, GREEN_FRAME);
    expect(errors).toEqual([]);

    // The list still works: add a frame.
    await getAddFrameButton(page).click();
    await assertFrameCount(page, 2);
  });

  test('should add multiple frames', { tag: ['@frames.add'] }, async ({ page }) => {
    await openEditor(page);

    // Add three frames.
    await getAddFrameButton(page).click();
    await getAddFrameButton(page).click();
    await getAddFrameButton(page).click();

    expect(await getCurrentPiskelFrameCount(page)).toBe(4);
    await assertFrameCount(page, 4);
  });

  test('should navigate frames with keyboard shortcuts', { tag: ['@frames.navigate'] }, async ({ page }) => {
    await openEditor(page);

    // Add frames
    await getAddFrameButton(page).click();
    await getAddFrameButton(page).click();
    expect(await getCurrentPiskelFrameCount(page)).toBe(3);

    // Select first frame
    await selectFrame(page, 0);
    expect(await getCurrentFrameIndex(page)).toBe(0);

    // Navigate down (next frame)
    await page.keyboard.press('ArrowDown');
    expect(await getCurrentFrameIndex(page)).toBe(1);

    await page.keyboard.press('ArrowDown');
    expect(await getCurrentFrameIndex(page)).toBe(2);

    // Navigate up (previous frame)
    await page.keyboard.press('ArrowUp');
    expect(await getCurrentFrameIndex(page)).toBe(1);
  });

  test('should add a new frame with N shortcut', { tag: ['@frames.add-shortcut'] }, async ({ page }) => {
    await openEditor(page);
    expect(await getCurrentPiskelFrameCount(page)).toBe(1);

    // Press N to add a frame.
    await page.keyboard.press('n');
    await assertFrameCount(page, 2);
  });

  test('should duplicate frame with content via UI button', { tag: ['@frames.duplicate'] }, async ({ page }) => {
    // Draw a black pixel, the default primary color, in the first frame.
    const blackPixel = [
      '..........',
      '.K........',
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
    ];
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromRows(EMPTY));
    await clickTool(page, 'tool-pen');
    await drawAtPixel(page, 1, 1);
    await assertColorRows(page, blackPixel);

    // Duplicate it with the button of its tile.
    await getFrameTiles(page).nth(0).hover();
    await testId(page, 'duplicate-frame-button').nth(0).click();
    await assertFrameCount(page, 2);

    // The copy has the same black pixel.
    await assertColorRows(page, blackPixel, { frameIndex: 1 });
  });

  test('should duplicate a middle frame and insert after it', { tag: ['@frames.duplicate'] }, async ({ page }) => {
    // Draw a red, a green and a blue frame.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromRows(EMPTY));
    await clickTool(page, 'tool-pen');
    await setPrimaryColor(page, '#FF0000');
    await drawAtPixel(page, 0, 0);
    await assertColorRows(page, RED_FRAME, { frameIndex: 0 });
    await getAddFrameButton(page).click();
    await assertFrameCount(page, 2);
    await setPrimaryColor(page, '#00FF00');
    await drawAtPixel(page, 0, 0);
    await assertColorRows(page, GREEN_FRAME, { frameIndex: 1 });
    await getAddFrameButton(page).click();
    await assertFrameCount(page, 3);
    await setPrimaryColor(page, '#0000FF');
    await drawAtPixel(page, 0, 0);
    await assertColorRows(page, BLUE_FRAME, { frameIndex: 2 });

    // Duplicate the green frame: the copy is inserted right after it.
    await duplicateFrame(page, 1);
    await assertFrameCount(page, 4);
    await assertColorRows(page, RED_FRAME, { frameIndex: 0 });
    await assertColorRows(page, GREEN_FRAME, { frameIndex: 1 });
    await assertColorRows(page, GREEN_FRAME, { frameIndex: 2 });
    await assertColorRows(page, BLUE_FRAME, { frameIndex: 3 });
  });

  // ─── Selection after a delete ─────────────────────────────────

  test('deleting the last frame should select the previous one', { tag: ['@frames.delete-selection'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);

    // Delete the last frame, which is the current one.
    await assertCurrentFrame(page, 2);
    await deleteFrame(page, 2);
    await assertFrameCount(page, 2);

    // The previous frame is selected.
    await assertCurrentFrame(page, 1);
    expect(await readPixelRows(page, 10, 10, 0, 1)).toEqual(PIXEL_IN_SECOND_COLUMN);
  });

  test('deleting a middle frame should select the previous one', { tag: ['@frames.delete-selection'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);

    // Delete the middle frame, after selecting it.
    await selectFrame(page, 1);
    await deleteFrame(page, 1);
    await assertFrameCount(page, 2);

    // The previous frame is selected.
    await assertCurrentFrame(page, 0);
    expect(await readPixelRows(page, 10, 10, 0, 0)).toEqual(PIXEL_IN_FIRST_COLUMN);
  });

  test('deleting the first frame should select the new first frame', { tag: ['@frames.delete-selection'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);

    // Delete the first frame, after selecting it.
    await selectFrame(page, 0);
    await deleteFrame(page, 0);
    await assertFrameCount(page, 2);

    // The frame that was second is now first, and selected.
    await assertCurrentFrame(page, 0);
    expect(await readPixelRows(page, 10, 10, 0, 0)).toEqual(PIXEL_IN_SECOND_COLUMN);
  });

  // ─── Layers ───────────────────────────────────────────────────

  test('adding and deleting a frame should affect all layers', { tag: ['@frames.all-layers'] }, async ({ page }) => {
    // Start from an empty sprite with two layers.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromRows(EMPTY));
    await getAddLayerButton(page).click();
    await assertCurrentLayer(page, 1);

    // Add a frame: both layers get it, empty.
    await getAddFrameButton(page).click();
    await assertFrameCount(page, 2);
    expect(await readPixelRows(page, 10, 10, 0, 1)).toEqual(EMPTY);
    expect(await readPixelRows(page, 10, 10, 1, 1)).toEqual(EMPTY);

    // Draw in the new frame of the top layer.
    await clickTool(page, 'tool-pen');
    await drawAtPixel(page, 0, 0);
    expect(await readPixelRows(page, 10, 10, 1, 1)).toEqual(PIXEL_IN_FIRST_COLUMN);

    // Draw in the new frame of the bottom layer.
    await selectBottomLayer(page);
    await drawAtPixel(page, 1, 0);
    expect(await readPixelRows(page, 10, 10, 0, 1)).toEqual(PIXEL_IN_SECOND_COLUMN);

    // Delete the first frame: both layers lose it, and keep their second frame.
    await deleteFrame(page, 0);
    await assertFrameCount(page, 1);
    expect(await readPixelRows(page, 10, 10, 0, 0)).toEqual(PIXEL_IN_SECOND_COLUMN);
    expect(await readPixelRows(page, 10, 10, 1, 0)).toEqual(PIXEL_IN_FIRST_COLUMN);
  });

  test('a new layer should have as many frames as the sprite', { tag: ['@frames.all-layers'] }, async ({ page }) => {
    // Start from an empty sprite with two frames.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromRows(EMPTY));
    await getAddFrameButton(page).click();
    await assertFrameCount(page, 2);

    // Add a layer: it has the two frames too.
    await getAddLayerButton(page).click();
    await assertCurrentLayer(page, 1);
    expect(await readPixelRows(page, 10, 10, 1, 0)).toEqual(EMPTY);
    expect(await readPixelRows(page, 10, 10, 1, 1)).toEqual(EMPTY);
  });

  // ─── Tiles ────────────────────────────────────────────────────

  test('tiles should show the number and the thumbnail of each frame', { tag: ['@frames.tiles'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);

    await assertFrameNumbers(page, ['1', '2', '3']);
    await assertFrameThumbnail(page, 0, PIXEL_IN_FIRST_COLUMN);
    await assertFrameThumbnail(page, 1, PIXEL_IN_SECOND_COLUMN);
    await assertFrameThumbnail(page, 2, PIXEL_IN_THIRD_COLUMN);

    // Delete the first frame: the other tiles move up and get a new number.
    await deleteFrame(page, 0);
    await assertFrameCount(page, 2);
    await assertFrameNumbers(page, ['1', '2']);
    await assertFrameThumbnail(page, 0, PIXEL_IN_SECOND_COLUMN);
    await assertFrameThumbnail(page, 1, PIXEL_IN_THIRD_COLUMN);
  });

  test('thumbnails should show the current layer', { tag: ['@frames.tiles'] }, async ({ page }) => {
    // Start from a sprite with a pixel in the bottom layer.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromRows(EMPTY));
    await clickTool(page, 'tool-pen');
    await drawAtPixel(page, 0, 0);
    expect(await readPixelRows(page, 10, 10, 0, 0)).toEqual(PIXEL_IN_FIRST_COLUMN);
    await assertFrameThumbnail(page, 0, PIXEL_IN_FIRST_COLUMN);

    // Add a layer: it is empty, and so is the thumbnail.
    await getAddLayerButton(page).click();
    await assertCurrentLayer(page, 1);
    await assertFrameThumbnail(page, 0, EMPTY);

    // Draw in the new layer.
    await drawAtPixel(page, 1, 0);
    expect(await readPixelRows(page, 10, 10, 1, 0)).toEqual(PIXEL_IN_SECOND_COLUMN);
    await assertFrameThumbnail(page, 0, PIXEL_IN_SECOND_COLUMN);

    // Go back to the bottom layer: the thumbnail follows.
    await selectBottomLayer(page);
    await assertFrameThumbnail(page, 0, PIXEL_IN_FIRST_COLUMN);
  });

  // ─── Overflow ─────────────────────────────────────────────────

  test('a long frames list should scroll, with hints at the top and bottom', { tag: ['@frames.overflow'] }, async ({ page }) => {
    await openEditor(page);
    const topHint = testId(page, 'frame-list-top-hint');
    const bottomHint = testId(page, 'frame-list-bottom-hint');

    // With a single frame there is nothing to scroll, so no hint is visible.
    await expect(topHint).not.toBeInViewport();
    await expect(bottomHint).not.toBeInViewport();

    // Add frames until they don't fit: only the bottom hint is visible.
    for (let count = 2; count <= 15; count++) {
      await page.keyboard.press('n');
      await assertFrameCount(page, count);
    }
    await expect(getFrameTiles(page).first()).toBeInViewport();
    await expect(getFrameTiles(page).last()).not.toBeInViewport();
    await expect(topHint).not.toBeInViewport();
    await expect(bottomHint).toBeInViewport();

    // Scroll a little: there is more content both ways, so both hints are visible.
    await getFrameTiles(page).first().hover();
    await page.mouse.wheel(0, 200);
    await expect(topHint).toBeInViewport();
    await expect(bottomHint).toBeInViewport();

    // Scroll to the end: only the top hint is visible.
    await page.mouse.wheel(0, 100000);
    await expect(getFrameTiles(page).last()).toBeInViewport();
    await expect(getFrameTiles(page).first()).not.toBeInViewport();
    await expect(topHint).toBeInViewport();
    await expect(bottomHint).not.toBeInViewport();
  });

  // Each operation applies to the three frames of createThreeFrames, with the
  // third frame current.
  const frameOperations: Array<{
    name: string;
    change: (page: Page) => Promise<void>;
    assertChanged: (page: Page) => Promise<void>;
  }> = [
    {
      name: 'adding a frame',
      change: (page) => getAddFrameButton(page).click(),
      assertChanged: (page) => assertFrameCount(page, 4),
    },
    {
      name: 'inserting a frame after the first one with N',
      change: async (page) => {
        await selectFrame(page, 0);
        await page.keyboard.press('n');
      },
      assertChanged: async (page) => {
        await assertFrameCount(page, 4);
        await waitForGrid(page, 10, 10, EMPTY, { frameIndex: 1 });
        await waitForGrid(page, 10, 10, PIXEL_IN_SECOND_COLUMN, { frameIndex: 2 });
      },
    },
    {
      name: 'duplicating a frame',
      change: (page) => duplicateFrame(page, 0),
      assertChanged: (page) => assertFrameCount(page, 4),
    },
    {
      name: 'deleting a frame',
      change: (page) => deleteFrame(page, 0),
      assertChanged: (page) => assertFrameCount(page, 2),
    },
    {
      name: 'moving a frame',
      change: (page) => dragFrame(page, 0, 2),
      assertChanged: (page) => waitForGrid(page, 10, 10, PIXEL_IN_FIRST_COLUMN, { frameIndex: 2 }),
    },
    {
      name: 'hiding a frame',
      change: (page) => toggleFrameVisibility(page, 1),
      assertChanged: (page) => assertHiddenFrames(page, [1]),
    },
  ];
  for (const { name, change, assertChanged } of frameOperations) {
    test(`undo should revert ${name} in one step`, { tag: ['@frames.undo'] }, async ({ page }) => {
      // Three frames, with a pixel each.
      await openEditor(page);
      await createThreeFrames(page);

      await change(page);
      await assertChanged(page);

      // Undo reverts the operation only: the pixel drawn before it is still there.
      await undo(page);
      await assertFrameCount(page, 3);
      await assertHiddenFrames(page, []);
      await waitForGrid(page, 10, 10, PIXEL_IN_FIRST_COLUMN, { frameIndex: 0 });
      await waitForGrid(page, 10, 10, PIXEL_IN_SECOND_COLUMN, { frameIndex: 1 });
      await waitForGrid(page, 10, 10, PIXEL_IN_THIRD_COLUMN, { frameIndex: 2 });
    });
  }
});
