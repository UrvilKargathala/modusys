import assert from "node:assert/strict";
import { alertLink, linkWithoutTask, notificationPage, taskInLink } from "./notification-link";

assert.equal(notificationPage("leave-requested", null), "/admin/leaves");
assert.equal(notificationPage("leave-rejected", null), "/leaves");
assert.equal(notificationPage("service-assigned", "/crm?tab=services&service=s1"), "/crm?tab=services&service=s1");
assert.equal(notificationPage("vendor-enquiry", null), "/crm?tab=vendors");
assert.equal(notificationPage("assigned", "t1"), null);

assert.equal(alertLink("assigned", "t1"), "/crm?tab=tasks&task=t1");
assert.equal(alertLink("mentioned", "a&b"), "/crm?tab=tasks&task=a%26b");
assert.equal(alertLink("completed", null), "/crm");
assert.equal(alertLink("attendance-correction", "/attendance/calendar?view=day"), "/attendance/calendar?view=day");

assert.equal(taskInLink(alertLink("mentioned", "a&b")), "a&b");
assert.equal(taskInLink("/crm?tab=services&service=s1"), null);
assert.equal(taskInLink("/crm"), null);
assert.equal(linkWithoutTask("/crm?tab=tasks&task=t1"), "/crm?tab=tasks");
assert.equal(linkWithoutTask("/crm?task=t1"), "/crm");

console.log("notification-link ok");
