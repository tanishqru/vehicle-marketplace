(function () {
  const MAX_COMPARE = 4; // keep in sync with routes/publicRoutes.js
  const STORAGE_KEY = 'compareIds';

  const checkboxes = document.querySelectorAll('.compare-check-input');
  const bar = document.getElementById('compareBar');
  if (!checkboxes.length || !bar) return;

  const countEl = document.getElementById('compareCount');
  const goEl = document.getElementById('compareGo');
  const clearEl = document.getElementById('compareClear');

  function readIds() {
    try {
      const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) {
      return [];
    }
  }

  function writeIds(ids) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  }

  function render() {
    const ids = readIds();

    checkboxes.forEach((box) => {
      const id = box.getAttribute('data-vehicle-id');
      box.checked = ids.includes(id);
      // Disable further selection once at the cap — don't disable boxes
      // that are already checked, so unchecking still works at the cap.
      box.disabled = !box.checked && ids.length >= MAX_COMPARE;
    });

    bar.hidden = ids.length === 0;
    if (ids.length > 0) {
      countEl.textContent = ids.length + ' selected' + (ids.length >= MAX_COMPARE ? ' (max)' : '');
      const enoughToCompare = ids.length >= 2;
      goEl.href = '/compare?ids=' + ids.map(encodeURIComponent).join(',');
      goEl.classList.toggle('btn-disabled', !enoughToCompare);
      goEl.setAttribute('aria-disabled', String(!enoughToCompare));
      if (!enoughToCompare) {
        goEl.addEventListener('click', preventIfDisabled);
      } else {
        goEl.removeEventListener('click', preventIfDisabled);
      }
    }
  }

  function preventIfDisabled(e) {
    e.preventDefault();
  }

  checkboxes.forEach((box) => {
    box.addEventListener('click', (e) => e.stopPropagation());
    box.addEventListener('change', () => {
      const id = box.getAttribute('data-vehicle-id');
      let ids = readIds();
      if (box.checked) {
        if (!ids.includes(id) && ids.length < MAX_COMPARE) ids.push(id);
      } else {
        ids = ids.filter((x) => x !== id);
      }
      writeIds(ids);
      render();
    });
  });

  clearEl.addEventListener('click', () => {
    writeIds([]);
    render();
  });

  render();
})();
