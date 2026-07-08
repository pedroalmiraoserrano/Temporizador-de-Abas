const ACTIVE_KEY = 'tab_timers_v1';
const FIRED_KEY = 'tab_timers_fired_v1';

// util: gera id simples
function genId() {
  return Date.now().toString(36) + Math.floor(Math.random()*10000).toString(36);
}

async function loadActive() {
  return (await chrome.storage.local.get(ACTIVE_KEY))[ACTIVE_KEY] || [];
}

async function loadFired() {
  return (await chrome.storage.local.get(FIRED_KEY))[FIRED_KEY] || [];
}

async function saveActive(list) {
  await chrome.storage.local.set({ [ACTIVE_KEY]: list });
}

async function saveFired(list) {
  await chrome.storage.local.set({ [FIRED_KEY]: list });
}

async function createTimer({ minutes, url, title }) {
  const id = genId();
  const now = Date.now();
  const endTime = now + minutes * 60 * 1000;

  const timer = { id, url, title, minutes, createdAt: now, endTime };

  chrome.alarms.create(id, { when: endTime });

  const active = await loadActive();
  active.push(timer);
  await saveActive(active);

  chrome.runtime.sendMessage({ type: 'timers_updated' });
  return timer;
}

async function removeActive(id) {
  chrome.alarms.clear(id);
  const active = await loadActive();
  const filtered = active.filter(t => t.id !== id);
  await saveActive(filtered);
  chrome.runtime.sendMessage({ type: 'timers_updated' });
}

async function removeFired(id) {
  const fired = await loadFired();
  const filtered = fired.filter(t => t.id !== id);
  await saveFired(filtered);
  chrome.runtime.sendMessage({ type: 'timers_updated' });
}

// quando o alarme dispara
chrome.alarms.onAlarm.addListener(async alarm => {
  const id = alarm.name;
  const active = await loadActive();
  const timer = active.find(t => t.id === id);
  if (!timer) return;

  // cria notificação
  chrome.notifications.create("timer_" + id, {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: timer.title || "Lembrete",
    message: `Tempo esgotado: ${timer.url}`,
    priority: 2
  });

  // mover para fired
  const fired = await loadFired();
  fired.push({
    ...timer,
    firedAt: Date.now()
  });
  await saveFired(fired);

  // remover dos ativos
  await removeActive(id);
});

// abrir URL ao clicar na notificação
chrome.notifications.onClicked.addListener(async notifId => {
  if (!notifId.startsWith("timer_")) return;
  const id = notifId.replace("timer_", "");

  const fired = await loadFired();
  const timer = fired.find(t => t.id === id);
  if (timer) chrome.tabs.create({ url: timer.url });
});

// mensagens do popup
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg.type === "create_timer") {
      const timer = await createTimer(msg);
      sendResponse({ success: true, timer });
    }
    else if (msg.type === "get_all") {
      sendResponse({
        active: await loadActive(),
        fired: await loadFired()
      });
    }
    else if (msg.type === "remove_active") {
      await removeActive(msg.id);
      sendResponse({ success: true });
    }
    else if (msg.type === "remove_fired") {
      await removeFired(msg.id);
      sendResponse({ success: true });
    }
  })();
  return true;
});
