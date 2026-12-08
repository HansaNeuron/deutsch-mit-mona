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
  return '<details class="voicehelp tts"><summary>Stimme wählen oder verbessern</summary><div class="row" style="margin:10px 0"><label class="note" for="voiceSel">Stimme</label><select id="voiceSel"></select><button class="btn soft" type="button" id="voiceTest">Probe hören</button></div><p class="note">' + esc(tip) + '</p></details>';
}
function bindVoiceHelp() {
  const sel = document.getElementById('voiceSel'); if (!sel) return; fillVoiceSelect();
  sel.onchange = () => { voice = voiceList[+sel.value] || voice; try { localStorage.setItem(VKEY, voice.name); } catch (e) {} };
  document.getElementById('voiceTest').onclick = e => speak('Hallo, ich bin Mona. So klinge ich mit dieser Stimme.', e.currentTarget);
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
let speakingBtn = null;
function speak(text, btn) {
  if (!voice) return;
  const was = speakingBtn; speechSynthesis.cancel(); resetSpeak();
  if (was === btn) return;
  const u = new SpeechSynthesisUtterance(text); u.voice = voice; u.lang = voice.lang; u.rate = 0.92;
  speakingBtn = btn; btn.dataset.label = btn.textContent; btn.textContent = 'Stopp';
  u.onend = u.onerror = () => { if (speakingBtn === btn) resetSpeak(); };
  speechSynthesis.speak(u);
}
function resetSpeak() { if (speakingBtn) { speakingBtn.textContent = speakingBtn.dataset.label || 'Vorlesen'; speakingBtn = null; } }
const sayBtn = (attr) => '<button class="btn soft tts" type="button" ' + attr + '>Vorlesen</button>';
function syncTTS() { $$('.tts').forEach(b => { b.hidden = !voice; }); }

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
    '<section class="sec" style="padding-top:0"><div class="wrap"><div class="cert"><img class="frame" src="img/scene-cert.webp?v=2" alt="Mona überreicht ein Zertifikat" loading="lazy"><div><h2>Abzeichen</h2><p class="sub">Für jedes geschaffte Kapitel gibt es ein Abzeichen. Am Ende wartet die Prüfung in Kapitel 18.</p></div></div>' +
    '<div class="badges">' + C.chapters.map(c => '<div class="badge ' + (isDone(c.n) ? 'on' : '') + '"><div class="medal">' + c.n + '</div>' + esc(c.badge) + '</div>').join('') + '</div>' +
    '<div class="panel" style="margin-top:22px"><h3>Anderes Handy oder anderer Browser?</h3><p style="margin:0 0 12px">Ihr Fortschritt ist nur auf diesem Gerät gespeichert. Mit einem Sicherungscode nehmen Sie ihn mit.</p><div class="row stretch"><a class="btn navy" href="#sichern">Fortschritt sichern oder laden</a></div></div></div></section>';
}

/* ---------- Kapitel ---------- */
const TABS = [['lesen','Lesen'],['interview','Interview'],['rolle','Rollen\u00adspiel'],['spiele','Spiele']];
const view = {ch:null, tab:'lesen'};
const coach = (img, html) => '<div class="coach"><img src="img/mona-' + img + '.webp?v=2" alt=""><div class="say">' + html + '</div></div>';
const coachScene = (img, alt, html) => '<div class="coach"><img class="sc frame" src="img/scene-' + img + '.webp?v=2" alt="' + alt + '"><div class="say">' + html + '</div></div>';

