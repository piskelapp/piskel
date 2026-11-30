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
 * Largest exported width or height, the same as the largest sprite. Browsers
 * can't create (or run out of memory for) much larger images.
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

    // The slider only offers the scales that give a valid size.
    const maxScale = this.getMaxScale_();
    this.scaleInput.max = String(maxScale);

    this.widthField = new NumberField({
      placeholder: Dom.getElement<HTMLElement>(
        '.export-resize [data-number-field="resize-width"]'
      ),
      max: MAX_EXPORT_SIZE
    });
    const heightField = new NumberField({
      placeholder: Dom.getElement<HTMLElement>(
        '.export-resize [data-number-field="resize-height"]'
      ),
      max: MAX_EXPORT_SIZE
    });
    this.heightField = heightField;
    this.widthInput = this.widthField.input;
    this.heightInput = heightField.input;
    // The saved scale may be too large for this sprite.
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
      max: MAX_EXPORT_SIZE,
      onChange: this.onSizeInputChange_
    });
    // Created after the SizeInput widget, to check both fields once they are synchronized.
    this.sizeValidation = new NumberFieldGroup([this.widthField, heightField]);

    this.onSizeInputChange_();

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
    const value = parseFloat(
      assertInitialized(this.scaleInput, "scaleInput").value
    );
    if (!isNaN(value)) {
      if (Math.round(this.getExportZoom()) != value) {
        assertInitialized(this.sizeInputWidget, "sizeInputWidget").setWidth(
          this.piskelController.getWidth() * value
        );
        // Setting the width from code fires no input event: check the fields here.
        this.sizeValidation?.validate();
      }
      UserSettings.set(UserSettings.EXPORT_SCALE, value);
    }
  }

  updateScaleText_(scale: number): void {
    const scaleValue = scale.toFixed(1);
    const scaleText = Dom.getElement<HTMLElement>(".export-scale .scale-text");
    scaleText.innerHTML = scaleValue + "x";
  }

  onSizeInputChange_(): void {
    const zoom = this.getExportZoom();
    this.updateScaleText_(zoom);
    $.publish(Events.EXPORT_SCALE_CHANGED);

    assertInitialized(this.scaleInput, "scaleInput").value = String(
      Math.round(zoom)
    );
    // Only a zoom the slider can show: past its end, the slider would set the
    // width back to its own scale.
    if (zoom >= 1 && Math.round(zoom) <= this.getMaxScale_()) {
      this.onScaleChange_();
    }
  }

  /** The largest whole scale that keeps the export within MAX_EXPORT_SIZE, from 1 to 32. */
  getMaxScale_(): number {
    const largestSide = Math.max(
      this.piskelController.getWidth(),
      this.piskelController.getHeight()
    );
    return Math.min(32, Math.max(1, Math.floor(MAX_EXPORT_SIZE / largestSide)));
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
