import {
  approvedProductUrl, bindPhoneDialog, caseTable, caseUrl, categories, dateText,
  getClient, isUuid, make, photoObjectUrl, phoneLink, usePostgresCases,
} from './shared.js';
import { exampleImagePath, installationExamples } from './examples.js';

const navigation = document.querySelector('#site-menu');
const menu = document.querySelector('.menu');
function closeSubs(except) {
  navigation.querySelectorAll('.has-sub').forEach((group) => {
    if (group === except) return;
    group.classList.remove('open');
    group.querySelector('.sub-toggle')?.setAttribute('aria-expanded', 'false');
  });
}
function setSub(group, open) {
  group.classList.toggle('open', open);
  group.querySelector('.sub-toggle').setAttribute('aria-expanded', String(open));
}
function toggleMenu(open) {
  navigation.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  if (!open) closeSubs();
}
menu.addEventListener('click', () => toggleMenu(!navigation.classList.contains('open')));
navigation.addEventListener('click', (event) => {
  const toggle = event.target.closest('.sub-toggle');
  if (toggle) {
    const group = toggle.closest('.has-sub');
    const open = !group.classList.contains('open');
    closeSubs(group);
    setSub(group, open);
    return;
  }
  if (event.target.closest('a')) toggleMenu(false);
});
let hideTimer;
navigation.querySelectorAll('.has-sub').forEach((group) => {
  group.addEventListener('pointerenter', () => {
    if (!matchMedia('(min-width:851px) and (hover: hover) and (pointer: fine)').matches) return;
    clearTimeout(hideTimer);
    closeSubs(group);
    setSub(group, true);
  });
  group.addEventListener('pointerleave', () => {
    if (!matchMedia('(min-width:851px) and (hover: hover) and (pointer: fine)').matches) return;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => setSub(group, false), 180);
  });
});
navigation.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  const group = event.target.closest('.has-sub');
  if (group?.classList.contains('open')) {
    setSub(group, false);
    group.querySelector('.sub-toggle').focus();
    event.preventDefault();
    return;
  }
  if (navigation.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
document.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('.has-sub')) closeSubs();
});
bindPhoneDialog();

