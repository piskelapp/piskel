import { app } from "@/app";
import type { Piskel } from "@/model/Piskel";
import { CanvasUtils } from "@/utils/CanvasUtils";
import { Dom } from "@/utils/Dom";
import { FileUtils } from "@/utils/FileUtils";
import { assertInitialized } from "@/utils/core";
import { NumberField, NumberFieldGroup } from "@/widgets/NumberField";
import { SizeInput } from "@/widgets/SizeInput";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import type { ImportWizard } from "@/controller/dialogs/importwizard/ImportWizard";
import { AbstractImportStep } from "./AbstractImportStep";

export class ImageImport extends AbstractImportStep {
  importedImage_: HTMLImageElement | HTMLCanvasElement | null;
  file_: File | null;
  importPreview: HTMLElement | undefined;
  fileNameContainer: HTMLElement | undefined;
  singleImportType: HTMLInputElement | null | undefined;
  sheetImportType: HTMLInputElement | null | undefined;
  resizeWidth: NumberField | undefined;
  resizeHeight: NumberField | undefined;
  smoothResize: HTMLInputElement | undefined;
  frameSizeX: NumberField | undefined;
  frameSizeY: NumberField | undefined;
  frameOffsetX: NumberField | undefined;
  frameOffsetY: NumberField | undefined;
  /** Keeps the image's ratio between the resize fields. */
  resizeSizeInput: SizeInput | undefined;
  fieldsValidation: NumberFieldGroup | undefined;

  constructor(
    piskelController: PublicPiskelController,
    importController: ImportWizard,
    container: HTMLElement
  ) {
    super(piskelController, importController, container);
    this.importedImage_ = null;
    this.file_ = null;
  }

  init(): void {
    super.init();

    // This step is only used if rawFiles contains a single image.
    this.file_ = this.mergeData.rawFiles[0];

    this.importPreview = Dom.getElement<HTMLElement>(
      ".import-section-preview",
      this.container
    );

    this.fileNameContainer = Dom.getElement<HTMLElement>(
      ".import-image-file-name",
      this.container
    );

    this.singleImportType = this.container.querySelector<HTMLInputElement>(
      "[name=import-type][value=single]"
    );
    this.sheetImportType = this.container.querySelector<HTMLInputElement>(
      "[name=import-type][value=sheet]"
    );

    this.resizeWidth = this.createField_("resize-width", 1);
    this.resizeHeight = this.createField_("resize-height", 1);
    this.smoothResize = Dom.getElement<HTMLInputElement>(
      "[name=smooth-resize-checkbox]",
      this.container
    );

    this.frameSizeX = this.createField_("frame-size-x", 1);
    this.frameSizeY = this.createField_("frame-size-y", 1);
    this.frameOffsetX = this.createField_("frame-offset-x", 0);
    this.frameOffsetY = this.createField_("frame-offset-y", 0);

    this.addEventListener(
      assertInitialized(this.singleImportType, "singleImportType"),
      "change",
      this.onImportTypeChange_
    );
    this.addEventListener(
      assertInitialized(this.sheetImportType, "sheetImportType"),
      "change",
      this.onImportTypeChange_
    );

    FileUtils.readImageFile(
      assertInitialized(this.file_, "file_"),
      this.onImageLoaded_.bind(this)
    );

    if (this.piskelController.isEmpty()) {
      assertInitialized(this.nextButton, "nextButton").textContent = "import";
    }
  }

  destroy(): void {
    if (this.resizeSizeInput) {
      this.resizeSizeInput.destroy();
    }
    if (this.fieldsValidation) {
      this.fieldsValidation.destroy();
    }
    super.destroy();
  }

  /** A size field of the form, with a red border and no error icon. */
  createField_(name: string, min: number, max?: number): NumberField {
    return new NumberField({
      placeholder: Dom.getElement<HTMLElement>(
        `[data-number-field="${name}"]`,
        this.container
      ),
      min,
      max,
      errorIcon: false
    });
  }

  resizeFields_(): NumberField[] {
    return [
      assertInitialized(this.resizeWidth, "resizeWidth"),
      assertInitialized(this.resizeHeight, "resizeHeight")
    ];
  }

  sheetFields_(): NumberField[] {
    return [
      assertInitialized(this.frameSizeX, "frameSizeX"),
      assertInitialized(this.frameSizeY, "frameSizeY"),
      assertInitialized(this.frameOffsetX, "frameOffsetX"),
      assertInitialized(this.frameOffsetY, "frameOffsetY")
    ];
  }

