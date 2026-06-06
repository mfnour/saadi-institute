import { expect, test } from '@playwright/test';

const pages = [
  { path: '/', label: 'root' },
  { path: '/fa/', label: 'fa home', hasCarousel: true, hasNewsletter: true },
  { path: '/en/', label: 'en home', hasCarousel: true, hasNewsletter: true },
  { path: '/de/', label: 'de home', hasCarousel: true, hasNewsletter: true },
  { path: '/fa/news/ferdowsi-day.html', label: 'fa ferdowsi article', hasArticleHero: true },
  { path: '/en/news/ferdowsi-day.html', label: 'en ferdowsi article', hasArticleHero: true },
  { path: '/de/news/ferdowsi-day.html', label: 'de ferdowsi article', hasArticleHero: true },
  { path: '/fa/contact.html', label: 'fa contact', hasContactForm: true },
  { path: '/en/contact.html', label: 'en contact', hasContactForm: true },
  { path: '/de/contact.html', label: 'de contact', hasContactForm: true }
];

async function openPage(page, path) {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 7000 }).catch(() => {});
  await waitForFonts(page);
  await waitForVisibleImages(page);
}

async function waitForFonts(page) {
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
  });
}

async function waitForVisibleImages(page) {
  await page.evaluate(async () => {
    const visibleImages = [...document.images].filter((img) => {
      const style = getComputedStyle(img);
      const rect = img.getBoundingClientRect();
      return style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 0 && rect.height > 0;
    });

    await Promise.all(visibleImages.map(async (img) => {
      img.loading = 'eager';
      if (!img.complete || img.naturalWidth === 0) {
        await Promise.race([
          new Promise((resolve) => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', resolve, { once: true });
          }),
          new Promise((resolve) => setTimeout(resolve, 8000))
        ]);
      }
      if (typeof img.decode === 'function') {
        await img.decode().catch(() => {});
      }
    }));
  });
}

async function expectNoHorizontalOverflow(page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    bodyScrollWidth: document.body.scrollWidth
  }));

  expect(metrics.scrollWidth, `document overflow on ${page.url()}`).toBeLessThanOrEqual(metrics.innerWidth + 1);
  expect(metrics.bodyScrollWidth, `body overflow on ${page.url()}`).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

async function expectTapTargetsAreUsable(page) {
  const tinyTargets = await page.evaluate(() => {
    const selectors = [
      '.main-nav a',
      '.main-nav button',
      '.main-nav select',
      'footer a',
      'footer button',
      'form button',
      'form input',
      'form textarea',
      'form select'
    ];

    return selectors.flatMap((selector) => [...document.querySelectorAll(selector)].map((el) => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      const visible = style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        style.clip === 'auto' &&
        style.clipPath === 'none' &&
        rect.width > 0 &&
        rect.height > 0 &&
        !el.closest('[hidden], [aria-hidden="true"]');

      if (!visible) return null;

      const isTextLink = el.matches('a') && el.closest('footer, header');
      const minWidth = isTextLink ? 24 : 32;
      const minHeight = isTextLink ? 20 : 32;
      if (rect.width >= minWidth && rect.height >= minHeight) return null;

      return {
        selector,
        text: (el.textContent || el.getAttribute('aria-label') || el.getAttribute('name') || '').trim().slice(0, 80),
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      };
    })).filter(Boolean);
  });

  expect(tinyTargets, `tiny tap targets on ${page.url()}`).toEqual([]);
}

async function expectNewsletterPlaceholderIsClean(page) {
  const placeholder = page.locator('.newsletter-placeholder');
  await expect(placeholder).toBeVisible();

  const artifacts = await placeholder.locator('input, textarea, select, [role="checkbox"], [type="checkbox"]').evaluateAll((elements) => {
    return elements.filter((el) => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
    }).length;
  });

  expect(artifacts, `newsletter input/checkbox artifact on ${page.url()}`).toBe(0);
}

async function expectContactFormVisible(page) {
  const form = page.locator('[data-contact-form]');
  await expect(form).toBeVisible();

  for (const id of ['contact-name', 'contact-email', 'contact-subject', 'contact-message']) {
    const control = form.locator(`#${id}`);
    const label = form.locator(`label[for="${id}"]`);
    await expect(label, `label for ${id}`).toBeVisible();
    await expect(control, `control ${id}`).toBeVisible();
  }

  await expect(form.locator('button[type="submit"]')).toBeVisible();
}

async function expectFooterCreditVisible(page) {
  const credit = page.locator('.site-footer__credit');
  await expect(credit).toBeVisible();
  await expect(credit.locator('a')).toBeVisible();
}

async function expectRazorbillIconNotDistorted(page) {
  const icon = page.locator('footer img[src*="razorbill"], footer [class*="razorbill"] img').first();
  if ((await icon.count()) === 0) return;

  await expect(icon).toBeVisible();
  const dimensions = await icon.evaluate((img) => {
    const rect = img.getBoundingClientRect();
    return {
      width: rect.width,
      height: rect.height,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight
    };
  });

  expect(dimensions.width, `Razorbill icon width on ${page.url()}`).toBeGreaterThan(0);
  expect(dimensions.height, `Razorbill icon height on ${page.url()}`).toBeGreaterThan(0);
  if (dimensions.naturalWidth > 0 && dimensions.naturalHeight > 0) {
    const renderedRatio = dimensions.width / dimensions.height;
    const naturalRatio = dimensions.naturalWidth / dimensions.naturalHeight;
    expect(Math.abs(renderedRatio - naturalRatio), `Razorbill icon distortion on ${page.url()}`).toBeLessThanOrEqual(0.08);
  }
}

