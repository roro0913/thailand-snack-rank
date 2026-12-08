/* =========================================================
   🇹🇭 태국 편의점·마트·디저트 랭킹 — 동작
   · 채널 칩 / 통합 검색 / 빠른 필터
   · ♡ 찜 · ✅ 먹어봄 (localStorage)
   · 먹킷리스트 드로어: 진행률·예상 총액·카톡 공유 복사
   ========================================================= */

/* ANALYTICS_CONFIG
   방문 분석을 붙일 자리입니다. 지금은 비어 있어 아무 스크립트도 로드하지 않습니다.
   예: { provider: "ga4", id: "G-XXXXXXXXXX", enabled: true } */
const ANALYTICS_CONFIG = {
  provider: "",
  id: "",
  enabled: false
};

const SITE_URL = "https://roro0913.github.io/thailand-snack-rank/";
const STORE = {
  wish: "thailand-snack-rank:wish:v1",
  tried: "thailand-snack-rank:tried:v1"
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const state = {
  channel: "all",
  query: "",
  onlyNew: false,
  onlyMust: false,
  under100: false,
  onlyWish: false,
  onlyTried: false
};

let wish = loadSet(STORE.wish);
let tried = loadSet(STORE.tried);

/* ---------- storage ---------- */
function loadSet(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    return {};
  }
}
function saveSet(key, obj) {
  try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) { /* 세션 동안만 유지 */ }
}
function countOf(obj) { return Object.keys(obj).filter((k) => obj[k]).length; }

/* ---------- helpers ---------- */
function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function norm(str) {
  return String(str).toLowerCase().replace(/\s+/g, " ").trim();
}
const channelOf = (id) => CHANNELS.find((c) => c.id === id) || { name: "", emoji: "", chip: "" };
const itemOf = (id) => ITEMS.find((i) => i.id === id);

/* "29" / "40~60" / "" → {min, max} (바트) */
function thbRange(thb) {
  if (!thb) return null;
  const nums = String(thb).match(/\d+(?:\.\d+)?/g);
  if (!nums || !nums.length) return null;
  const list = nums.map(Number).filter((n) => n > 0);
  if (!list.length) return null;
  return { min: Math.min(...list), max: Math.max(...list) };
}
function won(n) {
  return Math.round((n * RATE) / 10) * 10;
}
function krwLabel(range) {
  if (!range) return "";
  const a = won(range.min).toLocaleString("ko-KR");
  if (range.min === range.max) return `약 ${a}원`;
  return `약 ${a}~${won(range.max).toLocaleString("ko-KR")}원`;
}
function priceHTML(item) {
  const range = thbRange(item.thb);
  if (!range) return `<span class="price-unknown">가격 미확인</span>`;
  const unit = item.unit ? `<span class="price-unit"> / ${esc(item.unit)}</span>` : "";
  const thbText = range.min === range.max ? `฿${range.min}` : `฿${range.min}~${range.max}`;
  return `<span class="price-thb">${thbText}</span>${unit}<span class="price-krw">${krwLabel(range)}</span>`;
}
function priceText(item) {
  const range = thbRange(item.thb);
  if (!range) return "가격 미확인";
  const unit = item.unit ? ` / ${item.unit}` : "";
  const thbText = range.min === range.max ? `฿${range.min}` : `฿${range.min}~${range.max}`;
  return `${thbText}${unit} (${krwLabel(range)})`;
}
function starsHTML(stars) {
  const rounded = Math.round(stars * 2) / 2;
  const full = Math.floor(rounded);
  const half = rounded - full === 0.5;
  let s = "";
  for (let i = 0; i < 5; i++) {
    if (i < full) s += "★";
    else if (i === full && half) s += "☆";
    else s += "✩";
  }
  return `<span class="stars" aria-label="추천 별점 ${stars}점"><span class="stars-glyph">${s}</span> ${stars.toFixed(1)}</span>`;
}

const BADGES = {
  new: { icon: "🆕", label: "신상·화제", cls: "badge-new" },
  must: { icon: "🏆", label: "필수템", cls: "badge-must" }
};
const MEDALS = ["🥇", "🥈", "🥉"];

