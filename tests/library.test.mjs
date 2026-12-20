import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { authorized, sign, matches } from "../lib/auth.mjs";
import { platform, summary } from "../lib/status.mjs";

test("no configuration grants no access", async () => {
  delete process.env.MEDIA_ADMIN_KEY;
  assert(!matches(""));
  assert(!(await authorized("")));
});
test("requires the configured key and rejects a session after rotation", async () => {
  const key = randomBytes(32).toString("base64url");
  process.env.MEDIA_ADMIN_KEY = key;
  assert(matches(key));
  assert(!matches("wrong"));
  const token = await sign();
  assert(await authorized(token));
  process.env.MEDIA_ADMIN_KEY = randomBytes(32).toString("base64url");
  assert(!(await authorized(token)));
});
test("hosting and caption approval are separate from social posting", () => {
  const manifest = { status: "approved" };
  const record = { status: "hosted_verified", socialPublished: false };
  assert.equal(platform("Instagram", manifest, record, "").state, "검토 중");
  assert.equal(
    platform("Instagram", manifest, record, "ok").state,
    "게시 준비",
  );
});
test("individual receipts control cross-post state", () => {
  const record = {
    status: "published",
    receipts: { "publish-receipt.json": { status: "published" } },
  };
  const channels = ["Instagram", "Threads"].map((name) =>
    platform(name, {}, record, "ok"),
  );
  assert.equal(summary(channels), "일부 게시");
  assert.equal(summary([channels[0]]), "게시 완료");
});
test("a private YouTube upload is not public", () => {
  const record = {
    status: "published",
    receipts: {
      "youtube-publish-receipt.json": { actualPrivacyStatus: "private" },
    },
  };
  assert.notEqual(platform("YouTube", {}, record, "ok").state, "게시 완료");
});
