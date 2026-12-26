(() => {
  const mobile = window.matchMedia('(hover: none), (max-width: 820px)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const observeVisibility = 'IntersectionObserver' in window;
  const zeiss = { video: document.getElementById('ipf-video'), visible: false };
  if (!zeiss.video) return;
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
    const active = !document.hidden && !reduced.matches && mobile.matches && zeiss.visible ? zeiss : null;

    if (active !== zeiss) {
      zeiss.playRequest = null;
      if (!zeiss.video.paused) zeiss.video.pause();
    }
    if (active) play(active);
  }

  zeiss.video.addEventListener('error', () => {
    zeiss.failed = true;
    zeissSection.classList.remove('is-video-ready');
  }, { once: true });
  zeiss.video.addEventListener('playing', () => zeissSection.classList.add('is-video-ready'));

  if (observeVisibility) {
    // Give the scene room at the viewport edge before changing playback.
    const observer = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio: ratio } of entries) {
        if (target !== zeiss.video) continue;
        if (ratio <= .01) {
          zeissSection.classList.remove('is-video-ready');
        }
        if (zeiss.visible && ratio <= .12) {
          zeiss.visible = false;
          zeiss.blocked = false;
        }
        if (ratio >= .5) zeiss.visible = true;
      }
      syncPlayback();
    }, { threshold: [.01, .12, .2, .32, .5] });
    observer.observe(zeiss.video);
  }
  mobile.addEventListener('change', syncPlayback);
  reduced.addEventListener('change', syncPlayback);
  document.addEventListener('visibilitychange', syncPlayback);
  syncPlayback();
})();
