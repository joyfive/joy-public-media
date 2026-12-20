"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { matches, sign } from "../lib/auth.mjs";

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
