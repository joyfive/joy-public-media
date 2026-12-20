import test from "node:test";
import assert from "node:assert/strict";
import { commitFiles, prepareEdit } from "../lib/editor.mjs";
import { buildCatalog } from "../lib/catalog.mjs";

const ref = "a".repeat(40);
function setup(channel = "bias-korean-en", video = true, episode = "001") {
  const item = {
    channel,
    episode,
    video,
    id: channel + "/" + (video ? "reels/" : "") + episode,
  };
  const folder =
    channel === "bias-korean-en"
      ? "channels/bias-korean/content/001-example/publish/en/"
      : "channels/" + channel + "/content/" + episode + "-example/";
  const meta = {
    episode,
    status: "approved",
    crossPostToThreads: true,
    media: { bytes: 99 },
  };
  const docs = {
    [folder + "caption.md"]: "Original #topic",
    [folder + "reel-publish.json"]: JSON.stringify({
      ...meta,
      crossPostToThreads: false,
    }),
    [folder + "publish.json"]: JSON.stringify(meta),
    [folder + "caption.json"]: JSON.stringify({ ...meta, caption: "meme" }),
    ...(video
      ? {
          [folder + "youtube.json"]: JSON.stringify({
            ...meta,
            title: "Title",
            description: "Description",
          }),
          [folder + "tiktok.json"]: JSON.stringify({
            ...meta,
            caption: "TikTok",
          }),
        }
      : {}),
  };
  function state() {
    const source = {
      files: new Set(Object.keys(docs)),
      read: (p) => docs[p]?.trim() || "",
      exists: (p) => p in docs,
    };
    return {
      source,
      snapshot: { ref, rows: buildCatalog([item], source.files, source.read) },
    };
  }
  const save = (name, field = "caption", value = "Edited", extra = {}) =>
    prepareEdit(
      item,
      { name, field, value, topic: "new", ref, ...extra },
      state(),
    );
  return {
    save,
    folder,
    meta,
    docs,
    platforms: () => state().snapshot.rows[item.id].platforms,
  };
}
test("language-specific title and description change independently, preserving publishing fields", () => {
  const { save, folder, meta } = setup();
  const change = save("YouTube", "title");
  assert.equal(change.path, folder + "youtube.json");
  assert.deepEqual(JSON.parse(change.text), {
    ...meta,
    title: "Edited",
    description: "Description",
  });
  assert.deepEqual(JSON.parse(save("YouTube", "description").text), {
    ...meta,
    title: "Title",
    description: "Edited",
  });
  assert.deepEqual(JSON.parse(save("TikTok").text), {
    ...meta,
    caption: "Edited",
  });
  assert.equal(save("Instagram").path, folder + "caption.md");
});
test("an explicit Threads edit stays independent, including for a meme", () => {
  for (const episode of ["001", "M001"]) {
    const { save, docs, platforms } = setup("doit-ailo", false, episode);
    assert.equal(
      platforms()[1].caption,
      episode === "001" ? "Original" : "meme",
    );
    const result = save("Threads");
    docs[result.path] = result.text;
    const insta = save("Instagram", "caption", "Only Instagram");
    docs[insta.path] = insta.text;
    assert.equal(platforms()[1].caption, "Edited");
    assert.equal(platforms()[1].topic, "new");
    assert.equal(platforms()[0].caption, "Only Instagram");
  }
});
test("reels never overwrite a carousel or a shared default", () => {
  const { save, docs, platforms } = setup("doit-ailo");
  const { path, text } = save("Instagram");
  assert.equal(path, "channels/doit-ailo/reel-captions/001.md");
  docs[path] = text;
  assert.equal(platforms()[0].caption, "Edited");
});
test("rejects stale edits, invalid fields, wrong platforms, ambiguous sources and oversized copy", () => {
  const { save, docs } = setup();
  assert.throws(
    () => save("Instagram", "caption", "text", { ref: "b".repeat(40) }),
    /변경/,
  );
  assert.throws(() => save("YouTube", "title", "a".repeat(101)));
  assert.throws(() => save("YouTube", "description", "한".repeat(1667)));
  assert.throws(() => save("YouTube", "privacyStatus"));
  assert.throws(() => save("Threads"));
  assert.throws(() => save("TikTok", "caption", " "));
  docs["channels/bias-korean/content/001-other/brief.md"] = "other";
  assert.throws(() => save("Instagram"));
});
test("atomic GitHub commit uses expected head and refuses concurrent updates", async () => {
  const change = setup().save("YouTube", "title");
  await assert.rejects(
    commitFiles(ref, change.headline, [change], "mock", async (url, init) => {
      const { input } = JSON.parse(init.body).variables;
      assert.equal(input.expectedHeadOid, ref);
      assert.equal(input.branch.branchName, "main");
      assert.equal(input.fileChanges.additions[0].path, change.path);
      return Response.json({
        errors: [{ message: "expected head oid mismatch" }],
      });
    }),
    /변경/,
  );
});
