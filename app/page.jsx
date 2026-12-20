import { cookies } from "next/headers";
import { gunzipSync } from "node:zlib";
import { authorized, key } from "../lib/auth.mjs";
import { readCreator, sourceEnabled } from "../lib/creator.mjs";
import media from "../.generated/media.json";
import { Login, Library } from "./ui";

export default async function Page() {
  const token = (await cookies()).get("media-session")?.value;
  if (!(await authorized(token))) return <Login configured={!!key()} />;
  const auto = sourceEnabled();
  const { snapshot: live, stale } = auto ? await readCreator(media, true) : {};
  const data = process.env.MEDIA_CATALOG;
  const snapshot =
    live ?? (data ? JSON.parse(gunzipSync(Buffer.from(data, "base64"))) : {});
  const items = media.map((item) => ({
    ...item,
    title: item.type,
    state: "검토 중",
    platforms: [{ name: "Instagram", state: "검토 중" }],
    ...snapshot.rows?.[item.id],
  }));
  return (
    <Library
      auto={auto}
      stale={!!stale}
      items={items}
      revision={snapshot.ref}
      writable={!!(process.env.CREATOR_WRITE_TOKEN && live && !stale)}
    />
  );
}
