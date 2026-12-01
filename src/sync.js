// Eszközök közti szinkron kliens (WebSocket, automatikus újracsatlakozással). A telefonos app (phone/src/sync.js) ugyanezt használja.
// o: { url (http(s) backend cím), getToken: async () => token, deviceId, name, type: 'desktop'|'phone', on: { devices, state, cmd, load, status } }
export function createSync(o) {
  let ws = null, closed = false, retry = 0, timer = null;
  const schedule = () => { if (closed) return; clearTimeout(timer); timer = setTimeout(connect, Math.min(15000, 1000 * 2 ** Math.min(retry++, 4))); };
  async function connect() {
    if (closed) return;
    let token = null; try { token = await o.getToken(); } catch { /* */ }
    if (!token) { schedule(); return; }
    const q = `token=${encodeURIComponent(token)}&deviceId=${encodeURIComponent(o.deviceId)}&name=${encodeURIComponent(o.name)}&type=${o.type}`;
    const base = typeof o.url === 'function' ? o.url() : o.url;           // a szerver cím menet közben változhat (elsődleges → másodlagos)
    try { ws = new WebSocket(`${base.replace(/^http/, 'ws')}/ws?${q}`); } catch { schedule(); return; }
    const mine = ws;
    ws.onopen = () => { retry = 0; o.on.status?.(true); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } o.on[m.t]?.(m); };
    ws.onclose = () => { if (ws === mine) { o.on.status?.(false); schedule(); } };
    ws.onerror = () => {};
  }
  connect();
  return {
    send: (m) => { if (ws?.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; },
    ready: () => ws?.readyState === 1,
    close: () => { closed = true; clearTimeout(timer); try { ws?.close(); } catch { /* */ } },
  };
}
