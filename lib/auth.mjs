import { timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

export function key() {
  const value = process.env.MEDIA_ADMIN_KEY;
  return value && value.length >= 32 ? Buffer.from(value) : null;
}
export function matches(input) {
  const expected = key();
  const candidate = Buffer.from(typeof input === "string" ? input : "");
  return (
    !!expected &&
    candidate.length === expected.length &&
    timingSafeEqual(candidate, expected)
  );
}
export function sign() {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("media-admin")
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(key());
}
export async function authorized(token) {
  if (!token || !key()) return false;
  try {
    await jwtVerify(token, key(), {
      algorithms: ["HS256"],
      subject: "media-admin",
      maxTokenAge: "8h",
    });
    return true;
  } catch {
    return false;
  }
}
