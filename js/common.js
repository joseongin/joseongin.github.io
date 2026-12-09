/* 조성인안경원 — 공통 인터랙션 */
function initSectionMotion() {
  if (!('IntersectionObserver' in window) || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;

  const markers = '.rv, .sr';
  const mobileMotion = window.matchMedia('(hover: none), (max-width: 820px)').matches;
  if (mobileMotion) return;
  const pending = [...document.querySelectorAll(markers)].filter(section => (
    section.getBoundingClientRect().top >= window.innerHeight && !section.parentElement.closest(markers)
  ));
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      observer.unobserve(target);
      target.classList.replace('reveal-pending', 'reveal-in');
      target.addEventListener('animationend', () => target.classList.remove('reveal-in'), { once: true });
    });
  }, { rootMargin: '0px 0px -18px' });

  pending.forEach(section => {
    section.classList.add('reveal-pending');
    observer.observe(section);
  });

  document.addEventListener('focusin', event => {
    const section = event.target.closest('.reveal-pending, .reveal-in');
    if (!section) return;
    observer.unobserve(section);
    section.classList.remove('reveal-pending', 'reveal-in');
  });
}

document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  initSectionMotion();

  const path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-link, .nav-dropdown a, .drawer-link, .drawer-sub-link').forEach(link => {
    if (link.getAttribute('href') !== path) return;
    link.setAttribute('aria-current', 'page');
    const navItem = link.closest('.nav-item');
    if (navItem) navItem.querySelector('.nav-link').classList.add('act');
  });

  const stickyBar = document.getElementById('stickyBar');
  if (stickyBar) {
    const updateBookingBar = () => stickyBar.classList.toggle('on', window.scrollY > 300);
    updateBookingBar();
    if ('IntersectionObserver' in window) {
      const threshold = document.createElement('span');
      threshold.className = 'sticky-bar-threshold';
      threshold.setAttribute('aria-hidden', 'true');
      document.body.append(threshold);
      new IntersectionObserver(([entry]) => {
        stickyBar.classList.toggle('on', !entry.isIntersecting && entry.boundingClientRect.top < 0);
      }, { rootMargin: '0px 0px 350px' }).observe(threshold);
    } else {
      window.addEventListener('scroll', updateBookingBar, { passive: true });
    }
  }

  const hamburger = document.getElementById('hbg');
  const drawer = document.getElementById('drawer');
  const drawerClose = document.getElementById('drawerClose');
  const drawerBackdrop = document.getElementById('drawerBd');
  const modal = document.getElementById('modal');
  const modalClose = modal?.querySelector('.modal-close');
  let modalTrigger;

  function setDrawer(open) {
    drawer.inert = !open;
    drawer.classList.toggle('open', open);
    drawerBackdrop.classList.toggle('open', open);
    hamburger.classList.toggle('open', open);
    hamburger.setAttribute('aria-expanded', String(open));
    hamburger.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    document.body.style.overflow = open ? 'hidden' : '';
    (open ? drawerClose : hamburger).focus();
  }

  function setModal(open) {
    if (!modal || modal.classList.contains('open') === open) return;
    if (open) modalTrigger = document.activeElement;
    modal.inert = !open;
    modal.classList.toggle('open', open);
    document.body.style.overflow = open || drawer?.classList.contains('open') ? 'hidden' : '';
    (open ? modalClose : modalTrigger)?.focus();
  }

  hamburger?.addEventListener('click', () => setDrawer(drawer.inert));
  drawerClose?.addEventListener('click', () => setDrawer(false));
  drawerBackdrop?.addEventListener('click', () => setDrawer(false));
  modalClose?.addEventListener('click', () => setModal(false));
  modal?.addEventListener('click', event => { if (event.target === modal) setModal(false); });
  const desktop = window.matchMedia('(min-width: 961px)');
  desktop.addEventListener('change', event => {
    if (event.matches && drawer && !drawer.inert) setDrawer(false);
  });

  document.addEventListener('keydown', event => {
    const dialog = modal?.classList.contains('open') ? modal : drawer?.classList.contains('open') ? drawer : null;
    if (!dialog) return;
    if (event.key === 'Escape') {
      if (dialog === modal) setModal(false);
      else setDrawer(false);
      return;
    }
    if (event.key !== 'Tab') return;
    const controls = dialog.querySelectorAll('a[href], button');
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });

  window.openModal = () => setModal(true);
  window.closeModal = () => setModal(false);
  window.closeDrawer = () => { if (drawer && !drawer.inert) setDrawer(false); };
});

/* 미리보기(htmlpreview) 화면에서만: 메뉴를 눌러도 미리보기 안에서 다음 페이지가 열리게 함. 실제 사이트에서는 동작하지 않음 */
if (location.hostname === 'htmlpreview.github.io') {
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank') return;
    const url = new URL(a.href, location.href);
    if (url.hostname !== 'raw.githubusercontent.com' || !/\.html$/.test(url.pathname)) return;
    e.preventDefault();
    const here = new URL(document.baseURI);
    if (url.pathname === here.pathname && url.hash) {
      document.querySelector(decodeURIComponent(url.hash))?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    location.href = 'https://htmlpreview.github.io/?' + url.origin + url.pathname + url.hash;
  }, true);
}

/* 페이지가 다 열린 뒤 전환 효과를 다시 켬 (열리는 순간 예약 창 등이 깜빡이지 않게) */
window.addEventListener('load', () => {
  setTimeout(() => document.getElementById('fouc-guard')?.remove(), 120);
});
