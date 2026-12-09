/* 조성인안경원 공통 모션: 부드러운 스크롤, 제목 올라오기, 사진 커튼 열기, 숫자 굴리기
   글 내용은 건드리지 않고, 보이는 방식만 바꿉니다. */
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) return;
  const root = document.documentElement;
  root.classList.add('motion-ready');
  /* 페이지가 다 열려 전환 효과가 켜진 뒤에 움직임 시작 */
  const afterReady = fn => {
    const run = () => setTimeout(fn, 180);
    if (document.readyState === 'complete') run(); else window.addEventListener('load', run, { once: true });
  };

  /* 1. 부드러운 스크롤 (마우스를 쓰는 PC에서만) */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.min.js';
    s.async = true;
    s.onload = () => {
      if (!window.Lenis) return;
      const lenis = new window.Lenis({ duration: 1.15, easing: t => 1 - Math.pow(1 - t, 4), smoothWheel: true });
      const raf = time => { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    };
    document.head.appendChild(s);
  }

  /* 2. 하위 페이지 제목: 줄마다 가림막 아래에서 올라오기 (홈 제목은 HTML에 이미 나뉘어 있음) */
  document.querySelectorAll('.page-hero-title, .eq-hero-title, .svc-hero-title').forEach(h => {
    if (h.querySelector('.hero-title-line')) return;
    const groups = [[]];
    [...h.childNodes].forEach(n => {
      if (n.nodeName === 'BR') groups.push([]);
      else groups[groups.length - 1].push(n);
    });
    h.textContent = '';
    groups.forEach(nodes => {
      if (!nodes.some(n => n.textContent.trim())) return;
      const line = document.createElement('span');
      line.className = 'hero-title-line';
      const inner = document.createElement('span');
      inner.className = 'hero-line-in';
      nodes.forEach(n => inner.appendChild(n));
      line.appendChild(inner);
      h.appendChild(line);
    });
    h.classList.add('has-lines');
  });

  /* 3. 사진 커튼 열기 */
  const skip = 'nav, header, footer, .modal, .drawer, .lecture-frames, .map-wrap, .bp-stage, .ipf, .intro-certs, [class*="logo"]';
  const photos = [...document.querySelectorAll('body img')].filter(img =>
    !img.closest(skip) && !img.closest('.hero-bg') && img.parentElement && img.parentElement.tagName !== 'A'
  );
  const photoObserver = new IntersectionObserver(entries => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      photoObserver.unobserve(target);
      target.querySelectorAll(':scope > .curtain').forEach(c => c.classList.add('is-open'));
    });
  }, { rootMargin: '0px 0px -12% 0px' });
  /* 페이지를 열자마자 보이는 사진은 커튼 없이 바로 보여줌 (첫 화면에서 여러 개가 한꺼번에 움직이지 않게) */
  const firstScreen = window.innerHeight * 0.9;
  photos.filter(img => img.parentElement.getBoundingClientRect().top > firstScreen).forEach((img, i) => {
    img.classList.add('curtain');
    img.style.setProperty('--curtain-delay', `${(i % 3) * 120}ms`);
    img.parentElement.classList.add('curtain-frame');
    /* 가려진 사진 자체는 화면에 안 잡히므로, 사진을 감싼 칸을 지켜봄 */
    afterReady(() => photoObserver.observe(img.parentElement));
  });

  /* 5. 설계도 → 실제 장비: 스크롤 위치에 맞춰 선이 그려지고, 스캔선이 지나가며 사진으로 바뀜 */
  const morphs = [...document.querySelectorAll('.bp-stage')];
  if (morphs.length) {
    const clamp01 = v => Math.min(1, Math.max(0, v));
    let ticking = false;
    const update = () => {
      ticking = false;
      const vh = window.innerHeight;
      morphs.forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) return;
        const start = vh * 0.92;                  /* 아래에서 들어오기 시작할 때 */
        const end = vh * 0.42 - r.height * 0.5;   /* 화면 가운데보다 조금 위에 왔을 때 */
        const p = clamp01((start - r.top) / (start - end));
        el.style.setProperty('--draw', clamp01(p / 0.42).toFixed(4));
        el.style.setProperty('--swap', clamp01((p - 0.5) / 0.45).toFixed(4));
      });
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  /* 6. 임상 전문성 칸: 수료증이 실제 종이처럼 휘어지며 넘어감 (page-flip, MIT) */
  document.querySelectorAll('.intro-certs').forEach(box => {
    const book = box.querySelector('.cert-book');
    const ticks = [...box.querySelectorAll('.cert-ticks i')];
    if (!book) return;
    const real = book.querySelectorAll('.cert-page').length - 1;  // 마지막 장은 첫 장 복사본(이음매 없는 반복용)
    let pf = null, timer = null, visible = false;
    const AUTO = 2000, SLOW = 900, FAST = 480;
    const mark = i => ticks.forEach((t, k) => t.classList.toggle('on', k === i % real));
    const touch = window.matchMedia('(hover: none), (max-width: 820px)').matches;
    let lastScroll = 0;
    window.addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true });
    const turn = fast => {
      if (!pf || pf.getState() !== 'read') return;
      if (!fast && performance.now() - lastScroll < 220) return;  // 스크롤 중에는 넘기지 않음(폰 버벅임 방지)
      pf.getSettings().flippingTime = fast ? FAST : SLOW;
      pf.flipNext('bottom');
    };
    const restart = () => { clearInterval(timer); timer = visible ? setInterval(() => turn(false), AUTO) : null; };
    const build = () => {
      const st = book.getBoundingClientRect();
      pf = new St.PageFlip(book, {
        width: Math.round(st.width), height: Math.round(st.height), size: 'fixed',
        usePortrait: true, showCover: false, drawShadow: !touch, maxShadowOpacity: .38,
        flippingTime: SLOW, useMouseEvents: false, showPageCorners: false, autoSize: true,
        mobileScrollSupport: true
      });
      pf.loadFromHTML(book.querySelectorAll('.cert-page'));
      book.classList.add('is-ready');
      // 처음 만든 크기를 기준으로, 화면 크기가 바뀌면 통째로 확대/축소
      const W0 = st.width;
      book.style.width = W0 + 'px'; book.style.height = st.height + 'px';
      book.style.transformOrigin = '0 0';
      const fit = () => { const w = book.parentElement.getBoundingClientRect().width; book.style.transform = `scale(${w / W0})`; };
      window.addEventListener('resize', fit);
      pf.on('flip', e => {
        mark(e.data);
        if (e.data >= real) setTimeout(() => pf.turnToPage(0), 30);
      });
      kick();
    };
    // 화면에 들어오자마자 첫 장을 바로 한 번 넘겨서 '넘어가는 카드'라는 걸 알려줌
    let kickT = null;
    const kick = () => {
      clearTimeout(kickT); clearInterval(timer);
      if (!visible) return;
      // 스크롤이 멈춘 뒤에 첫 장을 넘김 (스크롤과 동시에 움직이면 폰에서 끊겨 보임)
      const wait = () => {
        const idle = performance.now() - lastScroll;
        if (idle < 260) { kickT = setTimeout(wait, 280 - idle); return; }
        turn(false); restart();
      };
      kickT = setTimeout(wait, 350);
    };
    const load = () => {
      // 이미지를 미리 풀어둔 뒤 시작 → 넘기는 도중 사진 디코딩으로 멈칫하는 것 방지
      const imgs = [...book.querySelectorAll('img')];
      const ready = Promise.all(imgs.map(im => (im.decode ? im.decode().catch(() => {}) : null)));
      if (window.St) { ready.then(build); return; }
      const sc = document.createElement('script');
      sc.src = 'js/vendor/page-flip.browser.js';
      sc.onload = () => ready.then(build);
      document.head.appendChild(sc);
    };
    box.setAttribute('role', 'button');
    box.setAttribute('aria-label', '다음 수료증 보기');
    box.tabIndex = 0;
    const tap = () => { turn(true); restart(); };
    box.addEventListener('click', tap);
    box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
    let loaded = false;
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !loaded) { loaded = true; load(); }
      if (visible && pf) kick(); else if (!visible) { clearTimeout(kickT); restart(); }
    }, { threshold: 0.3 }).observe(box);
  });

  /* 4. 숫자 굴리기 (주행거리계처럼 자리마다 위로 굴러감) */
  const numSel = '.hero-stat-num, .cs-stat-n, .spec-num, .ev-stat-num, .stat-num';
  const makeCol = (d, i) => {
    const col = document.createElement('span');
    col.className = 'odo-col';
    const strip = document.createElement('span');
    strip.className = 'odo-strip';
    strip.innerHTML = Array.from({ length: 10 }, (_, n) => `<span>${n}</span>`).join('');
    strip.style.setProperty('--digit', d);
    strip.style.setProperty('--odo-delay', `${i * 90}ms`);
    col.appendChild(strip);
    return col;
  };
  const counted = [];
  document.querySelectorAll(numSel).forEach(el => {
    const first = el.firstChild;
    if (!first || first.nodeType !== 3 || !/\d/.test(first.nodeValue)) return;
    const text = first.nodeValue.trim();
    el.setAttribute('aria-label', el.textContent.trim().replace(/\s+/g, ' '));
    const odo = document.createElement('span');
    odo.className = 'odo';
    odo.setAttribute('aria-hidden', 'true');
    let col = 0, buf = '';
    const flush = () => { if (buf) { odo.appendChild(document.createTextNode(buf)); buf = ''; } };
    [...text].forEach(ch => {
      if (/\d/.test(ch)) { flush(); odo.appendChild(makeCol(ch, col++)); }
      else buf += ch;
    });
    flush();
    el.replaceChild(odo, first);
    counted.push(el);
  });
  const statObserver = new IntersectionObserver(entries => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      statObserver.unobserve(target);
      target.classList.add('is-counted');
    });
  }, { threshold: 0.4 });
  afterReady(() => counted.forEach(el => statObserver.observe(el)));
  /* 7. ZEISS i.Profiler 장면: 스크롤에 맞춰 영상 프레임 넘기기 */
  const ipf = document.querySelector('.ipf');
  const ipfCanvas = ipf && ipf.querySelector('.ipf-canvas');
  if (ipf && ipfCanvas && ipfCanvas.getContext) {
    ipf.classList.add('is-js');
    const mq = window.matchMedia('(max-width: 820px)');
    const N = 97, ctx = ipfCanvas.getContext('2d');
    const parts = [ipf.querySelector('.ipf-eyebrow'), ipf.querySelector('.ipf-title'), ...ipf.querySelectorAll('.ipf-stats li')];
    const marks = [0.0, 0.03, 0.56, 0.64, 0.72];
    let frames = [], set = '', cur = -1, ticking = false;
    const load = () => {
      const want = mq.matches ? 'm' : 'd';
      if (want === set) return;
      set = want; cur = -1;
      frames = Array.from({ length: N }, (_, i) => {
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => { if (i === 0) ipf.classList.add('is-scrub'); queue(); };
        im.src = `img/ipf/${want}/${String(i + 1).padStart(3, '0')}.webp`;
        return im;
      });
    };
    const size = () => {
      const r = ipfCanvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      ipfCanvas.width = Math.round(r.width * dpr); ipfCanvas.height = Math.round(r.height * dpr);
      cur = -1;
    };
    const draw = idx => {
      let k = idx;
      while (k > 0 && !(frames[k] && frames[k].complete && frames[k].naturalWidth)) k--;
      const im = frames[k];
      if (!im || !im.naturalWidth || k === cur) return;
      cur = k;
      const cw = ipfCanvas.width, ch = ipfCanvas.height, iw = im.naturalWidth, ih = im.naturalHeight;
      const sc = Math.max(cw / iw, ch / ih), w = iw * sc, h = ih * sc;
      const fx = mq.matches ? 0.5 : 0.7;
      ctx.drawImage(im, (cw - w) * fx, (ch - h) / 2, w, h);
    };
    const update = () => {
      ticking = false;
      const r = ipf.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / (span || 1)));
      draw(Math.round(Math.min(1, p / 0.82) * (N - 1)));
      const seen = r.top < window.innerHeight * 0.35;
      parts.forEach((el, i) => el && el.classList.toggle('on', seen && p >= marks[i]));
    };
    const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { load(); size(); queue(); } },
      { rootMargin: '150% 0px' }).observe(ipf);
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', () => { if (set) { load(); size(); queue(); } });
  }
})();
