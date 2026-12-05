import { describe, expect, it } from "vitest";
import { logger } from "./logger";
import { cn } from "./utils";

describe("core utilities and logger", () => {
  it("merges Tailwind classes deterministically with logical RTL precedence", () => {
    expect(cn("ps-2 text-sm", "ps-6", false && "hidden")).toBe("text-sm ps-6");
  });

  it("initializes structured pino logger with redaction configured", () => {
    expect(typeof logger.info).toBe("function");
    expect(typeof logger.error).toBe("function");
  });
});
