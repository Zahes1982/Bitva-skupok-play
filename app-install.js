const status = document.querySelector('#appStatus');
const check = document.querySelector('#checkUpdate');
const apply = document.querySelector('#applyUpdate');
const workers = navigator.serviceWorker;

const settings = document.querySelector('#settings');
// Recovery path when an older cached page can't load the game's modules.
document.querySelector('#options').addEventListener('click', () => {
  if (!settings.open) settings.showModal();
});
document.querySelector('#closeSettings').addEventListener('click', () => settings.close());

// Temporary public game demos should not compete with the first frame by
// downloading the whole release in a background service-worker install.
const demoTunnel = /(?:^|\.)(?:lhr\.life|lhr\.rocks|trycloudflare\.com)$/i.test(location.hostname);
if (demoTunnel) {
  status.textContent='Сетевая тестовая версия. Автономное сохранение отключено для быстрой загрузки.';
  check.disabled=true;apply.hidden=true;
  if(workers)workers.getRegistrations().then(registrations=>Promise.all(registrations.filter(r=>r.scope.startsWith(location.origin+'/')).map(r=>r.unregister()))).catch(()=>{});
} else if (!workers) {
  status.textContent = 'Для автономного запуска открой Базу по HTTPS.';
} else {
  let registration;
  let hadController = Boolean(workers.controller);
  let reloading = false;

  function showState() {
    const available = Boolean(registration?.waiting);
    apply.hidden = !available;
    check.textContent = available ? 'Обновить Базу' : 'Проверить обновления';
    status.textContent = available ? 'Новая версия загружена.' :
      workers.controller ? 'База доступна без интернета.' : 'Сохраняю Базу для запуска без интернета…';
  }

  function watch(worker) {
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'redundant' && !registration.waiting && !workers.controller) {
        status.textContent = 'Автономная версия не загрузилась. Попробуй проверить обновления позже.';
        return;
      }
      showState();
    });
  }

  workers.addEventListener('controllerchange', () => {
    if (hadController && !reloading) {
      reloading = true;
      location.reload();
      return;
    }
    hadController = Boolean(workers.controller);
    showState();
  });

  async function checkForUpdate(manual = false) {
    if (!registration || registration.waiting || registration.installing || check.disabled) return;
    check.disabled = true;
    if (manual) status.textContent = 'Проверяю обновления…';
    try {
      await registration.update();
      showState();
      if (manual && !registration.waiting && !registration.installing && workers.controller) {
        status.textContent = 'Установлена последняя версия.';
      }
    } catch {
      if (manual) status.textContent = 'Сервер обновлений недоступен. Попробуй позже.';
    } finally {
      check.disabled = false;
    }
  }

  function applyUpdate() {
    registration?.waiting?.postMessage('apply-update');
  }

  check.addEventListener('click', () => {
    if (registration?.waiting) applyUpdate();
    else checkForUpdate(true);
  });
  apply.addEventListener('click', applyUpdate);
  addEventListener('online', () => checkForUpdate());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });

  try {
    registration = await workers.register('./service-worker.js', {updateViaCache:'none'});
    registration.addEventListener('updatefound', () => watch(registration.installing));
    watch(registration.installing);
    check.disabled = false;
    showState();
  } catch {
    status.textContent = 'Браузер не смог включить автономный запуск.';
  }
}
