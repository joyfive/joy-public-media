import { platform, summary } from "./status.mjs";
export function sourceDirectory({ channel, episode }, files) {
  const language = /^bias-korean-([a-z]{2})$/.exec(channel)?.[1];
  const root = "channels/" + (language ? "bias-korean" : channel) + "/content/";
  const dirs = new Set(
    [...files]
      .filter(
        (f) =>
          f.startsWith(root + episode + "-") ||
          f.startsWith(root + episode + "/"),
      )
      .map((f) => f.split("/")[3]),
  );
  const folder = [...dirs][0];
  if (dirs.size !== 1 || !/^M?\d{3}(?:-[a-z0-9]+)*$/.test(folder)) return {};
  const episodeDir = root + folder;
  return {
    episodeDir,
    dir: language ? episodeDir + "/publish/" + language : episodeDir,
  };
}

export function threadsCopy(caption, manifest = {}) {
  if (typeof manifest.threadsCaption === "string")
    return {
      caption: manifest.threadsCaption,
      topic: manifest.threadsTopic || "",
      derived: false,
    };
  let topic = "";
  const text = caption
    .replace(/(?<![\p{L}\p{N}_/])#([\p{L}\p{M}\p{N}_]+)/gu, (_, tag) => {
      topic ||= tag;
      return "";
    })
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { caption: text, topic, derived: true };
}

export function buildCatalog(media, files, read) {
  const json = (file) => JSON.parse(read(file) || "{}");
  const reels = [
    ...read("channels/doit-ailo/reels-caption.md").matchAll(
      /`{3}text\n([\s\S]*?)\n`{3}/g,
    ),
  ];
  const rows = {};
  for (const { channel, episode, id, video } of media) {
    const { episodeDir, dir } = sourceDirectory({ channel, episode }, files);
    const language = channel.startsWith("bias-korean-");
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
      ? read("channels/doit-ailo/reel-captions/" + episode + ".md") ||
        reels[Number(episode) > 0 ? 1 : 0]?.[1]
      : episode.startsWith("M")
        ? manifest.caption
        : read(dir + "/caption.md");
    const platforms = [platform("Instagram", manifest, record, caption)];
    if (
      manifest.crossPostToThreads ||
      record.receipts?.["threads-publish-receipt.json"]
    ) {
      const copy = threadsCopy(caption || "", manifest);
      platforms.push({
        ...platform("Threads", manifest, record, copy.caption),
        ...copy,
      });
    }
    const tiktok = json(dir + "/tiktok.json");
    const tiktokRecord = json(
      "publications/" + channel + "/tiktok/" + episode + ".json",
    );
    if (tiktok?.caption || tiktokRecord.status)
      platforms.push(platform("TikTok", tiktok, tiktokRecord, tiktok.caption));
    const yt = video && json(dir + "/youtube.json");
    const youtubeRecord =
      video &&
      json("publications/" + channel + "/youtube/" + episode + ".json");
    if (yt?.title || youtubeRecord?.status)
      platforms.push({
        ...platform("YouTube", yt, youtubeRecord, yt.description),
        title: yt.title,
      });
    const heading = (
      read(episodeDir + "/brief.md") ||
      (language && read(episodeDir + "/selection.md")) ||
      ""
    )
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
  return rows;
}