async function expectFerdowsiHeroNoBlankSideColumn(page) {
  const figure = page.locator('.article-hero, .article-feature').first();
  const image = figure.locator('img').first();
  await expect(figure).toBeVisible();
  await expect(image).toBeVisible();

  const metrics = await image.evaluate((img) => {
    const figureEl = img.closest('.article-hero, .article-feature');
    const figureRect = figureEl.getBoundingClientRect();
    const imageRect = img.getBoundingClientRect();
    return {
      figureWidth: figureRect.width,
      imageWidth: imageRect.width,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      horizontalGap: Math.max(0, figureRect.width - imageRect.width)
    };
  });

  expect(metrics.naturalWidth, `Ferdowsi hero image did not load on ${page.url()}`).toBeGreaterThan(0);
  expect(metrics.naturalHeight, `Ferdowsi hero image did not load on ${page.url()}`).toBeGreaterThan(0);
  expect(metrics.imageWidth, `Ferdowsi hero width on ${page.url()}`).toBeGreaterThanOrEqual(metrics.figureWidth * 0.98);
  expect(metrics.horizontalGap, `Ferdowsi hero blank side column on ${page.url()}`).toBeLessThanOrEqual(2);
}

async function exerciseCarousel(page, testInfo, label) {
  const slider = page.locator('.hero-slider').first();
  await expect(slider).toBeVisible();

  const prev = slider.locator('[data-slide="prev"]');
  const next = slider.locator('[data-slide="next"]');
  const dots = slider.locator('[data-slide-dot]');
  await expect(prev).toBeVisible();
  await expect(next).toBeVisible();
  await expect(dots.first()).toBeVisible();

  await next.click();
  await waitForActiveSlideStable(page, 1);
  await prev.click();
  await waitForActiveSlideStable(page, 0);

  const ferdowsiIndex = await slider.locator('.slide').evaluateAll((slides) => {
    return slides.findIndex((slide) => {
      const text = slide.textContent?.toLowerCase() || '';
      return slide.classList.contains('hero-slide--ferdowsi') ||
        text.includes('ferdowsi') ||
        text.includes('فردوسی') ||
        slide.querySelector('img[src*="ferdowsi"]');
    });
  });

  const targetIndex = ferdowsiIndex >= 0 ? ferdowsiIndex : 1;
  if (await dots.nth(targetIndex).count()) {
    await dots.nth(targetIndex).click();
  } else {
    for (let i = 0; i < targetIndex; i += 1) {
      await next.click();
      await waitForActiveSlideStable(page, i + 1);
    }
  }

  await waitForActiveSlideStable(page, targetIndex);
  await waitForActiveSlideImageDecode(page);
  await slider.screenshot({ path: testInfo.outputPath(`${label.replaceAll(' ', '-')}-ferdowsi-carousel.png`) });
}

async function waitForActiveSlideStable(page, expectedIndex) {
  await page.waitForFunction((index) => {
    const slider = document.querySelector('.hero-slider');
    if (!slider) return false;
    const slides = [...slider.querySelectorAll('.slide')];
    const activeIndex = slides.findIndex((slide) => slide.classList.contains('active') && slide.getAttribute('aria-hidden') === 'false');
    const activeSlide = slides[activeIndex];
    const activeDot = [...slider.querySelectorAll('[data-slide-dot]')][index];
    if (activeIndex !== index || !activeSlide || activeDot?.getAttribute('aria-current') !== 'true') return false;

    const opacity = Number.parseFloat(getComputedStyle(activeSlide).opacity || '0');
    const animationsDone = activeSlide.getAnimations({ subtree: true }).every((animation) => {
      return animation.playState === 'finished' || animation.playState === 'idle';
    });
    return opacity >= 0.99 && animationsDone;
  }, expectedIndex);
}

async function waitForActiveSlideImageDecode(page) {
  await page.evaluate(async () => {
    const activeImage = document.querySelector('.hero-slider .slide.active img');
    if (!activeImage) return;
    if (!activeImage.complete || activeImage.naturalWidth === 0) {
      await Promise.race([
        new Promise((resolve) => {
          activeImage.addEventListener('load', resolve, { once: true });
          activeImage.addEventListener('error', resolve, { once: true });
        }),
        new Promise((resolve) => setTimeout(resolve, 8000))
      ]);
    }
    if (typeof activeImage.decode === 'function') {
      await activeImage.decode().catch(() => {});
    }
  });
}

test.describe('Saadi responsive visual QA', () => {
  for (const pageCase of pages) {
    test(`${pageCase.label} renders without responsive regressions`, async ({ page }, testInfo) => {
      await openPage(page, pageCase.path);

      await expectNoHorizontalOverflow(page);
      await expectTapTargetsAreUsable(page);
      await expectFooterCreditVisible(page);
      await expectRazorbillIconNotDistorted(page);

      if (pageCase.hasNewsletter) {
        await expectNewsletterPlaceholderIsClean(page);
      }

      if (pageCase.hasContactForm) {
        await expectContactFormVisible(page);
      }

      if (pageCase.hasArticleHero) {
        await expectFerdowsiHeroNoBlankSideColumn(page);
      }

      if (pageCase.hasCarousel) {
        await exerciseCarousel(page, testInfo, pageCase.label);
      }
    });
  }
});
