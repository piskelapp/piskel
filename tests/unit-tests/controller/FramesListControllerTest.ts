import { FramesListController } from "@/controller/FramesListController";
import { PiskelController } from "@/controller/piskel/PiskelController";
import { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { Frame } from "@/model/Frame";
import { Layer } from "@/model/Layer";
import { Piskel } from "@/model/Piskel";
import { afterEach, describe, expect, it } from "vitest";

// The frames list only renumbers its tiles on the next redraw. These tests
// click several tile actions without any redraw in between, as happens when a
// user clicks faster than the list redraws. Clicking two different tiles that
// fast can't be done reliably in an e2e test.
describe("FramesListController clicks before a redraw", function () {
  let container: HTMLElement;
  let piskelController: PiskelController;
  let frameColors: number[];

  const createFramesList = function (frameCount: number) {
    const frames = [];
    frameColors = [];
    for (let i = 0; i < frameCount; i++) {
      const frame = new Frame(2, 2);
      // A different first pixel for each frame, to recognize them and their copies.
      frame.setPixel(0, 0, "#0000" + (10 + i));
      frames.push(frame);
      frameColors.push(frame.getPixel(0, 0) as number);
    }
    const piskel = Piskel.fromLayers([Layer.fromFrames("layer", frames)], 12, {
      name: "piskel",
      description: "desc"
    });
    piskelController = new PiskelController(piskel);

    container = document.createElement("div");
    container.innerHTML =
      '<div class="top-overflow"></div>' +
      '<div id="preview-list-scroller"><ul id="preview-list"></ul></div>';
    document.body.appendChild(container);

    const framesList = new FramesListController(
      new PublicPiskelController(piskelController),
      container
    );
    framesList.init();
    framesList.render();
  };

  /** The button of a tile action, as the tiles are in the page right now. */
  const tileButton = function (action: string, tileIndex: number) {
    return container.querySelectorAll<HTMLElement>(
      '.preview-tile [data-tile-action="' + action + '"]'
    )[tileIndex];
  };

  const firstPixelOfEachFrame = function () {
    return piskelController
      .getCurrentLayer()
      .getFrames()
      .map((frame) => frame.getPixel(0, 0));
  };

  afterEach(function () {
    container.remove();
  });

  it("deletes the frame of each tile that was clicked", function () {
    createFramesList(3);
    const [, , third] = frameColors;

    // Delete the first frame, then the frame now shown at its place.
    tileButton("delete", 0).click();
    tileButton("delete", 0).click();

    expect(firstPixelOfEachFrame()).toEqual([third]);
    expect(container.querySelectorAll(".preview-tile").length).toBe(1);
  });

  it("deletes the last tile after another one", function () {
    createFramesList(3);
    const [, second] = frameColors;

    tileButton("delete", 0).click();
    tileButton("delete", 1).click();

    expect(firstPixelOfEachFrame()).toEqual([second]);
  });

  it("never deletes the last frame", function () {
    createFramesList(2);
    const [, second] = frameColors;

    tileButton("delete", 0).click();
    tileButton("delete", 0).click();

    expect(firstPixelOfEachFrame()).toEqual([second]);
    expect(container.querySelectorAll(".preview-tile").length).toBe(1);
  });

  it("duplicates the frame of each tile that was clicked", function () {
    createFramesList(3);
    const [first, second, third] = frameColors;

    // Duplicate the first frame, then the second one, now in the third tile.
    tileButton("clone", 0).click();
    tileButton("clone", 2).click();

    expect(firstPixelOfEachFrame()).toEqual([
      first,
      first,
      second,
      second,
      third
    ]);
  });

  it("toggles the frame of the tile that was clicked", function () {
    createFramesList(3);

    // Duplicate the first frame, then hide the second one, now in the third tile.
    tileButton("clone", 0).click();
    tileButton("toggle", 2).click();

    expect(piskelController.hasVisibleFrameAt(1)).toBe(true);
    expect(piskelController.hasVisibleFrameAt(2)).toBe(false);
  });

  it("puts the copy of a frame after its tile", function () {
    createFramesList(3);

    // Duplicate the first frame, then hide the frame of the first tile.
    tileButton("clone", 0).click();
    tileButton("toggle", 0).click();

    expect(piskelController.hasVisibleFrameAt(0)).toBe(false);
    expect(piskelController.hasVisibleFrameAt(1)).toBe(true);
  });
});
