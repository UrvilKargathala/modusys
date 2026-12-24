import assert from "node:assert/strict";
import { dayKey, flakeCount, inSnowSeason, seasonGreeting } from "@/lib/layout/snow-season";

assert.equal(dayKey(new Date(2027, 0, 1, 23, 59)), "2027-01-01");
assert.equal(inSnowSeason(new Date(2026, 11, 23, 23, 59, 59)), false);
assert.equal(inSnowSeason(new Date(2026, 11, 24, 0, 0, 0)), true);
assert.equal(inSnowSeason(new Date(2026, 11, 25, 12)), true);
assert.equal(inSnowSeason(new Date(2027, 0, 1, 23, 59, 59)), true);
assert.equal(inSnowSeason(new Date(2027, 0, 2, 0, 0, 0)), false);
assert.equal(inSnowSeason(new Date(2027, 11, 25)), false);

assert.equal(seasonGreeting(new Date(2026, 11, 24)), "Merry Christmas");
assert.equal(seasonGreeting(new Date(2026, 11, 30, 23, 59, 59)), "Merry Christmas");
assert.equal(seasonGreeting(new Date(2026, 11, 31)), "Happy New Year 2027");
assert.equal(seasonGreeting(new Date(2027, 0, 1, 23, 59)), "Happy New Year 2027");

assert.ok(flakeCount(390, 844) <= 32);
assert.equal(flakeCount(2560, 1440), 110);
assert.ok(flakeCount(390, 844) < flakeCount(1440, 900));

console.log("snow season ok");
