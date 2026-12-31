import { caseTable, categories, dateText, getClient, make, statuses, usePostgresCases } from './shared.js';
import { mountEditor } from './editor.js';

let legacyClient;

function mountList(client, panel, signal) {
  const rows = panel.querySelector('tbody');
  const form = panel.querySelector('form[role="search"]');
  const status = panel.querySelector('[data-status]');
  const more = panel.querySelector('[data-more]');
  const filters = [...panel.querySelectorAll('[data-filter]')];
  let active = '';
  let offset = 0;
  let generation = 0;

  function displayRow(item) {
    const row = make('tr');
    const title = make('th', item.title || '제목 없음');
    title.scope = 'row';
    row.append(title);
    for (const [label, value] of [['유형', categories[item.category]], ['지역', item.region], ['작업일', dateText(item.work_date)]]) {
      const cell = make('td', value || '미입력');
      cell.dataset.label = label;
      row.append(cell);
    }
    const state = make('td');
    state.dataset.label = '상태';
    state.append(make('span', statuses[item.status], 'case-state'));
    const action = make('td');
    const edit = make('a', '수정', 'btn secondary');
    edit.href = '/staff/cases/edit?id=' + item.id;
    edit.setAttribute('aria-label', (item.title || '제목 없음') + ' 수정');
    action.append(edit);
    row.append(state, action);
    return row;
  }

  async function list(reset) {
    const current = ++generation;
    if (reset) { offset = 0; rows.replaceChildren(); }
    status.textContent = '시공사례를 불러오는 중입니다.';
    more.hidden = true;
    const rawTitle = form.elements.title.value.trim();
    let visible;
    let hasMore;
    try {
      if (usePostgresCases) {
        const params = new URLSearchParams();
        if (active) params.set('status', active);
        if (rawTitle) params.set('title', rawTitle);
        if (offset) params.set('offset', String(offset));
        const query = params.toString();
        const response = await fetch('/api/staff/cases' + (query ? '?' + query : ''), { cache: 'no-store', signal });
        const body = await response.json().catch(() => ({}));
        if (signal.aborted || current !== generation) return;
        if (!response.ok || !body?.ok || !Array.isArray(body.items)) {
          status.textContent = '시공사례를 불러오지 못했습니다. 로그인 상태를 확인해 주세요.';
          return;
        }
        visible = body.items;
        hasMore = Boolean(body.hasMore);
      } else {
        const title = rawTitle.replace(/[\\%_*]/g, '\\$&');
        let query = client.from(caseTable).select('id,title,category,region,work_date,status')
          .order('updated_at', { ascending: false }).order('id', { ascending: false })
          .range(offset, offset + 20);
        if (title) query = query.ilike('title', '%' + title + '%');
        if (active) query = query.eq('status', active);
        const { data, error } = await query;
        if (signal.aborted || current !== generation) return;
        if (error) {
          status.textContent = '시공사례를 불러오지 못했습니다. 로그인 상태를 확인해 주세요.';
          return;
        }
        visible = data.slice(0, 20);
        hasMore = data.length > 20;
      }
    } catch {
      if (signal.aborted || current !== generation) return;
      status.textContent = '시공사례를 불러오지 못했습니다. 로그인 상태를 확인해 주세요.';
      return;
    }
    rows.append(...visible.map(displayRow));
    offset += visible.length;
    more.hidden = !hasMore;
    status.textContent = offset ? '' : '조건에 맞는 시공사례가 없습니다.';
  }

  form.addEventListener('submit', (event) => { event.preventDefault(); void list(true); });
  for (const filter of filters) filter.addEventListener('click', () => {
    active = filter.dataset.filter;
    for (const item of filters) item.setAttribute('aria-pressed', String(item === filter));
    void list(true);
  });
  more.addEventListener('click', () => { void list(false); });
  void list(true);
}

export async function mountStaffCases(root, { view, id, signal }) {
  const login = root.querySelector('#staff-login');
  const panel = root.querySelector('[data-staff-panel]');

  function showPanel(client) {
    if (signal.aborted) return;
    login.hidden = true;
    panel.hidden = false;
    if (view === 'editor') return mountEditor(client, root, panel, { id, signal });
    mountList(client, panel, signal);
  }

  if (usePostgresCases) return showPanel(null);

  const client = legacyClient ??= getClient(true);
  const signout = root.querySelector('[data-signout]');
  const loginMessage = login.querySelector('[role="status"]');
  const loginButton = login.querySelector('button[type="submit"]');
  if (!client) {
    loginMessage.textContent = '직원 로그인 연결 설정이 필요합니다.';
    return;
  }

  async function signedIn(session) {
    if (!session?.user || signal.aborted) return false;
    const { data, error } = await client.from('installation_case_staff')
      .select('user_id').eq('user_id', session.user.id).maybeSingle();
    if (signal.aborted) return false;
    if (error) throw error;
    if (!data) {
      await client.auth.signOut({ scope: 'local' });
      loginMessage.textContent = '시공사례 직원 권한이 있는 계정으로 로그인해 주세요.';
      return false;
    }
    signout.hidden = false;
    await showPanel(client);
    return true;
  }

  loginButton.disabled = false;
  login.addEventListener('submit', async (event) => {
    event.preventDefault();
    loginButton.disabled = true;
    loginMessage.textContent = '로그인 중입니다.';
    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: login.elements.email.value.trim(), password: login.elements.password.value,
      });
      login.elements.password.value = '';
      if (error) {
        loginMessage.textContent = '로그인하지 못했습니다. 이메일과 비밀번호를 확인해 주세요.';
        return;
      }
      if (await signedIn(data.session)) loginMessage.textContent = '';
    } catch {
      loginMessage.textContent = '직원 권한을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.';
    } finally {
      loginButton.disabled = false;
    }
  });
  signout.addEventListener('click', async () => {
    await client.auth.signOut({ scope: 'local' });
    if (!signal.aborted) location.replace('/staff/cases');
  });
  try {
    const { data } = await client.auth.getSession();
    await signedIn(data.session);
  } catch {
    loginMessage.textContent = '직원 권한을 확인하지 못했습니다. 다시 로그인해 주세요.';
  }
}
