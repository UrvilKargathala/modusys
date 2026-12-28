import assert from "node:assert/strict";
import { fileExt, fileKind, fileKindOf, fileTypeLabel, formatFileSize, isCadFile, leadFileMime, TASK_FILE_ACCEPT, taskFileMime, uploadContentType } from "./file-types";

assert.equal(fileExt("Kitchen Plan.DWG"), "dwg");
assert.equal(fileExt("no-extension"), "");
assert.equal(fileExt("plan.dwg.exe"), "exe");

assert.equal(leadFileMime("plan.dwg"), "application/acad");
assert.equal(leadFileMime("plan.DXF"), "application/dxf");
assert.equal(leadFileMime("page.html"), null);
assert.equal(leadFileMime("logo.svg"), null);
assert.equal(leadFileMime("setup.exe"), null);

assert.equal(uploadContentType("plan.dwg", ""), "application/acad");
assert.equal(uploadContentType("plan.dwg", "image/vnd.dwg"), "application/acad");
assert.equal(uploadContentType("photo.jpg", "image/jpeg"), "image/jpeg");
assert.equal(uploadContentType("rates.xlsx", ""), leadFileMime("rates.xlsx"));
assert.equal(uploadContentType("thing.bin", ""), "application/octet-stream");

assert.equal(taskFileMime("site.MP4"), "video/mp4");
assert.equal(taskFileMime("site.mov"), "video/quicktime");
assert.equal(taskFileMime("plan.dwg"), "application/acad");
assert.equal(taskFileMime("page.html"), null);
assert.equal(taskFileMime("logo.svg"), null);
assert.equal(leadFileMime("site.mp4"), null);
assert.ok(TASK_FILE_ACCEPT.includes(".pdf,") && TASK_FILE_ACCEPT.endsWith(".mp4,.mov,.webm"));
assert.equal(uploadContentType("site.mov", ""), "video/quicktime");

assert.deepEqual(["a.png", "site.MP4", "k.dwg", "rates.xlsx", "no-extension"].map(fileKindOf), ["image", "video", "document", "document", "document"]);
assert.deepEqual(["k.dwg", "no-extension"].map(fileTypeLabel), ["DWG", "File"]);

assert.equal(isCadFile("a.dxf"), true);
assert.equal(isCadFile("a.pdf"), false);
assert.equal(fileKind("image/png"), "image");
assert.equal(fileKind("image/heic"), "document");
assert.equal(fileKind("application/acad"), "document");
assert.equal(fileKind("video/mp4"), "video");
assert.equal(formatFileSize(10), "1 KB");
assert.equal(formatFileSize(5 * 1024 * 1024), "5.0 MB");

console.log("file-types: ok");
