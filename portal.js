'use strict';

/* ── devices, dialogs and the connect flow ──────────────────────────────── */

const dlgSettings = $('#dlg-settings');
const dlgAdd = $('#dlg-add');
const dlgViewer = $('#dlg-viewer');
const dlgSetup = $('#dlg-setup');

function openSettings() {
  $('#set-name').value = state.user || '';
  $('#set-gateway').value = read(KEYS.gateway, '');
  $('#test-result').textContent = '';
  dlgSettings.showModal();
}

function openAdd() {
  $('#add-name').value = '';
  $('#add-url').value = read(KEYS.gateway, '');
  dlgAdd.showModal();
}

function openSetup() {
  if (!dlgSetup.open) dlgSetup.showModal();
}

function connect(device) {
  const address = device.url || read(KEYS.gateway, '');
  if (!address) {
    openSetup();
    return;
  }
  $('#viewer-title').textContent = device.name;
  $('#viewer-open').href = address;
  const frame = $('#viewer-frame');
  const hint = $('#viewer-hint');
  hint.hidden = true;
  frame.src = 'about:blank';
  dlgViewer.showModal();
  frame.src = address;
  setTimeout(() => {
    hint.hidden = false;
  }, 3500);
}

$('#grid').addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;
  const action = trigger.dataset.action;
  const card = trigger.closest('.pc');
  const device = card ? state.devices.find((item) => item.id === card.dataset.id) : null;

  if (action === 'add') return openAdd();
  if (!device) return;

  if (action === 'connect') return connect(device);

  if (action === 'rename') {
    const name = prompt('Name this computer', device.name);
    if (name && name.trim()) {
      device.name = name.trim().slice(0, 40);
      persist();
      renderGrid();
    }
    return;
  }

  if (action === 'edit-address') {
    const url = prompt(`Address for ${device.name}`, device.url || '');
    if (url !== null) {
      device.url = url.trim();
      persist();
      renderGrid();
    }
    return;
  }

  if (action === 'remove') {
    if (!confirm(`Remove ${device.name} from this list?`)) return;
    state.devices = state.devices.filter((item) => item.id !== device.id);
    persist();
    renderGrid();
  }
});

$('#btn-settings').addEventListener('click', openSettings);

document.querySelectorAll('[data-open-setup]').forEach((button) => {
  button.addEventListener('click', openSetup);
});

$('#btn-rescan').addEventListener('click', async () => {
  state.machine = await detectMachine();
  registerThisMachine();
  renderAll();
});

$('#settings-form').addEventListener('submit', (event) => {
  if (event.submitter && event.submitter.value === 'save') {
    const name = $('#set-name').value.trim();
    if (name) {
      state.user = name;
      write(KEYS.user, name);
    }
    write(KEYS.gateway, $('#set-gateway').value.trim());
    renderAll();
  }
});

$('#add-form').addEventListener('submit', (event) => {
  if (event.submitter && event.submitter.value === 'save') {
    state.devices.push({
      id: uid(),
      name: $('#add-name').value.trim().slice(0, 40) || 'Computer',
      local: false,
      url: $('#add-url').value.trim(),
      os: 'remote machine',
      online: false,
      lastSeen: null,
      added: Date.now(),
    });
    persist();
    renderGrid();
  }
});

$('#btn-test').addEventListener('click', async () => {
  const address = $('#set-gateway').value.trim();
  const out = $('#test-result');
  if (!address) {
    out.textContent = 'Enter an address first.';
    return;
  }
  out.textContent = 'Checking…';
  try {
    await fetch(address, { mode: 'no-cors', cache: 'no-store' });
    out.textContent = 'Reachable — the browser got an answer.';
  } catch {
    out.textContent = 'No answer. Wrong address, server down, or blocked by CORS/HTTPS.';
  }
});

$('#viewer-close').addEventListener('click', () => {
  $('#viewer-frame').src = 'about:blank';
  dlgViewer.close();
});

dlgViewer.addEventListener('close', () => {
  $('#viewer-frame').src = 'about:blank';
});

/* keep "last seen" honest while the tab is open */
setInterval(() => {
  if ($('#app').hidden) return;
  const self = state.devices.find((device) => device.id === state.deviceId);
  if (self) {
    self.lastSeen = Date.now();
    self.online = true;
    persist();
  }
}, 30000);

window.addEventListener('online', () => {
  if (state.machine) {
    state.machine.online = true;
    renderSpecs();
  }
});

window.addEventListener('offline', () => {
  if (state.machine) {
    state.machine.online = false;
    renderSpecs();
  }
});
