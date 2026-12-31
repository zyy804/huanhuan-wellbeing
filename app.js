const STORAGE_KEY = "huanhuan-checkins-v1";
const moodButtons = Array.from(document.querySelectorAll(".mood-option"));
const noteField = document.querySelector("#mood-note");
const saveButton = document.querySelector("#save-checkin");
const saveHint = document.querySelector("#save-hint");
const historyList = document.querySelector("#history-list");
const emptyHistory = document.querySelector("#empty-history");
const exportHistoryButton = document.querySelector("#export-history");
const clearHistoryButton = document.querySelector("#clear-history");
const moodDate = document.querySelector("#today-date");
const posterMonth = document.querySelector("#poster-month");
const posterDay = document.querySelector("#poster-day");
const posterWeekday = document.querySelector("#poster-weekday");
const posterFullDate = document.querySelector("#poster-full-date");
const moods = ["很棒", "还不错", "一般般", "有点累", "不太好"];

function toDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

let today = new Date();
let dateKey = toDateKey(today);
let dateRefreshTimer;

function readCheckins() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(saved)) throw new Error("Stored check-in data is not a list.");
    return saved.filter((entry) =>
      entry &&
      typeof entry.date === "string" &&
      typeof entry.mood === "string" &&
      moods.includes(entry.mood) &&
      typeof entry.note === "string"
    ).slice(0, 30);
  } catch (error) {
    console.error("Could not read local check-ins.", error);
    saveHint.textContent = "无法读取本机记录，请检查浏览器的存储设置。";
    return [];
  }
}

let checkins = readCheckins();
let selectedMood = "";

function prettyDate(date) {
  const parsed = new Date(`${date}T00:00:00`);
  if (date === dateKey) return "今天";
  return new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric" }).format(parsed);
}

function renderHistory() {
  historyList.replaceChildren();
  checkins.forEach((entry) => {
    const card = document.createElement("article");
    card.className = "history-item";
    const top = document.createElement("div");
    top.className = "history-item-top";
    const mood = document.createElement("span");
    mood.textContent = entry.mood;
    const date = document.createElement("time");
    date.className = "history-item-date";
    date.dateTime = entry.date;
    date.textContent = prettyDate(entry.date);
    top.append(mood, date);
    card.append(top);
    if (entry.note) {
      const note = document.createElement("p");
      note.className = "history-item-note";
      note.textContent = entry.note;
      card.append(note);
    }
    historyList.append(card);
  });
  emptyHistory.hidden = checkins.length > 0;
  exportHistoryButton.hidden = checkins.length === 0;
  clearHistoryButton.hidden = checkins.length === 0;
}

function selectMood(mood) {
  selectedMood = mood;
  moodButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.mood === mood));
  });
  saveButton.disabled = false;
  saveHint.textContent = "记录只会保存在这台设备上。";
}

function restoreTodayCheckin() {
  const existingToday = checkins.find((entry) => entry.date === dateKey);
  selectedMood = existingToday ? existingToday.mood : "";
  noteField.value = existingToday ? existingToday.note : "";
  moodButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.mood === selectedMood));
  });
  saveButton.disabled = !existingToday;
  saveHint.textContent = existingToday
    ? "今天的记录已保存，可以更新它。"
    : "选择一个心情，就可以保存。";
}

function updateDateDisplay(now) {
  const nextDateKey = toDateKey(now);
  const dayChanged = nextDateKey !== dateKey;
  const previousDateKey = dateKey;
  const previousEntry = checkins.find((entry) => entry.date === previousDateKey);
  const previousMood = selectedMood;
  const noteDraft = noteField.value;
  const hasUnsavedChanges =
    previousMood !== (previousEntry ? previousEntry.mood : "") ||
    noteDraft !== (previousEntry ? previousEntry.note : "");
  today = now;
  dateKey = nextDateKey;

  moodDate.textContent = new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(today);

  posterMonth.textContent = new Intl.DateTimeFormat("en-US", { month: "long" })
    .format(today)
    .toUpperCase();
  posterDay.textContent = String(today.getDate());
  posterDay.dateTime = dateKey;
  posterWeekday.textContent = new Intl.DateTimeFormat("zh-CN", { weekday: "long" }).format(today);
  posterFullDate.textContent = new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).format(today);
  posterFullDate.dateTime = dateKey;

  if (dayChanged) {
    restoreTodayCheckin();
    const todayEntry = checkins.find((entry) => entry.date === dateKey);
    if (!todayEntry && hasUnsavedChanges) {
      noteField.value = noteDraft;
      saveHint.textContent = noteDraft
        ? "日期已更新；未保存的文字仍在输入框中，请重新选择今日心情。"
        : "日期已更新；请重新选择今日心情再保存。";
    }
    renderHistory();
  }
}

function scheduleDateRefresh() {
  window.clearTimeout(dateRefreshTimer);
  const now = new Date();
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  nextMidnight.setMilliseconds(100);
  const delay = Math.max(1000, nextMidnight.getTime() - now.getTime());
  dateRefreshTimer = window.setTimeout(refreshLocalDate, delay);
}

function refreshLocalDate() {
  updateDateDisplay(new Date());
  scheduleDateRefresh();
}

updateDateDisplay(today);
restoreTodayCheckin();
window.addEventListener("focus", refreshLocalDate);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshLocalDate();
});
scheduleDateRefresh();

moodButtons.forEach((button) => {
  button.addEventListener("click", () => selectMood(button.dataset.mood));
});

