// 「返回遊戲大廳」的網址：?lobby= → 這個分頁記住的 → 從哪裡來 → 預設大廳。只接受 http(s) 與相對路徑
const HOME = 'https://pjh-eric.github.io/game-lobby/', KEY = 'fruitslice:lobby';
export function pickLobby({ href, query, saved, referrer }) {
  const safe = (v) => {
    if (!v) return null;
    try { const u = new URL(v, href); return /^https?:$/.test(u.protocol) ? u : null; } catch (e) { return null; }
  };
  const from = safe(referrer);
  const url = safe(query) || safe(saved) || (from && /\/game-lobby\/?$/.test(from.pathname) ? from : null) || new URL(HOME);
  const here = new URL(href);
  return url.origin + url.pathname === here.origin + here.pathname ? null : url.href;   // 指向自己就不顯示
}
export function lobbyUrl() {
  const query = new URLSearchParams(location.search).get('lobby');
  let saved = null;
  try { if (query) sessionStorage.setItem(KEY, query); saved = sessionStorage.getItem(KEY); } catch (e) { /* 沒有儲存就略過 */ }
  return pickLobby({ href: location.href, query, saved, referrer: document.referrer });
}
