import { Constants } from "@/Constants";
import { Events } from "@/Events";
import { Dom } from "@/utils/Dom";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import { NumberField, NumberFieldGroup } from "@/widgets/NumberField";
import { SizeInput } from "@/widgets/SizeInput";
import { Tabs } from "@/widgets/Tabs";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { AbstractSettingController } from "@/controller/settings/AbstractSettingController";
import { GifExportController } from "./GifExportController";
import { MiscExportController } from "./MiscExportController";
import { PngExportController } from "./PngExportController";
import { ZipExportController } from "./ZipExportController";

/**
 * Largest exported width or height, the same as the largest sprite size of the
 * resize dialog: much larger images fail or run out of memory in browsers. A
 * larger sprite (e.g. an imported image) can still be exported at its own size.
 */
const MAX_EXPORT_SIZE = Math.min(
  Constants.MAX_DEFAULT_WIDTH,
  Constants.MAX_DEFAULT_HEIGHT
);

const tabs = {
  png: {
    template: "templates/settings/export/png.html",
    controller: PngExportController
  },
  gif: {
    template: "templates/settings/export/gif.html",
    controller: GifExportController
  },
  zip: {
    template: "templates/settings/export/zip.html",
    controller: ZipExportController
  },
  misc: {
    template: "templates/settings/export/misc.html",
    controller: MiscExportController
  }
};

export class ExportController extends AbstractSettingController {
  piskelController: PublicPiskelController;
  tabsWidget: Tabs<ExportController>;
  scaleInput: HTMLInputElement | undefined;
  widthInput: HTMLInputElement | undefined;
  heightInput: HTMLInputElement | undefined;
  sizeInputWidget: SizeInput | undefined;
  widthField: NumberField | undefined;
  heightField: NumberField | undefined;
  sizeValidation: NumberFieldGroup | undefined;
  /** Zoom of the last valid size, used by the exports while the size is invalid. */
  lastValidZoom = 1;

  /** Keys that move the scale slider. */
  static SLIDER_KEYS: string[] = [
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "Home",
    "End",
    "PageUp",
    "PageDown"
  ];

  constructor(piskelController: PublicPiskelController) {
    super();
    this.piskelController = piskelController;
    this.tabsWidget = new Tabs<ExportController>(
      tabs,
      this,
      UserSettings.EXPORT_TAB
    );
    this.onSizeInputChange_ = this.onSizeInputChange_.bind(this);
  }

  init(): void {
    // Initialize zoom controls
    this.scaleInput = Dom.getElement<HTMLInputElement>(
      ".export-scale .scale-input"
    );
    this.addEventListener(this.scaleInput, "change", this.onScaleChange_);
    this.addEventListener(this.scaleInput, "input", this.onScaleChange_);
    // Picking the scale the slider already shows fires neither event above.
    this.addEventListener(this.scaleInput, "pointerup", this.onScalePicked_);
    this.addEventListener(this.scaleInput, "keyup", this.onScaleKeyUp_);

    // The slider only offers the scales that give a valid size.
    const maxScale = this.getMaxScale_();
    this.scaleInput.max = String(maxScale);
    const maxSize = this.getMaxSize_();

    this.widthField = new NumberField({
      placeholder: Dom.getElement<HTMLElement>(
        '.export-resize [data-number-field="resize-width"]'
      ),
      max: maxSize
    });
    const heightField = new NumberField({
      placeholder: Dom.getElement<HTMLElement>(
        '.export-resize [data-number-field="resize-height"]'
      ),
      max: maxSize
    });
    this.heightField = heightField;
    this.widthInput = this.widthField.input;
    this.heightInput = heightField.input;
    // The saved scale may be too large for this sprite. It is only reduced here,
    // not saved: smaller sprites still use it.
    const scale = Math.min(
      UserSettings.get(UserSettings.EXPORT_SCALE),
      maxScale
    );
    this.lastValidZoom = scale;
    this.sizeInputWidget = new SizeInput({
      widthInput: this.widthInput,
      heightInput: this.heightInput,
      initWidth: this.piskelController.getWidth() * scale,
      initHeight: this.piskelController.getHeight() * scale,
      max: maxSize,
      onChange: this.onSizeInputChange_
    });
    // Created after the SizeInput widget, to check both fields once they are synchronized.
    this.sizeValidation = new NumberFieldGroup([this.widthField, heightField]);

    this.showZoom_(this.getExportZoom());

    // Initialize tabs and panel
    const container = Dom.getElement<HTMLElement>(".settings-section-export");
    this.tabsWidget.init(container);
  }

