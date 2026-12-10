/* ===== app.js (อัปเดตระบบฝึกพูดคะแนน 1-10) ===== */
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
  voiceGender: store.get('voiceGender', 'female'),
};
function save(){
  store.set('favs', [...state.favs]);
  store.set('heard', [...state.heard]);
  store.set('slow', state.slow);
  store.set('showRead', state.showRead);
  store.set('voiceGender', state.voiceGender);
}

/* ---------- เสียงอ่านภาษาญี่ปุ่น (TTS) ---------- */
let jaVoice = null, jaVoices = [], warned = false;
const voiceGenderHints = {
  male: /\b(male|man|boy)\b|ichiro|hattori|takumi|keita|otoya|ryo/i,
  female: /\b(female|woman|girl)\b|kyoko|haruka|nanami|sayaka|sakura|mizuki|yukari/i,
};
function voiceMatchesGender(voice){
  return voiceGenderHints[state.voiceGender].test(voice.name);
}
function loadVoices(){
  if (!('speechSynthesis' in window)) return;
  jaVoices = speechSynthesis.getVoices().filter(v => /^ja/i.test(v.lang));
  const exact = jaVoices.filter(v => /^ja[-_]JP$/i.test(v.lang));
  const candidates = exact.length ? exact : jaVoices;
  jaVoice = candidates.find(voiceMatchesGender) || candidates[0] || null;
}
if ('speechSynthesis' in window){ loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }

