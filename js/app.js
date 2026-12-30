/* Deutsch mit Mona – Website-Version. Keine externen Dienste: Fortschritt in localStorage,
   Vorlesen nur mit lokalen Stimmen des Geräts. */
(() => {
'use strict';
const C = window.CONTENT, G = window.GAMES;
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const LEVELS = [[0,'Praktikant:in'],[2,'Auszubildende:r'],[5,'Junior-Fachkraft'],[8,'Fachkraft'],[12,'Teamleitung'],[17,'Abteilungsleitung']];
const FOLLOW = ['Können Sie ein Beispiel nennen?','Warum ist das so?','Wie war das genau?','Was haben Sie daraus gelernt?','Wie ist das in Ihrem Herkunftsland?','Was würden Sie heute anders machen?'];
const KEY = 'mona-web-v1';

/* ---------- Fortschritt ---------- */
let P = {v:1, xp:0, ch:{}, cafe:{}, games:{}};
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) P = Object.assign(P, s); } catch (e) {}
const chp = n => (P.ch[n] = P.ch[n] || {lesen:0, interview:false, rolle:false});
const gp = n => (P.games[n] = P.games[n] || {quiz:0, match:false, saetze:[]});
const isDone = n => { const c = P.ch[n]; return !!(c && c.lesen >= 3 && c.interview && c.rolle); };
const doneCount = () => C.chapters.filter(c => isDone(c.n)).length;
const level = () => { const d = doneCount(); let i = 0; LEVELS.forEach((l, k) => { if (d >= l[0]) i = k; }); return i; };
function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} $('#xp').textContent = P.xp; }
function addXP(n) { if (n > 0) { P.xp += n; save(); } }
let toastT;
function toast(img, title, text) {
  const el = $('#toast');
  el.innerHTML = '<img src="img/mona-' + img + '.webp?v=2" alt=""><div><b></b><span></span></div>';
  el.querySelector('b').textContent = title; el.querySelector('span').textContent = text || '';
  el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3000);
}
function markDone(n, key) {
  const s = chp(n); if (s[key]) return false;
  const before = isDone(n); s[key] = true; save();
  if (!before && isDone(n)) { const c = C.chapters.find(x => x.n === n); addXP(30); setTimeout(() => toast('clap', 'Abzeichen: ' + c.badge, 'Kapitel ' + n + ' geschafft! +30 XP'), 900); }
  return true;
}

/* ---------- Vorlesen (nur lokale deutsche Stimmen) ----------
   Bevorzugt natürliche Frauenstimmen (Premium/Enhanced/Neural), meidet Spaß- und Männerstimmen. */