function renderChapter(n) {
  const c = C.chapters.find(x => x.n === n); if (!c) return renderStart();
  const s = chp(n), tick = {lesen: s.lesen >= 3, interview: s.interview, rolle: s.rolle, spiele: false};
  $('#app').innerHTML = '<section class="band"><div class="wrap"><a class="back" href="#start">← Alle Missionen</a><h1>' + n + ' · ' + esc(c.title) + '</h1><p class="themen">' + esc(c.themen) + '</p>' +
    '<div class="gchips">' + c.grammatik.map(g => '<span class="gchip">' + esc(g) + '</span>').join('') + '</div>' +
    '<div class="tabs" role="tablist">' + TABS.map(t => '<button class="tab" role="tab" type="button" data-tab="' + t[0] + '" aria-selected="' + (view.tab === t[0]) + '">' + t[1] + (tick[t[0]] ? ' <span class="tick">✓</span>' : '') + '</button>').join('') + '</div></div></section>' +
    '<section class="wrap" id="tabbody"></section>';
  $$('.tab').forEach(b => b.onclick = () => { view.tab = b.dataset.tab; if (window.speechSynthesis) speechSynthesis.cancel(); renderChapter(n); });
  ({lesen: tabLesen, interview: tabInterview, rolle: tabRolle, spiele: tabSpiele})[view.tab](c);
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
  const cards = c.interview.map((q, i) => '<article class="icard" id="ic' + i + '"><div class="who">Karte ' + (i + 1) + ' von 6 · ' + (i < 3 ? 'A fragt B' : 'B fragt A') + '</div><div class="iq">' + esc(q) + '</div><div class="row" style="margin-top:auto">' + timerBtn(90, '90-Sekunden-Timer starten') + '<button class="btn soft" type="button" data-f="' + i + '">Nachfrage</button>' + sayBtn('data-say="' + i + '"') + '</div><div class="note" id="fu' + i + '"></div></article>').join('');
  $('#tabbody').innerHTML = coach('tablet', 'Partnerinterview: Person A fragt bei Karte 1–3, Person B bei Karte 4–6. Wischen Sie zur nächsten Karte. Jede Antwort darf bis zu 90 Sekunden dauern.') +
    '<div class="panel"><div class="deck" id="deck" tabindex="0" aria-label="Fragekarten">' + cards + '</div><div class="row stretch"><button class="btn soft" type="button" id="prev">← Zurück</button><button class="btn soft" type="button" id="next">Weiter →</button></div><div class="row stretch" style="margin-top:10px"><button class="btn" type="button" id="idone">' + (chp(c.n).interview ? 'Interview geschafft ✓' : 'Interview geschafft') + '</button></div></div>';
  deckNav();
  $$('[data-f]').forEach(b => b.onclick = () => { $('#fu' + b.dataset.f).textContent = 'Nachfrage: ' + FOLLOW[Math.floor(Math.random() * FOLLOW.length)]; });
  $$('[data-say]').forEach(b => b.onclick = () => speak(c.interview[+b.dataset.say], b));
  bindTimers($('#tabbody'));
  $('#idone').onclick = () => { if (markDone(c.n, 'interview')) { addXP(20); toast('clap', 'Super Gespräch!', 'Interview geschafft. +20 XP'); renderChapter(c.n); } };
}
function deckNav() {
  const deck = $('#deck'); let idx = 0; const n = deck.children.length;
  const go = d => { idx = Math.max(0, Math.min(n - 1, idx + d)); deck.scrollTo({left: deck.children[idx].offsetLeft - deck.offsetLeft - 2, behavior: 'smooth'}); };
  $('#prev').onclick = () => go(-1); $('#next').onclick = () => go(1);
  deck.onkeydown = e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
  deck.onscroll = () => { idx = Math.round(deck.scrollLeft / (deck.children[0].offsetWidth + 12)); };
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

function tabSpiele(c) {
  $('#tabbody').innerHTML = coach('point', 'Spiele zum Kapitel: Drehen Sie das Glücksrad für Interviewfragen, öffnen Sie Boxen oder üben Sie Grammatik und Wortschatz.') + '<div class="panel" id="gamesRoot"></div>';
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
  ['box','Box öffnen','12 Überraschungskarten','var(--navy)','?'],
  ['quiz','Quiz','5 Fragen mit Zeit','var(--blue)','!'],
  ['match','Zuordnen','Wort und Erklärung','#7a4fc4','≡'],
  ['puzzle','Satzpuzzle','Wörter ordnen','#18864b','Aa']
];
function renderGames(root, n, game) {
  view.game = game;
  root.innerHTML = '<div class="gpick" role="group" aria-label="Spiel wählen">' + GAMEDEF.map(g => '<button class="gtile" type="button" data-game="' + g[0] + '" aria-pressed="' + (g[0] === game) + '"><span class="ico" style="background:' + g[3] + '">' + g[4] + '</span><b>' + g[1] + '</b><span>' + g[2] + '</span></button>').join('') + '</div><div class="stage" id="stage"></div>';
  root.querySelectorAll('[data-game]').forEach(b => b.onclick = () => renderGames(root, n, b.dataset.game));
  const st = root.querySelector('#stage');
  ({rad: gameRad, box: gameBox, quiz: gameQuiz, match: gameMatch, puzzle: gamePuzzle})[game](st, n);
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
      st.querySelector('#rres').innerHTML = '<div class="result"><div class="who">Feld ' + (t + 1) + (t < 6 ? ' · Interviewfrage' : ' · Sprechimpuls') + '</div><div class="iq" id="rq"></div><div class="row" style="margin-top:10px">' + timerBtn(90, 'Timer starten') + sayBtn('id="rsay"') + '</div></div>';
      st.querySelector('#rq').textContent = items[t]; bindTimers(st); syncTTS(); st.querySelector('#rsay').onclick = e => speak(items[t], e.currentTarget);
      st.querySelector('#rres').scrollIntoView({behavior: 'smooth', block: 'nearest'}); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done(); else wheel.addEventListener('transitionend', done, {once: true});
  };
  st.querySelector('#rreset').onclick = () => gameRad(st, n);
}