async function speak(text){
  text = text.replace(/〜/g, 'なになに');
  const rate = state.slow ? 0.6 : 0.9;
  const genderPitch = state.voiceGender === 'male' ? 0.85 : 1.15;
  const native = window.Capacitor?.Plugins?.TextToSpeech;
  if (native){
    try { await native.stop(); await native.speak({ text, lang:'ja-JP', rate, pitch:genderPitch, volume:1.0 }); return; }
    catch (e){ console.warn(e); }
  }
  if (!('speechSynthesis' in window)){ toast('😿 อุปกรณ์นี้ไม่รองรับการอ่านออกเสียง'); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP'; u.rate = rate;
  if (jaVoice) u.voice = jaVoice;
  // ถ้าอุปกรณ์ไม่มีเสียงที่ระบุเพศไว้ จะปรับระดับเสียงให้ใกล้เคียงแทน
  u.pitch = jaVoices.some(voiceMatchesGender) ? 1 : genderPitch;
  speechSynthesis.speak(u);
  if (!jaVoice && !warned){
    warned = true;
    toast('🔈 ถ้าไม่มีเสียง ให้ติดตั้งเสียงภาษาญี่ปุ่นในตั้งค่าเครื่อง');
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
      <button class="mic" type="button" aria-label="ฝึกพูด">🎙️</button>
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
      <p>แตะการ์ดฟังเสียง • แตะปุ่ม 🎙️ เพื่อฝึกพูดให้ได้คะแนน</p>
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

/* ---------- ระบบฝึกพูด & ให้คะแนน (1-10) ---------- */
function startPractice(p){
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec){
    toast('😿 เบราว์เซอร์นี้ไม่รองรับการพูด (แนะนำให้ใช้ Chrome หรือ Safari)');
    return;
  }

  // สร้าง Modal รับเสียงพูด
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <h3>🎙️ ฝึกพูดประโยคนี้</h3>
      <p class="jp" style="font-size:1.4rem;margin:10px 0">${esc(p.jp)}</p>
      <p class="read">${esc(p.read)}</p>
      <div class="mic-box listening">👂</div>
      <p id="micStatus">กำลังฟังเสียง... พูดได้เลย!</p>
      <button class="modal-btn" id="cancelMic" type="button">ยกเลิก</button>
    </div>`;
  document.body.append(overlay);

  const rec = new SpeechRec();
  rec.lang = 'ja-JP';
  rec.interimResults = false;
  rec.maxAlternatives = 3;

  let finished = false;
  const close = () => { if (!finished) { finished = true; try { rec.stop(); } catch{} overlay.remove(); } };

  overlay.querySelector('#cancelMic').onclick = close;

  rec.onresult = e => {
    finished = true;
    const spoken = e.results[0][0].transcript.replace(/[.。、！？\s]/g, '');
    const target = p.jp.replace(/[.。、！？\s]/g, '');
    
    // คำนวณคะแนน 1 - 10
    let score = 1;
    if (spoken === target) {
      score = 10;
    } else {
      // เทียบอักษรที่ตรงกัน
      let matches = 0;
      for (const char of spoken) {
        if (target.includes(char)) matches++;
      }
      const ratio = matches / target.length;
      score = Math.min(10, Math.max(1, Math.round(ratio * 9) + (ratio > 0 ? 1 : 0)));
      if (spoken.length > 0 && score < 2) score = 2; // พูดแล้วได้อย่างน้อย 2
    }

    showScoreModal(p, spoken, score);
    overlay.remove();
  };

  rec.onerror = err => {
    close();
    if (err.error !== 'aborted') toast('⚠️ จับเสียงไม่ทัน ลองใหม่อีกครั้งนะ');
  };

  rec.onend = () => {
    if (!finished) close();
  };

  try { rec.start(); }
  catch { close(); toast('⚠️ ไม่สามารถเปิดไมโครโฟนได้'); }
}

function showScoreModal(p, spoken, score){
  let comment = 'พยายามอีกนิดนะ! 💪';
  if (score >= 9) comment = '✨ สุดยอด! สำเนียงเป๊ะมาก!';
  else if (score >= 7) comment = '🌟 เก่งมาก ใกล้เค���ยงแล้ว!';
  else if (score >= 4) comment = '👍 พอใช้ได้ ลองฟังเสียงต้นฉบับแล้วพูดใหม่อีกทีนะ';

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <h3>📊 ผลการฝึกพูด</h3>
      <p>ที่คุณพูด: <b class="jp">${esc(spoken || '(ไม่ได้ยินเสียง)')}</b></p>
      <div class="score-result">${score}<small style="font-size:1.8rem">/10</small></div>
      <p class="score-comment">${comment}</p>
      <div style="display:flex;gap:10px;justify-content:center">
        <button class="modal-btn" id="rePlay" type="button">🔊 ฟังเสียง</button>
        <button class="modal-btn" id="closeModal" type="button" style="background:var(--pink);color:#fff">OK 👍</button>
      </div>
    </div>`;
  document.body.append(overlay);

  overlay.querySelector('#rePlay').onclick = () => speak(p.jp);
  overlay.querySelector('#closeModal').onclick = () => overlay.remove();
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
}

/* ---------- เปลี่ยนหน้า & ค้นหา ---------- */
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
  if (ev.target.closest('.mic')){
    startPractice(p);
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
  $('#btnVoice').innerHTML = state.voiceGender === 'male' ? '👨<span>ผู้ชาย</span>' : '👩<span>ผู้หญิง</span>';
  document.body.classList.toggle('hide-read', !state.showRead);
}
$('#btnSpeed').onclick = () => {
  state.slow = !state.slow; save(); syncToggles();
  toast(state.slow ? '🐢 โหมดพูดช้า' : '🐇 โหมดพูดปกติ');
};
$('#btnRead').onclick = () => {
  state.showRead = !state.showRead; save(); syncToggles();
  toast(state.showRead ? '👀 แสดงคำอ่าน' : '🙈 ซ่อนคำอ่าน');
};
$('#btnVoice').onclick = () => {
  state.voiceGender = state.voiceGender === 'male' ? 'female' : 'male';
  save(); loadVoices(); syncToggles();
  toast(state.voiceGender === 'male' ? '👨 เลือกเสียงผู้ชายแล้ว' : '👩 เลือกเสียงผู้หญิงแล้ว');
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

if ('serviceWorker' in navigator && !window.Capacitor){
  window.addEventListener('load', () => navigator.serviceWorker.update?.());
}