  destroy(): void {
    assertInitialized(this.sizeInputWidget, "sizeInputWidget").destroy();
    this.sizeValidation?.destroy();
    this.tabsWidget.destroy();
    super.destroy();
  }

  onScaleChange_(): void {
    this.applySliderScale_(false);
  }

  /**
   * Set the resolution from the slider's scale, if it differs from the current
   * zoom or if force is true, and save the scale.
   */
  applySliderScale_(force: boolean): void {
    const value = parseFloat(
      assertInitialized(this.scaleInput, "scaleInput").value
    );
    if (!isNaN(value)) {
      if (force || Math.round(this.getExportZoom()) != value) {
        assertInitialized(this.sizeInputWidget, "sizeInputWidget").setWidth(
          this.piskelController.getWidth() * value
        );
        // Setting the width from code fires no input event: check the fields here.
        this.sizeValidation?.validate();
      }
      UserSettings.set(UserSettings.EXPORT_SCALE, value);
    }
  }

  /**
   * The slider was clicked or moved with the keyboard, maybe to the scale it
   * already shows, which fires no input or change event. While the size is
   * invalid, the slider shows the last valid scale: set the resolution from it.
   */
  onScalePicked_(): void {
    if (!this.isSizeValid_()) {
      this.applySliderScale_(true);
    }
  }

  onScaleKeyUp_(evt: KeyboardEvent): void {
    if (ExportController.SLIDER_KEYS.includes(evt.key)) {
      this.onScalePicked_();
    }
  }

  isSizeValid_(): boolean {
    return (
      assertInitialized(this.widthField, "widthField").isValid() &&
      assertInitialized(this.heightField, "heightField").isValid()
    );
  }

  updateScaleText_(scale: number): void {
    const scaleValue = scale.toFixed(1);
    const scaleText = Dom.getElement<HTMLElement>(".export-scale .scale-text");
    scaleText.innerHTML = scaleValue + "x";
  }

  /** Show the zoom in the scale text and the slider, without saving it. */
  showZoom_(zoom: number): void {
    this.updateScaleText_(zoom);
    $.publish(Events.EXPORT_SCALE_CHANGED);

    assertInitialized(this.scaleInput, "scaleInput").value = String(
      Math.round(zoom)
    );
  }

  onSizeInputChange_(): void {
    const zoom = this.getExportZoom();
    this.showZoom_(zoom);
    // Only a zoom the slider can show: past its end, the slider would set the
    // width back to its own scale.
    if (zoom >= 1 && Math.round(zoom) <= this.getMaxScale_()) {
      this.onScaleChange_();
    }
  }

  /** Largest valid width or height: MAX_EXPORT_SIZE, or the sprite's own size if larger. */
  getMaxSize_(): number {
    return Math.max(MAX_EXPORT_SIZE, this.getLargestSide_());
  }

  /** The largest whole scale that keeps the export within getMaxSize_(), from 1 to 32. */
  getMaxScale_(): number {
    return Math.min(
      32,
      Math.max(1, Math.floor(this.getMaxSize_() / this.getLargestSide_()))
    );
  }

  getLargestSide_(): number {
    return Math.max(
      this.piskelController.getWidth(),
      this.piskelController.getHeight()
    );
  }

  /**
   * The export zoom from the width field. While the width or the height is
   * invalid, the zoom of the last valid size.
   */
  getExportZoom(): number {
    const width = assertInitialized(this.widthField, "widthField").getValue();
    const height = assertInitialized(
      this.heightField,
      "heightField"
    ).getValue();
    if (width !== null && height !== null) {
      this.lastValidZoom = width / this.piskelController.getWidth();
    }
    return this.lastValidZoom;
  }
}
