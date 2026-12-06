/* VisioLift v1
   建议来自楼层差和时段。
   轿厢人数、载重、当前楼层为演示数据。
   同学试用后如果觉得不准，优先改下面的 ASSUMPTIONS 和 PEAKS。
*/

const ASSUMPTIONS = {
  // 图书馆 1→6 实测约：楼梯 120s；平时等约 10s，中途停 2、3 楼，合计约 94s
  stairsUpSec: 24,
  stairsDownSec: 16,
  waitOffSec: 10,
  waitPeakSec: 90,
  rideSecPerFloor: 11,
  stopSec: 15,
  extraStopsOff: 2,
  extraStopsPeak: 3,
  effortMarginSec: 30,
  closeMarginSec: 20,
  // 紧急模式：楼梯明显更快（≥30s）或电梯超过 4 分钟才走楼梯；相等则等电梯
  emergencyStairsLeadSec: 30,
  emergencyElevMaxSec: 4 * 60,
};

const PEAKS = [
  { id: "morning", start: 7 * 60 + 30, end: 8 * 60 + 35, weekends: false },
  { id: "lunch", start: 11 * 60 + 30, end: 13 * 60 + 10, weekends: true },
  { id: "dinner", start: 17 * 60 + 20, end: 18 * 60 + 50, weekends: true },
];

/* Campus zone mapping (CUHK-Shenzhen, VisioLift v1):
   上园 upper — residential colleges on the upper slope (e.g. Muse / 思廷)
   中园 mid   — empty for now (zone chip kept)
   下园 lower — Shaw, Daoyuan, Teaching Building B, University Library
   See ZONES.txt for the same table in plain text.
*/
const ZONES = [
  { id: "upper", zh: "上园", en: "Upper campus" },
  { id: "mid", zh: "中园", en: "Middle campus" },
  { id: "lower", zh: "下园", en: "Lower campus" },
];

const FREQUENT_IDS = ["shaw-c", "library", "tb"];

const BASE_BUILDINGS = [
  { id: "shaw-f", zh: "逸夫书院 F 栋", en: "Shaw-F", shortZh: "逸夫 F", shortEn: "Shaw F", zone: "lower", zoneZh: "下园", zoneEn: "Lower campus", kind: "dorm", maxFloor: 10 },
  { id: "shaw-c", zh: "逸夫书院 C 栋", en: "Shaw-C", shortZh: "逸夫 C", shortEn: "Shaw C", zone: "lower", zoneZh: "下园", zoneEn: "Lower campus", kind: "dorm", maxFloor: 10 },
  { id: "muse-b", zh: "思廷书院 B 栋", en: "Muse-B", shortZh: "思廷 B", shortEn: "Muse B", zone: "upper", zoneZh: "上园", zoneEn: "Upper campus", kind: "dorm", maxFloor: 10 },
  { id: "tb", zh: "教学楼 B", en: "Teaching Building B", shortZh: "教学楼 B", shortEn: "Teaching B", zone: "lower", zoneZh: "下园", zoneEn: "Lower campus", kind: "teaching", maxFloor: 6 },
  { id: "library", zh: "大学图书馆", en: "University Library", shortZh: "图书馆", shortEn: "Library", zone: "lower", zoneZh: "下园", zoneEn: "Lower campus", kind: "public", maxFloor: 6, map: "maps/library-elevator.jpg" },
  { id: "daoyuan", zh: "道远楼", en: "Daoyuan", shortZh: "道远楼", shortEn: "Daoyuan", zone: "lower", zoneZh: "下园", zoneEn: "Lower campus", kind: "public", maxFloor: 6 },
];

const CUSTOM_STORAGE_KEY = "vl-custom-buildings";

function loadCustomBuildings() {
  try {
    const raw = localStorage.getItem(CUSTOM_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.id === "string" && item.zh);
  } catch (error) {
    return [];
  }
}

function saveCustomBuildings(list) {
  localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(list));
}

function normalizeBuilding(item) {
  if (!item) return item;
  if (item.zone) return item;
  // Older localStorage customs may only have zone labels.
  const label = `${item.zoneZh || ""} ${item.zoneEn || ""}`;
  let zone = "lower";
  if (/上园|upper/i.test(label)) zone = "upper";
  else if (/中园|middle|mid/i.test(label)) zone = "mid";
  return { ...item, zone };
}

function allBuildings() {
  return BASE_BUILDINGS.concat(loadCustomBuildings().map(normalizeBuilding));
}

function zoneMeta(zoneId) {
  return ZONES.find((item) => item.id === zoneId) || ZONES[2];
}

function buildingsInZone(zoneId) {
  return allBuildings().filter((item) => (item.zone || "lower") === zoneId);
}

function shortName(building) {
  if (!building) return "";
  if (state.lang === "zh") return building.shortZh || building.zh;
  return building.shortEn || building.en;
}

function emptyAddForm() {
  return { name: "", floors: "6", capacity: "", location: "", notes: "", zone: "lower" };
}

function isCustomBuilding(building) {
  return !!(building && (building.custom || String(building.id || "").startsWith("user-")));
}

function deleteCustomBuilding(id) {
  const next = loadCustomBuildings().filter((item) => item.id !== id);
  saveCustomBuildings(next);
  delete state.lobbyReports[id];
  if (state.openId === id) state.openId = null;
  if (state.mapOpenId === id) state.mapOpenId = null;
  if (state.buildingId === id) {
    state.buildingId = "shaw-f";
    state.zoneId = "lower";
    clampFloorsToBuilding();
  }
  state.deleteConfirm = false;
}

