import { describe, expect, it } from "vitest";
import { bishkekDateKey, formatMoney, formatSessionTime } from "./format";

describe("formatSessionTime", () => {
  it("показывает время по Бишкеку в формате из раздела 7", () => {
    // 04:00 UTC = 10:00 в Бишкеке (UTC+6)
    expect(formatSessionTime(new Date("2026-05-12T04:00:00Z"), 120)).toBe("вт, 12 мая, 10:00–12:00");
  });

  it("занятие в 00:30 по Бишкеку попадает в правильный день", () => {
    // 18:30 UTC 11 мая = 00:30 12 мая в Бишкеке
    const d = new Date("2026-05-11T18:30:00Z");
    expect(formatSessionTime(d, 120)).toBe("вт, 12 мая, 00:30–02:30");
    expect(bishkekDateKey(d)).toBe("2026-05-12");
  });
});

describe("formatMoney", () => {
  it("целые сомы с пробелом между разрядами", () => {
    expect(formatMoney(500)).toBe("500 сом");
    expect(formatMoney(3600)).toBe("3 600 сом");
  });

  it("дробные суммы не принимает", () => {
    expect(() => formatMoney(450.5)).toThrow();
  });
});