const boxType = t => /^Würden|^Wären/.test(t) ? 'Entweder – oder' : /^(Spielen Sie|Prüfungstraining)/.test(t) ? 'Rollenspiel' : /^Tabu:/.test(t) ? 'Tabu – Ihr Partner rät das Wort' : /^Erzählen/.test(t) ? 'Erzählen' : /^Überzeugen/.test(t) ? 'Überzeugen' : /^(Stellen Sie sich vor|Wenn Sie zaubern)/.test(t) ? 'Fantasie' : 'Sprechkarte';
function gameBox(st, n) {
  const items = shuffle(window.BOXEN && window.BOXEN[n] ? window.BOXEN[n] : speakItems(n));
  st.innerHTML = '<p class="note">12 Überraschungskarten: Entweder – oder, Rollenspiel, Tabu, Erzählen und mehr. Tippen Sie auf eine Box und lösen Sie die Aufgabe. Danach ist Ihr Partner dran.</p><div class="boxes">' + items.map((_, i) => '<button class="box" type="button" data-b="' + i + '">' + (i + 1) + '</button>').join('') + '</div><div id="bres"></div><div class="row stretch" style="margin-top:12px"><button class="btn soft" type="button" id="breset">Neu mischen</button></div>';
  st.querySelectorAll('.box').forEach(b => b.onclick = () => {
    const i = +b.dataset.b; b.classList.add('open'); b.textContent = '✓';
    st.querySelector('#bres').innerHTML = '<div class="result"><div class="who">Box ' + (i + 1) + ' · ' + boxType(items[i]) + '</div><div class="iq" id="bq"></div><div class="row" style="margin-top:10px">' + timerBtn(90, 'Timer starten') + sayBtn('id="bsay"') + '</div></div>';
    st.querySelector('#bq').textContent = items[i]; bindTimers(st); syncTTS(); st.querySelector('#bsay').onclick = e => speak(items[i], e.currentTarget);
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

/* ---------- Spiele-Seite ---------- */
function renderHub() {
  const n = view.hubCh || 1;
  $('#app').innerHTML = '<section class="band"><div class="wrap" style="padding-bottom:18px"><a class="back" href="#start">← Alle Missionen</a><h1>Spiele</h1><p class="themen">Glücksrad, Boxen, Quiz, Zuordnen und Satzpuzzle zu jedem Kapitel – ideal für den Unterricht am Beamer oder zu zweit am Handy.</p></div></section>' +
    '<section class="wrap">' + coachScene('tutor', 'Mona übt mit einer Lernenden', 'Wählen Sie ein Kapitel und ein Spiel. Glücksrad und Boxen sind für Partnerinterviews, die anderen Spiele für Grammatik und Wortschatz.') +
    '<div class="panel"><div class="hubbar"><label for="hubsel">Kapitel</label><select id="hubsel">' + C.chapters.map(c => '<option value="' + c.n + '"' + (c.n === n ? ' selected' : '') + '>' + c.n + ' · ' + esc(c.title) + '</option>').join('') + '</select></div><div id="hubGames"></div></div></section>';
  $('#hubsel').onchange = e => { view.hubCh = +e.target.value; renderGames($('#hubGames'), view.hubCh, view.game || 'rad'); syncTTS(); };
  renderGames($('#hubGames'), n, view.game || 'rad');
}

/* ---------- Sicherungscode (Fortschritt auf ein anderes Gerät übertragen) ---------- */
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function encodeProgress() {
  const bits = [], put = (v, n) => { for (let k = n - 1; k >= 0; k--) bits.push((v >> k) & 1); };
  put(1, 4); put(Math.min(P.xp, 65535), 16);
  for (let n = 1; n <= 18; n++) {
    const c = P.ch[n] || {}, g = P.games[n] || {};
    put(Math.min(c.lesen || 0, 4), 3); put(c.interview ? 1 : 0, 1); put(c.rolle ? 1 : 0, 1);
    put(Math.min(g.quiz || 0, 5), 3); put(g.match ? 1 : 0, 1);
    put((g.saetze || []).reduce((m, i) => m | (1 << i), 0) & 7, 3);
  }
  'abcdef'.split('').forEach(id => put(P.cafe[id] ? 1 : 0, 1));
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
  const data = bytes.slice(0, 31), sum = bytes[31];
  if (data.length < 31 || data.reduce((a, b) => (a * 31 + b) % 256, 7) !== sum) return null;
  const bits = data.map(b => b.toString(2).padStart(8, '0')).join(''); let pos = 0;
  const get = n => { const v = parseInt(bits.slice(pos, pos + n), 2); pos += n; return v; };
  if (get(4) !== 1) return null;
  const R = {v:1, xp:get(16), ch:{}, cafe:{}, games:{}};
  for (let n = 1; n <= 18; n++) {
    const l = get(3), iv = get(1), ro = get(1), qz = get(3), mt = get(1), sm = get(3);
    if (l || iv || ro) R.ch[n] = {lesen:Math.min(l, 4), interview:!!iv, rolle:!!ro};
    if (qz || mt || sm) R.games[n] = {quiz:Math.min(qz, 5), match:!!mt, saetze:[0, 1, 2].filter(i => sm & (1 << i))};
  }
  'abcdef'.split('').forEach(id => { if (get(1)) R.cafe[id] = true; });
  return R;
}
function mergeProgress(R) {
  P.xp = Math.max(P.xp, R.xp);
  Object.entries(R.ch).forEach(([n, v]) => { const c = chp(n); c.lesen = Math.max(c.lesen, v.lesen); c.interview = c.interview || v.interview; c.rolle = c.rolle || v.rolle; });
  Object.entries(R.games).forEach(([n, v]) => { const g = gp(n); g.quiz = Math.max(g.quiz, v.quiz); g.match = g.match || v.match; v.saetze.forEach(i => { if (!g.saetze.includes(i)) g.saetze.push(i); }); });
  Object.keys(R.cafe).forEach(id => { P.cafe[id] = true; });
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
  $('#navStart').removeAttribute('aria-current'); $('#navSpiele').removeAttribute('aria-current');
  if ((m = h.match(/^kapitel-(\d+)$/))) { const n = +m[1]; if (view.ch !== n) { view.ch = n; view.tab = 'lesen'; } renderChapter(n); }
  else if ((m = h.match(/^cafe-([a-f])$/))) renderCafe(m[1]);
  else if (h === 'sichern') renderBackup();
  else if (h === 'spiele') { $('#navSpiele').setAttribute('aria-current', 'page'); renderHub(); }
  else { $('#navStart').setAttribute('aria-current', 'page'); renderStart(); }
  syncTTS(); scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
let armed = false;
$('#reset').onclick = e => {
  const b = e.currentTarget;
  if (!armed) { armed = true; b.textContent = 'Wirklich alles löschen?'; setTimeout(() => { armed = false; b.textContent = 'Fortschritt zurücksetzen'; }, 4000); return; }
  try { localStorage.removeItem(KEY); } catch (err) {}
  P = {v:1, xp:0, ch:{}, cafe:{}, games:{}}; armed = false; b.textContent = 'Fortschritt zurücksetzen'; save(); location.hash = '#start'; route();
};
save(); route();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
})();
