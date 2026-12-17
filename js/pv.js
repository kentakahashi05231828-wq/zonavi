/* ===========================================================
   pv.js — PV（ZONAVI_PV_v6）と同じ「動きの仕組み」
   -----------------------------------------------------------
   PV の書き出し元（promotion/pv の index.html）にある時間の関数
   （seg / sp / kf / bz / mixc …）をそのまま持ち込み、サイト全体の
   動きを同じ道具で組んでいる。

     1. 時間の関数（PV と同じ）
     2. 小さな PV の再生役（Stage）… 機能カードの中の場面
     3. 文字の出し方（ぼけが晴れる / カーソルが打つ / 寄って一行になる）
     4. スクロール：出入りの判定・セクションを抜けるときの動き・
        背景の色だまり・ナビの現在地
     5. カードのホバー（傾き＋光）

   場面そのもの（6 枚のカードの中身）は js/pv-features.js にある。
   「動きを減らす」設定では、場面は代表の 1 コマで止め、文字は最初から出す。
   =========================================================== */
(function () {
  'use strict';

  var RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* =========================================================
     1. 時間の関数（PV の index.html と同じ式）
     ========================================================= */
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mx = (a, b, p) => a + (b - a) * p;
  const bz = (x1, y1, x2, y2) => p => {
    p = cl(p); let u = p;
    for (let i = 0; i < 9; i++) {
      const x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3 - p;
      const d = 3 * (1 - u) ** 2 * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2);
      if (Math.abs(d) < 1e-5) break;
      u = cl(u - x / d);
    }
    return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u ** 3;
  };
  const OUT = bz(.16, 1, .3, 1), IO = bz(.6, 0, .12, 1), IN = bz(.5, 0, .9, .5), SW_ = bz(.55, .04, .12, 1), E1 = bz(.3, 0, .1, 1), LIN = x => cl(x);
  // バネ：SwiftUI の spring(response: r, dampingFraction: z) と同じ形
  const sp = (t, r, z) => {
    if (t <= 0) return 0;
    const w = 2 * Math.PI / r, d = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t));
  };
  const seg = (t, a, b, e = LIN) => e((t - a) / (b - a));
  // キーフレーム：k（拡大率）だけは掛け算で補間する
  const kf = (t, ks) => {
    if (t <= ks[0][0]) return Object.assign({}, ks[0][1]);
    for (let i = 1; i < ks.length; i++) {
      if (t < ks[i][0]) {
        const p = seg(t, ks[i - 1][0], ks[i][0], ks[i][2] || IO), a = ks[i - 1][1], b = ks[i][1], o = {};
        for (const k in a) o[k] = k === 'k' ? a[k] * (b[k] / a[k]) ** p : mx(a[k], b[k] !== undefined ? b[k] : a[k], p);
        return o;
      }
    }
    return Object.assign({}, ks[ks.length - 1][1]);
  };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mixc = (a, b, p) => {
    a = hex(a); b = hex(b);
    return '#' + a.map((v, i) => Math.round(mx(v, b[i], cl(p))).toString(16).padStart(2, '0')).join('');
  };
  const z2 = n => String(n).padStart(2, '0');
  const BUS = '#4786E8', STA = '#E8756A', FOOD = '#F8933B', EDU = '#4A9B82', EDUL = '#75C2A8', NAVY = '#0F3541';
  const CYC = [BUS, EDU, FOOD, STA];
  // 色の変わるカーソル：4 色を順にめぐる
  const cyc = v => { const g = ((v % 4) + 4) % 4, i = g | 0; return mixc(CYC[i], CYC[(i + 1) % 4], seg(g - i, .55, 1)); };
  // 通知アイコンが揺れる
  const ring = (t, a) => { const x = t - a; return x > 0 && x < 1.1 ? Math.sin(x * 22) * 18 * Math.exp(-x * 3.4) : 0; };

  const el = (h, p) => {
    const t = document.createElement('template');
    t.innerHTML = h.trim();
    const n = t.content.firstChild;
    if (p) p.appendChild(n);
    return n;
  };
  const q = (e, s) => e.querySelector(s);
  const op = (e, o) => {
    o = cl(o);
    if (e._o === o) return;
    e._o = o;
    e.style.opacity = o;
    e.style.visibility = o <= 0.001 ? 'hidden' : 'visible';
  };
  // 同じ値なら書き換えない（毎フレーム呼ぶので）
  const txt = (e, v) => { if (e._t !== v) { e._t = v; e.textContent = v; } };
  const css = (e, k, v) => { const key = '_' + k; if (e[key] !== v) { e[key] = v; e.style[k] = v; } };

  /* =========================================================
     2. 小さな PV の再生役
     ・場面は横 340 × 縦 190 の座標で組み、1 単位 = this.U px
     ・seek(t, E) は t（ループ内の秒）と E（通算の秒）だけで絵を決める
       （PV と同じく状態を持たない。どの瞬間にも飛べる）
     ・loop: [L0, L1] … 0〜L1 を一度流したら、以後は L0〜L1 をくり返す。
       L0 の絵と L1 の絵は同じにしてあるので、継ぎ目は見えない
     ・画面に入るたびに頭から流し、画面の外では止まる
     ========================================================= */
  const stages = [];

  function Stage(root, def) {
    this.root = root;
    this.def = def;
    this.frame = el('<div class="pv-frame" aria-hidden="true"></div>', root);
    this.U = 1;
    this.E = 0;
    this.last = 0;
    this.vis = false;
    this.away = true;
    this.ctx = def.build(this.frame, this);
    this.measure();
    this.render();
  }

  Stage.prototype.measure = function () {
    this.U = this.frame.offsetWidth / 340 || 1;
  };

  Stage.prototype.time = function (E) {
    const L0 = this.def.loop[0], L1 = this.def.loop[1];
    return E < L1 ? E : L0 + ((E - L0) % (L1 - L0));
  };

  Stage.prototype.render = function () {
    const E = RM ? this.def.still : this.E;
    this.def.seek(this.time(E), E, this.ctx, this);
  };

  // 単位 → px
  Stage.prototype.px = function (u) { return u * this.U; };

  // PV の place()：要素の (ox, oy) を、枠の中心から (x, y) の位置に置く。
  // dr は PV と同じ「ゆっくり漂う」量
  Stage.prototype.place = function (e, c, dr) {
    if (dr === undefined) dr = 1;
    const U = this.U, T = RM ? 0 : this.E, ox = c.ox * U, oy = c.oy * U;
    css(e, 'transformOrigin', ox + 'px ' + oy + 'px');
    e.style.transform =
      'translate(' + ((170 + (c.x || 0)) * U + dr * 0.7 * U * Math.sin(T * .3 + 1) - ox) + 'px,' +
      ((95 + (c.y || 0)) * U + dr * 0.9 * U * Math.sin(T * .36) - oy) + 'px) ' +
      'perspective(' + (460 * U) + 'px) ' +
      'rotateX(' + ((c.rx || 0) + dr * 1.4 * Math.sin(T * .3 + .4)) + 'deg) ' +
      'rotateY(' + ((c.ry || 0) + dr * 4 * Math.sin(T * .3)) + 'deg) ' +
      'rotateZ(' + (c.rz || 0) + 'deg) scale(' + c.k + ')';
  };

  let raf = 0;
  function tick(now) {
    raf = 0;
    let any = false;
    stages.forEach(s => {
      if (!s.vis || document.hidden) { s.last = 0; return; }
      any = true;
      const dt = s.last ? Math.min(now - s.last, 100) : 0;
      s.last = now;
      s.E += dt / 1000;
      s.render();
    });
    if (any) raf = window.requestAnimationFrame(tick);
  }
  function wake() {
    if (!raf && !RM) raf = window.requestAnimationFrame(tick);
  }

  let io = null, ro = null;
  function addStage(root, def) {
    const s = new Stage(root, def);
    stages.push(s);
    if (!io && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(entries => {
        entries.forEach(en => {
          const st = stages.find(x => x.root === en.target);
          if (!st) return;
          if (en.intersectionRatio === 0 && !en.isIntersecting) {
            // 画面から完全に出た：次に入ったときは頭から
            st.away = true;
            st.vis = false;
          } else if (en.intersectionRatio >= 0.25) {
            if (st.away) { st.E = 0; st.last = 0; st.away = false; }
            st.vis = true;
            wake();
          }
        });
      }, { threshold: [0, 0.25] });
    }
    if (io) io.observe(root); else { s.vis = true; wake(); }
    if (!ro && 'ResizeObserver' in window) {
      ro = new ResizeObserver(entries => {
        entries.forEach(en => {
          const st = stages.find(x => x.frame === en.target);
          if (st) { st.measure(); st.render(); }
        });
      });
    }
    if (ro) ro.observe(s.frame);
    return s;
  }

  document.addEventListener('visibilitychange', wake);

  /* =========================================================
     3. 文字の出し方
     data-pv-text="blur"     … 左から順にぼけが晴れる（PV の text()）
     data-pv-text="type"     … 色の変わるカーソルが打つ（PV の typeTo()）
     data-pv-text="converge" … 離れていた文字が寄って一行になる（PV の最後）
     強調したい語は <span data-pv-c="#4786E8">…</span> で囲む。
     data-pv-c="loop" なら 4 色をめぐり続ける（PV の「新しい体験を。」）
     ========================================================= */
  // 行頭に来てはいけない文字（句読点・小書き・長音）は前の字とひとまとめにする
  const CLOSE = /^[、。，．,.！？!?）」』】〕〉》ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶー…・：:；;]$/;
  const OPEN = /^[（「『【〔〈《]$/;

  function tokenize(s) {
    const raw = s.match(/[A-Za-z0-9][A-Za-z0-9'’\-]*|\s+|[\s\S]/gu) || [];
    const out = [];
    raw.forEach(tok => {
      const prev = out[out.length - 1];
      if (prev && !/^\s+$/.test(prev) && CLOSE.test(tok)) out[out.length - 1] = prev + tok;
      else if (prev && OPEN.test(prev.slice(-1)) && !/^\s+$/.test(tok)) out[out.length - 1] = prev + tok;
      else out.push(tok);
    });
    return out;
  }

  function split(root) {
    const units = [];
    let accIndex = 0;
    function walk(node, acc) {
      Array.prototype.slice.call(node.childNodes).forEach(ch => {
        if (ch.nodeType === 3) {
          const frag = document.createDocumentFragment();
          tokenize(ch.nodeValue).forEach(tok => {
            if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(tok)); return; }
            const i = document.createElement('i');
            i.className = 'pv-ch';
            i.textContent = tok;
            if (acc) mark(i, acc);
            units.push(i);
            frag.appendChild(i);
          });
          ch.parentNode.replaceChild(frag, ch);
        } else if (ch.nodeType === 1) {
          if (ch.tagName === 'BR') return;
          if (ch.classList.contains('logotype') || ch.tagName === 'IMG') {
            ch.classList.add('pv-ch');
            if (acc) mark(ch, acc);
            units.push(ch);
            return;
          }
          walk(ch, ch.getAttribute('data-pv-c') || acc);
        }
      });
    }
    function mark(i, acc) {
      i.classList.add('pv-acc');
      if (acc === 'loop') i.classList.add('pv-acc--loop');
      else i.style.setProperty('--acc', acc);
      i.dataset.c = acc === 'loop' ? '' : acc;
      i._acc = accIndex++;
    }
    walk(root, null);
    // 強調語の色の流れ：PV の f = k / max(4, n) * 1.1 − t * 1.5。字ごとに少し遅れて同じ色が来る
    const accs = units.filter(u => u.classList.contains('pv-acc'));
    const n = Math.max(4, accs.length);
    accs.forEach(u => {
      const lag = (u._acc / n * 1.1) / 1.5;
      u.style.setProperty('--cd', (lag - 2.667).toFixed(3) + 's');
    });
    return units;
  }

  const texts = [];

  function prepareText(elm) {
    const kind = elm.getAttribute('data-pv-text');
    // 読み上げ用に元の文を残し、見た目の文字だけを分割する。
    // 分割するのは見た目の側だけ。読み上げ用まで分けると、見えない文字の
    // ぶんまで打ち込み・遅延が割り振られ、最初の 1 秒ほど空打ちになる
    let vis = elm;
    if (!elm.closest('[aria-hidden="true"]')) {
      const sr = document.createElement('span');
      sr.className = 'visually-hidden';
      sr.textContent = elm.textContent.replace(/\s+/g, ' ').trim();
      vis = document.createElement('span');
      vis.setAttribute('aria-hidden', 'true');
      while (elm.firstChild) vis.appendChild(elm.firstChild);
      elm.appendChild(sr);
      elm.appendChild(vis);
    }
    const units = split(vis);
    const n = units.length;
    if (kind === 'blur') {
      units.forEach((u, j) => u.style.setProperty('--d', Math.round(j / n * 500) + 'ms'));
    } else if (kind === 'converge') {
      units.forEach((u, j) => {
        u.style.setProperty('--dx', ((j - (n - 1) / 2) * 0.74).toFixed(3) + 'em');
        u.style.setProperty('--d', Math.round(Math.abs(j - n / 2) * 30) + 'ms');
      });
    }
    const t = { el: elm, kind: kind, units: units, on: false, timer: 0, run: null,
      per: parseInt(elm.getAttribute('data-pv-per'), 10) || 26, gather: null };
    texts.push(t);
    if (RM) {
      elm.classList.add('is-in', 'is-settled', 'is-done');
      return t;
    }
    elm.classList.add('is-armed');
    if (kind === 'type' && elm.hasAttribute('data-pv-gather')) t.gather = prepareGather(t);
    return t;
  }

  /* ---------------------------------------------------------
     アイコンが集まる（PV の B：「学生生活で知りたい情報を、ひとつに。」）
     白いタイルに乗ったアイコンが文のまわりにバネで出て漂い、
     打ち終わって一拍おいてから、強調語（data-pv-c）へ吸い込まれる。
     data-pv-gather="アイコン名:色 アイコン名:色 …"（PV と同じ 6 つ・同じ順）
     --------------------------------------------------------- */
  function prepareGather(t) {
    const host = t.el.parentElement;
    host.classList.add('pv-gather-host');
    const layer = el('<div class="pv-gather" aria-hidden="true"></div>', host);
    const list = t.el.getAttribute('data-pv-gather').trim().split(/\s+/).map(s => s.split(':'));
    const tiles = list.map(([ic, c]) => el(`<span class="pv-tile2" style="--c:${c}"><span class="ms">${ic}</span></span>`, layer));
    return { layer, tiles, pos: [], size: 0, target: [0, 0], acc: t.units.filter(u => u.classList.contains('pv-acc')) };
  }

  // host の中での位置（offsetParent をたどる。出現途中の transform に左右されない）
  function offIn(e, host) {
    let x = 0, y = 0;
    while (e && e !== host) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
    return [x, y];
  }

  // 置き場所を測る（再生のたびに。画面幅が変わっても追従する）
  function layoutGather(t) {
    const g = t.gather, host = g.layer.parentElement, elm = t.el, vw = window.innerWidth;
    const hw = host.offsetWidth, hl = (vw - hw) / 2;               // 見出しの箱は画面の中央にある
    const ox = elm.offsetLeft, oy = elm.offsetTop;
    const R = t.units.map(u => ({ l: ox + u.offsetLeft, t: oy + u.offsetTop, w: u.offsetWidth, h: u.offsetHeight }));
    const TL = Math.min(...R.map(r => r.l)), TR = Math.max(...R.map(r => r.l + r.w));
    const TC = (TL + TR) / 2, W = TR - TL;
    const title = host.querySelector('.section-title');
    const Y1 = title ? title.offsetTop + title.offsetHeight / 2 : oy - 20;
    const Y2 = R[0].t + R[0].h / 2;
    const LB = Math.max(...R.map(r => r.t + r.h));
    const side = Math.min(TL + hl, vw - (TR + hl)) - 12;           // 文の外側に空いている幅
    const wide = side > 150;
    const size = g.size = wide ? Math.max(40, Math.min(64, vw * 0.033)) : 36;
    const n = g.tiles.length;
    if (wide) {
      // 見出しの行の左右と、本文の行の外側。PV の配置（左上・上・右上・右下・下・左下）を横長に開いた形
      const P = [
        [TL - side * 0.58, Y1 - 4],
        [TC - W * 0.30, Y1 - 6],
        [TC + W * 0.32, Y1 + 2],
        [TR + side * 0.62, Y2 + 6],
        [TR + side * 0.26, Y1 - 8],
        [TL - side * 0.24, Y2 + 8]
      ];
      g.pos = P.slice(0, n);
    } else {
      const after = host.nextElementSibling;
      const gap = after ? Math.max(0, after.getBoundingClientRect().top - host.getBoundingClientRect().bottom) : 0;
      if (gap >= size + 16) {
        // スマホ：本文の下の余白に横一列（少し上下に振る）
        const y = LB + Math.max(size * 0.5 + 8, Math.min(gap * 0.45, 70));
        const span = Math.min(hw, vw - 24) * 0.82;
        g.pos = g.tiles.map((_, i) => [hw / 2 + span * (i / (n - 1) - 0.5), y + (i % 2 ? 1 : -1) * size * 0.18]);
      } else {
        // タブレット：下の余白が狭いので、見出しの文字の左右に 3 つずつ
        const tu = title ? Array.prototype.slice.call(title.querySelectorAll('.pv-ch')) : [];
        const tl = tu.length ? Math.min(...tu.map(u => offIn(u, host)[0])) : hw / 2 - 60;
        const tr = tu.length ? Math.max(...tu.map(u => offIn(u, host)[0] + u.offsetWidth)) : hw / 2 + 60;
        const half = Math.ceil(n / 2);
        const lo = Math.max(-hl + 10, tl - 16 - (half * size * 1.5)), ro = Math.min(hw + hl - 10, tr + 16 + (half * size * 1.5));
        g.pos = g.tiles.map((_, i) => {
          const L = i < half, j = L ? i : i - half;
          const a = L ? lo : tr + 16, b = L ? tl - 16 : ro;
          return [a + (b - a) * ((j + 0.5) / half), Y1 + (i % 2 ? 1 : -1) * size * 0.22];
        });
      }
    }
    // 吸い込まれる先：強調語の中心
    const A = g.acc.length ? g.acc : t.units;
    const ar = A.map(u => ({ x: ox + u.offsetLeft + u.offsetWidth / 2, y: oy + u.offsetTop + u.offsetHeight / 2 }));
    g.target = [ar.reduce((a, b) => a + b.x, 0) / ar.length, ar.reduce((a, b) => a + b.y, 0) / ar.length];
    g.layer.style.setProperty('--ts', size + 'px');
  }

  // s：打ち始めからの秒、T：打ち終わりの秒
  function gatherFrame(t, s, T) {
    const g = t.gather, size = g.size, [gx, gy] = g.target;
    const G0 = T + 0.3;                                             // 打ち終わって一拍（PV ではカーソルが点滅する間）
    g.tiles.forEach((tile, n) => {
      const p = sp(s - 0.05 - n * 0.09, 0.7, 0.85);                 // 出る：PV と同じバネ
      const k = seg(s, G0 + n * 0.05, G0 + 0.73, IO);               // 集まる：最後は全部同時に着く
      const a = s * 0.7 + n * 1.7, d = size * 0.087 * (1 - k);      // 漂う：小さな円を描く
      const [px, py] = g.pos[n];
      const x = mx(px, gx, k) + Math.cos(a) * d, y = mx(py, gy, k) + Math.sin(a) * d;
      const sc = mx(0.5, 1, p) * mx(1, 0.3, k);
      tile.style.opacity = (cl(p * 2) * (1 - seg(s, G0 + 0.6, G0 + 0.75))).toFixed(3);
      tile.style.transform = `translate(${(x - size / 2).toFixed(1)}px,${(y - size / 2).toFixed(1)}px) rotate(${((n % 2 ? 1 : -1) * 5 * (1 - k)).toFixed(2)}deg) scale(${sc.toFixed(3)})`;
    });
    // 着いた瞬間、強調語が小さく弾む
    const q2 = s - (G0 + 0.73);
    const bump = q2 > 0 ? 1 + 0.16 * Math.exp(-q2 * 5) * Math.sin(Math.min(q2, 1.2) * Math.PI * 2.6) : 1;
    g.acc.forEach(u => { u.style.transform = bump === 1 ? '' : `scale(${bump.toFixed(3)})`; });
    return G0 + 0.73 + 1.2;                                         // ここまで描けば終わり
  }

  function resetGather(t) {
    const g = t.gather;
    if (!g) return;
    g.tiles.forEach(x => { x.style.opacity = 0; x.style.transform = ''; });
    g.acc.forEach(u => { u.style.transform = ''; });
  }

  function playText(t) {
    // 「動きを減らす」では最初から出したまま（prepareText で is-in / is-done 済み）
    if (RM || t.on) return;
    t.on = true;
    const elm = t.el;
    window.clearTimeout(t.timer);
    elm.classList.remove('is-settled', 'is-done');
    if (t.kind === 'type') {
      typeRun(t);
    } else {
      void elm.offsetWidth;
      elm.classList.add('is-in');
    }
    t.timer = window.setTimeout(() => elm.classList.add('is-settled'), 1600 + (t.kind === 'type' ? t.units.length * t.per : 600) + (t.gather ? 1600 : 0));
  }

  function resetText(t) {
    if (RM || !t.on) return;
    t.on = false;
    window.clearTimeout(t.timer);
    if (t.run) { window.cancelAnimationFrame(t.run.raf); t.run = null; }
    t.el.classList.remove('is-in', 'is-settled', 'is-done');
    t.units.forEach(u => { u.style.opacity = ''; u.style.color = ''; });
    resetGather(t);
    // カーソルと尾も隠す（途中で戻したときに残らないように）
    if (t.el._caret) { t.el._caret.style.opacity = 0; t.el._trail.style.opacity = 0; }
  }

  // カーソルが打つ：1 字ずつ出し、打ったばかりの字ほどカーソルの色が残る
  function typeRun(t) {
    const elm = t.el, units = t.units, n = units.length, PER = t.per;
    if (!n) return;
    if (t.gather) layoutGather(t);
    let gEnd = 0;
    let caret = elm._caret, trail = elm._trail;
    if (!caret) {
      trail = elm._trail = el('<span class="pv-trail" aria-hidden="true"></span>', elm);
      caret = elm._caret = el('<span class="pv-caret" aria-hidden="true"></span>', elm);
    }
    const base = window.getComputedStyle(elm).color;
    const baseHex = toHex(base) || NAVY;
    const R = units.map(u => ({ x: u.offsetLeft, y: u.offsetTop, w: u.offsetWidth, h: u.offsetHeight }));
    const fs = parseFloat(window.getComputedStyle(elm).fontSize) || 16;
    const start = performance.now() + 120;
    elm.classList.add('is-in');
    const run = t.run = { raf: 0 };
    function frame(now) {
      const s = (now - start) / 1000;
      const k = Math.max(0, (now - start) / PER);
      const c = cyc(s * 1.9 + 0.3);
      for (let i = 0; i < n; i++) {
        const u = units[i];
        if (i < k) {
          u.style.opacity = 1;
          const to = u.dataset.c || baseHex;
          u.style.color = mixc(c, to, seg(k - i, 0, 4.5));
        } else {
          u.style.opacity = 0;
        }
      }
      // カーソルは最後に出た字の右
      const last = Math.min(n - 1, Math.floor(k));
      const r = R[Math.max(0, last)];
      const x = k < 1 ? R[0].x : r.x + r.w;
      const h = fs * 1.25;
      const y = r.y + r.h / 2 - h / 2;
      const fade = 1 - seg(k, n + 3, n + 14);
      caret.style.cssText = 'height:' + h + 'px;transform:translate(' + x + 'px,' + y + 'px);background:' + c + ';opacity:' + (s < 0 ? 0 : fade);
      // 尾：カーソルの左に、打った行のぶんだけ色の帯を引く
      let lineStart = R[0].x;
      for (let i = last; i >= 0; i--) { if (Math.abs(R[i].y - r.y) > 2) break; lineStart = R[i].x; }
      const tw = Math.min(fs * 2.6, Math.max(0, x - lineStart));
      trail.style.cssText = 'height:' + (h * 0.92) + 'px;width:' + tw + 'px;transform:translate(' + (x - tw) + 'px,' + (y + h * 0.04) + 'px);background:linear-gradient(90deg,' + c + '00,' + c + '55);opacity:' + (s < 0 ? 0 : 0.9 * (1 - seg(k, n - 2, n + 4)));
      if (t.gather) gEnd = gatherFrame(t, s, n * PER / 1000);
      if (k < n + 15 || s < gEnd) run.raf = window.requestAnimationFrame(frame);
      else {
        // 打ち終わり：字の色を CSS に返す（強調語は CSS の --acc で同じ色になる）
        units.forEach(u => { u.style.opacity = ''; u.style.color = ''; });
        if (t.gather) resetGather(t);
        elm.classList.add('is-done');
        t.run = null;
      }
    }
    run.raf = window.requestAnimationFrame(frame);
  }

  function toHex(rgb) {
    const m = rgb.match(/\d+(\.\d+)?/g);
    if (!m || m.length < 3) return null;
    return '#' + m.slice(0, 3).map(v => Math.round(+v).toString(16).padStart(2, '0')).join('');
  }

  /* =========================================================
     4. スクロール
     スナップで 1 画面ずつ送る構成なので、IntersectionObserver ではなく
     スクロール位置から直接判定する（main.js の出現アニメと同じ理由）
     ========================================================= */
  const SECTION_COLOR = { about: BUS, experience: STA, features: EDUL, download: BUS };
  const root = document.documentElement;
  let amb = null, navLinks = [], lastSec = null;

  // ヒーロー：画面から完全に出たら最初のコマへ巻き戻し（.is-rewind）、
  // 戻ってきたらもう一度流す。CSS のアニメーションは animation:none を外すと頭から始まる
  let hero = null, heroAway = false;
  function eachOnload(fn) {
    texts.forEach(t => { if (t.el.hasAttribute('data-pv-onload')) fn(t, parseInt(t.el.getAttribute('data-pv-onload'), 10) || 0); });
  }
  function playHeroTexts() {
    eachOnload((t, d) => { window.clearTimeout(t.lt); t.lt = window.setTimeout(() => playText(t), d); });
  }
  function heroPass(vh) {
    if (!hero || RM) return;
    const r = hero.getBoundingClientRect();
    if (!heroAway && r.bottom <= 0) {
      heroAway = true;
      hero.classList.add('is-rewind');
      eachOnload(t => { window.clearTimeout(t.lt); resetText(t); });
    } else if (heroAway && r.bottom > vh * 0.4) {
      heroAway = false;
      hero.classList.remove('is-rewind');
      playHeroTexts();
    }
  }

  function scrollPass() {
    const vh = window.innerHeight || root.clientHeight;
    heroPass(vh);

    // 文字：画面に入ったら流し、完全に出たら戻す（戻ってきたらもう一度）
    texts.forEach(t => {
      if (t.el.hasAttribute('data-pv-onload')) return;
      const r = t.el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      // 丸ごと画面に入っている（画面の下端ぎりぎりの見出しも含む）か、
      // 画面の 15〜85% の帯にかかっていれば流す
      const whole = r.top >= -2 && r.bottom <= vh + 2;
      if (whole || (r.top < vh * 0.85 && r.bottom > vh * 0.15)) playText(t);
      else if (r.bottom <= 0 || r.top >= vh) resetText(t);
    });

    // セクションを抜ける進み具合（0 → 1）
    document.querySelectorAll('.hero, .section').forEach(sec => {
      const r = sec.getBoundingClientRect();
      const p = cl(-r.top / Math.max(1, r.height));
      setExit(sec, p);
      if (sec.id === 'features') {
        const head = q(document, '.duo__head');
        if (head) setExit(head, p);
      }
    });

    // 今いるセクション（画面の中央を含むもの）
    let cur = null;
    document.querySelectorAll('main > section, .duo > section').forEach(sec => {
      const r = sec.getBoundingClientRect();
      if (r.top <= vh * 0.5 && r.bottom > vh * 0.5) cur = sec.id;
    });
    if (cur !== lastSec) {
      lastSec = cur;
      const c = SECTION_COLOR[cur];
      if (amb) {
        if (c) root.style.setProperty('--amb', c);
        root.style.setProperty('--amb-o', c ? '1' : '0');
      }
      navLinks.forEach(a => {
        const id = a.getAttribute('href').slice(1);
        const hit = id === cur || (id === 'experience' && cur === 'features');
        a.classList.toggle('is-current', hit);
        if (hit && c) a.style.setProperty('--nav-c', c);
      });
    }
  }

  function setExit(elm, p) {
    const v = Math.round(p * 1000) / 1000;
    if (elm._exit === v) return;
    elm._exit = v;
    if (v > 0.001 && v < 0.999) {
      elm.style.setProperty('--exit', v);
      elm.classList.add('is-exiting');
    } else {
      elm.style.removeProperty('--exit');
      elm.classList.remove('is-exiting');
    }
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => { ticking = false; scrollPass(); });
  }

  /* =========================================================
     5. カードのホバー：ポインタの位置で少し傾け、光を乗せる
     ========================================================= */
  function initTilt() {
    if (RM || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    document.querySelectorAll('.feature-card').forEach(card => {
      let r = null;
      card.addEventListener('pointerenter', () => { r = card.getBoundingClientRect(); card.classList.add('is-tilting'); });
      card.addEventListener('pointermove', e => {
        if (!r) r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--ty', ((x - 0.5) * 5).toFixed(2) + 'deg');
        card.style.setProperty('--tx', ((0.5 - y) * 5).toFixed(2) + 'deg');
        card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      });
      card.addEventListener('pointerleave', () => {
        r = null;
        card.classList.remove('is-tilting');
        card.style.setProperty('--tx', '0deg');
        card.style.setProperty('--ty', '0deg');
      });
    });
  }

  /* ========================================================= */
  function init() {
    document.querySelectorAll('[data-pv-text]').forEach(prepareText);

    // 読み込み直後に流す文字（ヒーロー）。戻ってきたときは heroPass がもう一度流す
    hero = q(document, '.hero');
    if (!RM) playHeroTexts();

    amb = q(document, '.pv-amb');
    navLinks = Array.prototype.slice.call(document.querySelectorAll('.global-nav__link[href^="#"]'));

    initTilt();
    scrollPass();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('load', scrollPass);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(scrollPass);
  }

  window.PV = {
    RM, cl, mx, bz, OUT, IO, IN, SW_, E1, LIN, sp, seg, kf, hex, mixc, z2, cyc, ring,
    BUS, STA, FOOD, EDU, EDUL, NAVY, CYC, el, q, op, txt, css,
    addStage, stages
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
