import {
  buildRelationshipReport,
  getUsernameFromHref,
  normalizeUsername,
} from "./relationshipImport";

describe("relationship import helpers", () => {
  test("filters invalid placeholder usernames", () => {
    expect(normalizeUsername("..")).toBe("");
    expect(normalizeUsername("__")).toBe("");
    expect(normalizeUsername(" @.. ")).toBe("");
  });

  test("extracts usernames from Instagram profile links only as valid handles", () => {
    expect(getUsernameFromHref("https://www.instagram.com/example.user/")).toBe(
      "example.user"
    );
    expect(getUsernameFromHref("https://www.instagram.com/../")).toBe("");
  });

  test("relationship report compares sanitized usernames cleanly", () => {
    const report = buildRelationshipReport(
      [{ username: "alice" }],
      [{ username: "alice" }, { username: "bob" }]
    );

    expect(report.followersCount).toBe(1);
    expect(report.followingCount).toBe(2);
    expect(report.notFollowingBack).toEqual([{ username: "bob" }]);
    expect(report.mutuals).toEqual([{ username: "alice" }]);
  });
});
