import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LOOK } from "../../lib/city/sprites/compose";
import { makeT } from "../../lib/i18n";
import { MirrorPanel } from "../mirror";

Element.prototype.scrollTo = (() => {}) as never;
window.matchMedia ??= (() => ({ matches: true })) as never;

afterEach(cleanup);

function mirror(over: Partial<Parameters<typeof MirrorPanel>[0]> = {}) {
  const onWear = vi.fn(() => true);
  const onName = vi.fn();
  const props = {
    open: true, look: DEFAULT_LOOK, owned: [], watts: 100, name: "", onClose: () => {}, onWear, onName, t: makeT("zh"), ...over,
  };
  const view = render(<MirrorPanel {...props} />);
  return { onWear, onName, again: (next: Partial<typeof props>) => view.rerender(<MirrorPanel {...props} {...next} />) };
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const tab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));

describe("the Mirror", () => {
  it("lets you try anything on, and charges once for what is new", () => {
    const { onWear, again } = mirror();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "正穿著" }).disabled).toBe(true);
    press("毛衣 40 W");
    tab("帽子");
    press("貝雷帽 45 W");
    expect(onWear).not.toHaveBeenCalled();
    press("買 2 件並穿上 · 85 W");
    expect(onWear).toHaveBeenCalledTimes(1);
    expect(onWear).toHaveBeenCalledWith(
      expect.objectContaining({ outfit: "sweater", hat: "hat.beret" }),
      [{ id: "outfit.sweater", cost: 40 }, { id: "hat.beret", cost: 45 }],
    );
    again({ look: { ...DEFAULT_LOOK, outfit: "sweater", hat: "hat.beret" }, owned: ["outfit.sweater", "hat.beret"], watts: 15 });
    expect(screen.getByText("毛衣、貝雷帽")).toBeTruthy();
    expect(screen.getByRole("button", { name: "正穿著" })).toBeTruthy();
  });

  it("takes one thing off the bill and keeps the rest", () => {
    const { onWear } = mirror();
    press("毛衣 40 W");
    tab("帽子");
    press("貝雷帽 45 W");
    press("拿掉毛衣");
    press("買 1 件並穿上 · 45 W");
    expect(onWear).toHaveBeenCalledWith(expect.objectContaining({ outfit: "coat" }), [{ id: "hat.beret", cost: 45 }]);
  });

  it("will not sell what you cannot pay for", () => {
    const { onWear } = mirror({ watts: 30 });
    press("太空衣 90 W");
    const buy = screen.getByRole<HTMLButtonElement>("button", { name: "還差 60 W" });
    expect(buy.disabled).toBe(true);
    fireEvent.click(buy);
    expect(onWear).not.toHaveBeenCalled();
  });

  it("shows only your own things under Mine, and wears them for nothing", () => {
    const { onWear } = mirror({ owned: ["outfit.dress"], watts: 0 });
    press("我的");
    const cells = () => screen.getAllByRole("button").filter((b) => b.className === "mirror-cell").map((b) => b.getAttribute("aria-label"));
    expect(cells()).toEqual(["大衣 · 正穿著", "洋裝"]);
    press("洋裝");
    press("穿上它");
    expect(onWear).toHaveBeenCalledWith(expect.objectContaining({ outfit: "dress" }), []);
    tab("配件");
    expect(cells()).toEqual(["不加 · 正穿著"]);
    expect(screen.getByText("還沒買過配件，到「全部」看看。")).toBeTruthy();
  });

  it("dyes three places apart, and says when a thing has one colour only", () => {
    const { onWear } = mirror({ owned: ["outfit.spacesuit"] });
    press("太空衣");
    tab("顏色");
    expect(within(screen.getByRole("group", { name: "衣服" })).getByText("太空衣只有一種顏色。")).toBeTruthy();
    fireEvent.click(within(screen.getByRole("group", { name: "帽子" })).getByRole("button", { name: "奶油色" }));
    fireEvent.click(within(screen.getByRole("group", { name: "頭髮" })).getByRole("button", { name: "金色" }));
    press("穿上它");
    expect(onWear).toHaveBeenCalledWith(expect.objectContaining({ tone: 1, hatTone: 4, hairInk: "gold" }), []);
  });

  it("forgets what you only tried on once it is closed", () => {
    const { again } = mirror();
    press("毛衣 40 W");
    again({ open: false });
    again({ open: true });
    expect(screen.getByRole("button", { name: "正穿著" })).toBeTruthy();
  });

  it("keeps a name typed and left without a blur", () => {
    const { onName, again } = mirror();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: " 阿晚 " } });
    again({ open: false });
    expect(onName).toHaveBeenCalledWith("阿晚");
  });
});
