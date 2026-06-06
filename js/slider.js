document.addEventListener('DOMContentLoaded', () => {
  const sliders = [...document.querySelectorAll('.hero-slider')];
  if (!sliders.length) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  sliders.forEach((slider) => {
    const slides = [...slider.querySelectorAll('.slide')];
    if (!slides.length) return;

    const prev = slider.querySelector('[data-slide="prev"]');
    const next = slider.querySelector('[data-slide="next"]');
    const dots = [...slider.querySelectorAll('[data-slide-dot]')];
    let current = Math.max(0, slides.findIndex((slide) => slide.classList.contains('active')));
    let timer = null;
    let paused = false;

    const show = (index) => {
      current = (index + slides.length) % slides.length;
      slides.forEach((slide, slideIndex) => {
        const active = slideIndex === current;
        slide.classList.toggle('active', active);
        slide.setAttribute('aria-hidden', String(!active));
      });
      dots.forEach((dot, dotIndex) => {
        dot.setAttribute('aria-current', String(dotIndex === current));
      });
    };

    const go = (delta) => show(current + delta);

    const stop = () => {
      if (timer) window.clearInterval(timer);
      timer = null;
    };

    const start = () => {
      stop();
      if (reducedMotion || paused || slides.length < 2) return;
      timer = window.setInterval(() => go(1), 6500);
    };

    prev?.addEventListener('click', () => {
      go(-1);
      start();
    });
    next?.addEventListener('click', () => {
      go(1);
      start();
    });
    dots.forEach((dot, index) => {
      dot.addEventListener('click', () => {
        show(index);
        start();
      });
    });

    ['mouseenter', 'focusin'].forEach((eventName) => {
      slider.addEventListener(eventName, () => {
        paused = true;
        stop();
      });
    });
    ['mouseleave', 'focusout'].forEach((eventName) => {
      slider.addEventListener(eventName, () => {
        paused = false;
        start();
      });
    });

    show(current);
    start();
  });
});
