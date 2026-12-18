// This page is intentionally offline: no fetch, storage, third-party scripts or
// network requests containing the secret. Only the user copies it to GitHub.
const seed = document.querySelector('#seed');
const status = document.querySelector('#status');
const copy = document.querySelector('#copy');
document.querySelector('#generate').addEventListener('click', () => {
  seed.type = 'password';
  seed.value = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
  copy.disabled = false;
  status.textContent = 'Generated. Copy it, then paste it only into GitHub’s secure secret form.';
});
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(seed.value);
    status.textContent = 'Copied. Paste into GitHub’s secret Value field.';
  } catch {
    seed.type = 'text';
    seed.select();
    status.textContent = 'Select and copy the secret manually; paste it only into GitHub.';
  }
});
