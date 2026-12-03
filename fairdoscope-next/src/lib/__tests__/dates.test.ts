import { describe, expect, it } from "vitest";
import { parseDate } from "../typing/dates";

describe("parseDate", () => {
  const cases: Array<[string, string, boolean?, boolean?]> = [
    // input, iso, hasTime, hasZone
    ["2022-06-05", "2022-06-05", false, false],
    ["2022-06-05T19:48:04Z", "2022-06-05T19:48:04Z", true, true],
    ["2022-06-05T19:48:04.707093", "2022-06-05T19:48:04.707093", true, false],
    ["2022-06-05T19:48:04+0200", "2022-06-05T19:48:04+02:00", true, true],
    ["2022-06-05 19:48:04", "2022-06-05T19:48:04", true, false],
    ["2022-06-05 19:48:04 UTC", "2022-06-05T19:48:04Z", true, true],
    ["20220605 19:48:04 UTC", "2022-06-05T19:48:04Z", true, true],
    ["20220605T194804Z", "2022-06-05T19:48:04Z", true, true],
    ["20220605194804", "2022-06-05T19:48:04", true, false],
    ["20220605", "2022-06-05", false, false],
    ["2022/06/05", "2022-06-05", false, false],
    ["05.06.2022", "2022-06-05", false, false],
    ["05.06.2022 19:48", "2022-06-05T19:48:00", true, false],
    ["5/6/2022", "2022-06-05", false, false],
    ["06/25/2022", "2022-06-25", false, false],
    ["Sun, 05 Jun 2022 19:48:04 GMT", "2022-06-05T19:48:04Z", true, true],
    ["5 June 2022", "2022-06-05", false, false],
    ["June 5th, 2022", "2022-06-05", false, false],
    ["2022-06-05 19:48:04 CEST", "2022-06-05T19:48:04+02:00", true, true],
    ["2022-06-05 19:48:04 UTC-05:00", "2022-06-05T19:48:04-05:00", true, true],
    ["1654458484", "2022-06-05T19:48:04.000Z", true, true],
    ["1654458484000", "2022-06-05T19:48:04.000Z", true, true],
    ["2024-02-29", "2024-02-29", false, false],
  ];

  it.each(cases)("parses %s", (input, iso, hasTime, hasZone) => {
    expect(parseDate(input, { lenient: true })).toEqual({ iso, hasTime, hasZone });
  });

  it.each(["hello 2022", "P7D", "1234", "31.02.2022", "2023-02-29", "2022-13-01", "2022-06-05 25:00:00", "2022-06-05 19:48 IST", "2022-06-05 19:48 CST", "12345678901", "21.T11981/6ab4", "1.2.3.4"])(
    "rejects %s",
    (input) => {
      expect(parseDate(input, { lenient: true })).toBeUndefined();
    },
  );

  it("only accepts digit-only values in lenient mode", () => {
    expect(parseDate("20220605")).toBeUndefined();
    expect(parseDate("1654458484")).toBeUndefined();
    expect(parseDate("20220605 19:48:04 UTC")).toBeDefined();
    expect(parseDate("20220605T194804Z")).toBeDefined();
  });
});
