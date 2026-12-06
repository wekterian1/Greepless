/* ui/i18n.js — Lightweight EN / TR UI Localization (Codebase remains in English) */
(function (window, document) {
  'use strict';

  const LANGUAGES = [
    { code: 'en', label: 'EN' },
    { code: 'tr', label: 'TR' }
  ];

  // Keyed by canonical English UI text
  const DICT = {
    tr: {
      'Grid Hub': 'Grid Hub',
      'Main Canvas': 'Ana Kanvas',
      'COMPILE: Mermaid + AI': 'DERLE: Mermaid + AI',
      'New Node': 'Yeni Node',
      'Area & Comment': 'Alan & Yorum',
      'I/O Only': 'Sadece G/Ç',
      'System Shield': 'Sistem Kalkanı',
      'LAYER FILTERS': 'KATMAN FİLTRELERİ',
      'AI PRIORITY QUEUE': 'AI ÖNEM SIRASI (KUYRUK)',
      'System Summary': 'Sistem Özeti',
      'Node': 'Düğüm',
      'Mermaid': 'Mermaid',
      'AI Pack': 'AI Paketi',
      'Fit': 'Sığdır',
      'Reset': 'Sıfırla',
      'Copy': 'Kopyala',
      'Close (Esc)': 'Kapat (Esc)',
      'Add to Queue': 'Kuyruğa Ekle',
      '✏️ Draw Area on Canvas': '✏️ Tuvalde Alan Çiz',
      'Add Selected Area & Comment (AI Queue)': 'Seçili Alan & Yorum Ekle (AI Kuyruğu)',
      'PANELS:': 'PANELLER:',
      'Top [U]': 'Üst [U]',
      'Left [L]': 'Sol [L]',
      'Right [R]': 'Sağ [R]',
      'Bottom [B]': 'Alt [B]',
      'Zen / All [F]': 'Zen / Tümü [F]',
      'Open Selected in Window [O]': 'Seçiliyi Pencerede Aç [O]',
      'Close Windows': 'Pencereleri Kapat',
      'Ctrl+K · Global CRUD': 'Ctrl+K · Genel CRUD',
      'Module Switcher Hub': 'Modül Geçiş Merkezi',
      'All (12)': 'Tümü (12)',
      'Core (4)': 'Çekirdek (4)',
      'Engineering (4)': 'Mühendislik (4)',
      'Knowledge & AI (4)': 'Bilgi & AI (4)',
      'Hide Menu': 'Menüyü Gizle',
      '☰ Show Page Switcher Menu': '☰ Sayfa Geçiş Menüsünü Göster',
      'Page Switcher:': 'Sayfa Geçişi:',
      'Attach Node:': 'Node Bağla:',
      '+ Test Node': '+ Test Node',
      '+ Security Node': '+ Güvenlik Node',
      '+ Freeplan Node': '+ Freeplan Node',
      'All Links': 'Tüm Bağlantılar',
      'Clear Selection (Esc)': 'Seçimi Temizle (Esc)',
      'LEFT · PAGE TREE': 'SOL · SAYFA AĞACI',
      'RIGHT · DETAILS & WINDOW': 'SAĞ · DETAY & PENCERE',
      'Hide Bottom': 'Altı Gizle',
      '⚡ Open Module': '⚡ Modülü Aç',
      '🪟 Open in Window [O]': '🪟 Pencerede Aç [O]',
      '🪟 Open in Window': '🪟 Pencerede Aç',
      'Canvas': 'Kanvas',
      'Queue': 'Kuyruk',
      'Inspector': 'İnceleyici',
      'Select': 'Seç',
      'I/O': 'G/Ç',
      'Comment': 'Yorum',
      'Window': 'Pencere',
      'Save': 'Kaydet',
      'Reload': 'Yenile',
      'Undo': 'Geri Al',
      'Plan': 'Plan',
      'Build': 'Üretim',
      'Send': 'Gönder',
      'Change Log': 'Değişiklik Logu',
      'Search: Node, API, DB, Comment...': 'Ara: Node, API, DB, Yorum...',
      'Search modules or tools...': 'Modül veya araç ara...',
      'Write an AI task comment or file note for this area...': 'Bu alan için AI görev yorumu veya dosya notu yazın...',
      'Open Project': 'Proje Aç',
      'Scan Codebase': 'Kod Tabanını Tara',
      'Browse...': 'Gözat...',
      'Open & Scan': 'Aç & Tara',
      'Open Local Project Folder & Auto-Scan Codebase': 'Yerel Proje Klasörünü Aç & Kod Tabanını Otomatik Tara',
      'Close': 'Kapat'
    }
  };

  let currentLang = 'en';
  try {
    const saved = localStorage.getItem('bp_ui_lang');
    if (saved && LANGUAGES.some(function (l) { return l.code === saved; })) currentLang = saved;
  } catch (e) {}

  function translateText(enText, lang) {
    if (lang === 'en' || !DICT[lang]) return enText;
    const trimmed = enText.trim();
    if (!trimmed) return enText;
    const mapped = DICT[lang][trimmed];
    if (!mapped) return enText;
    return enText.replace(trimmed, mapped);
  }

  function applyTranslations(rootEl) {
    const scope = rootEl || document.body;
    if (!scope) return;
    const elements = scope.querySelectorAll('button, span, h1, h2, h3, label, a, strong');
    elements.forEach(function (el) {
      if (el.closest('pre, code, textarea, .material-symbols-outlined') || el.classList.contains('material-symbols-outlined')) return;
      if (el.children.length > 0) return;
      if (!el.dataset.i18nEn) {
        const raw = el.textContent || '';
        const t = raw.trim();
        if (t && DICT.tr[t]) el.dataset.i18nEn = raw;
      }
      if (el.dataset.i18nEn) {
        el.textContent = translateText(el.dataset.i18nEn, currentLang);
      }
    });
    const inputs = scope.querySelectorAll('input[placeholder], textarea[placeholder]');
    inputs.forEach(function (inp) {
      if (!inp.dataset.i18nPhEn) {
        const ph = (inp.getAttribute('placeholder') || '').trim();
        if (ph && DICT.tr[ph]) inp.dataset.i18nPhEn = ph;
      }
      if (inp.dataset.i18nPhEn) {
        inp.setAttribute('placeholder', translateText(inp.dataset.i18nPhEn, currentLang));
      }
    });
    document.documentElement.lang = currentLang;
  }

  function setLanguage(lang) {
    if (!LANGUAGES.some(function (l) { return l.code === lang; })) return;
    currentLang = lang;
    try { localStorage.setItem('bp_ui_lang', lang); } catch (e) {}
    applyTranslations(document.body);
    const sel = document.getElementById('stLangSelect');
    if (sel && sel.value !== lang) sel.value = lang;
  }

  function mountSelector() {
    const rightBar = document.querySelector('#stitchAppHeader .st-header-right');
    if (!rightBar || document.getElementById('stLangSelect')) return;
    const sel = document.createElement('select');
    sel.id = 'stLangSelect';
    sel.className = 'obs-select';
    sel.setAttribute('aria-label', 'UI Language');
    sel.title = 'Interface Language (EN / TR)';
    sel.style.padding = '4px 8px';
    sel.style.fontSize = '11.5px';
    LANGUAGES.forEach(function (l) {
      const opt = document.createElement('option');
      opt.value = l.code;
      opt.textContent = l.label;
      if (l.code === currentLang) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', function () { setLanguage(this.value); });
    rightBar.insertBefore(sel, rightBar.firstChild);
  }

  function init() {
    mountSelector();
    if (currentLang !== 'en') applyTranslations(document.body);
    if (typeof MutationObserver !== 'undefined') {
      let timer = null;
      const obs = new MutationObserver(function () {
        if (currentLang === 'en') return;
        clearTimeout(timer);
        timer = setTimeout(function () { applyTranslations(document.body); }, 60);
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.BlueprintI18n = {
    LANGUAGES: LANGUAGES,
    getLanguage: function () { return currentLang; },
    setLanguage: setLanguage,
    applyTranslations: applyTranslations
  };
})(window, document);
