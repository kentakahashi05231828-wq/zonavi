/* ===========================================================
   pv-features.js — 「新しい体験」の 6 枚のカードに置く小さな PV
   -----------------------------------------------------------
   PV（ZONAVI_PV_v6）の場面を、カードの枠（横 340 × 縦 190）に収まるよう
   組み直したもの。部品・色・バネ・タイミングは PV の index.html と同じ。

     オフライン対応 … PV に無い場面。PV の部品（タイル・指・バスのカード）で組んだ
     通知           … PV J：通知設定 → K：ロック画面のガラスの通知
     ウィジェット   … PV I：小 → 中 → 大 と寄り引きしながら並べる
     ダークモード   … PV L：端末が回ってダークに、English がぬぐわれて出る
     位置情報       … PV K：行き先表示の幕が回り、バスのカードが相原駅行きに
     AI 画像認識    … PV G：ファインダーでピントが合い、写真から時間割へ

   授業名・教室はすべて PV と同じ架空のもの。
   =========================================================== */
(function () {
  'use strict';
  const PV = window.PV;
  if (!PV) return;
  const { cl, mx, OUT, IO, IN, E1, LIN, sp, seg, kf, mixc, z2, BUS, STA, FOOD, EDU, EDUL, el, q, op, txt, css } = PV;

  const S = n => `calc(${n}*var(--s))`;
  const Q = n => `calc(${n}*var(--q))`;
  const U = n => `calc(${n}*var(--u))`;
  const ms = n => `<span class="ms">${n}</span>`;
  const wrapCount = (n, m) => ((n % m) + m) % m;

  /* ---------------------------------------------------------
     共通：スクールバスのカード（PV の bus() / setBus()）
     --------------------------------------------------------- */
  const T = {
    ja: ['スクールバス', '大学行き', '相原駅行き', '出発まで', '分', '秒', '全ての時刻表を見る'],
    en: ['School Bus', 'To University', 'To Aihara St.', 'Until Departure', 'min', 'sec', 'View All Timetables']
  };
  // 平日 17 時台（PV の PM と同じ）。[時, 分の並び, 次の便]
  const PM = [[17, [2, 12, 22, 32, 44, 58], 12], [17, [7, 17, 27, 39, 53], 7]];
  const chips = (h, a, n) => `<div class="pv-chips"><span>${z2(h)} :</span>${a.map(x => `<span class="pv-chip ${x === n ? 'n' : x < n ? 'p' : ''}">${z2(x)}</span>`).join('')}</div>`;
  const page = (L, c, h, a, n, cls) => `<div class="pv-pg ${cls}" style="--c:${c}"><div class="pv-un">${L[3]}</div><div class="pv-num"><span class="m">00</span><small>${L[4]}</small><em class="s">00</em><small>${L[5]}</small></div>${chips(h, a, n)}</div>`;
  const busCard = (A, B, cls = '', lang = 'ja') => {
    const L = T[lang];
    return `<div class="pv-card ${cls}"><div class="pv-ttl">${ms('directions_bus')}${L[0]}</div><div class="pv-ill i1"></div><div class="pv-ill i2"></div><div class="pv-tabs"><div class="pv-ind"></div><b class="t1" style="left:0">${L[1]}</b><b class="t2" style="left:50%">${L[2]}</b></div>${page(L, BUS, ...A, 'p1')}${page(L, STA, ...B, 'p2')}<div class="pv-btn">${L[6]}</div></div>`;
  };
  // カード＋にじむ影をひと組にしたもの。--c はこの外枠が持つ
  const busCmp = (s, style = '', cls = '', lang = 'ja') =>
    `<div class="a pv-bus pv-cardsz" style="--s:calc(var(--u)*${s});--c:${BUS};${style}"><div class="a pv-glow pv-cardsz"></div>${busCard(PM[0], PM[1], cls, lang)}</div>`;

  function busRefs(w) {
    const c = q(w, '.pv-card');
    return {
      w, c, dk: c.classList.contains('pv-dk'),
      ind: q(c, '.pv-ind'), t1: q(c, '.t1'), t2: q(c, '.t2'), p1: q(c, '.p1'), p2: q(c, '.p2'),
      i1: q(c, '.i1'), i2: q(c, '.i2'),
      m1: q(c, '.p1 .m'), s1: q(c, '.p1 .s'), m2: q(c, '.p2 .m'), s2: q(c, '.p2 .s')
    };
  }

  // f：0 = 大学行き、1 = 相原駅行き（バネで行き過ぎる値もそのまま使う）
  function setBus(b, f, s1, s2, wrap = 600) {
    const fr = Math.round(f * 1000) / 1000;
    if (b._f !== fr) {
      b._f = fr;
      const c = mixc(BUS, STA, f), mu = b.dk ? '#8E8E93' : '#6b7280';
      b.w.style.setProperty('--c', c);
      b.ind.style.left = 50 * f + '%';
      b.t1.style.color = mixc(BUS, mu, f);
      b.t2.style.color = mixc(mu, STA, f);
      b.p1.style.transform = `translateX(${-f * 100}%)`;
      b.p2.style.transform = `translateX(${(1 - f) * 100}%)`;
      b.i1.style.left = S(mx(-24, -230, f));
      b.i2.style.left = S(mx(400, 204.6, f));
    }
    s1 = wrapCount(s1, wrap); s2 = wrapCount(s2, wrap);
    txt(b.m1, z2(s1 / 60 | 0)); txt(b.s1, z2(s1 % 60));
    txt(b.m2, z2(s2 / 60 | 0)); txt(b.s2, z2(s2 % 60));
  }

  // 指（PV の dot）
  function dotAt(st, d, x, y, press) {
    d.style.transform = `translate(${st.px(x - 9)}px,${st.px(y - 9)}px) scale(${1 - .28 * press})`;
  }

  const amb = (f, c) => { const a = el('<div class="a pv-amb2"></div>', f); f.style.setProperty('--ac', c); return a; };

  /* =========================================================
     1. オフライン対応
     機内モードを入れても、カードはそのまま数え続け、行き先も切り替わる
     ========================================================= */
  const OFFLINE = {
    loop: [1.0, 9.0], still: 2.8,
    build(f) {
      amb(f, BUS);
      const cc = el(`<div class="a pv-cc"><div class="pv-tog b1">${ms('flight')}</div><div class="pv-tog b2"><span class="ms on">wifi</span><span class="ms off">wifi_off</span></div></div>`, f);
      const bw = el(busCmp(.46, `left:${U(128)};top:${U(21)}`), f);
      const badge = el(`<div class="a pv-badge">${ms('cloud_off')}オフライン</div>`, f);
      const dot = el('<div class="a pv-dot"></div>', f);
      const b1 = q(cc, '.b1'), b2 = q(cc, '.b2');
      q(b1, '.ms').style.transform = 'rotate(45deg)';
      return { cc, bw, bus: busRefs(bw), badge, dot, b1, b2, i1: q(b1, '.ms'), on: q(b2, '.on'), off: q(b2, '.off') };
    },
    seek(t, E, c, st) {
      // 入り（最初の 1 回だけ）
      const p1 = sp(t - .05, .8, .82), p2 = sp(t - .18, .8, .82);
      op(c.cc, cl(p1 * 3));
      c.cc.style.transform = `translateY(${st.px((1 - p1) * 16)}px) scale(${mx(.85, 1, p1)})`;
      op(c.bw, cl(p2 * 3));
      c.bw.style.transform = `perspective(${st.px(460)}px) translateX(${st.px((1 - p2) * 40)}px) rotateY(${(1 - p2) * 28}deg)`;

      // 機内モード：1.56 秒で入り、7.36 秒で切れる
      const A = seg(t, 1.56, 1.7) - seg(t, 7.36, 7.5);
      const W = seg(t, 1.7, 1.85) - seg(t, 7.5, 7.65);
      const press = Math.max(seg(t, 1.46, 1.56) - seg(t, 1.6, 1.78), seg(t, 7.26, 7.36) - seg(t, 7.4, 7.58));
      css(c.b1, 'background', mixc('#EEF0F2', FOOD, A));
      css(c.i1, 'color', mixc('#6b7280', '#ffffff', A));
      c.b1.style.transform = `scale(${1 - .1 * press + .06 * Math.sin(cl(seg(t, 1.56, 1.9)) * Math.PI) * (t < 4 ? 1 : 0)})`;
      css(c.b2, 'background', mixc(BUS, '#EEF0F2', W));
      op(c.on, 1 - W); css(c.on, 'color', '#ffffff');
      op(c.off, W); css(c.off, 'color', '#9ca3af');

      // 「オフライン」の札
      const pb = sp(t - 1.95, .6, .78) * (1 - seg(t, 7.45, 7.7));
      op(c.badge, cl(pb * 2));
      c.badge.style.transform = `translate(${st.px(213)}px,${st.px(12)}px) translateX(-50%) translateY(${st.px((1 - cl(pb)) * 6)}px) scale(${mx(.7, 1, cl(pb))})`;

      // 電波が無くても、行き先はそのまま切り替えられる
      const ft = sp(t - 3.4, .62, .85) - sp(t - 5.9, .62, .85);
      const s = Math.floor(E);
      setBus(c.bus, ft, 591 - s, 291 - s);

      // 指：機内モードを押して、離れる
      const tap = t < 4.5 ? 0 : 5.8, u = t - tap;
      const d = kf(u, [[1.0, { x: 118, y: 178 }], [1.46, { x: 72, y: 73 }, IO], [1.8, { x: 72, y: 73 }, LIN], [2.25, { x: 132, y: 200 }, IN]]);
      op(c.dot, seg(u, 1.0, 1.15) * (1 - seg(u, 1.9, 2.2)));
      dotAt(st, c.dot, d.x, d.y, press);

      st.frame.style.setProperty('--ac', mixc(BUS, FOOD, A));
    }
  };

  /* =========================================================
     2. 通知（PV J の通知設定 → K のロック画面）
     ========================================================= */
  const OPT = [3, 5, 10, 15];
  const NOTIFY = {
    loop: [0, 10], still: 7.2,
    build(f) {
      amb(f, BUS);
      const sh = el(`<div class="a pv-placed" style="--s:calc(var(--u)*.47);--c:${BUS}"><div class="pv-sheet pv-bd">
        <div class="pv-ttl" style="left:${S(16)}">${ms('directions_bus')}バス通知設定</div>
        <div class="a" style="left:${S(16)};top:${S(34)};font-family:var(--font-en);font-weight:700;font-size:${S(26)};color:${BUS}">09:41<span style="font-family:var(--font-mix)">発</span></div>
        <div class="a" style="left:${S(16)};top:${S(67)};font-size:${S(12)};color:var(--muted)">大学行き</div>
        <div class="a hl" style="left:0;right:0;height:${S(48)};background:#4786E814"></div>
        ${OPT.map((m, i) => `<div class="a o" style="top:${S(92 + i * 48)}">${m}分前</div>`).join('')}
        <div class="a ck" style="right:${S(16)};font-size:${S(16)};color:${BUS};font-weight:700">✓</div>
        <div class="pv-btn" style="height:${S(48)}">通知を設定</div></div></div>`, f);
      const lock = el(`<div class="a pv-lock"><div class="pv-lock__bg"></div><div class="pv-lock__day">水曜日</div><div class="pv-lock__clk">9:31</div></div>`, f);
      const B = [['スクールバス出発 10分前', '09:41 発 大学行きの時間です'], ['水曜 3限「映像表現A」', 'スケッチブックを持参']].map(b =>
        el(`<div class="pv-gls"><div class="g1"><div class="im"></div></div><div class="g2"><div class="im"></div></div><div class="g3"></div><div class="g4"></div><div class="gt"><img src="img/app-icon.webp" alt=""><div><b>${b[0]}</b><span>${b[1]}</span></div><em>今</em></div></div>`, lock));
      const dot = el('<div class="a pv-dot"></div>', f);
      return {
        sh, lock, B, dot, hl: q(sh, '.hl'), ck: q(sh, '.ck'), opts: [...sh.querySelectorAll('.o')], btn: q(sh, '.pv-btn'),
        clk: q(lock, '.pv-lock__clk'), em: q(B[0], 'em'),
        g: B.map(b => ({ i1: q(b, '.g1 .im'), i2: q(b, '.g2 .im') }))
      };
    },
    seek(t, E, c, st) {
      /* --- 通知設定 --- */
      const pin = sp(t - .05, .6, .8);
      op(c.sh, cl(pin * 3) * (1 - seg(t, 2.85, 3.0)));
      if (t < 3.05) {
        const o = { ox: 79.9, oy: 83.2 };
        st.place(c.sh, kf(t, [[0, { ...o, x: 0, y: 4, k: .9, rx: 0, rz: 0 }], [.6, { ...o, x: 0, y: 2, k: 1, rx: 0, rz: 0 }, E1], [2.4, { ...o, x: 0, y: 2, k: 1.01, rx: 0, rz: 0 }, LIN], [3.0, { ...o, x: 0, y: -70, k: .12, rx: -50, rz: 14 }, IN]]), seg(t, .6, 1.2));
        const p = sp(t - 1.25, .4, .82), y = 92 + 48 * (1 + p);
        css(c.hl, 'top', S(y));
        css(c.ck, 'top', S(y + 16));
        c.opts.forEach((e, i) => {
          const w = i === 1 ? 1 - cl(p) : i === 2 ? cl(p) : 0;
          css(e, 'color', mixc('#1e1e1a', BUS, w));
          css(e, 'fontWeight', w > .5 ? '700' : '400');
        });
        const b = seg(t, 1.92, 2.0) - seg(t, 2.05, 2.25);
        c.btn.style.transform = `scale(${1 - .05 * b})`;
        c.btn.style.setProperty('--ba', 8 + 16 * b + '%');
      }
      const d = kf(t, [[.55, { x: 250, y: 182 }], [1.2, { x: 146, y: 113 }, IO], [1.42, { x: 146, y: 113 }, LIN], [1.85, { x: 170, y: 163 }, IO], [2.1, { x: 170, y: 163 }, LIN], [2.5, { x: 262, y: 200 }, IN]]);
      const pr = Math.max(seg(t, 1.18, 1.25) - seg(t, 1.3, 1.42), seg(t, 1.85, 1.92) - seg(t, 1.97, 2.1));
      op(c.dot, seg(t, .55, .7) * (1 - seg(t, 2.15, 2.4)));
      dotAt(st, c.dot, d.x, d.y, pr);

      /* --- ロック画面 --- */
      const v = seg(t, 3.0, 3.5, IO) * (1 - seg(t, 9.2, 9.8, IO));
      op(c.lock, v);
      if (v <= 0) { c.B.forEach(b => op(b, 0)); return; }
      c.lock.style.transform = `scale(${mx(1.06, 1, seg(t, 3.0, 3.8, OUT)) + .012 * seg(t, 3.8, 9.8)})`;
      txt(c.clk, t < 6.05 ? '9:31' : '12:50');
      const bl = seg(t, 5.85, 6.05) - seg(t, 6.05, 6.3);
      css(c.clk, 'filter', bl > .01 ? `blur(${st.px(2.6 * bl)}px)` : 'none');
      txt(c.em, t < 6.05 ? '今' : '3時間前');

      const p = sp(t - 3.9, .75, .84), r = sp(t - 6.15, .75, .86), x = seg(t, 9.0, 9.4), fl = 1.1 * Math.sin(t * .5);
      glass(st, c.B[0], c.g[0], mx(52, 72, p) + 50 * r + fl, cl(p * 3.5) * (1 - x), mx(.45, 1, p), (1 - p) * -50);
      glass(st, c.B[1], c.g[1], mx(52, 72, r) + fl * .6, cl(r * 3.5) * (1 - x), mx(.45, 1, r), (1 - r) * -50);
    }
  };

  // ガラス：中に背景の写しを置き、ロック画面の背景とぴったり重ねる（PV の glass()）
  function glass(st, e, g, y, o, k, rx) {
    op(e, o);
    if (o <= 0) return;
    e.style.top = st.px(y) + 'px';
    e.style.transform = `perspective(${st.px(400)}px) rotateX(${rx}deg) scale(${k})`;
    // g1：枠より 6 単位外まで広げてぼかす
    g.i1.style.transform = `translate(${st.px(-28 + 6)}px,${st.px(-y + 6)}px)`;
    // g2：縁だけ、像を 1.16 倍にずらして屈折に見せる
    const z = 1.16, cx = 28 + 120, cy = y + 22;
    g.i2.style.transform = `translate(${st.px((0 - cx) * z + 120)}px,${st.px((0 - cy) * z + 22)}px) scale(${z})`;
  }

  /* =========================================================
     3. ウィジェット（PV I）
     ========================================================= */
  const ML = [['A', '肉団子の甘酢あん', 490], ['B', 'チキンヒレカツバジルトマトソース', 540], ['C', '豚ロース肉の生姜焼き＆コロッケ', 590], ['★', '鰻丼', 850]];
  const wb = (l, c, L, x, ch) => `<div class="pv-wb ${l}" style="--c:${c};left:${x}"><div class="a" style="left:${S(14)};top:${S(13)};font-size:${S(11)};display:flex;gap:${S(4)};align-items:center"><span class="ms" style="font-size:${S(12)}">directions_bus</span>${L}</div><div class="a" style="left:0;right:0;top:${S(45)};font-size:${S(11)};letter-spacing:.12em;color:var(--muted)">出発まで</div><div class="a d" style="left:0;right:0;top:${S(61)};font-size:${S(36)}"></div><div class="a" style="left:${S(14)};top:${S(122)};display:flex;gap:${S(4)};align-items:center;font-family:var(--font-en);font-size:${S(11)};color:var(--main)">09 :${ch.map((x, i) => `<span class="pv-chip ${i ? '' : 'n'}" style="width:${S(27)};height:${S(23)};font-size:${S(11)};border-radius:${S(6)}">${x}</span>`).join('')}</div></div>`;
  const wh = (i, l, c) => `<div class="a" style="left:${S(14)};top:${S(13)};font-weight:700;font-size:${S(11)};color:${c};display:flex;gap:${S(4)};align-items:center"><span class="ms" style="font-size:${S(12)}">${i}</span>${l}</div>`;
  const WX = [0, 194, 568], WC = 178;
  const WB = (x, y, w, h, inner) => `<div class="pv-wid" style="left:${S(x)};top:${S(y)};width:${S(w)};height:${S(h)}">${inner}</div>`;
  const menuW = y => `<div class="a" style="left:0;right:0;top:${S(y)};height:${S(178)}">${wh('restaurant', '学食メニュー', FOOD)}${ML.map((r, i) => `<div class="a" style="left:${S(14)};right:${S(14)};top:${S(33 + i * 34)};height:${S(34)};display:flex;align-items:center;gap:${S(9)};font-weight:700;font-size:${S(12)};${i < 3 ? `border-bottom:${S(1)} solid var(--line)` : ''}"><span style="width:${S(24)};height:${S(24)};border-radius:50%;display:grid;place-items:center;flex:none;background:${i === 3 ? FOOD : '#FDF1E6'};color:${i === 3 ? '#fff' : FOOD}">${r[0]}</span><span style="flex:1;white-space:nowrap;overflow:hidden">${r[1]}</span>${r[2]}円</div>`).join('')}</div>`;
  const TTW = [['1限', '色彩学入門', 'A-301'], ['3限', '映像表現A', 'D-102'], ['4限', '立体造形A', 'C-210']];

  const WIDGETS = {
    loop: [0, 9.6], still: 6.0,
    build(f) {
      amb(f, BUS);
      const scr = el(`<div class="a pv-scr" style="--s:var(--u)"></div>`, f);
      const defs = [
        [WB(WX[0], WC - 80, 160, 160, wb('u', BUS, '大学行き', '0;width:100%', [41, 55])), '小', '次のバス', 160, 160],
        [WB(WX[1], WC - 80, 340, 160, wh('calendar_month', '今日の時間割', EDU) + `<div class="a" style="right:${S(14)};top:${S(14)};font-size:${S(10)};font-weight:700;color:var(--muted)">水曜日</div>` + TTW.map((r, i) => `<div class="a" style="left:${S(14)};right:${S(14)};top:${S(36 + i * 37)};height:${S(32)};border-radius:${S(8)};background:${mixc('#ffffff', FOOD, .2)};display:flex;align-items:center;padding:0 ${S(10)};font-weight:700;font-size:${S(12.5)};white-space:nowrap"><span style="width:${S(44)};color:#C97220">${r[0]}</span><span style="flex:1">${r[1]}</span><span style="color:var(--muted);font-weight:500;font-family:var(--font-en)">${r[2]}</span></div>`).join('')), '中', '今日の時間割', 340, 160],
        [WB(WX[2], 0, 340, 356, `<div class="a" style="left:0;right:0;top:${S(8)};height:${S(160)}">${wb('u', BUS, '大学行き', '0', [41, 55])}<div class="a" style="left:50%;top:${S(12)};bottom:${S(12)};width:${S(1)};background:var(--line)"></div>${wb('v', '#ce6268', '相原駅行き', '50%', [36, 50])}</div><div class="a" style="left:0;right:0;top:${S(177)};height:${S(1)};background:var(--line)"></div>${menuW(178)}`), '大', 'バスと学食', 340, 356]
      ];
      const W = defs.map(([h, n, d, w, hh], i) => el(`<div class="a" style="left:0;top:0">${h}<div class="a pv-wl" style="left:${S(WX[i])};width:${S(w)};top:${S(WC + hh / 2 + 18)}">${n}<span>${d}</span></div></div>`, scr));
      return { scr, W, wl: W.map(e => q(e, '.pv-wl')), u: [...scr.querySelectorAll('.u .d')], v: [...scr.querySelectorAll('.v .d')] };
    },
    seek(t, E, c, st) {
      const oy = 196;
      st.place(c.scr, kf(t, [[0, { ox: 80, oy, x: 0, y: 0, k: .74 }], [1.9, { ox: 80, oy, x: 0, y: 0, k: .75 }, LIN], [2.7, { ox: 267, oy, x: 0, y: 0, k: .56 }, IO], [4.0, { ox: 267, oy, x: 0, y: 0, k: .565 }, LIN], [4.8, { ox: 454, oy, x: 0, y: 0, k: .335 }, IO], [9.6, { ox: 454, oy, x: 0, y: 0, k: .345 }, LIN]]), .6);
      const s = Math.floor(E), fm = n => { n = wrapCount(n, 720); return `${n / 60 | 0}:${z2(n % 60)}`; };
      c.u.forEach(e => txt(e, fm(689 - s)));
      c.v.forEach(e => txt(e, fm(389 - s)));
      c.W.forEach((e, i) => {
        const a = [.1, 1.95, 3.85][i], p = sp(t - a, .8, .9);
        const X = seg(t, 8.6 + i * .06, 9.35 + i * .02, IN);
        op(e, cl(p * 1.7) * (1 - seg(t, 9.0, 9.4)));
        css(e, 'transformOrigin', `${st.px(WX[i] + [80, 170, 170][i])}px ${st.px(WC)}px`);
        e.style.transform = `perspective(${st.px(1200)}px) translate(${st.px((1 - p) * 300 + [-767, 0, 767][i] * X)}px,${st.px([67, -460, -33][i] * X)}px) rotateY(${(i ? (1 - p) * 70 : 0) + [-55, 0, 55][i] * X}deg) rotateZ(${[-14, -10, 14][i] * X}deg)`;
        op(c.wl[i], seg(t, [.9, 2.75, 4.75][i], [1.3, 3.15, 5.15][i]));
      });
    }
  };

  /* =========================================================
     4. ダークモード（PV L）
     ========================================================= */
  const hl = (n, cls, lang) => `<div class="pv-hl hl-${n}" style="background-image:url(img/app/home-${n}.webp)">${busCmp(1, `left:${S(15.8)};top:${S(118.5)}`, cls, lang).replace('--s:calc(var(--u)*1)', '--s:var(--u)')}</div>`;
  const DARK = {
    loop: [.8, 9.8], still: 3.8,
    build(f) {
      const a = amb(f, FOOD);
      const ph = el(`<div class="a pv-phone" style="--s:var(--u)"><div class="pv-phone__glow"></div><div class="pv-phone__bezel"></div><div class="pv-phone__scr">${hl('lt', '', 'ja')}${hl('dk', 'pv-dk', 'ja')}${hl('en', 'pv-dk', 'en')}</div><div class="a pv-isl"></div></div>`, f);
      const lab = (cls, k, icon, text, pos) => el(`<div class="a pv-lab ${cls}" style="--k:${k};${pos}">${ms(icon)}<b>${text}</b></div>`, f);
      const L = [
        lab('l-lt', FOOD, 'light_mode', 'ライトモード', `right:${U(340 - 116)};top:${U(88)}`),
        lab('l-dk', '#3d4b55', 'dark_mode', 'ダークモード', `left:${U(224)};top:${U(76)}`),
        lab('l-en', '#3d4b55', 'translate', 'English', `left:${U(224)};top:${U(100)}`)
      ];
      const H = ['lt', 'dk', 'en'].map(n => q(ph, '.hl-' + n));
      return { a, ph, L, H, bus: H.map(h => busRefs(q(h, '.pv-bus'))), glow: q(ph, '.pv-phone__glow') };
    },
    seek(t, E, c, st) {
      const pin = sp(t - .05, .8, .85);
      op(c.ph, cl(pin * 3));
      const spn = (a, b) => { const p = 180 * seg(t, a, b, IO); return p < 90 ? p : p - 180; };
      const base = 9 * Math.sin(2 * Math.PI * (t - .8) / 9);
      const ry = base * cl(pin) + (1 - cl(pin)) * -30 + spn(2.4, 3.5) + spn(7.2, 8.3);
      st.place(c.ph, { ox: 201, oy: 437, x: 0, y: (1 - pin) * 26 + 2, k: .2 * mx(.9, 1, cl(pin)), ry, rx: 0 }, .5);
      const sA = seg(t, 2.4, 3.5, IO) >= .5, sB = seg(t, 7.2, 8.3, IO) >= .5, dark = sA && !sB;
      const e = seg(t, 4.6, 5.4, IO), m = e * 125;
      css(c.H[0], 'visibility', dark ? 'hidden' : 'visible');
      css(c.H[1], 'visibility', dark ? 'visible' : 'hidden');
      css(c.H[2], 'visibility', dark && e > 0 ? 'visible' : 'hidden');
      const mask = `linear-gradient(90deg,#000 ${m - 25}%,transparent ${m}%)`;
      css(c.H[2], 'webkitMaskImage', mask);
      css(c.H[2], 'maskImage', mask);
      const s = Math.floor(E);
      c.bus.forEach(b => setBus(b, 1, 580 - s, 280 - s));
      // ラベル：今のモードだけはっきり出る
      const D = seg(t, 2.85, 3.1) - seg(t, 7.65, 7.9), En = D * seg(t, 4.8, 5.2);
      const intro = seg(t, .25, .7);
      [[c.L[0], 1 - D], [c.L[1], D], [c.L[2], En]].forEach(([l, act], i) => {
        op(l, intro * (.3 + .7 * act));
        l.style.transform = `translateX(${st.px((1 - act) * (i ? 3 : -3))}px)`;
        q(l, '.ms').style.transform = `scale(${mx(.82, 1, act)})`;
      });
      st.frame.style.setProperty('--ac', mixc(FOOD, '#17252c', D));
      css(c.glow, 'boxShadow', `0 ${st.px(5)}px ${st.px(26)}px ${mixc(FOOD, BUS, D)}${D > .5 ? '40' : '55'}`);
    }
  };

  /* =========================================================
     5. 位置情報（PV K）
     ========================================================= */
  const LOCATION = {
    loop: [.8, 8.8], still: 3.8,
    build(f) {
      amb(f, BUS);
      const pings = [0, 1].map(() => el(`<span class="a pv-ping" style="left:${U(60)};top:${U(24)};width:${U(40)};height:${U(40)}"></span>`, f));
      const tile = el(`<div class="a pv-tile" style="left:${U(60)};top:${U(24)};width:${U(40)};height:${U(40)}">${ms('near_me')}</div>`, f);
      const cap = el(`<div class="a pv-loc-cap" style="left:${U(20)};width:${U(120)};top:${U(72)}"><small>現在地</small><b class="c1">相原駅</b><b class="c2">東京造形大学</b></div>`, f);
      const sign = el(`<div class="a pv-sign" style="left:${U(26)};top:${U(112)};width:${U(108)};height:${U(32)}"><div class="rl"><div style="color:#8FB8F5">大学行き</div><div style="color:#F4A59C">相原駅行き</div></div></div>`, f);
      const bw = el(busCmp(.43, `left:${U(148)};top:${U(26)}`), f);
      return { tile, icon: q(tile, '.ms'), pings, cap, c1: q(cap, '.c1'), c2: q(cap, '.c2'), sign, rl: q(sign, '.rl'), bw, bus: busRefs(bw) };
    },
    seek(t, E, c, st) {
      const p1 = sp(t - .05, .6, .85), ps = sp(t - .25, .55, .82), p2 = sp(t - .15, .8, .82);
      op(c.tile, cl(p1 * 3));
      op(c.cap, seg(t, .2, .5));
      op(c.sign, cl(ps * 2));
      c.sign.style.transform = `scaleY(${mx(.2, 1, ps)})`;
      op(c.bw, cl(p2 * 3));
      c.bw.style.transform = `perspective(${st.px(460)}px) translateX(${st.px((1 - p2) * 40)}px) rotateY(${(1 - p2) * 28}deg)`;

      // 大学に着くと（2.0 秒）、帰りのバスに切り替わる。5.4 秒で駅に戻る
      const g = sp(t - 2.0, .7, .8) - sp(t - 5.4, .7, .8);
      const col = mixc(BUS, STA, g);
      c.tile.style.transform = `scale(${mx(.6, 1, p1)})`;
      c.icon.style.color = col;
      c.icon.style.transform = `rotate(${g * 180}deg)`;
      [2.0, 5.4].forEach((a, i) => {
        const pp = seg(t, a, a + .9);
        op(c.pings[i], .55 * (1 - pp) * (pp > 0 ? 1 : 0));
        c.pings[i].style.color = i ? BUS : STA;
        c.pings[i].style.transform = `scale(${mx(.7, 2.3, OUT(pp))})`;
      });
      const w = seg(t, 2.15, 2.45) - seg(t, 5.55, 5.85);
      op(c.c1, 1 - w); css(c.c1, 'filter', w > .01 && w < .99 ? `blur(${st.px(2 * w)}px)` : 'none');
      op(c.c2, w); css(c.c2, 'filter', w > .01 && w < .99 ? `blur(${st.px(2 * (1 - w))}px)` : 'none');
      const r = seg(t, 2.3, 2.9, IO) - seg(t, 5.7, 6.3, IO);
      css(c.rl, 'transform', `translateY(${st.px(-32 * r)}px)`);
      const f = sp(t - 2.45, .62, .85) - sp(t - 5.85, .62, .85);
      const s = Math.floor(E);
      setBus(c.bus, f, 580 - s, 280 - s);
      st.frame.style.setProperty('--ac', mixc(BUS, STA, cl(f)));
    }
  };

  /* =========================================================
     6. AI 画像認識（PV G）
     ========================================================= */
  // 学内システムの時間割画面を模した「元の画像」。授業名・教室はすべて架空（PV の CL と同じ）
  const CL = [['デッサン基礎', 'C-101', 0, 1, 1, '#75C2A8', '#4A9B82'], ['空間デザイン演習', 'B-204', 1, 0, 2, '#ec4899', '#be185d'], ['色彩学入門', 'A-301', 2, 0, 1, FOOD, '#C97220'], ['映像表現A', 'D-102', 2, 2, 1, FOOD, '#C97220'], ['立体造形A', 'C-210', 2, 3, 1, FOOD, '#C97220'], ['文字とデザイン', 'A-203', 3, 1, 1, BUS, '#2962BA'], ['編集デザイン', 'B-105', 4, 0, 1, '#a855f7', '#7e22ce']];
  const QW = 1060, QH = 800, QX = 14, QC = (QW - QX - 14) / 5, QY = [104, 264, 424, 584, 744, 790];
  const TAG = { '2,2': '定員有', '1,0': '複数回', '1,1': '複数回', '3,1': '定員有' };
  const QR = CL.flatMap(c => Array.from({ length: c[4] }, (_, k) => [c, c[2], c[3] + k]));
  const PW = 38, CW = 332 / 5, HH = 36, PH = 56;

  const AI = {
    loop: [0, 9.4], still: 5.6,
    build(f) {
      amb(f, EDUL);
      const ph = el(`<div class="a pv-photo" style="--q:var(--u)"><div class="a ag"></div><div class="a pv-paper">
        <div class="a" style="right:${Q(16)};top:${Q(22)};font-size:${Q(25)}">前期合計単位 14</div>
        ${['月', '火', '水', '木', '金'].map((d, i) => `<div class="a" style="left:${Q(QX + i * QC)};width:${Q(QC)};top:${Q(64)};height:${Q(40)};background:#27577f;border-right:${Q(2)} solid #9fb6c8;color:#fff;font-size:${Q(21)};line-height:${Q(40)};text-align:center">${d}曜日</div>`).join('')}
        <div class="a" style="left:${Q(QX - 5)};top:${Q(64)};bottom:${Q(10)};width:${Q(6)};background:#27577f"></div>
        ${[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4].map(cc => `<div class="a" style="left:${Q(QX + cc * QC)};top:${Q(QY[r])};width:${Q(QC)};height:${Q(QY[r + 1] - QY[r])};border:solid #bbb;border-width:0 ${Q(2)} ${Q(2)} 0"></div>`).join('')).join('')}
        ${QR.map(([cc, x, y]) => `<div class="a r" style="left:${Q(QX + x * QC)};top:${Q(QY[y])};width:${Q(QC - 2)};height:${Q(QY[y + 1] - QY[y] - 2)}"><b>${cc[0]}</b>担当教員<br>${cc[1]}<br>2単位${TAG[x + ',' + y] ? `<br><span style="background:#444;color:#fff;border-radius:${Q(7)};font-size:${Q(16)};padding:${Q(3)} ${Q(10)}">${TAG[x + ',' + y]}</span>` : ''}<span class="a" style="right:${Q(8)};bottom:${Q(8)};width:${Q(36)};height:${Q(34)};border-radius:${Q(6)};border:${Q(2)} solid #ccc;background:#eee;display:grid;place-items:center"><span class="ms" style="font-size:${Q(22)};color:#222">menu_book</span></span></div>`).join('')}
        <div class="a sc" style="left:0;right:0;top:0;height:${Q(130)};background:linear-gradient(transparent,#75C2A859);border-bottom:${Q(5)} solid #75C2A8"></div>
        <div class="a fl" style="inset:0;background:#fff;opacity:0"></div>
      </div></div>`, f);
      const tt = el(`<div class="a pv-tt pv-glow" style="--s:var(--u);--c:#75C2A8">
        <div class="a" style="inset:0 0 auto 0;height:${S(36)};background:#75C2A81f;border-bottom:${S(1)} solid #75C2A880"></div>
        ${['月', '火', '水', '木', '金'].map((d, i) => `<div class="a" style="left:${S(PW + i * CW)};width:${S(CW)};top:${S(11)};text-align:center;font-weight:700;font-size:${S(13)};color:var(--edu-d)">${d}</div><div class="a" style="left:${S(PW + i * CW)};top:0;bottom:0;width:${S(1)};background:#75C2A84d"></div>`).join('')}
        ${[1, 2, 3, 4, 5].map((n, i) => `<div class="a" style="left:0;width:${S(38)};top:${S(HH + i * PH + 18)};text-align:center;font-family:var(--font-en);font-weight:700;font-size:${S(20)};color:var(--edu-d)">${n}</div><div class="a" style="left:0;right:0;top:${S(HH + i * PH)};height:${S(1)};background:#75C2A860"></div>`).join('')}
      </div>`, f);
      const cells = CL.map(cc => el(`<div class="pv-tcell" style="background:${mixc('#ffffff', cc[5], .2)};left:${S(PW + cc[2] * CW + 4)};top:${S(HH + cc[3] * PH + 4)};width:${S(CW - 8)};height:${S(PH * cc[4] - 8)}"><span style="margin:auto">${cc[0]}</span><small style="color:${cc[6]}">${cc[1]}</small></div>`, tt));
      const B = [0, 1, 2, 3].map(i => el(`<div class="a pv-bracket" style="border-${i < 2 ? 'bottom' : 'top'}:0;border-${i % 2 ? 'left' : 'right'}:0;border-${i < 2 ? 'top' : 'bottom'}-${i % 2 ? 'right' : 'left'}-radius:${U(5)}"></div>`, f));
      return { ph, paper: q(ph, '.pv-paper'), ag: q(ph, '.ag'), sc: q(ph, '.sc'), fl: q(ph, '.fl'), rows: [...ph.querySelectorAll('.r')], tt, cells, B };
    },
    seek(t, E, c, st) {
      const PO = { ox: 530, oy: 400 };
      const kp = kf(t, [[0, { ...PO, x: 0, y: 0, k: .15, ry: 0, rz: 0 }], [.5, { ...PO, x: 0, y: 0, k: .17, ry: 0, rz: 0 }, E1], [2.7, { ...PO, x: 0, y: 0, k: .172, ry: 0, rz: 0 }, LIN], [3.4, { ...PO, x: -69, y: 0, k: .123, ry: 0, rz: 0 }, IO], [8.4, { ...PO, x: -69, y: 0, k: .124, ry: 0, rz: 0 }, LIN], [9.2, { ...PO, x: -210, y: -8, k: .11, ry: -52, rz: -10 }, IN]]);
      op(c.ph, seg(t, 0, .3) * (1 - seg(t, 8.95, 9.2)));
      st.place(c.ph, kp, seg(t, 3.4, 4.0));
      // ピント：ぼけ → 少し合う → 迷う → ぴたり
      const foc = t < .5 ? mx(6, 2.5, seg(t, 0, .5)) : t < .95 ? mx(2.5, 4, seg(t, .5, .95)) : mx(4, 0, seg(t, .95, 1.25, OUT));
      css(c.paper, 'filter', foc > .05 ? `blur(${st.px(foc * .55)}px)` : 'none');
      // シャッター
      const sh = seg(t, 1.3, 1.36) - seg(t, 1.4, 1.6);
      op(c.fl, .7 * sh);
      // ファインダーの角
      const fp = sp(t - .3, .55, .75), pad = mx(24, 5, fp) - 1.5 * sh, hw = 90, hh = 68;
      const x1 = 170 - hw - pad, x2 = 170 + hw + pad, y1 = 95 - hh - pad, y2 = 95 + hh + pad;
      c.B.forEach((b, i) => {
        op(b, seg(t, .3, .55) * (1 - seg(t, 1.7, 2.0)));
        b.style.transform = `translate(${st.px(i % 2 ? x2 - 13 : x1)}px,${st.px(i < 2 ? y1 : y2 - 13)}px)`;
      });
      // 読み取り：色の帯が上から下へ通り、通ったところの授業に色が付く
      c.ag.style.background = `conic-gradient(from ${t * 150}deg,${BUS},${EDU},${FOOD},${STA},${BUS})`;
      op(c.ag, .62 * seg(t, .8, 1.3) * (1 - seg(t, 2.9, 3.5)));
      const sy = mx(-130, QH, seg(t, 1.55, 2.65, IO));
      c.sc.style.transform = `translateY(${st.px(sy)}px)`;
      op(c.sc, seg(t, 1.5, 1.6) * (1 - seg(t, 2.6, 2.8)));
      c.rows.forEach((r, i) => {
        const [cc, , y] = QR[i];
        css(r, 'background', mixc('#ffffff', cc[5], .22 * seg(sy + 130 - QY[y], 20, 130)));
      });
      // アプリの時間割が横から入り、写真の位置から授業が飛んで収まる
      const to = { ox: 185, oy: 158 };
      const kt = kf(t, [[2.85, { ...to, x: 130, y: 4, k: .3, ry: 50, rz: 6 }], [3.5, { ...to, x: 71, y: 0, k: .345, ry: 0, rz: 0 }, E1], [8.4, { ...to, x: 71, y: 0, k: .348, ry: 0, rz: 0 }, LIN], [9.2, { ...to, x: 210, y: -8, k: .31, ry: 52, rz: 10 }, IN]]);
      op(c.tt, seg(t, 2.85, 3.15) * (1 - seg(t, 8.95, 9.2)));
      st.place(c.tt, kt, seg(t, 3.5, 4.1));
      const cxP = 170 + kp.x, cyP = 95 + kp.y, cxT = 170 + kt.x, cyT = 95 + kt.y;
      c.cells.forEach((e, i) => {
        const cc = CL[i], p = sp(t - 3.2 - i * .13, .75, .87);
        op(e, cl(p * 4));
        if (p <= 0) return;
        const sx = cxP + (QX + (cc[2] + .5) * QC - QW / 2) * kp.k, sY = cyP + ((QY[cc[3]] + QY[cc[3] + cc[4]]) / 2 - QH / 2) * kp.k;
        const lx = (sx - cxT) / kt.k + 185, ly = (sY - cyT) / kt.k + 158;
        const X = PW + cc[2] * CW + 4, Y = HH + cc[3] * PH + 4, w = CW - 8, h = PH * cc[4] - 8;
        e.style.transform = `translate(${st.px((1 - p) * (lx - X - w / 2))}px,${st.px((1 - p) * (ly - Y - h / 2))}px)`;
      });
    }
  };

  /* ========================================================= */
  const DEFS = { offline: OFFLINE, notify: NOTIFY, widget: WIDGETS, dark: DARK, location: LOCATION, ai: AI };
  document.querySelectorAll('[data-pv-stage]').forEach(root => {
    const def = DEFS[root.getAttribute('data-pv-stage')];
    if (def) PV.addStage(root, def);
  });

  /* =========================================================
     ヒーローの端末の画面：スクールバスのカードが 1 秒ずつ数える
     PV のホーム画面と同じく、スクリーンショットの上に HTML のカードを
     アプリと同じ位置（15.8pt, 118.5pt）に重ねる。
     スクリーンショットは 11:29 台で、次の便は 11:41 → 残り 11 分 13 秒から数える
     ========================================================= */
  const live = q(document, '.hero__live');
  if (live) {
    const HA = [11, [12, 22, 41], 41], HB = [11, [5, 25, 45], 45];
    const START = 11 * 60 + 13, CYCLE = START + 1;
    live.innerHTML = `<div class="a pv-bus pv-cardsz" style="--c:${BUS};left:${S(15.8)};top:${S(118.5)}">${busCard(HA, HB)}</div>`;
    const b = busRefs(q(live, '.pv-bus'));
    const left = e => START - wrapCount(e, CYCLE);   // 0 秒まで数えたら、また 11 分 13 秒から
    setBus(b, 0, START, START, 3600);
    if (!PV.RM) {
      const t0 = performance.now();
      let seen = true;
      const tick = () => {
        const e = Math.floor((performance.now() - t0) / 1000);
        if (seen) setBus(b, 0, left(e), left(e), 3600);
        // 次の秒の切れ目に合わせて呼ぶ（setInterval のずれが積もらない）
        window.setTimeout(tick, 1000 - ((performance.now() - t0) % 1000) + 5);
      };
      window.setTimeout(tick, 1000);
      // 画面に見えていないときは書き換えない（時間は進み続けるので、戻ると数字も進んでいる）
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(es => { seen = es[0].isIntersecting; }).observe(live);
      }
    }
  }
})();