/* ---------- filtering ---------- */
function haystack(item) {
  const ch = channelOf(item.ch);
  return norm([
    item.brand, item.name, item.thai, item.en, item.taste,
    item.good.join(" "), item.caution.join(" "), item.forWho,
    ch.name, ch.chip, priceText(item)
  ].join(" "));
}
function itemMatches(item) {
  if (state.channel !== "all" && item.ch !== state.channel) return false;
  if (state.onlyNew && item.badge !== "new") return false;
  if (state.onlyMust && item.badge !== "must") return false;
  if (state.onlyWish && !wish[item.id]) return false;
  if (state.onlyTried && !tried[item.id]) return false;
  if (state.under100) {
    const r = thbRange(item.thb);
    if (!r || r.min > 100) return false;
  }
  if (state.query) {
    const hay = haystack(item);
    return state.query.split(" ").every((t) => hay.includes(t));
  }
  return true;
}

/* ---------- render: chips ---------- */
function renderChips() {
  const wrap = $("#chips");
  const all = [{ id: "all", emoji: "🇹🇭", chip: "전체", name: "전체" }, ...CHANNELS];
  wrap.innerHTML = all.map((c) => {
    const count = c.id === "all" ? ITEMS.length : ITEMS.filter((i) => i.ch === c.id).length;
    const active = state.channel === c.id ? " active" : "";
    return `<button class="chip${active}" data-channel="${c.id}" role="tab" aria-selected="${active ? "true" : "false"}">
      <span aria-hidden="true">${c.emoji}</span>${esc(c.chip)}<span class="chip-count">${count}</span>
    </button>`;
  }).join("");
  $$("#chips .chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.channel = btn.dataset.channel;
      renderChips();
      render();
      const desc = $("#channel-desc");
      if (state.channel === "all") {
        desc.innerHTML = `<strong>5개 채널 · ${ITEMS.length}개</strong>를 한 화면에 모았어요. 카드를 눌러 원문 이름을 복사하고, ♡로 먹킷리스트를 만드세요.`;
      } else {
        const c = channelOf(state.channel);
        desc.innerHTML = `<strong>${c.emoji} ${esc(c.name)}</strong> — ${esc(c.desc)}<span class="tip">💡 ${esc(c.tip)}</span>`;
      }
    });
  });
}

/* ---------- render: cards ---------- */
function cardHTML(item) {
  const ch = channelOf(item.ch);
  const b = BADGES[item.badge] || BADGES.must;
  const medal = item.rank <= 3 ? `<span class="medal" title="${esc(ch.name)} ${item.rank}위">${MEDALS[item.rank - 1]}</span>` : `<span class="rank-no">${item.rank}</span>`;
  const isWish = !!wish[item.id];
  const isTried = !!tried[item.id];
  return `
  <article class="card${isTried ? " is-tried" : ""}" data-id="${item.id}">
    <div class="card-top">
      <div class="rank">${medal}<span class="rank-ch">${esc(ch.chip)} ${item.rank}위</span></div>
      <span class="badge ${b.cls}"><span aria-hidden="true">${b.icon}</span>${esc(b.label)}</span>
    </div>
    <p class="brand">${esc(item.brand)}</p>
    <h3 class="name">${esc(item.name)}</h3>
    <p class="origin"><span class="thai">${esc(item.thai)}</span><span class="en">${esc(item.en)}</span></p>
    <div class="score">
      ${starsHTML(item.stars)}
      <span class="score-note">편집 점수</span>
    </div>
    <p class="taste">${esc(item.taste)}</p>
    <p class="price">${priceHTML(item)}</p>
    <ul class="points good">
      ${item.good.map((g) => `<li>${esc(g)}</li>`).join("")}
    </ul>
    <ul class="points caution">
      ${item.caution.map((c) => `<li>${esc(c)}</li>`).join("")}
    </ul>
    <p class="forwho">👍 이런 사람에게 · ${esc(item.forWho)}</p>
    <div class="card-actions">
      <button class="mini-btn" data-act="copy" data-id="${item.id}">📋 원문 이름 복사</button>
      <a class="mini-btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.map)}" target="_blank" rel="noopener">📍 구글맵 매장 찾기</a>
    </div>
    <div class="card-toggles">
      <button class="toggle wish${isWish ? " on" : ""}" data-act="wish" data-id="${item.id}" aria-pressed="${isWish}">${isWish ? "♥ 찜함" : "♡ 찜"}</button>
      <button class="toggle tried${isTried ? " on" : ""}" data-act="tried" data-id="${item.id}" aria-pressed="${isTried}">${isTried ? "☑ 먹어봄" : "✅ 먹어봄"}</button>
      <a class="src" href="${item.source.url}" target="_blank" rel="noopener">출처</a>
    </div>
  </article>`;
}

