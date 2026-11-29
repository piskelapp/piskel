import { Constants } from "@/Constants";
import { Events } from "@/Events";
import { Dom } from "@/utils/Dom";
import { ResizeUtils } from "@/utils/ResizeUtils";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import { NumberField, NumberFieldGroup } from "@/widgets/NumberField";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { AbstractSettingController } from "@/controller/settings/AbstractSettingController";

export class DefaultSizeController extends AbstractSettingController {
  piskelController: PublicPiskelController;
  container: HTMLElement | undefined;
  widthInput: HTMLInputElement | undefined;
  heightInput: HTMLInputElement | undefined;
  defaultSizeForm: HTMLElement | undefined;
  widthField: NumberField | undefined;
  heightField: NumberField | undefined;
  sizeValidation: NumberFieldGroup | undefined;

  constructor(piskelController: PublicPiskelController) {
    super();
    this.piskelController = piskelController;
  }

  /**
   * Returns the default size from the user settings. The stored value is sanitized
   * since it may have been saved by an older version without any size limit.
   */
  static getDefaultSize(): { width: number; height: number } {
    const defaultSize = UserSettings.get(UserSettings.DEFAULT_SIZE);
    return ResizeUtils.sanitizeSize(defaultSize.width, defaultSize.height, {
      width: Constants.DEFAULT.WIDTH,
      height: Constants.DEFAULT.HEIGHT
    });
  }

  init(): void {
    this.container = Dom.getElement<HTMLElement>(".settings-default-size");

    const defaultSize = DefaultSizeController.getDefaultSize();

    this.widthField = new NumberField({
      placeholder: Dom.getElement<HTMLElement>(
        '[data-number-field="default-width"]',
        this.container
      ),
      max: Constants.MAX_DEFAULT_WIDTH
    });
    this.heightField = new NumberField({
      placeholder: Dom.getElement<HTMLElement>(
        '[data-number-field="default-height"]',
        this.container
      ),
      max: Constants.MAX_DEFAULT_HEIGHT
    });
    this.widthInput = this.widthField.input;
    this.heightInput = this.heightField.input;

    this.widthInput.value = String(defaultSize.width);
    this.heightInput.value = String(defaultSize.height);

    this.sizeValidation = new NumberFieldGroup(
      [this.widthField, this.heightField],
      Dom.getElement<HTMLInputElement>(".default-size-button", this.container)
    );

    this.defaultSizeForm = Dom.getElement<HTMLFormElement>(
      "form",
      this.container
    );
    this.addEventListener(this.defaultSizeForm, "submit", this.onFormSubmit_);
  }

  destroy(): void {
    this.sizeValidation?.destroy();
    super.destroy();
  }

  onFormSubmit_(evt: Event): void {
    evt.preventDefault();

    // The button is disabled while a size is invalid: also guard any other way
    // of submitting the form.
    if (!assertInitialized(this.sizeValidation, "sizeValidation").validate()) {
      return;
    }

    const size = {
      width: assertInitialized(
        assertInitialized(this.widthField, "widthField").getValue(),
        "width"
      ),
      height: assertInitialized(
        assertInitialized(this.heightField, "heightField").getValue(),
        "height"
      )
    };

    UserSettings.set(UserSettings.DEFAULT_SIZE, size);
    $.publish(Events.CLOSE_SETTINGS_DRAWER);
  }
}
