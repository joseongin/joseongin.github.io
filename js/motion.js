/* 조성인안경원 공통 모션: 부드러운 스크롤, 제목 올라오기, 사진 커튼 열기, 숫자 굴리기
   글 내용은 건드리지 않고, 보이는 방식만 바꿉니다. */
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) return;
  const root = document.documentElement;
  const mobileMotion = window.matchMedia('(hover: none), (max-width: 820px)');
  root.classList.add('motion-ready');

  const homeArrivals = mobileMotion.matches ? document.querySelectorAll('[data-home-arrival]') : [];
  if (homeArrivals.length) {
    const enter = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio } of entries) {
        if (intersectionRatio >= .2 && !document.hidden) target.classList.add('home-arrived');
      }
    }, { rootMargin: '-72px 0px -40px', threshold: .2 });
    const leave = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) target.classList.remove('home-arrived');
      }
    }, { rootMargin: '96px 0px' });
    homeArrivals.forEach(section => {
      enter.observe(section);
      leave.observe(section);
    });
  }

  const wavefrontCenter = mobileMotion.matches && document.querySelector('.bp-center');
  if (wavefrontCenter) {
    const stage = wavefrontCenter.parentElement;
    const images = [...stage.querySelectorAll('img')];
    let centered = false;
    let centerObserver, previousHeight, resizeTimer;

    const startWavefront = () => {
      if (centered && !document.hidden && images.every(img => img.complete && img.naturalWidth)) {
        stage.classList.add('bp-running');
      }
    };
    images.forEach(img => img.addEventListener('load', startWavefront, { once: true }));

    const watchCenter = () => {
      const height = window.innerHeight;
      if (height === previousHeight) return;
      previousHeight = height;
      centered = false;
      centerObserver?.disconnect();
      // Use viewport height for the focus band, including short in-app browser windows.
      const top = Math.round(height * .44);
      const bottom = Math.round(height * .42);
      centerObserver = new IntersectionObserver(([entry]) => {
        centered = entry.isIntersecting;
        startWavefront();
      }, { rootMargin: '-' + top + 'px 0px -' + bottom + 'px 0px' });
      centerObserver.observe(wavefrontCenter);
    };
    watchCenter();

    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) return;
      centered = false;
      stage.classList.remove('bp-running');
    }, { rootMargin: '-72px 0px 0px' }).observe(stage);
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(watchCenter, 90);
    }, { passive: true });
    document.addEventListener('visibilitychange', startWavefront);
  }

  /* 페이지가 다 열려 전환 효과가 켜진 뒤에 움직임 시작 */
  const afterReady = fn => {
    const run = () => setTimeout(fn, 180);
    if (document.readyState === 'complete') run(); else window.addEventListener('load', run, { once: true });
  };

  /* 1. 부드러운 스크롤 (마우스를 쓰는 PC에서만) */
  if (!mobileMotion.matches && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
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
  const photos = mobileMotion.matches ? [] : [...document.querySelectorAll('body img')].filter(img =>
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
    photoObserver.observe(img.parentElement);
  });

  /* 5. 설계도 → 실제 장비: 스크롤 위치에 맞춰 선이 그려지고, 스캔선이 지나가며 사진으로 바뀜 */
  const morphs = [...document.querySelectorAll('.bp-stage')];
  if (morphs.length && !mobileMotion.matches) {
    const clamp01 = v => Math.min(1, Math.max(0, v));
    const visible = new Set();
    let ticking = false;
    const update = () => {
      ticking = false;
      if (mobileMotion.matches) return;
      const vh = window.innerHeight;
      visible.forEach(el => {
        const r = el.getBoundingClientRect();
        const start = vh * 0.92;                  /* 아래에서 들어오기 시작할 때 */
        const end = vh * 0.42 - r.height * 0.5;   /* 화면 가운데보다 조금 위에 왔을 때 */
        const p = clamp01((start - r.top) / (start - end));
        el.style.setProperty('--draw', clamp01(p / 0.42).toFixed(4));
        el.style.setProperty('--swap', clamp01((p - 0.5) / 0.45).toFixed(4));
      });
    };
    const onScroll = () => { if (!mobileMotion.matches && visible.size && !ticking) { ticking = true; requestAnimationFrame(update); } };
    const observer = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) visible.add(target);
        else visible.delete(target);
      });
      onScroll();
    }, { rootMargin: '65% 0px' });
    morphs.forEach(el => observer.observe(el));
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
  }

  /* 6. 임상 전문성 칸: 수료증이 실제 종이처럼 휘어지며 넘어감 (page-flip, MIT) */
  document.querySelectorAll('.intro-certs').forEach(box => {
    const book = box.querySelector('.cert-book');
    const ticks = [...box.querySelectorAll('.cert-ticks i')];
    if (!book) return;
    const real = book.querySelectorAll('.cert-page').length - 1;  // 마지막 장은 첫 장 복사본(이음매 없는 반복용)
    if (real < 2) return;
    const mark = i => ticks.forEach((t, k) => t.classList.toggle('on', k === i % real));
    let pf = null, timer = null, visible = false;
    const mobileBook = mobileMotion.matches;
    const autoInterval = mobileBook ? 3200 : 2000;
    const idleDelay = mobileBook ? 460 : 260;
    const arrivalTime = mobileBook ? 640 : 760;
    const manualTime = mobileBook ? 580 : 480;
    const autoTime = mobileBook ? 720 : 900;
    const enterRatio = 0.32, leaveRatio = 0.08;
    let touching = false;
    let lastScroll = 0;
    let arrivalCorner = null, manualTurn = false;
    let preparation;
    const isIdle = () => !touching && performance.now() - lastScroll >= idleDelay;
    const updateTouch = event => {
      touching = event.touches.length > 0;
      if (visible) lastScroll = performance.now();
    };
    if (mobileBook) {
      for (const event of ['touchstart', 'touchend', 'touchcancel']) {
        window.addEventListener(event, updateTouch, { passive: true });
      }
    }
    window.addEventListener('scroll', () => {
      if (visible) lastScroll = performance.now();
    }, { passive: true });
    const turn = (duration, corner = 'bottom') => {
      if (!pf || document.hidden || pf.getState() !== 'read') return false;
      pf.getSettings().flippingTime = duration;
      pf.flipNext(corner);
      return pf.getState() === 'flipping';
    };
    const restart = () => {
      clearInterval(timer);
      timer = visible && pf && !document.hidden ? setInterval(() => {
        if (!arrivalCorner && isIdle()) turn(autoTime);
      }, autoInterval) : null;
    };
    const turnOnArrival = () => {
      if (!visible || !arrivalCorner || !turn(arrivalTime, arrivalCorner)) return;
      arrivalCorner = null;
    };
    const build = () => {
      const st = book.getBoundingClientRect();
      pf = new window.St.PageFlip(book, {
        width: Math.round(st.width), height: Math.round(st.height), size: 'fixed',
        usePortrait: true, showCover: false, drawShadow: true,
        maxShadowOpacity: mobileBook ? .16 : .38,
        flippingTime: autoTime, useMouseEvents: false, showPageCorners: false, autoSize: true,
        mobileScrollSupport: true, renderOnDemand: true, easePageTurns: mobileBook
      });
      pf.loadFromHTML(book.querySelectorAll('.cert-page'));
      book.classList.add('is-ready');
      // 처음 만든 크기를 기준으로, 화면 크기가 바뀌면 통째로 확대/축소
      const initialWidth = st.width;
      book.style.width = initialWidth + 'px'; book.style.height = st.height + 'px';
      book.style.transformOrigin = '0 0';
      const stage = book.parentElement;
      const fit = width => {
        book.style.transform = Math.abs(width - initialWidth) < .5 ? '' : 'scale(' + width / initialWidth + ')';
      };
      if ('ResizeObserver' in window) {
        new ResizeObserver(([entry]) => fit(entry.contentRect.width)).observe(stage);
      } else {
        window.addEventListener('resize', () => fit(stage.getBoundingClientRect().width));
      }
      pf.on('flip', e => {
        mark(e.data);
        if (e.data >= real) setTimeout(() => {
          pf.turnToPage(0);
          turnOnArrival();
        }, 30);
      });
      pf.on('changeState', event => {
        if (event.data === 'read' && arrivalCorner) requestAnimationFrame(turnOnArrival);
      });
    };

    function prepare() {
      if (preparation) return;
      const library = window.St?.PageFlip ? Promise.resolve() : new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'js/vendor/page-flip.browser.js?v=3';
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
      });
      const images = [...book.querySelectorAll('img')].map(img => {
        img.loading = 'eager';
        return img.decode?.().catch(() => {});
      });
      preparation = Promise.all([library, ...images]).then(() => {
        build();
        if (manualTurn) {
          manualTurn = false;
          advance();
        } else {
          turnOnArrival();
          restart();
        }
      }).catch(() => {
        box.removeAttribute('role');
        box.removeAttribute('aria-label');
        box.removeAttribute('tabindex');
      });
    }

    function advance() {
      arrivalCorner = null;
      if (!pf) { manualTurn = true; prepare(); return; }
      turn(manualTime);
      restart();
    }
    box.setAttribute('role', 'button');
    box.setAttribute('aria-label', '다음 수료증 보기');
    box.tabIndex = 0;
    box.addEventListener('click', advance);
    box.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        advance();
      }
    });
    const nearby = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      nearby.disconnect();
      prepare();
    }, { rootMargin: '420px 0px' });
    nearby.observe(box);

    new IntersectionObserver(([entry]) => {
      const inView = visible ? entry.intersectionRatio > leaveRatio : entry.intersectionRatio >= enterRatio;
      if (visible === inView) return;
      visible = inView;
      arrivalCorner = null;
      if (visible) {
        arrivalCorner = entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0) ? 'bottom' : 'top';
        prepare();
        turnOnArrival();
      }
      restart();
    }, { rootMargin: '-72px 0px -24px', threshold: [leaveRatio, enterRatio] }).observe(box);
    document.addEventListener('visibilitychange', () => {
      turnOnArrival();
      restart();
    });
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
  (mobileMotion.matches ? [] : document.querySelectorAll(numSel)).forEach(el => {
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
  const ctx = mobileMotion.matches ? null : ipfCanvas?.getContext('2d');
  if (ctx) {
    ipf.classList.add('is-js');
    const pin = ipf.querySelector('.ipf-pin');
    const lastFrame = 96;
    const anchorFrames = [0, 16, 32, 48, 64, 80, lastFrame];
    const desktopFrames = Array.from({ length: lastFrame + 1 }, (_, index) => index);
    const parts = [ipf.querySelector('.ipf-eyebrow'), ipf.querySelector('.ipf-title'), ...ipf.querySelectorAll('.ipf-stats li')];
    const marks = [0.0, 0.03, 0.56, 0.64, 0.72];
    const sequence = { pending: 0, requested: new Set(), ready: new Map() };
    let current = -1, near = false, ticking = false;
    let pinHeight = 0;

    const size = () => {
      if (!near || mobileMotion.matches) return;
      pinHeight = pin.offsetHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(ipfCanvas.clientWidth * dpr);
      const height = Math.round(ipfCanvas.clientHeight * dpr);
      if (width !== ipfCanvas.width || height !== ipfCanvas.height) {
        ipf.classList.remove('is-scrub');
        ipfCanvas.width = width;
        ipfCanvas.height = height;
        current = -1;
      }
      queue();
    };

    const requestFrames = (set, target) => {
      if (set.pending >= 6) return;
      const nearby = [target];
      for (let offset = 1; offset <= 10; offset++) {
        nearby.push(target + offset, target - offset);
      }
      const priority = [...nearby.slice(0, 3), ...anchorFrames, ...nearby.slice(3), ...desktopFrames];
      for (const index of priority) {
        if (set.pending >= 6) break;
        if (index < 0 || index > lastFrame || set.requested.has(index)) continue;
        set.requested.add(index);
        set.pending++;
        const image = new Image();
        image.decoding = 'async';
        const finish = loaded => {
          set.pending--;
          if (loaded) set.ready.set(index, image);
          queue();
        };
        image.onload = async () => {
          if (image.decode) await image.decode().catch(() => {});
          finish(image.naturalWidth > 0);
        };
        image.onerror = () => finish(false);
        image.src = `img/ipf/d/${String(index + 1).padStart(3, '0')}.webp`;
      }
    };

    const draw = (set, target) => {
      let nearest = current;
      let distance = set.ready.has(current) ? Math.abs(current - target) : Infinity;
      for (const index of set.ready.keys()) {
        if (Math.abs(index - target) >= distance) continue;
        distance = Math.abs(index - target);
        nearest = index;
      }
      const im = set.ready.get(nearest);
      if (!im || nearest === current) return;
      const cw = ipfCanvas.width, ch = ipfCanvas.height, iw = im.naturalWidth, ih = im.naturalHeight;
      if (!cw || !ch) return;
      const sc = Math.max(cw / iw, ch / ih), w = iw * sc, h = ih * sc;
      ctx.drawImage(im, (cw - w) * 0.7, (ch - h) / 2, w, h);
      current = nearest;
      ipf.classList.add('is-scrub');
    };

    const update = () => {
      ticking = false;
      if (!near || !pinHeight || document.hidden || mobileMotion.matches) return;
      const r = ipf.getBoundingClientRect();
      const distance = Math.max(1, r.height - pinHeight);
      const p = Math.min(1, Math.max(0, -r.top / distance));
      const target = Math.round(Math.min(1, p / 0.86) * lastFrame);
      requestFrames(sequence, target);
      if (r.bottom > 0 && r.top < pinHeight) draw(sequence, target);
      const seen = r.top < pinHeight * 0.35;
      parts.forEach((el, i) => el?.classList.toggle('on', seen && p >= marks[i]));
    };
    const queue = () => {
      if (near && !ticking && !document.hidden && !mobileMotion.matches) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      if (near) size();
    }, { rootMargin: '85% 0px' }).observe(ipf);
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(pin);
    else window.addEventListener('resize', size);
    mobileMotion.addEventListener('change', size);
    document.addEventListener('visibilitychange', queue);
    window.addEventListener('scroll', queue, { passive: true });
  }
})();
