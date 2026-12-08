/* ===== app.js ===== */
const PHRASES = buildPhrases();
const CAT = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));
const BY_CAT = {};
CATEGORIES.forEach(c => (BY_CAT[c.id] = PHRASES.filter(p => p.cat === c.id)));

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
const store = {
  get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v){ localStorage.setItem(k, JSON.stringify(v)); },
};
const state = {
  favs: new Set(store.get('favs', [])),
  heard: new Set(store.get('heard', [])),
  slow: store.get('slow', false),
  showRead: store.get('showRead', true),
};
function save(){
  store.set('favs', [...state.favs]);
  store.set('heard', [...state.heard]);
  store.set('slow', state.slow);
  store.set('showRead', state.showRead);
}

/* ---------- เสียงอ่านภาษาญี่ปุ่น ---------- */
let jaVoice = null, warned = false;
function loadVoices(){
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices();
  jaVoice = vs.find(v => /^ja[-_]JP$/i.test(v.lang)) || vs.find(v => /^ja/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window){ loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }

async function speak(text){
  text = text.replace(/〜/g, 'なになに');
  const rate = state.slow ? 0.6 : 0.9;
  // ถ้าเป็น APK ที่ทำด้วย Capacitor ใช้ TTS ของ Android โดยตรง
  const native = window.Capacitor?.Plugins?.TextToSpeech;
  if (native){
    try { await native.stop(); await native.speak({ text, lang:'ja-JP', rate, pitch:1.0, volume:1.0 }); return; }
    catch (e){ console.warn(e); }
  }
  if (!('speechSynthesis' in window)){ toast('😿 อุปกรณ์นี้ไม่รองรับการอ่านออกเสียง'); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP'; u.rate = rate;
  if (jaVoice) u.voice = jaVoice;
  speechSynthesis.speak(u);
  if (!jaVoice && !warned){
    warned = true;
    toast('🔈 ถ้าไม่มีเสียง ให้ติดตั้งเสียงภาษาญี่ปุ่นในตั้งค่า Text-to-speech ของเครื่อง');
  }
}

/* ---------- ส่วนประกอบ UI ---------- */
const badge = pct => pct >= 100 ? '🏆' : pct >= 60 ? '🐔' : pct >= 30 ? '🐥' : pct >= 10 ? '🐣' : '🥚';

function catCard(c){
  const list = BY_CAT[c.id];
  const h = list.filter(p => state.heard.has(p.jp)).length;
  return `
  <a class="cat" href="#/c/${c.id}" style="--c:${c.color}">
    <span class="cat-icon">${c.icon}</span>
    <b>${c.name}</b><small class="jp">${c.jp}</small>
    <span class="count">${list.length} ประโยค</span>
    <div class="progress"><i style="width:${(h / list.length) * 100}%"></i></div>
  </a>`;
}

function phraseCard(p, i){
  const fav = state.favs.has(p.jp);
  return `
  <article class="card ${state.heard.has(p.jp) ? 'heard' : ''}" data-id="${p.id}" tabindex="0"
           style="--c:${CAT[p.cat].color}">
    <span class="num">${i + 1}</span>
    <div class="txt">
      <p class="jp">${esc(p.jp)}</p>
      <p class="read">🗣️ ${esc(p.read)}</p>
      <p class="th">${esc(p.th)}</p>
    </div>
    <div class="acts">
      <button class="play" type="button" aria-label="ฟังเสียง">🔊</button>
      <button class="fav ${fav ? 'on' : ''}" type="button" aria-label="รายการโปรด">${fav ? '⭐' : '☆'}</button>
    </div>
  </article>`;
}

/* ---------- หน้าต่างๆ ---------- */
function viewHome(){
  const total = PHRASES.length, heard = state.heard.size;
  const pct = Math.round((heard / total) * 100);
  return `
  <section class="hero">
    <div class="mascot">🐱<span class="bubble jp">こんにちは！</span></div>
    <div class="hero-info">
      <h1>มาเรียนภาษาญี่ปุ่นกัน! 🎌</h1>
      <p>แตะที่ประโยคเพื่อฟังเสียง • มี ${total.toLocaleString()} ประโยคสำหรับเที่ยวญี่ปุ่น</p>
      <div class="progress big"><i style="width:${pct}%"></i></div>
      <small>ฟังแล้ว ${heard.toLocaleString()} / ${total.toLocaleString()} ประโยค (${pct}%) ${badge(pct)}</small>
    </div>
  </section>
  <div class="search"><span>🔍</span>
    <input id="q" type="search" placeholder="ค้นหา เช่น ห้องน้ำ, ราเมง, トイレ" autocomplete="off">
  </div>
  <div id="results"></div>
  <section class="cat-grid" id="cats">${CATEGORIES.map(catCard).join('')}</section>`;
}

function viewCat(id){
  const c = CAT[id];
  if (!c) return viewHome();
  const list = BY_CAT[id];
  return `
  <div class="page-head" style="--c:${c.color}">
    <a href="#/" class="back" aria-label="กลับ">⬅️</a>
    <span class="big-icon">${c.icon}</span>
    <div><h2>${c.name}</h2><small class="jp">${c.jp}</small> • <small>${list.length} ประโยค</small></div>
  </div>
  <section class="phrase-list">${list.map(phraseCard).join('')}</section>`;
}

function viewFav(){
  const list = PHRASES.filter(p => state.favs.has(p.jp));
  if (!list.length) return `
    <div class="empty"><div class="big">🐱💤</div>
      <p>ยังไม่มีประโยคที่ชอบเลย<br>กด ☆ ที่ประโยคเพื่อเก็บไว้ที่นี่นะ</p>
      <a href="#/">🏠 กลับหน้าแรก</a></div>`;
  return `
  <div class="page-head" style="--c:#FFE680">
    <a href="#/" class="back" aria-label="กลับ">⬅️</a><span class="big-icon">⭐</span>
    <div><h2>ประโยคที่ชอบ</h2><small>${list.length} ประโยค</small></div>
  </div>
  <section class="phrase-list">${list.map(phraseCard).join('')}</section>`;
}

/* ---------- เปลี่ยนหน้า ---------- */
let focusId = null;
function route(){
  const [, page, arg] = location.hash.split('/');
  $('#app').innerHTML = page === 'c' ? viewCat(arg) : page === 'fav' ? viewFav() : viewHome();
  document.querySelectorAll('.tabs a').forEach(a =>
    a.classList.toggle('active', a.dataset.tab === (page === 'fav' ? 'fav' : page ? '' : 'home')));
  bindSearch();
  if (focusId !== null){
    const el = document.querySelector(`.card[data-id="${focusId}"]`);
    focusId = null;
    if (el){ el.scrollIntoView({ behavior:'smooth', block:'center' }); el.classList.add('flash'); return; }
  }
  window.scrollTo(0, 0);
}

function bindSearch(){
  const q = $('#q');
  if (!q) return;
  q.addEventListener('input', () => {
    const s = q.value.trim().toLowerCase();
    const grid = $('#cats'), res = $('#results');
    if (!s){ grid.hidden = false; res.innerHTML = ''; return; }
    grid.hidden = true;
    const found = PHRASES.filter(p => `${p.jp} ${p.read} ${p.th}`.toLowerCase().includes(s)).slice(0, 80);
    res.innerHTML = found.length
      ? `<p class="hint">พบ ${found.length}${found.length === 80 ? '+' : ''} ประโยค</p>
         <section class="phrase-list">${found.map(phraseCard).join('')}</section>`
      : `<div class="empty"><div class="big">🙀</div>ไม่พบ “${esc(q.value)}” ลองคำอื่นนะ</div>`;
  });
}

/* ---------- การโต้ตอบ ---------- */
function toast(msg){
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 3000);
}

function markHeard(p, card, x, y){
  card.classList.remove('speaking'); void card.offsetWidth; card.classList.add('speaking');
  if (state.heard.has(p.jp)) return;
  state.heard.add(p.jp); save();
  card.classList.add('heard');
  const plus = document.createElement('div');
  plus.className = 'plus'; plus.textContent = '+1 🌟';
  plus.style.left = x + 'px'; plus.style.top = y + 'px';
  document.body.append(plus);
  setTimeout(() => plus.remove(), 1000);
  const n = state.heard.size;
  if (n % 50 === 0) toast(`🎉 เก่งมาก! ฟังครบ ${n} ประโยคแล้ว`);
}

function handleCard(card, ev){
  const p = PHRASES[card.dataset.id];
  if (ev.target.closest('.fav')){
    const btn = ev.target.closest('.fav');
    state.favs.has(p.jp) ? state.favs.delete(p.jp) : state.favs.add(p.jp);
    save();
    const on = state.favs.has(p.jp);
    btn.classList.toggle('on', on); btn.textContent = on ? '⭐' : '☆';
    toast(on ? '⭐ เก็บไว้ในที่ชอบแล้ว' : 'เอาออกจากที่ชอบแล้ว');
    return;
  }
  speak(p.jp);
  const r = card.getBoundingClientRect();
  markHeard(p, card, ev.clientX || r.left + 40, ev.clientY || r.top + 20);
}

$('#app').addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (card) handleCard(card, e);
});
$('#app').addEventListener('keydown', e => {
  const card = e.target.closest('.card');
  if (card && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); handleCard(card, e); }
});