function render() {
  const list = ITEMS.filter(itemMatches);
  const board = $("#board");
  if (!list.length) {
    board.innerHTML = `<div class="empty">조건에 맞는 항목이 없어요. 필터를 하나 풀어 보세요 몽 🧐</div>`;
  } else {
    board.innerHTML = list.map(cardHTML).join("");
  }
  $("#result-count").textContent = `${list.length}개`;
  board.querySelectorAll("[data-act]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const act = btn.dataset.act;
      if (act === "copy") copyOrigin(id);
      if (act === "wish") toggle(STORE.wish, "wish", id);
      if (act === "tried") toggle(STORE.tried, "tried", id);
    });
  });
  renderBottomBar();
  if ($("#drawer").classList.contains("open")) renderDrawer();
}

function toggle(storeKey, kind, id) {
  const obj = kind === "wish" ? wish : tried;
  if (obj[id]) delete obj[id];
  else obj[id] = true;
  saveSet(storeKey, obj);
  render();
  toast(kind === "wish" ? (obj[id] ? "찜했어요 ♥" : "찜을 뺐어요") : (obj[id] ? "먹어봄! ✅" : "먹어봄을 취소했어요"));
}

/* ---------- copy ---------- */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
}
async function copyOrigin(id) {
  const item = itemOf(id);
  if (!item) return;
  const ok = await copyText(`${item.thai}\n${item.en}`);
  toast(ok ? "원문 이름을 복사했어요. 직원에게 보여 주세요 📋" : "복사에 실패했어요. 길게 눌러 복사해 주세요");
}

/* ---------- bottom bar & drawer ---------- */
function listIds() {
  const set = new Set([...Object.keys(wish).filter((k) => wish[k]), ...Object.keys(tried).filter((k) => tried[k])]);
  return ITEMS.filter((i) => set.has(i.id));
}
function renderBottomBar() {
  const n = listIds().length;
  $("#bar-count").textContent = n;
  $("#bar").classList.toggle("has-items", n > 0);
}
function renderDrawer() {
  const list = listIds();
  const triedCount = list.filter((i) => tried[i.id]).length;
  const pct = list.length ? Math.round((triedCount / list.length) * 100) : 0;
  $("#progress-fill").style.width = `${pct}%`;
  $("#progress-text").textContent = list.length ? `${triedCount}/${list.length} 먹음` : "아직 비어 있어요";
  $("#progress-pct").textContent = list.length ? `${pct}%` : "0%";

  let thbTotal = 0, unknown = 0;
  list.forEach((i) => {
    const r = thbRange(i.thb);
    if (r) thbTotal += r.min;
    else unknown += 1;
  });
  $("#sum-thb").textContent = `฿${thbTotal.toLocaleString("ko-KR")}`;
  $("#sum-krw").textContent = `약 ${won(thbTotal).toLocaleString("ko-KR")}원`;
  $("#sum-note").textContent = unknown
    ? `가격 미확인 ${unknown}개는 합계에서 뺐어요 · 최저가 기준`
    : "최저가 기준 합계예요";

  const body = $("#drawer-body");
  if (!list.length) {
    body.innerHTML = `<div class="empty">카드의 <strong>♡ 찜</strong>이나 <strong>✅ 먹어봄</strong>을 누르면 여기에 모여요.</div>`;
    return;
  }
  const groups = CHANNELS.map((ch) => ({ ch, items: list.filter((i) => i.ch === ch.id) })).filter((g) => g.items.length);
  body.innerHTML = groups.map((g) => `
    <div class="drawer-group">
      <p class="drawer-group-title">${g.ch.emoji} ${esc(g.ch.name)}</p>
      ${g.items.map((i) => `
        <div class="drawer-row${tried[i.id] ? " done" : ""}">
          <button class="check" data-drawer-tried="${i.id}" aria-label="먹어봄 표시">${tried[i.id] ? "☑" : "☐"}</button>
          <div class="drawer-info">
            <p class="drawer-name">${esc(i.name)} <span class="drawer-thai">${esc(i.thai)}</span></p>
            <p class="drawer-price">${priceText(i)}</p>
          </div>
          <div class="drawer-actions">
            <a class="drawer-map" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(i.map)}" target="_blank" rel="noopener" aria-label="지도">📍</a>
            <button class="drawer-remove" data-drawer-remove="${i.id}" aria-label="목록에서 빼기">✕</button>
          </div>
        </div>`).join("")}
    </div>`).join("");
  body.querySelectorAll("[data-drawer-tried]").forEach((b) => {
    b.addEventListener("click", () => toggle(STORE.tried, "tried", b.dataset.drawerTried));
  });
  body.querySelectorAll("[data-drawer-remove]").forEach((b) => {
    b.addEventListener("click", () => {
      const id = b.dataset.drawerRemove;
      delete wish[id];
      delete tried[id];
      saveSet(STORE.wish, wish);
      saveSet(STORE.tried, tried);
      render();
      renderDrawer();
      toast("목록에서 뺐어요");
    });
  });
}
function openDrawer() {
  $("#drawer").classList.add("open");
  $("#drawer").setAttribute("aria-hidden", "false");
  $("#overlay").classList.add("show");
  document.body.classList.add("locked");
  renderDrawer();
}
function closeDrawer() {
  $("#drawer").classList.remove("open");
  $("#drawer").setAttribute("aria-hidden", "true");
  $("#overlay").classList.remove("show");
  document.body.classList.remove("locked");
}

