import { Dom } from "@/utils/Dom";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import { NumberField, NumberFieldGroup } from "@/widgets/NumberField";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { AbstractSettingController } from "@/controller/settings/AbstractSettingController";
import type { PreferencesController } from "@/controller/settings/PreferencesController";

export class MiscPreferencesController extends AbstractSettingController {
  piskelController: PublicPiskelController;
  preferencesController: PreferencesController;
  backgroundContainer: HTMLElement | undefined;
  maxFpsField: NumberField | undefined;
  maxFpsValidation: NumberFieldGroup | undefined;

  /**
   * Returns the maximum FPS from the user settings. The stored value is
   * sanitized: older versions saved any number parseInt read, such as -5.
   */
  static getMaxFps(): number {
    const maxFps = UserSettings.get(UserSettings.MAX_FPS);
    return (
      NumberField.parse(String(maxFps)) ??
      UserSettings.KEY_TO_DEFAULT_VALUE_MAP_.MAX_FPS
    );
  }

  constructor(
    piskelController: PublicPiskelController,
    preferencesController: PreferencesController
  ) {
    super();
    this.piskelController = piskelController;
    this.preferencesController = preferencesController;
  }

  init(): void {
    this.backgroundContainer = Dom.getElement<HTMLElement>(
      ".background-picker-wrapper"
    );
    this.addEventListener(
      this.backgroundContainer,
      "click",
      this.onBackgroundClick_
    );

    // Highlight selected background :
    const background = UserSettings.get(UserSettings.CANVAS_BACKGROUND);
    const selectedBackground = this.backgroundContainer.querySelector(
      "[data-background=" + background + "]"
    );
    if (selectedBackground) {
      selectedBackground.classList.add("selected");
    }

    // Max FPS
    this.maxFpsField = new NumberField({
      placeholder: Dom.getElement<HTMLElement>('[data-number-field="max-fps"]')
    });
    this.maxFpsField.input.value = String(
      MiscPreferencesController.getMaxFps()
    );
    this.maxFpsValidation = new NumberFieldGroup([this.maxFpsField]);
    this.addEventListener(
      this.maxFpsField.input,
      "change",
      this.onMaxFpsChange_
    );

    // Color format
    const colorFormat = UserSettings.get(UserSettings.COLOR_FORMAT);
    const colorFormatSelect = Dom.getElement<HTMLSelectElement>(
      ".color-format-select"
    );
    const selectedColorFormatOption = colorFormatSelect.querySelector(
      'option[value="' + colorFormat + '"]'
    );
    if (selectedColorFormatOption) {
      selectedColorFormatOption.setAttribute("selected", "selected");
    }
    this.addEventListener(
      colorFormatSelect,
      "change",
      this.onColorFormatChange_
    );

    // Layer preview opacity
    const layerOpacityInput = Dom.getElement<HTMLInputElement>(
      ".layer-opacity-input"
    );
    layerOpacityInput.value = String(
      UserSettings.get(UserSettings.LAYER_OPACITY)
    );
    this.addEventListener(
      layerOpacityInput,
      "change",
      this.onLayerOpacityChange_
    );
    this.addEventListener(
      layerOpacityInput,
      "input",
      this.onLayerOpacityChange_
    );
    this.updateLayerOpacityText_(layerOpacityInput.value);
  }

  onBackgroundClick_(evt: Event): void {
    const target = evt.target as HTMLInputElement;
    const background = target.dataset.background;
    if (background) {
      UserSettings.set(UserSettings.CANVAS_BACKGROUND, background);
      const selected = assertInitialized(
        this.backgroundContainer,
        "backgroundContainer"
      ).querySelector(".selected");
      if (selected) {
        selected.classList.remove("selected");
      }
      target.classList.add("selected");
    }
  }

  onColorFormatChange_(evt: Event): void {
    UserSettings.set(
      UserSettings.COLOR_FORMAT,
      (evt.target as HTMLInputElement).value
    );
  }

  destroy(): void {
    this.maxFpsValidation?.destroy();
    super.destroy();
  }

  /** Save a valid maximum FPS; revert an invalid one when the field is left. */
  onMaxFpsChange_(): void {
    const field = assertInitialized(this.maxFpsField, "maxFpsField");
    const fps = field.getValue();
    if (fps !== null) {
      UserSettings.set(UserSettings.MAX_FPS, fps);
    } else {
      field.input.value = String(MiscPreferencesController.getMaxFps());
      field.validate();
    }
  }

  onLayerOpacityChange_(evt: Event): void {
    const target = evt.target as HTMLInputElement;
    const opacity = parseFloat(target.value);
    if (!isNaN(opacity)) {
      UserSettings.set(UserSettings.LAYER_OPACITY, opacity);
      UserSettings.set(UserSettings.LAYER_PREVIEW, opacity !== 0);
      this.updateLayerOpacityText_(opacity);
    } else {
      target.value = String(UserSettings.get(UserSettings.LAYER_OPACITY));
    }
  }

  updateLayerOpacityText_(opacity: string | number): void {
    const layerOpacityText = Dom.getElement<HTMLElement>(".layer-opacity-text");
    layerOpacityText.innerHTML = Number(opacity).toFixed(2);
  }
}
