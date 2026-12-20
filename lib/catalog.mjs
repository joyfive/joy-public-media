import { platform, summary } from "./status.mjs";
export function buildCatalog(media, files, read) {
  const json = (file) => JSON.parse(read(file) || "{}");
  const reels = [
    ...read("channels/doit-ailo/reels-caption.md").matchAll(
      /`{3}text\n([\s\S]*?)\n`{3}/g,
    ),
  ];
  const rows = {};
  for (const { channel, episode, id, video } of media) {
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
        platform(
          "Threads",
          manifest,
          record,
          manifest.threadsCaption || caption,
        ),
      );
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
