import { Template } from "@/utils/Template";
import { describe, expect, it } from "vitest";

describe("Template suite", function () {
  const template = '<input class="name" title="{{name}}"/>';

  const createInput = (name: string) =>
    Template.createFromHTML(Template.replace(template, { name }));

  it("keeps any text as a single attribute value", function () {
    const names = [
      '" onfocus="alert(1)',
      "' onfocus='alert(1)",
      "<b>&quot;</b>",
      // Special patterns of a replacement string.
      "$` onfocus=alert(1) ",
      "$' $& $$ $1"
    ];
    names.forEach((name) => {
      const input = createInput(name);
      expect(input.getAttributeNames()).toEqual(["class", "title"]);
      expect(input.getAttribute("title")).toBe(name);
    });
  });

  it("shows any text as is", function () {
    const text = `<b>"Tom" & 'Ann'</b> $&`;
    const element = Template.createFromHTML(
      Template.replace("<p>{{text}}</p>", { text })
    );
    expect(element.children.length).toBe(0);
    expect(element.textContent).toBe(text);
  });

  it("inserts the values of keys surrounded by ! as HTML", function () {
    const element = Template.createFromHTML(
      Template.replace("<p>{{!html!}}</p>", { "!html!": '<b title="a">$&</b>' })
    );
    expect(element.innerHTML).toBe('<b title="a">$&amp;</b>');
  });
});
