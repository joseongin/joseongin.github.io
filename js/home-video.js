(() => {
  const mobile = window.matchMedia('(hover: none), (max-width: 820px)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const observeVisibility = 'IntersectionObserver' in window;
  const hero = { video: document.getElementById('hero-video'), visible: !observeVisibility };
  const zeiss = { video: document.getElementById('ipf-video'), visible: false };
  const zeissSection = zeiss.video.closest('.ipf');
  const playButton = zeissSection.querySelector('.ipf-video-play');
  let zeissManual = false;
  let zeissPausedByUser = false;

  function updatePlayButton() {
    const playing = !zeiss.video.paused && !zeiss.video.ended;
    playButton.hidden = !mobile.matches || zeiss.failed ||
      (!reduced.matches && !zeiss.video.hasAttribute('src'));
    playButton.classList.toggle('is-playing', playing);
    playButton.setAttribute('aria-label', playing ? 'ZEISS 영상 일시 정지' : 'ZEISS 영상 재생');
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
      if (mobile.matches && zeiss.visible && !zeissPausedByUser && (!reduced.matches || zeissManual)) active = zeiss;
      else if (hero.visible && !reduced.matches) active = hero;
    }

    for (const scene of [hero, zeiss]) {
      if (scene === active) continue;
      scene.playRequest = null;
      if (!scene.video.paused) scene.video.pause();
    }
    if (active) play(active);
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
  zeiss.video.addEventListener('playing', () => {
    zeissSection.classList.add('is-video-ready');
    updatePlayButton();
  });
  zeiss.video.addEventListener('pause', updatePlayButton);
  zeiss.video.addEventListener('ended', () => {
    zeissManual = false;
    updatePlayButton();
  });
  playButton.addEventListener('click', () => {
    zeissPausedByUser = !zeiss.video.paused;
    if (!zeissPausedByUser) {
      zeiss.blocked = false;
      zeissManual = true;
      zeiss.visible = true;
    }
    syncPlayback();
  });

  if (observeVisibility) {
    // Give each scene room at the viewport edge before changing playback.
    const observer = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio: ratio } of entries) {
        const scene = target === hero.video ? hero : zeiss;
        if (scene === zeiss && ratio <= .01) {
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
  function syncMotionPreference() {
    zeiss.video.loop = !reduced.matches;
    zeissManual = false;
    syncPlayback();
  }
  reduced.addEventListener('change', syncMotionPreference);
  document.addEventListener('visibilitychange', syncPlayback);
  syncMotionPreference();
})();
