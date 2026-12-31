import assert from "node:assert/strict";
import { alertsWhenClosed, isComputer } from "./browser";

const WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15";
const FIREFOX = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:145.0) Gecko/20100101 Firefox/145.0";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";

assert.equal(isComputer(WIN, 0), true);
assert.equal(isComputer(WIN, 10), true);
assert.equal(isComputer(SAFARI, 0), true);
assert.equal(isComputer(SAFARI, 5), false);
assert.equal(isComputer(ANDROID, 5), false);
assert.equal(isComputer(IPHONE, 5), false);

assert.equal(alertsWhenClosed(`${WIN} Edg/143.0.0.0`), true);
assert.equal(alertsWhenClosed(`${MAC} Edg/143.0.0.0`), false);
assert.equal(alertsWhenClosed(WIN), false);
assert.equal(alertsWhenClosed(MAC), false);
assert.equal(alertsWhenClosed(SAFARI), true);
assert.equal(alertsWhenClosed(FIREFOX), false);

console.log("alerts browser ok");