const COPY = {
  zh: {
    sideTitle: "关于数据",
    sideBody: "走楼梯还是等电梯，按楼层和时段估算。轿厢人数与载重是演示数据。",
    tag: "出发前看一眼",
    schoolZh: "香港中文大学（深圳）",
    schoolEn: "CUHK-Shenzhen",
    lede: "走楼梯，还是等电梯？",
    sub: "港中深的电梯慢，还经常满员。先选楼和楼层，再决定要不要去电梯厅。",
    tabDecide: "做决定",
    tabStatus: "电梯情况",
    building: "哪一栋",
    zonePick: "先选园区",
    buildingInZone: "再选楼栋",
    frequent: "常用电梯",
    now: "现在",
    dest: "要去",
    floorUnit: "楼",
    mobility: "这趟不方便爬楼梯",
    tripMode: "出行模式",
    tripNormal: "常规",
    tripEmergency: "紧急",
    tripHint: "",
    suggest: "建议",
    stairs: "走楼梯",
    elevator: "等电梯",
    either: "两个差不多",
    already: "你已经在这一层",
    whyAlready: "起点和终点相同，不用选。",
    whyMobility: "常规模式：建议等电梯。",
    whyShort: "常规模式：建议走楼梯。",
    whyFar: "常规模式：建议等电梯。",
    whyStairs: "常规模式：建议走楼梯。",
    whyStairsFar: "常规模式：两个差不多。",
    whyElev: "常规模式：建议等电梯。",
    whyEffort: "常规模式：建议等电梯。",
    whyFull: "这栋演示为满员，建议先走楼梯。",
    whyEmergencyStairs: "紧急模式：建议走楼梯。",
    whyEmergencyElev: "紧急模式：建议等电梯。",
    bandMorning: "现在按工作日早高峰算（7:30–8:35）。",
    bandLunch: "现在按午饭高峰算（11:30–13:10）。",
    bandDinner: "现在按晚饭、回宿舍高峰算（17:20–18:50）。",
    bandOff: "现在不在设定的高峰里，按平时等待估算。",
    bandWeekend: "周末早上不按赶课计算。",
    entrance: "电梯从哪个门进，这一版先不写。写错了比不知道更耽误时间。你确认之后再补。",
    howTitle: "这些时间怎么来的",
    howItems: [
      "向上每层楼梯大约 24 秒，向下大约 16 秒。向上参考图书馆 1 楼到 6 楼约 2 分钟。",
      "平时等梯大约 10 秒，高峰大约 1 分 30 秒。高峰指工作日 7:30–8:35，以及每天 11:30–13:10、17:20–18:50。",
      "电梯每跑一层大约 11 秒。每多停一次大约 15 秒。平时按中途多停 2 次估算。",
      "常规模式：偏省力，时间接近时优先等电梯。",
      "紧急模式：相等时等电梯；只有楼梯明显更快，或电梯特别久时才走楼梯。",
      "「电梯情况」仍是演示数据；若该楼演示为满员或还可乘为 0，做决定会优先建议走楼梯（勾选不方便爬楼梯除外）。",
    ],
    statusBanner: "以下人数、载重、还可乘人数与楼层为演示数据，会随时间变化；大厅报况可在本机微调。图书馆可查看平面图。",
    search: "搜索楼栋",
    noMatch: "没有这栋。试试逸夫、思廷、图书馆或教学楼。",
    mapBtn: "查看平面图",
    mapTitle: "楼层平面图",
    mapHint: "公开平面图，方便对照找路；不是实时导航。",
    mapSourceLibrary: "来自港中深图书馆公开馆内地图（1 层）。",
    mapClose: "关闭平面图",
    hasMap: "有平面图",
    addElevator: "增加电梯",
    addElevatorTitle: "增加电梯",
    addElevatorHint: "保存在本机，会出现在电梯情况列表里。",
    addName: "楼栋名字",
    addNamePh: "例如：大学图书馆旁楼",
    addZone: "园区",
    addFloors: "电梯服务层数",
    addCapacity: "额定人数（可选）",
    addCapacityPh: "例如：12",
    addLocation: "电梯位置（可选）",
    addLocationPh: "例如：大厅左侧 / 靠近楼梯",
    addNotes: "备注（可选）",
    addNotesPh: "例如：经常满员，建议避开高峰",
    addSave: "保存到本机",
    addCancel: "取消",
    addNeedName: "请填写楼栋名字。",
    addNeedFloors: "层数请填 2–40 的整数。",
    customTag: "本机添加",
    deleteElevator: "删除电梯",
    deleteConfirmAsk: "确定从本机列表删除这台电梯？此操作不可撤销。",
    deleteConfirmYes: "确认删除",
    deleteConfirmNo: "再想想",
    infoTitle: "电梯信息",
    infoCapacity: "额定人数",
    infoLocation: "位置",
    infoNotes: "备注",
    infoFloors: "服务层数",
    demoCar: "演示 · 1 号梯",
    kindDorm: "宿舍",
    kindTeaching: "教学楼",
    kindPublic: "公共楼",
    loadOk: "较空",
    loadMid: "正常",
    loadFull: "可能满员",
    operational: "演示运行中",
    currentFloor: "当前楼层",
    people: "人数（演示）",
    weight: "载重（演示）",
    targets: "将要停的楼层",
    noStops: "这个方向上没有别的停靠",
    peopleUnit: "人",
    remainLabel: "大约还可乘",
    remainFull: "这班大概挤不上去了",
    remainNote: "由演示人数推算；你报了大厅情况后，会在本机更新这个数字。",
    remainShort: "还可约 {n} 人",
    remainShortFull: "已满",
    lobbyTitle: "大厅报况",
    lobbyHint: "你在厅里看到怎样，点一下。只改本机的演示还可乘人数。",
    modeAuto: "恢复演示",
    modeEmpty: "较空",
    modeNormal: "正常",
    modeFull: "满员",
    reported: "已记录你的报况",
    capNote: "演示容量条按这栋楼的示意额定来画，方便对照还可乘人数。",
    about: "关于这一版",
    aboutTitle: "关于",
    aboutLead: "VisioLift 帮你在走到电梯厅之前做选择。",
    aboutP1: "「电梯情况」里的人数、载重和还可乘人数是演示数据，用来先看清这个界面；也可点大厅报况在本机微调。",
    aboutP2: "「做决定」按楼层差和时段比较楼梯与等梯，并可在常规 / 紧急模式间切换。",
    aboutP3: "这一版先放了逸夫 C / F、思廷 B、教学楼 B、图书馆和道远楼。图书馆可打开公开平面图对照。",
    aboutPitch: "之后如果条件允许，也可以探索用轿厢画面配合 AI 判断拥挤程度；这一版先用演示数据和大厅报况来试界面。",
    close: "关闭",
    up: "上行",
    down: "下行",
  },
  en: {
    sideTitle: "About the data",
    sideBody: "Stairs vs elevator uses floors and time of day. Cabin count and load are demo data.",
    tag: "Look before you walk over",
    schoolZh: "香港中文大学（深圳）",
    schoolEn: "CUHK-Shenzhen",
    lede: "Stairs, or the elevator?",
    sub: "Elevators at CUHK-Shenzhen are slow and often full. Pick a building and the floors, then decide whether the lobby is worth it.",
    tabDecide: "Decide",
    tabStatus: "Cabins",
    building: "Building",
    zonePick: "Campus zone",
    buildingInZone: "Buildings in this zone",
    frequent: "Frequent elevators",
    now: "You are on",
    dest: "Going to",
    floorUnit: "F",
    mobility: "Stairs are a poor option for this trip",
    tripMode: "Trip mode",
    tripNormal: "Normal",
    tripEmergency: "Emergency",
    tripHint: "",
    suggest: "Suggestion",
    stairs: "Take the stairs",
    elevator: "Wait for the elevator",
    either: "Either is fine",
    already: "You are already on this floor",
    whyAlready: "Start and destination are the same.",
    whyMobility: "Normal mode: wait for the elevator.",
    whyShort: "Normal mode: take the stairs.",
    whyFar: "Normal mode: wait for the elevator.",
    whyStairs: "Normal mode: take the stairs.",
    whyStairsFar: "Normal mode: either is fine.",
    whyElev: "Normal mode: wait for the elevator.",
    whyEffort: "Normal mode: wait for the elevator.",
    whyFull: "This building looks full in the demo, so take the stairs.",
    whyEmergencyStairs: "Emergency mode: take the stairs.",
    whyEmergencyElev: "Emergency mode: wait for the elevator.",
    bandMorning: "Counted as the weekday morning peak (7:30–8:35).",
    bandLunch: "Counted as the lunch peak (11:30–13:10).",
    bandDinner: "Counted as the dinner and return-to-dorm peak (17:20–18:50).",
    bandOff: "Outside the peaks set for this version, so the wait is the ordinary estimate.",
    bandWeekend: "Weekend mornings are not treated as a class rush.",
    entrance: "This version does not guess which door the elevator is behind. A wrong direction wastes more time than no direction. It can be added after you confirm it.",
    howTitle: "Where these times come from",
    howItems: [
      "Stairs are about 24 seconds per floor up and 16 down. The up rate matches about 2 minutes for Library 1F to 6F.",
      "Ordinary wait is about 10 seconds. Peak wait is about 1 min 30 sec. Peaks are weekdays 7:30–8:35, plus 11:30–13:10 and 17:20–18:50 every day.",
      "The ride is about 11 seconds per floor. Each extra stop is about 15 seconds. Off-peak assumes about two intermediate stops.",
      "Normal mode: lean toward saving effort; when times are close, prefer the elevator.",
      "Emergency mode: if times are equal, wait for the elevator; take the stairs only when they are clearly faster, or when the elevator wait is especially long.",
      "Cabins stay demo data; if that building is full or remaining seats are 0, Decide prefers the stairs (unless mobility skips stairs).",
    ],
    statusBanner: "Passenger count, load, remaining space, and floor below are demo data and change over time. A lobby report can nudge them on this device. The University Library includes a floor plan.",
    search: "Search buildings",
    noMatch: "No building with that name. Try Shaw, Muse, Library, or Teaching.",
    mapBtn: "View floor plan",
    mapTitle: "Floor plan",
    mapHint: "Public floor plan for wayfinding — not live navigation.",
    mapSourceLibrary: "From the CUHK-Shenzhen Library public floor map (Level 1).",
    mapClose: "Close plan",
    hasMap: "Has plan",
    addElevator: "Add elevator",
    addElevatorTitle: "Add elevator",
    addElevatorHint: "Saved on this device and added to the cabin list.",
    addName: "Building name",
    addNamePh: "e.g. Annex near the Library",
    addZone: "Campus zone",
    addFloors: "Elevator floors",
    addCapacity: "Rated capacity (optional)",
    addCapacityPh: "e.g. 12",
    addLocation: "Location (optional)",
    addLocationPh: "e.g. Left of the lobby / by the stairs",
    addNotes: "Notes (optional)",
    addNotesPh: "e.g. Often full — avoid peaks",
    addSave: "Save on this device",
    addCancel: "Cancel",
    addNeedName: "Please enter a building name.",
    addNeedFloors: "Floors must be a whole number from 2 to 40.",
    customTag: "Saved locally",
    deleteElevator: "Delete elevator",
    deleteConfirmAsk: "Remove this elevator from the list on this device? This cannot be undone.",
    deleteConfirmYes: "Delete",
    deleteConfirmNo: "Keep it",
    infoTitle: "Elevator info",
    infoCapacity: "Capacity",
    infoLocation: "Location",
    infoNotes: "Notes",
    infoFloors: "Floors served",
    demoCar: "Demo · car 1",
    kindDorm: "Dorm",
    kindTeaching: "Teaching",
    kindPublic: "Public",
    loadOk: "Light",
    loadMid: "Normal",
    loadFull: "Likely full",
    operational: "Demo · running",
    currentFloor: "Current floor",
    people: "Passengers (demo)",
    weight: "Load (demo)",
    targets: "Floors it will stop at",
    noStops: "No further stops in this direction",
    peopleUnit: "people",
    remainLabel: "About this many more can fit",
    remainFull: "This car looks too full to board",
    remainNote: "Derived from the demo passenger count. A lobby report updates the number on this device.",
    remainShort: "~{n} more",
    remainShortFull: "Full",
    lobbyTitle: "Lobby report",
    lobbyHint: "Tap what the lobby looks like. It only adjusts the demo remaining space on this device.",
    modeAuto: "Reset demo",
    modeEmpty: "Empty",
    modeNormal: "Normal",
    modeFull: "Full",
    reported: "Your report is saved here",
    capNote: "The demo capacity bar uses this building’s illustrative rating so remaining space is easy to read.",
    about: "About this version",
    aboutTitle: "About",
    aboutLead: "VisioLift helps you choose before you reach the elevator lobby.",
    aboutP1: "Passenger count, load, and remaining space under Cabins are demo data, so you can see how the status screen works. A lobby report can nudge them on this device.",
    aboutP2: "Decide compares the stairs and the wait from the floor gap and the time of day, with a Normal / Emergency mode switch.",
    aboutP3: "This version includes Shaw C / F, Muse B, Teaching Building B, the University Library, and Daoyuan. The University Library can open a public floor plan for reference.",
    aboutPitch: "A later step could explore cabin-camera footage with AI to judge how crowded a car is. This version tries the interface with demo data and lobby reports first.",
    close: "Close",
    up: "Up",
    down: "Down",
  },
};