let voice = null, voiceList = [];
const VKEY = 'mona-voice';
const FEMALE = /\b(anna|helena|petra|marlene|vicki|katja|hedda|amala|seraphina|louisa|elke|klara|tanja|ingrid|gisela|conchita|sabine|julia|lena|marie)\b/i;
const MALE = /\b(markus|yannick|stefan|viktor|martin|hans|conrad|killian|florian|bernd|jonas|ralf|klaus|daniel|thomas)\b/i;
const NOVELTY = /\b(eddy|flo|reed|rocko|sandy|shelley|grandma|grandpa|großmutter|großvater|oma|opa|bahh|bells|boing|bubbles|cellos|wobble|zarvox|jester|organ|superstar|trinoids|whisper|albert|fred|junior|ralph|kathy|bad news|good news)\b/i;
function voiceScore(v) {
  let s = 0; const n = v.name || '';
  if (/premium/i.test(n)) s += 40; else if (/enhanced|erweitert|verbessert/i.test(n)) s += 30;
  if (/neural|natural|natürlich/i.test(n)) s += 20;
  if (FEMALE.test(n)) s += 25;
  if (MALE.test(n)) s -= 30;
  if (NOVELTY.test(n)) s -= 60;
  if (/^de[-_]de/i.test(v.lang)) s += 6;
  if (v.default) s += 2;
  return s;
}
/* Aufgenommene Audiodateien (Piper-Stimmen Kerstin und Thorsten, CC0). Schlüssel identisch mit tools/audio-key.js */
const cyrb53 = (str, seed = 0) => { let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed; for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };
const audioKey = (v, parts) => cyrb53((v || 'f') + '|' + [].concat(parts).join('\n'));
const AUD = new Set(), player = new Audio();
fetch('audio/index.json').then(r => r.ok ? r.json() : []).then(list => { list.forEach(k => AUD.add(k)); syncTTS(); }).catch(() => {});
function playClip(key, btn, fallback) {
  if (!AUD.has(key)) return false;
  speakingBtn = btn; btn.dataset.label = btn.textContent; btn.textContent = 'Stopp';
  let failed = false;
  const fail = () => { if (failed || speakingBtn !== btn) return; failed = true; AUD.delete(key); resetSpeak(); if (fallback) fallback(); };
  player.onended = () => { if (speakingBtn === btn) resetSpeak(); };
  player.onerror = fail;
  player.src = 'audio/' + key + '.mp3';
  player.play().catch(e => { if (e && e.name !== 'AbortError') fail(); });
  return true;
}
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  voiceList = speechSynthesis.getVoices().filter(x => /^de(-|_|$)/i.test(x.lang) && x.localService).sort((a, b) => voiceScore(b) - voiceScore(a));
  if (voiceList.some(x => !NOVELTY.test(x.name))) voiceList = voiceList.filter(x => !NOVELTY.test(x.name));
  let saved = null; try { saved = localStorage.getItem(VKEY); } catch (e) {}
  voice = voiceList.find(x => x.name === saved) || voiceList[0] || null;
  syncTTS(); fillVoiceSelect();
}
const voiceLabel = v => v.name.replace(/^Microsoft\s+/i, '').replace(/\s*-\s*(German|Deutsch).*$/i, '').replace(/\s*\((German|Deutsch).*$/i, '').trim() + (/^de[-_](at|ch)/i.test(v.lang) ? ' (' + v.lang.slice(3).toUpperCase() + ')' : '');
function fillVoiceSelect() {
  const sel = document.getElementById('voiceSel'); if (!sel) return;
  sel.innerHTML = voiceList.map((v, i) => '<option value="' + i + '"' + (v === voice ? ' selected' : '') + '>' + esc(voiceLabel(v)) + '</option>').join('');
}
function voiceHelp() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(navigator.userAgent), mac = !ios && /Mac/.test(navigator.platform || navigator.userAgent), win = /Win/.test(navigator.platform || navigator.userAgent);
  const tip = ios ? 'iPhone/iPad: Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Deutsch → „Anna (Premium)“ oder „Helena (Premium)“ laden. Danach diese Seite neu öffnen.'
    : android ? 'Android: Einstellungen → System → Sprachen → Sprachausgabe (Text-in-Sprache) → Google-Sprachausgabe → Deutsch → hochwertige Stimme herunterladen.'
    : mac ? 'Mac: Systemeinstellungen → Bedienungshilfen → Gesprochene Inhalte → Systemstimme → Stimmen verwalten → Deutsch → „Anna (Premium)“ laden.'
    : win ? 'Windows: Einstellungen → Zeit und Sprache → Sprache und Region → Deutsch → Sprachpaket mit Sprachausgabe installieren (z. B. Katja oder Hedda).'
    : 'Installieren Sie in den Einstellungen Ihres Geräts eine deutsche Stimme in hoher Qualität.';
  return '<details class="voicehelp vtts"><summary>Gerätestimme wählen</summary><p class="note">Die Texte dieser Website sind mit einer natürlichen Stimme aufgenommen. Die Gerätestimme liest nur Texte vor, für die es keine Aufnahme gibt.</p><div class="row" style="margin:10px 0"><label class="note" for="voiceSel">Stimme</label><select id="voiceSel"></select><button class="btn soft" type="button" id="voiceTest">Probe hören</button></div><p class="note">' + esc(tip) + '</p></details>';
}
function bindVoiceHelp() {
  const sel = document.getElementById('voiceSel'); if (!sel) return; fillVoiceSelect();
  sel.onchange = () => { voice = voiceList[+sel.value] || voice; try { localStorage.setItem(VKEY, voice.name); } catch (e) {} };
  document.getElementById('voiceTest').onclick = e => speak('Hallo, ich bin Mona. So klinge ich mit dieser Stimme.', e.currentTarget, true);
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
let speakingBtn = null;
function stopAll(btn) { const was = speakingBtn; if ('speechSynthesis' in window) speechSynthesis.cancel(); resetSpeak(); return was === btn; }
function speak(text, btn, deviceOnly) {
  if (stopAll(btn)) return;
  if (!deviceOnly && playClip(audioKey('f', text), btn, () => speak(text, btn, true))) return;
  if (!voice) return;
  const u = new SpeechSynthesisUtterance(text); u.voice = voice; u.lang = voice.lang; u.rate = 0.92;
  speakingBtn = btn; btn.dataset.label = btn.textContent; btn.textContent = 'Stopp';
  u.onend = u.onerror = () => { if (speakingBtn === btn) resetSpeak(); };
  speechSynthesis.speak(u);
}
function resetSpeak() { if (!player.paused) player.pause(); if (speakingBtn) { speakingBtn.textContent = speakingBtn.dataset.label || 'Vorlesen'; speakingBtn = null; } }
const sayBtn = (attr) => '<button class="btn soft tts" type="button" ' + attr + '>Vorlesen</button>';
function canSpeak() { return !!voice || AUD.size > 0; }
function syncTTS() { const ok = canSpeak(); $$('.tts').forEach(b => { b.hidden = !ok; }); $$('.notts').forEach(b => { b.hidden = ok; }); $$('.vtts').forEach(b => { b.hidden = !voice; }); }

/* ---------- Timer ---------- */
let timerI = null;
function runTimer(b, secs) {
  clearInterval(timerI);
  $$('.timer').forEach(t => { t.style.setProperty('--p', '0%'); t.firstChild.textContent = fmt(+t.dataset.s || 90); });
  let left = secs;
  const tick = () => {
    b.style.setProperty('--p', ((secs - left) / secs * 100) + '%');
    b.firstChild.textContent = left > 0 ? fmt(left) : 'Zeit!';
    if (left-- <= 0) { clearInterval(timerI); if (navigator.vibrate) navigator.vibrate(200); }
  };
  tick(); timerI = setInterval(tick, 1000);
}
const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const timerBtn = (s, label) => '<button class="timer" type="button" data-s="' + s + '" style="--p:0%" aria-label="' + label + '"><span>' + fmt(s) + '</span></button>';
/* Vollbild für eine Frage (Glücksrad, Box öffnen): Overlay über die ganze Seite, wenn möglich echtes Vollbild */
const fsBtn = attr => '<button class="btn soft fsbtn" type="button" ' + attr + ' aria-label="Frage im Vollbild zeigen"><span aria-hidden="true">⛶</span> Vollbild</button>';
function fullQ(who, text, opener, nav) {
  const ov = document.createElement('div'); let cur = {who, text};
  ov.className = 'fsq'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Frage im Vollbild');
  ov.innerHTML = '<div class="fsq-who"></div><div class="fsq-text"></div><div class="row fsq-bar">' + (nav ? '<button class="btn soft" type="button" data-fsprev>← Zurück</button>' : '') + timerBtn(90, 'Timer starten') + sayBtn('data-fssay') + (nav ? '<button class="btn" type="button" data-fsnext>' + (nav.label || 'Nächste Frage') + ' →</button>' : '') + '<button class="btn soft" type="button" data-fsclose>Schließen ✕</button></div>';
  document.body.appendChild(ov); document.body.classList.add('fsq-open');
  const fit = () => { const t = ov.querySelector('.fsq-text'); let size = Math.min(innerWidth / 11, innerHeight / 6.5, 96); t.style.fontSize = size + 'px'; while (size > 20 && t.scrollHeight > t.clientHeight + 2) { size -= 2; t.style.fontSize = size + 'px'; } };
  const show = x => { if (!x) return; cur = x; if (speakingBtn && ov.contains(speakingBtn)) stopAll(null); ov.querySelector('.fsq-who').textContent = x.who; ov.querySelector('.fsq-text').textContent = x.text; fit(); };
  const close = () => { if (!ov.isConnected) return; if (speakingBtn && ov.contains(speakingBtn)) { speechSynthesis.cancel(); resetSpeak(); } ov.remove(); document.body.classList.remove('fsq-open'); removeEventListener('resize', fit); document.removeEventListener('keydown', onKey); document.removeEventListener('fullscreenchange', onFs); if (document.fullscreenElement === ov) document.exitFullscreen().catch(() => {}); if (opener && opener.isConnected) opener.focus({preventScroll: true}); if (nav && nav.done) nav.done(); };
  const onKey = e => { if (e.key === 'Escape') close(); else if (nav && (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') && !e.target.closest('button')) { e.preventDefault(); show(nav.next()); } else if (nav && e.key === 'ArrowLeft') show(nav.prev()); };
  const onFs = () => { if (!document.fullscreenElement) close(); else fit(); };
  ov.querySelector('[data-fsclose]').onclick = close;
  ov.querySelector('[data-fssay]').onclick = e => speak(cur.text, e.currentTarget);
  if (nav) { ov.querySelector('[data-fsnext]').onclick = () => show(nav.next()); ov.querySelector('[data-fsprev]').onclick = () => show(nav.prev()); ov.querySelector('.fsq-text').onclick = () => show(nav.next()); ov.querySelector('.fsq-text').classList.add('clickable'); }
  addEventListener('resize', fit); document.addEventListener('keydown', onKey);
  show(cur); bindTimers(ov); syncTTS();
  if (ov.requestFullscreen) ov.requestFullscreen({navigationUI: 'hide'}).then(() => document.addEventListener('fullscreenchange', onFs)).catch(() => {});
  ov.querySelector(nav ? '[data-fsnext]' : '[data-fsclose]').focus();
}
function bindTimers(root) { root.querySelectorAll('.timer').forEach(b => b.onclick = () => runTimer(b, +b.dataset.s)); }

/* ---------- Startseite ---------- */
function renderStart() {
  const lv = level(), next = C.chapters.find(c => !isDone(c.n)) || C.chapters[0], first = !P.xp;
  const ladder = LEVELS.map((l, i) => '<li class="' + (i < lv ? 'done' : i === lv ? 'now' : '') + '">' + (i === lv ? '<img src="img/mona-face.webp?v=2" alt="">' : '') + esc(l[1]) + '<small>' + (l[0] ? 'ab ' + l[0] + ' Kap.' : 'Start') + '</small></li>').join('');
  const items = [];
  C.chapters.forEach(c => {
    const s = P.ch[c.n] || {};
    items.push('<a class="card" href="#kapitel-' + c.n + '"><span class="num">' + c.n + '</span><h3>' + esc(c.title) + '</h3><p>' + esc(c.themen) + '</p><div class="dots"><span class="dot ' + (s.lesen >= 3 ? 'on' : '') + '">Lesen</span><span class="dot ' + (s.interview ? 'on' : '') + '">Interview</span><span class="dot ' + (s.rolle ? 'on' : '') + '">Rollenspiel</span></div></a>');
    C.cafes.filter(f => f.nach === c.n).forEach(f => items.push('<a class="card cafe" href="#cafe-' + f.id + '"><span class="num">' + f.id.toUpperCase() + '</span><h3>Café Talk: ' + esc(f.title) + '</h3><p>Lockere Gesprächsrunde zu zweit oder in der Gruppe</p><div class="dots"><span class="dot ' + (P.cafe[f.id] ? 'on' : '') + '">' + (P.cafe[f.id] ? 'Geschafft' : 'Offen') + '</span></div></a>'));
  });
  $('#app').innerHTML =
    '<section class="hero"><div class="wrap"><div class="hero-mona"><img src="img/mona-welcome.webp?v=2" alt="Mona, Ihre Lernbegleiterin, begrüßt Sie" width="300" height="520"></div>' +
    '<div class="hero-copy"><div class="bubble">' + (first ? '<strong>Hallo, ich bin Mona!</strong> Ich begleite Sie durch 18 Kapitel Deutsch für den Beruf: lesen, sprechen, spielen.' : '<strong>Schön, dass Sie wieder da sind!</strong> Sie sind jetzt ' + esc(LEVELS[lv][1]) + '. Weiter geht es mit Kapitel ' + next.n + '.') + '</div>' +
    '<h1>Deutsch für den Beruf B1/B2</h1><p class="lead">Jede geschaffte Mission bringt Sie auf der Karriereleiter eine Stufe höher.</p>' +
    '<div class="row stretch"><a class="btn" href="#kapitel-' + next.n + '">' + (first ? 'Los geht’s: Kapitel 1' : 'Weiter: Kapitel ' + next.n) + '</a><a class="btn navy" href="#spiele" style="background:#ffffff22">Zu den Spielen</a></div>' +
    '<ol class="ladder" aria-label="Karriereleiter: ' + doneCount() + ' von 18 Kapiteln geschafft">' + ladder + '</ol></div></div></section>' +
    '<section class="sec"><div class="wrap"><h2>Ihre Missionen</h2><p class="sub">18 Kapitel und 6 Café Talks. Ein Kapitel ist geschafft, wenn Lesen (mind. 3 von 4), Interview und Rollenspiel grün sind.</p><div class="grid">' + items.join('') + '</div></div></section>' +
    '<section class="sec" style="padding-top:0"><div class="wrap"><h2>Training und Prüfung</h2><p class="sub">Nomen-Verb-Verbindungen, Wortschatz und Prüfungstraining für den Deutsch-Test für den Beruf B1 und B2.</p><div class="grid">' +
    '<a class="card" href="#nvv"><span class="num">NV</span><h3>Nomen-Verb-Verbindungen</h3><p>eine Entscheidung treffen, einen Antrag stellen … – B1 und B2</p></a>' +
    '<a class="card" href="#wortschatz"><span class="num">W</span><h3>Wortschatz-Training</h3><p>10 Berufsthemen, 200 Wörter mit Artikel und Plural</p></a>' +
    '<a class="card cafe" href="#pruefung-b1"><span class="num">B1</span><h3>Prüfung DTB B1</h3><p>Alle Prüfungsteile zum Üben</p></a>' +
    '<a class="card cafe" href="#pruefung-b2"><span class="num">B2</span><h3>Prüfung DTB B2</h3><p>Prüfungstraining auf B2-Niveau</p></a></div></div></section>' +
    '<section class="sec" style="padding-top:0"><div class="wrap"><div class="cert"><img class="frame" src="img/scene-cert.webp?v=2" alt="Mona überreicht ein Zertifikat" loading="lazy"><div><h2>Abzeichen</h2><p class="sub">Für jedes geschaffte Kapitel gibt es ein Abzeichen. Am Ende wartet die Prüfung in Kapitel 18.</p></div></div>' +
    '<div class="badges">' + C.chapters.map(c => '<div class="badge ' + (isDone(c.n) ? 'on' : '') + '"><div class="medal">' + c.n + '</div>' + esc(c.badge) + '</div>').join('') + '</div>' +
    '<div class="panel" style="margin-top:22px"><h3>Anderes Handy oder anderer Browser?</h3><p style="margin:0 0 12px">Ihr Fortschritt ist nur auf diesem Gerät gespeichert. Mit einem Sicherungscode nehmen Sie ihn mit.</p><div class="row stretch"><a class="btn navy" href="#sichern">Fortschritt sichern oder laden</a></div></div></div></section>';
}

/* ---------- Kapitel ---------- */
const TABS = [['lesen','Lesen'],['wortschatz','Wort\u00adschatz'],['interview','Inter\u00adview'],['rolle','Rollen\u00adspiel'],['spiele','Spiele']];
const view = {ch:null, tab:'lesen'};
const coach = (img, html) => '<div class="coach"><img src="img/mona-' + img + '.webp?v=2" alt=""><div class="say">' + html + '</div></div>';
const coachScene = (img, alt, html) => '<div class="coach"><img class="sc frame" src="img/scene-' + img + '.webp?v=2" alt="' + alt + '"><div class="say">' + html + '</div></div>';

function renderChapter(n) {
  const c = C.chapters.find(x => x.n === n); if (!c) return renderStart();
  const s = chp(n), tick = {lesen: s.lesen >= 3, wortschatz: false, interview: s.interview, rolle: s.rolle, spiele: false};
  $('#app').innerHTML = '<section class="band"><div class="wrap"><a class="back" href="#start">← Alle Missionen</a><h1>' + n + ' · ' + esc(c.title) + '</h1><p class="themen">' + esc(c.themen) + '</p>' +
    '<div class="gchips">' + c.grammatik.map(g => '<span class="gchip">' + esc(g) + '</span>').join('') + '</div>' +
    '<div class="tabs" role="tablist">' + TABS.map(t => '<button class="tab" role="tab" type="button" data-tab="' + t[0] + '" aria-selected="' + (view.tab === t[0]) + '">' + t[1] + (tick[t[0]] ? ' <span class="tick">✓</span>' : '') + '</button>').join('') + '</div></div></section>' +
    '<section class="wrap" id="tabbody"></section>';
  $$('.tab').forEach(b => b.onclick = () => { view.tab = b.dataset.tab; if (window.speechSynthesis) speechSynthesis.cancel(); renderChapter(n); });
  ({lesen: tabLesen, wortschatz: tabWortschatz, interview: tabInterview, rolle: tabRolle, spiele: tabSpiele})[view.tab](c);
  syncTTS();
}

function tabLesen(c) {
  const st = {res: [], open: null};
  const qs = c.fragen.map((f, i) => {
    let body = '';
    if (f.typ === 'rf') body = '<div class="opts" style="grid-template-columns:1fr 1fr"><button class="opt" type="button" data-q="' + i + '" data-v="1">richtig</button><button class="opt" type="button" data-q="' + i + '" data-v="0">falsch</button></div>';
    if (f.typ === 'mc') body = '<div class="opts">' + f.opts.map((o, k) => '<button class="opt" type="button" data-q="' + i + '" data-v="' + k + '">' + 'abc'[k] + ') ' + esc(o) + '</button>').join('') + '</div>';
    if (f.typ === 'open') body = '<label class="note" for="openA">Schreiben Sie zuerst Ihre Antwort, dann vergleichen Sie.</label><textarea id="openA" placeholder="Ihre Antwort in 1–2 Sätzen"></textarea><div class="row" style="margin-top:8px"><button class="btn soft" type="button" id="openShow">Mit Musterlösung vergleichen</button></div><div id="openOut"></div>';
    return '<div class="q"><div class="qt">' + (i + 1) + '. ' + esc(f.q) + '</div>' + body + '<div class="fb" id="fb' + i + '"></div></div>';
  }).join('');
  $('#tabbody').innerHTML = coach('read', 'Lesen Sie den Text und beantworten Sie die vier Fragen. Bei Fragen 1–3 zählt der <strong>erste Klick</strong>. Ihr bestes Ergebnis: <strong>' + chp(c.n).lesen + ' von 4</strong>.') +
    '<div class="panel reading"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h3>' + esc(c.text.titel) + '</h3>' + sayBtn('id="say"') + '</div>' + c.text.absaetze.map(p => '<p>' + esc(p) + '</p>').join('') + voiceHelp() + '</div>' +
    '<div class="panel"><h3>Fragen zum Text</h3>' + qs + '<div id="lesenResult"></div></div>';
  bindVoiceHelp();
  $('#say').onclick = e => speak(c.text.titel + '. ' + c.text.absaetze.join(' '), e.currentTarget);
  $$('.opt[data-q]').forEach(b => b.onclick = () => {
    const i = +b.dataset.q; if (st.res[i] !== undefined) return;
    const f = c.fragen[i], v = +b.dataset.v, right = x => f.typ === 'rf' ? (x === 1) === f.a : x === f.a, ok = right(v);
    st.res[i] = ok;
    $$('.opt[data-q="' + i + '"]').forEach(o => { if (right(+o.dataset.v)) o.classList.add('right'); else if (o === b) o.classList.add('wrong'); });
    const fb = $('#fb' + i); fb.className = 'fb ' + (ok ? 'ok' : 'no'); fb.textContent = ok ? 'Richtig!' : 'Leider nicht.' + (f.erkl ? ' ' + f.erkl : '');
    finish();
  });
  const open = c.fragen[3];
  $('#openShow').onclick = () => {
    if (!$('#openA').value.trim()) { $('#openA').focus(); $('#openA').placeholder = 'Bitte zuerst eine Antwort schreiben.'; return; }
    const o = $('#openOut'); o.innerHTML = '<div class="out"></div><div class="row stretch" style="margin-top:8px"><button class="btn soft" type="button" id="selfYes">Meine Antwort passt</button><button class="btn soft" type="button" id="selfNo">Passt noch nicht</button></div>';
    o.firstChild.textContent = 'Musterlösung: ' + open.muster;
    $('#selfYes').onclick = () => setOpen(true); $('#selfNo').onclick = () => setOpen(false);
  };
  function setOpen(ok) { if (st.open !== null) return; st.open = ok; const fb = $('#fb3'); fb.className = 'fb ' + (ok ? 'ok' : 'no'); fb.textContent = ok ? 'Super, selbst geprüft!' : 'Kein Problem, beim nächsten Mal klappt es.'; finish(); }
  function finish() {
    if (st.res.filter(x => x !== undefined).length < 3 || st.open === null) return;
    const score = st.res.filter(Boolean).length + (st.open ? 1 : 0), s = chp(c.n), best = s.lesen;
    if (score > best) { addXP((score - best) * 10); const before = isDone(c.n); s.lesen = score; save(); if (!before && isDone(c.n)) { addXP(30); setTimeout(() => toast('clap', 'Abzeichen: ' + c.badge, '+30 XP'), 900); } }
    $('#lesenResult').innerHTML = coach(score >= 3 ? 'clap' : 'think', '<div class="score">' + score + ' von 4</div>' + (score >= 3 ? 'Sehr gut! Lesen ist geschafft.' : 'Fast! Lesen Sie den Text noch einmal.') + '<div class="row" style="margin-top:10px"><button class="btn" type="button" id="nextTab">' + (score >= 3 ? 'Weiter zum Interview' : 'Nochmal versuchen') + '</button></div>');
    $('#nextTab').onclick = () => { if (score >= 3) view.tab = 'interview'; renderChapter(c.n); scrollTo(0, 0); };
    toast(score >= 3 ? 'clap' : 'think', score >= 3 ? 'Sehr gut!' : 'Fast geschafft', score + ' von 4 richtig');
  }
}

function tabInterview(c) {
  const mode = view.imode || 'thema', sw = '<div class="hubbar" style="margin-bottom:12px">' + seg('Interview wählen', [['thema', 'Themen-Interview (6)'], ['grammatik', 'Grammatik-Interview (10)']], mode) + '</div>';
  if (mode === 'grammatik') {
    $('#tabbody').innerHTML = sw + '<div class="panel"><div id="gstage"></div></div>';
    $$('#tabbody [data-seg]').forEach(b => b.onclick = () => { view.imode = b.dataset.seg; tabInterview(c); });
    gameGInt($('#gstage'), c.n); return;
  }
  const cards = c.interview.map((q, i) => '<article class="icard" id="ic' + i + '"><div class="who">Karte ' + (i + 1) + ' von 6 · ' + (i < 3 ? 'A fragt B' : 'B fragt A') + '</div><div class="iq">' + esc(q) + '</div><div class="row" style="margin-top:auto">' + timerBtn(90, '90-Sekunden-Timer starten') + '<button class="btn soft" type="button" data-f="' + i + '">Nachfrage</button>' + sayBtn('data-say="' + i + '"') + fsBtn('data-ifs="' + i + '"') + '</div><div class="note" id="fu' + i + '"></div></article>').join('');
  $('#tabbody').innerHTML = coach('tablet', 'Partnerinterview: Person A fragt bei Karte 1–3, Person B bei Karte 4–6. Mit „Weiter“ (oder Wischen) kommt die nächste Karte, mit „Vollbild“ wird die Frage groß. Jede Antwort darf bis zu 90 Sekunden dauern.') +
    sw + '<div class="panel"><div class="deck" id="deck" tabindex="0" aria-label="Fragekarten">' + cards + '</div><div class="row stretch"><button class="btn soft" type="button" id="prev">← Zurück</button><button class="btn soft" type="button" id="next">Weiter →</button></div><div class="row stretch" style="margin-top:10px"><button class="btn" type="button" id="idone">' + (chp(c.n).interview ? 'Interview geschafft ✓' : 'Interview geschafft') + '</button></div></div>';
  const dn = deckNav();
  const icur = () => ({who: 'Karte ' + (dn.idx() + 1) + ' von 6 · ' + (dn.idx() < 3 ? 'A fragt B' : 'B fragt A'), text: c.interview[dn.idx()]});
  $$('[data-ifs]').forEach(b => b.onclick = () => { dn.go(+b.dataset.ifs - dn.idx(), true); fullQ(icur().who, icur().text, b, {next: () => { dn.go(1, true); return icur(); }, prev: () => { dn.go(-1, true); return icur(); }, done: () => { dn.go(0, true); const fb = $('[data-ifs="' + dn.idx() + '"]'); if (fb) fb.focus({preventScroll: true}); }}); });
  $$('#tabbody [data-seg]').forEach(b => b.onclick = () => { view.imode = b.dataset.seg; tabInterview(c); });
  $$('[data-f]').forEach(b => b.onclick = () => { $('#fu' + b.dataset.f).textContent = 'Nachfrage: ' + FOLLOW[Math.floor(Math.random() * FOLLOW.length)]; });
  $$('[data-say]').forEach(b => b.onclick = () => speak(c.interview[+b.dataset.say], b));
  bindTimers($('#tabbody'));
  $('#idone').onclick = () => { if (markDone(c.n, 'interview')) { addXP(20); toast('clap', 'Super Gespräch!', 'Interview geschafft. +20 XP'); renderChapter(c.n); } };
}
function deckNav() {
  const deck = $('#deck'); let idx = 0; const n = deck.children.length;
  const pos = i => deck.children[i].offsetLeft - deck.children[0].offsetLeft;
  const upd = () => { $('#prev').disabled = idx === 0; $('#next').disabled = idx === n - 1; };
  let lock = 0;
  const go = (d, instant) => { idx = Math.max(0, Math.min(n - 1, idx + d)); clearTimeout(lock); lock = setTimeout(() => { lock = 0; }, instant ? 80 : 700); deck.scrollTo({left: pos(idx), behavior: instant ? 'auto' : 'smooth'}); upd(); };
  $('#prev').onclick = () => go(-1); $('#next').onclick = () => go(1);
  deck.onkeydown = e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
  deck.onscroll = () => { if (lock) return; const w = deck.children[0].offsetWidth + 12; const i = Math.round(deck.scrollLeft / w); if (i !== idx) { idx = Math.max(0, Math.min(n - 1, i)); upd(); } };
  addEventListener('resize', () => { if (deck.isConnected) go(0, true); });
  upd();
  return {idx: () => idx, go};
}

function tabRolle(c) {
  const b = c.boss, s = chp(c.n);
  $('#tabbody').innerHTML = coach('point', 'Rollenspiel zu zweit: <strong>' + esc(b.titel) + '</strong>. Lesen Sie Ihre Rollenkarte, spielen Sie 3–5 Minuten, dann tauschen Sie die Rollen.') +
    '<div class="panel"><dl class="scene"><dt>Situation</dt><dd>' + esc(b.situation) + '</dd></dl>' +
    '<div class="rolecards"><div class="role"><b>Person A: Sie selbst</b>' + esc(b.ziel) + '</div><div class="role"><b>Person B: ' + esc(b.rolle.charAt(0).toUpperCase() + b.rolle.slice(1)) + '</b>Reagieren Sie realistisch, stellen Sie Rückfragen und machen Sie es Person A nicht zu leicht.</div></div>' +
    '<div class="row" style="margin-bottom:12px">' + timerBtn(300, '5-Minuten-Timer starten') + '<span class="note">5 Minuten pro Durchgang</span></div>' +
    '<h3>Nach dem Gespräch: Hat Person A …</h3><div class="checks"><label><input type="checkbox"> das Ziel erreicht?</label><label><input type="checkbox"> höflich und passend gesprochen (Sie/du)?</label><label><input type="checkbox"> die Grammatik des Kapitels benutzt?</label></div>' +
    '<div class="row stretch" style="margin-top:12px"><button class="btn" type="button" id="rdone">' + (s.rolle ? 'Rollenspiel geschafft ✓' : 'Wir haben das Rollenspiel geschafft') + '</button></div></div>';
  bindTimers($('#tabbody'));
  $('#rdone').onclick = () => { if (markDone(c.n, 'rolle')) { addXP(50); toast('clap', 'Rollenspiel geschafft!', '+50 XP'); renderChapter(c.n); } };
}

/* Wortschatzliste pro Kapitel: Wort, Form, Bedeutung, Synonym, Beispielsatz */
const wsSay = e => e[0].replace(/\s*\/\s*/g, ' oder ').replace(/[()]/g, '') + '. ' + e[4];
function tabWortschatz(c) {
  const list = (window.WLIST || {})[c.n] || [], learn = view.wsMode === 'lernen';
  const card = (e, i) => '<article class="wcard" id="wc' + i + '"><div class="whead"><h3 class="ww">' + esc(e[0]) + '</h3><span class="wf">' + esc(e[1]) + '</span></div>' +
    '<div class="wbody"><p><span class="lbl">Bedeutung:</span> ' + esc(e[2]) + '</p><p><span class="lbl">Synonym:</span> ' + esc(e[3]) + '</p><p><span class="lbl">Beispiel:</span> <i>' + esc(e[4]) + '</i></p></div>' +
    '<div class="row wrow"><button class="btn soft wopen" type="button" data-wo="' + i + '">Aufdecken</button>' + sayBtn('data-ws="' + i + '"') + '</div></article>';
  $('#tabbody').innerHTML = coach('point', 'Die ' + list.length + ' wichtigsten neuen Wörter aus Kapitel ' + c.n + ' – einfach erklärt, mit Synonym und Beispielsatz. Im <strong>Lernmodus</strong> sind die Erklärungen verdeckt: Erklären Sie das Wort zuerst selbst, dann decken Sie auf.') +
    '<div class="row wtools"><div class="seg" role="group" aria-label="Ansicht"><button type="button" data-wm="liste" aria-pressed="' + !learn + '">Liste</button><button type="button" data-wm="lernen" aria-pressed="' + learn + '">Lernmodus</button></div>' +
    '<button class="btn soft" type="button" id="wprint">Liste drucken</button></div>' +
    '<div class="wlist' + (learn ? ' learn' : '') + '">' + list.map(card).join('') + '</div>';
  $$('[data-wm]').forEach(b => b.onclick = () => { view.wsMode = b.dataset.wm; tabWortschatz(c); syncTTS(); });
  $$('[data-wo]').forEach(b => b.onclick = () => { const a = $('#wc' + b.dataset.wo); a.classList.toggle('open'); b.textContent = a.classList.contains('open') ? 'Verdecken' : 'Aufdecken'; });
  $$('[data-ws]').forEach(b => b.onclick = () => speak(wsSay(list[+b.dataset.ws]), b));
  $('#wprint').onclick = () => { $$('.wcard').forEach(a => a.classList.add('open')); window.print(); };
}

function tabSpiele(c) {
  $('#tabbody').innerHTML = coach('point', 'Spiele zum Kapitel: Drehen Sie das Glücksrad für Interviewfragen, öffnen Sie Boxen, lösen Sie Sprechaufgaben oder üben Sie Grammatik und Wortschatz.') + '<div class="panel" id="gamesRoot"></div>';
  renderGames($('#gamesRoot'), c.n, view.game || 'rad');
}

/* ---------- Café Talk ---------- */
function renderCafe(id) {
  const f = C.cafes.find(x => x.id === id); if (!f) return renderStart();
  $('#app').innerHTML = '<section class="band" style="background:var(--terra)"><div class="wrap" style="padding-bottom:18px"><a class="back" href="#start" style="color:#fff">← Alle Missionen</a><h1>Café Talk ' + id.toUpperCase() + ': ' + esc(f.title) + '</h1><p class="themen" style="color:#fff">Gesprächsrunde nach Kapitel ' + f.nach + '. Kein Test, nur reden.</p></div></section>' +
    '<section class="wrap">' + coachScene('group', 'Mona leitet eine Gesprächsrunde', 'Holen Sie sich einen Kaffee! Sprechen Sie zu zweit oder in der Gruppe. Jede Person antwortet etwa eine Minute.') +
    '<div class="panel"><h3>Gesprächsfragen</h3>' + f.fragen.map((q, i) => '<div class="q"><div class="qt">' + (i + 1) + '. ' + esc(q) + '</div><div class="row">' + timerBtn(90, 'Timer starten') + sayBtn('data-cq="' + i + '"') + '</div></div>').join('') + '</div>' +
    '<div class="panel"><h3>Aktivität</h3><p>' + esc(f.aktivitaet) + '</p><div class="row stretch"><button class="btn" type="button" id="cdone">' + (P.cafe[id] ? 'Café Talk geschafft ✓' : 'Café Talk geschafft') + '</button></div></div></section>';
  bindTimers($('#app'));
  $$('[data-cq]').forEach(b => b.onclick = () => speak(f.fragen[+b.dataset.cq], b));
  $('#cdone').onclick = () => { if (P.cafe[id]) return; P.cafe[id] = true; addXP(15); toast('clap', 'Schöne Runde!', 'Café Talk geschafft. +15 XP'); renderCafe(id); };
  syncTTS();
}

/* ---------- Spiele (im Stil von Wordwall) ---------- */
const GAMEDEF = [
  ['rad','Glücksrad','Zufällige Interviewfrage','var(--terra)','↻'],
  ['box','Box öffnen','12 Überraschungsfragen','var(--navy)','?'],
  ['quiz','Quiz','5 Fragen mit Zeit','var(--blue)','!'],
  ['match','Zuordnen','Wort und Erklärung','#7a4fc4','≡'],
  ['puzzle','Satzpuzzle','Wörter ordnen','#18864b','Aa'],
  ['fehler','Fehler finden','8 Sätze korrigieren','#be123c','✗'],
  ['gint','Grammatik-Interview','10 Fragen zur Lektion','#b45309','G'],
  ['aufg','Sprech&shy;aufgaben','Erzählen, überzeugen, spielen','#0f766e','✎']
];
function renderGames(root, n, game) {
  view.game = game;
  root.innerHTML = '<div class="gpick" role="group" aria-label="Spiel wählen">' + GAMEDEF.map(g => '<button class="gtile" type="button" data-game="' + g[0] + '" aria-pressed="' + (g[0] === game) + '"><span class="ico" style="background:' + g[3] + '">' + g[4] + '</span><b>' + g[1] + '</b><span>' + g[2] + '</span></button>').join('') + '</div><div class="stage" id="stage"></div>';
  root.querySelectorAll('[data-game]').forEach(b => b.onclick = () => renderGames(root, n, b.dataset.game));
  const st = root.querySelector('#stage');
  ({rad: gameRad, box: gameBox, quiz: gameQuiz, match: gameMatch, puzzle: gamePuzzle, gint: gameGInt, aufg: gameAufg, fehler: gameFehler})[game](st, n);
}
/* Grammatik-Interview: 10 Fragen zur Grammatik der Lektion, eine Karte pro Klick */
function gameGInt(st, n) {
  const qs = window.GINT[n], c = C.chapters.find(x => x.n === n); let idx = -1;
  const who = i => 'Frage ' + (i + 1) + ' von 10 · ' + (i < 5 ? 'A fragt B' : 'B fragt A');
  const typ = q => q[0] === 'J' ? 'Ja-/Nein-Frage' : 'W-Frage';
  st.innerHTML = '<p class="note">Partnerinterview zur Grammatik: Person A stellt die Fragen 1–5, Person B die Fragen 6–10. Antworten Sie in ganzen Sätzen und benutzen Sie die Grammatik der Lektion. Mit jedem Klick erscheint die nächste Frage.</p>' +
    '<div class="gfocus"><b>Grammatik der Lektion:</b> ' + c.grammatik.map(esc).join(' · ') + '</div>' +
    '<button class="gcard" type="button" id="gcard" aria-live="polite"></button>' +
    '<div class="gdots" aria-hidden="true">' + qs.map((_, i) => '<i data-d="' + i + '"></i>').join('') + '</div>' +
    '<div class="row stretch"><button class="btn soft" type="button" id="gprev">← Zurück</button><button class="btn" type="button" id="gnext">Erste Frage zeigen</button></div>' +
    '<div class="row" style="margin-top:10px">' + timerBtn(60, 'Timer 1:00') + sayBtn('id="gsay"') + fsBtn('id="gfs"') + '<button class="btn soft" type="button" id="greset">Von vorn</button></div>';
  const card = st.querySelector('#gcard');
  const render = () => {
    if (idx < 0) card.innerHTML = '<span class="gstart">Tippen Sie hier,<br>um die erste Frage zu zeigen.</span>';
    else if (idx >= qs.length) card.innerHTML = '<span class="gstart">Alle 10 Fragen geschafft! 🎉<br><small>Tauschen Sie die Rollen oder fangen Sie von vorn an.</small></span>';
    else { const q = qs[idx]; card.innerHTML = '<span class="gwho"></span><span class="gtags"><span class="gtag ' + (q[0] === 'J' ? 'j' : 'w') + '">' + typ(q) + '</span><span class="gtag">' + esc(q[1]) + '</span></span><span class="gq"></span>' + (q[3] ? '<span class="gtip"></span>' : ''); card.querySelector('.gwho').textContent = who(idx); card.querySelector('.gq').textContent = q[2]; if (q[3]) card.querySelector('.gtip').textContent = 'Tipp: ' + q[3]; }
    st.querySelectorAll('[data-d]').forEach(d => { const k = +d.dataset.d; d.className = k < idx ? 'done' : k === idx ? 'on' : ''; });
    const live = idx >= 0 && idx < qs.length;
    st.querySelector('#gprev').disabled = idx <= 0;
    st.querySelector('#gnext').textContent = idx < 0 ? 'Erste Frage zeigen' : idx >= qs.length - 1 ? 'Fertig' : 'Nächste Frage →';
    st.querySelector('#gnext').disabled = idx >= qs.length;
    st.querySelector('#gsay').disabled = !live; st.querySelector('#gfs').disabled = !live;
  };
  const go = d => { if (speakingBtn === st.querySelector('#gsay')) stopAll(null); idx = Math.max(-1, Math.min(qs.length, idx + d)); render(); };
  card.onclick = () => { if (idx < qs.length) go(1); };
  st.querySelector('#gnext').onclick = () => go(1);
  st.querySelector('#gprev').onclick = () => go(-1);
  st.querySelector('#greset').onclick = () => { idx = -1; render(); };
  st.querySelector('#gsay').onclick = e => { if (idx >= 0 && idx < qs.length) speak(qs[idx][2], e.currentTarget); };
  const cur = () => idx >= 0 && idx < qs.length ? {who: who(idx) + ' · ' + typ(qs[idx]) + ' · ' + qs[idx][1], text: qs[idx][2]} : null;
  st.querySelector('#gfs').onclick = e => { if (cur()) fullQ(cur().who, cur().text, e.currentTarget, {next: () => { if (idx < qs.length - 1) { idx++; render(); } return cur(); }, prev: () => { if (idx > 0) { idx--; render(); } return cur(); }}); };
  bindTimers(st); syncTTS(); render();
}
const speakItems = n => { const c = C.chapters.find(x => x.n === n); return c.interview.concat(G[n].impulse); };

function gameRad(st, n) {
  const items = speakItems(n), N = items.length, seg = 360 / N, cols = ['#263a63','#2f6fe4','#c4582f','#e8b53a'];
  const used = new Set(); let rot = 0, busy = false;
  const path = i => { const a0 = (i * seg - 90) * Math.PI / 180, a1 = ((i + 1) * seg - 90) * Math.PI / 180, r = 98; return 'M100,100 L' + (100 + r * Math.cos(a0)).toFixed(2) + ',' + (100 + r * Math.sin(a0)).toFixed(2) + ' A' + r + ',' + r + ' 0 0,1 ' + (100 + r * Math.cos(a1)).toFixed(2) + ',' + (100 + r * Math.sin(a1)).toFixed(2) + ' Z'; };
  const label = i => { const a = ((i + .5) * seg - 90) * Math.PI / 180; return '<text x="' + (100 + 72 * Math.cos(a)).toFixed(1) + '" y="' + (100 + 72 * Math.sin(a)).toFixed(1) + '" text-anchor="middle" dominant-baseline="central" fill="' + (i % 4 === 3 ? '#3b2a00' : '#fff') + '" font-family="Nunito,sans-serif" font-weight="900" font-size="15">' + (i + 1) + '</text>'; };
  st.innerHTML = '<p class="note">Karten 1–6: Interviewfragen des Kapitels · 7–12: Sprechimpulse. Gezogene Felder werden grau.</p><div class="wheelbox"><div class="pointer"></div><svg viewBox="0 0 200 200" role="img" aria-label="Glücksrad mit ' + N + ' Feldern"><g class="wheel" id="wheel">' + items.map((_, i) => '<path id="seg' + i + '" d="' + path(i) + '" fill="' + cols[i % 4] + '" stroke="#fff" stroke-width="1.5"/>' + label(i)).join('') + '</g><circle cx="100" cy="100" r="16" fill="#fff" stroke="#263a63" stroke-width="3"/></svg></div>' +
    '<div class="row stretch" style="margin-top:14px"><button class="btn" type="button" id="spin">Drehen!</button><button class="btn soft" type="button" id="rreset">Neu starten</button></div><div id="rres"></div>';
  const wheel = st.querySelector('#wheel');
  st.querySelector('#spin').onclick = () => {
    if (busy) return; const free = items.map((_, i) => i).filter(i => !used.has(i));
    if (!free.length) { st.querySelector('#rres').innerHTML = '<div class="result">Alle Felder sind gezogen. Tippen Sie auf „Neu starten“.</div>'; return; }
    busy = true; const t = free[Math.floor(Math.random() * free.length)], center = (t + .5) * seg + (Math.random() - .5) * seg * .6;
    rot = rot + 360 * 5 + ((360 - center - (rot % 360)) % 360 + 360) % 360;
    wheel.style.transform = 'rotate(' + rot + 'deg)';
    const done = () => { busy = false; used.add(t); st.querySelector('#seg' + t).setAttribute('fill', '#9aa3b5');
      const who = 'Feld ' + (t + 1) + (t < 6 ? ' · Interviewfrage' : ' · Sprechimpuls');
      st.querySelector('#rres').innerHTML = '<div class="result"><div class="who">' + who + '</div><div class="iq" id="rq"></div><div class="row" style="margin-top:10px">' + timerBtn(90, 'Timer starten') + sayBtn('id="rsay"') + fsBtn('id="rfs"') + '</div></div>';
      st.querySelector('#rq').textContent = items[t]; bindTimers(st); syncTTS(); st.querySelector('#rsay').onclick = e => speak(items[t], e.currentTarget);
      st.querySelector('#rfs').onclick = e => fullQ(who, items[t], e.currentTarget);
      st.querySelector('#rres').scrollIntoView({behavior: 'smooth', block: 'nearest'}); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done(); else wheel.addEventListener('transitionend', done, {once: true});
  };
  st.querySelector('#rreset').onclick = () => gameRad(st, n);
}

/* Sprechaufgaben: Erzählen, Überzeugen, Rollenspiel, Tabu … – eine Karte pro Klick, zufällige Reihenfolge */
const taskType = t => /^Würden|^Wären/.test(t) ? 'Entweder – oder' : /^(Spielen Sie|Prüfungstraining)/.test(t) ? 'Rollenspiel' : /^Tabu:/.test(t) ? 'Tabu – Ihr Partner rät das Wort' : /^Erzählen/.test(t) ? 'Erzählen' : /^Überzeugen/.test(t) ? 'Überzeugen' : /^(Stellen Sie sich vor|Wenn Sie zaubern)/.test(t) ? 'Fantasie' : 'Sprechkarte';
function gameAufg(st, n) {
  const items = shuffle(window.AUFGABEN[n]); let idx = 0;
  st.innerHTML = '<p class="note">12 Sprechaufgaben: Erzählen, Überzeugen, Rollenspiel, Tabu und mehr. Lösen Sie die Aufgabe, danach ist Ihr Partner mit der nächsten Karte dran.</p>' +
    '<button class="gcard task" type="button" id="acard" aria-live="polite"><span class="gwho"></span><span class="gtags"><span class="gtag"></span></span><span class="gq"></span></button>' +
    '<div class="gdots" aria-hidden="true">' + items.map((_, i) => '<i data-d="' + i + '"></i>').join('') + '</div>' +
    '<div class="row stretch"><button class="btn soft" type="button" id="aprev">← Zurück</button><button class="btn" type="button" id="anext">Nächste Aufgabe →</button></div>' +
    '<div class="row" style="margin-top:10px">' + timerBtn(90, 'Timer starten') + sayBtn('id="asay"') + fsBtn('id="afs"') + '<button class="btn soft" type="button" id="areset">Neu mischen</button></div>';
  const card = st.querySelector('#acard'), who = () => 'Aufgabe ' + (idx + 1) + ' von ' + items.length;
  const render = () => {
    card.querySelector('.gwho').textContent = who(); card.querySelector('.gtag').textContent = taskType(items[idx]); card.querySelector('.gq').textContent = items[idx];
    st.querySelectorAll('[data-d]').forEach(d => { const k = +d.dataset.d; d.className = k < idx ? 'done' : k === idx ? 'on' : ''; });
    st.querySelector('#aprev').disabled = idx === 0; st.querySelector('#anext').disabled = idx === items.length - 1;
  };
  const go = d => { const k = Math.max(0, Math.min(items.length - 1, idx + d)); if (k === idx) return; if (speakingBtn === st.querySelector('#asay')) stopAll(null); idx = k; render(); };
  const cur = () => ({who: who() + ' · ' + taskType(items[idx]), text: items[idx]});
  card.onclick = () => go(1);
  st.querySelector('#anext').onclick = () => go(1);
  st.querySelector('#aprev').onclick = () => go(-1);
  st.querySelector('#areset').onclick = () => gameAufg(st, n);
  st.querySelector('#asay').onclick = e => speak(items[idx], e.currentTarget);
  st.querySelector('#afs').onclick = e => fullQ(cur().who, cur().text, e.currentTarget, {label: 'Nächste Aufgabe', next: () => { go(1); return cur(); }, prev: () => { go(-1); return cur(); }});
  bindTimers(st); syncTTS(); render();
}

const boxType = t => /^((An|Mit|Zu|In|Für|Von|Bei) )?(we[rnm]|was|wann|warum|wie|wo|wo(hin|her|rauf|rüber|für|bei|mit|von)|welche[rsnm]?)\b/i.test(t) ? 'W-Frage' : 'Ja-/Nein-Frage';
function gameBox(st, n) {
  const items = shuffle(window.BOXEN && window.BOXEN[n] ? window.BOXEN[n] : speakItems(n));
  st.innerHTML = '<p class="note">12 Überraschungsfragen: Ja-/Nein-Fragen und W-Fragen für alle, mit oder ohne Berufserfahrung. Tippen Sie auf eine Box und beantworten Sie die Frage. Danach ist Ihr Partner dran.</p><div class="boxes">' + items.map((_, i) => '<button class="box" type="button" data-b="' + i + '">' + (i + 1) + '</button>').join('') + '</div><div id="bres"></div><div class="row stretch" style="margin-top:12px"><button class="btn soft" type="button" id="breset">Neu mischen</button></div>';
  st.querySelectorAll('.box').forEach(b => b.onclick = () => {
    const i = +b.dataset.b; b.classList.add('open'); b.textContent = '✓';
    const who = 'Box ' + (i + 1) + ' · ' + boxType(items[i]);
    st.querySelector('#bres').innerHTML = '<div class="result"><div class="who">' + esc(who) + '</div><div class="iq" id="bq"></div><div class="row" style="margin-top:10px">' + timerBtn(90, 'Timer starten') + sayBtn('id="bsay"') + fsBtn('id="bfs"') + '</div></div>';
    st.querySelector('#bq').textContent = items[i]; bindTimers(st); syncTTS(); st.querySelector('#bsay').onclick = e => speak(items[i], e.currentTarget);
    st.querySelector('#bfs').onclick = e => fullQ(who, items[i], e.currentTarget);
    st.querySelector('#bres').scrollIntoView({behavior: 'smooth', block: 'nearest'});
  });
  st.querySelector('#breset').onclick = () => gameBox(st, n);
}

let quizTimer = null;
function gameQuiz(st, n) {
  clearInterval(quizTimer);
  const qs = shuffle(G[n].quiz).map(q => { const o = shuffle(q.opts.map((t, k) => ({t, ok: k === q.a}))); return {q: q.q, o}; });
  let i = 0, score = 0;
  const ask = () => {
    if (i >= qs.length) return end();
    const q = qs[i]; let left = 20, locked = false;
    st.innerHTML = '<div class="row" style="justify-content:space-between"><span class="who">Frage ' + (i + 1) + ' von ' + qs.length + '</span><span class="who">Punkte: ' + score + '</span></div><div class="qbar"><i id="qb"></i></div><div class="iq" id="qq" style="margin-bottom:12px"></div><div class="opts">' + q.o.map((o, k) => '<button class="opt" type="button" data-k="' + k + '"></button>').join('') + '</div><div class="fb" id="qfb"></div>';
    st.querySelector('#qq').textContent = q.q;
    st.querySelectorAll('[data-k]').forEach(b => { b.textContent = q.o[+b.dataset.k].t; b.onclick = () => pick(+b.dataset.k); });
    const pick = k => {
      if (locked) return; locked = true; clearInterval(quizTimer);
      const ok = k >= 0 && q.o[k].ok; if (ok) score++;
      st.querySelectorAll('[data-k]').forEach(b => { const kk = +b.dataset.k; if (q.o[kk].ok) b.classList.add('right'); else if (kk === k) b.classList.add('wrong'); });
      const fb = st.querySelector('#qfb'); fb.className = 'fb ' + (ok ? 'ok' : 'no'); fb.textContent = ok ? 'Richtig!' : (k < 0 ? 'Zeit ist um!' : 'Leider falsch.');
      setTimeout(() => { i++; ask(); }, 1300);
    };
    const bar = st.querySelector('#qb');
    quizTimer = setInterval(() => { left--; bar.style.width = (left / 20 * 100) + '%'; if (left <= 0) pick(-1); }, 1000);
  };
  const end = () => {
    const g = gp(n); if (score > g.quiz) { addXP((score - g.quiz) * 5); g.quiz = score; save(); }
    st.innerHTML = coach(score >= 4 ? 'clap' : 'think', '<div class="score">' + score + ' von ' + qs.length + '</div>' + (score >= 4 ? 'Sehr gut gemacht!' : 'Noch einmal? Mit jedem Versuch wird es leichter.') + '<div class="note">Ihr Rekord: ' + gp(n).quiz + ' von 5</div><div class="row" style="margin-top:10px"><button class="btn" type="button" id="qagain">Nochmal spielen</button></div>');
    st.querySelector('#qagain').onclick = () => gameQuiz(st, n);
  };
  ask();
}

function gameMatch(st, n) {
  const pairs = G[n].paare, L = shuffle(pairs.map((p, i) => ({t: p[0], i}))), R = shuffle(pairs.map((p, i) => ({t: p[1], i})));
  let sel = null, found = 0, errors = 0; const t0 = Date.now();
  st.innerHTML = '<p class="note">Tippen Sie zuerst ein Wort, dann die passende Erklärung.</p><div class="match"><div class="mcol">' + L.map(x => '<button class="mitem" type="button" data-side="l" data-i="' + x.i + '"></button>').join('') + '</div><div class="mcol">' + R.map(x => '<button class="mitem" type="button" data-side="r" data-i="' + x.i + '"></button>').join('') + '</div></div><div id="mres"></div>';
  const btns = st.querySelectorAll('.mitem');
  btns.forEach(b => { const src = b.dataset.side === 'l' ? L : R; b.textContent = src.find(x => x.i === +b.dataset.i).t; });
  btns.forEach(b => b.onclick = () => {
    if (b.classList.contains('done')) return;
    if (!sel || sel.dataset.side === b.dataset.side) { if (sel) sel.classList.remove('sel'); sel = b; b.classList.add('sel'); return; }
    if (sel.dataset.i === b.dataset.i) {
      sel.classList.remove('sel'); sel.classList.add('done'); b.classList.add('done'); sel = null; found++;
      if (found === pairs.length) {
        const secs = Math.round((Date.now() - t0) / 1000), g = gp(n);
        if (!g.match) { g.match = true; addXP(15); }
        save();
        st.querySelector('#mres').innerHTML = '<div class="result"><b>Geschafft in ' + secs + (secs === 1 ? ' Sekunde' : ' Sekunden') + '</b> mit ' + errors + ' Fehler' + (errors === 1 ? '' : 'n') + '.<div class="row" style="margin-top:10px"><button class="btn" type="button" id="magain">Nochmal</button></div></div>';
        st.querySelector('#magain').onclick = () => gameMatch(st, n);
        toast('clap', 'Alle Paare gefunden!', secs + (secs === 1 ? ' Sekunde' : ' Sekunden'));
      }
    } else { errors++; [sel, b].forEach(x => { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake'); }); sel.classList.remove('sel'); sel = null; }
  });
}

function gamePuzzle(st, n, idx) {
  const list = G[n].saetze; idx = idx || 0;
  const target = list[idx], words = target.split(' ');
  let pool = shuffle(words.map((w, i) => ({w, i}))); let tries = 0;
  while (pool.map(x => x.w).join(' ') === target && tries++ < 10) pool = shuffle(pool);
  const ans = [];
  st.innerHTML = '<div class="row" style="justify-content:space-between"><span class="who">Satz ' + (idx + 1) + ' von ' + list.length + '</span><span class="note">Tippen Sie die Wörter in der richtigen Reihenfolge.</span></div><div class="answer" id="ans" aria-label="Ihr Satz"></div><div class="pool" id="pool"></div><div class="row stretch"><button class="btn" type="button" id="pcheck">Prüfen</button><button class="btn soft" type="button" id="psol">Lösung</button><button class="btn soft" type="button" id="pnext">' + (idx + 1 < list.length ? 'Nächster Satz' : 'Von vorn') + '</button></div><div class="fb" id="pfb"></div>';
  const draw = () => {
    st.querySelector('#ans').innerHTML = ''; st.querySelector('#pool').innerHTML = '';
    ans.forEach((x, k) => { const b = document.createElement('button'); b.className = 'word'; b.type = 'button'; b.textContent = x.w; b.onclick = () => { ans.splice(k, 1); pool.push(x); draw(); }; st.querySelector('#ans').appendChild(b); });
    pool.forEach((x, k) => { const b = document.createElement('button'); b.className = 'word'; b.type = 'button'; b.textContent = x.w; b.onclick = () => { pool.splice(k, 1); ans.push(x); draw(); }; st.querySelector('#pool').appendChild(b); });
    st.querySelector('#ans').className = 'answer';
  };
  draw();
  st.querySelector('#pcheck').onclick = () => {
    const ok = ans.map(x => x.w).join(' ') === target, fb = st.querySelector('#pfb');
    st.querySelector('#ans').className = 'answer ' + (ok ? 'ok' : 'no');
    fb.className = 'fb ' + (ok ? 'ok' : 'no'); fb.textContent = ok ? 'Richtig! Sehr gut.' : (pool.length ? 'Es fehlen noch Wörter.' : 'Noch nicht ganz. Achten Sie auf die Position des Verbs.');
    const g = gp(n); if (ok && !g.saetze.includes(idx)) { g.saetze.push(idx); addXP(5); save(); }
  };
  st.querySelector('#psol').onclick = () => { const fb = st.querySelector('#pfb'); fb.className = 'fb'; fb.textContent = 'Lösung: ' + target; };
  st.querySelector('#pnext').onclick = () => gamePuzzle(st, n, (idx + 1) % list.length);
}

/* Fehler finden: falsches Wort antippen, richtige Form wählen, Erklärung lesen */
const parseFehler = x => { const m = x[0].match(/^(.*?)\{([^}]+)\}(.*)$/), o = m[2].split('|'), pre = m[1].trim(), rest = m[3].match(/^(\S*)\s*(.*)$/); const a = pre ? pre.split(' ') : [], b = rest[2] ? rest[2].split(' ') : []; return {words: a.concat(o[0] + rest[1], b), pos: a.length, end: rest[1], wrong: o[0], right: o[1], opts: o.slice(1), satz: m[1] + o[1] + m[3], tipp: x[1]}; };
function gameFehler(st, n) {
  const qs = shuffle(window.FEHLER[n].map(parseFehler)), N = qs.length; let i = 0, score = 0;
  const ask = () => {
    const q = qs[i]; let miss = 0, found = false;
    st.innerHTML = '<div class="row" style="justify-content:space-between"><span class="who">Satz ' + (i + 1) + ' von ' + N + '</span><span class="who" id="fscore">Punkte: ' + score + '</span></div><p class="note" id="fnote">Ein Wort ist falsch. Tippen Sie es an.</p><div class="answer fsatz" id="fs"></div><div class="opts" id="fo"></div><div class="fb" id="ffb" aria-live="polite"></div><div class="row stretch" id="fnav" style="margin-top:12px"></div>';
    const box = st.querySelector('#fs'), fb = st.querySelector('#ffb'), say = (c, t) => { fb.className = 'fb ' + c; fb.textContent = t; };
    q.words.forEach((w, k) => { const b = document.createElement('button'); b.className = 'fword'; b.type = 'button'; b.textContent = w; b.onclick = () => tap(k, b); box.appendChild(b); });
    const tap = (k, b) => {
      if (found) return;
      if (k === q.pos) return step2(miss ? 'Gefunden!' : 'Genau, hier ist der Fehler!', 'ok');
      miss++; b.disabled = true; b.classList.add('nope');
      if (miss >= 2) step2('Der Fehler ist hier: „' + q.wrong + '“.', 'no'); else say('no', 'Nein, der Fehler ist an einer anderen Stelle. Sie haben noch einen Versuch.');
    };
    const step2 = (txt, cls) => {
      found = true; say(cls, txt); const w = box.children[q.pos]; w.classList.add('bad'); [...box.children].forEach(b => b.disabled = true);
      st.querySelector('#fnote').textContent = 'Welches Wort ist richtig?';
      const fo = st.querySelector('#fo');
      shuffle(q.opts).forEach(o => { const b = document.createElement('button'); b.className = 'opt'; b.type = 'button'; b.textContent = o; b.onclick = () => pick(o, b); fo.appendChild(b); });
      fo.firstChild.focus({preventScroll: true});
    };
    const pick = (o, b) => {
      const ok = o === q.right, point = ok && miss < 2; if (point) score++;
      st.querySelectorAll('#fo .opt').forEach(x => { x.disabled = true; if (x.textContent === q.right) x.classList.add('right'); }); if (!ok) b.classList.add('wrong');
      const w = box.children[q.pos]; w.classList.remove('bad'); w.classList.add('good'); w.textContent = q.right + q.end;
      st.querySelector('#fscore').textContent = 'Punkte: ' + score; st.querySelector('#fnote').textContent = 'So ist der Satz richtig:';
      say(ok ? 'ok' : 'no', (ok ? 'Richtig! ' : 'Leider falsch. Richtig ist „' + q.right + '“. ') + q.tipp);
      st.querySelector('#fnav').innerHTML = sayBtn('id="fsay"') + '<button class="btn" type="button" id="fnext">' + (i + 1 < N ? 'Nächster Satz →' : 'Ergebnis zeigen') + '</button>';
      st.querySelector('#fsay').onclick = e => speak(q.satz, e.currentTarget); syncTTS();
      const nx = st.querySelector('#fnext'); nx.onclick = () => { if (speakingBtn === st.querySelector('#fsay')) stopAll(null); i++; i < N ? ask() : end(); }; nx.focus({preventScroll: true});
      st.querySelector('#fnav').scrollIntoView({behavior: 'smooth', block: 'nearest'});
    };
  };
  const end = () => {
    const g = gp(n), best = g.fehler || 0; if (score > best) { addXP((score - best) * 3); g.fehler = score; save(); }
    st.innerHTML = coach(score >= N - 2 ? 'clap' : 'think', '<div class="score">' + score + ' von ' + N + '</div>' + (score >= N - 2 ? 'Sehr gut! Sie haben ein gutes Auge für Fehler.' : 'Noch einmal? Mit jedem Versuch wird es leichter.') + '<div class="note">Ihr Rekord: ' + (gp(n).fehler || 0) + ' von ' + N + '</div><div class="row" style="margin-top:10px"><button class="btn" type="button" id="fagain">Nochmal spielen</button></div>');
    st.querySelector('#fagain').onclick = () => gameFehler(st, n);
  };
  ask();
}

/* ---------- Spiele-Seite ---------- */
function renderHub() {
  const n = view.hubCh || 1;
  $('#app').innerHTML = '<section class="band"><div class="wrap" style="padding-bottom:18px"><a class="back" href="#start">← Alle Missionen</a><h1>Spiele</h1><p class="themen">Glücksrad, Boxen, Sprechaufgaben, Quiz, Zuordnen, Satzpuzzle und Fehler finden zu jedem Kapitel – ideal für den Unterricht am Beamer oder zu zweit am Handy.</p></div></section>' +
    '<section class="wrap">' + coachScene('tutor', 'Mona übt mit einer Lernenden', 'Wählen Sie ein Kapitel und ein Spiel. Glücksrad, Boxen und Sprechaufgaben sind zum Sprechen zu zweit, die anderen Spiele für Grammatik und Wortschatz.') +
    '<div class="panel"><div class="hubbar"><label for="hubsel">Kapitel</label><select id="hubsel">' + C.chapters.map(c => '<option value="' + c.n + '"' + (c.n === n ? ' selected' : '') + '>' + c.n + ' · ' + esc(c.title) + '</option>').join('') + '</select></div><div id="hubGames"></div></div></section>';
  $('#hubsel').onchange = e => { view.hubCh = +e.target.value; renderGames($('#hubGames'), view.hubCh, view.game || 'rad'); syncTTS(); };
  renderGames($('#hubGames'), n, view.game || 'rad');
}

/* ---------- Training: Nomen-Verb-Verbindungen, Wortschatz, Prüfung ---------- */
const T = window.TRAINING;
const tr = () => { P.tr = P.tr || {}; P.tr.nvv = P.tr.nvv || {B1:0, B2:0}; if (P.tr.nvvv !== 2) { P.tr.nvv.B2 = 0; P.tr.nvvv = 2; } P.tr.ws = P.tr.ws || {}; if (P.tr.prv !== 2) { P.tr.pr = {b1:{}, b2:{}}; P.tr.prv = 2; } P.tr.pr = P.tr.pr || {b1:{}, b2:{}}; P.tr.pr.b1 = P.tr.pr.b1 || {}; P.tr.pr.b2 = P.tr.pr.b2 || {}; return P.tr; };
const DKEY = 'mona-drafts-v1';
const drafts = (() => { try { return JSON.parse(localStorage.getItem(DKEY)) || {}; } catch (e) { return {}; } })();
const saveDraft = (k, v) => { drafts[k] = v; try { localStorage.setItem(DKEY, JSON.stringify(drafts)); } catch (e) {} };
const band = (back, backLabel, title, sub, bg) => '<section class="band"' + (bg ? ' style="background:' + bg + '"' : '') + '><div class="wrap" style="padding-bottom:18px"><a class="back" href="' + back + '">← ' + backLabel + '</a><h1>' + title + '</h1>' + (sub ? '<p class="themen">' + sub + '</p>' : '') + '</div></section>';
const seg = (name, opts, cur) => '<div class="seg" role="group" aria-label="' + name + '">' + opts.map(o => '<button type="button" data-seg="' + o[0] + '" aria-pressed="' + (o[0] === cur) + '">' + o[1] + '</button>').join('') + '</div>';
const modePick = (defs, cur) => '<div class="gpick">' + defs.map(g => '<button class="gtile" type="button" data-mode="' + g[0] + '" aria-pressed="' + (g[0] === cur) + '"><span class="ico" style="background:' + g[3] + '">' + g[4] + '</span><b>' + g[1] + '</b><span>' + g[2] + '</span></button>').join('') + '</div>';
const paras = lines => '<div class="doc">' + lines.map((l, i) => i === 0 ? '<p><b>' + esc(l) + '</b></p>' : '<p>' + esc(l) + '</p>').join('') + '</div>';
const prDone = (lv, i) => { const v = tr().pr[lv][i]; return v === true || v >= 60; };

function renderTraining() {
  const t = tr(), b1 = T.pruefung.b1.module.length, b2 = T.pruefung.b2.module.length;
  const d1 = T.pruefung.b1.module.filter((_, i) => prDone('b1', i)).length, d2 = T.pruefung.b2.module.filter((_, i) => prDone('b2', i)).length;
  const wsDone = Object.keys(t.ws).length;
  const card = (href, num, title, text, dots, cls) => '<a class="card' + (cls ? ' ' + cls : '') + '" href="' + href + '"><span class="num">' + num + '</span><h3>' + title + '</h3><p>' + text + '</p><div class="dots">' + dots + '</div></a>';
  $('#app').innerHTML = band('#start', 'Alle Missionen', 'Training und Prüfung', 'Wortschatz festigen und gezielt auf den Deutsch-Test für den Beruf B1 und B2 vorbereiten.') +
    '<section class="wrap">' + coach('point', 'Hier trainieren Sie unabhängig von den Kapiteln. Tipp: Jeden Tag 10 Minuten Nomen-Verb-Verbindungen oder Wortschatz – und vor der Prüfung die Prüfungsteile einmal komplett durchspielen.') +
    '<div class="grid">' +
    card('#nvv', 'NV', 'Nomen-Verb-Verbindungen', T.nvv.length + ' feste Verbindungen wie „eine Entscheidung treffen“ – B1 und B2', '<span class="dot ' + (t.nvv.B1 >= 8 ? 'on' : '') + '">B1: ' + t.nvv.B1 + '/10</span><span class="dot ' + (t.nvv.B2 >= 24 ? 'on' : '') + '">B2: ' + t.nvv.B2 + '/' + nvvCount('B2', T.nvv.filter(x => x[0] === 'B2')) + '</span>') +
    card('#wortschatz', 'W', 'Wortschatz-Training', T.ws.length + ' Berufsthemen mit je 10 Wörtern für B1 und B2: Artikel, Bedeutung, Karteikarten', '<span class="dot ' + (wsDone ? 'on' : '') + '">' + wsDone + ' von ' + (T.ws.length * 2) + ' Sets geschafft</span>') +
    card('#pruefung-b1', 'B1', 'Prüfung DTB B1', 'Alle Prüfungsteile zum Üben: Lesen, Hören, Schreiben, Sprachbausteine, Sprechen', '<span class="dot ' + (d1 === b1 ? 'on' : '') + '">' + d1 + ' von ' + b1 + ' Übungen</span>', 'cafe') +
    card('#pruefung-b2', 'B2', 'Prüfung DTB B2', 'Prüfungstraining auf B2-Niveau mit Forumsbeitrag und Sprachmittlung, dazu E-Mail-Training', '<span class="dot ' + (d2 === b2 ? 'on' : '') + '">' + d2 + ' von ' + b2 + ' Übungen</span>', 'cafe') +
    '</div></section>';
}

/* Generische Spiele */
function quizRun(st, qs, opts) {
  let i = 0, score = 0;
  const ask = () => {
    if (i >= qs.length) return end();
    const q = qs[i], o = shuffle(q.o.map((t, k) => ({t, ok: k === 0})));
    st.innerHTML = '<div class="row" style="justify-content:space-between"><span class="who">Frage ' + (i + 1) + ' von ' + qs.length + '</span><span class="who">Punkte: ' + score + '</span></div><div class="qbar"><i style="width:' + (i / qs.length * 100) + '%"></i></div><div class="iq" id="tq" style="margin-bottom:12px"></div><div class="opts">' + o.map((x, k) => '<button class="opt" type="button" data-k="' + k + '"></button>').join('') + '</div><div id="tfb"></div>';
    st.querySelector('#tq').textContent = q.q;
    st.querySelectorAll('[data-k]').forEach(b => { b.textContent = o[+b.dataset.k].t; b.onclick = () => {
      if (st.querySelector('.opt.right')) return;
      const k = +b.dataset.k, ok = o[k].ok; if (ok) score++;
      st.querySelectorAll('[data-k]').forEach(x => { const kk = +x.dataset.k; if (o[kk].ok) x.classList.add('right'); else if (kk === k) x.classList.add('wrong'); });
      st.querySelector('#tfb').innerHTML = '<div class="fb ' + (ok ? 'ok' : 'no') + '">' + (ok ? 'Richtig!' : 'Leider falsch.') + '</div>' + (q.info ? '<div class="out" id="tinfo"></div>' : '') + '<div class="row" style="margin-top:10px"><button class="btn" type="button" id="tnext">' + (i + 1 < qs.length ? 'Weiter' : 'Ergebnis') + '</button>' + (q.say ? sayBtn('id="tsay"') : '') + '</div>';
      if (q.info) { const ti = st.querySelector('#tinfo'); if (q.infoHtml) ti.innerHTML = q.infoHtml; else ti.textContent = q.info; }
      if (q.say) st.querySelector('#tsay').onclick = e => speak(q.say, e.currentTarget);
      syncTTS(); st.querySelector('#tnext').onclick = () => { i++; ask(); }; st.querySelector('#tnext').focus();
    }; });
  };
  const end = () => {
    const best = opts.onEnd(score);
    st.innerHTML = coach(score >= qs.length * .8 ? 'clap' : 'think', '<div class="score">' + score + ' von ' + qs.length + '</div>' + (score >= qs.length * .8 ? 'Sehr gut gemacht!' : 'Noch einmal? Mit jedem Versuch wird es leichter.') + (best !== undefined ? '<div class="note">Ihr Rekord: ' + best + ' von ' + qs.length + '</div>' : '') + '<div class="row" style="margin-top:10px"><button class="btn" type="button" id="tagain">Nochmal</button></div>');
    st.querySelector('#tagain').onclick = opts.again;
  };
  ask();
}
function matchRun(st, pairs, again, infos) {
  const L = shuffle(pairs.map((p, i) => ({t: p[0], i}))), R = shuffle(pairs.map((p, i) => ({t: p[1], i})));
  let sel = null, found = 0, errors = 0;
  st.innerHTML = '<p class="note">Tippen Sie links eine Verbindung oder ein Wort, dann rechts die passende Bedeutung.</p><div class="match"><div class="mcol">' + L.map(x => '<button class="mitem" type="button" data-side="l" data-i="' + x.i + '">' + esc(x.t) + '</button>').join('') + '</div><div class="mcol">' + R.map(x => '<button class="mitem" type="button" data-side="r" data-i="' + x.i + '">' + esc(x.t) + '</button>').join('') + '</div></div><div id="mres"></div>' + (infos ? '<div id="minfo" class="minfo" aria-live="polite"></div>' : '');
  st.querySelectorAll('.mitem').forEach(b => b.onclick = () => {
    if (b.classList.contains('done')) return;
    if (!sel || sel.dataset.side === b.dataset.side) { if (sel) sel.classList.remove('sel'); sel = b; b.classList.add('sel'); return; }
    if (sel.dataset.i === b.dataset.i) {
      sel.classList.remove('sel'); sel.classList.add('done'); b.classList.add('done');
      if (infos) { const box = document.createElement('div'); box.className = 'out mi'; box.innerHTML = infos[+sel.dataset.i]; st.querySelector('#minfo').prepend(box); }
      sel = null;
      if (++found === pairs.length) { addXP(5); st.querySelector('#mres').innerHTML = '<div class="result"><b>Alle Paare gefunden</b> mit ' + errors + ' Fehler' + (errors === 1 ? '' : 'n') + '. +5 XP<div class="row" style="margin-top:10px"><button class="btn" type="button" id="magain">Neue Runde</button></div></div>'; st.querySelector('#magain').onclick = again; }
    } else { errors++; [sel, b].forEach(x => { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake'); }); sel.classList.remove('sel'); sel = null; }
  });
}
function flashRun(st, cards) {
  let queue = shuffle(cards.map((_, i) => i)), known = 0, flipped = false;
  const show = () => {
    if (!queue.length) { st.innerHTML = coach('clap', '<b>Alle ' + cards.length + ' Karten gelernt!</b><div class="row" style="margin-top:10px"><button class="btn" type="button" id="fagain">Nochmal von vorn</button></div>'); st.querySelector('#fagain').onclick = () => flashRun(st, cards); return; }
    const c = cards[queue[0]]; flipped = false;
    st.innerHTML = '<div class="row" style="justify-content:space-between"><span class="who">Noch ' + queue.length + ' Karten</span><span class="who">Gewusst: ' + known + '</span></div><button class="flash" type="button" id="fc" aria-live="polite"><span class="ff"></span><span class="fhint">Tippen zum Umdrehen</span></button><div class="row stretch" id="fbtns" hidden><button class="btn soft" type="button" id="fno">Nochmal üben</button><button class="btn" type="button" id="fyes">Gewusst</button></div><div class="row" style="margin-top:8px">' + sayBtn('id="fsay"') + '</div>';
    const fc = st.querySelector('#fc'); fc.querySelector('.ff').textContent = c.front;
    fc.onclick = () => { flipped = !flipped; fc.classList.toggle('back', flipped); fc.querySelector('.ff').innerHTML = flipped ? c.back : esc(c.front); fc.querySelector('.fhint').textContent = flipped ? 'Tippen für die Vorderseite' : 'Tippen zum Umdrehen'; st.querySelector('#fbtns').hidden = false; };
    st.querySelector('#fyes').onclick = () => { known++; queue.shift(); show(); };
    st.querySelector('#fno').onclick = () => { const x = queue.shift(); queue.splice(Math.min(queue.length, 3), 0, x); show(); };
    st.querySelector('#fsay').onclick = e => speak(c.say, e.currentTarget); syncTTS();
  };
  show();
}

/* Nomen-Verb-Verbindungen */
const nvvFull = x => x[1].replace(/\s*\(.*\)$/, '') + ' ' + x[2];
/* B2: alle 30 Verbindungen pro Runde, B1 und „Alle“: 10 */
const nvvCount = (lv, list) => lv === 'B2' ? list.length : Math.min(10, list.length);
const nvvInfo = x => '<b>' + esc(nvvFull(x)) + '</b><br><span class="lbl">Bedeutung:</span> ' + esc(x[4]) + '<br><span class="lbl">Beispiel:</span> <i>' + esc(x[5]) + '</i>';
function renderNVV() {
  const lv = view.nvvL || 'B1', mode = view.nvvM || 'quiz', list = T.nvv.filter(x => lv === 'Alle' || x[0] === lv);
  $('#app').innerHTML = band('#training', 'Training', 'Nomen-Verb-Verbindungen', 'Feste Verbindungen aus Nomen und Verb: Im Beruf und in der Prüfung klingen sie besonders professionell.') +
    '<section class="wrap">' + coach('think', 'Lernen Sie immer die ganze Verbindung: nicht nur „Entscheidung“, sondern „eine Entscheidung <b>treffen</b>“.') +
    '<div class="panel"><div class="hubbar"><span class="lbl">Niveau</span>' + seg('Niveau', [['B1','B1'],['B2','B2'],['Alle','Alle']], lv) + '</div>' +
    modePick([['quiz','Welches Verb?',nvvCount(lv, list) + ' Fragen','var(--terra)','?'],['match','Zuordnen','Verbindung und Bedeutung','#7a4fc4','≡'],['flash','Karteikarten','Lernen und wiederholen','var(--blue)','↺'],['list','Liste','Alle ' + list.length + ' auf einen Blick','#18864b','☰']], mode) +
    '<div class="stage" id="stage"></div></div></section>';
  $$('[data-seg]').forEach(b => b.onclick = () => { view.nvvL = b.dataset.seg; renderNVV(); });
  $$('[data-mode]').forEach(b => b.onclick = () => { view.nvvM = b.dataset.mode; renderNVV(); });
  const st = $('#stage');
  if (mode === 'quiz') {
    const qs = shuffle(list).slice(0, nvvCount(lv, list)).map(x => ({q: x[1] + ' ___', o: [x[2]].concat(x[3]), info: nvvFull(x), infoHtml: nvvInfo(x), say: x[5]}));
    quizRun(st, qs, {again: renderNVV, onEnd: s => { if (lv === 'Alle') return undefined; const t = tr(); if (s > t.nvv[lv]) { addXP((s - t.nvv[lv]) * 2); t.nvv[lv] = s; save(); } if (s >= qs.length * .8) toast('clap', 'Stark!', s + ' von ' + qs.length + ' richtig'); return t.nvv[lv]; }});
  } else if (mode === 'match') { const six = shuffle(list).slice(0, 6); matchRun(st, six.map(x => [nvvFull(x), x[4]]), renderNVV, six.map(nvvInfo)); }
  else if (mode === 'flash') flashRun(st, list.map(x => ({front: x[1] + ' …?', back: '<b>' + esc(nvvFull(x)) + '</b><small>= ' + esc(x[4]) + '</small><small><i>' + esc(x[5]) + '</i></small>', say: nvvFull(x) + '. ' + x[5]})));
  else st.innerHTML = '<div class="tlist">' + list.map(x => '<div class="trow"><span class="lvl">' + x[0] + '</span><div><b>' + esc(x[1]) + ' ' + esc(x[2]) + '</b><div class="note">= ' + esc(x[4]) + ' · ' + esc(x[5]) + '</div></div></div>').join('') + '</div>';
  syncTTS();
}

/* Wortschatz */
const ART = {der:'var(--blue)', die:'var(--terra)', das:'#18864b'};
function renderWS() {
  const th = T.ws.find(w => w.id === view.wsT) || T.ws[0], lv = view.wsL || 'b1', mode = view.wsM || 'flash', words = th[lv], key = th.id + '-' + lv, t = tr();
  $('#app').innerHTML = band('#training', 'Training', 'Wortschatz-Training', 'Wichtige Wörter für den Beruf mit Artikel, Plural und Erklärung auf Deutsch.') +
    '<section class="wrap">' + coach('read', 'Lernen Sie jedes Nomen mit Artikel und Plural: <b>die</b> Bewerbung, die Bewerbungen. Ein Set ist geschafft, wenn Sie im Artikel- oder Bedeutungs-Quiz mindestens 8 von 10 schaffen.') +
    '<div class="panel"><div class="hubbar"><label for="wssel">Thema</label><select id="wssel">' + T.ws.map(w => '<option value="' + w.id + '"' + (w.id === th.id ? ' selected' : '') + '>' + esc(w.t) + (t.ws[w.id + '-b1'] ? ' · B1 ✓' : '') + (t.ws[w.id + '-b2'] ? ' · B2 ✓' : '') + '</option>').join('') + '</select></div>' +
    '<div class="hubbar"><span class="lbl">Niveau</span>' + seg('Niveau', [['b1','B1'],['b2','B2']], lv) + '</div>' +
    modePick([['flash','Karteikarten','10 Wörter lernen','var(--blue)','↺'],['artikel','Artikel','der, die oder das?','var(--terra)','A'],['bedeutung','Bedeutung','Welches Wort passt?','#7a4fc4','?'],['list','Wortliste','Zum Nachlesen','#18864b','☰']], mode) +
    '<div class="stage" id="stage"></div></div></section>';
  $('#wssel').onchange = e => { view.wsT = e.target.value; renderWS(); };
  $$('[data-seg]').forEach(b => b.onclick = () => { view.wsL = b.dataset.seg; renderWS(); });
  $$('[data-mode]').forEach(b => b.onclick = () => { view.wsM = b.dataset.mode; renderWS(); });
  const st = $('#stage');
  const finish = s => { if (s >= 8 && !t.ws[key]) { t.ws[key] = true; addXP(10); save(); toast('clap', 'Set geschafft!', th.t + ' (' + lv.toUpperCase() + ') +10 XP'); } return undefined; };
  const pl = w => w[2] === '–' ? 'kein Plural' : 'Plural: die ' + w[2];
  if (mode === 'flash') flashRun(st, words.map(w => ({front: w[3], back: '<b><span style="color:' + ART[w[0]] + '">' + w[0] + '</span> ' + esc(w[1]) + '</b><small>' + esc(pl(w)) + '</small>', say: w[0] + ' ' + w[1]})));
  else if (mode === 'artikel') artikelRun(st, shuffle(words), finish);
  else if (mode === 'bedeutung') quizRun(st, shuffle(words).map(w => ({q: w[3], o: [w[0] + ' ' + w[1]].concat(shuffle(words.filter(x => x !== w)).slice(0, 3).map(x => x[0] + ' ' + x[1])), say: w[0] + ' ' + w[1]})), {again: renderWS, onEnd: finish});
  else st.innerHTML = '<div class="tlist">' + words.map(w => '<div class="trow"><span class="lvl" style="background:' + ART[w[0]] + '">' + w[0] + '</span><div><b>' + esc(w[1]) + '</b> <span class="note">(' + esc(pl(w)) + ')</span><div class="note">' + esc(w[3]) + '</div></div></div>').join('') + '</div>';
  syncTTS();
}
function artikelRun(st, words, finish) {
  let i = 0, score = 0;
  const ask = () => {
    if (i >= words.length) { finish(score); st.innerHTML = coach(score >= 8 ? 'clap' : 'think', '<div class="score">' + score + ' von ' + words.length + '</div>' + (score >= 8 ? 'Super, die Artikel sitzen!' : 'Tipp: Wörter auf -ung, -heit, -keit, -ion sind immer „die“.') + '<div class="row" style="margin-top:10px"><button class="btn" type="button" id="aagain">Nochmal</button></div>'); st.querySelector('#aagain').onclick = () => artikelRun(st, shuffle(words), finish); return; }
    const w = words[i];
    st.innerHTML = '<div class="row" style="justify-content:space-between"><span class="who">Wort ' + (i + 1) + ' von ' + words.length + '</span><span class="who">Punkte: ' + score + '</span></div><div class="qbar"><i style="width:' + (i / words.length * 100) + '%"></i></div><div class="iq" style="text-align:center;margin:8px 0 16px">___ ' + esc(w[1]) + '</div><div class="artbtns">' + ['der','die','das'].map(a => '<button class="artbtn" type="button" data-a="' + a + '" style="--c:' + ART[a] + '">' + a + '</button>').join('') + '</div><div id="afb"></div>';
    st.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      if (st.querySelector('.artbtn.right')) return; const ok = b.dataset.a === w[0]; if (ok) score++;
      st.querySelectorAll('[data-a]').forEach(x => { if (x.dataset.a === w[0]) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
      st.querySelector('#afb').innerHTML = '<div class="fb ' + (ok ? 'ok' : 'no') + '">' + (ok ? 'Richtig: ' : 'Richtig ist: ') + esc(w[0] + ' ' + w[1]) + (w[2] !== '–' ? ', die ' + esc(w[2]) : '') + '</div>';
      setTimeout(() => { i++; ask(); }, ok ? 900 : 1800);
    });
  };
  ask();
}

/* E-Mail-Training B2 */
function renderEmail() {
  const E = T.email[0], mode = view.mailM || 'redemittel', t = tr(), li = a => '<ul class="tips">' + a.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
  const steps = E.schritte.filter(s => s.nr), stepName = nr => { const s = steps.find(x => x.nr === nr); return s.nr + '. ' + s.t; };
  $('#app').innerHTML = band('#pruefung-b2', 'Prüfungstraining B2', 'E-Mail: ' + esc(E.titel), esc(E.info), 'var(--terra)') +
    '<section class="wrap">' + coach('tablet', 'Eine gute Antwort hat <b>fünf Schritte</b>: entschuldigen, Problem nennen, begründen, Lösung vorschlagen und etwas anbieten.') +
    '<div class="panel">' + modePick([['redemittel','Redemittel','Sätze und Satzanfänge','var(--blue)','☰'],['muster','Muster-E&#8209;Mail','Alle Schritte im Beispiel','#18864b','✉'],['quiz','Zuordnen','Welcher Schritt ist das?','#7a4fc4','?'],['schreiben','Schreiben','Selbst eine Antwort schreiben','var(--terra)','✎']], mode) +
    '<div class="stage" id="stage"></div></div></section>';
  $$('[data-mode]').forEach(b => b.onclick = () => { view.mailM = b.dataset.mode; renderEmail(); });
  const st = $('#stage');
  if (mode === 'redemittel') {
    st.innerHTML = '<p class="note">Die Lücken (…) ergänzen Sie passend zur Situation. Tippen Sie auf einen Schritt, um ihn zu öffnen oder zu schließen.</p>' +
      E.schritte.map(s => '<details class="mstep"' + (s.nr ? ' open' : '') + '><summary>' + (s.nr ? '<span class="lvl">' + s.nr + '</span>' : '') + '<b>' + esc(s.t) + '</b></summary>' +
        (s.ganz.length ? '<h4>Ganze Sätze</h4>' + li(s.ganz) : '') + (s.teil.length ? (s.nr ? '<h4>Teilsätze zum Ergänzen</h4>' : '') + li(s.teil) : '') +
        (s.gruende ? '<h4>Mögliche Gründe</h4><div class="aufbau">' + s.gruende.map(g => '<div class="arow"><div><b>' + esc(g[0]) + '</b></div><p>' + esc(g[1]) + '</p></div>').join('') + '</div>' : '') + '</details>').join('') +
      '<h3 class="subhead">Tipps von Mona</h3>' + li(E.tipps);
  } else if (mode === 'muster') {
    st.innerHTML = '<p class="note">Die Nummern zeigen den Schritt. Beim Schreiben lassen Sie sie natürlich weg.</p><div class="doc mmail">' + E.muster.map(m => '<div class="mrow">' + (m[0] ? '<span class="lvl">' + m[0] + '</span>' : '<span></span>') + '<div>' + (m[0] ? '<small>' + esc(steps.find(s => s.nr === m[0]).t) + '</small>' : '') + '<p>' + esc(m[1]).replace(/\n/g, '<br>') + '</p></div></div>').join('') + '</div><div class="row" style="margin-top:10px">' + sayBtn('id="msay"') + '</div>';
    st.querySelector('#msay').onclick = e => speak(E.say, e.currentTarget);
  } else if (mode === 'quiz') {
    const qs = shuffle(steps.flatMap(s => shuffle(E.quiz.filter(q => q[0] === s.nr)).slice(0, 2))).map(q => ({q: '„' + q[1] + '“', o: [stepName(q[0])].concat(shuffle(steps.filter(s => s.nr !== q[0])).slice(0, 3).map(s => stepName(s.nr))), say: q[1]}));
    quizRun(st, qs, {again: renderEmail, onEnd: s => { const best = t.mailQ || 0; if (s > best) { addXP((s - best) * 2); t.mailQ = s; save(); } return t.mailQ || 0; }});
  } else {
    const k = view.mailA || 0, A = E.aufgaben[k], key = 'mail-' + E.id + '-' + k;
    st.innerHTML = '<div class="hubbar"><span class="lbl">Situation</span>' + seg('Situation', E.aufgaben.map((a, i) => [String(i), esc(a.titel)]), String(k)) + '</div><p><b>' + esc(A.rolle) + '</b> Lesen Sie die E-Mail und schreiben Sie eine Antwort. Den Grund, die Lösung und das Angebot können Sie frei erfinden.</p>' + paras(A.text) +
      '<h3 class="subhead">Ihre Antwort</h3><ol class="tips">' + steps.map(s => '<li>' + esc(s.t) + '</li>').join('') + '</ol><details class="voicehelp"><summary>Redemittel anzeigen</summary>' + steps.map(s => '<h4>' + esc(s.nr + '. ' + s.t) + '</h4>' + li(s.teil)).join('') + '</details>' +
      '<textarea id="wtext" aria-label="Ihre Antwort" style="min-height:260px;margin-top:10px" placeholder="Sehr geehrte …"></textarea><div class="row" style="justify-content:space-between"><span class="note" id="wc"></span><span class="note">Ihr Text bleibt auf diesem Gerät gespeichert.</span></div>' +
      '<h3 class="subhead">Selbst prüfen</h3><div class="checks">' + E.check.map(c => '<label><input type="checkbox"> ' + esc(c) + '</label>').join('') + '</div><div class="row stretch" style="margin-top:10px"><button class="btn soft" type="button" id="muster">Musterlösung zeigen</button><button class="btn" type="button" id="wdone">' + (t.mail && t.mail[E.id] ? 'Übung erledigt ✓' : 'Übung erledigt') + '</button></div><div class="out" id="mout" hidden></div><p class="note">Die Website korrigiert Texte nicht automatisch. Vergleichen Sie mit der Musterlösung oder zeigen Sie Ihren Text Ihrer Lehrkraft.</p>';
    st.querySelectorAll('[data-seg]').forEach(b => b.onclick = () => { view.mailA = +b.dataset.seg; renderEmail(); });
    const ta = $('#wtext'), wc = $('#wc'), count = () => { const w = (ta.value.match(/[A-Za-zÄÖÜäöüß0-9]+/g) || []).length; wc.textContent = w + ' Wörter (Ziel: ca. ' + E.woerter + ')'; wc.style.color = w >= E.woerter ? 'var(--ok)' : ''; };
    ta.value = drafts[key] || ''; count(); ta.oninput = () => { count(); saveDraft(key, ta.value); };
    $('#muster').onclick = () => { const o = $('#mout'); o.hidden = !o.hidden; o.textContent = A.muster; $('#muster').textContent = o.hidden ? 'Musterlösung zeigen' : 'Musterlösung ausblenden'; };
    $('#wdone').onclick = () => { t.mail = t.mail || {}; if (t.mail[E.id]) return; t.mail[E.id] = true; addXP(15); save(); $('#wdone').textContent = 'Übung erledigt ✓'; toast('clap', 'E-Mail geschafft!', '+15 XP'); };
  }
  syncTTS();
}

/* Prüfungsvorbereitung (Reihenfolge und Aufgabenformate wie im Deutsch-Test für den Beruf) */
const itemCount = m => m.typ === 'zuordnen' ? m.items.length : (m.typ === 'lesen' || m.typ === 'hoeren') ? m.bloecke.reduce((s, b) => s + b.fragen.length, 0) : m.typ === 'notiz' ? 1 + m.felder.length : m.typ === 'luecke' ? (m.luecken || m.antworten).length : m.typ === 'schreiben' ? (m.fragen || []).length + 1 : 0;
const itemRange = m => { const c = itemCount(m); return !m.nr ? '' : c > 1 ? 'Aufgaben ' + m.nr + '–' + (m.nr + c - 1) : 'Aufgabe ' + m.nr; };
const modTitle = m => m.sub + (m.teil ? ' ' + m.teil : '');
function renderPruefung(lv) {
  const E = T.pruefung[lv];
  const grp = m => (m.sub === 'Sprachbausteine' || m.sub === 'Schreiben') ? 'Sprachbausteine und Schreiben' : m.sub === 'Sprechen' ? 'Sprechen (zu zweit)' : m.sub;
  let last = '', cards = '';
  E.module.forEach((m, i) => {
    const g = grp(m);
    if (g !== last) { const row = E.aufbau.find(r => r[0] === g); cards += (last ? '</div>' : '') + '<h3 class="subhead">' + esc(g) + (row ? ' <span class="note">' + esc(row[2]) + '</span>' : '') + '</h3><div class="grid">'; last = g; }
    cards += '<a class="card" href="#pruefung-' + lv + '-' + (i + 1) + '"><span class="num">' + (i + 1) + '</span><h3>' + esc(modTitle(m)) + '</h3><p>' + esc(m.ziel) + (itemRange(m) ? ' · ' + itemRange(m) : '') + '</p><div class="dots"><span class="dot ' + (prDone(lv, i) ? 'on' : '') + '">' + (prDone(lv, i) ? 'Geschafft' : 'Offen') + '</span></div></a>';
  });
  cards += '</div>';
  $('#app').innerHTML = band('#training', 'Training', 'Prüfungstraining ' + lv.toUpperCase(), esc(E.name), 'var(--terra)') +
    '<section class="wrap">' + coachScene('cert', 'Mona mit einem Zertifikat', esc(E.info)) +
    '<div class="panel"><h3>Ablauf der Prüfung</h3><div class="aufbau">' + E.aufbau.map(r => '<div class="arow"><div><b>' + esc(r[0]) + '</b><span class="note">' + esc(r[2]) + '</span></div><p>' + esc(r[1]) + '</p></div>').join('') + '</div>' +
    '<p class="note" style="margin-top:10px">' + esc(E.regeln) + '</p><p class="note">Ablauf und Aufgabenformate nach dem telc-Modelltest. Verbindliche Informationen erhalten Sie bei telc und bei Ihrem Kursträger.</p></div>' +
    '<div class="panel"><h3>Tipps von Mona</h3><ul class="tips">' + E.tipps.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
    (lv === 'b2' ? '<h2 style="margin:18px 0 10px">E-Mail</h2><div class="grid"><a class="card cafe" href="#email-b2"><span class="num">✉</span><h3>' + esc(T.email[0].titel) + '</h3><p>Redemittel, Muster-E-Mail, Zuordnen und Schreiben</p><div class="dots"><span class="dot ' + (tr().mail && tr().mail[T.email[0].id] ? 'on' : '') + '">' + (tr().mail && tr().mail[T.email[0].id] ? 'Geschafft' : 'Offen') + '</span></div></a></div>' : '') +
    '<h2 style="margin:18px 0 4px">Übungen in Prüfungsreihenfolge</h2>' + cards +
    '<p class="note" style="margin-top:16px">Alle Übungen sind eigene Aufgaben im Stil der Prüfung, keine Original-Prüfungsaufgaben.</p></section>';
}
function prSave(lv, i, pct) {
  const t = tr(), was = prDone(lv, i), old = t.pr[lv][i];
  if (pct === true) t.pr[lv][i] = true; else if (!(old === true || old >= pct)) t.pr[lv][i] = pct;
  if (!was && prDone(lv, i)) { addXP(15); toast('clap', 'Übung geschafft!', '+15 XP'); }
  save();
}
const ABC = 'abcdefghij';
function qHTML(f, id, num) {
  return '<div class="q" data-q="' + id + '"><div class="qt"><span class="qn">' + num + '</span> ' + esc(f.q) + '</div><div class="opts' + (f.o ? '' : ' rf') + '">' + (f.o ? f.o.map((o, k) => '<button class="opt" type="button" data-v="' + k + '"><b>' + ABC[k] + '</b> ' + esc(o) + '</button>').join('') : '<button class="opt" type="button" data-v="1">richtig</button><button class="opt" type="button" data-v="0">falsch</button>') + '</div><div class="fb"></div></div>';
}
function bindQ(qe, f, cb) {
  const right = f.o ? f.a : (f.rf ? 1 : 0); let done = false;
  qe.querySelectorAll('[data-v]').forEach(b => b.onclick = () => {
    if (done) return; done = true; const ok = +b.dataset.v === right;
    qe.querySelectorAll('[data-v]').forEach(x => { if (+x.dataset.v === right) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
    const fb = qe.querySelector('.fb'); fb.className = 'fb ' + (ok ? 'ok' : 'no'); fb.textContent = ok ? 'Richtig!' : 'Leider nicht.'; cb(ok);
  });
}
/* Hörtexte: Dialogzeilen mit „A:“ / „B:“ werden mit zwei Stimmen (oder zwei Tonhöhen) gelesen */
function speakParts(parts, btn, v) {
  if (stopAll(btn)) return;
  if (playClip(audioKey(v, parts), btn, () => speakParts(parts, btn, v))) return;
  if (!voice) return;
  const lines = Array.isArray(parts) ? parts : [parts], v2 = voiceList.find(x => x !== voice);
  speakingBtn = btn; btn.dataset.label = btn.textContent; btn.textContent = 'Stopp';
  lines.forEach((l, k) => {
    const isB = /^B:\s*/.test(l), u = new SpeechSynthesisUtterance(l.replace(/^[AB]:\s*/, ''));
    u.voice = isB && v2 ? v2 : voice; u.lang = u.voice.lang; u.rate = 0.92; if (isB && !v2) u.pitch = 0.7;
    if (k === lines.length - 1) u.onend = u.onerror = () => { if (speakingBtn === btn) resetSpeak(); };
    speechSynthesis.speak(u);
  });
}
const audioHTML = (id, max) => '<div class="row"><button class="btn tts" type="button" data-au="' + id + '">' + (max === 1 ? 'Anhören (einmal)' : 'Anhören (zweimal)') + '</button><button class="btn soft notts" type="button" data-tr="' + id + '">Transkript</button></div><div class="out" data-tro="' + id + '" hidden></div>';
function bindAudio(root, id, parts, max, v) {
  const b = root.querySelector('[data-au="' + id + '"]'), tb = root.querySelector('[data-tr="' + id + '"]'), out = root.querySelector('[data-tro="' + id + '"]');
  const st = {plays: 0, open: false};
  b.onclick = () => {
    if (b.textContent === 'Stopp') return speakParts(parts, b, v);
    if (!st.open && st.plays >= max) return;
    if (!st.open) st.plays++;
    b.textContent = st.open ? 'Nochmal anhören' : st.plays >= max ? 'Gehört' : 'Anhören (noch einmal)';
    speakParts(parts, b, v);
  };
  tb.onclick = () => { out.hidden = !out.hidden; out.textContent = (Array.isArray(parts) ? parts : [parts]).join('\n'); };
  return () => { st.open = true; if (b.textContent !== 'Stopp') b.textContent = 'Nochmal anhören'; else b.dataset.label = 'Nochmal anhören'; tb.classList.remove('notts'); tb.hidden = false; };
}
const resultBox = (s, n) => '<div class="result"><b>' + s + ' von ' + n + ' richtig</b> · ' + (s / n >= .6 ? 'Gut! Ab 60 % ist der Teil bestanden.' : 'Unter 60 %. Schauen Sie sich die Lösungen noch einmal genau an.') + '</div>';
function renderModul(lv, n) {
  const E = T.pruefung[lv], m = E.module[n - 1]; if (!m) return renderPruefung(lv);
  const i = n - 1, total = E.module.length, dk = lv + '-' + i, maxPlays = m.plays || 1;
  const nav = '<div class="row stretch" style="margin-top:16px">' + (n > 1 ? '<a class="btn soft" href="#pruefung-' + lv + '-' + (n - 1) + '">← ' + esc(modTitle(E.module[n - 2])) + '</a>' : '') + (n < total ? '<a class="btn navy" href="#pruefung-' + lv + '-' + (n + 1) + '">' + esc(modTitle(E.module[n])) + ' →</a>' : '<a class="btn navy" href="#pruefung-' + lv + '">Zur Übersicht</a>') + '</div>';
  const voicePanel = '<div class="panel notts"><p class="fb no" style="margin:0">Die Hörtexte können gerade nicht abgespielt werden (zum Beispiel offline beim ersten Besuch). Lesen Sie die Texte stattdessen im Transkript.</p></div><div class="panel tts"><p class="note" style="margin:0 0 4px">Die Hörtexte sind mit zwei Computerstimmen aufgenommen (Kerstin und Thorsten). In der Prüfung hören Sie Aufnahmen mit echten Sprecherinnen und Sprechern. Wie in der Prüfung können Sie jeden Text nur ' + (maxPlays === 1 ? 'einmal' : 'zweimal') + ' hören; nach dem Lösen ist er wieder frei.</p></div>';
  let num = m.nr || 0, body = '';
  const nextNum = () => num++;
  if (m.typ === 'lesen') body = m.bloecke.map((b, k) => '<div class="panel">' + (b.titel ? '<h3>' + esc(b.titel) + '</h3>' : '') + paras(b.text) + '<div style="margin-top:10px">' + b.fragen.map((f, j) => qHTML(f, k + '-' + j, nextNum())).join('') + '</div></div>').join('') + '<div id="res"></div>';
  else if (m.typ === 'hoeren') body = voicePanel + m.bloecke.map((b, k) => '<div class="panel"><h3>' + esc(b.titel) + '</h3>' + audioHTML(k, maxPlays) + (b.beispiel ? '<div class="q ex"><div class="qt">' + esc(b.beispiel.q) + '</div><div class="opts">' + b.beispiel.o.map((o, j) => '<div class="opt' + (j === b.beispiel.a ? ' right' : '') + '"><b>' + ABC[j] + '</b> ' + esc(o) + '</div>').join('') + '</div></div>' : '') + b.fragen.map((f, j) => qHTML(f, k + '-' + j, nextNum())).join('') + '</div>').join('') + '<div id="res"></div>';
  else if (m.typ === 'zuordnen') {
    const opts = m.texte.map(t => t[0]).concat(m.x ? ['x'] : []), sel = k => '<select data-z="' + k + '" aria-label="Lösung für Aufgabe ' + (m.nr + k) + '"><option value="">– wählen –</option>' + opts.map(o => '<option value="' + o + '">' + o + '</option>').join('') + '</select>';
    const texts = '<div class="panel"><h3>' + (m.audioItems ? 'Sätze' : 'Texte') + ' a–' + m.texte[m.texte.length - 1][0] + '</h3>' + m.texte.map(t => '<div class="doc ad"><span class="lvl">' + t[0] + '</span><p>' + esc(t[1]) + '</p></div>').join('') + '</div>';
    const items = m.items.map((p, k) => '<div class="q"><div class="qt"><span class="qn">' + (m.nr + k) + '</span> ' + (m.audioItems ? 'Person ' + (k + 1) : esc(p)) + '</div>' + (m.audioItems ? audioHTML('i' + k, maxPlays) : '') + sel(k) + '<div class="fb"></div></div>').join('');
    body = (m.audioItems ? voicePanel : '') + texts + (m.beispiel ? '<div class="panel"><h3>Beispiel</h3>' + audioHTML('bsp', 9) + '<p class="note">Lösung: ' + m.beispiel.k + '</p></div>' : '') + '<div class="panel"><h3>' + (m.audioItems ? 'Welcher Satz passt?' : 'Welcher Text passt?') + '</h3>' + items + '<div class="row stretch"><button class="btn" type="button" id="zcheck">Prüfen</button></div><div id="res"></div></div>';
  }
  else if (m.typ === 'notiz') body = voicePanel + '<div class="panel">' + audioHTML('n', maxPlays) + '<div class="q"><div class="qt"><span class="qn">' + m.nr + '</span> ' + esc(m.grund.q) + '</div><div class="opts">' + m.grund.o.map((o, k) => '<button class="opt" type="button" data-v="' + k + '"><b>' + ABC[k] + '</b> ' + esc(o) + '</button>').join('') + '</div><div class="fb"></div></div></div>' +
    '<div class="panel"><h3>Telefonnotiz</h3>' + m.felder.map((f, k) => '<label class="field"><span><span class="qn">' + (m.nr + 1 + k) + '</span> ' + esc(f[0]) + '</span>' + (k === m.felder.length - 1 || /Informationen/.test(f[0]) ? '<textarea data-f="' + k + '" style="min-height:80px"></textarea>' : '<input type="text" data-f="' + k + '" autocomplete="off">') + '<small class="sol" hidden></small></label>').join('') + '<div class="row stretch"><button class="btn" type="button" id="ncheck">Mit Lösung vergleichen</button></div></div>';
  else if (m.typ === 'luecke') {
    const order = m.luecken ? m.luecken.map(g => shuffle(g[0].map((o, j) => [o, j]))) : null;
    const txt = esc(m.text).replace(/\{(\d)\}/g, (_, d) => { const k = +d - 1; return '<select class="gap" data-g="' + k + '" aria-label="Lücke ' + (m.nr + k) + '"><option value="">' + (m.nr + k) + '</option>' + (m.box ? m.box.map((w, j) => '<option value="' + j + '">' + ABC[j] + '</option>') : order[k].map((x, pos) => '<option value="' + x[1] + '">' + ABC[pos] + ') ' + esc(x[0]) + '</option>')).join('') + '</select>'; });
    body = (m.box ? '<div class="panel"><h3>Wörter a–' + ABC[m.box.length - 1] + '</h3><div class="wbox">' + m.box.map((w, j) => '<span><b>' + ABC[j] + '</b> ' + esc(w) + '</span>').join('') + '</div></div>' : '') + '<div class="panel"><div class="doc gaptext">' + txt.replace(/\n/g, '<br>') + '</div><div class="row stretch" style="margin-top:12px"><button class="btn" type="button" id="gcheck">Prüfen</button></div><div id="res"></div></div>';
  }
  else if (m.typ === 'schreiben') {
    const fq = (m.fragen || []).map((f, k) => qHTML(f, k, nextNum())).join(''), wnum = num;
    body = (m.text ? '<div class="panel">' + paras(m.text) + '</div>' : '') + (fq ? '<div class="panel"><h3>Aufgaben zum Text</h3>' + fq + '</div>' : '') +
      (m.themen ? '<div class="panel"><h3><span class="qn">' + wnum + '</span> Wählen Sie ein Thema</h3><div class="themen">' + m.themen.map((t, k) => '<label class="thema"><input type="radio" name="thema" value="' + k + '"' + (k === (+drafts[dk + '-t'] || 0) ? ' checked' : '') + '><span><b>' + esc(t.titel) + '</b>' + esc(t.text) + '</span></label>').join('') + '</div></div>' : '') +
      '<div class="panel"><h3>' + (m.themen ? 'Schreibaufgabe' : '<span class="qn">' + wnum + '</span> Schreibaufgabe') + '</h3><p>' + esc(m.aufgabe) + '</p><ul class="tips">' + m.punkte.map(p => '<li>' + esc(p) + '</li>').join('') + '</ul><details class="voicehelp"><summary>Redemittel anzeigen</summary><ul class="tips">' + m.redemittel.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul></details>' +
      '<textarea id="wtext" style="min-height:220px;margin-top:10px" placeholder="Schreiben Sie hier Ihren Text …"></textarea><div class="row" style="justify-content:space-between"><span class="note" id="wc"></span><span class="note">Ihr Text bleibt auf diesem Gerät gespeichert.</span></div></div>' +
      '<div class="panel"><h3>Selbst prüfen</h3><div class="checks">' + m.check.map(c => '<label><input type="checkbox"> ' + esc(c) + '</label>').join('') + '</div><div class="row stretch" style="margin-top:10px"><button class="btn soft" type="button" id="muster">Musterlösung zeigen</button><button class="btn" type="button" id="wdone">Übung erledigt</button></div><div class="out" id="mout" hidden></div><p class="note">Die Website korrigiert Texte nicht automatisch. Vergleichen Sie mit der Musterlösung oder zeigen Sie Ihren Text Ihrer Lehrkraft.</p></div>';
  }
  else if (m.typ === 'sprechen') body = m.teile.map((t, k) => '<div class="panel"><h3>' + esc(t.titel) + '</h3><p class="note">' + esc(t.info) + '</p><div class="row"><button class="btn" type="button" data-draw="' + k + '">' + (t.ziehen > 1 ? 'Zwei Themen ziehen' : 'Karte ziehen') + '</button>' + timerBtn(t.zeit, 'Timer ' + fmt(t.zeit)) + '</div><div id="sc' + k + '"></div>' + (t.alle ? '<details class="voicehelp"><summary>Alle ' + t.karten.length + ' Themen ansehen</summary><ol class="tips">' + t.karten.map(c => '<li><b>' + esc(c[0]) + ':</b> ' + esc(c[1]) + '</li>').join('') + '</ol></details>' : '') + '<details class="voicehelp"><summary>Redemittel</summary><ul class="tips">' + t.redemittel.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul></details></div>').join('') + '<div class="row stretch"><button class="btn" type="button" id="sdone">' + (prDone(lv, i) ? 'Erledigt ✓' : 'Alle Teile geübt') + '</button></div>';

  $('#app').innerHTML = band('#pruefung-' + lv, 'Prüfungstraining ' + lv.toUpperCase(), esc(modTitle(m)), esc(m.ziel) + (itemRange(m) ? ' · ' + itemRange(m) : '') + ' · Übung ' + n + ' von ' + total, 'var(--terra)') + '<section class="wrap" style="padding-top:14px"><div class="panel instr"><p>' + esc(m.hinweis) + '</p></div>' + body + nav + '</section>';
  const app = $('#app'), res = () => app.querySelector('#res');
  if (m.typ === 'hoeren' || m.typ === 'notiz' || m.audioItems) bindVoiceHelp();
  const finishQs = (all, onAll) => { let s = 0, c = 0; return ok => { c++; if (ok) s++; if (c === all) onAll(s); }; };
  if (m.typ === 'lesen') { const all = itemCount(m), cb = finishQs(all, s => { res().innerHTML = resultBox(s, all); prSave(lv, i, Math.round(s / all * 100)); }); m.bloecke.forEach((b, k) => b.fragen.forEach((f, j) => bindQ(app.querySelector('[data-q="' + k + '-' + j + '"]'), f, cb))); }
  if (m.typ === 'hoeren') {
    const all = itemCount(m), cb = finishQs(all, s => { res().innerHTML = resultBox(s, all); prSave(lv, i, Math.round(s / all * 100)); });
    m.bloecke.forEach((b, k) => { const unlock = bindAudio(app, k, b.audio, maxPlays, b.v); let left = b.fragen.length; b.fragen.forEach((f, j) => bindQ(app.querySelector('[data-q="' + k + '-' + j + '"]'), f, ok => { if (--left === 0) unlock(); cb(ok); })); });
  }
  if (m.typ === 'zuordnen') {
    const unlocks = m.audioItems ? m.items.map((a, k) => bindAudio(app, 'i' + k, a, maxPlays, (m.iv || [])[k])) : [];
    if (m.beispiel) bindAudio(app, 'bsp', m.beispiel.audio, 9, m.beispiel.v)();
    $('#zcheck').onclick = () => {
      let s = 0; app.querySelectorAll('[data-z]').forEach(sel => { const k = +sel.dataset.z, ok = sel.value === m.loesung[k]; if (ok) s++; const fb = sel.nextElementSibling; fb.className = 'fb ' + (ok ? 'ok' : 'no'); fb.textContent = ok ? 'Richtig!' : 'Richtig ist: ' + m.loesung[k]; });
      unlocks.forEach(u => u()); res().innerHTML = resultBox(s, m.loesung.length); prSave(lv, i, Math.round(s / m.loesung.length * 100));
    };
  }
  if (m.typ === 'notiz') {
    const unlock = bindAudio(app, 'n', m.audio, maxPlays, m.v);
    bindQ(app.querySelector('.q'), m.grund, () => {});
    app.querySelectorAll('[data-f]').forEach(inp => { inp.value = drafts[dk + '-' + inp.dataset.f] || ''; inp.oninput = () => saveDraft(dk + '-' + inp.dataset.f, inp.value); });
    $('#ncheck').onclick = () => { app.querySelectorAll('.sol').forEach((s, k) => { s.hidden = false; s.textContent = 'Lösung: ' + m.felder[k][1]; }); unlock(); prSave(lv, i, true); };
  }
  if (m.typ === 'luecke') $('#gcheck').onclick = () => {
    const ans = k => m.luecken ? m.luecken[k][1] : m.antworten[k], label = k => m.box ? ABC[ans(k)] + ' (' + m.box[ans(k)] + ')' : m.luecken[k][0][ans(k)];
    let s = 0; const wrong = [];
    app.querySelectorAll('[data-g]').forEach(sel => { const k = +sel.dataset.g, ok = sel.value !== '' && +sel.value === ans(k); if (ok) s++; else wrong.push((m.nr + k) + ': ' + label(k)); sel.classList.toggle('ok', ok); sel.classList.toggle('no', !ok); });
    res().innerHTML = resultBox(s, itemCount(m)) + (wrong.length ? '<p class="note">Richtig wäre: ' + esc(wrong.join(' · ')) + '</p>' : ''); prSave(lv, i, Math.round(s / itemCount(m) * 100));
  };
  if (m.typ === 'schreiben') {
    (m.fragen || []).forEach((f, k) => bindQ(app.querySelector('[data-q="' + k + '"]'), f, () => {}));
    const th = () => { const r = app.querySelector('input[name=thema]:checked'); return r ? +r.value : 0; }, key = () => dk + (m.themen ? '-' + th() : '');
    const ta = $('#wtext'), wc = $('#wc'), count = () => { const w = (ta.value.match(/[A-Za-zÄÖÜäöüß0-9]+/g) || []).length; wc.textContent = w + ' Wörter (Ziel: ca. ' + m.woerter + ')'; wc.style.color = w >= m.woerter ? 'var(--ok)' : ''; };
    ta.value = drafts[key()] || ''; count(); ta.oninput = () => { count(); saveDraft(key(), ta.value); };
    app.querySelectorAll('input[name=thema]').forEach(r => r.onchange = () => { saveDraft(dk + '-t', r.value); ta.value = drafts[key()] || ''; count(); $('#mout').hidden = true; $('#muster').textContent = 'Musterlösung zeigen'; });
    $('#muster').onclick = () => { const o = $('#mout'); o.hidden = !o.hidden; o.textContent = m.themen ? m.themen[th()].muster : m.muster; $('#muster').textContent = o.hidden ? 'Musterlösung zeigen' : 'Musterlösung ausblenden'; };
    $('#wdone').onclick = () => prSave(lv, i, true);
  }
  if (m.typ === 'sprechen') {
    app.querySelectorAll('[data-draw]').forEach(b => b.onclick = () => {
      const t = m.teile[+b.dataset.draw], out = $('#sc' + b.dataset.draw), pick = shuffle(t.karten).slice(0, t.ziehen || 1);
      out.innerHTML = pick.map((c, j) => '<div class="result"><div class="who">' + (pick.length > 1 ? 'Thema ' + (j + 1) + ': ' : '') + esc(c[0]) + '</div><div class="iq" style="font-size:19px">' + esc(c[1]).split('  ·  ').join('<br>') + '</div><div class="row" style="margin-top:8px">' + sayBtn('data-sk="' + j + '"') + '</div></div>').join('');
      out.querySelectorAll('[data-sk]').forEach(sb => sb.onclick = () => { const c = pick[+sb.dataset.sk]; speak(c[1].replace(/\s+·\s+/g, '. '), sb); }); syncTTS();
    });
    bindTimers(app); $('#sdone').onclick = () => { prSave(lv, i, true); $('#sdone').textContent = 'Erledigt ✓'; };
  }
  syncTTS();
}

/* ---------- Sicherungscode (Fortschritt auf ein anderes Gerät übertragen) ---------- */
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function encodeProgress() {
  const bits = [], put = (v, n) => { for (let k = n - 1; k >= 0; k--) bits.push((v >> k) & 1); };
  put(2, 4); put(Math.min(P.xp, 65535), 16);
  for (let n = 1; n <= 18; n++) {
    const c = P.ch[n] || {}, g = P.games[n] || {};
    put(Math.min(c.lesen || 0, 4), 3); put(c.interview ? 1 : 0, 1); put(c.rolle ? 1 : 0, 1);
    put(Math.min(g.quiz || 0, 5), 3); put(g.match ? 1 : 0, 1);
    put((g.saetze || []).reduce((m, i) => m | (1 << i), 0) & 7, 3);
  }
  'abcdef'.split('').forEach(id => put(P.cafe[id] ? 1 : 0, 1));
  const t = tr(); put(Math.min(t.nvv.B1, 10), 4); put(Math.min(15, Math.round(t.nvv.B2 / 2)), 4);
  for (let k = 0; k < 16; k++) ['b1', 'b2'].forEach(l => put(T.ws[k] && t.ws[T.ws[k].id + '-' + l] ? 1 : 0, 1));
  ['b1', 'b2'].forEach(l => { for (let k = 0; k < 16; k++) put(prDone(l, k) ? 1 : 0, 1); });
  while (bits.length % 8) bits.push(0);
  const bytes = []; for (let i = 0; i < bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  bytes.push(bytes.reduce((a, b) => (a * 31 + b) % 256, 7));
  const all = bytes.map(b => b.toString(2).padStart(8, '0')).join('');
  let out = ''; for (let i = 0; i < all.length; i += 5) out += B32[parseInt(all.slice(i, i + 5).padEnd(5, '0'), 2)];
  return 'MONA-' + out.match(/.{1,4}/g).join('-');
}
function decodeProgress(code) {
  let t = String(code).toUpperCase().replace(/^\s*MONA/, '').replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (t.length < 50) return null;
  let all = ''; for (const ch of t) { const v = B32.indexOf(ch); if (v < 0) return null; all += v.toString(2).padStart(5, '0'); }
  const bytes = []; for (let i = 0; i + 8 <= all.length; i += 8) bytes.push(parseInt(all.slice(i, i + 8), 2));
  const ver = bytes[0] >> 4, len = ver === 2 ? 40 : 31, data = bytes.slice(0, len), sum = bytes[len];
  if (data.length < len || data.reduce((a, b) => (a * 31 + b) % 256, 7) !== sum) return null;
  const bits = data.map(b => b.toString(2).padStart(8, '0')).join(''); let pos = 0;
  const get = n => { const v = parseInt(bits.slice(pos, pos + n), 2); pos += n; return v; };
  if (get(4) !== ver || (ver !== 1 && ver !== 2)) return null;
  const R = {v:1, xp:get(16), ch:{}, cafe:{}, games:{}};
  for (let n = 1; n <= 18; n++) {
    const l = get(3), iv = get(1), ro = get(1), qz = get(3), mt = get(1), sm = get(3);
    if (l || iv || ro) R.ch[n] = {lesen:Math.min(l, 4), interview:!!iv, rolle:!!ro};
    if (qz || mt || sm) R.games[n] = {quiz:Math.min(qz, 5), match:!!mt, saetze:[0, 1, 2].filter(i => sm & (1 << i))};
  }
  'abcdef'.split('').forEach(id => { if (get(1)) R.cafe[id] = true; });
  R.tr = {nvv:{B1:0, B2:0}, ws:{}, pr:{b1:{}, b2:{}}};
  if (ver === 2) {
    R.tr.nvv.B1 = Math.min(get(4), 10); R.tr.nvv.B2 = Math.min(get(4) * 2, 30);
    for (let k = 0; k < 16; k++) ['b1', 'b2'].forEach(l => { if (get(1) && T.ws[k]) R.tr.ws[T.ws[k].id + '-' + l] = true; });
    ['b1', 'b2'].forEach(l => { for (let k = 0; k < 16; k++) if (get(1)) R.tr.pr[l][k] = true; });
  }
  return R;
}
function mergeProgress(R) {
  P.xp = Math.max(P.xp, R.xp);
  Object.entries(R.ch).forEach(([n, v]) => { const c = chp(n); c.lesen = Math.max(c.lesen, v.lesen); c.interview = c.interview || v.interview; c.rolle = c.rolle || v.rolle; });
  Object.entries(R.games).forEach(([n, v]) => { const g = gp(n); g.quiz = Math.max(g.quiz, v.quiz); g.match = g.match || v.match; v.saetze.forEach(i => { if (!g.saetze.includes(i)) g.saetze.push(i); }); });
  Object.keys(R.cafe).forEach(id => { P.cafe[id] = true; });
  const t = tr(); t.nvv.B1 = Math.max(t.nvv.B1, R.tr.nvv.B1); t.nvv.B2 = Math.max(t.nvv.B2, R.tr.nvv.B2);
  Object.keys(R.tr.ws).forEach(k => { t.ws[k] = true; });
  ['b1', 'b2'].forEach(l => Object.keys(R.tr.pr[l]).forEach(k => { if (!prDone(l, +k)) t.pr[l][k] = true; }));
  save();
}
function renderBackup() {
  const code = encodeProgress(), canShare = !!navigator.share;
  $('#app').innerHTML = '<section class="band"><div class="wrap" style="padding-bottom:18px"><a class="back" href="#start">← Alle Missionen</a><h1>Fortschritt sichern</h1><p class="themen">Ihr Fortschritt ist nur in diesem Browser gespeichert. Mit dem Sicherungscode nehmen Sie ihn auf ein anderes Gerät mit.</p></div></section>' +
    '<section class="wrap">' + coach('tablet', 'So geht’s: Code kopieren oder an sich selbst schicken, zum Beispiel per WhatsApp oder E-Mail. Auf dem neuen Gerät öffnen Sie diese Seite und fügen den Code unten ein.') +
    '<div class="panel"><h3>1. Ihr Sicherungscode</h3><p class="note">Stand jetzt: ' + P.xp + ' XP, ' + doneCount() + ' von 18 Kapiteln geschafft.</p><div class="code" id="code"></div>' +
    '<div class="row stretch" style="margin-top:12px">' + (canShare ? '<button class="btn" type="button" id="share">Code teilen</button>' : '') + '<button class="btn ' + (canShare ? 'soft' : '') + '" type="button" id="copy">Code kopieren</button></div><div class="fb" id="cfb"></div>' +
    '<p class="note">Der Code enthält nur Ihren Lernstand (Punkte und erledigte Aufgaben), keine persönlichen Daten. Er wird nicht an uns gesendet.</p></div>' +
    '<div class="panel"><h3>2. Code auf diesem Gerät laden</h3><label class="note" for="codeIn">Sicherungscode einfügen oder abtippen (Groß- und Kleinschreibung egal):</label><textarea id="codeIn" placeholder="MONA-…" style="min-height:80px;font-family:ui-monospace,Menlo,Consolas,monospace" autocapitalize="characters" autocomplete="off" spellcheck="false"></textarea>' +
    '<div class="row stretch" style="margin-top:10px"><button class="btn" type="button" id="load">Fortschritt laden</button></div><div class="fb" id="lfb"></div>' +
    '<p class="note">Beim Laden wird nichts gelöscht: Es gilt jeweils das bessere Ergebnis aus beiden Geräten.</p></div></section>';
  $('#code').textContent = code;
  const cfb = $('#cfb');
  $('#copy').onclick = () => {
    const done = () => { cfb.className = 'fb ok'; cfb.textContent = 'Code kopiert.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, () => selectCode());
    else selectCode();
  };
  function selectCode() { const r = document.createRange(); r.selectNodeContents($('#code')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); cfb.className = 'fb'; cfb.textContent = 'Code markiert – jetzt kopieren.'; }
  if (canShare) $('#share').onclick = () => navigator.share({title: 'Deutsch mit Mona – Sicherungscode', text: 'Mein Sicherungscode für Deutsch mit Mona: ' + code}).catch(() => {});
  $('#load').onclick = () => {
    const R = decodeProgress($('#codeIn').value), fb = $('#lfb');
    if (!R) { fb.className = 'fb no'; fb.textContent = 'Dieser Code ist ungültig. Bitte prüfen Sie, ob er vollständig ist.'; return; }
    mergeProgress(R); fb.className = 'fb ok'; fb.textContent = 'Geladen! Sie haben jetzt ' + P.xp + ' XP und ' + doneCount() + ' von 18 Kapiteln geschafft.';
    toast('clap', 'Fortschritt geladen!', P.xp + ' XP'); $('#code').textContent = encodeProgress();
  };
}

/* ---------- Routing ---------- */
function route() {
  clearInterval(timerI); clearInterval(quizTimer);
  if ('speechSynthesis' in window) speechSynthesis.cancel(); resetSpeak();
  const h = location.hash.slice(1); let m;
  ['#navStart','#navSpiele','#navTraining'].forEach(x => $(x).removeAttribute('aria-current'));
  if ((m = h.match(/^kapitel-(\d+)$/))) { const n = +m[1]; if (view.ch !== n) { view.ch = n; view.tab = 'lesen'; } renderChapter(n); }
  else if ((m = h.match(/^cafe-([a-f])$/))) renderCafe(m[1]);
  else if (h === 'sichern') renderBackup();
  else if (h === 'training') { $('#navTraining').setAttribute('aria-current', 'page'); renderTraining(); }
  else if (h === 'nvv') { $('#navTraining').setAttribute('aria-current', 'page'); renderNVV(); }
  else if (h === 'wortschatz') { $('#navTraining').setAttribute('aria-current', 'page'); renderWS(); }
  else if ((m = h.match(/^pruefung-(b1|b2)(?:-(\d+))?$/))) { $('#navTraining').setAttribute('aria-current', 'page'); if (m[2]) renderModul(m[1], +m[2]); else renderPruefung(m[1]); }
  else if (h === 'email-b2') { $('#navTraining').setAttribute('aria-current', 'page'); renderEmail(); }
  else if (h === 'spiele') { $('#navSpiele').setAttribute('aria-current', 'page'); renderHub(); }
  else { $('#navStart').setAttribute('aria-current', 'page'); renderStart(); }
  syncTTS(); scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
let armed = false;
$('#reset').onclick = e => {
  const b = e.currentTarget;
  if (!armed) { armed = true; b.textContent = 'Wirklich alles löschen?'; setTimeout(() => { armed = false; b.textContent = 'Fortschritt zurücksetzen'; }, 4000); return; }
  try { localStorage.removeItem(KEY); localStorage.removeItem(DKEY); } catch (err) {}
  Object.keys(drafts).forEach(k => delete drafts[k]);
  P = {v:1, xp:0, ch:{}, cafe:{}, games:{}}; armed = false; b.textContent = 'Fortschritt zurücksetzen'; save(); location.hash = '#start'; route();
};
save(); route();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  /* Wenn eine neue Version aktiv wird, die Seite einmal neu laden, damit alle Dateien zusammenpassen */
  const hadController = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(r => r.update()).catch(() => {});
}
})();
