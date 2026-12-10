import { describe, expect, it } from "vitest";

import { formatAda, parseAda } from "./money";

describe("parseAda", () => {
  it.each([
    ["12", 12_000_000n],
    ["12.5", 12_500_000n],
    ["0.000001", 1n],
    ["1,25", 1_250_000n],
    [" 3 ", 3_000_000n],
  ])("parses %j", (input, lovelace) => {
    expect(parseAda(input)).toBe(lovelace);
  });

  it.each(["", "abc", "-1", "1.0000001", "1e6", "1.2.3"])("rejects %j", (input) => {
    expect(parseAda(input)).toBeNull();
  });
});

describe("formatAda", () => {
  it("formats with grouping and trims trailing zeros", () => {
    expect(formatAda(1_234_500_000n)).toBe("1,234.5");
    expect(formatAda(1n)).toBe("0.000001");
    expect(formatAda(0n)).toBe("0");
  });

  it("round-trips with parseAda", () => {
    expect(parseAda(formatAda(98_765_432n).replace(/,/g, ""))).toBe(98_765_432n);
  });
});