  /**
   * The value of a valid field. The next button is disabled while a field of
   * the selected import type is invalid, so this only falls back to the field's
   * minimum for the other type's fields.
   */
  valueOf_(field: NumberField | undefined): number {
    const numberField = assertInitialized(field, "field");
    return numberField.getValue() ?? numberField.min;
  }

  onNextClick(): void {
    this.container.classList.add("import-image-loading");
    this.createPiskelFromImage()
      .then((piskel: Piskel) => {
        this.mergeData.mergePiskel = piskel;
        this.container.classList.remove("import-image-loading");
        super.onNextClick();
      })
      .catch(function (e: Event) {
        console.error(e);
      });
  }

  onShow(): void {
    this.container.classList.remove("import-image-loading");
  }

  createPiskelFromImage(): Promise<Piskel> {
    let name = this.extractFileNameFromPath_(
      assertInitialized(this.file_, "file_").name
    );
    // Remove extension from filename.
    name = name.replace(/\.[a-zA-Z]+$/, "");

    return new Promise<Piskel>((resolve) => {
      assertInitialized(app.importService, "importService").newPiskelFromImage(
        assertInitialized(this.importedImage_, "importedImage_"),
        {
          importType: this.getImportType_(),
          frameSizeX:
            this.getImportType_() === "single"
              ? this.valueOf_(this.resizeWidth)
              : this.valueOf_(this.frameSizeX),
          frameSizeY:
            this.getImportType_() === "single"
              ? this.valueOf_(this.resizeHeight)
              : this.valueOf_(this.frameSizeY),
          frameOffsetX: this.valueOf_(this.frameOffsetX),
          frameOffsetY: this.valueOf_(this.frameOffsetY),
          smoothing: !!assertInitialized(this.smoothResize, "smoothResize")
            .checked,
          name: name
        },
        resolve
      );
    });
  }

  onImportTypeChange_(): void {
    this.updateFrameGrid_();
    this.updateNextButton_();
  }

  onFieldInput_(evt: Event): void {
    const isResizeField = this.resizeFields_().some(
      (field) => field.input === evt.target
    );
    // Select the import type of the field the user changed.
    if (isResizeField) {
      assertInitialized(this.singleImportType, "singleImportType").checked =
        true;
    } else {
      assertInitialized(this.sheetImportType, "sheetImportType").checked = true;
    }
    this.onImportTypeChange_();
  }

  /** Disable the next button while a field of the selected import type is invalid. */
  updateNextButton_(): void {
    const fields =
      this.getImportType_() === "single"
        ? this.resizeFields_()
        : this.sheetFields_();
    const nextButton = assertInitialized(
      this.nextButton,
      "nextButton"
    ) as HTMLButtonElement;
    nextButton.disabled = !fields.every((field) => field.isValid());

    // Explain why the button is disabled, in the tooltip of its wrapper: name
    // the section of the first invalid field.
    const wrapper = assertInitialized(
      nextButton.parentElement,
      "nextButton.parentElement"
    );
    const invalidField = fields.find((field) => !field.isValid());
    const reason = invalidField
      ? 'Fix fields for "' + this.getSectionName_(invalidField) + '"'
      : "";
    // Bootstrap reads the tooltip's text from data-original-title when it shows.
    wrapper.setAttribute("data-original-title", reason);
    if (!reason) {
      $(wrapper).tooltip("hide");
    }
  }

  /** The title of the section of a field, such as "Resize to" or "Offset". */
  getSectionName_(field: NumberField): string {
    const section = assertInitialized(
      field.input.closest(".import-subsection"),
      "section"
    );
    return Dom.getElement<HTMLElement>(
      ".dialog-section-title",
      section
    ).textContent.trim();
  }

  /** Draw the frame grid for a spritesheet import, if all its fields are valid. */
  updateFrameGrid_(): void {
    const sheetFields = this.sheetFields_();
    if (
      this.getImportType_() === "single" ||
      !sheetFields.every((field) => field.isValid())
    ) {
      this.hideFrameGrid_();
    } else {
      this.drawFrameGrid_(
        this.valueOf_(this.frameOffsetX),
        this.valueOf_(this.frameOffsetY),
        this.valueOf_(this.frameSizeX),
        this.valueOf_(this.frameSizeY)
      );
    }
  }

  getImportType_(): string {
    if (assertInitialized(this.singleImportType, "singleImportType").checked) {
      return assertInitialized(this.singleImportType, "singleImportType").value;
    } else if (
      assertInitialized(this.sheetImportType, "sheetImportType").checked
    ) {
      return assertInitialized(this.sheetImportType, "sheetImportType").value;
    } else {
      throw new Error("Could not find the currently selected import type");
    }
  }

