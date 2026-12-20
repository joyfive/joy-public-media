import { test } from "node:test";
import assert from "node:assert/strict";
import { createReader } from "../lib/creator.mjs";

const media = [
  {
    channel: "herlines",
    episode: "003",
    video: true,
    id: "herlines/reels/003",
  },
];
const oid = (n) => String(n).padStart(40, "0");
const dir = "channels/herlines/content/003-example/";
function fixture() {
  let now = 0,
    version = 1;
  const calls = [];
  const api = async (path, query) => {
    calls.push(path);
    if (path.endsWith("/ref/heads/main"))
      return { object: { sha: oid(version) } };
    if (path.includes("/trees/")) {
      assert.ok(path.includes(oid(version)));
      if (version === 3) return { truncated: true, tree: [] };
      return {
        tree: [
          [dir + "caption.md", version],
          [dir + "youtube.json", 10],
          ["publications/herlines/youtube/003.json", version + 10],
          ["channels/another/content/003-x/caption.md", 99],
        ].map(([path, id]) => ({ type: "blob", path, sha: oid(id) })),
      };
    }
    const repository = {};
    const content = {
      1: "first",
      2: "second",
      4: "fourth",
      10: JSON.stringify({
        title: "yt",
        description: "text",
        status: "approved",
      }),
      11: "{}",
      12: JSON.stringify({
        status: "published",
        receipts: {
          "youtube-publish-receipt.json": { actualPrivacyStatus: "public" },
        },
      }),
      14: "{invalid",
    };
    for (const [, key, sha] of query.matchAll(/(b\d+): object\(oid:"(\d+)"/g)) {
      const text = content[Number(sha)];
      assert.notEqual(text, undefined);
      repository[key] = { text };
    }
    return { data: { repository } };
  };
  const reader = createReader(api, () => now);
  return {
    read: () => reader(media),
    calls,
    advance(n) {
      version = n;
      now += 61000;
    },
  };
}
test("coalesces refreshes, reuses unchanged commits, syncs captions and receipts together", async () => {
  const { read, calls, advance } = fixture();
  const [initial] = await Promise.all([read(), read()]);
  assert.equal(
    initial.snapshot.rows[media[0].id].platforms[0].caption,
    "first",
  );
  assert.equal(calls.length, 3);
  advance(1);
  await read();
  assert.equal(calls.length, 4);
  advance(2);
  const next = await read();
  const platforms = next.snapshot.rows[media[0].id].platforms;
  assert.equal(platforms[0].caption, "second");
  assert.equal(platforms[1].state, "게시 완료");
  assert.equal(next.snapshot.ref, oid(2));
});
test("partial and malformed responses keep the last complete catalog and allow recovery", async () => {
  const { read, advance } = fixture();
  advance(3);
  assert.deepEqual(await read(), { stale: true, snapshot: undefined });
  advance(1);
  const initial = await read();
  for (const version of [3, 4]) {
    advance(version);
    const failed = await read();
    assert.equal(failed.stale, true);
    assert.equal(failed.snapshot, initial.snapshot);
  }
  advance(2);
  assert.equal((await read()).stale, false);
});
