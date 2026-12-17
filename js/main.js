/* ===========================================================
   main.js — ZONAVI プロモーションサイト
   -----------------------------------------------------------
   1. モバイルメニューの開閉
   2. スクロールに応じた出現アニメーション
   3. モックアップ内のバスカウントダウン
   4. （欠番）カードの動画の再生制御 → js/app-cards.js に移した
   5. 背景の固定 / 追従の切り替え
   6. セクションを 1 画面に収める
   7. 比較ブロックの登場アニメーション
   8. フッターの年号
   =========================================================== */
(function () {
  'use strict';

  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* =========================================================
     1. モバイルメニューの開閉
     ========================================================= */
  function initNavToggle() {
    var toggle = document.getElementById('navToggle');
    var nav = document.getElementById('globalNav');
    if (!toggle || !nav) return;

    var label = toggle.querySelector('.visually-hidden');
    var icon = toggle.querySelector('.material-symbols-rounded');

    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      if (icon) icon.textContent = open ? 'close' : 'menu';
      if (label) label.textContent = open ? 'メニューを閉じる' : 'メニューを開く';
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    // メニュー内のリンクを押したら閉じる
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setOpen(false);
    });

    // Esc で閉じる
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });

    // PC 幅に戻したときに開きっぱなしにしない
    var desktop = window.matchMedia('(min-width: 769px)');
    var onChange = function (event) {
      if (event.matches) setOpen(false);
    };
    if (typeof desktop.addEventListener === 'function') {
      desktop.addEventListener('change', onChange);
    } else if (typeof desktop.addListener === 'function') {
      desktop.addListener(onChange);
    }
  }

  /* =========================================================
     2. 出現アニメーション
     1 画面 = 1 セクションのスナップ構成なので、スクロール位置から
     「今ビューポートに入っているか」を直接判定する。
     IntersectionObserver は配信タイミングが環境に左右され、
     セクションが表示されたのに中身が出ないことがあったため使わない。
     ========================================================= */
  function initReveal() {
    var targets = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    if (!targets.length) return;

    function revealAll() {
      targets.forEach(function (el) { el.classList.add('is-visible'); });
      targets = [];
    }

    if (prefersReducedMotion) {
      revealAll();
      return;
    }

    // 同じ行のカードが少しずつ遅れて出るようにする
    targets.forEach(function (el, index) {
      el.style.transitionDelay = (index % 3) * 70 + 'ms';
    });

    // 画面に入ったら出し、画面から完全に出たら元に戻す。
    // 戻ってくるたびに PV のようにもう一度入ってくる
    var all = targets.slice();
    function check() {
      var vh = window.innerHeight || document.documentElement.clientHeight;
      all.forEach(function (el) {
        var rect = el.getBoundingClientRect();
        var inView = rect.top < vh * 0.92 && rect.bottom > 0;
        var away = rect.bottom <= 0 || rect.top >= vh;
        if (inView) el.classList.add('is-visible');
        else if (away) el.classList.remove('is-visible');
      });
      targets = all.filter(function (el) { return !el.classList.contains('is-visible'); });
    }

    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        check();
        ticking = false;
      });
    }

    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('load', check);

    // 何らかの理由で判定が働かなかった場合でも、
    // 中身が見えないまま残らないようにする保険
    window.setTimeout(function () {
      if (targets.length) check();
    }, 2500);
  }

  /* =========================================================
     3. バスカウントダウン
     モックアップ内の「出発まで ◯分◯秒」を実際に動かす。
     0 になったら次の便として初期値に戻す。
     ========================================================= */
  function initCountdown() {
    var blocks = document.querySelectorAll('[data-countdown]');
    if (!blocks.length || prefersReducedMotion) return;

    var timers = [];

    Array.prototype.forEach.call(blocks, function (block) {
      var minEl = block.querySelector('[data-countdown-min]');
      var secEl = block.querySelector('[data-countdown-sec]');
      if (!minEl || !secEl) return;

      var start = parseInt(block.getAttribute('data-countdown-from'), 10);
      if (isNaN(start) || start <= 0) start = 673; // 11分13秒

      timers.push({ block: block, minEl: minEl, secEl: secEl, start: start, left: start });
    });

    if (!timers.length) return;

    function pad(value) {
      return value < 10 ? '0' + value : String(value);
    }

    function render(timer) {
      timer.minEl.textContent = pad(Math.floor(timer.left / 60));
      timer.secEl.textContent = pad(timer.left % 60);
    }

    function tick() {
      timers.forEach(function (timer) {
        timer.left -= 1;
        if (timer.left < 0) timer.left = timer.start; // 次の便へ
        render(timer);
      });
    }

    timers.forEach(render);

    var intervalId = window.setInterval(tick, 1000);

    // 非表示タブでは止める
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        window.clearInterval(intervalId);
      } else {
        window.clearInterval(intervalId);
        intervalId = window.setInterval(tick, 1000);
      }
    });
  }

  /* =========================================================
     5. 背景の振る舞いを切り替える
     ヒーロー → 2 画面目の間だけは背景も一緒にスクロールさせ、
     そこから先は固定して要素だけを動かす。
     ヒーローを抜けきった位置で両者はぴったり重なるので、
     切り替わりは目に見えない。
     ========================================================= */
  function initBackgroundMode() {
    var hero = document.querySelector('.hero');
    var root = document.documentElement;
    if (!hero) return;

    var ticking = false;

    function update() {
      // ヒーローの高さ = 1 画面ぶん
      var threshold = hero.offsetHeight;
      root.classList.toggle('is-bg-scroll', window.scrollY < threshold - 1);
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });

    window.addEventListener('resize', update);
    update();
  }

  /* =========================================================
     6. セクションを 1 画面に収める
     CSS のブレークポイントで大枠は合わせてあるが、端末や
     文字サイズ設定によってはわずかにはみ出すことがある。
     その分だけ中身を縮小して、1 画面 = 1 セクションを保証する。
     （JS が動かない環境でも CSS だけで概ね収まる作りにしてある）
     ========================================================= */
  function initSectionFit() {
    var sections = document.querySelectorAll('.section');
    if (!sections.length) return;

    var MIN_SCALE = 0.55; // これ以上縮めると読みづらいので下限を設ける

    // 収めるのに必要な縮小率を返す（縮小不要なら 1）
    function neededScale(section) {
      var box = section.querySelector('.container');
      if (!box) return 1;

      // 計測前にいったん等倍へ戻す
      box.style.transform = '';
      box.style.transformOrigin = '';

      var styles = window.getComputedStyle(section);
      var available = section.clientHeight
        - parseFloat(styles.paddingTop)
        - parseFloat(styles.paddingBottom);
      var needed = box.scrollHeight;

      if (!available || !needed || needed <= available + 1) return 1;
      return Math.max(MIN_SCALE, available / needed);
    }

    function applyScale(section, scale) {
      var box = section.querySelector('.container');
      if (!box) return;
      if (scale < 1) {
        box.style.transformOrigin = 'center center';
        box.style.transform = 'scale(' + scale + ')';
      } else {
        box.style.transform = '';
        box.style.transformOrigin = '';
      }
    }

    // 見出しを持つセクションどうしで中身の高さを揃える。
    // 高さが同じなら、上下中央に置いたときに見出しの位置も揃う。
    function equalizeBlocks() {
      var withHead = Array.prototype.filter.call(sections, function (sec) {
        return sec.querySelector('.section-head');
      });
      if (withHead.length < 2) return;

      var boxes = withHead.map(function (sec) { return sec.querySelector('.container'); });

      // 計測前に揃えた高さを解除して、本来の高さに戻す
      boxes.forEach(function (box) { box.style.minHeight = ''; });

      var tallest = 0;
      boxes.forEach(function (box) {
        if (box.scrollHeight > tallest) tallest = box.scrollHeight;
      });
      if (!tallest) return;

      // 一番高いセクションに合わせる。画面に収まらない高さでも構わない。
      // 収まらないぶんは、このあと全セクション共通の scale() で縮める。
      // ここで「収まる高さ」に丸めてしまうと、元から高いセクションだけ
      // 丸めが効かず、見出しの位置がずれる。
      boxes.forEach(function (box) { box.style.minHeight = tallest + 'px'; });
    }

    // 「もっと身近に、新しい体験を。」は 2 画面続き、見出しだけ据え置く。
    // 浮かせた見出し（.duo__head）を、セクションの中の見出しと
    // ぴったり同じ位置・同じ大きさに合わせる。
    function syncDuoHead() {
      var duo = document.querySelector('.duo__head');
      if (!duo) return;
      var sec = document.getElementById('experience');
      var ghost = sec && sec.querySelector('.section-head');
      var box = sec && sec.querySelector('.container');
      if (!ghost || !box) return;

      var m = (box.style.transform || '').match(/scale\(([\d.]+)\)/);
      var scale = m ? parseFloat(m[1]) : 1;
      var top = ghost.getBoundingClientRect().top - sec.getBoundingClientRect().top;

      var root = document.documentElement;
      root.style.setProperty('--duo-head-top', Math.round(top * 100) / 100 + 'px');
      root.style.setProperty('--duo-head-scale', String(scale));
    }

    // 最後の画面は「CTA + フッター」で 1 画面。
    // フッターの高さは幅によって変わるので、実測して CSS に返す。
    function syncFooterHeight() {
      var footer = document.querySelector('.site-footer');
      if (!footer) return;
      document.documentElement.style.setProperty(
        '--footer-h', Math.ceil(footer.getBoundingClientRect().height) + 'px');
    }

    // min-height を当てた直後は再レイアウトが入り、
    // 1 回の計測だと高さが確定しきらないことがある。2 周させて収束させる。
    function fitAll() {
      fitPass();
      fitPass();
    }

    // 比較ブロックの端末画像は、影のぶん枠が大きいまま position:absolute で
    // 敷いてある。はみ出した透明な余白まで scrollHeight に含まれてしまうと
    // 「中身が入りきらない」と誤判定して全セクションが縮むので、
    // 計測のあいだだけ画像を外す（絶対配置なのでレイアウトは動かない）。
    function fitPass() {
      var root = document.documentElement;
      root.classList.add('is-measuring');
      try {
        measurePass();
      } finally {
        root.classList.remove('is-measuring');
      }
    }

    function measurePass() {
      syncFooterHeight();
      equalizeBlocks();

      var withHead = [];
      var others = [];
      Array.prototype.forEach.call(sections, function (sec) {
        (sec.querySelector('.section-head') ? withHead : others).push(sec);
      });

      // 見出しを持つセクションは縮小率も揃える。
      // 個別に縮めると、高さを揃えた意味がなくなって見出しの位置がずれる。
      var shared = 1;
      withHead.forEach(function (sec) {
        var k = neededScale(sec);
        if (k < shared) shared = k;
      });
      withHead.forEach(function (sec) { applyScale(sec, shared); });

      others.forEach(function (sec) { applyScale(sec, neededScale(sec)); });

      syncDuoHead();
    }

    fitAll();

    // 画像の読み込みで高さが変わることがあるので、読み込み完了後にもう一度
    window.addEventListener('load', fitAll);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(fitAll);
    }

    var resizeTimer;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(fitAll, 150);
    });
  }

  /* =========================================================
     7. 比較ブロックの登場アニメーション
     左のスマホ → Before の列 → 項目名 → After の列 → 右のスマホ → 矢印
     ========================================================= */
  function initCompareIntro() {
    var compare = document.querySelector('.compare');
    if (!compare) return;
    var section = compare.closest('.section');
    if (!section || prefersReducedMotion) return;

    // 出る前の状態にするのはここ。JS が無効なら最初から出たままになる
    compare.classList.add('is-armed');

    var wasVisible = false;

    function check() {
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var rect = section.getBoundingClientRect();
      // 画面の中央がこのセクションの中にあるか＝この画面を見ているか
      var visible = rect.top < vh * 0.5 && rect.bottom > vh * 0.5;

      if (visible && !wasVisible) {
        // いったん外してリフローを挟まないと、2 回目以降に再生されない
        compare.classList.remove('is-playing');
        void compare.offsetWidth;
        compare.classList.add('is-playing');
      } else if (!visible && wasVisible) {
        // 画面から出たら出る前に戻す（戻ってきたときに頭から流すため）
        compare.classList.remove('is-playing');
      }
      wasVisible = visible;
    }

    // カード動画と同じ理由で rAF を挟まず直接見る
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    window.addEventListener('load', check);
    check();
  }

  /* =========================================================
     8. フッターの年号
     ========================================================= */
  function initYear() {
    var slots = document.querySelectorAll('[data-current-year]');
    var year = String(new Date().getFullYear());
    Array.prototype.forEach.call(slots, function (el) {
      el.textContent = year;
    });
  }

  /* ========================================================= */
  function init() {
    initNavToggle();
    initReveal();
    initCountdown();
    initBackgroundMode();
    initSectionFit();
    initCompareIntro();
    initYear();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