  onImageLoaded_(image: HTMLImageElement | HTMLCanvasElement): void {
    this.importedImage_ = image;

    const w = this.importedImage_.width;
    const h = this.importedImage_.height;

    // FIXME : We remove the onload callback here because JsGif will insert
    // the image again and we want to avoid retriggering the image onload
    this.importedImage_.onload = function () {};

    const fileName = this.extractFileNameFromPath_(
      assertInitialized(this.file_, "file_").name
    );
    assertInitialized(this.fileNameContainer, "fileNameContainer").textContent =
      fileName;
    assertInitialized(this.fileNameContainer, "fileNameContainer").setAttribute(
      "title",
      fileName
    );

    const [resizeWidth, resizeHeight] = this.resizeFields_();
    // Also sets the resize fields to the image's size.
    this.resizeSizeInput = new SizeInput({
      widthInput: resizeWidth.input,
      heightInput: resizeHeight.input,
      initWidth: w,
      initHeight: h
    });

    assertInitialized(this.frameSizeX, "frameSizeX").input.value = String(w);
    assertInitialized(this.frameSizeY, "frameSizeY").input.value = String(h);
    assertInitialized(this.frameOffsetX, "frameOffsetX").input.value = "0";
    assertInitialized(this.frameOffsetY, "frameOffsetY").input.value = "0";

    // Created after the SizeInput widget, to check both resize fields once they
    // are synchronized.
    const fields = [...this.resizeFields_(), ...this.sheetFields_()];
    this.fieldsValidation = new NumberFieldGroup(fields);
    for (const field of fields) {
      this.addEventListener(field.input, "input", this.onFieldInput_);
    }
    this.updateNextButton_();

    assertInitialized(this.importPreview, "importPreview").innerHTML = "";
    assertInitialized(this.importPreview, "importPreview").appendChild(
      this.createImagePreview_()
    );
  }

  createImagePreview_(): HTMLImageElement {
    const image = document.createElement("img");
    image.src = (
      assertInitialized(
        this.importedImage_,
        "importedImage_"
      ) as HTMLImageElement
    ).src;
    return image;
  }

  extractFileNameFromPath_(path: string): string {
    let parts = [];
    if (path.indexOf("/") !== -1) {
      parts = path.split("/");
    } else if (path.indexOf("\\") !== -1) {
      parts = path.split("\\");
    } else {
      parts = [path];
    }
    return parts[parts.length - 1];
  }

  drawFrameGrid_(
    frameX: number,
    frameY: number,
    frameW: number,
    frameH: number
  ): void {
    if (!this.importedImage_) {
      return;
    }

    // Grab the sizes of the source and preview images
    const width = this.importedImage_.width;
    const height = this.importedImage_.height;

    const image = Dom.getElement<HTMLElement>("img", this.importPreview);
    const previewWidth = image.offsetWidth;
    const previewHeight = image.offsetHeight;

    let canvas = assertInitialized(
      this.importPreview,
      "importPreview"
    ).querySelector("canvas");
    if (!canvas) {
      // Create a new canvas for the grid
      canvas = CanvasUtils.createCanvas(previewWidth + 1, previewHeight + 1);
      assertInitialized(this.importPreview, "importPreview").appendChild(
        canvas
      );
    }

    const context = Dom.getContext2d(canvas);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.beginPath();

    // Calculate the number of whole frames
    const countX = Math.floor((width - frameX) / frameW);
    const countY = Math.floor((height - frameY) / frameH);

    if (countX > 0 && countY > 0) {
      const scaleX = previewWidth / width;
      const scaleY = previewHeight / height;
      const maxWidth = countX * frameW + frameX;
      const maxHeight = countY * frameH + frameY;

      // Draw the vertical lines
      for (
        let x = frameX + 0.5;
        x < maxWidth + 1 && x < width + 1;
        x += frameW
      ) {
        context.moveTo(x * scaleX, frameY * scaleY);
        context.lineTo(x * scaleX, maxHeight * scaleY);
      }

      // Draw the horizontal lines
      for (
        let y = frameY + 0.5;
        y < maxHeight + 1 && y < height + 1;
        y += frameH
      ) {
        context.moveTo(frameX * scaleX, y * scaleY);
        context.lineTo(maxWidth * scaleX, y * scaleY);
      }

      context.lineWidth = 1;
      context.strokeStyle = "gold";
      context.stroke();

      // Show the canvas
      canvas.style.display = "block";
    } else {
      this.hideFrameGrid_();
    }
  }

  hideFrameGrid_(): void {
    const canvas = assertInitialized(
      this.importPreview,
      "importPreview"
    ).querySelector("canvas");
    if (canvas) {
      canvas.style.display = "none";
    }
  }
}
