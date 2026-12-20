import { execFileSync } from "node:child_process";
import { gzipSync } from "node:zlib";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { platform, summary } from "../lib/status.mjs";

const git = (...args) =>
  execFileSync("git", ["-C", process.argv[2] || "../joy-creator", ...args], {
    encoding: "utf8",
  }).trim();
const ref = git("rev-parse", "--verify", process.argv[3] || "origin/main");
const files = new Set(
  git("ls-tree", "-r", "--name-only", ref, "channels", "publications").split(
    "\n",
  ),
);
const read = (file) => (files.has(file) ? git("show", ref + ":" + file) : "");
const json = (file) => JSON.parse(read(file) || "{}");
const reels = [
  ...read("channels/doit-ailo/reels-caption.md").matchAll(
    /`{3}text\n([\s\S]*?)\n`{3}/g,
  ),
];
const rows = {};
for (const { channel, episode, id, video } of JSON.parse(
  readFileSync(".generated/media.json"),
)) {
  const source = channel.startsWith("bias-korean-") ? "bias-korean" : channel;
  const prefix = "channels/" + source + "/content/" + episode;
  const episodeDir = [...files]
    .find((f) => f.startsWith(prefix + "-") || f.startsWith(prefix + "/"))
    ?.split("/")
    .slice(0, 4)
    .join("/");
  const language = /^bias-korean-([a-z]{2})$/.exec(channel)?.[1];
  const dir = language ? episodeDir + "/publish/" + language : episodeDir;
  const post = json("publications/" + id + ".json");
  const publish = json(
    "publications/" + channel + "/reels/published/" + episode + ".json",
  );
  const record = video && publish.status ? publish : post;
  const reel = video && channel === "doit-ailo";
  const manifest = reel
    ? { status: "approved", account: "doit.ailo" }
    : json(
        dir +
          "/" +
          (video
            ? "reel-publish.json"
            : episode.startsWith("M")
              ? "caption.json"
              : "publish.json"),
      );
  const caption = reel
    ? reels[Number(episode) > 0 ? 1 : 0]?.[1]
    : episode.startsWith("M")
      ? manifest.caption
      : read(dir + "/caption.md");
  const platforms = [platform("Instagram", manifest, record, caption)];
  if (
    manifest.crossPostToThreads ||
    record.receipts?.["threads-publish-receipt.json"]
  )
    platforms.push(
      platform("Threads", manifest, record, manifest.threadsCaption || caption),
    );
  const tiktok = language && json(dir + "/tiktok.json");
  if (tiktok?.caption)
    platforms.push(
      platform(
        "TikTok",
        tiktok,
        json("publications/" + channel + "/tiktok/" + episode + ".json"),
        tiktok.caption,
      ),
    );
  const yt = video && !reel && json(dir + "/youtube.json");
  if (yt?.title)
    platforms.push({
      ...platform(
        "YouTube",
        yt,
        json("publications/" + channel + "/youtube/" + episode + ".json"),
        yt.description,
      ),
      title: yt.title,
    });
  const heading = (read(episodeDir + "/brief.md") || (language && read(episodeDir + "/selection.md")) || "")
    .split("\n")[0]
    .replace(/^#\s*(?:\d+\s*[·.:-]?\s*)?/, "");
  const title = heading || caption?.split("\n")[0] || episode;
  rows[id] = {
    title,
    platforms,
    state: summary(platforms),
    date:
      post.verifiedAt ||
      post.verifiedDate ||
      post.finishedAt ||
      post.uploadedAt ||
      "",
  };
}
const data = gzipSync(JSON.stringify({ ref, rows })).toString("base64");
if (data.length > 58000) throw Error("Snapshot too large for environment");
const old = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
const key =
  old.match(/^MEDIA_ADMIN_KEY=(.+)$/m)?.[1] ||
  randomBytes(32).toString("base64url");
const rest = old
  .split("\n")
  .filter((l) => l && !/^MEDIA_(ADMIN_KEY|CATALOG)=/.test(l));
writeFileSync(
  ".env.local",
  [...rest, "MEDIA_ADMIN_KEY=" + key, "MEDIA_CATALOG=" + data, ""].join("\n"),
  { mode: 0o600 },
);
console.log(
  ref,
  data.length,
  "bytes",
  Object.values(rows).reduce((counts, r) => {
    counts[r.state] = (counts[r.state] || 0) + 1;
    return counts;
  }, {}),
);
