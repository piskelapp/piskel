import { Constants } from "@/Constants";
import type { Frame } from "@/model/Frame";
import { BaseSelect } from "./BaseSelect";

interface ReplacementSelection {
  exists: boolean;
  col: number;
  row: number;
  transparentVariant: ReturnType<AbstractDragSelect["getTransparentVariant_"]> | null;
}

const replacementSelection: ReplacementSelection = {
  exists: false,
  col: 0,
  row: 0,
  transparentVariant: null,
};

export class AbstractDragSelect extends BaseSelect {
  /** @override */
  onSelectStart_(
    col: number,
    row: number,
    _frame: Frame,
    overlay: Frame
  ): void {
    if (this.hasSelection) {
      this.hasSelection = false;
      this.commitSelection();
      // Selection was removed, store the position for next click
      replacementSelection.exists = true;
      replacementSelection.col = col;
      replacementSelection.row = row;
      replacementSelection.transparentVariant = this.getTransparentVariant_(
        Constants.SELECTION_TRANSPARENT_COLOR
      );
    } else {
      replacementSelection.exists = false; // Last click did not remove a selection
      this.hasSelection = true;
      this.onDragSelectStart_(col, row);
      overlay.setPixel(
        col,
        row,
        this.getTransparentVariant_(Constants.SELECTION_TRANSPARENT_COLOR)
      );
    }
  }

  /** @override */
  onSelect_(col: number, row: number, frame: Frame, overlay: Frame): void {
    // Fix issue#1127. If the last click removed a selection, new selection
    // should start from the position of the last click
    // Fixes issue where creating a new selection replacing an old one would mess up coordinates.
    if (replacementSelection.exists && replacementSelection.transparentVariant !== null) {
      this.hasSelection = true;
      this.onDragSelectStart_(
        replacementSelection.col,
        replacementSelection.row
      );
      overlay.setPixel(
        replacementSelection.col,
        replacementSelection.row,
        replacementSelection.transparentVariant
      );
    }

    if (
      !this.hasSelection &&
      (this.startCol !== col || this.startRow !== row)
    ) {
      this.hasSelection = true;
      this.onDragSelectStart_(col, row);
    }

    if (this.hasSelection) {
      this.onDragSelect_(col, row, frame, overlay);
    }
  }

  /** @override */
  onSelectEnd_(col: number, row: number, frame: Frame, overlay: Frame): void {
    if (this.hasSelection) {
      this.onDragSelectEnd_(col, row, frame, overlay);
    }
  }

  /** @private */
  startDragSelection_(col: number, row: number, overlay: Frame): void {
    this.hasSelection = true;
    this.onDragSelectStart_(col, row);
    overlay.setPixel(
      col,
      row,
      this.getTransparentVariant_(Constants.SELECTION_TRANSPARENT_COLOR)
    );
  }

  /** @protected */
  onDragSelectStart_(
    _col: number,
    _row: number,
    _frame?: Frame,
    _overlay?: Frame
  ): void {}

  /** @protected */
  onDragSelect_(
    _col: number,
    _row: number,
    _frame: Frame,
    _overlay: Frame
  ): void {}

  /** @protected */
  onDragSelectEnd_(
    _col: number,
    _row: number,
    _frame: Frame,
    _overlay: Frame
  ): void {}
}
