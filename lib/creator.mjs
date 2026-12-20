import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { buildCatalog } from "./catalog.mjs";

const run = promisify(execFile);
const repo = "repos/joyfive/joy-creator";
const validOid = (oid) => typeof oid === "string" && /^[0-9a-f]{40}$/.test(oid);

export function sourceEnabled() {
  return Boolean(
    process.env.CREATOR_READ_TOKEN ||
    (!process.env.VERCEL && process.env.MEDIA_USE_LOCAL_GH === "1"),
  );
}

async function github(path, query) {
  const token = process.env.CREATOR_READ_TOKEN;
  if (!token) {
    if (!sourceEnabled()) throw Error("No GitHub source");
    const args = ["api", path];
    if (query) args.push("-f", "query=" + query);
    const { stdout } = await run("gh", args, {
      maxBuffer: 8 * 1024 * 1024,
      timeout: 15000,
    });
    return JSON.parse(stdout);
  }
  const response = await fetch("https://api.github.com/" + path, {
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "Viva-Studio-Media",
    },
    method: query ? "POST" : "GET",
    body: query ? JSON.stringify({ query }) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error("GitHub " + response.status);
  return response.json();
}

// Pin all reads to one commit. Request only the blobs consumed by the catalog.
async function load(media, api, ref, previous) {
  const { tree, truncated } = await api(
    repo + "/git/trees/" + ref + "?recursive=1",
  );
  if (truncated || !tree?.length) throw Error("Incomplete tree");
  const paths = new Map(
    tree.filter((f) => f.type === "blob").map((f) => [f.path, f.sha]),
  );
  const needed = new Set();
  buildCatalog(media, new Set(paths.keys()), (path) => {
    if (paths.has(path)) needed.add(paths.get(path));
    return "";
  });
  if (!needed.size) throw Error("Missing inputs");
  const blobs = new Map();
  for (const oid of needed) {
    if (!validOid(oid)) throw Error("Invalid blob id");
    if (previous?.blobs.has(oid)) blobs.set(oid, previous.blobs.get(oid));
  }
  const pending = [...needed].filter((oid) => !blobs.has(oid));
  while (pending.length) {
    const batch = pending.splice(0, 80);
    const fields = batch
      .map(
        (oid, i) =>
          "b" +
          i +
          ': object(oid:"' +
          oid +
          '"){... on Blob {text isTruncated}}',
      )
      .join("\n");
    const result = await api(
      "graphql",
      'query {repository(owner:"joyfive",name:"joy-creator"){' + fields + "}}",
    );
    if (result.errors?.length) throw Error("GitHub returned errors");
    batch.forEach((oid, i) => {
      const blob = result.data?.repository?.["b" + i];
      if (typeof blob?.text !== "string" || blob.isTruncated)
        throw Error("Incomplete blob");
      blobs.set(oid, blob.text);
    });
  }
  const files = new Set(
    tree
      .filter((f) => f.type === "blob" && (!f.mode || f.mode === "100644"))
      .map((f) => f.path),
  );
  const read = (path) => blobs.get(paths.get(path))?.trim() || "";
  const rows = buildCatalog(media, files, read);
  return {
    snapshot: { ref, rows },
    blobs,
    source: { files, read, exists: (path) => paths.has(path) },
  };
}

// A failed read must never replace the last complete revision.
export function createReader(api = github, now = Date.now) {
  let last,
    flight,
    expires = 0,
    stale = false;
  async function update(media) {
    try {
      const { object } = await api(repo + "/git/ref/heads/main");
      if (!validOid(object?.sha)) throw Error("Invalid commit");
      if (last?.snapshot.ref !== object.sha)
        last = await load(media, api, object.sha, last);
      stale = false;
    } catch {
      stale = true;
    }
    expires = now() + 30000;
  }
  const reader = async (media, force = false) => {
    if (force && flight) await flight;
    if (force || now() >= expires) {
      flight ??= update(media).finally(() => {
        flight = undefined;
      });
      await flight;
    }
    return {
      snapshot: last?.snapshot,
      stale,
      ...(last && !stale ? { source: last.source } : {}),
    };
  };
  reader.invalidate = () => {
    expires = 0;
  };
  return reader;
}
export const readCreator = createReader();
