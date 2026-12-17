/* ===========================================================
   app-cards.js — 「ZONAVIとは」のカードのアプリ画面を動かす
   -----------------------------------------------------------
   以前の画面収録（12 秒ループの mp4）と同じ流れを、アプリと同じ
   仕組みで動かしている。

   ・スクールバス … 時刻表から次の便を探して、出発までを 1 秒ごとに
     数える（アプリの CountdownRow / TimeChipsRow と同じ計算）。
     6 秒ごとに大学行き ⇄ 相原駅行きを切り替える
   ・学食メニュー … 一覧を指で弾いたようにスクロールして、上へ戻る
   ・予定         … 時間割 → 年間スケジュール → 時間割 と切り替える

   どれも、カードが画面に入ってから動き出し、画面の外では止まる。
   「動きを減らす」設定の環境では何もしない（HTML の初期状態のまま）。
   =========================================================== */
(function () {
  'use strict';

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var cards = document.querySelectorAll('[data-zc]');
  if (!cards.length) return;

  /* =========================================================
     ループ再生の進行役
     ・画面に入っていて、タブが前面にあるときだけ時間が進む
     ・events の at（ミリ秒）を通過したら fn を呼ぶ。loop で頭に戻る
     ・onFrame には「動き出してからの通算ミリ秒」を渡す
     ========================================================= */
  function Player(el, loop, events, onFrame) {
    this.el = el;
    this.loop = loop;
    this.events = events.slice().sort(function (a, b) { return a.at - b.at; });
    this.onFrame = onFrame || null;
    this.t = 0;
    this.total = 0;
    this.visible = false;
    this.started = false;
    this.last = 0;
    this.raf = 0;
    this.frame = this.frame.bind(this);
  }

  Player.prototype.fire = function (from, to) {
    // from < at <= to の出来事を順に呼ぶ（from が -1 なら 0 も含む）
    this.events.forEach(function (ev) {
      if (ev.at > from && ev.at <= to) ev.fn();
    });
  };

  Player.prototype.frame = function (now) {
    this.raf = 0;
    if (!this.shouldRun()) return;
    // タブの切り替えなどで間が空いても、一気に飛ばない
    var dt = this.last ? Math.min(now - this.last, 100) : 0;
    this.last = now;

    var prev = this.t;
    this.t += dt;
    this.total += dt;
    if (this.t >= this.loop) {
      this.fire(prev, this.loop);
      this.t -= this.loop;
      this.fire(-1, this.t);
    } else {
      this.fire(prev, this.t);
    }
    if (this.onFrame) this.onFrame(this.total);
    this.raf = window.requestAnimationFrame(this.frame);
  };

  Player.prototype.shouldRun = function () {
    return this.started && this.visible && !document.hidden;
  };

  Player.prototype.update = function () {
    if (this.shouldRun()) {
      if (!this.raf) {
        this.last = 0;
        this.raf = window.requestAnimationFrame(this.frame);
      }
    } else if (this.raf) {
      window.cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  };

  Player.prototype.setVisible = function (visible) {
    this.visible = visible;
    if (visible && !this.started) {
      this.started = true;
      this.fire(-1, 0); // at: 0 の出来事＝初期状態
    }
    this.update();
  };

  var players = [];

  /* =========================================================
     共通の小道具
     ========================================================= */
  function pad(n) {
    return n < 10 ? '0' + n : String(n);
  }

  // 要素を「transition なしで」ある状態に置いてから、次のフレームで動かす
  function place(el, styles) {
    el.style.transition = 'none';
    Object.keys(styles).forEach(function (k) { el.style[k] = styles[k]; });
    void el.offsetWidth; // ここで一度描画位置を確定させる
    el.style.transition = '';
  }

  /* =========================================================
     1. スクールバス
     ========================================================= */
  // 平日ダイヤの 17〜18 時台（アプリが Firestore から受け取る時刻表と同じ）
  var BUS = {
    uni: { 17: [2, 12, 22, 32, 44, 58], 18: [14, 29, 41, 54] },
    sta: { 17: [7, 17, 27, 39, 53], 18: [9, 24, 36, 49] }
  };
  var DEMO_START = 17 * 3600 + 2 * 60 + 9; // 17:02:09 から数え始める
  var DEMO_END = 18 * 3600 + 49 * 60;      // 時刻表の最後の便で頭に戻す

  function nextDeparture(dir, now) {
    var table = BUS[dir];
    var hours = Object.keys(table).map(Number).sort(function (a, b) { return a - b; });
    for (var i = 0; i < hours.length; i++) {
      var h = hours[i];
      for (var j = 0; j < table[h].length; j++) {
        var at = h * 3600 + table[h][j] * 60;
        if (at > now) return { hour: h, minute: table[h][j], at: at };
      }
    }
    return null;
  }

  // 数字を 1 桁ずつの箱に分ける（numericText のように、変わった桁だけ動かす）
  function splitDigits(el) {
    var text = el.textContent;
    el.textContent = '';
    for (var i = 0; i < text.length; i++) {
      var box = document.createElement('span');
      box.className = 'zc-digit';
      var d = document.createElement('span');
      d.textContent = text.charAt(i);
      box.appendChild(d);
      el.appendChild(box);
    }
  }

  function setDigits(el, text, animate) {
    var boxes = el.children;
    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      var current = box.lastElementChild;
      var ch = text.charAt(i);
      if (current.textContent === ch) continue;
      if (!animate) {
        box.textContent = '';
        var plain = document.createElement('span');
        plain.textContent = ch;
        box.appendChild(plain);
        continue;
      }
      // 前の繰り上がりの残りを片付けてから入れ替える
      Array.prototype.slice.call(box.querySelectorAll('.is-out')).forEach(function (n) { n.remove(); });
      current.className = 'is-out';
      var next = document.createElement('span');
      next.className = 'is-in';
      next.textContent = ch;
      box.appendChild(next);
      (function (old) {
        window.setTimeout(function () { if (old.parentNode) old.remove(); }, 320);
      })(current);
    }
  }

  function initBus(card) {
    var pages = {};
    ['uni', 'sta'].forEach(function (dir) {
      var page = card.querySelector('[data-page="' + dir + '"]');
      if (!page) return;
      var p = {
        cd: page.querySelector('[data-zc-cd]'),
        label: page.querySelector('[data-zc-label]'),
        min: page.querySelector('[data-zc-min]'),
        sec: page.querySelector('[data-zc-sec]'),
        chips: page.querySelector('[data-zc-chips]'),
        lastMin: null,
        lastNext: null,
        lastUrgent: null
      };
      splitDigits(p.min);
      splitDigits(p.sec);
      pages[dir] = p;
    });

    var illus = {
      uni: card.querySelector('[data-illu="uni"]'),
      sta: card.querySelector('[data-illu="sta"]')
    };
    // .move(edge:) はカード幅ではなく挿絵の幅（190pt）ぶん動く
    var AWAY_L = 'translateX(calc(-190 * var(--pt)))';
    var AWAY_R = 'translateX(calc(190 * var(--pt)))';

    function render(now) {
      Object.keys(pages).forEach(function (dir) {
        var p = pages[dir];
        var next = nextDeparture(dir, now);
        if (!next) return;
        var left = next.at - now;
        var mins = Math.floor(left / 60);
        var secs = left % 60;
        var urgent = mins < 3;

        // 分が変わるときだけ数字が転がる（.animation(…, value: mins)）
        var animate = p.lastMin !== null && p.lastMin !== mins;
        setDigits(p.min, pad(mins), animate);
        setDigits(p.sec, pad(secs), animate);
        p.lastMin = mins;

        if (urgent !== p.lastUrgent) {
          p.cd.classList.toggle('is-urgent', urgent);
          p.label.textContent = urgent ? 'まもなく発車' : '出発まで';
          p.lastUrgent = urgent;
        }

        // 次の便が変わったら、その時台のチップを並べ直す
        var key = next.hour + ':' + next.minute;
        if (key !== p.lastNext) {
          var html = '<span class="zc-chips__hour">' + pad(next.hour) + ' :</span>';
          BUS[dir][next.hour].forEach(function (m) {
            var at = next.hour * 3600 + m * 60;
            var cls = 'zc-chip';
            if (m === next.minute) cls += ' is-next';
            else if (at < now) cls += ' is-past';
            html += '<span class="' + cls + '">' + pad(m) + '</span>';
          });
          p.chips.innerHTML = html;
          p.lastNext = key;
        }
      });
    }

    function setDir(dir) {
      var prev = card.getAttribute('data-dir');
      if (prev === dir) return;
      card.setAttribute('data-dir', dir);

      // 挿絵：.id(flipped) で差し替わる。入る側と出る側で向きが違う
      //   大学行き → 相原駅行き … 古い絵は左へ抜け、新しい絵は左から入る
      //   相原駅行き → 大学行き … 古い絵は右へ抜け、新しい絵は右から入る
      var toSta = dir === 'sta';
      var incoming = illus[dir];
      var outgoing = illus[prev];
      if (outgoing) {
        outgoing.classList.remove('is-in');
        outgoing.style.transform = toSta ? AWAY_L : AWAY_R;
      }
      if (incoming) {
        place(incoming, { transform: toSta ? AWAY_L : AWAY_R });
        incoming.style.transform = '';
        incoming.classList.add('is-in');
      }
    }

    var lastSecond = -1;
    var player = new Player(card, 12000, [
      { at: 0, fn: function () { setDir('uni'); } },
      { at: 6000, fn: function () { setDir('sta'); } }
    ], function (total) {
      var second = Math.floor(total / 1000);
      if (second === lastSecond) return;
      lastSecond = second;
      var span = DEMO_END - DEMO_START;
      render(DEMO_START + (second % span));
    });

    render(DEMO_START);
    players.push(player);
  }

  /* =========================================================
     2. 学食メニュー：指で弾いてスクロールする
     ========================================================= */
  function initFood(card) {
    var menu = card.querySelector('[data-zc-menu]');
    var list = card.querySelector('[data-zc-list]');
    var bar = card.querySelector('[data-zc-sb]');
    if (!menu || !list || !bar) return;

    // 全体を --pt で等倍に伸縮しているので、比率は画面幅によらず一定。
    // 移動量は「自分の高さに対する %」で持たせ、拡大縮小しても崩れないようにする
    function metrics() {
      var view = menu.clientHeight;
      var content = list.offsetHeight;
      var inset = parseFloat(window.getComputedStyle(bar).top) || 0;
      var track = view - inset * 2;
      var len = Math.max(track * view / content, track * 0.18);
      return { view: view, content: content, track: track, len: len };
    }

    function scrollTo(frac) {
      var m = metrics();
      if (!m.content || m.content <= m.view) return;
      var max = m.content - m.view;
      list.style.transform = 'translateY(' + (-frac * max / m.content * 100).toFixed(3) + '%)';
      bar.style.height = (m.len / m.view * 100).toFixed(3) + '%';
      bar.style.transform = 'translateY(' + (frac * (m.track - m.len) / m.len * 100).toFixed(3) + '%)';
    }

    function indicator(on) {
      menu.classList.toggle('is-scrolling', on);
    }

    var player = new Player(card, 12000, [
      { at: 0, fn: function () { scrollTo(0); } },
      { at: 2000, fn: function () { indicator(true); scrollTo(0.42); } },
      { at: 4300, fn: function () { scrollTo(1); } },
      { at: 6800, fn: function () { scrollTo(0); } },
      { at: 8700, fn: function () { indicator(false); } }
    ]);
    players.push(player);
  }

  /* =========================================================
     3. 予定：時間割 ⇄ 年間スケジュール
     ========================================================= */
  function initEdu(card) {
    var annual = card.querySelector('[data-zc-annual]');
    var view = annual ? annual.parentNode : null;

    function setTab(tab) {
      card.setAttribute('data-tab', tab);
    }

    function scrollAnnual(frac, instant) {
      if (!annual || !view) return;
      var max = annual.offsetHeight - view.clientHeight;
      var value = max > 0 ? (-frac * max / annual.offsetHeight * 100).toFixed(3) + '%' : '0';
      if (instant) place(annual, { transform: 'translateY(' + value + ')' });
      else annual.style.transform = 'translateY(' + value + ')';
    }

    var player = new Player(card, 12000, [
      { at: 0, fn: function () { setTab('timetable'); } },
      { at: 4000, fn: function () { setTab('annual'); } },
      { at: 5600, fn: function () { scrollAnnual(1); } },
      { at: 8800, fn: function () { setTab('timetable'); } },
      // 時間割に戻りきってから、見えないところで先頭へ戻しておく
      { at: 9600, fn: function () { scrollAnnual(0, true); } }
    ]);
    players.push(player);
  }

  /* ========================================================= */
  Array.prototype.forEach.call(cards, function (card) {
    var kind = card.getAttribute('data-zc');
    if (kind === 'bus') initBus(card);
    else if (kind === 'food') initFood(card);
    else if (kind === 'edu') initEdu(card);
  });

  if (!players.length) return;

  // 画面に入ったら動かし、出たら止める
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        players.forEach(function (p) {
          if (p.el === entry.target) p.setVisible(entry.isIntersecting);
        });
      });
    }, { threshold: 0.35 });
    players.forEach(function (p) { io.observe(p.el); });
  } else {
    players.forEach(function (p) { p.setVisible(true); });
  }

  document.addEventListener('visibilitychange', function () {
    players.forEach(function (p) { p.update(); });
  });
})();