const state = {
  lang: localStorage.getItem("vl-lang") === "en" ? "en" : "zh",
  tab: "decide",
  buildingId: "shaw-f",
  zoneId: "lower",
  from: 8,
  to: 1,
  mobility: false,
  tripMode: localStorage.getItem("vl-trip-mode") === "emergency" ? "emergency" : "normal",
  query: "",
  about: false,
  openId: null,
  detailMode: "auto",
  lobbyReports: {},
  mapOpenId: null,
  addElevatorOpen: false,
  addForm: emptyAddForm(),
  addError: "",
  deleteConfirm: false,
  composing: false,
  now: new Date(),
};

const root = document.getElementById("root");

function t() {
  return COPY[state.lang];
}

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildingById(id) {
  const list = allBuildings();
  return list.find((item) => item.id === id) || list[0];
}

function maxFloorOf(building) {
  return building && building.maxFloor ? building.maxFloor : 10;
}

function clampFloorsToBuilding() {
  const max = maxFloorOf(buildingById(state.buildingId));
  state.from = clampFloor(state.from, max);
  state.to = clampFloor(state.to, max);
}

function kindLabel(kind) {
  const copy = t();
  if (kind === "dorm") return copy.kindDorm;
  if (kind === "teaching") return copy.kindTeaching;
  return copy.kindPublic;
}

function bandOf(date) {
  const mins = date.getHours() * 60 + date.getMinutes();
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  for (const peak of PEAKS) {
    if (!peak.weekends && weekend) continue;
    if (mins >= peak.start && mins < peak.end) return peak.id;
  }
  return "off";
}

