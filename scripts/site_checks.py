#!/usr/bin/env python3
from __future__ import annotations

import re
import sys
import os
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
LANG_PREFIXES = ('en/', 'de/', 'fa/')
IGNORED_PARTS = {
    '.git',
    '.DS_Store',
    '__MACOSX',
    'node_modules',
    'vendor',
    '.venv',
    'dist',
    'build',
    'playwright-report',
    'test-results',
}
TEXT_SUFFIXES = {'.html', '.json', '.js', '.css', '.md', '.txt', '.xml'}
LEGACY_PUBLIC_EMAIL = 'info@saadi-institute' + '.de'
FAKE_NEWSLETTER_EMAIL = 'you@' + 'example.com'
NEWSLETTER_API_PATH = '/api/' + 'newsletter'
REQUIRED_LEGAL_LINES = (
    'Saadi Institute gUG (haftungsbeschränkt)',
    'Amtsgericht Charlottenburg (zu HRB 279861 B)',
    'Handelsregister: Hardenbergstr. 31, 10623 Berlin',
    'Vereinsregister: Amtsgerichtsplatz 1, 14057 Berlin',
    'Frankfurter Allee 154',
    '10365 Berlin',
)
DOWNLOAD_RE = re.compile(r'^downloads/.+-(en|de|fa)\.html$')
SPILLOVER_TERMS = {
    'de': (
        'Read more', 'Read article', 'Back to', 'Back to downloads',
        'Open resource', 'Print resource', 'Reading time',
        'Saadi Institute · Reading list',
        'Saadi Institute · Gulistan stories',
        'Saadi Institute · Persian glossary',
        'Saadi Institute · Literary bridge',
    ),
    'en': ('Lesezeit', 'Zurück', 'Herunterladen', 'Ressource öffnen', 'Beitrag lesen'),
    'fa': (
        'Read more', 'Read article', 'Back to', 'Back to downloads',
        'Open resource', 'Print resource', 'Reading time',
        'Lesezeit', 'Zurück', 'Herunterladen',
        'Saadi Institute · Reading list',
        'Saadi Institute · Gulistan stories',
        'Saadi Institute · Persian glossary',
        'Saadi Institute · Literary bridge',
    ),
}
DOWNLOAD_LABELS = {
    'en': ('Back to downloads', 'Print resource'),
    'de': ('Zurück zu den Downloads', 'Ressource drucken'),
    'fa': ('بازگشت به دانلودها', 'چاپ منبع'),
}
NEWSLETTER_EXPECTED = {
    'en/index.html': {
        'text': 'Newsletter registration will be added later. Until then, you can request updates by email.',
        'href': 'mailto:info@saadi-institute.com?subject=Saadi%20Institute%20newsletter%20request',
    },
    'de/index.html': {
        'text': 'Die Newsletter-Anmeldung wird später ergänzt. Bis dahin können Sie Updates per E-Mail anfragen.',
        'href': 'mailto:info@saadi-institute.com?subject=Newsletter-Anfrage%20Saadi%20Institute',
    },
    'fa/index.html': {
        'text': 'ثبت‌نام خبرنامه ایمیلی بعداً فعال می‌شود. تا آن زمان، می‌توانید درخواست دریافت خبرها را از طریق ایمیل ارسال کنید.',
        'href': 'mailto:info@saadi-institute.com?subject=درخواست عضویت در خبرنامه انستیتو سعدی',
    },
}
DOWNLOAD_MIN_ARTICLES = {
    'gulistan-stories': 13,
    'persian-words-glossary': 31,
    'saadi-reading-list': 8,
    'saadi-schiller-literary-bridge': 11,
}


def iter_html_files() -> list[Path]:
    files: list[Path] = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [
            dirname for dirname in dirnames
            if dirname not in IGNORED_PARTS and not dirname.startswith('._')
        ]
        for filename in filenames:
            if filename in IGNORED_PARTS or filename.startswith('._') or not filename.endswith('.html'):
                continue
            path = Path(dirpath) / filename
            if any(part in IGNORED_PARTS or part.startswith('._') for part in path.relative_to(ROOT).parts):
                continue
            files.append(path)
    return sorted(files)