async function shareList() {
  const list = listIds();
  if (!list.length) { toast("먹킷리스트가 비어 있어요. ♡로 담아 보세요"); return; }
  let thbTotal = 0;
  list.forEach((i) => { const r = thbRange(i.thb); if (r) thbTotal += r.min; });
  const lines = list.map((i, n) => `${tried[i.id] ? "☑" : "☐"} ${n + 1}. ${i.name} — ${i.thai} · ${priceText(i)}`);
  const text = [
    `🇹🇭 태국 먹킷리스트 (${list.length}개 · 약 ฿${thbTotal.toLocaleString("ko-KR")} / ${won(thbTotal).toLocaleString("ko-KR")}원)`,
    ...lines,
    `기준 환율 ${RATE_LABEL}`,
    SITE_URL
  ].join("\n");
  const ok = await copyText(text);
  toast(ok ? "카톡에 붙여 넣을 수 있게 복사했어요 💬" : "복사에 실패했어요");
}

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

/* ---------- init ---------- */
function initStatic() {
  $("#rate-label").textContent = `1바트 = ${RATE}원`;
  $("#rate-note").textContent = RATE_LABEL;
  $("#updated").textContent = UPDATED_AT;
  $("#total-count").textContent = ITEMS.length;
  $("#channel-desc").innerHTML = `<strong>5개 채널 · ${ITEMS.length}개</strong>를 한 화면에 모았어요. 카드를 눌러 원문 이름을 복사하고, ♡로 먹킷리스트를 만드세요.`;
}

function init() {
  initStatic();
  renderChips();
  render();

  $("#search").addEventListener("input", (e) => {
    state.query = norm(e.target.value);
    render();
  });

  $$("[data-quick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const q = btn.dataset.quick;
      const map = { new: "onlyNew", must: "onlyMust", under100: "under100", wish: "onlyWish", tried: "onlyTried" };
      const key = map[q];
      if (!key) return;
      state[key] = !state[key];
      btn.classList.toggle("on", state[key]);
      render();
    });
  });

  $("#reset").addEventListener("click", () => {
    state.channel = "all";
    state.query = "";
    state.onlyNew = state.onlyMust = state.under100 = state.onlyWish = state.onlyTried = false;
    $("#search").value = "";
    $$("[data-quick]").forEach((b) => b.classList.remove("on"));
    renderChips();
    render();
    initStatic();
  });

  $("#bar").addEventListener("click", openDrawer);
  $("#drawer-close").addEventListener("click", closeDrawer);
  $("#overlay").addEventListener("click", closeDrawer);
  $("#share").addEventListener("click", shareList);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); });
}

document.addEventListener("DOMContentLoaded", init);