function formatClock(date) {
  const days = state.lang === "zh"
    ? ["周日", "周一", "周二", "周三", "周四", "周五", "周六"]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${days[date.getDay()]} ${hh}:${mm}`;
}

function formatDuration(seconds) {
  const rounded = Math.max(10, Math.round(seconds / 10) * 10);
  const mins = Math.floor(rounded / 60);
  const rest = rounded % 60;
  if (state.lang === "zh") {
    if (mins === 0) return `约 ${rest} 秒`;
    if (rest === 0) return `约 ${mins} 分钟`;
    return `约 ${mins} 分 ${rest} 秒`;
  }
  if (mins === 0) return `about ${rest} sec`;
  if (rest === 0) return `about ${mins} min`;
  return `about ${mins} min ${rest} sec`;
}

function floorLabel(floor) {
  return state.lang === "zh" ? `${floor} 楼` : `${floor}F`;
}

function decide(from, to, mobility, date, tripMode) {
  const mode = tripMode || state.tripMode || "normal";
  const floors = Math.abs(to - from);
  const goingDown = to < from;
  const peak = bandOf(date) !== "off";
  const stairs = floors * (goingDown ? ASSUMPTIONS.stairsDownSec : ASSUMPTIONS.stairsUpSec);
  const wait = peak ? ASSUMPTIONS.waitPeakSec : ASSUMPTIONS.waitOffSec;
  const stops = peak ? ASSUMPTIONS.extraStopsPeak : ASSUMPTIONS.extraStopsOff;
  const elev = floors === 0 ? 0 : wait + floors * ASSUMPTIONS.rideSecPerFloor + stops * ASSUMPTIONS.stopSec;
  const margin = ASSUMPTIONS.closeMarginSec;
  const effort = ASSUMPTIONS.effortMarginSec;
  const base = { stairs, elev, floors, goingDown, peak, tripMode: mode };

  if (floors === 0) return { choice: "same", reason: "same", ...base };
  if (mobility) return { choice: "elevator", reason: "mobility", ...base };
  // Shared with 电梯情况: demo full / remaining 0 → prefer stairs
  if (isCabinFull(state.buildingId, date)) {
    return { choice: "stairs", reason: "full", cabinFull: true, ...base };
  }

  if (mode === "emergency") {
    // 相等 → 电梯；仅当楼梯快 ≥30s，或电梯 >4 分钟 → 楼梯
    if (stairs === elev) {
      return { choice: "elevator", reason: "emergency-elev", ...base };
    }
    const stairsLead = elev - stairs;
    if (stairsLead >= ASSUMPTIONS.emergencyStairsLeadSec || elev > ASSUMPTIONS.emergencyElevMaxSec) {
      return { choice: "stairs", reason: "emergency", ...base };
    }
    return { choice: "elevator", reason: "emergency-elev", ...base };
  }

  if (floors <= 2) return { choice: "stairs", reason: "short", ...base };
  // 常规：电梯不比楼梯慢超过约 30 秒 → 优先电梯（含略慢）
  if (elev <= stairs + effort) {
    const reason = stairs - elev > effort ? "faster" : "effort";
    return { choice: "elevator", reason, ...base };
  }
  if (stairs + margin < elev) {
    if (!goingDown && floors >= 6) {
      return { choice: "either", reason: "stairs-far", ...base };
    }
    return { choice: "stairs", reason: "faster", ...base };
  }
  if (!goingDown && floors >= 8) {
    return { choice: "elevator", reason: "far", ...base };
  }
  return { choice: "stairs", reason: "faster", ...base };
}

function reasonText(result) {
  const copy = t();
  if (result.choice === "same") return copy.whyAlready;
  if (result.reason === "mobility") return copy.whyMobility;
  if (result.reason === "full") return copy.whyFull;
  if (result.reason === "short") return copy.whyShort;
  if (result.reason === "emergency") return copy.whyEmergencyStairs;
  if (result.reason === "emergency-elev") return copy.whyEmergencyElev;
  if (result.reason === "far") return copy.whyFar.replace("{n}", result.floors);
  if (result.reason === "effort") return copy.whyEffort;
  if (result.reason === "faster" && result.choice === "stairs") return copy.whyStairs;
  if (result.reason === "stairs-far") return copy.whyStairsFar.replace("{n}", result.floors);
  if (result.reason === "faster") return copy.whyElev;
  return copy.whyEffort;
}

function choiceTitle(result) {
  const copy = t();
  if (result.choice === "same") return copy.already;
  if (result.choice === "stairs") return copy.stairs;
  if (result.choice === "elevator") return copy.elevator;
  return copy.either;
}

function bandSentence(date) {
  const copy = t();
  const band = bandOf(date);
  if (band === "morning") return copy.bandMorning;
  if (band === "lunch") return copy.bandLunch;
  if (band === "dinner") return copy.bandDinner;
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  const mins = date.getHours() * 60 + date.getMinutes();
  if (weekend && mins >= 7 * 60 + 30 && mins < 8 * 60 + 35) {
    return `${copy.bandOff} ${copy.bandWeekend}`;
  }
  return copy.bandOff;
}

function hash(text) {
  let value = 0;
  for (const char of text) value = (value * 33 + char.charCodeAt(0)) >>> 0;
  return value;
}

function modeForBuilding(buildingId, fallback) {
  return state.lobbyReports[buildingId] || fallback || "auto";
}

function cabinForBuilding(buildingId, date) {
  const building = buildingById(buildingId);
  return simulatedCabin(building, date || state.now, modeForBuilding(buildingId, "auto"));
}

function isCabinFull(buildingId, date) {
  if (state.lobbyReports[buildingId] === "full") return true;
  const cabin = cabinForBuilding(buildingId, date);
  return cabin.remaining <= 0 || loadOf(cabin) === "full";
}

function simulatedCabin(building, date, mode) {
  const effective = mode || "auto";
  const floorCount = maxFloorOf(building);
  const slot = Math.floor(date.getTime() / 15000);
  const seed = hash(`${building.id}:${effective}:${floorCount}:${slot}`);
  const peak = bandOf(date) !== "off";
  let ratio = peak ? 0.7 + (seed % 28) / 100 : 0.22 + (seed % 38) / 100;
  if (effective === "empty") ratio = 0.12 + (seed % 12) / 100;
  if (effective === "normal") ratio = 0.48 + (seed % 18) / 100;
  if (effective === "full") ratio = 0.92 + (seed % 8) / 100;
  // 矮楼略减演示额定人数；本机添加可写自定义额定
  const maxPeople = Number(building.maxPeople) > 0
    ? Math.min(40, Math.max(4, Math.round(Number(building.maxPeople))))
    : (floorCount <= 6 ? 12 : 15);
  const maxKg = floorCount <= 6 ? 1000 : 1150;
  const people = Math.max(0, Math.min(maxPeople, Math.round(ratio * maxPeople)));
  const remaining = Math.max(0, maxPeople - people);
  const kg = Math.min(maxKg, Math.round((maxKg * 0.33) + people * (maxKg * 0.045)));
  const floor = 1 + (seed % floorCount);
  let dir = seed % 2 === 0 ? "up" : "down";
  if (floor >= floorCount) dir = "down";
  if (floor <= 1) dir = "up";
  const room = dir === "up" ? floorCount - floor : floor - 1;
  const preferStops = peak ? ASSUMPTIONS.extraStopsPeak : ASSUMPTIONS.extraStopsOff;
  const count = Math.min(room, Math.max(0, 1 + (seed % Math.max(1, preferStops))));
  const targets = [];
  for (let i = 0; i < count; i += 1) {
    const hop = 1 + ((seed >>> (i + 1)) % Math.max(1, Math.min(3, room)));
    const next = dir === "up"
      ? Math.min(floorCount, floor + hop + i)
      : Math.max(1, floor - hop - i);
    if (!targets.includes(next) && next !== floor) targets.push(next);
  }
  targets.sort((a, b) => (dir === "up" ? a - b : b - a));
  return { people, maxPeople, remaining, kg, maxKg, floor, dir, targets, floorCount, mode: effective };
}

function remainText(cabin) {
  const copy = t();
  if (cabin.remaining <= 0) return copy.remainShortFull;
  return copy.remainShort.replace("{n}", cabin.remaining);
}

function loadOf(cabin) {
  const ratio = cabin.people / cabin.maxPeople;
  if (ratio >= 0.86) return "full";
  if (ratio >= 0.55) return "mid";
  return "ok";
}

function loadText(level) {
  const copy = t();
  if (level === "full") return copy.loadFull;
  if (level === "mid") return copy.loadMid;
  return copy.loadOk;
}

function attribution() {
  return `
    <section class="credit">
      <p>2026 AI Vibe Coding 大赛</p>
      <p>主办单位｜香港中文大学（深圳）人文社科学院跨文化交流学科部</p>
      <p>2026 AI Vibe Coding Competition</p>
      <p>Presented by the Division of Intercultural Communication<br>
      School of Humanities and Social Science<br>
      The Chinese University of Hong Kong, Shenzhen</p>
    </section>`;
}

function renderDecide() {
  const copy = t();
  const selected = buildingById(state.buildingId);
  const activeZone = state.zoneId || selected.zone || "lower";
  const result = decide(state.from, state.to, state.mobility, state.now);
  const maxTime = Math.max(result.stairs, result.elev, 1);
  const stairsWidth = Math.round((result.stairs / maxTime) * 100);
  const elevWidth = Math.round((result.elev / maxTime) * 100);
  const zoneChips = ZONES.map((zone) => {
    const label = state.lang === "zh" ? zone.zh : zone.en;
    return `<button type="button" class="zone-chip ${zone.id === activeZone ? "is-on" : ""}" data-action="zone" data-zone="${zone.id}">${esc(label)}</button>`;
  }).join("");
  const inZone = buildingsInZone(activeZone);
  const buildingChips = inZone.map((item) => {
    return `
      <button type="button" class="chip ${item.id === selected.id ? "is-on" : ""}" data-action="building" data-id="${item.id}">
        ${esc(state.lang === "zh" ? item.zh : item.en)}
      </button>`;
  }).join("");
  const frequentChips = FREQUENT_IDS.map((id) => {
    const item = buildingById(id);
    return `<button type="button" class="freq-chip ${item.id === selected.id ? "is-on" : ""}" data-action="building" data-id="${item.id}">${esc(shortName(item))}</button>`;
  }).join("");
  const how = copy.howItems.map((item) => `<li>${esc(item)}</li>`).join("");
  const tone = result.choice === "elevator" ? "wait" : result.choice === "stairs" ? "walk" : result.choice;
  const bars = result.choice === "same" ? "" : `
    <div class="bars">
      <div class="bar-col">
        <div class="name">${esc(copy.stairs)}${result.choice === "stairs" ? `<span class="badge">${esc(copy.suggest)}</span>` : ""}</div>
        <div class="track"><div class="fill" style="width:${stairsWidth}%"></div></div>
        <div class="time">${esc(formatDuration(result.stairs))}</div>
      </div>
      <div class="bar-col">
        <div class="name">${esc(copy.elevator)}${result.choice === "elevator" ? `<span class="badge">${esc(copy.suggest)}</span>` : ""}</div>
        <div class="track"><div class="fill" style="width:${elevWidth}%"></div></div>
        <div class="time">${esc(formatDuration(result.elev))}</div>
      </div>
    </div>`;

  return `
    <p class="section-label">${esc(copy.zonePick)}</p>
    <div class="zone-row" role="group" aria-label="${esc(copy.zonePick)}">${zoneChips}</div>
    <p class="section-label">${esc(copy.buildingInZone)} · ${esc(state.lang === "zh" ? zoneMeta(activeZone).zh : zoneMeta(activeZone).en)}</p>
    <div class="chips">${buildingChips || `<p class="empty">${esc(copy.noMatch)}</p>`}</div>
    <p class="section-label">${esc(copy.frequent)}</p>
    <div class="freq-row">${frequentChips}</div>
    <div class="floors" style="margin-top:12px">
      <div class="floor">
        <span>${esc(copy.now)}</span>
        <div class="stepper">
          <button type="button" data-action="step" data-which="from" data-dir="-1" aria-label="-">−</button>
          <strong>${esc(floorLabel(state.from))}</strong>
          <button type="button" data-action="step" data-which="from" data-dir="1" aria-label="+">+</button>
        </div>
      </div>
      <div class="floor">
        <span>${esc(copy.dest)}</span>
        <div class="stepper">
          <button type="button" data-action="step" data-which="to" data-dir="-1" aria-label="-">−</button>
          <strong>${esc(floorLabel(state.to))}</strong>
          <button type="button" data-action="step" data-which="to" data-dir="1" aria-label="+">+</button>
        </div>
      </div>
    </div>
    <p class="section-label">${esc(copy.tripMode)}</p>
    <div class="trip-modes" role="group" aria-label="${esc(copy.tripMode)}">
      <button type="button" class="trip-chip ${state.tripMode === "normal" ? "is-on" : ""}" data-action="trip" data-mode="normal">${esc(copy.tripNormal)}</button>
      <button type="button" class="trip-chip ${state.tripMode === "emergency" ? "is-on" : ""}" data-action="trip" data-mode="emergency">${esc(copy.tripEmergency)}</button>
    </div>
    <label class="check">
      <input type="checkbox" id="mobility" ${state.mobility ? "checked" : ""}>
      <span>${esc(copy.mobility)}</span>
    </label>
    <section class="result ${tone}" aria-live="polite">
      <p class="kicker">${esc(result.choice === "same" ? formatClock(state.now) : copy.suggest)}</p>
      <h2>${esc(choiceTitle(result))}</h2>
      <p class="why">${esc(reasonText(result))}</p>
      ${bars}
    </section>
    <p class="meta">${esc(formatClock(state.now))} · ${esc(bandSentence(state.now))}</p>
    <p class="note">${esc(copy.entrance)}</p>
    <details class="assumptions">
      <summary>${esc(copy.howTitle)}</summary>
      <ul>${how}</ul>
    </details>`;
}

function renderStatus() {
  const copy = t();
  const query = state.query.trim().toLowerCase();
  const matches = allBuildings().filter((item) => {
    if (!query) return true;
    return [item.zh, item.en, item.zoneZh, item.zoneEn, item.location, item.notes, item.id]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
  const cards = matches.map((item) => {
    const cabin = simulatedCabin(item, state.now, modeForBuilding(item.id, "auto"));
    const level = loadOf(cabin);
    const zone = state.lang === "zh" ? item.zoneZh : item.zoneEn;
    const name = state.lang === "zh" ? item.zh : item.en;
    const reported = state.lobbyReports[item.id] ? copy.reported : "";
    const custom = item.custom ? copy.customTag : "";
    const sub = [zone, kindLabel(item.kind), copy.demoCar, custom, reported].filter(Boolean).join(" · ");
    const mapLink = item.map
      ? `<button type="button" class="map-inline" data-action="map" data-id="${item.id}">${esc(copy.mapBtn)}</button>`
      : "";
    return `
      <div class="card" data-action="open" data-id="${item.id}" role="button" tabindex="0">
        <span>
          <span class="card-title-row">
            <h3>${esc(name)}</h3>
            ${mapLink}
          </span>
          <p>${esc(sub)}</p>
          <p class="remain-line">${esc(remainText(cabin))}</p>
        </span>
        <span class="pill ${level}">${esc(loadText(level))}</span>
      </div>`;
  }).join("");
  const list = matches.length ? `<div class="list">${cards}</div>` : `<p class="empty">${esc(copy.noMatch)}</p>`;
  return `
    <p class="sim-banner">${esc(copy.statusBanner)}</p>
    <input class="search" id="q" value="${esc(state.query)}" placeholder="${esc(copy.search)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" style="margin-top:12px">
    ${list}
    <button type="button" class="add-elevator" data-action="add-elevator">${esc(copy.addElevator)}</button>`;
}

function renderSheet() {
  if (!state.openId) return "";
  const copy = t();
  const building = buildingById(state.openId);
  const activeMode = modeForBuilding(state.openId, state.detailMode);
  const cabin = simulatedCabin(building, state.now, activeMode);
  const name = state.lang === "zh" ? building.zh : building.en;
  const zone = state.lang === "zh" ? building.zoneZh : building.zoneEn;
  const span = Math.max(1, (cabin.floorCount || maxFloorOf(building)) - 1);
  const carBottom = 8 + ((cabin.floor - 1) / span) * 78;
  const peopleWidth = Math.round((cabin.people / cabin.maxPeople) * 100);
  const weightWidth = Math.round((cabin.kg / cabin.maxKg) * 100);
  const remainWidth = Math.round((cabin.remaining / cabin.maxPeople) * 100);
  const dir = cabin.dir === "up" ? copy.up : copy.down;
  const remainTone = cabin.remaining <= 0 ? "full" : cabin.remaining <= 3 ? "mid" : "ok";
  const modes = [
    ["auto", copy.modeAuto],
    ["empty", copy.modeEmpty],
    ["normal", copy.modeNormal],
    ["full", copy.modeFull],
  ];
  const modeButtons = modes.map(([id, label]) => {
    return `<button class="demo-chip ${activeMode === id ? "is-on" : ""}" data-action="lobby" data-mode="${id}">${esc(label)}</button>`;
  }).join("");
  const targets = cabin.targets.length
    ? cabin.targets.map((floor) => `<span class="target">${esc(floorLabel(floor))}</span>`).join("")
    : `<span class="target">${esc(copy.noStops)}</span>`;
  const remainWhy = cabin.remaining <= 0 ? `<p class="remain-why">${esc(copy.remainFull)}</p>` : "";
  return `
    <div class="backdrop" data-action="close"></div>
    <section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(name)}">
      <div class="handle"></div>
      <div class="sheet-head">
        <div>
          <div class="sheet-title-row">
            <h2>${esc(name)}</h2>
            ${building.map ? `<button type="button" class="map-inline" data-action="map" data-id="${building.id}">${esc(copy.mapBtn)}</button>` : ""}
          </div>
          <p>${esc([zone, copy.demoCar].filter(Boolean).join(" · "))}</p>
        </div>
        <button class="icon-btn" type="button" data-action="close" aria-label="${esc(copy.close)}">×</button>
      </div>
      <div class="status-row"><span class="dot"></span> ${esc(copy.operational)}</div>
      ${building.custom || building.location || building.notes || building.maxPeople ? `
      <div class="info-box">
        <p class="section-label" style="margin-top:0">${esc(copy.infoTitle)}</p>
        <p><strong>${esc(copy.infoFloors)}</strong> ${maxFloorOf(building)}</p>
        ${building.maxPeople ? `<p><strong>${esc(copy.infoCapacity)}</strong> ${esc(building.maxPeople)} ${esc(copy.peopleUnit)}</p>` : ""}
        ${building.location ? `<p><strong>${esc(copy.infoLocation)}</strong> ${esc(building.location)}</p>` : ""}
        ${building.notes ? `<p><strong>${esc(copy.infoNotes)}</strong> ${esc(building.notes)}</p>` : ""}
      </div>` : ""}
      <div class="remain-card ${remainTone}">
        <p class="kicker">${esc(copy.remainLabel)}</p>
        <p class="remain-num">${cabin.remaining <= 0 ? "0" : cabin.remaining}<span> ${esc(copy.peopleUnit)}</span></p>
        ${remainWhy}
        <div class="track"><div class="fill" style="width:${remainWidth}%"></div></div>
        <p class="note">${esc(copy.remainNote)}</p>
      </div>
      <div class="cabin">
        <div class="shaft" aria-hidden="true"><div class="car" style="bottom:${carBottom}%"></div></div>
        <div>
          <div class="floor-read">${cabin.floor}<span> ${esc(dir)}</span></div>
          <p class="note" style="margin-top:4px">${esc(copy.currentFloor)}</p>
        </div>
      </div>
      <div class="meters">
        <div class="meter">
          <span><span>${esc(copy.people)}</span><strong>${cabin.people}/${cabin.maxPeople} ${esc(copy.peopleUnit)}</strong></span>
          <div class="track"><div class="fill" style="width:${peopleWidth}%;background:${peopleWidth >= 86 ? "var(--full)" : "var(--ink)"}"></div></div>
        </div>
        <div class="meter">
          <span><span>${esc(copy.weight)}</span><strong>${cabin.kg}/${cabin.maxKg} kg</strong></span>
          <div class="track"><div class="fill" style="width:${weightWidth}%;background:var(--wait-bar)"></div></div>
        </div>
      </div>
      <p class="section-label">${esc(copy.targets)}</p>
      <div class="targets">${targets}</div>
      <p class="section-label">${esc(copy.lobbyTitle)}</p>
      <p class="note" style="margin-top:4px">${esc(copy.lobbyHint)}</p>
      <div class="demo-row">${modeButtons}</div>
      <p class="note">${esc(copy.capNote)}</p>
      ${isCustomBuilding(building) ? `
      <div class="delete-block">
        ${state.deleteConfirm ? `
          <p class="form-error">${esc(copy.deleteConfirmAsk)}</p>
          <button type="button" class="delete-confirm" data-action="confirm-delete">${esc(copy.deleteConfirmYes)}</button>
          <button type="button" class="add-cancel" data-action="cancel-delete">${esc(copy.deleteConfirmNo)}</button>
        ` : `
          <button type="button" class="delete-elevator" data-action="ask-delete">${esc(copy.deleteElevator)}</button>
        `}
      </div>` : ""}
    </section>`;
}

function renderMap() {
  if (!state.mapOpenId) return "";
  const copy = t();
  const building = buildingById(state.mapOpenId);
  if (!building.map) return "";
  const name = state.lang === "zh" ? building.zh : building.en;
  return `
    <section class="map-panel" role="dialog" aria-modal="true" aria-label="${esc(copy.mapTitle)}">
      <div class="map-bar">
        <div>
          <h2>${esc(copy.mapTitle)}</h2>
          <p>${esc(name)}</p>
        </div>
        <button class="icon-btn" type="button" data-action="close-map" aria-label="${esc(copy.mapClose)}">×</button>
      </div>
      <p class="note">${esc(copy.mapHint)}</p>
      <div class="map-frame">
        <img src="${esc(building.map)}?v=20251206t" alt="${esc(name)} floor plan">
      </div>
      <p class="note">${esc(copy.mapSourceLibrary)}</p>
      <button type="button" class="map-open" data-action="close-map">${esc(copy.mapClose)}</button>
    </section>`;
}

function renderAddElevator() {
  if (!state.addElevatorOpen) return "";
  const copy = t();
  const form = state.addForm;
  const error = state.addError ? `<p class="form-error">${esc(state.addError)}</p>` : "";
  return `
    <div class="backdrop" data-action="close-add-elevator"></div>
    <section class="sheet add-sheet" role="dialog" aria-modal="true" aria-label="${esc(copy.addElevatorTitle)}">
      <div class="handle"></div>
      <div class="sheet-head">
        <div>
          <h2>${esc(copy.addElevatorTitle)}</h2>
          <p>${esc(copy.addElevatorHint)}</p>
        </div>
        <button class="icon-btn" type="button" data-action="close-add-elevator" aria-label="${esc(copy.addCancel)}">×</button>
      </div>
      <label class="field">
        <span>${esc(copy.addName)}</span>
        <input id="ae-name" type="text" maxlength="40" value="${esc(form.name)}" placeholder="${esc(copy.addNamePh)}" autocomplete="off">
      </label>
      <p class="field-label">${esc(copy.addZone)}</p>
      <div class="zone-row" role="group" aria-label="${esc(copy.addZone)}">
        ${ZONES.map((zone) => {
          const label = state.lang === "zh" ? zone.zh : zone.en;
          return `<button type="button" class="zone-chip ${form.zone === zone.id ? "is-on" : ""}" data-action="add-zone" data-zone="${zone.id}">${esc(label)}</button>`;
        }).join("")}
      </div>
      <label class="field">
        <span>${esc(copy.addFloors)}</span>
        <input id="ae-floors" type="number" min="2" max="40" inputmode="numeric" value="${esc(form.floors)}">
      </label>
      <label class="field">
        <span>${esc(copy.addCapacity)}</span>
        <input id="ae-capacity" type="number" min="4" max="40" inputmode="numeric" value="${esc(form.capacity)}" placeholder="${esc(copy.addCapacityPh)}">
      </label>
      <label class="field">
        <span>${esc(copy.addLocation)}</span>
        <input id="ae-location" type="text" maxlength="80" value="${esc(form.location)}" placeholder="${esc(copy.addLocationPh)}" autocomplete="off">
      </label>
      <label class="field">
        <span>${esc(copy.addNotes)}</span>
        <textarea id="ae-notes" rows="3" maxlength="160" placeholder="${esc(copy.addNotesPh)}">${esc(form.notes)}</textarea>
      </label>
      ${error}
      <button type="button" class="stub-ok" data-action="save-elevator">${esc(copy.addSave)}</button>
      <button type="button" class="add-cancel" data-action="close-add-elevator">${esc(copy.addCancel)}</button>
    </section>`;
}

function renderAbout() {
  const copy = t();
  return `
    <section class="about">
      <button class="icon-btn" type="button" data-action="close-about" aria-label="${esc(copy.close)}">×</button>
      <h2>${esc(copy.aboutTitle)}</h2>
      <p>${esc(copy.aboutLead)}</p>
      <p>${esc(copy.aboutP1)}</p>
      <p>${esc(copy.aboutP2)}</p>
      <p>${esc(copy.aboutP3)}</p>
      <p>${esc(copy.aboutPitch)}</p>
      ${attribution()}
    </section>`;
}

function render() {
  const copy = t();
  document.documentElement.lang = state.lang === "zh" ? "zh-Hans" : "en";
  document.title = "VisioLift";
  const scroll = document.querySelector(".scroll");
  const previous = scroll ? scroll.scrollTop : 0;
  const body = state.tab === "decide" ? renderDecide() : renderStatus();
  root.innerHTML = `
    <div class="stage">
      <aside class="side">
        <h2>${esc(copy.sideTitle)}</h2>
        <p>${esc(copy.sideBody)}</p>
      </aside>
      <main class="phone">
        <div class="scroll">
          <header class="uni-bar" aria-label="${esc(copy.schoolEn)}">
            <img class="uni-crest" src="assets/cuhksz-crest.png?v=20251206t" width="42" height="40" alt="">
            <div class="uni-name">
              <strong lang="zh-Hans">${esc(copy.schoolZh)}</strong>
              <span lang="en">${esc(copy.schoolEn)}</span>
            </div>
          </header>
          <header class="top">
            <div class="brand">
              <div class="mark" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <rect x="4" y="2" width="12" height="16" rx="2" stroke="#f6f1e8" stroke-width="1.6"/>
                  <rect x="6.5" y="8" width="7" height="5" rx="1" fill="#f6f1e8"/>
                </svg>
              </div>
              <div>
                <h1>VisioLift</h1>
                <p>${esc(copy.tag)}</p>
              </div>
            </div>
            <div class="lang" role="group" aria-label="Language">
              <button type="button" data-action="lang" data-lang="zh" class="${state.lang === "zh" ? "is-on" : ""}">中文</button>
              <button type="button" data-action="lang" data-lang="en" class="${state.lang === "en" ? "is-on" : ""}">EN</button>
            </div>
          </header>
          <h2 class="lede">${esc(copy.lede)}</h2>
          <p class="sub">${esc(copy.sub)}</p>
          <div class="tabs" role="tablist">
            <button type="button" data-action="tab" data-tab="decide" class="${state.tab === "decide" ? "is-on" : ""}">${esc(copy.tabDecide)}</button>
            <button type="button" data-action="tab" data-tab="status" class="${state.tab === "status" ? "is-on" : ""}">${esc(copy.tabStatus)}</button>
          </div>
          ${body}
          <button class="linkish" type="button" data-action="about">${esc(copy.about)}</button>
        </div>
        ${renderSheet()}
        ${renderMap()}
        ${renderAddElevator()}
        ${state.about ? renderAbout() : ""}
      </main>
    </div>`;
  const nextScroll = document.querySelector(".scroll");
  if (nextScroll) nextScroll.scrollTop = previous;
  const search = document.getElementById("q");
  if (search && document.activeElement !== search && state.keepSearchFocus) {
    search.focus();
    const end = search.value.length;
    search.setSelectionRange(end, end);
  }
  if (state.keepAddFocus && state.addFocusId) {
    const field = document.getElementById(state.addFocusId);
    if (field) {
      field.focus();
      if (typeof state.addFocusPos === "number" && field.setSelectionRange) {
        const pos = Math.min(state.addFocusPos, String(field.value || "").length);
        try { field.setSelectionRange(pos, pos); } catch (error) { /* number inputs */ }
      }
    }
  }
}

function closeAddElevatorForm() {
  state.addElevatorOpen = false;
  state.addError = "";
  state.addForm = emptyAddForm();
  state.keepAddFocus = false;
  state.addFocusId = null;
}

function saveElevatorFromForm() {
  const copy = t();
  const name = String(state.addForm.name || "").trim();
  const floors = Number.parseInt(state.addForm.floors, 10);
  const capacityRaw = String(state.addForm.capacity || "").trim();
  const capacity = capacityRaw === "" ? null : Number.parseInt(capacityRaw, 10);
  const location = String(state.addForm.location || "").trim();
  const notes = String(state.addForm.notes || "").trim();
  if (!name) {
    state.addError = copy.addNeedName;
    render();
    return;
  }
  if (!Number.isFinite(floors) || floors < 2 || floors > 40) {
    state.addError = copy.addNeedFloors;
    render();
    return;
  }
  const zoneId = ZONES.some((item) => item.id === state.addForm.zone) ? state.addForm.zone : "lower";
  const zone = zoneMeta(zoneId);
  const building = {
    id: `user-${Date.now()}`,
    zh: name,
    en: name,
    zone: zoneId,
    zoneZh: zone.zh,
    zoneEn: zone.en,
    kind: "public",
    maxFloor: floors,
    custom: true,
  };
  if (Number.isFinite(capacity) && capacity >= 4 && capacity <= 40) {
    building.maxPeople = capacity;
  }
  if (location) building.location = location;
  if (notes) building.notes = notes;
  const list = loadCustomBuildings();
  list.push(building);
  saveCustomBuildings(list);
  closeAddElevatorForm();
  state.tab = "status";
  state.openId = building.id;
  state.detailMode = "auto";
  render();
}

function clampFloor(value, maxFloor) {
  const max = maxFloor || maxFloorOf(buildingById(state.buildingId));
  return Math.min(max, Math.max(1, value));
}

function onClick(event) {
  const node = event.target.closest("[data-action]");
  if (!node) return;
  const action = node.dataset.action;
  if (action === "lang") {
    state.lang = node.dataset.lang;
    localStorage.setItem("vl-lang", state.lang);
    render();
    return;
  }
  if (action === "trip") {
    state.tripMode = node.dataset.mode === "emergency" ? "emergency" : "normal";
    localStorage.setItem("vl-trip-mode", state.tripMode);
    render();
    return;
  }
  if (action === "tab") {
    state.tab = node.dataset.tab;
    state.openId = null;
    render();
    return;
  }
  if (action === "zone") {
    state.zoneId = node.dataset.zone;
    render();
    return;
  }
  if (action === "building") {
    state.buildingId = node.dataset.id;
    const picked = buildingById(state.buildingId);
    if (picked && picked.zone) state.zoneId = picked.zone;
    clampFloorsToBuilding();
    render();
    return;
  }
  if (action === "step") {
    const which = node.dataset.which;
    const dir = Number(node.dataset.dir);
    state[which] = clampFloor(state[which] + dir);
    render();
    return;
  }
  if (action === "open") {
    state.openId = node.dataset.id;
    state.detailMode = modeForBuilding(state.openId, "auto");
    state.deleteConfirm = false;
    render();
    return;
  }
  if (action === "close") {
    state.openId = null;
    state.deleteConfirm = false;
    render();
    return;
  }
  if (action === "ask-delete") {
    state.deleteConfirm = true;
    render();
    return;
  }
  if (action === "cancel-delete") {
    state.deleteConfirm = false;
    render();
    return;
  }
  if (action === "confirm-delete") {
    const building = buildingById(state.openId);
    if (isCustomBuilding(building)) deleteCustomBuilding(building.id);
    state.deleteConfirm = false;
    render();
    return;
  }
  if (action === "add-zone") {
    state.addForm.zone = node.dataset.zone;
    render();
    return;
  }
  if (action === "map") {
    event.stopPropagation();
    state.mapOpenId = node.dataset.id;
    render();
    return;
  }
  if (action === "close-map") {
    state.mapOpenId = null;
    render();
    return;
  }
  if (action === "add-elevator") {
    state.addElevatorOpen = true;
    state.addForm = emptyAddForm();
    state.addError = "";
    render();
    return;
  }
  if (action === "close-add-elevator") {
    closeAddElevatorForm();
    render();
    return;
  }
  if (action === "save-elevator") {
    saveElevatorFromForm();
    return;
  }
  if (action === "lobby" || action === "mode") {
    const mode = node.dataset.mode;
    state.detailMode = mode;
    if (state.openId) {
      if (mode === "auto") delete state.lobbyReports[state.openId];
      else state.lobbyReports[state.openId] = mode;
    }
    render();
    return;
  }
  if (action === "about") {
    state.about = true;
    render();
    return;
  }
  if (action === "close-about") {
    state.about = false;
    render();
  }
}

function isImeField(id) {
  return id === "q"
    || id === "ae-name"
    || id === "ae-location"
    || id === "ae-notes"
    || id === "ae-floors"
    || id === "ae-capacity";
}

function onCompositionStart(event) {
  if (!isImeField(event.target.id)) return;
  state.composing = true;
}

function onCompositionEnd(event) {
  if (!isImeField(event.target.id)) return;
  state.composing = false;
  // Commit the confirmed text only after IME composition finishes.
  onInput({ target: event.target, isComposing: false });
}

function onInput(event) {
  const id = event.target.id;
  // Never rewrite/filter while Chinese (or other) IME composition is active.
  if (event.isComposing || state.composing || event.target.isComposing) return;

  if (id === "q") {
    state.query = event.target.value;
    state.keepSearchFocus = true;
    render();
    state.keepSearchFocus = false;
    return;
  }
  const formMap = {
    "ae-name": "name",
    "ae-floors": "floors",
    "ae-capacity": "capacity",
    "ae-location": "location",
    "ae-notes": "notes",
  };
  if (!formMap[id]) return;
  state.addForm[formMap[id]] = event.target.value;
  state.addError = "";
  state.keepAddFocus = true;
  state.addFocusId = id;
  state.addFocusPos = event.target.selectionStart;
  render();
  state.keepAddFocus = false;
}

function onChange(event) {
  if (event.target.id !== "mobility") return;
  state.mobility = event.target.checked;
  render();
}

root.addEventListener("click", onClick);
root.addEventListener("input", onInput);
root.addEventListener("change", onChange);
root.addEventListener("compositionstart", onCompositionStart);
root.addEventListener("compositionend", onCompositionEnd);

setInterval(() => {
  const previousBand = bandOf(state.now);
  state.now = new Date();
  const searchFocused = document.activeElement && document.activeElement.id === "q";
  if (state.about || state.addElevatorOpen || state.composing || searchFocused) return;
  if (state.tab === "status" || bandOf(state.now) !== previousBand) render();
}, 15000);

clampFloorsToBuilding();
render();
