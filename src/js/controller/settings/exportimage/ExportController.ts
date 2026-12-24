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
  sizeValidation: NumberFieldGroup | undefined;
  /** Zoom of the last valid width, used by the exports while the width is invalid. */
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

    this.widthField = new NumberField({
      placeholder: Dom.getElement<HTMLElement>(
        '.export-resize [data-number-field="resize-width"]'
      )
    });
    const heightField = new NumberField({
      placeholder: Dom.getElement<HTMLElement>(
        '.export-resize [data-number-field="resize-height"]'
      )
    });
    this.widthInput = this.widthField.input;
    this.heightInput = heightField.input;
    const scale = UserSettings.get(UserSettings.EXPORT_SCALE);
    this.lastValidZoom = scale;
    this.sizeInputWidget = new SizeInput({
      widthInput: this.widthInput,
      heightInput: this.heightInput,
      initWidth: this.piskelController.getWidth() * scale,
      initHeight: this.piskelController.getHeight() * scale,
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
    if (zoom >= 1 && zoom <= 32) {
      this.onScaleChange_();
    }
  }

  /**
   * The export zoom from the width field. While the width is invalid, the zoom
   * of the last valid width.
   */
  getExportZoom(): number {
    const width = assertInitialized(this.widthField, "widthField").getValue();
    if (width !== null) {
      this.lastValidZoom = width / this.piskelController.getWidth();
    }
    return this.lastValidZoom;
  }
}