saveButton.addEventListener("click", () => {
  if (toDateKey(new Date()) !== dateKey) refreshLocalDate();
  if (!selectedMood) return;
  const entry = { date: dateKey, mood: selectedMood, note: noteField.value.trim() };
  const previous = checkins;
  checkins = [entry, ...checkins.filter((item) => item.date !== dateKey)].slice(0, 30);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(checkins));
    saveHint.textContent = "已经为今天的自己留下一笔。";
    renderHistory();
  } catch (error) {
    checkins = previous;
    console.error("Could not save local check-in.", error);
    saveHint.textContent = "保存失败，请检查浏览器的存储空间或隐私设置。";
  }
});

exportHistoryButton.addEventListener("click", () => {
  if (toDateKey(new Date()) !== dateKey) refreshLocalDate();
  if (checkins.length === 0) return;
  let downloadUrl;
  try {
    const data = {
      product: "缓缓",
      exportedAt: new Date().toISOString(),
      records: checkins,
    };
    const file = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    downloadUrl = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = `huanhuan-checkins-${dateKey}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    saveHint.textContent = "记录已导出为 JSON，请妥善保管下载文件。";
  } catch (error) {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    console.error("Could not export local check-ins.", error);
    saveHint.textContent = "导出失败，请检查浏览器下载设置后重试。";
  }
});

clearHistoryButton.addEventListener("click", () => {
  if (!window.confirm("确定要清除保存在这台设备上的所有心情记录吗？")) return;
  try {
    localStorage.removeItem(STORAGE_KEY);
    checkins = [];
    selectedMood = "";
    noteField.value = "";
    saveButton.disabled = true;
    moodButtons.forEach((button) => button.setAttribute("aria-pressed", "false"));
    saveHint.textContent = "记录已从这台设备清除。";
    renderHistory();
  } catch (error) {
    console.error("Could not clear local check-ins.", error);
    saveHint.textContent = "清除失败，请检查浏览器的存储设置。";
  }
});

renderHistory();

const rituals = [
  "站起来，看看窗外。找到一个远处的物体，慢慢看它十秒钟。",
  "放下手边的事，喝几口水。感受水的温度和自己吞咽的节奏。",
  "把肩膀轻轻耸向耳朵，停一下，再慢慢放下来。重复三次。",
  "把手机放在一边一分钟，留意此刻听见的三种声音。",
  "伸展一下手指和手腕。谢谢它们今天做了这么多事。",
  "给一个让你感到安心的人发一句简单的问候。",
  "走到窗边或门外，感受一下现在的空气和温度。",
  "在心里说出三件此刻不用急着完成的事情。",
];
let previousRitual = 0;
document.querySelector("#new-pause").addEventListener("click", () => {
  let nextRitual = Math.floor(Math.random() * rituals.length);
  if (rituals.length > 1 && nextRitual === previousRitual) {
    nextRitual = (nextRitual + 1) % rituals.length;
  }
  previousRitual = nextRitual;
  document.querySelector("#ritual-text").textContent = rituals[nextRitual];
});

const phases = [
  { name: "吸气", seconds: 4, className: "is-inhale" },
  { name: "停留", seconds: 4, className: "is-hold" },
  { name: "呼气", seconds: 6, className: "is-exhale" },
  { name: "停留", seconds: 2, className: "is-rest" },
];
const breathCircle = document.querySelector("#breath-circle");
const breathInstruction = document.querySelector("#breath-instruction");
const breathCount = document.querySelector("#breath-count");
const breathToggle = document.querySelector("#breath-toggle");
const breathStop = document.querySelector("#breath-stop");
const breathDuration = document.querySelector("#breath-duration");
let breathInterval;
let phaseIndex = 0;
let secondsLeft = phases[0].seconds;
let elapsed = 0;

function updateBreath() {
  const phase = phases[phaseIndex];
  breathCircle.classList.remove("is-inhale", "is-hold", "is-exhale", "is-rest");
  breathCircle.classList.add(phase.className);
  breathInstruction.textContent = phase.name;
  breathCount.textContent = String(secondsLeft);
  breathDuration.textContent = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")} · 跟自己的节奏就好`;
}

function stopBreathing() {
  window.clearInterval(breathInterval);
  breathInterval = undefined;
  breathCircle.classList.remove("is-inhale", "is-hold", "is-exhale", "is-rest");
  breathInstruction.textContent = "准备好时，开始";
  breathCount.textContent = "—";
  breathToggle.hidden = false;
  breathToggle.innerHTML = '开始练习 <span aria-hidden="true">→</span>';
  breathStop.hidden = true;
  breathDuration.textContent = "大约 1 分钟 · 随时可以停下";
  phaseIndex = 0;
  secondsLeft = phases[0].seconds;
  elapsed = 0;
}

breathToggle.addEventListener("click", () => {
  if (breathInterval) {
    window.clearInterval(breathInterval);
    breathInterval = undefined;
    breathToggle.innerHTML = '继续练习 <span aria-hidden="true">→</span>';
    breathStop.hidden = false;
    breathInstruction.textContent = "休息一下";
    breathCircle.classList.remove("is-inhale", "is-hold", "is-exhale", "is-rest");
    return;
  }

  breathToggle.innerHTML = "暂停练习";
  breathStop.hidden = false;
  updateBreath();
  breathInterval = window.setInterval(() => {
    elapsed += 1;
    secondsLeft -= 1;
    if (secondsLeft <= 0) {
      phaseIndex = (phaseIndex + 1) % phases.length;
      secondsLeft = phases[phaseIndex].seconds;
    }
    updateBreath();
  }, 1000);
});

breathStop.addEventListener("click", stopBreathing);
