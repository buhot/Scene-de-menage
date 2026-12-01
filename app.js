/* Scène de ménage : étapes 1 et 2 (version locale, un seul téléphone) */
(function () {
  'use strict';

  const KEY = 'scene-de-menage-v1';
  const COLORS = ['#3aa0ff', '#ff4fa3', '#2ed573', '#ffa51f', '#a55eea', '#ff6b6b', '#17c0eb', '#f7b731'];
  const AVATARS = ['🦸', '🧙', '🧚', '🦊', '🐱', '🐶', '🐼', '🐵', '🦄', '👸', '🤴', '🐰', '🐯', '🐸', '👦', '👧'];
  const TASK_EMOJIS = ['🍽️', '🧼', '🧺', '👔', '🧹', '🛒', '🍳', '🗑️', '🚿', '🧸', '🍴', '🪟', '🛏️', '🐾', '🌱', '🧽', '🚗', '📦', '🧴', '⭐'];
  const CHEERS = ['Sucré !', 'Délicieux !', 'Savoureux !', 'Divin !', 'Bravo !', 'Super !'];

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Données ---------- */
  function defaultTasks() {
    return [
      { name: 'Vaisselle', emoji: '🍽️', points: 3 },
      { name: 'Lave-vaisselle', emoji: '🧼', points: 2 },
      { name: 'Linge (lancer + étendre)', emoji: '🧺', points: 5 },
      { name: 'Repassage', emoji: '👔', points: 5 },
      { name: 'Ménage d\'une pièce', emoji: '🧹', points: 6 },
      { name: 'Courses', emoji: '🛒', points: 6 },
      { name: 'Repas préparé', emoji: '🍳', points: 5 },
      { name: 'Poubelles', emoji: '🗑️', points: 1, kids: true },
      { name: 'Salle de bain', emoji: '🚿', points: 8 },
      { name: 'Ranger sa chambre', emoji: '🧸', points: 2, kids: true },
      { name: 'Mettre la table', emoji: '🍴', points: 1, kids: true }
    ].map((t) => Object.assign({ id: uid(), kids: false }, t));
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.members) && Array.isArray(s.tasks) && Array.isArray(s.log)) return s;
    } catch (e) { /* données illisibles : on repart de zéro */ }
    return { started: false, members: [], tasks: defaultTasks(), log: [], activeId: null, sound: true };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* stockage plein ou bloqué */ }
  }

  let state = load();
  let tab = 'rank';

  /* ---------- Outils ---------- */
  function weekStart(d) {
    const x = new Date(d || Date.now());
    x.setHours(0, 0, 0, 0);
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // lundi
    return x.getTime();
  }
  function weekEnd() {
    const x = new Date(weekStart());
    x.setDate(x.getDate() + 7);
    return x.getTime();
  }
  const fmtShort = (ts) => new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const fmtDay = (ts) => new Date(ts).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtTime = (ts) => new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  const member = (id) => state.members.find((m) => m.id === id);
  const activeMember = () => member(state.activeId) || state.members[0];

  function weekScores() {
    const ws = weekStart();
    const map = {};
    state.members.forEach((m) => { map[m.id] = 0; });
    state.log.forEach((l) => { if (l.ts >= ws && l.memberId in map) map[l.memberId] += l.points; });
    return state.members.map((m) => ({ m, pts: map[m.id] })).sort((a, b) => b.pts - a.pts);
  }
  function leaderId() {
    const s = weekScores();
    if (!s.length || s[0].pts <= 0) return null;
    return s.length < 2 || s[0].pts > s[1].pts ? s[0].m.id : null;
  }
  const avatarHtml = (m, extra) =>
    `<div class="avatar" style="--c:${m ? m.color : '#bbb'}"${extra || ''}>${m ? m.avatar : '❔'}</div>`;

  /* ---------- Effets ---------- */
  let ac = null;
  function sound(points) {
    if (!state.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const notes = points >= 5 ? [523, 659, 784, 1047] : [523, 659, 784];
      notes.forEach((f, i) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        const t0 = ac.currentTime + i * 0.08;
        o.type = 'triangle';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
        o.connect(g);
        g.connect(ac.destination);
        o.start(t0);
        o.stop(t0 + 0.3);
      });
    } catch (e) { /* audio indisponible */ }
  }
  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignoré */ } }

  function fxAdd(el, ms) {
    $('#fx').appendChild(el);
    setTimeout(() => el.remove(), ms);
  }
  function burst(x, y, n) {
    for (let i = 0; i < n; i++) {
      const c = document.createElement('div');
      const ang = Math.random() * Math.PI * 2;
      const dist = 70 + Math.random() * 130;
      c.className = 'confetti';
      c.style.left = x + 'px';
      c.style.top = y + 'px';
      c.style.background = pick(COLORS.concat(['#ffe14d', '#ffffff']));
      c.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      c.style.setProperty('--dy', Math.sin(ang) * dist + 60 + 'px');
      c.style.setProperty('--rot', Math.random() * 720 - 360 + 'deg');
      fxAdd(c, 1200);
    }
  }
  function floaty(text, x, y) {
    const f = document.createElement('div');
    f.className = 'floaty';
    f.textContent = text;
    f.style.left = x + 'px';
    f.style.top = y + 'px';
    fxAdd(f, 1300);
  }
  function cheer(text) {
    const c = document.createElement('div');
    c.className = 'cheer';
    c.textContent = text;
    fxAdd(c, 1600);
  }
  function countUp(el, to) {
    const t0 = performance.now();
    const dur = 700;
    (function step(t) {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  /* ---------- Fenêtres modales ---------- */
  function openModal(inner) {
    const m = $('#modal');
    m.innerHTML = '<div class="sheet">' + inner + '</div>';
    m.classList.remove('hidden');
  }
  function closeModal() {
    const m = $('#modal');
    m.classList.add('hidden');
    m.innerHTML = '';
  }
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });

  function confirmBox(title, text, okLabel, onOk) {
    openModal(`<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p>
      <div class="actions"><button class="btn ghost small" id="c-no">Annuler</button>
      <button class="btn small" id="c-ok">${esc(okLabel)}</button></div>`);
    $('#c-no').onclick = closeModal;
    $('#c-ok').onclick = () => { closeModal(); onOk(); };
  }

  function memberModal(id) {
    const ex = id ? member(id) : null;
    let avatar = ex ? ex.avatar : AVATARS[state.members.length % AVATARS.length];
    openModal(`<h2>${ex ? 'Modifier le joueur' : 'Nouveau joueur'}</h2>
      <label class="lbl" for="f-name">Prénom</label>
      <input type="text" id="f-name" maxlength="20" placeholder="Prénom" value="${esc(ex ? ex.name : '')}">
      <label class="lbl">Avatar</label>
      <div class="emoji-pick" id="f-av">${AVATARS.map((a) => `<button type="button" data-e="${a}" class="${a === avatar ? 'sel' : ''}">${a}</button>`).join('')}</div>
      <label class="toggle"><input type="checkbox" id="f-kid" ${ex && ex.child ? 'checked' : ''}> Profil enfant (tâches adaptées)</label>
      <div class="actions"><button class="btn ghost small" id="f-cancel">Annuler</button>
      <button class="btn green small" id="f-ok">Enregistrer</button></div>`);
    $('#f-av').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      avatar = b.dataset.e;
      $$('#f-av button').forEach((x) => x.classList.toggle('sel', x === b));
    };
    $('#f-cancel').onclick = closeModal;
    $('#f-ok').onclick = () => {
      const name = $('#f-name').value.trim();
      if (!name) { $('#f-name').focus(); return; }
      const child = $('#f-kid').checked;
      if (ex) {
        ex.name = name; ex.avatar = avatar; ex.child = child;
      } else {
        const used = state.members.map((m) => m.color);
        const color = COLORS.find((c) => !used.includes(c)) || COLORS[state.members.length % COLORS.length];
        const m = { id: uid(), name, avatar, color, child };
        state.members.push(m);
        if (!state.activeId) state.activeId = m.id;
      }
      save();
      closeModal();
      render();
    };
  }

  function taskModal(id) {
    const ex = id ? state.tasks.find((t) => t.id === id) : null;
    let emoji = ex ? ex.emoji : TASK_EMOJIS[0];
    openModal(`<h2>${ex ? 'Modifier la tâche' : 'Nouvelle tâche'}</h2>
      <label class="lbl" for="t-name">Nom de la tâche</label>
      <input type="text" id="t-name" maxlength="30" placeholder="Ex. Passer l'aspirateur" value="${esc(ex ? ex.name : '')}">
      <label class="lbl">Icône</label>
      <div class="emoji-pick" id="t-em">${TASK_EMOJIS.map((a) => `<button type="button" data-e="${a}" class="${a === emoji ? 'sel' : ''}">${a}</button>`).join('')}</div>
      <label class="lbl" for="t-pts">Points</label>
      <input type="number" id="t-pts" min="1" max="99" inputmode="numeric" value="${ex ? ex.points : 3}">
      <label class="toggle"><input type="checkbox" id="t-kid" ${ex && ex.kids ? 'checked' : ''}> Tâche proposée aux enfants</label>
      <div class="actions"><button class="btn ghost small" id="t-cancel">Annuler</button>
      <button class="btn green small" id="t-ok">Enregistrer</button></div>`);
    $('#t-em').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      emoji = b.dataset.e;
      $$('#t-em button').forEach((x) => x.classList.toggle('sel', x === b));
    };
    $('#t-cancel').onclick = closeModal;
    $('#t-ok').onclick = () => {
      const name = $('#t-name').value.trim();
      let pts = parseInt($('#t-pts').value, 10);
      if (!name) { $('#t-name').focus(); return; }
      if (!pts || pts < 1) pts = 1;
      if (pts > 99) pts = 99;
      const kids = $('#t-kid').checked;
      if (ex) {
        ex.name = name; ex.emoji = emoji; ex.points = pts; ex.kids = kids;
      } else {
        state.tasks.push({ id: uid(), name, emoji, points: pts, kids });
      }
      save();
      closeModal();
      render();
    };
  }

  /* ---------- Vues ---------- */
  function membersList() {
    return state.members.map((m) => `<div class="row">${avatarHtml(m, ' style="--c:' + m.color + ';width:44px;height:44px;font-size:24px"')}
      <div class="grow">${esc(m.name)} ${m.child ? '<span class="tag">enfant</span>' : ''}</div>
      <button class="btn ghost small" data-action="edit-member" data-id="${m.id}" aria-label="Modifier">✏️</button>
      <button class="btn ghost small" data-action="del-member" data-id="${m.id}" aria-label="Supprimer">🗑️</button></div>`).join('');
  }

  function viewSetup() {
    return `<div class="screen">
      <div class="card center"><div style="font-size:56px">🎉</div><h2>Bienvenue !</h2>
        <p class="muted">Ajoutez les joueurs du foyer. Chacun gagne des points en faisant les tâches ménagères, et le meilleur de la semaine remporte un bon !</p></div>
      <div class="card"><h3>Les joueurs</h3>
        ${state.members.length ? membersList() : '<p class="muted">Aucun joueur pour l\'instant.</p>'}
        <button class="btn blue block" style="margin-top:10px" data-action="add-member">➕ Ajouter un joueur</button></div>
      ${state.members.length ? '<button class="btn green block" data-action="start">🚀 C\'est parti !</button>' : ''}
    </div>`;
  }

  function viewRank() {
    const sc = weekScores();
    const max = Math.max(1, ...sc.map((s) => s.pts));
    const daysLeft = Math.max(1, Math.ceil((weekEnd() - Date.now()) / 864e5));
    const ws = weekStart();
    const we = ws + 6 * 864e5;
    const medals = ['🥇', '🥈', '🥉'];
    let prevPts = null;
    let prevRank = 0;
    const rows = sc.map((s, i) => {
      const rank = s.pts === prevPts ? prevRank : i + 1;
      prevPts = s.pts;
      prevRank = rank;
      const first = rank === 1 && s.pts > 0;
      const pct = Math.round((s.pts / max) * 100);
      return `<div class="rank-row ${first ? 'first' : ''}" style="animation-delay:${i * 0.07}s">
        ${first ? '<div class="crown">👑</div>' : ''}
        <div class="medal">${medals[rank - 1] || rank + 'e'}</div>
        ${avatarHtml(s.m)}
        <div class="rank-info"><div class="rank-name">${esc(s.m.name)}</div>
          <div class="bar" style="--c:${s.m.color}"><i data-w="${pct}"></i></div></div>
        <div class="rank-pts"><span data-count="${s.pts}">0</span><small>points</small></div>
      </div>`;
    }).join('');
    const total = sc.reduce((a, s) => a + s.pts, 0);
    return `<div class="screen">
      <div class="banner">Semaine du ${fmtShort(ws)} au ${fmtShort(we)}
        <small>${daysLeft === 1 ? 'Dernier jour !' : 'Plus que ' + daysLeft + ' jours'}</small></div>
      ${rows}
      ${total === 0 ? `<div class="card empty"><div class="big">🧽</div><h3>La partie démarre !</h3>
        <p class="muted">Personne n'a encore marqué de points cette semaine.</p>
        <button class="btn orange" data-action="goplay">✨ Faire une tâche</button></div>` : ''}
    </div>`;
  }

  function viewPlay() {
    const me = activeMember();
    const tasks = state.tasks.filter((t) => !me.child || t.kids);
    const mine = (weekScores().find((s) => s.m.id === me.id) || { pts: 0 }).pts;
    const chips = state.members.map((m) => `<button class="chip ${m.id === me.id ? 'active' : ''}" data-action="pick" data-id="${m.id}">
      ${avatarHtml(m)}<span>${esc(m.name)}</span></button>`).join('');
    const tiles = tasks.map((t) => `<button class="tile" data-action="do" data-id="${t.id}">
      <span class="pts">+${t.points}</span><span class="em">${t.emoji}</span><span>${esc(t.name)}</span></button>`).join('');
    return `<div class="screen">
      <div class="banner">Qui joue ?</div>
      <div class="players">${chips}</div>
      <div class="card center"><div class="muted">Score de ${esc(me.name)} cette semaine</div>
        <div style="font-size:40px;font-weight:900;color:var(--pink-dark)" id="myscore">${mine}</div></div>
      ${tasks.length ? `<div class="tiles">${tiles}</div>` :
        '<div class="card empty"><p class="muted">Aucune tâche enfant. Ajoutez-en dans les Réglages.</p></div>'}
    </div>`;
  }

  function viewHistory() {
    const items = state.log.slice().sort((a, b) => b.ts - a.ts).slice(0, 150);
    if (!items.length) {
      return `<div class="screen"><div class="card empty"><div class="big">📜</div><h3>Rien pour l'instant</h3>
        <p class="muted">Les tâches réalisées apparaîtront ici.</p></div></div>`;
    }
    let lastDay = '';
    let html = '';
    items.forEach((l) => {
      const day = new Date(l.ts).toDateString();
      if (day !== lastDay) {
        html += `<div class="day-title">${fmtDay(l.ts)}</div>`;
        lastDay = day;
      }
      const m = member(l.memberId);
      html += `<div class="log-item">${avatarHtml(m, ' style="--c:' + (m ? m.color : '#bbb') + ';width:40px;height:40px;font-size:22px"')}
        <div class="log-main">${l.emoji} ${esc(l.name)}<small>${esc(m ? m.name : 'Joueur supprimé')} · ${fmtTime(l.ts)}</small></div>
        <div class="log-pts">+${l.points}</div>
        <button class="btn ghost small" data-action="undo" data-id="${l.id}" aria-label="Contester">✖</button></div>`;
    });
    return `<div class="screen"><div class="card">${html}</div>
      <p class="banner"><small>✖ = contester : la tâche est retirée des scores</small></p></div>`;
  }

  function viewSettings() {
    const tasks = state.tasks.map((t) => `<div class="row"><span style="font-size:28px">${t.emoji}</span>
      <div class="grow">${esc(t.name)} ${t.kids ? '<span class="tag">enfant</span>' : ''}</div>
      <span class="tag" style="background:#ffa51f;color:#fff">${t.points} pts</span>
      <button class="btn ghost small" data-action="edit-task" data-id="${t.id}" aria-label="Modifier">✏️</button>
      <button class="btn ghost small" data-action="del-task" data-id="${t.id}" aria-label="Supprimer">🗑️</button></div>`).join('');
    return `<div class="screen">
      <div class="card"><h3>👪 Les joueurs</h3>${membersList()}
        <button class="btn blue block" style="margin-top:10px" data-action="add-member">➕ Ajouter un joueur</button></div>
      <div class="card"><h3>🧹 Les tâches et leurs points</h3>${tasks}
        <button class="btn blue block" style="margin-top:10px" data-action="add-task">➕ Ajouter une tâche</button></div>
      <div class="card"><h3>🎛️ Options</h3>
        <div class="row"><div class="grow">Sons</div>
          <button class="btn ghost small" data-action="toggle-sound">${state.sound ? '🔊 Activés' : '🔇 Coupés'}</button></div>
        <div class="row"><div class="grow">Scores de la semaine</div>
          <button class="btn ghost small" data-action="reset-week">Remettre à zéro</button></div>
        <div class="row"><div class="grow">Toutes les données</div>
          <button class="btn ghost small" data-action="reset-all">Tout effacer</button></div></div>
      <p class="banner"><small>Scène de ménage · version de test 0.1<br>Les données restent sur ce téléphone.</small></p>
    </div>`;
  }

  /* ---------- Rendu ---------- */
  function render() {
    const started = state.started && state.members.length > 0;
    $('#tabs').style.display = started ? '' : 'none';
    $$('#tabs button').forEach((b) => b.classList.toggle('active', started && b.dataset.tab === tab));
    const views = { rank: viewRank, play: viewPlay, history: viewHistory, settings: viewSettings };
    const v = $('#view');
    v.innerHTML = started ? views[tab]() : viewSetup();
    v.scrollTop = 0;
    if (started && tab === 'rank') {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        $$('.bar > i').forEach((i) => { i.style.width = i.dataset.w + '%'; });
        $$('[data-count]').forEach((el) => countUp(el, +el.dataset.count));
      }));
    }
  }

  /* ---------- Actions ---------- */
  function doTask(taskId, el) {
    const t = state.tasks.find((x) => x.id === taskId);
    const me = activeMember();
    if (!t || !me) return;
    const before = leaderId();
    state.log.push({ id: uid(), memberId: me.id, taskId: t.id, name: t.name, emoji: t.emoji, points: t.points, ts: Date.now() });
    save();

    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    el.classList.remove('pressed');
    void el.offsetWidth;
    el.classList.add('pressed');
    floaty('+' + t.points, x, y);
    burst(x, y, 12 + t.points * 3);
    vibrate(t.points >= 5 ? [20, 40, 20] : 20);
    sound(t.points);

    const after = leaderId();
    if (after === me.id && before !== me.id) cheer('👑 En tête !');
    else if (t.points >= 5) cheer(pick(CHEERS));

    const score = $('#myscore');
    if (score) {
      const pts = (weekScores().find((s) => s.m.id === me.id) || { pts: 0 }).pts;
      score.textContent = pts;
      if (score.animate) score.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 400 });
    }
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const id = el.dataset.id;
    switch (el.dataset.action) {
      case 'start': state.started = true; save(); tab = 'rank'; render(); break;
      case 'goplay': tab = 'play'; render(); break;
      case 'pick': state.activeId = id; save(); render(); break;
      case 'do': doTask(id, el); break;
      case 'add-member': memberModal(null); break;
      case 'edit-member': memberModal(id); break;
      case 'del-member': {
        const m = member(id);
        if (!m) break;
        confirmBox('Supprimer ' + m.name + ' ?', 'Son historique de points sera aussi supprimé.', 'Supprimer', () => {
          state.members = state.members.filter((x) => x.id !== id);
          state.log = state.log.filter((l) => l.memberId !== id);
          if (state.activeId === id) state.activeId = state.members[0] ? state.members[0].id : null;
          save(); render();
        });
        break;
      }
      case 'add-task': taskModal(null); break;
      case 'edit-task': taskModal(id); break;
      case 'del-task': {
        const t = state.tasks.find((x) => x.id === id);
        if (!t) break;
        confirmBox('Supprimer « ' + t.name + ' » ?', 'Les points déjà gagnés avec cette tâche sont conservés.', 'Supprimer', () => {
          state.tasks = state.tasks.filter((x) => x.id !== id);
          save(); render();
        });
        break;
      }
      case 'undo': {
        const l = state.log.find((x) => x.id === id);
        if (!l) break;
        confirmBox('Contester cette tâche ?', l.name + ' (+' + l.points + ' pts) sera retirée des scores.', 'Retirer', () => {
          state.log = state.log.filter((x) => x.id !== id);
          save(); render();
        });
        break;
      }
      case 'toggle-sound': state.sound = !state.sound; save(); render(); break;
      case 'reset-week':
        confirmBox('Remettre la semaine à zéro ?', 'Les tâches de cette semaine seront supprimées.', 'Remettre à zéro', () => {
          const ws = weekStart();
          state.log = state.log.filter((l) => l.ts < ws);
          save(); render();
        });
        break;
      case 'reset-all':
        confirmBox('Tout effacer ?', 'Joueurs, tâches et historique seront supprimés. Impossible d\'annuler.', 'Tout effacer', () => {
          try { localStorage.removeItem(KEY); } catch (err) { /* ignoré */ }
          state = load();
          tab = 'rank';
          render();
        });
        break;
      default: break;
    }
  });

  $('#tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    tab = b.dataset.tab;
    render();
  });

  /* ---------- Démarrage ---------- */
  render();

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* ignoré */ });
    });
  }
})();
