"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { authorized, matches, sign } from "../lib/auth.mjs";

import media from "../.generated/media.json";
import { readCreator } from "../lib/creator.mjs";
import { commitFiles, prepareEdit, EditError } from "../lib/editor.mjs";
import { revalidatePath } from "next/cache";

export async function login(previous, form) {
  if (!matches(form.get("password"))) {
    await new Promise((resolve) => setTimeout(resolve, 750));
    return "비밀번호를 확인해 주세요.";
  }
  const jar = await cookies();
  jar.set("media-session", await sign(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 28800,
  });
  redirect("/");
}
export async function logout() {
  const jar = await cookies();
  jar.delete("media-session");
  redirect("/");
}

export async function saveCopy(request) {
  if (!(await authorized((await cookies()).get("media-session")?.value)))
    return {
      error: "로그인이 만료됐어요. 내용을 복사한 후 다시 로그인해 주세요.",
    };
  const token = process.env.CREATOR_WRITE_TOKEN;
  if (!token) return { error: "쓰기 권한이 설정되지 않았습니다." };
  const item = media.find((i) => i.id === request?.id);
  if (!item) return { error: "콘텐츠를 찾을 수 없습니다." };
  try {
    const latest = await readCreator(media, true);
    const change = prepareEdit(item, request, latest);
    const oid = await commitFiles(
      latest.snapshot.ref,
      change.headline,
      [change],
      token,
    );
    readCreator.invalidate();
    revalidatePath("/");
    return { oid };
  } catch (e) {
    return {
      error:
        e instanceof EditError
          ? e.message
          : "저장 결과를 확인할 수 없어요. 입력 내용을 복사하고 최신 기록을 확인해 주세요.",
    };
  }
}
