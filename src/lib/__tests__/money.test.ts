import { describe, expect, it } from "vitest";
import { formatNaira, koboToNaira, nairaToKobo } from "../money";

describe("money helpers (integer kobo)", () => {
  it("converts naira strings and numbers to integer kobo without float drift", () => {
    expect(nairaToKobo(3500)).toBe(350000);
    expect(nairaToKobo("₦5,500.50")).toBe(550050);
    expect(nairaToKobo("19.99")).toBe(1999);
    expect(nairaToKobo("")).toBe(0);
  });

  it("converts kobo back to naira", () => {
    expect(koboToNaira(350000)).toBe(3500);
    expect(koboToNaira(550050)).toBe(5500.5);
  });

  it("formats kobo as Nigerian Naira with proper signs", () => {
    expect(formatNaira(350000)).toBe("₦3,500");
    expect(formatNaira(550050)).toBe("₦5,500.50");
    expect(formatNaira(-250000)).toBe("−₦2,500");
    expect(formatNaira(150000, { showSign: true })).toBe("+₦1,500");
  });
});
