import { describe, expect, it } from "vitest";
import { sendFailureMessage } from "./otp-errors";

describe("sendFailureMessage", () => {
  it("asks the driver to check the number only when the number is the problem", () => {
    for (const code of [60200, 60033, 60205, 21211, 21614]) {
      expect(sendFailureMessage(code), String(code)).toBe("We couldn't text that number. Check that it's a mobile number and try again.");
    }
  });

  it("says to wait when too many codes were requested", () => {
    for (const code of [60203, 60212, 20429]) {
      expect(sendFailureMessage(code), String(code)).toBe("Too many codes were sent to that number. Wait 10 minutes and try again.");
    }
  });

  it("owns the problem when texting is blocked or down on our side", () => {
    // 21608: the texting account may only text numbers verified by hand. 20003: bad credentials.
    for (const code of [21608, 20003, 60410, 500, undefined, null, "21608"]) {
      expect(sendFailureMessage(code), String(code)).toBe("We can't send texts right now. The problem is on our side, not your number. Please try again later.");
    }
  });
});
