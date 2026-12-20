import { sourceDirectory, threadsCopy } from "./catalog.mjs";

export class EditError extends Error {}
const conflict =
  "Joy Creator 원본이 변경됐어요. 작성한 내용을 복사한 후 창을 닫고 최신 원본을 다시 확인해 주세요.";
function check(ok, message = "수정할 원본을 확인할 수 없습니다.") {
  if (!ok) throw new EditError(message);
}
function clean(value) {
  check(
    typeof value === "string" && !value.includes("\0") && value.length <= 20000,
    "입력 내용을 확인해 주세요.",
  );
  return value.replace(/\r\n?/g, "\n").trim();
}
function validateThreads({ caption, topic }) {
  check(
    caption && [...caption].length <= 500,
    "Threads 본문은 1~500자로 입력해 주세요.",
  );
  check(
    [...topic].length <= 50 && !/[\r\n]/.test(topic),
    "Threads 주제는 한 줄로 50자까지 입력할 수 있어요.",
  );
}

// Never accept a repository path, branch, JSON key or commit message from the browser.
export function prepareEdit(item, request, { snapshot, source, stale }) {
  check(
    item && request && source && !stale,
    "최신 원본에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.",
  );
  check(request.ref === snapshot.ref, conflict);
  const { name, field } = request;
  const row = snapshot.rows[item.id];
  const platform = row?.platforms.find((p) => p.name === name);
  check(platform);
  const { files, read, exists } = source;
  const { dir } = sourceDirectory(item, files);
  check(dir);
  const meme = item.episode.startsWith("M");
  const reel = item.video && item.channel === "doit-ailo";
  const value = clean(request.value);
  const topic = name === "Threads" ? clean(request.topic) : "";
  let path, patch;
  if (name === "YouTube") {
    check(field === "title" || field === "description");
    check(!/[<>]/.test(value), "YouTube에는 < 또는 > 문자를 사용할 수 없어요.");
    if (field === "title")
      check(
        value && !value.includes("\n") && [...value].length <= 100,
        "제목은 한 줄로 1~100자까지 입력할 수 있어요.",
      );
    else
      check(
        Buffer.byteLength(value) <= 5000,
        "설명은 UTF-8 기준 5,000바이트까지 입력할 수 있어요.",
      );
    path = dir + "/youtube.json";
    patch = { [field]: value };
  } else {
    check(field === "caption" && value, "캡션을 입력해 주세요.");
    if (name === "Threads") {
      validateThreads({ caption: value, topic });
      path = dir + (meme ? "/caption.json" : "/publish.json");
      patch = { threadsCaption: value, threadsTopic: topic || null };
    } else if (name === "TikTok") {
      path = dir + "/tiktok.json";
      patch = { caption: value };
    } else {
      check(name === "Instagram");
      check(
        [...value].length <= 2200,
        "Instagram 캡션은 2,200자까지 입력할 수 있어요.",
      );
      if (item.video)
        check(
          !/^#{1,6}\s|^```/m.test(value),
          "릴스에는 마크다운 제목이나 코드 블록을 넣을 수 없어요.",
        );
      if (row.platforms.some((p) => p.name === "Threads" && p.derived))
        validateThreads(threadsCopy(value));
      if (reel)
        path = "channels/doit-ailo/reel-captions/" + item.episode + ".md";
      else if (meme) {
        path = dir + "/caption.json";
        patch = { caption: value };
      } else path = dir + "/caption.md";
    }
  }
  check(
    value !== (field === "title" ? platform.title : platform.caption) ||
      topic !== (platform.topic || ""),
    "변경된 내용이 없습니다.",
  );
  check(files.has(path) || (reel && name === "Instagram" && !exists(path)));
  let text = value + "\n";
  if (patch) {
    const data = JSON.parse(read(path));
    check(data.episode === item.episode);
    text = JSON.stringify({ ...data, ...patch }, null, 2) + "\n";
  }
  return {
    path,
    text,
    headline:
      "Update " + item.id + " " + name + " " + field + " via Viva Studio Media",
  };
}

export async function commitFiles(ref, headline, files, token, send = fetch) {
  check(token && /^[a-f0-9]{40}$/.test(ref));
  const input = {
    branch: {
      repositoryNameWithOwner: "joyfive/joy-creator",
      branchName: "main",
    },
    expectedHeadOid: ref,
    message: { headline },
    fileChanges: {
      additions: files.map(({ path, text }) => ({
        path,
        contents: Buffer.from(text).toString("base64"),
      })),
    },
  };
  const response = await send("https://api.github.com/graphql", {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      "User-Agent": "Viva-Studio-Media",
    },
    body: JSON.stringify({
      query:
        "mutation Save($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid}}}",
      variables: { input },
    }),
  });
  const result = await response.json();
  if (
    result.errors?.some((e) =>
      /expected|head oid|head commit|stale/i.test(e.message),
    )
  )
    throw new EditError(conflict);
  const oid = result.data?.createCommitOnBranch?.commit?.oid;
  check(
    response.ok && !result.errors?.length && /^[a-f0-9]{40}$/.test(oid),
    "GitHub 저장이 거부되었습니다. 쓰기 권한과 원본 변경 여부를 확인해 주세요.",
  );
  return oid;
}
