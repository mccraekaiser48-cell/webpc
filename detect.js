'use strict';

/* ── machine detection ──────────────────────────────────────────────────── */

function detectOs(ua, uaData) {
  const platform = uaData && uaData.platform ? uaData.platform : '';
  if (/windows/i.test(platform) || /Windows NT/i.test(ua)) {
    return /Windows NT 10/i.test(ua) ? 'Windows 10 / 11' : 'Windows';
  }
  if (/mac/i.test(platform) || /Mac OS X/i.test(ua)) return 'macOS';
  if (/android/i.test(ua)) return 'Android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iOS';
  if (/cros/i.test(platform) || /CrOS/i.test(ua)) return 'ChromeOS';
  if (/linux/i.test(platform) || /Linux/i.test(ua)) return 'Linux';
  return 'Unknown system';
}

function detectBrowser(ua, uaData) {
  const brands = uaData && uaData.brands ? uaData.brands : [];
  const named = brands.find((b) => !/Not.?A.?Brand/i.test(b.brand));
  if (named) return `${named.brand} ${String(named.version).split('.')[0]}`;
  const tests = [
    [/Edg\/(\d+)/, 'Edge'],
    [/OPR\/(\d+)/, 'Opera'],
    [/Firefox\/(\d+)/, 'Firefox'],
    [/Chrome\/(\d+)/, 'Chrome'],
    [/Version\/(\d+).*Safari/, 'Safari'],
  ];
  for (const [pattern, name] of tests) {
    const match = ua.match(pattern);
    if (match) return `${name} ${match[1]}`;
  }
  return 'Browser';
}

function detectGpu() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const raw = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    if (!raw) return null;
    return String(raw)
      .replace(/^ANGLE \((.*)\)$/, '$1')
      .replace(/Direct3D11 vs_\d+_\d+ ps_\d+_\d+/, 'Direct3D 11')
      .replace(/\s*\(0x[0-9A-Fa-f]+\)/, '')
      .replace(/,\s*D3D11.*$/, '')
      .trim();
  } catch {
    return null;
  }
}

function detectBattery() {
  return new Promise((resolve) => {
    if (!navigator.getBattery) return resolve(null);
    navigator
      .getBattery()
      .then((battery) => resolve({ level: Math.round(battery.level * 100), charging: battery.charging }))
      .catch(() => resolve(null));
  });
}

async function detectMachine() {
  const ua = navigator.userAgent;
  const uaData = navigator.userAgentData || null;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
  const battery = await detectBattery();
  const memory = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : null;
  const width = window.screen ? Math.round(window.screen.width * (window.devicePixelRatio || 1)) : null;
  const height = window.screen ? Math.round(window.screen.height * (window.devicePixelRatio || 1)) : null;

  return {
    os: detectOs(ua, uaData),
    browser: detectBrowser(ua, uaData),
    gpu: detectGpu(),
    cores: navigator.hardwareConcurrency || null,
    memory,
    screen: width && height ? `${width} × ${height}` : null,
    pixelRatio: window.devicePixelRatio || 1,
    viewport: `${window.innerWidth} × ${window.innerHeight}`,
    touch: navigator.maxTouchPoints > 0,
    timezone: (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
      } catch {
        return null;
      }
    })(),
    language: navigator.language || null,
    platform: (uaData && uaData.platform) || navigator.platform || null,
    network: conn ? conn.effectiveType || conn.type || null : null,
    battery,
    online: navigator.onLine,
  };
}

function iconFor(os) {
  const laptop = '<rect x="3" y="4.5" width="18" height="11.5" rx="2"/><path d="M2 19h20"/>';
  const tablet = '<rect x="5" y="2.5" width="14" height="19" rx="2.4"/><path d="M10.5 18.5h3"/>';
  const desktop = '<rect x="2.5" y="4" width="19" height="12" rx="2"/><path d="M8.5 20h7M12 16v4"/>';
  if (/Android|iOS/.test(os)) return tablet;
  if (/macOS/.test(os)) return laptop;
  return desktop;
}

function defaultName(machine) {
  const host = location.hostname.replace(/^www\./, '');
  const kind = /macOS/.test(machine.os)
    ? 'Mac'
    : /Android|iOS/.test(machine.os)
      ? 'Phone'
      : /Linux|ChromeOS/.test(machine.os)
        ? 'Linux box'
        : 'PC';
  return host && host !== 'localhost' && !/^127\./.test(host) ? `${kind} (${host})` : `${kind} — ${machine.os}`;
}
