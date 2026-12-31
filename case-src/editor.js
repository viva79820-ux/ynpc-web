import { resizeCasePhoto } from './case-photo-resize.js';
import {
  allowedImages, approvedProductUrl, caseTable, categories, isUuid, make,
  maxFileBytes, maxPhotos, photoBucket, photoObjectUrl, statuses, usePostgresCases,
} from './shared.js';

const columns = 'id,status,title,category,region,work_date,summary,customer_request,proposal,specs,process,result,photo_paths,related_product_url,consent_confirmed,redaction_confirmed,updated_at';
const fieldNames = ['title', 'category', 'region', 'work_date', 'summary', 'customer_request',
  'proposal', 'process', 'result', 'related_product_url'];

async function preparePhoto(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob((data) =>
      data?.type === 'image/webp' ? resolve(data) : reject(new Error('사진을 변환하지 못했습니다.')),
    'image/webp', 0.86));
  } finally {
    bitmap.close();
  }
}

export async function mountEditor(client, root, panel, { id, signal }) {
  const editor = panel.querySelector('#case-editor');
  const form = editor.elements;
  const alerts = panel.querySelector('[data-errors]');
  const errors = alerts.querySelector('ul');
  const feedback = panel.querySelector('[data-feedback]');
  const state = panel.querySelector('[data-state]');
  const specs = panel.querySelector('[data-specs]');
  const specTemplate = root.querySelector('#spec-row');
  const photoList = panel.querySelector('[data-photo-list]');
  const preview = root.querySelector('#staff-preview');
  const selection = panel.querySelector('input[type="file"]');
  const photoStatus = panel.querySelector('[data-photo-status]');
  const photos = [];
  let editHref = location.href;
  let current = null;
  let saving = false;
  let preparingPhotos = false;

  signal.addEventListener('abort', () => {
    for (const photo of photos) {
      if (photo.url) URL.revokeObjectURL(photo.url);
    }
  }, { once: true });

  function updateEditUrl() {
    if (signal.aborted || location.href !== editHref) return;
    const url = new URL(editHref);
    url.searchParams.set('id', current.id);
    if (url.href !== editHref) {
      // Keep Next's existing history entry so saving does not interrupt a pending navigation.
      history.replaceState(history.state, '', url);
      editHref = url.href;
    }
    panel.querySelector('h1').textContent = '시공사례 수정';
  }

  function fail(messages) {
    errors.replaceChildren(...messages.map((text) => make('li', text)));
    alerts.hidden = false;
    alerts.focus();
  }

  function addRow(spec = {}) {
    const row = specTemplate.content.firstElementChild.cloneNode(true);
    for (const input of row.querySelectorAll('input')) input.value = spec[input.name] || '';
    specs.append(row);
    return row;
  }

  function collectSpecs() {
    return [...specs.children].map((row) => Object.fromEntries(
      [...row.querySelectorAll('input')].map(({ name, value }) => [name, value.trim()])
    )).filter((item) => Object.values(item).some(Boolean));
  }

  function setState() {
    state.textContent = current ? statuses[current.status] : '작성 중';
  }

  function photosLocked() {
    return !usePostgresCases && Boolean(current && current.status !== 'draft');
  }

  function fillForm(data) {
    for (const name of fieldNames) form.namedItem(name).value = data[name] || '';
    form.consent_confirmed.checked = data.consent_confirmed;
    form.redaction_confirmed.checked = data.redaction_confirmed;
    specs.replaceChildren();
    for (const spec of data.specs || []) addRow(spec);
    if (!specs.children.length) addRow();
    for (const photo of photos) {
      if (photo.url) URL.revokeObjectURL(photo.url);
    }
    photos.splice(0, photos.length, ...(data.photo_paths || []).map((path) => ({ path, url: '' })));
    void Promise.all(photos.map(async (item, index) => {
      try {
        const response = await fetch('/api/staff/cases/' + data.id + '/photos/' + index, {
          cache: 'no-store', signal,
        });
        if (!response.ok) return;
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        if (signal.aborted || !photos.includes(item)) {
          URL.revokeObjectURL(url);
          return;
        }
        item.url = url;
        if (!saving) refreshPhotos();
      } catch {
        // Missing photos keep the existing empty preview.
      }
    }));
  }

  function selectParams() {
    const fields = Object.fromEntries(fieldNames.map((name) => [name, form.namedItem(name).value.trim()]));
    return {
      ...fields,
      category: fields.category || null,
      work_date: fields.work_date || null,
      related_product_url: fields.related_product_url || null,
      specs: collectSpecs(),
      consent_confirmed: form.consent_confirmed.checked,
      redaction_confirmed: form.redaction_confirmed.checked,
    };
  }

  function validate(fields, status) {
    const issues = [];
    if (fields.related_product_url && !approvedProductUrl(fields.related_product_url)) {
      issues.push('관련 상품 주소는 연결이 완료된 영남컴퓨터 쇼핑몰 주소를 입력해 주세요.');
    }
    if (status === 'published') {
      if (!fields.title) issues.push('제목을 적어 주세요.');
      if (!fields.category) issues.push('작업 유형을 선택해 주세요.');
      if (!photos.length) issues.push('대표 사진을 선택해 주세요.');
      if (!fields.process) issues.push('작업 과정에 작업 내용을 적어 주세요.');
      if (!fields.consent_confirmed) issues.push('고객이 공개에 동의했는지 확인해 주세요.');
      if (!fields.redaction_confirmed) issues.push('사진과 글에서 개인정보를 가렸는지 확인해 주세요.');
    }
    if (issues.length) fail(issues);
    return !issues.length;
  }

  function refreshPhotos() {
    if (signal.aborted) return;
    photoStatus.textContent = photos.length ? photos.length + '장 · 첫 번째 사진이 대표 사진입니다.' : '선택한 사진이 없습니다.';
    photoList.replaceChildren();
    for (const [index, item] of photos.entries()) {
      const row = make('li', '', 'photo-row');
      const label = make('span', index === 0 ? '대표 사진' : '추가 사진 ' + index);
      if (item.url) {
        const image = make('img');
        image.src = item.url;
        image.alt = '';
        row.append(image);
      }
      row.append(label);
      const actions = make('div', '', 'photo-actions');
      for (const action of [
        ['위로', -1, index === 0], ['아래로', 1, index === photos.length - 1], ['빼기', 0, false],
      ]) {
        const [text, shift, disabled] = action;
        const btn = make('button', text, 'btn secondary');
        btn.type = 'button';
        btn.disabled = disabled || photosLocked();
        btn.setAttribute('aria-label', label.textContent + ' ' + text);
        btn.addEventListener('click', () => {
          if (shift) {
            [photos[index], photos[index + shift]] = [photos[index + shift], photos[index]];
          } else {
            const [removed] = photos.splice(index, 1);
            if (removed.url) URL.revokeObjectURL(removed.url);
          }
          refreshPhotos();
          const target = photoList.children[Math.min(index + shift, photos.length - 1)];
          (target?.querySelector('button:not(:disabled)') || selection).focus();
        });
        actions.append(btn);
      }
      row.append(actions);
      photoList.append(row);
    }
  }

  async function cleanup(paths) {
    if (!paths.length) return true;
    const { error } = await client.storage.from(photoBucket).remove(paths);
    return !error;
  }

  async function save(status) {
    if (saving || preparingPhotos) return;
    const fields = selectParams();
    if (!validate(fields, status)) return;
    saving = true;
    alerts.hidden = true;
    const controls = [...editor.querySelectorAll('button,input,textarea,select')];
    const availability = controls.map((control) => control.disabled);
    for (const control of controls) control.disabled = true;
    feedback.textContent = '저장 중입니다.';
    const uploads = new Map();
    try {
      if (usePostgresCases) {
        const payload = { ...fields };
        if (current?.id) payload.id = current.id;
        const saveDraft = async (body) => {
          const response = await fetch('/api/staff/cases/drafts', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          });
          const result = await response.json().catch(() => ({}));
          return { response, result };
        };
        if (!current || current.status === 'draft') {
          const first = await saveDraft(payload);
          if (first.response.status === 401) {
            feedback.textContent = '로그인이 필요합니다.';
            return;
          }
          if (first.response.status === 403) {
            feedback.textContent = '직원만 저장할 수 있습니다.';
            return;
          }
          if (!first.response.ok || !first.result?.ok || !first.result.case?.id) {
            feedback.textContent = first.result?.message || '저장 결과를 확인하지 못했습니다. 목록에서 상태를 확인한 뒤 다시 시도해 주세요.';
            return;
          }
          current = first.result.case;
          updateEditUrl();
          setState();

          const kept = await saveDraft({
            ...payload,
            id: current.id,
            photo_paths: photos.filter((photo) => photo.path).map((photo) => photo.path),
          });
          if (!kept.response.ok || !kept.result?.ok || !kept.result.case?.id) {
            feedback.textContent = kept.result?.message || '저장 결과를 확인하지 못했습니다. 목록에서 상태를 확인한 뒤 다시 시도해 주세요.';
            return;
          }
          current = kept.result.case;

          try {
            for (const photo of photos.filter((item) => !item.path)) {
              const data = new FormData();
              data.append('file', await resizeCasePhoto(photo.file));
              const uploaded = await fetch('/api/staff/cases/drafts/' + current.id + '/photos', {
                method: 'POST',
                body: data,
              });
              const uploadedBody = await uploaded.json().catch(() => ({}));
              if (uploaded.status === 401) {
                feedback.textContent = '로그인이 필요합니다.';
                refreshPhotos();
                return;
              }
              if (uploaded.status === 403) {
                feedback.textContent = '직원만 저장할 수 있습니다.';
                refreshPhotos();
                return;
              }
              if (!uploaded.ok || !uploadedBody?.ok || !uploadedBody.photoPath) {
                feedback.textContent = uploadedBody?.message || '사진을 저장하지 못했습니다. 목록에서 상태를 확인한 뒤 다시 시도해 주세요.';
                fillForm(current);
                refreshPhotos();
                return;
              }
              photo.path = uploadedBody.photoPath;
              photo.file = null;
            }
          } catch (error) {
            feedback.textContent = error?.code === 'CASE_PHOTO_RESIZE'
              ? error.message
              : '사진을 저장하지 못했습니다. 목록에서 상태를 확인한 뒤 다시 시도해 주세요.';
            fillForm(current);
            refreshPhotos();
            return;
          }

          const ordered = await saveDraft({
            ...payload,
            id: current.id,
            photo_paths: photos.map((photo) => photo.path),
          });
          if (!ordered.response.ok || !ordered.result?.ok || !ordered.result.case?.id) {
            feedback.textContent = ordered.result?.message || '저장 결과를 확인하지 못했습니다. 목록에서 상태를 확인한 뒤 다시 시도해 주세요.';
            refreshPhotos();
            return;
          }
          current = ordered.result.case;
          setState();
          refreshPhotos();
          if (status === 'draft') {
            feedback.textContent = statuses.draft + ' 상태로 저장했습니다.';
            return;
          }
        } else if (status === 'draft') {
          feedback.textContent = '공개·비공개 사례는 임시저장할 수 없습니다.';
          return;
        } else {
          try {
            for (const photo of photos.filter((item) => !item.path)) {
              const data = new FormData();
              data.append('file', await resizeCasePhoto(photo.file));
              const uploaded = await fetch('/api/staff/cases/' + current.id + '/photos', {
                method: 'POST',
                body: data,
              });
              const uploadedBody = await uploaded.json().catch(() => ({}));
              if (uploaded.status === 401) {
                feedback.textContent = '로그인이 필요합니다.';
                fillForm(current);
                refreshPhotos();
                return;
              }
              if (uploaded.status === 403) {
                feedback.textContent = '직원만 저장할 수 있습니다.';
                fillForm(current);
                refreshPhotos();
                return;
              }
              if (!uploaded.ok || !uploadedBody?.ok || !uploadedBody.photoPath) {
                feedback.textContent = uploadedBody?.message || '사진을 저장하지 못했습니다. 목록에서 상태를 확인한 뒤 다시 시도해 주세요.';
                fillForm(current);
                refreshPhotos();
                return;
              }
              photo.path = uploadedBody.photoPath;
              photo.file = null;
            }
          } catch (error) {
            feedback.textContent = error?.code === 'CASE_PHOTO_RESIZE'
              ? error.message
              : '사진을 저장하지 못했습니다. 목록에서 상태를 확인한 뒤 다시 시도해 주세요.';
            fillForm(current);
            refreshPhotos();
            return;
          }

          const edited = await fetch('/api/staff/cases/' + current.id, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              ...fields,
              photo_paths: photos.map((photo) => photo.path),
            }),
          });
          const editedBody = await edited.json().catch(() => ({}));
          if (edited.status === 401) {
            feedback.textContent = '로그인이 필요합니다.';
            fillForm(current);
            refreshPhotos();
            return;
          }
          if (edited.status === 403) {
            feedback.textContent = '직원만 저장할 수 있습니다.';
            fillForm(current);
            refreshPhotos();
            return;
          }
          if (!edited.ok || !editedBody?.ok || !editedBody.case?.id) {
            feedback.textContent = editedBody?.message || '저장 결과를 확인하지 못했습니다. 목록에서 상태를 확인한 뒤 다시 시도해 주세요.';
            fillForm(current);
            refreshPhotos();
            return;
          }
          current = editedBody.case;
          fillForm(current);
          setState();
          refreshPhotos();
          if (status === current.status) {
            feedback.textContent = statuses[status] + ' 상태로 저장했습니다.';
            return;
          }
        }

        const action = status === 'published' ? 'publish' : 'private';
        const changed = await fetch('/api/staff/cases/' + current.id + '/' + action, { method: 'POST' });
        const changedBody = await changed.json().catch(() => ({}));
        if (changed.status === 401) {
          feedback.textContent = '로그인이 필요합니다.';
          return;
        }
        if (changed.status === 403) {
          feedback.textContent = '직원만 저장할 수 있습니다.';
          return;
        }
        if (!changed.ok || !changedBody?.ok || !changedBody.case?.id) {
          feedback.textContent = changedBody?.message || '저장 결과를 확인하지 못했습니다. 목록에서 상태를 확인한 뒤 다시 시도해 주세요.';
          return;
        }
        current = changedBody.case;
        setState();
        selection.disabled = photosLocked();
        refreshPhotos();
        feedback.textContent = statuses[status] + ' 상태로 저장했습니다.';
        return;
      }
      if (!current) {
        const { data, error } = await client.from(caseTable)
          .insert({ ...fields, status: 'draft' }).select(columns).single();
        if (error) throw error;
        current = data;
        updateEditUrl();
        setState();
      }

      for (const photo of photos.filter((item) => !item.path)) {
        const path = current.id + '/' + crypto.randomUUID() + '.webp';
        const data = await preparePhoto(photo.file);
        const { error } = await client.storage.from(photoBucket).upload(path, data, {
          contentType: 'image/webp', cacheControl: '0', upsert: false,
        });
        if (error) throw error;
        uploads.set(photo, path);
      }

      const orderedPaths = photos.map((photo) => photo.path || uploads.get(photo));
      const obsolete = current.photo_paths.filter((path) => !orderedPaths.includes(path));
      const { data, error } = await client.from(caseTable)
        .update({ ...fields, status, photo_paths: orderedPaths })
        .eq('id', current.id).eq('updated_at', current.updated_at)
        .select(columns).maybeSingle();
      if (error) throw error;
      if (!data) {
        feedback.textContent = '다른 화면에서 내용이 바뀌었거나 권한이 달라졌습니다. 작성 내용을 확인한 뒤 다시 열어 주세요.';
        await cleanup([...uploads.values()]);
        return;
      }
      for (const [photo, path] of uploads) { photo.path = path; photo.file = null; }
      current = data;
      setState();
      const cleaned = await cleanup(obsolete);
      feedback.textContent = statuses[status] + ' 상태로 저장했습니다.' +
        (cleaned ? '' : ' 분리한 사진 일부를 저장소에서 정리하지 못했습니다.');
    } catch {
      await cleanup([...uploads.values()]).catch(() => {});
      feedback.textContent = '저장 결과를 확인하지 못했습니다. 목록에서 상태를 확인한 뒤 다시 시도해 주세요.';
    } finally {
      controls.forEach((control, index) => { control.disabled = availability[index]; });
      if (photosLocked()) {
        selection.disabled = true;
        refreshPhotos();
      }
      saving = false;
    }
  }

  if (id) {
    if (!isUuid(id)) {
      fail(['사례 주소를 확인해 주세요.']);
      return;
    }
    let data = null;
    if (usePostgresCases) {
      const response = await fetch('/api/staff/cases/' + id, { cache: 'no-store', signal });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body?.ok || !body.case?.id) {
        fail(['시공사례를 열지 못했습니다. 목록으로 돌아가 주세요.']);
        return;
      }
      data = body.case;
    } else {
      const loaded = await client.from(caseTable).select(columns).eq('id', id).maybeSingle();
      if (loaded.error || !loaded.data) {
        fail(['시공사례를 열지 못했습니다. 목록으로 돌아가 주세요.']);
        return;
      }
      data = loaded.data;
    }
    if (signal.aborted) return;
    current = data;
    panel.querySelector('h1').textContent = '시공사례 수정';
    if (usePostgresCases) {
      fillForm(data);
    } else {
      for (const name of fieldNames) form.namedItem(name).value = data[name] || '';
      form.consent_confirmed.checked = data.consent_confirmed;
      form.redaction_confirmed.checked = data.redaction_confirmed;
      for (const spec of data.specs || []) addRow(spec);
      const saved = (data.photo_paths || []).map((path) => ({ path, url: '' }));
      photos.push(...saved);
      void Promise.all(saved.map(async (item) => {
        const url = await photoObjectUrl(client, item.path).catch(() => '');
        if (signal.aborted || !photos.includes(item)) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        item.url = url;
        if (!saving) refreshPhotos();
      }));
    }
  }
  if (!specs.children.length) addRow();
  unsetBusy();

  function unsetBusy() {
    setState();
    selection.disabled = photosLocked();
    refreshPhotos();
    editor.hidden = false;
  }

  panel.querySelector('[data-add-spec]').addEventListener('click', () => {
    if (specs.children.length >= 20) {
      feedback.textContent = '납품 사양은 최대 20줄까지 등록할 수 있습니다.';
      return;
    }
    addRow().querySelector('input').focus();
  });
  specs.addEventListener('click', (event) => {
    const remove = event.target.closest('[data-remove-spec]');
    if (remove) remove.closest('.spec-line').remove();
  });
  selection.addEventListener('change', () => {
    if (photosLocked() || preparingPhotos) {
      selection.value = '';
      return;
    }
    const selected = [...selection.files];
    selection.value = '';
    if (selected.length + photos.length > maxPhotos) {
      fail(['사진은 대표 사진을 포함해 최대 10장까지 등록할 수 있습니다.']);
      return;
    }
    if (selected.some((file) => !allowedImages.includes(file.type) || file.size > maxFileBytes)) {
      fail(['5MB 이하 JPG, PNG 또는 WebP 사진을 선택해 주세요.']);
      return;
    }
    alerts.hidden = true;
    if (!usePostgresCases) {
      photos.push(...selected.map((file) => ({ path: '', file, url: URL.createObjectURL(file) })));
      refreshPhotos();
      return;
    }
    preparingPhotos = true;
    photoStatus.textContent = '사진을 줄이는 중입니다.';
    void (async () => {
      const prepared = [];
      try {
        for (const file of selected) prepared.push(await resizeCasePhoto(file));
        if (signal.aborted) return;
        photos.push(...prepared.map((file) => ({ path: '', file, url: URL.createObjectURL(file) })));
        refreshPhotos();
      } catch (error) {
        fail([error?.code === 'CASE_PHOTO_RESIZE' ? error.message : '사진을 줄이지 못했습니다.']);
        refreshPhotos();
      } finally {
        preparingPhotos = false;
      }
    })();
  });
  editor.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!editor.reportValidity()) return;
    void save(event.submitter?.value || 'draft');
  });

  panel.querySelector('[data-preview]').addEventListener('click', () => {
    const fields = selectParams();
    preview.querySelector('h3').textContent = fields.title || '제목 없음';
    const values = [
      ['유형', categories[fields.category]], ['지역', fields.region], ['작업일', fields.work_date],
      ['한 줄 요약', fields.summary], ['고객 요청', fields.customer_request], ['제안 이유', fields.proposal],
      ['납품 사양과 수량', fields.specs.map((row) => [row.name, row.description, row.quantity].filter(Boolean).join(' / ')).join('\n')],
      ['작업 과정', fields.process], ['설치 결과', fields.result],
      ['관련 상품 주소', fields.related_product_url],
    ];
    preview.querySelector('dl').replaceChildren(...values.flatMap(([key, value]) =>
      value ? [make('dt', key), make('dd', value)] : []));
    const gallery = preview.querySelector('[data-preview-photos]');
    gallery.replaceChildren(...photos.filter((item) => item.url).map((item) => {
      const img = make('img');
      img.src = item.url;
      img.alt = '시공사례 사진';
      return img;
    }));
    preview.showModal();
  });
  preview.querySelector('button').addEventListener('click', () => preview.close());
}
