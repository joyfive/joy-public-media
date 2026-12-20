import {
  readdirSync,
  mkdirSync,
  copyFileSync,
  existsSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";

const items = new Map();
const paths = new Set();
for (const channel of readdirSync(".").filter((s) =>
  /^(blog|doit-ailo|herlines|margin-notes|bias-korean-[a-z]{2})$/.test(s),
)) {
  for (const file of readdirSync(channel, { recursive: true }).sort()) {
    if (!/\.(jpg|png|mp4)$/.test(file)) continue;
    const path = channel + "/" + file;
    mkdirSync(dirname("public/" + path), { recursive: true });
    const target = "public/" + path;
    if (
      !existsSync(target) ||
      statSync(path).mtimeMs > statSync(target).mtimeMs ||
      statSync(path).size !== statSync(target).size
    )
      copyFileSync(path, target);
    paths.add("/" + path);
    const match = file.match(
      /^(?:(reels)\/(\d+)\.mp4|(M?\d+)\/\d+\.(?:jpg|png))$/,
    );
    if (!match) continue;
    const [, video, clip, post] = match;
    const id = channel + "/" + (video ? "reels/" + clip : post);
    if (!items.has(id))
      items.set(id, {
        id,
        channel,
        episode: clip || post,
        files: [],
        video: !!video,
      });
    items.get(id).files.push("/" + path);
  }
}
for (const item of items.values()) {
  const cover = "/" + item.id + "-cover.jpg";
  item.cover = item.video ? (paths.has(cover) ? cover : null) : item.files[0];
  item.type = item.video
    ? "영상"
    : item.files.length > 1
      ? "카드뉴스"
      : "단일 이미지";
}
mkdirSync(".generated", { recursive: true });
writeFileSync(".generated/media.json", JSON.stringify([...items.values()]));
console.log(paths.size, "public assets,", items.size, "library items");
