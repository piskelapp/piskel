import { assertInitialized } from "@/utils/core";
import { NumberField } from "./NumberField";
import { SynchronizedInputs } from "./SynchronizedInputs";

/**
 * Synchronize two "number" inputs to stick to their initial ratio.
 * The synchronization can be disabled/enabled on the fly.
 *
 * @param {Object} options
 *        - {Element} widthInput
 *        - {Element} heightInput
 *        - {Number} initWidth
 *        - {Number} initHeight
 *        - {Number} max (optional): largest valid size, no limit by default
 *        - {Function} onChange
 */
export type SizeInputOptions = {
  widthInput: HTMLInputElement;
  heightInput: HTMLInputElement;
  initWidth: number;
  initHeight: number;
  /** Largest valid size: a larger value doesn't change the other input. */
  max?: number;
  onChange?: () => void;
};

export class SizeInput {
  widthInput: HTMLInputElement | null;
  heightInput: HTMLInputElement | null;
  initWidth: number;
  initHeight: number;
  max: number;
  onChange: (() => void) | undefined;
  synchronizedInputs: SynchronizedInputs;
  disableSync: () => void;
  enableSync: () => void;

  constructor(options: SizeInputOptions) {
    this.widthInput = options.widthInput;
    this.heightInput = options.heightInput;
    this.initWidth = options.initWidth;
    this.initHeight = options.initHeight;
    this.max = options.max ?? Infinity;
    this.onChange = options.onChange;

    this.synchronizedInputs = new SynchronizedInputs({
      leftInput: this.widthInput,
      rightInput: this.heightInput,
      synchronize: this.synchronize_.bind(this)
    });

    this.disableSync = this.synchronizedInputs.disableSync.bind(
      this.synchronizedInputs
    );
    this.enableSync = this.synchronizedInputs.enableSync.bind(
      this.synchronizedInputs
    );

    assertInitialized(this.widthInput, "widthInput").value = String(
      this.initWidth
    );
    assertInitialized(this.heightInput, "heightInput").value = String(
      this.initHeight
    );
  }

  destroy(): void {
    this.synchronizedInputs.destroy();

    this.widthInput = null;
    this.heightInput = null;
  }

  setWidth(width: number): void {
    assertInitialized(this.widthInput, "widthInput").value = String(width);
    this.synchronize_(this.widthInput);
  }

  setHeight(height: number): void {
    assertInitialized(this.heightInput, "heightInput").value = String(height);
    this.synchronize_(this.heightInput);
  }

  /**
   * Based on the value of the provided sizeInput (considered as emitter)
   * update the value of the other sizeInput to match the current width/height ratio
   * @param  {HTMLElement} origin either widthInput or heightInput
   */
  synchronize_(input: EventTarget | null): void {
    const sizeInput = assertInitialized(input, "sizeInput") as HTMLInputElement;
    const value = NumberField.parse(sizeInput.value, 1, this.max);

    if (value === null) {
      // Not a whole number from 1 to max: leave the other input as it is.
    } else if (sizeInput === this.widthInput) {
      assertInitialized(this.heightInput, "heightInput").value = String(
        Math.round((value * this.initHeight) / this.initWidth)
      );
    } else if (sizeInput === this.heightInput) {
      assertInitialized(this.widthInput, "widthInput").value = String(
        Math.round((value * this.initWidth) / this.initHeight)
      );
    }

    if (this.onChange) {
      this.onChange();
    }
  }
}
