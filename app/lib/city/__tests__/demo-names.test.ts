import { describe, expect, it } from "vitest";
import { demoMetrics, displayFile } from "../metrics";

describe("sample-city page names", () => {
  const pages = demoMetrics(50, new Date(2026, 11, 27, 14, 0).getTime());

  it("keeps the numbered files the towers are hashed from", () => {
    expect(pages.every((p) => p.file.startsWith("demo/"))).toBe(true);
  });

  it("shows each page by its own date", () => {
    for (const p of pages) {
      expect(displayFile(p.file)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}\.\d{2}\.md$/);
      expect(displayFile(p.file).startsWith(p.date)).toBe(true);
    }
  });

  it("leaves real pages alone", () => {
    expect(displayFile("2026-12-27 Today.md")).toBe("2026-12-27 Today.md");
  });
});
