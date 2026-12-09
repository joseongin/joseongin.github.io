/* 조성인안경원 홈 모션: 부드러운 스크롤, 사진 커튼 열기, 숫자 굴리기 */
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) return;
  const root = document.documentElement;
  root.classList.add('motion-ready');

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

  /* 3. 사진 커튼 열기 */
  const photos = document.querySelectorAll('.intro-photo img, .why-card-img img, .zeiss-band-img img');
  const photoObserver = new IntersectionObserver(entries => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      photoObserver.unobserve(target);
      target.querySelector('.curtain')?.classList.add('is-open');
    });
  }, { rootMargin: '0px 0px -12% 0px' });
  photos.forEach((img, i) => {
    img.classList.add('curtain');
    img.style.setProperty('--curtain-delay', `${(i % 3) * 120}ms`);
    /* 가려진 사진 자체는 화면에 안 잡히므로, 사진을 감싼 칸을 지켜봄 */
    photoObserver.observe(img.parentElement);
  });

  /* 4. 숫자 굴리기 (주행거리계처럼 자리마다 위로 굴러감) */
  const nums = document.querySelectorAll('.hero-stat-num');
  nums.forEach(el => {
    const first = el.firstChild;
    if (!first || first.nodeType !== 3 || !/^\d+/.test(first.nodeValue.trim())) return;
    const text = first.nodeValue.trim();
    const digits = text.match(/^\d+/)[0];
    const rest = text.slice(digits.length);
    el.setAttribute('aria-label', el.textContent.trim());
    const odo = document.createElement('span');
    odo.className = 'odo';
    odo.setAttribute('aria-hidden', 'true');
    [...digits].forEach((d, i) => {
      const col = document.createElement('span');
      col.className = 'odo-col';
      const strip = document.createElement('span');
      strip.className = 'odo-strip';
      strip.innerHTML = Array.from({ length: 10 }, (_, n) => `<span>${n}</span>`).join('');
      strip.style.setProperty('--digit', d);
      strip.style.setProperty('--odo-delay', `${i * 90}ms`);
      col.appendChild(strip);
      odo.appendChild(col);
    });
    if (rest) odo.appendChild(document.createTextNode(rest));
    el.replaceChild(odo, first);
  });
  const statObserver = new IntersectionObserver(entries => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      statObserver.unobserve(target);
      target.classList.add('is-counted');
    });
  }, { threshold: 0.4 });
  document.querySelectorAll('.hero-stats').forEach(s => statObserver.observe(s));
})();