def iter_all_files() -> list[Path]:
    files: list[Path] = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [
            dirname for dirname in dirnames
            if dirname not in IGNORED_PARTS and not dirname.startswith('._')
        ]
        for filename in filenames:
            path = Path(dirpath) / filename
            if any(part in IGNORED_PARTS or part.startswith('._') for part in path.relative_to(ROOT).parts):
                continue
            files.append(path)
    return sorted(files)


class LinkParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: list[str] = []
        self.media: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr_map = {k: v for k, v in attrs if v}

        if tag == 'a':
            href = attr_map.get('href')
            if href:
                self.links.append(href)

        if tag == 'img':
            src = attr_map.get('src')
            if src:
                self.media.append(src)

        if tag == 'source':
            srcset = attr_map.get('srcset')
            if srcset:
                self.media.extend(parse_srcset(srcset))


def parse_srcset(srcset: str) -> list[str]:
    refs: list[str] = []
    for candidate in srcset.split(','):
        ref = candidate.strip().split(None, 1)[0]
        if ref:
            refs.append(ref)
    return refs


def is_local_link(href: str) -> bool:
    if href.startswith(('#', 'mailto:', 'tel:', 'javascript:')):
        return False
    parsed = urlparse(href)
    return not parsed.scheme and not parsed.netloc


def resolve_target(file_path: Path, href: str) -> Path:
    path = href.split('#', 1)[0].split('?', 1)[0]
    if path.startswith('/'):
        return ROOT / path.lstrip('/')
    return (file_path.parent / path).resolve()


def target_exists(path: Path) -> bool:
    if path.exists():
        return True
    if path.suffix == '':
        if (path / 'index.html').exists():
            return True
        if Path(f"{path}.html").exists():
            return True
    return False


def has_pattern(text: str, pattern: str) -> bool:
    return re.search(pattern, text, flags=re.IGNORECASE | re.DOTALL) is not None


def visible_text(html: str) -> str:
    no_scripts = re.sub(r'<(script|style)\b.*?</\1>', ' ', html, flags=re.IGNORECASE | re.DOTALL)
    no_tags = re.sub(r'<[^>]+>', ' ', no_scripts)
    return re.sub(r'\s+', ' ', no_tags)


def content_lang(rel: str) -> str | None:
    for lang in ('en', 'de', 'fa'):
        if rel.startswith(f'{lang}/'):
            return lang
    match = DOWNLOAD_RE.match(rel)
    if match:
        return match.group(1)
    return None


