# WebPC portal

A static dashboard for your own computers: it detects the machine the browser is running on,
lists your computers, and opens a live session when you point it at a WebPC server.

**Live:** https://mccraekaiser48-cell.github.io/webpc/

There is no sign-in screen. Opening the page shows the dashboard immediately.

## What is real, and what is not

**Real, no server needed**

- Detection of the current machine: OS, browser, GPU, cores, memory, screen, timezone, language,
  network type, battery. All read from the browser, all refreshed by **Re-scan**.
- The device list, per-machine names, per-machine addresses, and the Connect launcher.

**Needs a server + agent**

- Actually controlling another computer. A static page cannot reach a machine behind your router.
  You need:

  1. a **server** reachable from the internet,
  2. an **agent** on each PC that registers with it,
  3. its address pasted into **Settings → Remote gateway address** (or per-PC **Address**).

  A good reference implementation is [powerpuffpenguin/webpc](https://github.com/powerpuffpenguin/webpc)
  (remote desktop, shell and files over HTTP). Run its server somewhere, run its agent on the PC,
  then paste the server URL into Settings — Connect loads the session in the page.

Some servers refuse to be embedded in an iframe; the session dialog's **Open in new tab** covers that.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Dashboard, settings, add-computer and session dialogs |
| `detect.js` | Machine detection (OS, browser, GPU, screen, battery, network) |
| `app.js` | Device list, rendering, boot |
| `portal.js` | Device actions, dialogs, connect flow |
| `style.css` | Dark UI, responsive grid, modal styling |

No build step, no dependencies — drop the files anywhere static.

## Hosting

Served by GitHub Pages from `main` / `/ (root)`. Any other static host works the same way:
Cloudflare Pages, Netlify, or a plain web server.

## Security note

With the gate gone, anyone who finds the page can read the device list and see the detected machine.
Nothing on this page can control a computer by itself — that only works through the gateway address
saved in a given browser, so protect the gateway (Cloudflare Access, or the WebPC login) rather than
the portal.
