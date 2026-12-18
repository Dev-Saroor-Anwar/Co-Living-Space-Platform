import { describe, expect, it } from "vitest";
import { demandLevel } from "../src/utils/demand.js";

describe("demandLevel", () => {
  it("is low when nobody requested recently", () => {
    expect(demandLevel(0, 0)).toBe("low");
    expect(demandLevel(0, 10)).toBe("low");
  });

  it("is high when requests come in but no beds are free", () => {
    expect(demandLevel(2, 0)).toBe("high");
  });

  it("is high when requests match or exceed open beds", () => {
    expect(demandLevel(5, 5)).toBe("high");
    expect(demandLevel(8, 3)).toBe("high");
  });

  it("is medium between 40% and 100% of open beds", () => {
    expect(demandLevel(2, 5)).toBe("medium");
    expect(demandLevel(4, 5)).toBe("medium");
  });

  it("is low below 40% of open beds", () => {
    expect(demandLevel(1, 10)).toBe("low");
  });
});