def main() -> int:
    errors: list[str] = []

    all_files = iter_all_files()
    has_package_json = (ROOT / 'package.json').exists()
    for path in all_files:
        rel = path.relative_to(ROOT).as_posix()
        name = path.name
        if name == '.DS_Store' or name.startswith('._') or path.suffix.lower() == '.zip':
            errors.append(f"Deploy artifact should not be committed: {rel}")
        if name == 'package-lock.json' and not has_package_json:
            errors.append(f"package-lock.json exists without package.json: {rel}")

    for file_path in iter_html_files():
        rel = file_path.relative_to(ROOT).as_posix()
        text = file_path.read_text(encoding='utf-8')
        text_visible = visible_text(text)
        rel_lang = content_lang(rel)

        if rel.startswith(LANG_PREFIXES):
            for legal_line in REQUIRED_LEGAL_LINES:
                if legal_line not in text:
                    errors.append(f"Missing official legal footer line ({legal_line}): {rel}")
            if 'rel="canonical"' not in text:
                errors.append(f"Missing canonical: {rel}")
            if '<h1' not in text:
                errors.append(f"Missing h1: {rel}")
            for hreflang in ('hreflang="fa"', 'hreflang="de"', 'hreflang="en"', 'hreflang="x-default"'):
                if hreflang not in text:
                    errors.append(f"Missing hreflang tag ({hreflang}): {rel}")
            if '<link rel="icon"' not in text:
                errors.append(f"Missing icon tag: {rel}")
            if 'fonts.googleapis.com' not in text:
                errors.append(f"Missing webfont include: {rel}")
            if not has_pattern(text, r'<main[^>]*\bid="main"'):
                errors.append(f"Missing main id (#main): {rel}")

            if 'class="lang-switch"' in text:
                if 'id="lang-switch"' not in text:
                    errors.append(f"Language switch missing id: {rel}")
                if 'for="lang-switch"' not in text:
                    errors.append(f"Language switch missing label: {rel}")

            if 'class="main-nav"' in text and not has_pattern(text, r'<nav[^>]*class="[^"]*\bmain-nav\b[^"]*"[^>]*aria-label='):
                errors.append(f"Main nav missing aria-label: {rel}")
            if has_pattern(text, r'<nav[^>]*class="[^"]*\bmain-nav\b[^"]*"[^>]*>.*?<ul[^>]*>\s*</ul>'):
                errors.append(f"Main nav has empty list: {rel}")

            if 'class="nav-toggle"' in text:
                if not has_pattern(text, r'<button[^>]*class="[^"]*\bnav-toggle\b[^"]*"[^>]*aria-label='):
                    errors.append(f"Nav toggle missing aria-label: {rel}")
                if not has_pattern(text, r'<button[^>]*class="[^"]*\bnav-toggle\b[^"]*"[^>]*aria-expanded='):
                    errors.append(f"Nav toggle missing aria-expanded: {rel}")

            if rel.startswith('de/'):
                for token in ('Skip to content', 'Skip to main content', 'Page not found', 'Back home'):
                    if token in text:
                        errors.append(f"Unlocalized DE content ({token}): {rel}")
            if rel.startswith('fa/'):
                for token in ('Skip to content', 'Skip to main content', 'Page not found', 'Back home'):
                    if token in text:
                        errors.append(f"Unlocalized FA content ({token}): {rel}")

            if rel_lang:
                for token in SPILLOVER_TERMS.get(rel_lang, ()):
                    if token in text_visible:
                        errors.append(f"Possible language spillover ({token}): {rel}")

            if '/news/' in rel and not rel.endswith('/index.html'):
                expected = {
                    'en/': 'Reading time:',
                    'de/': 'Lesezeit:',
                    'fa/': 'زمان مطالعه:',
                }
                label = next((v for k, v in expected.items() if rel.startswith(k)), None)
                if label and label not in text and 'data-reading-time' not in text:
                    errors.append(f"Missing localized reading time label: {rel}")

        if rel.startswith('downloads/'):
            if not rel_lang:
                errors.append(f"Localized download file missing language suffix: {rel}")
            else:
                back_label, print_label = DOWNLOAD_LABELS[rel_lang]
                if back_label not in text_visible:
                    errors.append(f"Localized download missing back label ({back_label}): {rel}")
                if print_label not in text_visible:
                    errors.append(f"Localized download missing print label ({print_label}): {rel}")
                for token in SPILLOVER_TERMS.get(rel_lang, ()):
                    if token in text_visible:
                        errors.append(f"Possible language spillover ({token}): {rel}")

            article_count = len(re.findall(r'<article\b', text, flags=re.IGNORECASE))
            for slug, minimum in DOWNLOAD_MIN_ARTICLES.items():
                if rel.startswith(f'downloads/{slug}-') and article_count < minimum:
                    errors.append(f"Printable resource too thin ({article_count} articles, expected at least {minimum}): {rel}")

        if 'slider.js' in text and 'hero-slider' not in text:
            errors.append(f"Unused slider.js include: {rel}")
        if 'form.js' in text and 'data-contact-form' not in text:
            errors.append(f"Unused form.js include: {rel}")

        if rel in NEWSLETTER_EXPECTED:
            expected = NEWSLETTER_EXPECTED[rel]
            if expected['text'] not in text_visible:
                errors.append(f"Newsletter placeholder copy does not match approved text: {rel}")
            if expected['href'] not in text:
                errors.append(f"Newsletter mailto does not match approved subject: {rel}")
            newsletter_heading = re.search(r'<h2[^>]*>\s*(?:Newsletter|خبرنامه)\s*</h2>', text, flags=re.IGNORECASE)
            section_start = text.rfind('<section', 0, newsletter_heading.start()) if newsletter_heading else -1
            section_end = text.find('</section>', newsletter_heading.end()) if newsletter_heading else -1
            newsletter_html = text[section_start:section_end + len('</section>')] if section_start != -1 and section_end != -1 else ''
            if newsletter_heading is None or not newsletter_html:
                errors.append(f"Newsletter placeholder section missing: {rel}")
            has_legacy_markup = any(marker in newsletter_html for marker in ('<form', '<input', '<button', FAKE_NEWSLETTER_EMAIL))
            has_disabled_control = re.search(r'\sdisabled(?:\s|=|>)', newsletter_html, flags=re.IGNORECASE) is not None
            if has_legacy_markup or has_disabled_control:
                errors.append(f"Newsletter placeholder contains legacy form artifact: {rel}")
            if 'data-newsletter-email' in newsletter_html:
                errors.append(f"Newsletter placeholder depends on JS href rewriting: {rel}")

        if 'class="site-footer"' in text:
            if 'class="site-footer__developer"' not in text:
                errors.append(f"Footer developer link missing class: {rel}")
            if 'class="site-footer__developer-icon"' not in text:
                errors.append(f"Footer developer icon missing: {rel}")
            if 'src="/assets/icons/razorbill-footer-64.webp"' not in text:
                errors.append(f"Footer Razorbill icon must use optimized root asset path: {rel}")
            if 'alt="" aria-hidden="true"' not in text:
                errors.append(f"Footer decorative icon missing empty alt/aria-hidden: {rel}")
            if 'width="64" height="64"' not in text:
                errors.append(f"Footer decorative icon missing intrinsic size: {rel}")
            if re.search(r'<a[^>]*class="site-footer__developer"[^>]*target="_blank"', text, flags=re.IGNORECASE):
                errors.append(f"Footer developer link should not open a new tab: {rel}")

        # Baseline SEO metadata checks for all pages.
        required_markers = (
            'meta name="description"',
            'meta name="robots"',
            'property="og:title"',
            'property="og:description"',
            'property="og:url"',
            'property="og:type"',
            'property="og:image"',
            'name="twitter:card"',
            'name="twitter:title"',
            'name="twitter:description"',
            'name="twitter:image"',
        )
        for marker in required_markers:
            if marker not in text:
                errors.append(f"Missing SEO tag ({marker}): {rel}")

        parser = LinkParser()
        parser.feed(text)
        for href in parser.links:
            if 'assets/downloads/' in href and not href.startswith('/assets/downloads/'):
                errors.append(f"Non-root downloads link in {rel}: {href}")
            if not is_local_link(href):
                continue
            target = resolve_target(file_path, href)
            if not target_exists(target):
                errors.append(f"Broken link in {rel}: {href}")

        for src in parser.media:
            if not is_local_link(src):
                continue
            target = resolve_target(file_path, src)
            if not target.exists():
                errors.append(f"Broken media reference in {rel}: {src}")

    for path in all_files:
        if path.suffix.lower() not in TEXT_SUFFIXES:
            continue
        rel = path.relative_to(ROOT).as_posix()
        text = path.read_text(encoding='utf-8')
        if LEGACY_PUBLIC_EMAIL in text:
            errors.append(f"Legacy public email remains: {rel}")
        if FAKE_NEWSLETTER_EMAIL in text:
            errors.append(f"Fake newsletter email placeholder remains: {rel}")
        if NEWSLETTER_API_PATH in text:
            errors.append(f"Newsletter API endpoint must not be added: {rel}")

    if errors:
        print('Site checks failed:')
        for e in errors:
            print(f"- {e}")
        return 1

    print('Site checks passed.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