const page = document.querySelector('[data-case-view]');
const client = getClient();
const status = page.querySelector('[data-status]');
const empty = page.querySelector('[data-empty]');
const mediaUrls = new Set();
function hideStatus() { status.hidden = true; }
function message(text) {
  status.textContent = text;
  status.hidden = false;
}
window.addEventListener('pagehide', (event) => {
  if (event.persisted) return;
  for (const url of mediaUrls) URL.revokeObjectURL(url);
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function fetchPublicCaseList({ category, title, offset }) {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (title) params.set('title', title);
  if (offset) params.set('offset', String(offset));
  const query = params.toString();
  const response = await fetch('/api/cases' + (query ? '?' + query : ''), { cache: 'no-store' });
  const body = await readJson(response);
  if (!response.ok || !body || !Array.isArray(body.items)) {
    throw new Error('list');
  }
  return body;
}

async function fetchPublicCaseDetail(id) {
  const response = await fetch('/api/cases/' + id, { cache: 'no-store' });
  if (response.status === 404 || response.status === 400) return null;
  const body = await readJson(response);
  if (!response.ok || !body || body.id !== id) throw new Error('detail');
  return body;
}

function postgresPhotoUrl(id, index) {
  return '/api/cases/' + id + '/photos/' + index;
}

async function addPhoto(container, source, alt) {
  if (!source) return null;
  try {
    const fromApi = Boolean(source.url);
    if (!fromApi && (!source.path || !client)) return null;
    const url = fromApi ? source.url : await photoObjectUrl(client, source.path);
    if (!url) return null;
    if (!container.isConnected) {
      if (!fromApi) URL.revokeObjectURL(url);
      return null;
    }
    if (!fromApi) mediaUrls.add(url);
    const image = make('img');
    image.src = url;
    image.alt = alt;
    image.decoding = 'async';
    const placeholder = container.querySelector('span:not(.photo-hint)');
    image.addEventListener('load', () => { if (placeholder) placeholder.hidden = true; }, { once: true });
    image.addEventListener('error', () => {
      image.remove();
      if (!fromApi) {
        URL.revokeObjectURL(url);
        mediaUrls.delete(url);
      }
    }, { once: true });
    container.prepend(image);
    return image;
  } catch {
    return null;
  }
}

if (!usePostgresCases && !client) {
  message('시공사례를 준비 중입니다.');
} else if (page.dataset.caseView === 'list') {
  const cards = page.querySelector('[data-results]');
  const form = page.querySelector('form');
  const filters = [...page.querySelectorAll('[data-filter]')];
  const more = page.querySelector('[data-more]');
  const examplesIntro = page.querySelector('[data-examples-intro]');
  const examplesEmpty = page.querySelector('[data-examples-empty]');
  const step = 12;
  let category = '';
  let offset = 0;
  let generation = 0;
  let hasPublishedCases;
  let firstPageRequest;

  const pending = new WeakMap();
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      const { source, alt } = pending.get(entry.target);
      void addPhoto(entry.target, source, alt);
    }
  }, { rootMargin: '160px' });

  function displayCard(item) {
    const link = make('a', '', 'card case-card');
    link.href = caseUrl(item.id);
    const photo = make('div', '', 'case-photo card-photo');
    photo.append(make('span', '시공사례 사진'));
    const body = make('div', '', 'case-card-body');
    body.append(make('p', categories[item.category], 'case-type'),
      make('h2', item.title));
    if (item.region) body.append(make('p', item.region, 'case-place'));
    if (item.summary) body.append(make('p', item.summary, 'case-summary'));
    link.append(photo, body);
    if (item.photo_paths[0]) {
      pending.set(photo, {
        source: usePostgresCases
          ? { url: postgresPhotoUrl(item.id, 0) }
          : { path: item.photo_paths[0] },
        alt: item.title,
      });
      observer.observe(photo);
    }
    return link;
  }

  function displayExamples(title) {
    const normalizedTitle = title.toLowerCase();
    const matches = installationExamples.filter((example) =>
      (!category || category === example.id) && example.title.toLowerCase().includes(normalizedTitle));
    const links = matches.map((example) => {
      const link = make('a', '', 'card case-card');
      link.href = '/cases/examples/' + example.id;
      const photo = make('div', '', 'case-photo card-photo');
      const image = make('img');
      image.src = exampleImagePath(example.id);
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      photo.append(image);
      const body = make('div', '', 'case-card-body');
      body.append(make('p', categories[example.id] + ' · 구성 예시', 'case-type'),
        make('h3', example.title));
      link.append(photo, body);
      return link;
    });
    cards.append(...links);
    examplesIntro.hidden = false;
    examplesEmpty.hidden = links.length > 0;
    hideStatus();
  }

  async function load(reset) {
    const current = ++generation;
    if (reset) {
      observer.disconnect();
      for (const url of mediaUrls) URL.revokeObjectURL(url);
      mediaUrls.clear();
      cards.replaceChildren();
      offset = 0;
    }
    empty.hidden = true;
    more.hidden = true;
    examplesIntro.hidden = true;
    examplesEmpty.hidden = true;
    message('시공사례를 불러오는 중입니다.');
    const rawTitle = form.elements.title.value.trim();
    let visible;
    let hasMore;
    try {
      if (usePostgresCases) {
        const firstUnfilteredPage = !offset && !category && !rawTitle;
        let firstPage;
        if (!offset && (!hasPublishedCases || firstUnfilteredPage)) {
          firstPage = await (firstPageRequest ??= fetchPublicCaseList({}).finally(() => { firstPageRequest = null; }));
          if (current !== generation) return;
          hasPublishedCases = firstPage.items.length > 0 || Boolean(firstPage.hasMore);
          if (!hasPublishedCases) {
            displayExamples(rawTitle);
            return;
          }
        }
        const result = firstPage && firstUnfilteredPage
          ? firstPage
          : await fetchPublicCaseList({ category, title: rawTitle, offset });
        if (current !== generation) return;
        visible = result.items;
        hasMore = Boolean(result.hasMore);
      } else {
        const title = rawTitle.replace(/[\\%_*]/g, '\\$&');
        let query = client.from(caseTable)
          .select('id,title,category,region,summary,photo_paths,published_at')
          .eq('status', 'published').order('published_at', { ascending: false })
          .order('id', { ascending: false }).range(offset, offset + step);
        if (category) query = query.eq('category', category);
        if (title) query = query.ilike('title', '%' + title + '%');
        const { data, error } = await query;
        if (current !== generation) return;
        if (error) {
          message('시공사례를 불러오지 못했습니다. 검색을 다시 눌러 주세요.');
          return;
        }
        visible = data.slice(0, step);
        hasMore = data.length > step;
      }
    } catch {
      if (current !== generation) return;
      message('시공사례를 불러오지 못했습니다. 검색을 다시 눌러 주세요.');
      return;
    }
    hideStatus();
    cards.append(...visible.map(displayCard));
    offset += visible.length;
    more.hidden = !hasMore;
    empty.hidden = offset !== 0;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void load(true);
  });
  for (const filter of filters) {
    filter.addEventListener('click', () => {
      category = filter.dataset.filter;
      for (const item of filters) item.setAttribute('aria-pressed', String(item === filter));
      void load(true);
    });
  }
  more.addEventListener('click', () => { void load(false); });
  void load(true);
} else {
  const id = location.pathname.split('/').filter(Boolean).at(-1);
  const article = page.querySelector('article');
  const photoDialog = page.querySelector('dialog');

  function photoButton(source, alt) {
    const button = make('button', '', 'story-photo case-photo');
    button.type = 'button';
    button.disabled = true;
    button.append(make('span', '시공사례 사진'));
    const hint = make('span', '눌러서 확대', 'photo-hint');
    hint.hidden = true;
    button.append(hint);
    button.setAttribute('aria-label', alt + ' 확대');
    button.addEventListener('click', () => {
      const shown = button.querySelector('img');
      if (!shown) return;
      const image = photoDialog.querySelector('img');
      image.src = shown.src;
      image.alt = alt;
      photoDialog.showModal();
    });
    return { button, async load() {
      const image = await addPhoto(button, source, alt);
      if (!image) return;
      button.disabled = false;
      hint.hidden = false;
    } };
  }

  function textSection(field, content) {
    const group = page.querySelector('[data-' + field + ']');
    group.hidden = !content;
    if (content) group.querySelector('p').textContent = content;
  }

  async function showCase() {
    if (!isUuid(id)) {
      hideStatus();
      empty.hidden = false;
      return;
    }
    let item;
    try {
      if (usePostgresCases) {
        item = await fetchPublicCaseDetail(id);
      } else {
        const { data, error } = await client.from(caseTable)
          .select('id,title,category,region,work_date,customer_request,proposal,specs,process,result,photo_paths,related_product_url')
          .eq('status', 'published').eq('id', id).maybeSingle();
        if (error) throw new Error('detail');
        item = data;
      }
    } catch {
      message('시공사례를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    hideStatus();
    if (!item) {
      empty.hidden = false;
      return;
    }

    document.title = item.title + ' | 영남컴퓨터';
    page.querySelector('h1').textContent = item.title;
    page.querySelector('[data-meta]').textContent = [categories[item.category], item.region, dateText(item.work_date)].filter(Boolean).join(' · ');
    article.hidden = false;

    const [cover, ...rest] = item.photo_paths || [];
    if (cover) {
      const photo = photoButton(
        usePostgresCases ? { url: postgresPhotoUrl(item.id, 0) } : { path: cover },
        item.title + ' 대표 사진',
      );
      article.prepend(photo.button);
      void photo.load();
    }
    textSection('request', item.customer_request);
    textSection('proposal', item.proposal);
    textSection('process', item.process);
    textSection('result', item.result);
    const photos = page.querySelector('[data-photos]');
    for (const [index, path] of rest.entries()) {
      const photo = photoButton(
        usePostgresCases ? { url: postgresPhotoUrl(item.id, index + 1) } : { path },
        item.title + ' 사진 ' + (index + 2),
      );
      photos.append(photo.button);
      void photo.load();
    }
    if (rest.length) photos.closest('section').hidden = false;
    const specifications = page.querySelector('[data-specs]');
    if (item.specs?.length) {
      specifications.hidden = false;
      for (const spec of item.specs) {
        const row = make('tr');
        const label = make('th', spec.name);
        label.scope = 'row';
        row.append(label, make('td', spec.description), make('td', spec.quantity));
        specifications.querySelector('tbody').append(row);
      }
    }

    const related = page.querySelector('[data-related]');
    const product = approvedProductUrl(item.related_product_url);
    if (product) {
      related.href = product;
      related.hidden = false;
    }
    const inquiry = page.querySelector('[data-inquiry]');
    inquiry.href = phoneLink;
    page.querySelector('[data-copy]').addEventListener('click', async () => {
      const content = item.title + '\n' + new URL(caseUrl(item.id), location.origin).href;
      const feedback = page.querySelector('[data-copy-feedback]');
      const manual = page.querySelector('[data-copy-value]');
      try {
        await navigator.clipboard.writeText(content);
        manual.hidden = true;
        feedback.textContent = '사례 제목과 주소를 복사했습니다.';
      } catch {
        manual.value = content;
        manual.hidden = false;
        manual.select();
        feedback.textContent = '선택된 내용을 복사해 주세요.';
      }
    });
  }

  photoDialog.querySelector('button').addEventListener('click', () => photoDialog.close());
  void showCase();
}
