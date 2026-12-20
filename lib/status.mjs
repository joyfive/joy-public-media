export function platform(name, manifest, record, caption) {
  const key = name === "Instagram" ? "" : name.toLowerCase() + "-";
  const receipt = record.receipts?.[key + "publish-receipt.json"];
  const url = receipt?.url || receipt?.permalink;
  const published =
    receipt?.status === "published" ||
    (name === "YouTube" &&
      receipt?.actualPrivacyStatus === "public" &&
      record.status === "published");
  const state = published
    ? "게시 완료"
    : receipt?.status === "failed" || (!receipt && record.status === "failed")
      ? "실패"
      : record.status === "scheduled"
        ? "예약"
        : caption && manifest.status === "approved"
          ? "게시 준비"
          : "검토 중";
  return {
    name,
    state,
    caption,
    account: receipt?.account || manifest.account,
    scheduledAt: record.scheduledAt,
    url:
      published &&
      /^https:\/\/(www\.)?(youtube\.com|youtu\.be|instagram\.com|tiktok\.com|threads\.(net|com))\//i.test(
        url,
      )
        ? url
        : undefined,
  };
}

export function summary(platforms) {
  const states = platforms.map((p) => p.state);
  if (states.every((s) => s === "게시 완료")) return "게시 완료";
  if (states.includes("게시 완료")) return "일부 게시";
  return ["실패", "예약", "검토 중", "게시 준비"].find((s) =>
    states.includes(s),
  );
}
