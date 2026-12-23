/* i18n engine — 20 languages.
   Language dictionaries live in js/i18n/<code>.js and register into window.I18N[code].
   - First launch picks the language from navigator.language (unsupported → English).
   - Arabic (ar) switches the document to dir="rtl". */
(function () {
  window.I18N = window.I18N || {};

  /* Order = order of the language picker in Settings. native = shown in the list. */
  const LANGS = [
    { code: 'ja', native: '日本語', dir: 'ltr' },
    { code: 'en', native: 'English', dir: 'ltr' },
    { code: 'zh-Hans', native: '简体中文', dir: 'ltr' },
    { code: 'zh-Hant', native: '繁體中文（台灣）', dir: 'ltr' },
    { code: 'ko', native: '한국어', dir: 'ltr' },
    { code: 'es', native: 'Español', dir: 'ltr' },
    { code: 'fr', native: 'Français', dir: 'ltr' },
    { code: 'de', native: 'Deutsch', dir: 'ltr' },
    { code: 'pt', native: 'Português', dir: 'ltr' },
    { code: 'it', native: 'Italiano', dir: 'ltr' },
    { code: 'th', native: 'ไทย', dir: 'ltr' },
    { code: 'vi', native: 'Tiếng Việt', dir: 'ltr' },
    { code: 'id', native: 'Bahasa Indonesia', dir: 'ltr' },
    { code: 'ms', native: 'Bahasa Melayu', dir: 'ltr' },
    { code: 'ar', native: 'العربية', dir: 'rtl' },
    { code: 'tr', native: 'Türkçe', dir: 'ltr' },
    { code: 'nl', native: 'Nederlands', dir: 'ltr' },
    { code: 'pl', native: 'Polski', dir: 'ltr' },
    { code: 'hi', native: 'हिन्दी', dir: 'ltr' },
    { code: 'fil', native: 'Filipino', dir: 'ltr' }
  ];
  const CODES = LANGS.map(l => l.code);
  window.I18N_LANGS = LANGS;

  window.isRtlLang = function (code) { return code === 'ar'; };
  window.isSupportedLang = function (code) { return CODES.indexOf(code) >= 0; };

  /* navigator.language (BCP 47) → one of the 20 supported codes. Anything else → 'en'. */
  window.detectLang = function (tag) {
    const raw = String(tag || '').toLowerCase().replace(/_/g, '-');
    if (!raw) return 'en';
    if (raw === 'zh-hant' || /^zh-(hant|tw|hk|mo)/.test(raw)) return 'zh-Hant';
    if (raw === 'zh-hans' || /^zh-(hans|cn|sg|my)/.test(raw)) return 'zh-Hans';
    const base = raw.split('-')[0];
    if (base === 'zh') return 'zh-Hans';
    if (base === 'fil' || base === 'tl') return 'fil';
    if (base === 'in' || base === 'id') return 'id';
    if (CODES.indexOf(base) >= 0) return base;
    return 'en';
  };

  window.t = function (key, vars) {
    const st = window.Settings && window.Settings.get ? window.Settings.get() : null;
    const lang = (st && st.lang) || window.detectLang(navigator.language);
    const D = window.I18N;
    let s = (D[lang] && D[lang][key]) || (D.en && D.en[key]) || (D.ja && D.ja[key]) || key;
    if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  };
})();
