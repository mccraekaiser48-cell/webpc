'use strict';

/* ── helpers ────────────────────────────────────────────────────────────── */

const KEYS = {
  user: 'webpc.user',
  devices: 'webpc.devices',
  gateway: 'webpc.gateway',
  deviceId: 'webpc.deviceId',
};

const $ = (sel, root = document) => root.querySelector(sel);

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked — the portal still works for this visit */
  }
}

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

function ago(timestamp) {
  if (!timestamp) return 'never';
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 45) return 'just now';
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`;
  return `${Math.round(seconds / 86400)} d ago`;
}

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/* ── state ──────────────────────────────────────────────────────────────── */

const state = {
  user: read(KEYS.user, null),
  devices: read(KEYS.devices, []),
  machine: null,
  deviceId: read(KEYS.deviceId, null),
};

function ensureDeviceId() {
  if (!state.deviceId) {
    state.deviceId = uid();
    write(KEYS.deviceId, state.deviceId);
  }
  return state.deviceId;
}

function persist() {
  write(KEYS.devices, state.devices);
}

/** The machine you're on right now, written into the device list. */
function registerThisMachine() {
  const id = ensureDeviceId();
  const machine = state.machine;
  const existing = state.devices.find((device) => device.id === id);
  const now = Date.now();

  state.devices.forEach((device) => {
    device.online = false;
  });

  if (existing) {
    existing.machine = machine;
    existing.online = true;
    existing.lastSeen = now;
    existing.os = machine.os;
    existing.browser = machine.browser;
  } else {
    state.devices.unshift({
      id,
      name: defaultName(machine),
      local: true,
      url: '',
      os: machine.os,
      browser: machine.browser,
      machine,
      online: true,
      lastSeen: now,
      added: now,
    });
  }
  persist();
}

/* ── rendering ──────────────────────────────────────────────────────────── */

function renderGreeting() {
  const hour = new Date().getHours();
  const part = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const first = state.user ? state.user.split(' ')[0] : '';
  $('#greeting').textContent = `${part}${first ? ', ' + first : ''}.`;
  $('#subgreeting').textContent = `${state.machine.os} · ${state.machine.browser} seen from this browser. Everything below is detected here, live.`;
  $('#whoami').textContent = state.user || 'local session';
}

function renderSpecs() {
  const machine = state.machine;
  const rows = [
    ['System', machine.os],
    ['Browser', machine.browser],
    ['Screen', machine.screen ? `${machine.screen} @ ${machine.pixelRatio}×` : 'unknown'],
    ['Window', machine.viewport],
    ['Processor cores', machine.cores ? String(machine.cores) : 'not exposed'],
    ['Memory', machine.memory ? `${machine.memory} GB+` : 'not exposed'],
    ['Graphics', machine.gpu || 'not exposed'],
    ['Timezone', machine.timezone || 'unknown'],
    ['Language', machine.language || 'unknown'],
    ['Input', machine.touch ? 'touch' : 'mouse / trackpad'],
    ['Network', [machine.network, machine.online ? 'online' : 'offline'].filter(Boolean).join(' · ')],
  ];
  if (machine.battery) {
    rows.push(['Battery', `${machine.battery.level}%${machine.battery.charging ? ' · charging' : ''}`]);
  }

  $('#specs').innerHTML = rows
    .map(([label, value]) => `<div class="spec"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`)
    .join('');
  $('#scan-stamp').textContent = `scanned ${ago(Date.now())}`;
}

function renderGrid() {
  const cards = state.devices
    .slice()
    .sort((a, b) => Number(b.online) - Number(a.online) || (b.lastSeen || 0) - (a.lastSeen || 0))
    .map((device) => {
      const online = Boolean(device.online);
      const address = device.url || read(KEYS.gateway, '');
      return `
        <article class="pc${online ? ' is-online' : ''}${device.local ? ' is-this' : ''}" data-id="${escapeHtml(device.id)}">
          <div class="pc-top">
            <span class="pc-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${iconFor(device.os || '')}</svg>
            </span>
            <div class="pc-meta">
              <h4>
                <button class="name" data-action="rename" title="Rename">${escapeHtml(device.name)}</button>
                ${device.local ? '<span class="tag">this device</span>' : ''}
              </h4>
              <p class="muted small">${escapeHtml(device.os || device.browser || 'remote machine')} · ${
                online ? 'online now' : 'last seen ' + escapeHtml(ago(device.lastSeen))
              }</p>
            </div>
            <span class="status${online ? ' on' : ''}" title="${online ? 'Online' : 'Offline'}"></span>
          </div>
          <div class="pc-actions">
            <button class="btn primary" data-action="connect">Connect</button>
            ${
              device.local
                ? ''
                : '<button class="btn ghost" data-action="edit-address">Address</button>' +
                  '<button class="btn ghost danger" data-action="remove">Remove</button>'
            }
          </div>
          <p class="pc-address muted small">${
            address ? escapeHtml(address.replace(/^https?:\/\//, '').replace(/\/$/, '')) : 'no address set'
          }</p>
        </article>`;
    })
    .join('');

  $('#grid').innerHTML =
    cards +
    `<button class="pc add" type="button" data-action="add">
       <span class="plus" aria-hidden="true">+</span>
       <span>Add a computer</span>
       <span class="muted small">Paste its address</span>
     </button>`;
}

function renderAll() {
  renderGreeting();
  renderSpecs();
  renderGrid();
}

/* ── boot: detect this machine and show the dashboard ───────────────────── */

async function start() {
  state.machine = await detectMachine();
  ensureDeviceId();
  registerThisMachine();
  renderAll();
}

start();