function syncToggles(){
  $('#btnSpeed').innerHTML = state.slow ? '🐢<span>ช้า</span>' : '🐇<span>ปกติ</span>';
  $('#btnRead').innerHTML  = state.showRead ? '👀<span>คำอ่าน</span>' : '🙈<span>ซ่อนอ่าน</span>';
  document.body.classList.toggle('hide-read', !state.showRead);
}
$('#btnSpeed').onclick = () => {
  state.slow = !state.slow; save(); syncToggles();
  toast(state.slow ? '🐢 โหมดพูดช้า' : '🐇 โหมดพูดปกติ');
};
$('#btnRead').onclick = () => {
  state.showRead = !state.showRead; save(); syncToggles();
  toast(state.showRead ? '👀 แสดงคำอ่าน' : '🙈 ซ่อนคำอ่าน (แตะการ์ดเพื่อดู)');
};
$('#btnRandom').onclick = () => {
  const p = PHRASES[Math.floor(Math.random() * PHRASES.length)];
  speak(p.jp);
  focusId = p.id;
  const target = '#/c/' + p.cat;
  location.hash === target ? route() : (location.hash = target);
};

window.addEventListener('hashchange', route);
syncToggles();
route();

/* ---------- ใช้งานออฟไลน์ (PWA) ---------- */
if ('serviceWorker' in navigator && !window.Capacitor){
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
}
