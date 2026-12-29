document.addEventListener('click', async (event) => {
  if (!(event.target instanceof Element)) return;
  const active = event.target.closest('[data-account-menu]');
  document.querySelectorAll('[data-account-menu][open]').forEach((menu) => {
    if (menu !== active) menu.open = false;
  });

  const logout = active && event.target.closest('[data-account-logout]');
  if (!logout || logout.disabled) return;
  const status = active.querySelector('.account-menu-status');
  logout.disabled = true;
  status.hidden = true;
  try {
    const response = await fetch('/api/auth/sign-out', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!response.ok) throw new Error('Sign-out failed');
    window.location.replace('/');
  } catch {
    status.textContent = '로그아웃하지 못했습니다. 다시 시도해 주세요.';
    status.hidden = false;
    logout.disabled = false;
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  const menu = document.activeElement?.closest('[data-account-menu][open]');
  if (!menu) return;
  menu.open = false;
  menu.querySelector('summary').focus();
});
