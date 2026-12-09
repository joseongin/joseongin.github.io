(() => {
  const mobile = window.matchMedia('(hover: none), (max-width: 820px)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const observeVisibility = 'IntersectionObserver' in window;
  const hero = { video: document.getElementById('hero-video'), visible: !observeVisibility };
  const zeiss = { video: document.getElementById('ipf-video'), visible: false };
  const zeissSection = zeiss.video.closest('.ipf');

  function play(scene) {
    const { video } = scene;
    if (scene.failed || scene.blocked || !video.paused || scene.playRequest) return;
    if (!video.hasAttribute('src')) {
      video.muted = true;
      video.src = (mobile.matches && video.dataset.mobileSrc) || video.dataset.src;
    }

    const request = video.play();
    if (!request) return;
    scene.playRequest = request;
    request.then(() => {
      if (scene.playRequest === request) scene.playRequest = null;
    }, error => {
      if (scene.playRequest !== request) return;
      scene.playRequest = null;
      if (error.name === 'NotAllowedError') scene.blocked = true;
    });
  }

  function syncPlayback() {
    let active = null;
    if (!document.hidden && !reduced.matches) {
      if (mobile.matches && zeiss.visible) active = zeiss;
      else if (hero.visible) active = hero;
    }

    for (const scene of [hero, zeiss]) {
      if (scene === active) continue;
      scene.playRequest = null;
      if (!scene.video.paused) scene.video.pause();
    }
    if (active) play(active);
  }

  hero.video.addEventListener('error', () => {
    hero.failed = true;
    hero.video.removeAttribute('src');
    hero.video.load();
  }, { once: true });
  zeiss.video.addEventListener('error', () => {
    zeiss.failed = true;
    zeissSection.classList.remove('is-video-ready');
  }, { once: true });
  zeiss.video.addEventListener('playing', () => zeissSection.classList.add('is-video-ready'));

  if (observeVisibility) {
    // Give each scene room at the viewport edge before changing playback.
    const observer = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio: ratio } of entries) {
        const scene = target === hero.video ? hero : zeiss;
        if (scene === zeiss && ratio <= .01) {
          zeissSection.classList.remove('is-video-ready');
        }
        if (scene.visible && ratio <= .12) {
          scene.visible = false;
          scene.blocked = false;
        }
        const enter = scene === zeiss ? .5 : (mobile.matches ? .32 : .2);
        if (ratio >= enter) scene.visible = true;
      }
      syncPlayback();
    }, { threshold: [.01, .12, .2, .32, .5] });
    observer.observe(hero.video);
    observer.observe(zeiss.video);
  }
  mobile.addEventListener('change', syncPlayback);
  reduced.addEventListener('change', syncPlayback);
  document.addEventListener('visibilitychange', syncPlayback);
  syncPlayback();
})();
