import { afterwards } from "src/utils/internal/afterwards";
import { describe, expect, test } from "vitest";

const raise = () => {
  throw new Error("x");
};

describe("what comes afterwards", () => {
  test("comes at once when nothing takes time, and after it when something does", async () => {
    const double = (value: number) => value * 2;

    expect(afterwards(() => 1, double)).toBe(2);
    await expect(afterwards(() => Promise.resolve(1), double)).resolves.toBe(2);
  });

  test("hears what broke, at once or later, and otherwise whoever asked does", async () => {
    const read = (error: unknown) => String(error);

    expect(afterwards(raise, read, read)).toBe("Error: x");
    await expect(
      afterwards(() => Promise.reject(new Error("y")), read, read),
    ).resolves.toBe("Error: y");
    expect(() => afterwards(raise, read)).toThrow("x");
    await expect(
      afterwards(() => Promise.reject(new Error("y")), read),
    ).rejects.toThrow("y");
  });
});
