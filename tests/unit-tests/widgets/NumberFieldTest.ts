import { NumberField } from "@/widgets/NumberField";
import { describe, expect, it } from "vitest";

describe("NumberField.parse", function () {
  it("accepts whole numbers from min to max, ignoring surrounding spaces", function () {
    expect(NumberField.parse("1", 1, 4096)).toBe(1);
    expect(NumberField.parse("32", 1, 4096)).toBe(32);
    expect(NumberField.parse(" 64 ", 1, 4096)).toBe(64);
    expect(NumberField.parse("032", 1, 4096)).toBe(32);
    expect(NumberField.parse("4096", 1, 4096)).toBe(4096);
  });

  it("rejects empty, zero, signed, decimal, non numeric and too large values", function () {
    for (const value of [
      "",
      " ",
      "0",
      "-5",
      "+5",
      "abc",
      "12abc",
      "1.5",
      "1e3",
      "4097",
      "99999999999999"
    ]) {
      expect(NumberField.parse(value, 1, 4096)).toBeNull();
    }
  });

  it("has no upper limit by default, up to the largest exact integer", function () {
    expect(NumberField.parse("1")).toBe(1);
    expect(NumberField.parse("99999999999999")).toBe(99999999999999);
    expect(NumberField.parse("0")).toBeNull();
    // Too large to be stored exactly.
    expect(NumberField.parse("99999999999999999999")).toBeNull();
  });

  it("uses the given minimum", function () {
    expect(NumberField.parse("4", 5, 10)).toBeNull();
    expect(NumberField.parse("5", 5, 10)).toBe(5);
  });
});
