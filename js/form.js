window.SAADI_CONFIG = {
  contactFallbackEmail: 'info@saadi-institute.com',
  ...(window.SAADI_CONFIG || {})
};

document.addEventListener('DOMContentLoaded', () => {
  const forms = [...document.querySelectorAll('[data-contact-form]')];
  if (!forms.length) return;

  const buildMailtoBody = (data, lang) => [
    `Name: ${data.name.trim()}`,
    `Email: ${data.email.trim()}`,
    `Subject: ${data.subject.trim()}`,
    '',
    'Message:',
    data.message.trim(),
    '',
    `Page URL: ${window.location.href}`,
    `Timestamp: ${new Date().toISOString()}`,
    `Language: ${lang}`
  ].join('\n');

  forms.forEach((form) => {
    const notice = form.querySelector('[data-form-notice]');
    const fallbackEmail = (
      form.dataset.fallbackEmail ||
      window.SAADI_CONFIG.contactFallbackEmail ||
      'info@saadi-institute.com'
    ).trim();
    const lang = document.documentElement.lang || 'en';

    const setError = (name, message) => {
      const el = form.querySelector(`[data-error="${name}"]`);
      if (el) el.textContent = message || '';
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      ['name', 'email', 'subject', 'message'].forEach((name) => setError(name, ''));

      const data = Object.fromEntries(new FormData(form).entries());
      let valid = true;
      if (!data.name?.trim()) {
        setError('name', form.dataset.errRequired);
        valid = false;
      }
      if (!/^\S+@\S+\.\S+$/.test(data.email || '')) {
        setError('email', form.dataset.errEmail);
        valid = false;
      }
      if (!data.subject?.trim()) {
        setError('subject', form.dataset.errRequired);
        valid = false;
      }
      if (!data.message?.trim()) {
        setError('message', form.dataset.errRequired);
        valid = false;
      }
      if (!valid) return;

      const subject = encodeURIComponent(data.subject.trim());
      const body = encodeURIComponent(buildMailtoBody(data, lang));
      window.location.href = `mailto:${fallbackEmail}?subject=${subject}&body=${body}`;
      if (notice) {
        notice.textContent = form.dataset.mailtoReady || `Email prepared. If no email app opens, write to ${fallbackEmail}.`;
      }
    });
  });
});
