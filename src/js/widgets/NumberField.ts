import { EventUtils } from "@/utils/Event";
import { Template } from "@/utils/Template";

export type NumberFieldOptions = {
  /**
   * Element replaced by the field (number-field-template). Its data attributes
   * describe the input:
   * - data-number-field: the input's name;
   * - data-input-class (optional): classes added to the input;
   * - data-input-test-id (optional): the input's data-test-id, its name by
   *   default;
   * - data-error-id (optional): id and data-test-id of the error icon,
   *   "<name>-error" by default.
   */
  placeholder: HTMLElement;
  /** Smallest accepted value, 1 by default. */
  min?: number;
  /** Largest accepted value, no limit by default. */
  max?: number;
  /**
   * Show the error icon next to an invalid field, true by default. Without it,
   * an invalid field only gets the red border, and the accepted values are in
   * the input's title.
   */
  errorIcon?: boolean;
};

/**
 * A text field that accepts a whole number from min to max.
 *
 * The field is rendered from number-field-template, in place of a placeholder
 * element of the form. While its value is invalid, the input gets a red border
 * and the error icon next to it is shown. The icon's tooltip gives the accepted
 * values: it shows when the icon is hovered (Bootstrap's tooltips), or focused
 * with the keyboard or a tap. With errorIcon: false, there is no icon, and the
 * accepted values are in the input's title.
 *
 * The field doesn't listen to its input: call validate() when the value may
 * have changed, or put it in a NumberFieldGroup.
 */
export class NumberField {
  input: HTMLInputElement;
  /** The error icon, or null if the field has none. */
  error: HTMLElement | null;
  min: number;
  max: number;

  /**
   * The number typed in a field, or null if it isn't a whole number from min
   * to max. Spaces around it are ignored; signs, decimals and exponents are not
   * accepted.
   */
  static parse(
    value: string,
    min: number = 1,
    max: number = Infinity
  ): number | null {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) {
      return null;
    }
    const number = Number(trimmed);
    if (!Number.isSafeInteger(number) || number < min || number > max) {
      return null;
    }
    return number;
  }

  constructor(options: NumberFieldOptions) {
    this.min = options.min ?? 1;
    this.max = options.max ?? Infinity;

    const data = options.placeholder.dataset;
    const name = data.numberField ?? "";
    const message =
      this.max === Infinity
        ? this.min + " or more (no decimals)"
        : "From " + this.min + " to " + this.max + " (no decimals)";
    const field = Template.createFromHTML(
      Template.getAndReplace("number-field-template", {
        name,
        inputClass: data.inputClass ?? "",
        inputTestId: data.inputTestId ?? name,
        errorId: data.errorId ?? name + "-error",
        message
      })
    );
    options.placeholder.replaceWith(field);
    this.input = field.querySelector("input") as HTMLInputElement;
    this.error = field.querySelector(".number-field-error") as HTMLElement;

    if (options.errorIcon === false) {
      this.error.remove();
      this.error = null;
      this.input.title = message;
    } else {
      EventUtils.addEventListener(this.error, "focus", this.showTooltip_, this);
      EventUtils.addEventListener(this.error, "blur", this.hideTooltip_, this);
    }
  }

  destroy(): void {
    EventUtils.removeAllEventListeners(this);
    // Don't leave a tooltip open when the form goes away.
    this.hideTooltip_();
  }

  /** The current value, or null if it's invalid. */
  getValue(): number | null {
    return NumberField.parse(this.input.value, this.min, this.max);
  }

  isValid(): boolean {
    return this.getValue() !== null;
  }

  /** Show or hide the error state for the current value. Returns true if valid. */
  validate(): boolean {
    const valid = this.isValid();
    this.input.classList.toggle("textfield-invalid", !valid);
    this.input.setAttribute("aria-invalid", String(!valid));
    if (!this.error) {
      return valid;
    }
    // Only describe the field with its error message while it's shown.
    if (valid) {
      this.input.removeAttribute("aria-describedby");
    } else {
      this.input.setAttribute("aria-describedby", this.error.id);
    }
    // Not every browser fires mouseleave when the hovered icon is hidden, so
    // close its tooltip here.
    if (valid && !this.error.hidden) {
      this.hideTooltip_();
    }
    this.error.hidden = valid;
    return valid;
  }

  showTooltip_(): void {
    if (this.error) {
      $(this.error).tooltip("show");
    }
  }

  hideTooltip_(): void {
    if (this.error) {
      $(this.error).tooltip("hide");
    }
  }
}

/**
 * Number fields checked together as the user types: a change in one field can
 * change another (e.g. when keeping a ratio), so all of them are checked on
 * every input. The submit button, if any, stays disabled while one is invalid.
 */
export class NumberFieldGroup {
  fields: NumberField[];
  submitButton: HTMLInputElement | HTMLButtonElement | null;

  constructor(
    fields: NumberField[],
    submitButton: HTMLInputElement | HTMLButtonElement | null = null
  ) {
    this.fields = fields;
    this.submitButton = submitButton;
    for (const field of fields) {
      EventUtils.addEventListener(field.input, "input", this.validate, this);
    }
    this.validate();
  }

  destroy(): void {
    EventUtils.removeAllEventListeners(this);
    for (const field of this.fields) {
      field.destroy();
    }
  }

  /** Check every field, and update the submit button. Returns true if all are valid. */
  validate(): boolean {
    let allValid = true;
    for (const field of this.fields) {
      allValid = field.validate() && allValid;
    }
    if (this.submitButton) {
      this.submitButton.disabled = !allValid;
    }
    return allValid;
  }
}
