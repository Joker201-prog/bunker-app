/* Общие эффекты сайта, приглашения и игры. Этот файл загружается до первой отрисовки. */
(() => {
  const root = document.documentElement;
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const storageKey = '7b.still';
  const active = new Set();
  let still = false;
  try { still = localStorage.getItem(storageKey) === '1'; } catch { /* приватная вкладка */ }

  function updateButton(button) {
    const enabled = !root.hasAttribute('data-still');
    button.setAttribute('aria-pressed', String(enabled));
    button.disabled = system.matches;
    button.title = system.matches ? 'Движение отключено в системе'
      : enabled ? 'Отключить анимации' : 'Включить анимации';
  }

  function applyPreference() {
    const reduced = system.matches || still;
    const resuming = !reduced && root.hasAttribute('data-still');
    root.toggleAttribute('data-still', reduced);
    if (resuming) {
      // При включении движения уже видимые блоки не должны заново «въезжать».
      for (const a of document.getAnimations?.() ?? []) {
        if (a.animationName && a.effect?.getTiming().iterations !== Infinity) a.finish();
      }
    }
    if (reduced) {
      for (const animation of active) animation.finish();
      document.querySelectorAll('[data-contact]').forEach(el => el.removeAttribute('data-contact'));
    }
    document.querySelectorAll('[data-motion-switch]').forEach(updateButton);
    document.dispatchEvent(new Event('motionchange'));
  }
  applyPreference();
  system.addEventListener('change', applyPreference);
  window.addEventListener('storage', e => {
    if (e.key === storageKey || !e.key) {
      still = e.newValue === '1';
      applyPreference();
    }
  });

  // Анимация не удерживает состояние игры. При повторном жесте старое движение отменяется.
  function animate(node, frames, duration, options) {
    if (!node?.animate || root.hasAttribute('data-still') || document.hidden) return null;
    const animation = node.animate(frames, {
      duration, easing: 'cubic-bezier(.22,.8,.25,1)', ...options,
    });
    active.add(animation);
    const done = () => active.delete(animation);
    animation.finished.then(done, done);
    return animation;
  }

  function dismiss(dialog, close) {
    if (!dialog?.open || dialog.hasAttribute('data-leaving')) return;
    // Быстрое закрытие продолжается из текущего кадра открытия.
    const { opacity, transform } = getComputedStyle(dialog);
    const exit = animate(dialog, [
      { opacity, transform },
      { opacity: 0, transform: 'translateY(14px) scale(.985)' },
    ], 145, { easing: 'ease-in', fill: 'forwards' });
    if (!exit) return close();
    dialog.setAttribute('data-leaving', '');
    dialog.inert = true;
    const finish = () => {
      dialog.removeAttribute('data-leaving');
      dialog.inert = false;
      exit.cancel();
      if (dialog.isConnected && dialog.open) close();
    };
    exit.finished.then(finish, finish);
  }

  const accordions = new WeakMap();
  function expand(details, summary, e) {
    if (root.hasAttribute('data-still') || !details.animate) return;
    e.preventDefault();
    const from = details.offsetHeight;
    accordions.get(details)?.cancel();
    const opening = !details.open || details.hasAttribute('data-folding');
    details.open = true;
    details.toggleAttribute('data-folding', !opening);
    const to = opening ? details.offsetHeight : summary.offsetHeight + details.offsetHeight - details.clientHeight;
    const transition = animate(details, [{ height: from + 'px' }, { height: to + 'px' }], opening ? 260 : 170);
    if (!transition) {
      details.open = opening;
      details.removeAttribute('data-folding');
      return;
    }
    accordions.set(details, transition);
    details.setAttribute('data-resizing', '');
    const finish = () => {
      if (accordions.get(details) !== transition) return;
      details.open = opening;
      details.removeAttribute('data-resizing');
      details.removeAttribute('data-folding');
      accordions.delete(details);
    };
    transition.finished.then(finish, finish);
  }

  // Кольцо идёт из точки касания. Псевдоэлемент не перехватывает нажатия.
  function contact(e) {
    if (!(e.target instanceof Element) || root.hasAttribute('data-still') || e.button > 0 || e.repeat) return;
    const button = e.target.closest('button:enabled, a[href], summary');
    if (!button || button.closest('[inert]')) return;
    const box = button.getBoundingClientRect();
    const x = e.clientX == null ? box.width / 2 : e.clientX - box.left;
    const y = e.clientY == null ? box.height / 2 : e.clientY - box.top;
    button.style.setProperty('--touch-x', x + 'px');
    button.style.setProperty('--touch-y', y + 'px');
    button.toggleAttribute('data-tap', !button.hasAttribute('data-tap'));
    button.setAttribute('data-contact', '');
  }
  document.addEventListener('pointerdown', contact, { passive: true });
  document.addEventListener('animationend', e => {
    if (e.animationName === 'contact-a' || e.animationName === 'contact-b') e.target.removeAttribute('data-contact');
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') contact(e);
  });
  document.addEventListener('click', e => {
    if (e.defaultPrevented || !(e.target instanceof Element)) return;
    const toggle = e.target.closest('[data-motion-switch]');
    if (toggle && !system.matches) {
      still = !still;
      try { localStorage.setItem(storageKey, still ? '1' : '0'); } catch { /* только в этой вкладке */ }
      applyPreference();
    }
    const summary = e.target.closest('summary');
    if (summary && !e.target.closest('a,button')) expand(summary.parentElement, summary, e);
  });

  // Появление при прокрутке. Без JS и без IntersectionObserver содержимое сразу доступно.
  function landing() {
    const dialog = document.querySelector('.site dialog');
    if (dialog) {
      dialog.append(document.querySelector('.stores').cloneNode(true));
      const close = () => dismiss(dialog, () => dialog.close());
      dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
      dialog.querySelector('form').addEventListener('submit', e => { e.preventDefault(); close(); });
      dialog.addEventListener('click', e => {
        const r = dialog.getBoundingClientRect();
        if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) close();
      });
      document.querySelectorAll('.download').forEach(el => el.addEventListener('click', () => dialog.showModal()));
    }
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        observer.unobserve(el);
        el.classList.add('in-view');
      }
    }, { rootMargin: '0px 0px -3% 0px' });
    for (const el of document.querySelectorAll('.stats, .block h2, .block .label, .steps article, #rules small, #faq details, footer')) {
      observer.observe(el);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-motion-switch]').forEach(updateButton);
    if (document.body.classList.contains('site')) landing();
  });
  window.signalMotion = { animate, dismiss, updateButton };
})();
