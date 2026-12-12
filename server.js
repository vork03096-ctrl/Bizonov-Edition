const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const E = require('./public/engine.js');
const FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');
let players = {}; try { players = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
let dirty = 0;
function save() { if (dirty) return; dirty = 1; setTimeout(() => { dirty = 0; try { fs.writeFileSync(FILE, JSON.stringify(players)); } catch (e) { console.log('save fail', e.message); } }, 2000); }
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const srv = http.createServer((q, r) => {
  if (q.url === '/health') return r.end('ok');
  const f = q.url.split('?')[0] === '/engine.js' ? 'engine.js' : 'index.html';
  r.writeHead(200, { 'Content-Type': mime[path.extname(f)], 'Cache-Control': 'no-cache' });
  r.end(fs.readFileSync(path.join(__dirname, 'public', f)));
});
const wss = new WebSocketServer({ server: srv });
const live = {};                       // token -> {ws, room, timer}
const rooms = Array.from({ length: 5 }, () => ({ seats: [null, null], g: null }));
const send = (ws, o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
const info = t => t ? { name: players[t].name, elo: players[t].elo } : null;
function lobby() {
  const msg = {
    t: 'lobby',
    rooms: rooms.map((r, i) => ({ id: i, seats: r.seats.map(info), playing: !!r.g })),
    lb: Object.values(players).sort((a, b) => b.elo - a.elo).slice(0, 10).map(p => ({ name: p.name, elo: p.elo }))
  };
  wss.clients.forEach(w => { if (w.tok) send(w, msg); });
}
function sendStart(tok) {
  const l = live[tok], g = rooms[l.room].g, white = g.w === tok;
  send(l.ws, { t: 'start', room: l.room, color: white ? 1 : 0, opp: info(white ? g.b : g.w), moves: g.moves });
}
function startGame(ri) {
  const r = rooms[ri], flip = Math.random() < .5, [a, b] = r.seats;
  r.g = { w: flip ? a : b, b: flip ? b : a, S: E.init(), moves: [] };
  r.seats.forEach(sendStart);
}
function end(ri, res, why) {
  const r = rooms[ri], g = r.g; if (!g) return; r.g = null;
  const W = players[g.w], B = players[g.b], sw = res === 'w' ? 1 : res === 'b' ? 0 : .5;
  const ew = 1 / (1 + Math.pow(10, (B.elo - W.elo) / 400)), dw = Math.round(32 * (sw - ew));
  W.elo += dw; B.elo -= dw; W.games++; B.games++;
  if (res === 'w') W.wins++; if (res === 'b') B.wins++;
  save();
  [g.w, g.b].forEach(t => { const l = live[t]; if (l) { l.room = null; if (l.timer) { clearTimeout(l.timer); l.timer = null; } } });
  r.seats = [null, null];
  send((live[g.w] || {}).ws, { t: 'end', res, why, delta: dw, elo: W.elo });
  send((live[g.b] || {}).ws, { t: 'end', res, why, delta: -dw, elo: B.elo });
  lobby();
}
const insuff = b => { const p = b.filter(x => x && x.toLowerCase() !== 'k'); return p.length === 0 || (p.length === 1 && 'nb'.includes(p[0].toLowerCase())); };
function hello(ws, m) {
  const tok = String(m.token || '').slice(0, 64);
  if (tok.length < 16) return send(ws, { t: 'err', msg: 'Ошибка токена' });
  let p = players[tok];
  if (!p) {
    const n = String(m.name || '').trim().slice(0, 12);
    if (n.length < 3) return send(ws, { t: 'need_name' });
    if (Object.values(players).some(x => x.name.toLowerCase() === n.toLowerCase())) return send(ws, { t: 'err', msg: 'Ник занят', need: 1 });
    p = players[tok] = { name: n, elo: 1000, games: 0, wins: 0 }; save();
  }
  const l = live[tok] = live[tok] || { room: null };
  if (l.ws && l.ws !== ws) { l.ws.tok = null; try { l.ws.close(); } catch {} }
  ws.tok = tok; l.ws = ws;
  if (l.timer) { clearTimeout(l.timer); l.timer = null; }
  send(ws, { t: 'me', name: p.name, elo: p.elo, games: p.games, wins: p.wins });
  if (l.room != null && rooms[l.room].g) sendStart(tok);
  lobby();
}
wss.on('connection', ws => {
  ws.alive = true; ws.on('pong', () => ws.alive = true);
  ws.on('message', d => {
    let m; try { m = JSON.parse(d); } catch { return; }
    if (m.t === 'hello') return hello(ws, m);
    const tok = ws.tok; if (!tok) return;
    const l = live[tok], ri = l.room, r = ri != null ? rooms[ri] : null;
    if (m.t === 'sit') {
      const i = m.room | 0, R = rooms[i];
      if (l.room != null || !R || R.g) return;
      const s = R.seats.indexOf(null); if (s < 0) return send(ws, { t: 'err', msg: 'Стол занят' });
      R.seats[s] = tok; l.room = i;
      if (!R.seats.includes(null)) startGame(i);
      lobby();
    } else if (m.t === 'stand') {
      if (r && !r.g) { r.seats[r.seats.indexOf(tok)] = null; l.room = null; lobby(); }
    } else if (m.t === 'move') {
      if (!r || !r.g) return;
      const g = r.g;
      if ((g.S.t ? g.w : g.b) !== tok) return;
      const mv = E.legal(g.S).find(x => x.f === m.from && x.t === m.to);
      if (!mv) return sendStart(tok);
      g.S = E.ap(g.S, mv); g.moves.push({ f: mv.f, t: mv.t });
      send((live[g.w === tok ? g.b : g.w] || {}).ws, { t: 'move', from: mv.f, to: mv.t });
      if (!E.legal(g.S).length) end(ri, E.inChk(g.S) ? (g.S.t ? 'b' : 'w') : 'd', E.inChk(g.S) ? 'mate' : 'stalemate');
      else if (insuff(g.S.b)) end(ri, 'd', 'insuff');
    } else if (m.t === 'resign') {
      if (r && r.g) end(ri, r.g.w === tok ? 'b' : 'w', 'resign');
    }
  });
  ws.on('close', () => {
    const tok = ws.tok; if (!tok) return;
    const l = live[tok]; if (!l || l.ws !== ws) return;
    l.ws = null;
    if (l.room != null) {
      const r = rooms[l.room];
      if (r.g) {
        l.timer = setTimeout(() => { const ri = l.room; if (ri != null && rooms[ri].g) end(ri, rooms[ri].g.w === tok ? 'b' : 'w', 'left'); }, 30000);
      } else { r.seats[r.seats.indexOf(tok)] = null; l.room = null; }
    }
    lobby();
  });
});
setInterval(() => wss.clients.forEach(w => { if (!w.alive) return w.terminate(); w.alive = false; w.ping(); }), 25000);
srv.listen(process.env.PORT || 3000, () => console.log('Bizon Chess server started'));
