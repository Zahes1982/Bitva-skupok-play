// Temporary approved original music; no preload, no autostart.
export function createBaseMusic({settings,world,ready}) {
  const track = document.createElement('audio');
  track.id = 'baseMusic';
  track.preload = 'none';
  track.loop = true;
  track.volume = 0;
  document.body.append(track);
  const url = './audio/base/black-contour-80adceef6c43827d.mp3';
  let gesture = false, timer = 0, attempt = null, request = null, objectUrl = null, retryAfter = 0;
  const allowed = () => gesture && world() === 'base' && !document.hidden && !settings().muted && (settings().gameVolume ?? 1) > 0 && (objectUrl || ready());
  function stop() {
    clearTimeout(timer); timer = 0;
    if (request) { request.abort(); request = null; }
    track.pause();
  }
  function refresh() {
    const state = settings();
    track.muted = !!state.muted;
    track.volume = Math.max(0, Math.min(1, Number(state.gameVolume ?? 1))) * 0.48;
    if (!allowed()) { stop(); return; }
    if (!objectUrl) {
      if (request || timer || performance.now() < retryAfter) return;
      // Main garage model must have finished before a low-priority music download.
      timer = setTimeout(async () => {
        timer = 0;
        if (!allowed()) return;
        const controller = new AbortController();
        request = controller;
        try {
          const res = await fetch(url, { signal: controller.signal, priority: 'low' });
          if (!res.ok) throw Error("Base music unavailable");
          const blob = await res.blob();
          if (controller.signal.aborted) return;
          objectUrl = URL.createObjectURL(blob);
          track.src = objectUrl;
          if (allowed()) refresh();
        } catch (_) { if (!controller.signal.aborted) retryAfter = performance.now() + 5000; }
        finally { if (request === controller) request = null; }
      }, 1700);
      return;
    }
    if (attempt || !track.paused) return;
    // Autoplay rejection is harmless; the next genuine interaction retries.
    try {
      attempt = Promise.resolve(track.play()).catch(() => {}).finally(() => {
        attempt = null;
        if (!allowed()) track.pause();
      });
    } catch (_) { attempt = null; }
  }
  function interact(event) {
    if (!event.isTrusted) return;
    gesture = true;
    refresh();
  }
  for (const event of ['pointerup', 'keydown', 'click']) document.addEventListener(event, interact, { capture: false, passive: true });
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', refresh);
  return {refresh, stop};
}
