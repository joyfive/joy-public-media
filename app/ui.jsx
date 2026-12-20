"use client";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Menu,
  Check,
  ChevronDown,
  Clapperboard,
  Copy,
  Download,
  Eye,
  EyeOff,
  Image as Photo,
  Images,
  LockKeyhole,
  LogOut,
  Search,
} from "lucide-react";
import { login, logout } from "./actions";

const names = {
  "doit-ailo": "Doit! Ailo",
  herlines: "Her Lines",
  "margin-notes": "Margin Notes",
};
const label = (channel) =>
  names[channel] || "Bias’s Korean · " + channel.slice(-2).toUpperCase();
const tabs = [
  "전체",
  "검토 중",
  "게시 준비",
  "예약",
  "일부 게시",
  "게시 완료",
  "실패",
];
const types = { 영상: Clapperboard, 카드뉴스: Images, "단일 이미지": Photo };

function Logo() {
  return (
    <strong className="brand" lang="en" aria-label="Viva Studio Media">
      VIVASTUDIO<span>MEDIA</span>
    </strong>
  );
}

export function Login({ configured }) {
  const [error, action, busy] = useActionState(login, "");
  const [show, toggle] = useState(false);
  return (
    <main className="login">
      <form action={action}>
        <Logo />
        <h1>관리자 로그인</h1>
        <div className="field">
          <LockKeyhole />
          <input
            name="password"
            aria-label="비밀번호"
            placeholder="비밀번호를 입력하세요"
            required
            type={show ? "text" : "password"}
            autoComplete="current-password"
          />
          <button
            type="button"
            aria-label={show ? "비밀번호 숨기기" : "비밀번호 보기"}
            onClick={() => toggle(!show)}
          >
            {show ? <EyeOff /> : <Eye />}
          </button>
        </div>
        <button className="primary" disabled={!configured || busy}>
          {busy ? "확인 중…" : "로그인"}
        </button>
        <p role="alert">
          {configured ? error : "관리자 비밀번호 설정이 필요합니다."}
        </p>
      </form>
    </main>
  );
}
function Filter({ name, value, options, change }) {
  return (
    <label className="filter" data-active={value !== name} title={value}>
      <select
        aria-label={name}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <ChevronDown />
    </label>
  );
}
function Status({ state }) {
  return (
    <span className="status" title={state} data-state={state}>
      {state}
    </span>
  );
}
function Row({ item, active, open }) {
  const Icon = types[item.type];
  return (
    <button className="row" aria-current={active} onClick={open}>
      <span className="thumb">
        {item.cover ? <img loading="lazy" src={item.cover} alt="" /> : <Icon />}
      </span>
      <span className="info">
        <b>
          {label(item.channel)} {item.episode}
        </b>
        <span>{item.title}</span>
      </span>
      <Status state={item.state} />
    </button>
  );
}
export function Library({ items, revision, auto, stale }) {
  const router = useRouter();
  useEffect(() => {
    if (!auto) return;
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [auto, router]);
  const syncLabel = stale
    ? revision
      ? "동기화 지연 · 이전 기록 표시 중"
      : "게시 기록 연결 실패"
    : auto
      ? "자동 동기화"
      : "저장된 기록";

  const [status, setStatus] = useState("상태");
  const [channel, setChannel] = useState("채널");
  const [type, setType] = useState("유형");
  const [sort, setSort] = useState("최신순");
  const [query, search] = useState("");
  const [selected, open] = useState("");
  const [collapsed, toggle] = useState(false);
  const [detail, show] = useState(false);
  const channels = [...new Set(items.map((i) => label(i.channel)))].sort();
  const visible = items.filter(
    (i) =>
      (channel === "채널" || channel === label(i.channel)) &&
      (type === "유형" || type === i.type) &&
      (status === "상태" ||
        status === i.state ||
        (status === "실패" && i.platforms.some((p) => p.state === "실패"))) &&
      [
        label(i.channel),
        i.title,
        i.episode,
        ...i.platforms.map((p) => p.caption),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  visible.sort((a, b) => {
    const latest =
      (b.date || "").localeCompare(a.date || "") ||
      b.episode.localeCompare(a.episode);
    if (sort === "오래된순") return -latest;
    if (sort === "미게시 우선")
      return (
        Number(a.state === "게시 완료") - Number(b.state === "게시 완료") ||
        latest
      );
    return latest;
  });
  const current = visible.find((i) => i.id === selected) || visible[0];
  return (
    <div
      className={
        "shell" + (collapsed ? " collapsed" : "") + (detail ? " detail" : "")
      }
    >
      <aside>
        <div className="bar">
          <Logo />
          <form className="mobile" action={logout}>
            <button aria-label="로그아웃">
              <LogOut />
            </button>
          </form>
        </div>
        <div className="tools">
          {stale && (
            <div className="sync-warning" role="status">
              {syncLabel}
            </div>
          )}
          <div className="line">
            <h2>
              콘텐츠 <span>{visible.length}</span>
            </h2>
            <label className="sort">
              <ArrowUpDown />
              {sort}
              <select
                aria-label="정렬"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                {["최신순", "오래된순", "미게시 우선"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            <Search />
            <input
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="콘텐츠 검색"
              aria-label="콘텐츠 검색"
            />
          </label>
          <div className="filters">
            <Filter
              name="채널"
              options={["채널", ...channels]}
              value={channel}
              change={setChannel}
            />
            <Filter
              name="유형"
              options={["유형", ...Object.keys(types)]}
              value={type}
              change={setType}
            />
            <Filter
              name="상태"
              options={["상태", ...tabs.slice(1)]}
              value={status}
              change={setStatus}
            />
          </div>
        </div>
        <div className="list">
          {visible.map((item) => (
            <Row
              key={item.id}
              item={item}
              active={current === item}
              open={() => {
                open(item.id);
                show(true);
              }}
            />
          ))}
          {!visible.length && (
            <div className="empty">
              검색 결과가 없습니다.
              <button
                onClick={() => {
                  setStatus("상태");
                  setChannel("채널");
                  setType("유형");
                  search("");
                }}
              >
                필터 초기화
              </button>
            </div>
          )}
        </div>
      </aside>
      <main>
        <header className="bar">
          <button
            className="desktop"
            onClick={() => toggle(!collapsed)}
            aria-expanded={!collapsed}
            aria-label="콘텐츠 목록"
          >
            <Menu />
          </button>
          <button
            className="mobile"
            onClick={() => {
              document.querySelector(".viewer video")?.pause();
              show(false);
            }}
            aria-label="목록으로"
          >
            <ArrowLeft />
          </button>
          <b>게시 관리</b>
          <span>관리자</span>
          <form action={logout}>
            <button aria-label="로그아웃" title="로그아웃">
              <LogOut />
            </button>
          </form>
        </header>
        {current ? (
          <Detail
            key={current.id}
            item={current}
            revision={revision}
            syncLabel={syncLabel}
          />
        ) : (
          <div className="empty">필터를 변경해 주세요.</div>
        )}
      </main>
    </div>
  );
}
function CopyButton({ label, text }) {
  const [copied, report] = useState("");
  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => report(""), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      report("복사 완료");
    } catch {
      report("직접 복사해 주세요");
    }
  }
  return (
    <button className="primary" aria-label={label + " 복사"} onClick={copy}>
      {copied === "복사 완료" ? <Check /> : <Copy />}
      <span aria-live="polite">{copied || label + " 복사"}</span>
    </button>
  );
}

function Detail({ item, revision, syncLabel }) {
  const [slide, move] = useState(0);
  const [chosen, select] = useState("Instagram");
  const start = useRef(null);
  const platform =
    item.platforms.find((p) => p.name === chosen) || item.platforms[0];
  const total = item.files.length;
  const src = item.files[slide];
  useEffect(() => {
    function key(e) {
      if (["INPUT", "SELECT", "VIDEO"].includes(e.target.tagName)) return;
      if (e.key === "ArrowRight") move((s) => (s + 1) % total);
      if (e.key === "ArrowLeft") move((s) => (s + total - 1) % total);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [total]);
  return (
    <article>
      <div className="meta">
        {label(item.channel)} <i /> EP.{item.episode} <i /> {item.type}{" "}
        <Status state={item.state} />
      </div>
      <div className="title">
        <h1>{item.title}</h1>
        <a download={src.slice(1).replaceAll("/", "-")} href={src}>
          <Download />
          원본 저장
        </a>
      </div>
      <div className="spread">
        <section className="viewer" aria-label="미디어 미리보기">
          {item.video ? (
            <video
              controls
              playsInline
              preload="metadata"
              poster={item.cover || undefined}
              src={src}
            />
          ) : (
            <img
              src={src}
              alt={item.title + " " + (slide + 1) + "장"}
              onTouchStart={(e) => (start.current = e.touches[0].clientX)}
              onTouchEnd={(e) => {
                const dx = e.changedTouches[0].clientX - start.current;
                if (Math.abs(dx) > 50)
                  move((slide + total + Math.sign(-dx)) % total);
              }}
            />
          )}
          {total > 1 && (
            <div className="pager">
              <button
                aria-label="이전 장"
                onClick={() => move((slide + total - 1) % total)}
              >
                <ArrowLeft />
              </button>
              <span aria-live="polite">
                {String(slide + 1).padStart(2, "0")}{" "}
                <em>/ {String(total).padStart(2, "0")}</em>
              </span>
              <button
                aria-label="다음 장"
                onClick={() => move((slide + 1) % total)}
              >
                <ArrowRight />
              </button>
            </div>
          )}
        </section>
        <section className="copy">
          <nav>
            {item.platforms.map((p) => (
              <button
                key={p.name}
                aria-pressed={platform.name === p.name}
                onClick={() => {
                  select(p.name);
                }}
              >
                {p.name}
              </button>
            ))}
          </nav>
          <div className="line">
            <div>
              <b>
                {platform.account && "@" + platform.account.replace(/^@/, "")}
              </b>
              <Status state={platform.state} />
            </div>
            {platform.name !== "YouTube" && platform.caption && (
              <CopyButton
                key={platform.name}
                label="캡션"
                text={platform.caption}
              />
            )}
          </div>
          {platform.name === "YouTube" ? (
            <>
              {platform.title && (
                <div className="youtube-title">
                  <h3>{platform.title}</h3>
                  <CopyButton label="제목" text={platform.title} />
                </div>
              )}
              <div className="description-label">
                <b>설명</b>
                {platform.caption && (
                  <CopyButton label="설명" text={platform.caption} />
                )}
              </div>
              <p>{platform.caption || "아직 등록된 설명이 없습니다."}</p>
            </>
          ) : (
            <p>{platform.caption || "아직 등록된 캡션이 없습니다."}</p>
          )}
          {platform.scheduledAt && <p>예약 {platform.scheduledAt}</p>}
          {platform.url && (
            <a href={platform.url} target="_blank" rel="noreferrer">
              게시물 보기 ↗
            </a>
          )}
          <footer>
            {revision
              ? syncLabel + " · Joy Creator " + revision
              : "게시 기록 미연결"}
          </footer>
        </section>
      </div>
    </article>
  );
}
