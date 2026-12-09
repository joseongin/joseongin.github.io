(() => {
  const mobile = window.matchMedia('(hover: none), (max-width: 820px)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const observeVisibility = 'IntersectionObserver' in window;
  const hero = { video: document.getElementById('hero-video'), visible: !observeVisibility };
  const zeiss = { video: document.getElementById('ipf-video'), visible: false };
  const zeissSection = zeiss.video.closest('.ipf');
  const playButton = zeissSection.querySelector('.ipf-video-play');
  let zeissFinished = false;
  let zeissManual = false;

  function updatePlayButton() {
    const needsTap = zeiss.blocked || (reduced.matches && !zeissManual);
    playButton.hidden = !mobile.matches || !zeiss.visible || document.hidden ||
      zeiss.failed || zeissFinished || !needsTap;
  }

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
      if (error.name === 'NotAllowedError') {
        scene.blocked = true;
        updatePlayButton();
      }
    });
  }

  function syncPlayback() {
    let active = null;
    if (!document.hidden) {
      if (mobile.matches && zeiss.visible && (!reduced.matches || zeissManual)) active = zeiss;
      else if (hero.visible && !reduced.matches) active = hero;
    }

    for (const scene of [hero, zeiss]) {
      if (scene === active) continue;
      scene.playRequest = null;
      if (!scene.video.paused) scene.video.pause();
    }
    if (active && (active !== zeiss || !zeissFinished)) play(active);
    updatePlayButton();
  }

  hero.video.addEventListener('error', () => {
    hero.failed = true;
    hero.video.removeAttribute('src');
    hero.video.load();
  }, { once: true });
  zeiss.video.addEventListener('error', () => {
    zeiss.failed = true;
    zeissSection.classList.remove('is-video-ready');
    updatePlayButton();
  }, { once: true });
  zeiss.video.addEventListener('playing', () => zeissSection.classList.add('is-video-ready'));
  zeiss.video.addEventListener('ended', () => { zeissFinished = zeiss.visible; });
  playButton.addEventListener('click', () => {
    zeiss.blocked = false;
    zeissManual = true;
    syncPlayback();
  });

  if (observeVisibility) {
    // Give each scene room at the viewport edge before changing playback.
    const observer = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio: ratio } of entries) {
        const scene = target === hero.video ? hero : zeiss;
        if (scene === zeiss && ratio <= .01) {
          zeissFinished = false;
          zeissManual = false;
          zeissSection.classList.remove('is-video-ready');
        }
        if (scene.visible && ratio <= .12) scene.visible = false;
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
