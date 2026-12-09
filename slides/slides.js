/*
 * 이윤정 AI 클래스 · 웹슬라이드 엔진
 * 두온교육 공개 슬라이드에서 검증한 방식을 바탕으로 새로 쓴 엔진입니다.
 *
 * 유지한 것: #deck-data JSON, 16:9 판에 맞춘 글자 배율(--fit) 자동 맞춤,
 * #N 주소 해시, localStorage 기억, ←/→·Home/End·Esc 키, 터치 스와이프,
 * 목차 패널, 모듈 선택, 진행률 바, 프롬프트 원클릭 복사, 전체화면, 16:9 인쇄(PDF)
 *
 * 뺀 것: 강사 실시간 동기화·화면 잠금(서버가 필요한 기능)
 */
(() => {
  'use strict';

  const dataNode = document.getElementById('deck-data');
  if (!dataNode) return;

  let deck;
  try {
    deck = JSON.parse(dataNode.textContent);
  } catch (error) {
    document.body.textContent = '강의 자료(JSON)를 읽지 못했습니다. index.html 의 #deck-data 를 확인해 주세요.';
    return;
  }

  const brand = deck.brand || '이윤정 AI 클래스';
  const deckKey = document.body.dataset.deck || 'deck';
  const storageKey = `yunice-slide-${deckKey}`;
  const layoutClasses = ['layout-cover', 'layout-compare', 'layout-checklist'];

  const slides = [];
  deck.modules.forEach((module, moduleIndex) => {
    module.slides.forEach((slide, indexInModule) => {
      slides.push({ ...slide, moduleTitle: module.title, moduleIndex, indexInModule });
    });
  });
  if (!slides.length) return;

  const els = {
    slide: document.getElementById('slide'),
    moduleLabel: document.getElementById('module-label'),
    timeLabel: document.getElementById('time-label'),
    title: document.getElementById('slide-title'),
    lead: document.getElementById('slide-lead'),
    points: document.getElementById('slide-points'),
    compare: document.getElementById('slide-compare'),
    media: document.getElementById('slide-media'),
    promptCard: document.getElementById('prompt-card'),
    prompt: document.getElementById('slide-prompt'),
    activityCard: document.getElementById('activity-card'),
    activity: document.getElementById('slide-activity'),
    ghost: document.getElementById('slide-number-ghost'),
    counter: document.getElementById('slide-counter'),
    progress: document.getElementById('progress-bar'),
    prev: document.getElementById('prev-slide'),
    next: document.getElementById('next-slide'),
    moduleSelect: document.getElementById('module-select'),
    contentsPanel: document.getElementById('contents-panel'),
    contentsList: document.getElementById('contents-list'),
    contentsOpen: document.getElementById('contents-open'),
    contentsClose: document.getElementById('contents-close'),
    fullscreen: document.getElementById('fullscreen'),
    print: document.getElementById('print-deck'),
    printDeck: document.getElementById('print-deck-container'),
    copy: document.getElementById('copy-prompt'),
    toast: document.getElementById('toast'),
  };

  const hashIndex = () => {
    const match = window.location.hash.match(/^#(\d+)$/);
    return match ? Math.max(0, Math.min(slides.length - 1, Number(match[1]) - 1)) : null;
  };

  const storedIndex = () => {
    try {
      const value = Number(localStorage.getItem(storageKey));
      return Number.isInteger(value) ? Math.max(0, Math.min(slides.length - 1, value)) : 0;
    } catch (_) {
      return 0;
    }
  };

  let current = hashIndex() ?? storedIndex();
  let toastTimer;

  const setText = (node, value) => {
    if (node) node.textContent = value || '';
  };

  const showToast = (message) => {
    window.clearTimeout(toastTimer);
    setText(els.toast, message);
    els.toast.classList.add('is-visible');
    toastTimer = window.setTimeout(() => els.toast.classList.remove('is-visible'), 2000);
  };

  const closeContents = () => {
    els.contentsPanel.classList.remove('is-open');
    els.contentsOpen.setAttribute('aria-expanded', 'false');
  };

  const openContents = () => {
    els.contentsPanel.classList.add('is-open');
    els.contentsOpen.setAttribute('aria-expanded', 'true');
    const active = els.contentsList.querySelector('[aria-current="true"]');
    active?.scrollIntoView({ block: 'nearest' });
  };

  const updateHashAndStorage = () => {
    const nextHash = `#${current + 1}`;
    if (window.location.hash !== nextHash) {
      // file:// 로 열면 origin 이 null 이라 replaceState 가 실패한다 → 해시 대입으로 대체
      try {
        history.replaceState(null, '', nextHash);
      } catch (_) {
        window.location.hash = nextHash;
      }
    }
    try {
      localStorage.setItem(storageKey, String(current));
    } catch (_) {
      // 시크릿 모드에서는 저장이 막힐 수 있다. 이동은 그대로 동작한다.
    }
  };

  // 16:9 판에서 본문 글자 배율(--fit)을 큰 값부터 줄여 가며 넘치지 않는 가장 큰 값으로 맞춘다
  const FIT_STEPS = [1.5, 1.45, 1.4, 1.35, 1.3, 1.25, 1.2, 1.15, 1.1, 1.05, 1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6];
  const wideScreen = window.matchMedia('(min-width: 801px)');
  const fitSlide = () => {
    const slide = els.slide;
    if (!wideScreen.matches || slide.hidden || !els.media.hidden) {
      slide.style.removeProperty('--fit');
      return;
    }
    slide.classList.add('is-fitting');
    const blocks = [els.title, els.lead, els.points, els.compare, els.promptCard, els.activityCard].filter((node) => node && !node.hidden);
    const contentBottom = () => Math.max(...blocks.map((node) => node.offsetTop + node.offsetHeight));
    const limit = slide.clientHeight - parseFloat(getComputedStyle(slide).paddingBottom);
    for (const step of FIT_STEPS) {
      slide.style.setProperty('--fit', String(step));
      if (contentBottom() <= limit + 1) break;
    }
    slide.classList.remove('is-fitting');
  };
  let fitFrame = 0;
  const queueFit = () => {
    window.cancelAnimationFrame(fitFrame);
    fitFrame = window.requestAnimationFrame(fitSlide);
  };
  window.addEventListener('resize', queueFit);
  document.fonts?.ready.then(queueFit);

  const renderCompare = (item) => {
    els.compare.replaceChildren();
    const compare = item.compare;
    if (!compare || !compare.left || !compare.right) {
      els.compare.hidden = true;
      return;
    }
    [['left', 'is-left'], ['right', 'is-right']].forEach(([side, className]) => {
      const data = compare[side];
      const card = document.createElement('div');
      card.className = `compare-card ${className}`;
      if (data.label) {
        const label = document.createElement('span');
        label.className = 'compare-label';
        label.textContent = data.label;
        card.append(label);
      }
      const title = document.createElement('h3');
      title.textContent = data.title || '';
      card.append(title);
      if (Array.isArray(data.items) && data.items.length) {
        const list = document.createElement('ul');
        data.items.forEach((entry) => {
          const li = document.createElement('li');
          li.textContent = entry;
          list.append(li);
        });
        card.append(list);
      }
      els.compare.append(card);
    });
    els.compare.hidden = false;
  };

  const render = ({ focus = false } = {}) => {
    const item = slides[current];
    els.slide.classList.remove(...layoutClasses);
    if (item.layout) els.slide.classList.add(`layout-${item.layout}`);

    setText(els.moduleLabel, item.moduleTitle);
    setText(els.timeLabel, item.time);
    els.timeLabel.hidden = !item.time;
    setText(els.title, item.title);
    setText(els.lead, item.lead);
    els.lead.hidden = !item.lead;

    els.points.replaceChildren();
    (Array.isArray(item.points) ? item.points : []).forEach((point) => {
      const li = document.createElement('li');
      li.textContent = point;
      els.points.append(li);
    });
    els.points.hidden = els.points.childElementCount === 0;

    renderCompare(item);

    els.media.replaceChildren();
    (Array.isArray(item.images) ? item.images : []).forEach((media) => {
      if (!media || typeof media.src !== 'string' || typeof media.alt !== 'string') return;
      const figure = document.createElement('figure');
      const img = document.createElement('img');
      img.src = media.src;
      img.alt = media.alt;
      img.loading = 'eager';
      img.decoding = 'async';
      figure.append(img);
      if (typeof media.caption === 'string' && media.caption) {
        const caption = document.createElement('figcaption');
        caption.textContent = media.caption;
        figure.append(caption);
      }
      els.media.append(figure);
    });
    els.media.hidden = els.media.childElementCount === 0;

    setText(els.prompt, item.prompt);
    els.promptCard.hidden = !item.prompt;
    setText(els.activity, item.activity);
    els.activityCard.hidden = !item.activity;

    setText(els.ghost, String(current + 1).padStart(2, '0'));
    setText(els.counter, `${current + 1} / ${slides.length}`);
    els.progress.style.width = `${((current + 1) / slides.length) * 100}%`;
    els.prev.disabled = current === 0;
    els.next.disabled = current === slides.length - 1;
    els.moduleSelect.value = String(item.moduleIndex);
    const titleParts = [item.title, deck.shortTitle || brand, brand]
      .filter((part, index, list) => part && list.indexOf(part) === index);
    document.title = titleParts.join(' · ');

    els.contentsList.querySelectorAll('button').forEach((button, index) => {
      if (index === current) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });

    updateHashAndStorage();
    fitSlide();
    if (focus) els.slide.focus({ preventScroll: true });
  };

  const goTo = (index, options = {}) => {
    const next = Math.max(0, Math.min(slides.length - 1, index));
    if (next === current && !options.force) return;
    current = next;
    render({ focus: options.focus !== false });
    if (options.closeContents) closeContents();
  };

  const buildNavigation = () => {
    deck.modules.forEach((module, moduleIndex) => {
      const option = document.createElement('option');
      option.value = String(moduleIndex);
      option.textContent = module.title;
      els.moduleSelect.append(option);
    });

    let flatIndex = 0;
    deck.modules.forEach((module) => {
      const moduleItem = document.createElement('li');
      moduleItem.className = 'contents-module';
      const heading = document.createElement('strong');
      heading.textContent = module.title;
      moduleItem.append(heading);
      const list = document.createElement('ol');
      module.slides.forEach((item) => {
        const index = flatIndex++;
        const row = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        const number = document.createElement('span');
        number.textContent = String(index + 1).padStart(2, '0');
        const title = document.createElement('span');
        title.textContent = item.title;
        button.append(number, title);
        button.addEventListener('click', () => goTo(index, { closeContents: true }));
        row.append(button);
        list.append(row);
      });
      moduleItem.append(list);
      els.contentsList.append(moduleItem);
    });
  };

  const createPrintDeck = () => {
    const fragment = document.createDocumentFragment();
    slides.forEach((item, index) => {
      const article = document.createElement('article');
      article.className = 'print-slide';
      if (item.layout) article.classList.add(`is-${item.layout}`);

      const brandLine = document.createElement('p');
      brandLine.className = 'print-brand';
      brandLine.textContent = `${brand} · 유니스골드`;
      const meta = document.createElement('p');
      meta.className = 'print-meta';
      meta.textContent = `${String(index + 1).padStart(2, '0')} · ${item.moduleTitle}${item.time ? ` · ${item.time}` : ''}`;
      const title = document.createElement('h2');
      title.textContent = item.title;
      const lead = document.createElement('p');
      lead.className = 'print-lead';
      lead.textContent = item.lead || '';
      article.append(brandLine, meta, title);
      if (item.lead) article.append(lead);

      if (Array.isArray(item.points) && item.points.length) {
        const list = document.createElement('ul');
        item.points.forEach((point) => {
          const li = document.createElement('li');
          li.textContent = point;
          list.append(li);
        });
        article.append(list);
      }

      if (item.compare && item.compare.left && item.compare.right) {
        const grid = document.createElement('div');
        grid.className = 'print-compare';
        ['left', 'right'].forEach((side) => {
          const data = item.compare[side];
          const box = document.createElement('div');
          const heading = document.createElement('h3');
          heading.textContent = data.title || '';
          box.append(heading);
          if (Array.isArray(data.items)) {
            const list = document.createElement('ul');
            data.items.forEach((entry) => {
              const li = document.createElement('li');
              li.textContent = entry;
              list.append(li);
            });
            box.append(list);
          }
          grid.append(box);
        });
        article.append(grid);
      }

      if (Array.isArray(item.images) && item.images.length) {
        const media = document.createElement('div');
        media.className = 'print-media';
        item.images.forEach((source) => {
          if (!source || typeof source.src !== 'string' || typeof source.alt !== 'string') return;
          const img = document.createElement('img');
          img.src = source.src;
          img.alt = source.alt;
          media.append(img);
        });
        if (media.childElementCount) article.append(media);
      }

      if (item.prompt) {
        const label = document.createElement('p');
        label.className = 'print-prompt-label';
        label.textContent = '바로 쓰는 프롬프트';
        const prompt = document.createElement('pre');
        prompt.className = 'print-prompt';
        prompt.textContent = item.prompt;
        article.append(label, prompt);
      }
      if (item.activity) {
        const activity = document.createElement('p');
        activity.className = 'print-activity';
        activity.textContent = `직접 해보기 · ${item.activity}`;
        article.append(activity);
      }
      fragment.append(article);
    });
    els.printDeck.append(fragment);
  };

  els.prev.addEventListener('click', () => goTo(current - 1));
  els.next.addEventListener('click', () => goTo(current + 1));
  els.contentsOpen.addEventListener('click', openContents);
  els.contentsClose.addEventListener('click', closeContents);
  els.moduleSelect.addEventListener('change', () => {
    const moduleIndex = Number(els.moduleSelect.value);
    const firstIndex = slides.findIndex((item) => item.moduleIndex === moduleIndex);
    if (firstIndex >= 0) goTo(firstIndex);
  });

  // 프롬프트 원클릭 복사 (클립보드가 막히면 본문을 선택해 Ctrl+C 안내)
  els.copy.addEventListener('click', async () => {
    const text = slides[current].prompt || '';
    if (!text) return;
    els.copy.disabled = true;
    try {
      await navigator.clipboard.writeText(text);
      showToast('프롬프트를 복사했습니다. 붙여넣기 하세요.');
    } catch (_) {
      try {
        const range = document.createRange();
        range.selectNodeContents(els.prompt);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        showToast('프롬프트가 선택되었습니다. Ctrl+C 로 복사하세요.');
      } catch (_) {
        showToast('복사가 막혔습니다. 프롬프트를 직접 선택해 주세요.');
      }
    } finally {
      window.setTimeout(() => { els.copy.disabled = false; }, 400);
    }
  });

  els.print.addEventListener('click', () => window.print());
  els.fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (_) {
      showToast('이 브라우저에서는 전체화면을 쓸 수 없습니다.');
    }
  });
  document.addEventListener('fullscreenchange', () => {
    els.fullscreen.textContent = document.fullscreenElement ? '전체화면 종료' : '전체화면';
  });

  document.addEventListener('keydown', (event) => {
    const tag = event.target instanceof HTMLElement ? event.target.tagName : '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (event.key === 'ArrowRight' || event.key === 'PageDown') {
      event.preventDefault();
      goTo(current + 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
      event.preventDefault();
      goTo(current - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      goTo(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      goTo(slides.length - 1);
    } else if (event.key === 'Escape') {
      closeContents();
    }
  });

  window.addEventListener('hashchange', () => {
    const index = hashIndex();
    if (index !== null) goTo(index, { focus: false, force: true });
  });

  let touchStartX = 0;
  let touchStartY = 0;
  els.slide.addEventListener('touchstart', (event) => {
    touchStartX = event.changedTouches[0].clientX;
    touchStartY = event.changedTouches[0].clientY;
  }, { passive: true });
  els.slide.addEventListener('touchend', (event) => {
    const dx = event.changedTouches[0].clientX - touchStartX;
    const dy = event.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) goTo(current + (dx < 0 ? 1 : -1));
  }, { passive: true });

  buildNavigation();
  createPrintDeck();
  render();

  // 확인·자동 점검용 (화면에는 보이지 않음)
  window.deckDemo = {
    goTo,
    get state() {
      return {
        current,
        total: slides.length,
        hash: window.location.hash,
        fit: els.slide.style.getPropertyValue('--fit'),
        layout: slides[current]?.layout || 'default',
        contentsOpen: els.contentsPanel.classList.contains('is-open'),
      };
    },
  };
})();
