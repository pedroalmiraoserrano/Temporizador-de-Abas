const minutesInput = document.getElementById("minutes");
const addBtn = document.getElementById("addBtn");
const activeList = document.getElementById("activeList");
const firedList = document.getElementById("firedList");

function trimUrl(fullUrl, max = 60) {
  if (fullUrl.length <= max) return fullUrl;
  return fullUrl.substring(0, max) + "...";
}

function formatTime(ms) {
  const d = new Date(ms);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatRemaining(ms) {
  if (ms <= 0) return "0s";
  const sec = Math.floor(ms / 1000);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s}s`;
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

function renderActive(list) {
  activeList.innerHTML = "";
  if (!list.length) {
    activeList.innerHTML = "<em>Nenhum ativo</em>";
    return;
  }

  const now = Date.now();

  list.forEach(t => {
    const div = document.createElement("div");
    div.className = "timer";

    div.innerHTML = `
      <div><strong>${t.title}</strong></div>

      <div>
        URL:
        <a href="${t.url}" target="_blank" style="color:#0066cc; text-decoration: underline;">
          ${trimUrl(t.url)}
        </a>
      </div>

      <div>Restante: ${formatRemaining(t.endTime - now)}</div>
      <div>Soará às: ${formatTime(t.endTime)}</div>

      <button class="remove">Cancelar</button>
    `;

    div.querySelector(".remove").onclick = () =>
      chrome.runtime.sendMessage({ type: "remove_active", id: t.id }, refresh);

    activeList.appendChild(div);
  });
}

function renderFired(list) {
  firedList.innerHTML = "";
  if (!list.length) {
    firedList.innerHTML = "<em>Nenhum disparado</em>";
    return;
  }

  list.forEach(t => {
    const div = document.createElement("div");
    div.className = "timer";

    div.innerHTML = `
      <div><strong>${t.title}</strong></div>

      <div>
        URL: 
        <a href="${t.url}" target="_blank" style="color: #0066cc; text-decoration: underline;">
          ${trimUrl(t.url)}
        </a>
      </div>

      <div>Disparou às: ${formatTime(t.firedAt)}</div>

      <button class="remove">Excluir</button>
    `;

    div.querySelector(".remove").onclick = () =>
      chrome.runtime.sendMessage({ type: "remove_fired", id: t.id }, refresh);

    firedList.appendChild(div);
  });
}

function refresh() {
  chrome.runtime.sendMessage({ type: "get_all" }, res => {
    renderActive(res.active);
    renderFired(res.fired);
  });
}

addBtn.onclick = async () => {
  const minutes = parseInt(minutesInput.value);
  const tab = await getActiveTab();
  chrome.runtime.sendMessage({
    type: "create_timer",
    minutes,
    url: tab.url,
    title: tab.title
  }, refresh);
};

setInterval(refresh, 1000);
refresh();
