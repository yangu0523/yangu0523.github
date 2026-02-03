// v7.3 文本补全：路上内容池 + 更真实的钓鱼（不改结构，先把呼吸写满）
const logBox = document.getElementById("log");
const actions = document.getElementById("actions");
const drawer = document.getElementById("drawer");
const drawerContent = document.getElementById("drawerContent");
const statCoins = document.getElementById("statCoins");
const statGameTime = document.getElementById("statGameTime");
const objectiveLineEl = document.getElementById("objectiveLine");
const travelLineEl = document.getElementById("travelLine");
const statEnergy = document.getElementById("statEnergy");
const statHunger = document.getElementById("statHunger");
const barEnergy = document.getElementById("barEnergy");
const fillEnergy = document.getElementById("fillEnergy");
const barHunger = document.getElementById("barHunger");
const fillHunger = document.getElementById("fillHunger");
const locationsDiv = document.getElementById("locations");

// Demo build uses an isolated save key to avoid colliding with the full version.
const SAVE_KEY = "UNNAMED_PROLOGUE_V7_3_DEMO";

const MAX_ENERGY = 10; // 精神（感知）
const MAX_HUNGER = 10; // 饥饿（越大越饿）
const MAX_SANITY = 10; // 清醒/心智

// 游戏内时间：用于旅途感（加速流逝）；meta 仍按现实时间
const GAME_TIME_SCALE = 4; // 1 现实分钟 = 4 游戏分钟
const GAME_START_MINUTES = 8*60; // 默认从 08:00 开始

// 行动推进：由各个玩法调用，用于“时间只靠行动流逝”
function advanceGameMinutes(mins){
  ensureGameClock();
  // 允许在“菜单-设置”里调游戏时间速度（倍率）
  const rate = (state && state.settings && typeof state.settings.timeRate === "number")
    ? state.settings.timeRate
    : 1;
  const scaled = (mins||0) * rate;
  const m = Math.max(0, Math.floor(scaled));
  if (m>0) {
    state.meta.gameClock.minutes += m;
    // 时间推进会带来轻量的饥饿/精神变化（让“游戏时间”真正有意义）
    try{ applyTimeEffects(m); }catch(e){}
    // 天气/旅程系统跟着时间走
    try{ if (window.Journey && typeof window.Journey.tick === 'function') window.Journey.tick(m); }catch(e){}
  }
  // 不用改 gameClock.t —— 因为我们不靠现实时间推进
  updateStatus();
}

let state = JSON.parse(localStorage.getItem(SAVE_KEY) || "null") || {
  here: "road",
  coins: 10,
  energy: 7,
  hunger: 4,
  profile: { tone: "soft", gender: "unsaid", look: "" },
  notes: [],
  inv: {},
  dirs: { road: true, inn: true }, // road + safehouse unlocked
  stats: { walk: 0, fish: 0, eat: 0, shop: 0, slot: 0 },
  lastTime: Date.now(),
  meta: { chapter: 0 }
};



// ====== Save migration bootstrap (migrate.js) ======
try{ window.__PENDING_MIGRATE__ = true; }catch(e){}

// Chapter helper
function inPrologue(){
  try {
    if (!state || !state.meta) return true;
    // chapter 0 is prologue in this project
    return state.meta.chapter === 0 || state.meta.chapter === 'prologue';
  } catch(e){ return true; }
}

// 兼容旧存档（只补字段，不删内容）
try {
  if (window.Migrate && typeof window.Migrate.run === "function") window.Migrate.run(state);
} catch (e) {
  console.warn("Migrate run failed:", e);
}

state.meta = state.meta || {}; state.meta.catIrrit = state.meta.catIrrit||0;
state.meta.unlockLogged = state.meta.unlockLogged || {};
if (typeof state.meta.smokeUnlocked !== "boolean") state.meta.smokeUnlocked = false;

// 设置项（玩家可调）
state.settings = state.settings || {};
if (typeof state.settings.timeRate !== "number") state.settings.timeRate = 1;     // 时间倍率
// 可访问性：减少动效 / 柔和提示 / meta 频率
if (typeof state.settings.reduceFx !== "boolean") state.settings.reduceFx = false;
// 显示：只显示当前触发文本（隐藏历史）
if (typeof state.settings.focusLog !== "boolean") state.settings.focusLog = false;
// 输出节奏：逐条慢放（让连续 log 不会瞬间刷出一屏）
if (typeof state.settings.linePause !== "boolean") state.settings.linePause = true;
if (typeof state.settings.linePauseMs !== "number") state.settings.linePauseMs = 420;
// 文本播放模式：auto=自动慢放；tap=点击继续（逐条推进）
if (typeof state.settings.textMode !== "string") state.settings.textMode = "auto";
// 快进：按住空格/长按鼠标可快进输出队列
if (typeof state.settings.fastForward !== "boolean") state.settings.fastForward = true;
// 历史记录：保留最近多少条（不写入存档，仅内存）
if (typeof state.settings.historyMax !== "number") state.settings.historyMax = 240;
if (typeof state.settings.linePauseMetaMs !== "number") state.settings.linePauseMetaMs = 120;
if (typeof state.settings.metaGentle !== "boolean") state.settings.metaGentle = true;
if (!state.settings.metaFreq) state.settings.metaFreq = "low";
if (!["low","mid","high"].includes(String(state.settings.metaFreq))) state.settings.metaFreq = "low";

// 新增：梦 / 回声 / 隐藏出口 状态
state.flags = state.flags || {};
if (typeof state.flags.inDream !== "boolean") state.flags.inDream = false;
if (!("beforeDreamHere" in state.flags)) state.flags.beforeDreamHere = null;
state.flags.unlocks = state.flags.unlocks || {};
state.flags.exitLabels = state.flags.exitLabels || {};
state.meta.rumors = state.meta.rumors || [];
try{ if (window.initEchoIfNeeded) initEchoIfNeeded(state); }catch(e){}

// ====== 本轮回顾（用于章节过门/结局页，不抢叙事） ======
function _chNum(){
  try{
    const n = Number(state && state.meta && state.meta.chapter);
    return Number.isFinite(n) ? n : 0;
  }catch(e){ return 0; }
}
function ensureRunRecap(){
  state.meta = state.meta || {};
  if (!state.meta.runRecap || typeof state.meta.runRecap !== "object"){
    state.meta.runRecap = { startedAt: Date.now(), chapters:{}, placesByChapter:{}, notes:[], lastChapter:_chNum() };
  }
  const r = state.meta.runRecap;
  if (!r.startedAt) r.startedAt = Date.now();
  r.chapters = r.chapters || {};
  r.placesByChapter = r.placesByChapter || {};
  r.notes = r.notes || [];
  if (typeof r.lastChapter !== "number") r.lastChapter = _chNum();
}
function recapMarkChapter(ch){
  ensureRunRecap();
  const r = state.meta.runRecap;
  const n = Number(ch); if (!Number.isFinite(n)) return;
  r.chapters[String(n)] = true;
  r.lastChapter = n;
}
function recapMarkPlace(ch, place){
  ensureRunRecap();
  const r = state.meta.runRecap;
  const n = Number(ch); if (!Number.isFinite(n)) return;
  const p = String(place||"").trim(); if (!p) return;
  const k = String(n);
  r.placesByChapter[k] = r.placesByChapter[k] || {};
  r.placesByChapter[k][p] = true;
}
function recapPush(note){
  ensureRunRecap();
  const r = state.meta.runRecap;
  const s = String(note||"").trim(); if (!s) return;
  r.notes.push(s);
  if (r.notes.length > 80) r.notes = r.notes.slice(-80);
}
// 初始化（仅补字段，不打断游戏）
try{
  ensureRunRecap();
  recapMarkChapter(_chNum());
  recapMarkPlace(_chNum(), state && state.here ? state.here : "road");
}catch(e){}

// 把设置应用到 DOM（用于减少动效 / meta 风格）
function applyUISettings(){
  try{
    const b = document.body;
    if (!b) return;
    const reduce = !!(state.settings && state.settings.reduceFx);
    const gentle = !!(state.settings && state.settings.metaGentle);
    b.classList.toggle("reduceFx", reduce);
    // gentle=true => 默认耳语风；gentle=false => 更清晰（但仍不闪烁）
    b.classList.toggle("metaClear", !gentle);
  }catch(e){}
}

// meta 频率倍率（只影响“极少数停下时”的自动 meta，不影响剧情/梦境/关键抉择）
function metaFreqFactor(){
  const v = (state.settings && state.settings.metaFreq) ? String(state.settings.metaFreq) : "low";
  if (v === "high") return 1.6;
  if (v === "mid") return 1.0;
  return 0.6;
}

// 自动 meta 的冷却（用游戏内时间，避免刷屏）
function canAutoMeta(){
  try{ ensureGameClock(); }catch(e){}
  state.meta = state.meta || {};
  const now = (state.meta.gameClock && typeof state.meta.gameClock.minutes === "number") ? state.meta.gameClock.minutes : 0;
  const last = (typeof state.meta.metaLastAutoAt === "number") ? state.meta.metaLastAutoAt : -9999;
  return (now - last) >= 45; // 至少间隔 45 分钟游戏内时间
}
function touchAutoMeta(){
  try{ ensureGameClock(); }catch(e){}
  state.meta = state.meta || {};
  const now = (state.meta.gameClock && typeof state.meta.gameClock.minutes === "number") ? state.meta.gameClock.minutes : 0;
  state.meta.metaLastAutoAt = now;
  save();
}

// 在允许的场景里，尝试吐出一行 meta（不强行出现）
function maybeMetaLine(reason, text, baseChance=0.02){
  const r = String(reason||"realize");
  const t = String(text||"").trim();
  if (!t) return false;

  // 只有“停下时”的 meta 走概率和冷却；其他原因视为剧情/梦境/抉择（强制出现）
  if (r === "realize"){
    if (!canAutoMeta()) return false;
    let c = clamp(Number(baseChance)||0, 0, 1) * metaFreqFactor();
    // 清醒层：大幅降低 meta 出现频率，让“系统提示味”退到背景
    if (!(state.flags && state.flags.inDream)) c *= 0.15;
    if (!chance(c)) return false;
    touchAutoMeta();
  }

  log("[meta]" + t + "[/meta]", "fade");
  return true;
}


// 临时状态（会在移动/切场景时重置）
state.flags = state.flags || {};
if (typeof state.flags.atWaterEdge !== "boolean") state.flags.atWaterEdge = false;

// 运行时旗标（可被存档带走，但会在切换地点时重置一些）
state.flags = state.flags || {};
if (typeof state.flags.atWaterEdge !== "boolean") state.flags.atWaterEdge = false;

// 永久解锁
if (typeof state.meta.smokeUnlocked !== "boolean") state.meta.smokeUnlocked = false;

// 成就系统（成就不是奖励，只是痕迹）
try {
  if (window.AchievementSystem) {
    window.AchievementSystem.init(state);
    window.AchievementSystem.check(state);
  }
} catch (e) { console.warn('Achievement init failed:', e); }
 // 用于“第一次解锁时”只播报一次


function hardReset(){
  localStorage.removeItem(SAVE_KEY);
  location.reload();
}
function archiveAndReset(){
  try{
    const cur = localStorage.getItem(SAVE_KEY);
    if (cur){
      const key = SAVE_KEY + "_ARCHIVE_" + Date.now();
      localStorage.setItem(key, cur);
    }
  }catch(e){}
  localStorage.removeItem(SAVE_KEY);
  location.reload();
}
function setStateQuick(h,e){
  state.hunger = Math.max(0, Math.min(MAX_HUNGER, h));
  state.energy = Math.max(0, Math.min(MAX_ENERGY, e));
  save(); marketBuyMenu();
}

const ADMIN_PWD_HINT = "四位数字"; // you can change later
const ADMIN_PWD_HASH = "3e4b1b2f3c0d4b2e"; // placeholder simple hash (not secure)

function simpleHash(s){
  // tiny deterministic hash to avoid storing plain text; not for security
  let h = 2166136261;
  for (let i=0;i<s.length;i++){
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // hex
  return (h>>>0).toString(16);
}

function adminGate(){
  state.flags = state.flags || {};
  const ok = prompt("管理员密码（" + ADMIN_PWD_HINT + "）：");
  if (ok===null || ok===""){
    // accidental open achievement (first time only)
    if (!state.flags.adminAccidental){
      state.flags.adminAccidental = true;
      unlockAchievement("你摸到了不该摸的地方");
      save();
    }
    return;
  }
  // Default password "0622" (change anytime) => store hash
  // We don't store plaintext in code; compare against computed hash of default.
  const target = (ADMIN_PWD_HASH === "3e4b1b2f3c0d4b2e") ? simpleHash("0622") : ADMIN_PWD_HASH;
  if (simpleHash(ok) !== target){
    alert("不对。");
    return;
  }
  showAdmin();
}


function showAdmin(){
  openDrawer(
    `<p class='small'>管理员（测试用）</p>
     <p><b>金币</b>
        <button onclick="(state.coins=(state.coins||0)+1,save(),main())">+1</button>
        <button onclick="(state.coins=(state.coins||0)+5,save(),main())">+5</button>
        <button onclick="(state.coins=(state.coins||0)+20,save(),main())">+20</button>
        <button onclick="(state.coins=(state.coins||0)+100,save(),main())">+100</button></p>
     <p><b>状态</b>
        <button onclick="setStateQuick(0,10)">饱满/清醒</button>
        <button onclick="setStateQuick(8,3)">很饿/很累</button></p>
     <p><b>NPC</b>
        <button onclick="(state.meta.deerHere=true,save(),main())">强制鹿出现</button>
        <button onclick="(state.meta.deerHere=false,save(),main())">强制鹿消失</button></p>
     <p><button onclick="(state.meta.catSmokingUntil=Date.now()+1000*60*5,save(),main())">猫去抽烟</button>
        <button onclick="(state.meta.catSmokingUntil=0,save(),main())">猫摆摊</button></p>
     <p><b>开始</b>
        <button onclick="(resetIntroOnly(),toast('已重置开头'))">重看开头</button>
        <button onclick="(confirm('确定真正重新开始？\n将清空存档并刷新页面。')&&(localStorage.removeItem(SAVE_KEY),location.reload()))">真正重新开始</button></p>
     <p><b>老虎机</b>
        <button onclick="(state.flags=state.flags||{},state.flags.slotLock=0,save(),main())">重置冷却</button>
        <button onclick="(state.flags=state.flags||{},state.flags.slotAlways=1,save(),main())">强制可用</button>
        <button onclick="(state.flags=state.flags||{},delete state.flags.slotAlways,save(),main())">恢复规则</button></p>
     <p><button onclick="seedTestItems()">塞测试物品</button></p>
     <p><button onclick="archiveAndReset()">归档并重新开始</button>
        <button onclick="hardReset()">重新开始</button></p>`
  );
}

function hardResetGame(){
  // truly restart: wipe save and reload (fallback)
  try{ localStorage.removeItem(SAVE_KEY); }catch(e){}
  location.reload();
}
function resetIntroOnly(){
  state.flags = state.flags || {};
  delete state.flags.introDone;
  delete state.flags.introStep;
  delete state.flags.introPhase;
  delete state.flags.firstHintDone;
  save();
  startIntroIfNeeded();
}


function seedTestItems(){
  state.inv = state.inv || [];
  // stacked items
  state.inv.push({type:"fish", name:"小鱼", price:2, count:3});
  state.inv.push({type:"fish", name:"银鳞", price:8, count:2});
  state.inv.push({type:"smoke", name:"有点旧的烟", price:5, count:1});
  save(); main();
}


function toast(text){
  try{
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(()=>el.classList.remove("show"), 1800);
  }catch(e){}
}


function unlockAchievement(text){
  state.ach = state.ach || [];
  state.achievements = state.achievements || [];

  const isNew = !state.ach.includes(text);
  if (isNew){
    state.ach.push(text);
    toast("成就解锁：" + text);
  }

  if (!state.achievements.includes(text)){
    state.achievements.push(text);
  }

  // 兼容新版成就面板（如果存在）
  try{
    if (window.AchievementSystem){
      window.AchievementSystem.init(state);
    }
  }catch(e){}
}


function invCount(name){ return (state.inv && state.inv[name]) ? state.inv[name] : 0; }
function invAdd(name, n=1){
  state.inv[name] = invCount(name) + n;
  if (state.inv[name] <= 0) delete state.inv[name];
  try{ if (typeof onGainItem === 'function') onGainItem(name, n); }catch(e){}
}

// 物品获得钩子：用于轻量主线/回忆触发
function onGainItem(name, n){
  try{
    if (!n || n <= 0) return;
    // 路线碎片：用物品触发一些回忆
    if (name === '潮湿票根'){
      try{ if (!hasFlightFrag || !hasFlightFrag('F2')){} }catch(e){}
      grantFlightFrag('F2', '潮湿票根', [
        '你摸到票根的边角。纸是潮的。',
        '广播里有人说：『航路临时调整。』'
      ]);
      return;
    }
    if (name === '反光硬币'){
      grantFlightFrag('F3', '叮的一声', [
        '一声『叮』把你拉回座位。',
        '安全带提示灯亮起，又灭掉。'
      ]);
      return;
    }
  }catch(e){}
}
function invDec(name, n=1){ invAdd(name, -n); }

// ---- Compatibility helpers for chapter scripts ----
// Some chapter scaffolds use gainItem/loseItem (ported from an earlier demo).
// Provide them here so chapter scripts can modify inventory safely.
function gainItem(name, count=1){
  count = Number(count) || 1;
  if (!name) return;
  state.inv = state.inv || {};
  invAdd(name, count);
  try{ toast(`获得【${name}】×${count}`); }catch(e){}
  save();
}

function loseItem(name, count=1){
  count = Number(count) || 1;
  if (!name) return;
  state.inv = state.inv || {};
  invDec(name, count);
  try{ toast(`失去【${name}】×${count}`); }catch(e){}
  save();
}

// Expose for scripts that call through window.*
try{ window.gainItem = gainItem; window.loseItem = loseItem; }catch(e){}

function save() {

  // stamp schema version + save time
  try{ if(window.Migrate && typeof window.Migrate.VERSION==="number") state._v = window.Migrate.VERSION; }catch(e){}
  try{ state.meta = state.meta || {}; state.meta.lastSavedAt = Date.now(); }catch(e){}

  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  updateStatus();
  updateLocations();
  
}

// Compatibility: some scripts call saveState() instead of save()
// Define a global alias to avoid ReferenceError.
var saveState = (typeof window !== "undefined" && typeof window.saveState === "function")
  ? window.saveState
  : function(){ save(); };
try{ window.saveState = saveState; }catch(e){}

// ====== 存档导出/导入（开发/发布都好用） ======
function exportSave(){
  try{
    const raw = localStorage.getItem(SAVE_KEY) || JSON.stringify(state || {});
    // 优先写剪贴板
    if (navigator && navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(raw).then(()=>{
        toast("已复制存档到剪贴板");
      }).catch(()=>{
        prompt("复制下面的存档文本：", raw);
      });
    } else {
      prompt("复制下面的存档文本：", raw);
    }
  }catch(e){
    try{ prompt("复制下面的存档文本：", JSON.stringify(state||{})); }catch(err){}
  }
}

function importSave(){
  try{
    const raw = prompt("把存档文本粘贴到这里：");
    if (!raw) return;
    let next = null;
    try{ next = JSON.parse(raw); }catch(e){ alert("解析失败：这不是有效的 JSON。"); return; }
    if (!next || typeof next !== "object"){ alert("导入失败：存档格式不对。"); return; }

    if (!confirm("确定要导入并覆盖当前存档吗？（建议先导出备份）")) return;

    // 迁移到最新结构
    try{
      if (window.Migrate && typeof window.Migrate.run === "function"){
        window.Migrate.run(next);
      }
    }catch(e){}

    state = next;
    try{ localStorage.setItem(SAVE_KEY, JSON.stringify(state)); }catch(e){}
    try{ toast("已导入存档"); }catch(e){}
    try{ closeDrawer(); }catch(e){}
    main();
  }catch(e){
    alert("导入失败。");
  }
}


// run save migration once after save() exists
try{
  if(window.__PENDING_MIGRATE__){
    if(window.Migrate && typeof window.Migrate.run === "function") window.Migrate.run(state);
    window.__PENDING_MIGRATE__ = false;
    // NOTE: 这里处于脚本初始化早期，UI/地点名映射等还未就绪。
    // 仅做一次“轻量保存”，避免触发 updateLocations() 等 UI 更新导致报错。
    try{
      // stamp schema version + save time（与 save() 保持一致）
      if(window.Migrate && typeof window.Migrate.VERSION==="number") state._v = window.Migrate.VERSION;
      state.meta = state.meta || {}; state.meta.lastSavedAt = Date.now();
    }catch(e){}
    try{ localStorage.setItem(SAVE_KEY, JSON.stringify(state)); }catch(e){}
  }
}catch(e){ console.warn("post-migrate save failed:", e); }


function ensureGameClock(){
  state.meta = state.meta || {};
  state.meta.gameClock = state.meta.gameClock || { minutes: GAME_START_MINUTES, t: Date.now() };
  if (typeof state.meta.gameClock.minutes !== "number") state.meta.gameClock.minutes = GAME_START_MINUTES;
  if (typeof state.meta.gameClock.t !== "number") state.meta.gameClock.t = Date.now();
}

function formatGameClock(){
  ensureGameClock();
  const total = Math.max(0, state.meta.gameClock.minutes || 0);
  const mins = Math.floor(total % (24*60));
  const hh = String(Math.floor(mins/60)).padStart(2,"0");
  const mm = String(mins%60).padStart(2,"0");
  return `${hh}:${mm}`;
}

// ====== 时间推进带来的数值变化（让“游戏时间”真正影响玩法） ======
// 设计：不要追着玩家跑；但要让“徒步/逗留/旅行”有成本与节奏。
function applyTimeEffects(deltaM){
  deltaM = Number(deltaM) || 0;
  if (deltaM <= 0) return;

  state.meta = state.meta || {};
  state.meta.timeCarry = state.meta.timeCarry || { h: 0, e: 0 };
  // 饥饿：每 50 分钟 +1
  // 精神：每 70 分钟 -1
  const H_RATE = 50;
  const E_RATE = 70;

  state.meta.timeCarry.h += deltaM;
  state.meta.timeCarry.e += deltaM;

  while (state.meta.timeCarry.h >= H_RATE){
    state.meta.timeCarry.h -= H_RATE;
    state.hunger = Math.min(MAX_HUNGER, (Number(state.hunger)||0) + 1);
  }
  while (state.meta.timeCarry.e >= E_RATE){
    state.meta.timeCarry.e -= E_RATE;
    state.energy = Math.max(0, (Number(state.energy)||0) - 1);
  }
}

// ====== 徒步/旅程系统：里程 + 天气 + 负重（轻量、不抢玩法） ======
const JOURNEY_WEATHER = {
  clear:   { name: "晴",   nudge: ["光很薄。", "风不急。", "路面干一点。"] },
  fog:     { name: "雾",   nudge: ["雾贴在衣角。", "你看见的东西都慢半拍。", "路边的线条被抹软了。"] },
  drizzle: { name: "毛雨", nudge: ["雨不大，只是让世界更潮。", "鞋底更容易滑一点。", "雨声很小。"] },
  wind:    { name: "大风", nudge: ["风把路吹得更空。", "你把领口往上拉了一下。", "风像在把多余的东西吹掉。"] },
  cold:    { name: "冷",   nudge: ["冷不是敌意，只是提醒。", "你呼出的气更白。", "你把手指缩回口袋。"] },
  heat:    { name: "闷",   nudge: ["空气有点粘。", "汗味很短，很快就散。", "你喝水的念头更频繁。"] }
};

function ensureJourney(){
  state.meta = state.meta || {};
  if (!state.meta.journey || typeof state.meta.journey !== 'object'){
    state.meta.journey = {
      km: 0,
      steps: 0,
      shoe: 0,
      packBoost: 0,
      milestones: {},
      weatherKey: "clear",
      weatherUntil: 0,
      weatherChangedAt: -1,
      weatherAnnouncedAt: -1
    };
  }
  // 兼容旧字段
  const j = state.meta.journey;
  if (typeof j.km !== 'number') j.km = 0;
  if (typeof j.steps !== 'number') j.steps = 0;
  if (typeof j.shoe !== 'number') j.shoe = 0;
  if (typeof j.packBoost !== 'number') j.packBoost = 0;
  if (!j.milestones || typeof j.milestones !== 'object') j.milestones = {};
  if (!j.weatherKey) j.weatherKey = 'clear';
  if (typeof j.weatherUntil !== 'number') j.weatherUntil = 0;
  if (typeof j.weatherChangedAt !== 'number') j.weatherChangedAt = -1;
  if (typeof j.weatherAnnouncedAt !== 'number') j.weatherAnnouncedAt = -1;
  return j;
}

function journeyDay(){
  ensureGameClock();
  const total = Math.max(0, state.meta.gameClock.minutes || 0);
  return Math.floor(total / (24*60)) + 1;
}

function journeyWeatherLabel(){
  const j = ensureJourney();
  const w = JOURNEY_WEATHER[j.weatherKey] || JOURNEY_WEATHER.clear;
  return w.name;
}

function journeyPickWeatherKey(ch){
  // 章节轻偏好：1 雾更多；7 风更多；其他均衡
  const base = [
    ["clear", 34],
    ["fog", 26],
    ["wind", 18],
    ["drizzle", 12],
    ["cold", 5],
    ["heat", 5]
  ];
  if (ch === 1){ base.forEach(p=>{ if(p[0]==='fog') p[1]+=16; if(p[0]==='clear') p[1]-=8; }); }
  if (ch === 7){ base.forEach(p=>{ if(p[0]==='wind') p[1]+=18; if(p[0]==='drizzle') p[1]-=4; }); }
  if (ch >= 2 && ch <= 4){ base.forEach(p=>{ if(p[0]==='fog') p[1]+=6; }); }
  const sum = base.reduce((s,x)=>s + Math.max(0, Number(x[1])||0), 0) || 1;
  let r = Math.random() * sum;
  for (const [k,w] of base){
    r -= Math.max(0, Number(w)||0);
    if (r <= 0) return k;
  }
  return base[0][0];
}

function journeyTick(_deltaM){
  // deltaM 只是用于“最近刚变”的判定；核心依据游戏时钟
  ensureGameClock();
  const j = ensureJourney();
  const nowM = Math.max(0, state.meta.gameClock.minutes || 0);
  const ch = (state && state.meta && typeof state.meta.chapter === 'number') ? state.meta.chapter : 0;

  if (!j.weatherKey) j.weatherKey = 'clear';
  if (!j.weatherUntil || nowM >= j.weatherUntil){
    const prev = j.weatherKey;
    const next = journeyPickWeatherKey(ch);
    j.weatherKey = next;
    j.weatherUntil = nowM + randInt(90, 170); // 1.5–3 小时一变
    j.weatherChangedAt = nowM;
    // 不在这里 log，避免刷屏；由 stride 时按需轻提示
    if (prev !== next){
      // 仅作标记
      j.weatherAnnouncedAt = -1;
    }
  }
}

function itemWeight(name){
  if (!name) return 1;
  // 鱼更重
  try{
    if (typeof FISH_PRICE !== 'undefined' && FISH_PRICE && FISH_PRICE[name] != null) return 2.0;
  }catch(e){}
  if (/票|纸|门牌|碎票|明信片|标签|卡/.test(name)) return 0.3;
  if (/盐|糖|饵/.test(name)) return 0.6;
  if (/线|绳|网|针|钩|别针|火柴|布/.test(name)) return 0.8;
  if (/瓶|罐|壶/.test(name)) return 1.0;
  return 1.0;
}

function packWeight(){
  let w = 0;
  try{
    const inv = state.inv || {};
    for (const k in inv){
      const c = Number(inv[k]) || 0;
      if (c <= 0) continue;
      w += c * itemWeight(k);
    }
  }catch(e){}
  return Math.max(0, Math.round(w*10)/10);
}

function journeyStride(opts){
  opts = opts || {};
  ensureJourney();
  journeyTick(0);
  const j = ensureJourney();

  const fast = !!opts.fast;
  const silent = !!opts.silent;

  // 里程：一次“走一段” ≈ 0.6–1.2 km；快一点会更远一点
  const baseKm = (typeof opts.km === 'number')
    ? Math.max(0, opts.km)
    : (fast ? (0.95 + Math.random()*0.75) : (0.60 + Math.random()*0.60));

  const before = j.km || 0;
  j.km = Math.round((before + baseKm) * 10) / 10;
  j.steps = (j.steps || 0) + 1;
  j.shoe = Math.min(100, (j.shoe||0) + (baseKm*2.2) + (fast?1.2:0.6));

  const weight = packWeight();
  const capacity = 14 + (j.packBoost||0);
  const heavy = weight > capacity;

  // 轻量“徒步成本”：仅在“真正走路”时触发（silent 的本地移动不算）
  if (!silent){
    let tax = 0;
    if (fast) tax += 1;
    if (heavy) tax += 1;
    if (j.weatherKey === 'wind' || j.weatherKey === 'heat' || j.weatherKey === 'cold') tax += 1;
    if (tax >= 2 && chance(0.35)) state.energy = Math.max(0, (Number(state.energy)||0) - 1);
    if (tax >= 2 && chance(0.35)) state.hunger = Math.min(MAX_HUNGER, (Number(state.hunger)||0) + 1);
  }
// 路标：不显示里程数字（避免“路牌20/30”出戏）
let markerLine = "";
try{
  const kmIntBefore = Math.floor(before);
  const kmIntAfter = Math.floor(j.km);
  // 只在更稀疏的节点给一句
  if (kmIntAfter > kmIntBefore && kmIntAfter % 5 === 0){
    const key = "km_" + kmIntAfter;
    if (!j.milestones[key]){
      j.milestones[key] = true;
      markerLine = pickNonRepeat("mile_marker", [
        "你路过一块褪色的路标。",
        "你看见一块旧牌子。",
        "牌子歪着。",
        "你没停下。"
      ]);
    }
  }
}catch(e){}
// 天气变化：最近刚变过且未提示过，则给一句（只在走路时）
  let weatherLine = "";
  try{
    if (!silent && j.weatherChangedAt >= 0 && j.weatherAnnouncedAt !== j.weatherChangedAt){
      // 只在“刚变不久”时提示（避免进菜单也弹）
      const nowM = Math.max(0, state.meta.gameClock.minutes || 0);
      if (nowM - j.weatherChangedAt <= 20){
        const w = JOURNEY_WEATHER[j.weatherKey] || JOURNEY_WEATHER.clear;
        weatherLine = pickNonRepeat("weather_"+j.weatherKey, w.nudge || [w.name]);
        j.weatherAnnouncedAt = j.weatherChangedAt;
      }
    }
  }catch(e){}

  // 背包沉：只提醒一次一阵子
  let heavyLine = "";
  try{
    j._heavyNoticeAt = (typeof j._heavyNoticeAt === 'number') ? j._heavyNoticeAt : -99999;
    const nowM = Math.max(0, state.meta.gameClock.minutes || 0);
    if (!silent && heavy && (nowM - j._heavyNoticeAt >= 120) && chance(0.45)){
      heavyLine = pickNonRepeat("pack_heavy", [
        "背包有点沉，你下意识把肩带换了换。",
        "东西多了，脚步就更像在算账。",
        "你感觉背包把你往回拉了一下。"
      ]);
      j._heavyNoticeAt = nowM;
    }
  }catch(e){}

  // 鞋磨损：到阈值提醒（一次）
  let shoeLine = "";
  try{
    if (!silent && !j.milestones.shoe60 && j.shoe >= 60){
      j.milestones.shoe60 = true;
      shoeLine = "鞋底开始磨。你意识到：你真的走了很久。";
    }
  }catch(e){}

  return {
    addedKm: Math.round(baseKm*10)/10,
    totalKm: j.km,
    weather: journeyWeatherLabel(),
    weatherKey: j.weatherKey,
    weight,
    capacity,
    heavy,
    markerLine,
    weatherLine,
    heavyLine,
    shoeLine
  };
}

function journeySummary(){
  const j = ensureJourney();
  const km = (Number(j.km)||0).toFixed(1);
  const w = journeyWeatherLabel();
  const weight = packWeight();
  const capacity = 14 + (j.packBoost||0);
  const heavy = weight > capacity;
  // 状态栏只放最关键的信息
  return `里程 ${km}km · ${w}${heavy ? " · 背包沉" : ""}`;
}

function showJourney(){
  const j = ensureJourney();
  ensureGameClock();
  const day = journeyDay();
  const clock = formatGameClock();
  const weight = packWeight();
  const capacity = 14 + (j.packBoost||0);
  const heavy = weight > capacity;

  const w = JOURNEY_WEATHER[j.weatherKey] || JOURNEY_WEATHER.clear;
  let html = `<div class='drawerTitle'>旅程</div>`;
  html += `<div class='card' style='margin:8px 0 10px;'>`;
  html += `<div class='small' style='color:#666;'>第${day}天 · ${escapeHTML(clock)} · ${escapeHTML(placeName[state.here]||state.here)}</div>`;
  html += `<div style='margin-top:6px;'><b>里程</b> ${escapeHTML((Number(j.km)||0).toFixed(1))} km</div>`;
  html += `<div style='margin-top:4px;'><b>天气</b> ${escapeHTML(w.name)} <span class='small' style='color:#666;'>（${escapeHTML(pickNonRepeat('wdesc_'+j.weatherKey, w.nudge||['']))}）</span></div>`;
  html += `<div style='margin-top:4px;'><b>负重</b> ${escapeHTML(String(weight))} / ${escapeHTML(String(capacity))} <span class='small' style='color:#666;'>${heavy?'背包沉一点':'还算轻'}</span></div>`;
  html += `<div style='margin-top:4px;'><b>鞋底</b> ${escapeHTML(String(Math.round(j.shoe||0)))}%</div>`;
  html += `</div>`;

  // 路线回忆（如果有）
  try{
    const fc = flightFragCount();
    if (fc > 0){
      html += `<div class='card' style='margin:8px 0 10px;'>`;
      html += `<div><b>广播碎片</b> ${fc} 段</div>`;
      html += `<div class='small' style='color:#666;'>你能想起的东西越来越多，但都不完整。</div>`;
      html += `</div>`;
    }
  }catch(e){}

  html += `<p class='small'>你不是为了点击而点击。你在把自己一点点带到更远处。</p>`;
  html += `<div class='menuRow'>`;
  html += `<button class='btn sub' onclick='closeDrawer();(window.showObjectiveDrawer?window.showObjectiveDrawer():showHintDrawer());'>方向</button>`;
  try{
    if (typeof flightFragCount==='function' && flightFragCount()>0){
      html += `<button class='btn sub' onclick='closeDrawer();hearFlightBroadcast("journey", true);'>听一段广播</button>`;
    }
  }catch(e){}
  html += `<button class='btn sub' onclick='closeDrawer();showSettings();'>调节节奏</button>`;
  html += `<button class='btn sub' onclick='closeDrawer();'>关闭</button>`;
  html += `</div>`;
  openDrawer(html);
}

try{
  window.Journey = {
    ensure: ensureJourney,
    tick: journeyTick,
    stride: journeyStride,
    summary: journeySummary,
    show: showJourney,
    packWeight,
    weatherLabel: journeyWeatherLabel
  };
  window.showJourney = showJourney;
}catch(e){}

function updateStatus() {
  try{ applyUISettings(); }catch(e){}
  statCoins.textContent = state.coins;
  if (statGameTime) {
    try{
      ensureGameClock();
      const total = Math.max(0, state.meta.gameClock.minutes || 0);
      const day = Math.floor(total / (24*60)) + 1;
      const clock = formatGameClock();
      // 第一天不额外标注，避免太挤；第二天起才显示“第X天”
      statGameTime.textContent = (day > 1) ? (`第${day}天 ${clock}`) : clock;
    }catch(e){
      statGameTime.textContent = formatGameClock();
    }
  }

  // 轻量“目标”提示：优先用方向摘要；没有就退回旧的 hint
  if (objectiveLineEl){
    let line = "";
    try{
      if (typeof window.getGameObjectiveSummary === "function"){
        const s = window.getGameObjectiveSummary();
        if (s && String(s).trim()) line = String(s).trim();
      }
      if (!line && typeof window.getGameHint === "function"){
        const h = window.getGameHint();
        if (h && String(h).trim()) line = String(h).trim().split(/\n+/)[0] || "";
      }
    }catch(e){}
    line = String(line||"").replace(/^【提示】/g, "").replace(/^目标[:：]?/g, "").trim();
    if (line.length > 38) line = line.slice(0, 38) + "…";
    objectiveLineEl.textContent = line ? ("目标：" + line) : "";

    // 让“目标”可点：打开目标抽屉（只绑定一次）
    if (!objectiveLineEl.__bound){
      objectiveLineEl.__bound = true;
      objectiveLineEl.style.cursor = "pointer";
      objectiveLineEl.title = "点击查看方向";
      objectiveLineEl.addEventListener("click", ()=>{
        try{
          if (typeof window.showObjectiveDrawer === "function") return window.showObjectiveDrawer();
          if (typeof window.showHintDrawer === "function") return window.showHintDrawer();
        }catch(e){}
      });
    }
  }

  // 旅程摘要（里程/天气/负重）
  if (travelLineEl){
    let line = "";
    try{
      if (window.Journey && typeof window.Journey.summary === "function"){
        line = String(window.Journey.summary()||"").trim();
      }
    }catch(e){}
    travelLineEl.textContent = line;
    if (!travelLineEl.__bound){
      travelLineEl.__bound = true;
      travelLineEl.style.cursor = "pointer";
      travelLineEl.title = "点击查看旅程";
      travelLineEl.addEventListener("click", ()=>{
        try{
          if (window.Journey && typeof window.Journey.show === "function") return window.Journey.show();
          if (typeof window.showJourney === "function") return window.showJourney();
        }catch(e){}
      });
    }
  }

  // 数值默认不显示，只显示条；悬停条形才看到 xx/xx
  if (statEnergy) statEnergy.textContent = "";
  if (statHunger) statHunger.textContent = "";

  if (fillEnergy && barEnergy) {
    const p = Math.max(0, Math.min(1, state.energy / MAX_ENERGY));
    fillEnergy.style.width = `${Math.round(p*100)}%`;
    barEnergy.title = `精神 ${state.energy}/${MAX_ENERGY}`;
  }
  if (fillHunger && barHunger) {
    const p = Math.max(0, Math.min(1, state.hunger / MAX_HUNGER));
    fillHunger.style.width = `${Math.round(p*100)}%`;
    barHunger.title = `饥饿 ${state.hunger}/${MAX_HUNGER}`;
  }
}

// 数值不再按“现实时间”自动掉（避免和游戏时间叠加造成惩罚过重）。
// 精神/饥饿主要通过 advanceGameMinutes（行动消耗时间）与具体玩法事件来变化。
function decayStats() {
  try{
    state.energy = Math.max(0, Math.min(MAX_ENERGY, Number(state.energy)||0));
    state.hunger = Math.max(0, Math.min(MAX_HUNGER, Number(state.hunger)||0));
  }catch(e){}
  updateStatus();
}
setInterval(decayStats, 30000);



const TASK_POOL = [
  "今天水有点深。",
  "记得把灯关好。",
  "如果听见声音，不用回应。",
  "事情会继续运转。",
  "路还在。",
  "有人还没回来。",
  "别急。",
  "不要站在这里太久。"
];

function dayKey(){
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function ensureTaskBoard(){
  state.meta = state.meta || {}; state.meta.catIrrit = state.meta.catIrrit||0;
  const k = dayKey();
  state.meta.task = state.meta.task || {};
  if (state.meta.task.key !== k){
    const pool = TASK_POOL.slice().sort(()=>Math.random()-0.5);
    state.meta.task = { key:k, items: pool.slice(0,3), crossed: {} };
  }
  if (chance(0.06) && state.meta.task.items.length){
    const i = randInt(0, state.meta.task.items.length-1);
    state.meta.task.crossed[i] = true;
  }
}

const META_TEXTS = [
  "你还在这里。\n世界先确认了这一点。",
  "风吹过。\n你慢了半拍。",
  "你站着。\n事情还在别的地方发生。",
  "你什么也没做。\n这已经被算进去了。",
  "时间继续走。\n你被包含在内。"
,
  "你在确认什么？",
  "别回头。",
  "你是不是忘了呼吸？",
  "你以为这是你的选择吗？",
  "你刚刚停了一下。",
  "你在这里吗？",
  "你听见了吗？"
];

// 兼容旧代码：曾经使用过 metaTexts 命名
const metaTexts = META_TEXTS;



function escHtml(s){
  return String(s)
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#39;");
}

function escapeHTML(s){
  return escHtml(s);
}
function renderMarkup(t){
  // supported tags: [meta] [weird] [note]
  let html = escHtml(t);
  // very small markdown subset (for emphasis): **加粗**
  html = html.replace(/\*\*([\s\S]+?)\*\*/g, "<b>$1</b>");
  html = html.replace(/\[meta\]([\s\S]*?)\[\/meta\]/g, "<span class='mk meta'>$1</span>");
  html = html.replace(/\[weird\]([\s\S]*?)\[\/weird\]/g, "<span class='mk weird'>$1</span>");
  html = html.replace(/\[note\]([\s\S]*?)\[\/note\]/g, "<span class='mk note'>$1</span>");
  // shake keyword inside meta
  html = html.replace(/<span class='mk meta'>([\s\S]*?)<\/span>/g, (m,inner)=>{
    // shake only once
    const kw = ["确认","这儿","你","谁在"];
    let out = inner;
    for (const k of kw){
      const idx = out.indexOf(k);
      if (idx>=0){
        // 默认轻微抖一次；若外层 entry 是 meta-strong，则会被更强的 metaShake 覆盖
        out = out.slice(0,idx) + "<span class='mk meta-shake shake'>" + k + "</span>" + out.slice(idx+k.length);
        break;
      }
    }
    return "<span class='mk meta'>" + out + "</span>";
  });
  return html;
}

// 去掉渲染标记，只留下可读文本（用于 meta 的 data-text 镜像层）
function stripMarkupTags(s){
  return String(s||"")
    .replace(/\[(\/)?(meta|weird|note)\]/g, "")
    // 与 renderMarkup 对齐：**加粗** 只保留文本
    .replace(/\*\*([\s\S]+?)\*\*/g, "$1");
}

// meta 行：需要 HTML 包装来做关键字抖动/强调，并且保留换行
function transformMetaHTML(t){
  const raw = String(t==null?"":t);
  const hasMeta = /\[meta\]/.test(raw);
  const wrapped = hasMeta ? raw : `[meta]${raw}[/meta]`;
  return renderMarkup(wrapped).replace(/\n/g, "<br>");
}
/** -------- 文本输出队列（保证每条至少停留 0.x 秒） -------- **/
// 文字播放节奏：
// - 单句：不强行等待
// - 多句：默认间隔 0.5s（可在设置中调整）
// - 最低间隔：避免 0ms 连跳导致“卡、抖、刷屏”
const LOG_JITTER_MS    = 120;   // 轻微抖动，避免机械感（仅对“多句分句文本”生效）
let logQueue = [];
let logBusy  = false;

// 播放文字时锁住交互，避免播出过程中重复点击触发新的堆叠
let uiLocked = false;
function setUILocked(locked){
  uiLocked = !!locked;
  const nodes = document.querySelectorAll(
    "#actions button, #locations button, #menuHub button, #menuHub a"
  );
  nodes.forEach(el => {
    // 允许强制放行的控件（如果以后需要）
    if (el && el.dataset && el.dataset.allowDuringPlay === "1") return;
    if ("disabled" in el) el.disabled = uiLocked;
  });
}
// ====== 读感增强：点击继续 / 快进 / 跳过 / 回放 ======
let __logHistory = [];
let __logAwaitTap = false;
let __fastForwardHeld = false;

let __autoPlayTimer = null;
function _clearAutoPlayTimer(){
  if (__autoPlayTimer){ clearTimeout(__autoPlayTimer); __autoPlayTimer = null; }
}

// 自动播放：只在“点击继续”模式下生效；会在等待继续时自动推进。

function _choicesVisible(){
  try{
    if (uiLocked) return false;
    // 任意可点选项出现时：自动播放应暂停，避免“自己往前走”
    const btns = Array.from(document.querySelectorAll("#actions button, #locations button"));
    return btns.some(b=> b && !b.disabled && b.offsetParent !== null);
  }catch(e){ return false; }
}

function _scheduleAutoPlay(){
  _clearAutoPlayTimer();
  try{
    const st = (state && state.settings) ? state.settings : null;
    const mode = (st && st.textMode) || "auto";
    const enabled = !!(st && st.autoPlay);
    if (_choicesVisible()) return;
    if (!enabled) return;
    if (mode !== "tap") return;
    if (!__logAwaitTap) return;
    if (__fastForwardHeld) return;

    // 默认 900ms；可用设置覆盖
    let ms = Number(st.autoPlayMs || 900);
    if (!isFinite(ms)) ms = 900;
    ms = Math.max(250, Math.min(3000, ms));

    __autoPlayTimer = setTimeout(()=>{
      if (!__logAwaitTap) return;
      _tapContinue(true);
    }, ms);
  }catch(e){}
}

function _pushHistory(text, cls){
  try{
    const maxN = Number((state && state.settings && state.settings.historyMax) || 240);
    __logHistory.push({ t: String(text==null?"":text), c: String(cls||""), ts: Date.now() });
    if (__logHistory.length > maxN) __logHistory.splice(0, __logHistory.length - maxN);
  }catch(e){}
}

function _ensureLogUX(){
  if (document.getElementById("logUX")) return;
  const wrap = document.createElement("div");
  wrap.id = "logUX";
  wrap.style.cssText = "position:fixed; right:12px; bottom:12px; z-index:9999; display:flex; gap:8px; align-items:center;";
  wrap.innerHTML = `
    <button id="logUXContinue" data-allow-during-play="1"
      style="display:none; padding:8px 10px; border:1px solid var(--border); background:var(--panel); border-radius:10px; cursor:pointer;">
      继续
    </button>
    <button id="logUXSkip" data-allow-during-play="1"
      style="display:none; padding:8px 10px; border:1px solid var(--border); background:var(--panel); border-radius:10px; cursor:pointer;">
      跳过
    </button>
    <button id="logUXHistory" data-allow-during-play="1"
      style="padding:8px 10px; border:1px solid var(--border); background:var(--panel); border-radius:10px; cursor:pointer;">
      回放
    </button>
  `;
  document.body.appendChild(wrap);

  const btnC = document.getElementById("logUXContinue");
  const btnS = document.getElementById("logUXSkip");
  const btnH = document.getElementById("logUXHistory");

  btnC.onclick = ()=> _tapContinue();
  btnS.onclick = ()=> _skipLogQueue();
  btnH.onclick = ()=> toggleHistory();

  // 历史抽屉
  if (!document.getElementById("historyDrawer")){
    const d = document.createElement("div");
    d.id = "historyDrawer";
    d.style.cssText = "display:none; position:fixed; inset:0; z-index:10000; background:rgba(0,0,0,.35);";
    d.innerHTML = `
      <div style="position:absolute; right:12px; top:12px; bottom:12px; width:min(520px, calc(100vw - 24px));
                  background:var(--panel); border:1px solid var(--border); border-radius:14px; padding:12px; overflow:auto;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:8px;">
          <b>回放</b>
          <button id="historyClose" style="padding:6px 10px; border:1px solid var(--border); background:#fff; border-radius:10px; cursor:pointer;">关闭</button>
        </div>
        <div class="small" style="color:#666; margin-bottom:10px;">这里显示最近的输出记录（不写入存档）。</div>
        <div id="historyBody"></div>
      </div>
    `;
    document.body.appendChild(d);
    document.getElementById("historyClose").onclick = ()=> toggleHistory(false);
    d.addEventListener("click", (e)=>{ if (e.target === d) toggleHistory(false); });
  }

  // 快进：按住空格（或长按鼠标左键）
  document.addEventListener("keydown", (e)=>{
    if (e.code !== "Space") return;
    if (!(state && state.settings && state.settings.fastForward)) return;
    if (__fastForwardHeld) return;
    __fastForwardHeld = true;
    try{ _updateLogUX(); }catch(err){}
    // tap 模式下，按住空格就连续推进
    try{ if (__logAwaitTap) _tapContinue(true); }catch(err){}
  });

  document.addEventListener("keyup", (e)=>{
    if (e.code !== "Space") return;
    __fastForwardHeld = false;
    try{ _updateLogUX(); }catch(err){}
  });

  // 鼠标长按快进（可选：只在队列忙时生效）
  let _mouseHoldTimer = null;
  document.addEventListener("mousedown", (e)=>{
    if (e.button !== 0) return;
    if (!(state && state.settings && state.settings.fastForward)) return;
    if (!(logBusy || logQueue.length)) return;
    _mouseHoldTimer = setTimeout(()=>{
      __fastForwardHeld = true;
      try{ _updateLogUX(); }catch(err){}
      try{ if (__logAwaitTap) _tapContinue(true); }catch(err){}
    }, 320);
  });
  document.addEventListener("mouseup", ()=>{
    if (_mouseHoldTimer){ clearTimeout(_mouseHoldTimer); _mouseHoldTimer=null; }
    if (__fastForwardHeld){
      __fastForwardHeld = false;
      try{ _updateLogUX(); }catch(err){}
    }
  });
  // 键盘快捷键（不抢输入框焦点）
  document.addEventListener("keydown", (e)=>{
    const ae = document.activeElement;
    if (ae && (ae.tagName==="INPUT" || ae.tagName==="TEXTAREA" || ae.isContentEditable)) return;

    // Enter：继续（点击继续模式下等待时），或在队列忙时强制推进
    if (e.code === "Enter"){
      if (__logAwaitTap || logBusy || logQueue.length){
        e.preventDefault();
        try{ _tapContinue(); }catch(err){}
      }
      return;
    }

    // Esc：关闭回放/抽屉
    if (e.code === "Escape"){
      const hd = document.getElementById("historyDrawer");
      if (hd && hd.style.display !== "none"){
        e.preventDefault();
        try{ toggleHistory(false); }catch(err){}
        return;
      }
      try{
        if (drawer && drawer.style.display !== "none"){
          e.preventDefault();
          closeDrawer();
          return;
        }
      }catch(err){}
      return;
    }

    // 回放打开时：↑↓滚动
    if (e.code === "ArrowUp" || e.code === "ArrowDown"){
      const hd = document.getElementById("historyDrawer");
      if (!hd || hd.style.display === "none") return;
      const body = document.getElementById("historyBody");
      if (!body) return;
      e.preventDefault();
      body.scrollTop += (e.code === "ArrowUp" ? -120 : 120);
      return;
    }
  });

}

function _updateLogUX(){
  _ensureLogUX();
  const btnC = document.getElementById("logUXContinue");
  const btnS = document.getElementById("logUXSkip");
  const mode = (state && state.settings && state.settings.textMode) || "auto";

  // 跳过：只要还有队列就显示
  const hasQueue = (logQueue && logQueue.length>0) || !!__logAwaitTap || !!logBusy;
  btnS.style.display = hasQueue ? "inline-block" : "none";

  // 继续：tap 模式且等待推进时显示
  btnC.style.display = (mode === "tap" && __logAwaitTap) ? "inline-block" : "none";
}

function _tapContinue(forceAuto=false){
  _clearAutoPlayTimer();
  // forceAuto=true：快进按住时，直接用 0ms 连续推进
  __logAwaitTap = false;
  try{ _updateLogUX(); }catch(e){}
  if (!logBusy && logQueue.length===0){ setUILocked(false); return; }
  // 继续推进
  if (forceAuto || __fastForwardHeld){
    setTimeout(_drainLogQueue, 0);
  } else {
    _drainLogQueue();
  }
}

function _skipLogQueue(){
  _clearAutoPlayTimer();
  // 立刻吐完剩余队列
  try{
    __logAwaitTap = false;
    while(logQueue.length){
      const { text, cls } = logQueue.shift();
      _appendLogLine(text, cls);
    }
  }catch(e){}
  logBusy = false;
  setUILocked(false);
  try{ _updateLogUX(); }catch(e){}
}

function toggleHistory(force){
  _ensureLogUX();
  const d = document.getElementById("historyDrawer");
  const body = document.getElementById("historyBody");
  const show = (typeof force === "boolean") ? force : (d.style.display === "none");
  if (!show){ d.style.display="none"; return; }
  // 渲染
  const items = __logHistory.slice().reverse();
  body.innerHTML = items.map(it=>{
    const safe = escapeHtml(String(it.t||""));
    const cls = _normalizeCls(it.c||"");
    const isMeta = cls && cls.includes("meta");
    const tag = isMeta ? "<span style='color:#999;'>[meta]</span> " : "";
    return `<div style="padding:6px 0; border-bottom:1px solid rgba(0,0,0,.06);">${tag}${safe}</div>`;
  }).join("") || "<div class='small' style='color:#666;'>还没有记录。</div>";
  d.style.display="block";
}

let lastLogStamp = { text: "", ts: 0 };
let recentLogs = []; // {text, ts}

function _normLogText(t){
  return String(t||"").replace(/\s+/g," ").trim();
}

// 轻/中/强 meta 自动识别（包含 meta 文本库 & 关键词）
const META_LINE_SET = (() => {
  const s = new Set();
  if (typeof META_TEXTS === "undefined") return s;
  for (const blk of META_TEXTS){
    const raw = String(blk || "");
    const lines = raw.split(/\r?\n/);
    for (const line of lines){
      const parts = (typeof splitSentences === "function") ? splitSentences(line) : [line];
      for (const p of parts){
        const n = _normLogText(p);
        if (n) s.add(n);
      }
    }
  }
  return s;
})();

function _detectMetaLevel(line){
  const t = String(line || "");
  // 显式 meta 标记：认为至少是“中”等级（用于保证特效稳定）
  if (/\[meta\]/.test(t)) return 2;
  const n = _normLogText(t);
  if (META_LINE_SET.has(n)) return 1;

  // 强：明显系统/终端/存取类
  if (/(确认|读取|写入|保存|同步|系统|参数|权限|通道|校验|记录|缓存|回滚|队列|接口|版本|协议|终端|日志)/.test(t)) return 3;

  // 中：提示/状态/输入输出类
  if (/(加载|连接|状态|输入|输出|选项|指令|执行|响应|错误|警告|重试|监听|权限|窗口|菜单)/.test(t)) return 2;

  // 轻：自觉/被注视/光标提示类
  if (/(你在|你知道|有人在看|像是|光标|提示|屏幕)/.test(t)) return 1;

  return 0;
}
function _metaCls(level){
  if (level >= 3) return "meta meta-strong";
  if (level === 2) return "meta meta-mid";
  if (level === 1) return "meta meta-lite";
  return "";
}

// 将 meta 强度类合并进已有 cls（保留 fade/sub 等其他类）
function _mergeMetaCls(baseCls, metaCls){
  const base = String(baseCls||"").trim();
  const add  = String(metaCls||"").trim();
  if (!add) return base;
  const set = new Set(base.split(/\s+/).filter(Boolean));
  // 清掉旧的 meta 强度，避免叠加
  ["meta-lite","meta-mid","meta-strong","meta"].forEach(c=>set.delete(c));
  add.split(/\s+/).forEach(c=>{ if (c) set.add(c); });
  return Array.from(set).join(" ").trim();
}

function _applyMetaToCls(baseCls, level){
  const c = _normalizeCls(baseCls);
  if (!level || level <= 0) return c;
  return _mergeMetaCls(c, _metaCls(level));
}
function _normalizeCls(cls){
  if (!cls) return "";
  if (cls === "meta") return "meta meta-mid";
  return cls;
}


// Compatibility helper: some call sites use normText()
function normText(t){
  return _normLogText(t);
}


// 文本分句之间不再额外停顿（保留接口以兼容旧代码）
function getUserLogGap(){ return 0; }
function getUserLogGapMs(){ return 0; }

// 将一段文本切成句子/行。只有切出来超过 1 段才视为“多句话”。
// 规则：按换行、以及中文/英文句末标点拆分，并保留标点。
function splitForTimedDisplay(text){
  if (!text) return [];
  // 为了不把 [meta]...[/meta] 这类标记文本拆成两段（导致界面显示出 "[/meta]"）
  // 先把整段 tag block 临时替换成占位符，再进行分句，最后还原。
  const blocks = [];
  // 兼容部分旧文本/模板里已经包含 <br> 的情况（否则不会被当作换行分句）
  const raw = String(text)
    .replace(/\r/g, '')
    .replace(/<br\s*\/?>/gi, "\n");
  const s = raw.replace(/\[(meta|weird|note)\][\s\S]*?\[\/\1\]/g, (m)=>{
    const id = blocks.length;
    blocks.push(m);
    return `\u0000TAG${id}\u0000`;
  });

  const out = [];
  let buf = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\n') {
      const seg = buf.trim();
      if (seg) out.push(seg);
      buf = '';
      continue;
    }
    buf += ch;
    // 句末标点：中文句号/叹号/问号 + 分号；以及英文 ! ?
    if ('。！？!?；;'.includes(ch)) {
      const seg = buf.trim();
      if (seg) out.push(seg);
      buf = '';
      continue;
    }
    // 省略号：在段尾/换行前时也可视作停顿
    if (ch === '…') {
      const nxt = s[i+1];
      if (!nxt || nxt === '\n') {
        const seg = buf.trim();
        if (seg) out.push(seg);
        buf = '';
        continue;
      }
    }
    // 英文句点：只在后面是空白/换行/结尾时拆分，避免把数字/缩写拆碎
    if (ch === '.') {
      const nxt = s[i+1];
      if (!nxt || nxt === '\n' || /\s/.test(nxt)) {
        const seg = buf.trim();
        if (seg) out.push(seg);
        buf = '';
        continue;
      }
    }
  }
  const tail = buf.trim();
  if (tail) out.push(tail);

  // 还原占位符
  if (blocks.length) {
    for (let i = 0; i < out.length; i++) {
      out[i] = out[i].replace(/\u0000TAG(\d+)\u0000/g, (_,n)=> blocks[Number(n)] || "");
    }
  }
    // 合并因分句产生的“闭合引号/括号”碎片（避免出现单独一行的 ” ）
  const merged = [];
  const closerRe = /^[”’」』》】）)\]"']+$/;
  for (let i = 0; i < out.length; i++){
    const seg = String(out[i]||"").trim();
    if (!seg) continue;
    if (merged.length && closerRe.test(seg)){
      merged[merged.length-1] += seg;
    } else {
      merged.push(seg);
    }
  }
  return merged;
}

function _appendLogLine(text, cls = "") {
  const logEl = document.getElementById('log');
  if (!logEl) return;
  try{ _ensureLogUX(); }catch(e){}
  try{ _pushHistory(text, cls); }catch(e){}
  try{ if (state && state.settings && state.settings.focusLog) { logEl.innerHTML = ""; } }catch(e){}
  const autoScroll = (logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight) < 40;
  const entry = document.createElement('div');

  const normCls = _normalizeCls(cls);
  entry.className = 'entry' + (normCls ? (' ' + normCls) : '');

  const t = (text == null ? "" : String(text));

  const isMeta = normCls && normCls.includes('meta');
  if (isMeta) {
    // 伪元素镜像层用纯文本（避免把 [meta] 标签也镜像出来）
    entry.setAttribute('data-text', stripMarkupTags(t));
    try {
      entry.innerHTML = transformMetaHTML(t);
    } catch (e) {
      entry.textContent = stripMarkupTags(t);
    }
  } else {
    // 普通日志也支持 [meta]/[weird]/[note] 这类标记（避免偶发显示“原标签”）
    try {
      entry.innerHTML = renderMarkup(t).replace(/\n/g, "<br>");
    } catch (e) {
      entry.textContent = t;
    }
  }

  // 梦的图鉴：把 meta 文本作为“可收藏的梦句”记录下来（轻量去重）
  if (isMeta) {
    try { recordDreamLine(stripMarkupTags(t)); } catch (e) {}
  }

  logEl.appendChild(entry);
  if (autoScroll) logEl.scrollTop = logEl.scrollHeight;
}


function _drainLogQueue() {
  if (logQueue.length === 0) {
    logBusy = false;
    setUILocked(false);
    try{ __logAwaitTap = false; _clearAutoPlayTimer(); _updateLogUX(); }catch(e){}
    return;
  }
  if (!logBusy) setUILocked(true);
  logBusy = true;

  const { text, cls, delayAfter } = logQueue.shift();
  _appendLogLine(text, cls);

  // 如果刚好是最后一条，立刻收尾
  if (logQueue.length === 0) {
    logBusy = false;
    setUILocked(false);
    try{ __logAwaitTap = false; _clearAutoPlayTimer(); _updateLogUX(); }catch(e){}
    return;
  }

  // 输出节奏：
  // - 分句产生的 delayAfter 优先
  // - 若开启“逐条慢放”，即便是单句/连续 log 也会稍停一下（meta 更短）
  let delay = (typeof delayAfter === 'number') ? delayAfter : 0;
  try{
    const st = (state && state.settings) ? state.settings : null;
    const slow = !!(st && st.linePause);
    if (slow && (!delay || delay <= 0)){
      const norm = _normalizeCls(cls);
      const isMeta = !!(norm && norm.includes('meta'));
      const base = Number(st.linePauseMs||420);
      const metaBase = Number(st.linePauseMetaMs||120);
      delay = isMeta ? metaBase : base;
    }
  }catch(e){}
  // 快进：按住空格/长按鼠标时，忽略延迟
  if (__fastForwardHeld) delay = 0;

  const mode = (state && state.settings && state.settings.textMode) || "auto";
  if (mode === "tap" && !__fastForwardHeld) {
    // 点击继续：停在这里，等待玩家推进
    __logAwaitTap = true;
    try{ _updateLogUX(); }catch(e){}
    try{ _scheduleAutoPlay(); }catch(e){}
    return;
  }

  __logAwaitTap = false;
  try{ _updateLogUX(); }catch(e){}
  setTimeout(_drainLogQueue, Math.max(0, delay));
}

/** 
 * 统一输出接口：短、完整、落在动作上。
 * - 不再用 meta 文案顶掉当前文本；改为“额外插一条”。
 * - 防止短时间内重复刷屏。
 */
function log(t, cls = "") {
  if (t === undefined || t === null) return;

  const now = Date.now();
  const raw = String(t).replace(/\r/g, "");
  const key = _normLogText(raw);
  if (!key) return;

  // 900ms 内同一句不重复；2.5s 内同一句不再入队（防止刷屏）
  if (key === lastLogStamp.text && (now - lastLogStamp.ts) < 900) return;

  recentLogs = recentLogs.filter(x => x && (now - x.ts) < 2500);
  if (recentLogs.some(x => x && x.text === key)) return;

  lastLogStamp = { text: key, ts: now };
  recentLogs.push({ text: key, ts: now });
  if (recentLogs.length > 12) recentLogs.shift();

  // 先排入主文本：多句话会分句显示（不再额外停顿）。
  const parts = splitForTimedDisplay(raw);
  if (parts.length <= 1) {
    const part = raw.trim();
    const _lvl = _detectMetaLevel(part);
    const _c = _applyMetaToCls(cls, _lvl);
    logQueue.push({ text: part, cls: _c, delayAfter: 0 });
  } else {
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const _lvl = _detectMetaLevel(part);
      const _c = _applyMetaToCls(cls, _lvl);
      // 多句：句与句之间稍停一下，避免“一下跳出很多句子”
      const dly = (i < parts.length - 1) ? 850 : 0;
      logQueue.push({ text: part, cls: _c, delayAfter: dly });
    }
  }
  // v8：取消“每条日志后随机插入 meta”的机制。
  // Meta 只在：章节切换 / 梦境错位 / 关键抉择 / 极少数停下时出现（并受设置控制）。

  if (!logBusy) _drainLogQueue();
}

// ====== Footer actions：自动收纳 + 分类抽屉（解决“按钮太多看不清”） ======
let _actionItems = [];
const ACTION_FOOTER_MAX = 8; // footer 最多显示多少个（含“更多”）

function _actionGroup(label){
  const t = String(label||"").trim();

  // 系统/面板
  if (/(菜单|提示|帮助|图鉴|成就|存档|读档|设置|随身|背包|翻随身|记录|任务)/.test(t)) return "系统";

  // 移动/过渡
  if (/^(去|回到|回去|返回|离开|走一段|继续|穿过|进入|出发|上车|下车|回到)/.test(t) || /回到/.test(t) || /^去/.test(t)) return "移动";

  // 生存/休息/吃喝
  if (/(钓鱼|捞一捞|捞|生火|做饭|烹饪|吃|喝|休息|睡|站一会|站一会儿|坐十秒|坐|修复|白线)/.test(t)) return "生存";

  // 章节机制（更“像在玩一章”）
  if (/(呼气|呼吸|显影|摘词|塞|标牌门|敲|扫描|回声|翻转|重力|漂|面具|检票|剪掉|十秒|裂|快照|调到|借词|归档|修表|灯塔|白噪)/.test(t)) return "章节";

  // 互动/交易/NPC
  if (/(问|找|聊|看|听|给|递|借|买|卖|逛|炫耀|交换|请|打招呼)/.test(t)) return "互动";

  return "其他";
}

function clearActions() {
  _actionItems = [];
  actions.innerHTML = "";
}

function _renderFooterActions(){
  actions.innerHTML = "";
  if (!_actionItems.length) return;

  const needMore = _actionItems.length > ACTION_FOOTER_MAX;
  const maxShow = needMore ? (ACTION_FOOTER_MAX - 1) : ACTION_FOOTER_MAX;

  const chosen = [];
  const add = (i)=>{
    if (i == null) return;
    if (chosen.length >= maxShow) return;
    if (chosen.includes(i)) return;
    chosen.push(i);
  };

  // 1) primary 优先
  _actionItems.forEach((it,i)=>{ if ((it.cls||"").includes("primary")) add(i); });
  // 2) 移动
  _actionItems.forEach((it,i)=>{ if (_actionGroup(it.label)==="移动") add(i); });
  // 3) 章节机制
  _actionItems.forEach((it,i)=>{ if (_actionGroup(it.label)==="章节") add(i); });
  // 4) 确保菜单/提示可见
  _actionItems.forEach((it,i)=>{ if (it.label==="菜单" || it.label==="提示") add(i); });
  // 5) 余量用原顺序补齐
  for (let i=0; i<_actionItems.length && chosen.length<maxShow; i++) add(i);

  chosen.sort((a,b)=>a-b);

  function makeBtn(it){
    const b = document.createElement("button");
    b.textContent = it.label;
    if (uiLocked) b.disabled = true;
    b.onclick = () => {
      if (uiLocked) return;
      it.fn();
    };
    if (it.cls){
      String(it.cls).split(/\s+/).filter(Boolean).forEach(c=>b.classList.add(c));
    }
    actions.appendChild(b);
  }

  chosen.forEach(i=>makeBtn(_actionItems[i]));

  if (needMore){
    const hidden = Math.max(0, _actionItems.length - chosen.length);
    const b = document.createElement("button");
    b.textContent = hidden ? `更多（${hidden}）` : "更多";
    b.classList.add("sub");
    if (uiLocked) b.disabled = true;
    b.onclick = () => {
      if (uiLocked) return;
      openActionsDrawer();
    };
    actions.appendChild(b);
  }
}

// 兼容旧脚本：早期版本使用 out() 输出文本。
// 如果某些分支/旧存档逻辑里还残留 out(...) 调用，这里把它映射到 log(...)。
// （避免出现 "ReferenceError: out is not defined"）
function out(t, cls = ""){
  return log(t, cls);
  try{ if (state && state.settings && state.settings.autoPlay) _clearAutoPlayTimer(); }catch(e){}

}

function openActionsDrawer(){
  // 分组
  const groups = {};
  _actionItems.forEach((it, idx)=>{
    const g = _actionGroup(it.label);
    (groups[g] = groups[g] || []).push({ idx, it });
  });

  const order = ["移动","章节","互动","生存","系统","其他"];

  let html = `<div class="drawerTitle">操作分类</div>`;
  html += `<div class="small"><p style="margin:6px 0;">按钮太多时，会自动收进这里。点击即可执行。</p></div>`;

  order.forEach(g=>{
    const list = groups[g];
    if (!list || !list.length) return;
    html += `<div style="margin-top:10px; font-weight:700; opacity:.8;">${escHtml(g)}</div>`;
    html += `<div class="actionsRow" style="margin-top:6px;">`;
    list.forEach(({idx,it})=>{
      const extra = it.cls ? (" " + escHtml(it.cls)) : "";
      html += `<button class="${extra.trim()}" onclick="runActionFromDrawer(${idx})">${escHtml(it.label)}</button>`;
    });
    html += `</div>`;
  });

  html += `<div class="actionsRow" style="margin-top:12px;">`;
  html += `<button class="primary" onclick="closeDrawer()">关闭</button>`;
  html += `</div>`;
  openDrawer(html);
}

// 供抽屉里的按钮调用
window.runActionFromDrawer = function(i){
  try{ closeDrawer(); }catch(e){}
  const idx = Number(i);
  if (!Number.isFinite(idx)) return;
  const it = _actionItems[idx];
  if (!it) return;
  if (uiLocked) return;
  it.fn();
};
function clearLog(){
  logQueue = [];
  logBusy = false;
  setUILocked(false);
  lastLogStamp = { text: "", ts: 0 };
  logBox.innerHTML = "";
}

function btn(label, fn, cls = "") {
  _actionItems.push({ label, fn, cls });
  _renderFooterActions();
}

// ------------------------------
// Player profile helpers (tone / gender / look)
// ------------------------------
function getPlayerProfile(){
  state.profile = state.profile || { tone:"soft", gender:"unsaid", look:"" };
  if (!state.profile.tone) state.profile.tone = "soft";
  if (!state.profile.gender) state.profile.gender = "unsaid";
  if (typeof state.profile.look !== "string") state.profile.look = "";
  return state.profile;
}
function playerToneKey(){
  const p = getPlayerProfile();
  const t = p.tone || "soft";
  return (t==="tease" || t==="silent" || t==="soft") ? t : "soft";
}
function toneLabel(k){
  return ({ soft:"轻声", tease:"打趣", silent:"沉默" }[k] || "轻声");
}
function toneOrder(){
  const def = playerToneKey();
  const all = ["soft","tease","silent"];
  return [def, ...all.filter(x=>x!==def)];
}
function logPlayerTone(tone, line){
  if (!line) line = "";
  if (tone==="silent"){
    log(line || "……", "fade");
    return;
  }
  if (tone==="soft"){
    log(`你轻声：「${line}」`, "fade");
    return;
  }
  // tease
  log(`你：「${line}」`, "fade");
}
function addToneChoices(map, backFn, backLabel){
  // map: { soft:{ line:"", run:()=>{} }, tease:{...}, silent:{...} }
  const order = toneOrder();
  order.forEach((t, idx)=>{
    const it = map[t];
    if (!it) return;
    const label = `${toneLabel(t)}：「${it.line || ""}」`;
    btn(label, ()=>{
      clearActions();
      try{ it.run && it.run(); }catch(e){ console.warn(e); }
    }, idx===0 ? "primary" : "sub");
  });
  if (backFn){
    btn(backLabel || "返回", backFn, "sub");
  }
}


function safeText(s){ return (s||"").replace(/[<>&]/g, c=>({ "<":"&lt;", ">":"&gt;", "&":"&amp;" }[c])); }

function showHelp(fromIntro){
  const lines = [
    "你可以做任何事：看风景、闲逛，也可以什么都不做。",
    "去哪里：路上 / 水边 / 集市 / 小馆 / 灯塔值班室 / 机器声那边。",
    "安全屋（灯塔值班室）：坐一会儿、写日记、看留言板；每天还能登记打卡领贴纸（都不推进剧情）。",
    "日记/速写本：每天有一句『提示句』（物件/情绪/动作），不强制。",
    "贴纸/碎片：碎片可换称号或留言权限，不影响主线。",
    "随身：可以分类查看；食材可做饭；鱼和杂物可以卖；有些东西也能当作礼物。",
    "钓鱼：盯住条，停在绿色更容易成功；贵的鱼更难。",
    "做饭：野外更粗糙，后厨更稳定；你会越来越熟练（但不会显得很『游戏』）。",
    "NPC：多聊几次，他们会记住你；熟悉到一定程度会给一点小权限/小东西。",
    "Meta：更像世界的耳语。若不适，设置里可选『减少动效』或调低频率。"
  ];
  let html = `<div class="drawerTitle">玩法说明</div>`;
  html += `<div class="small">${lines.map(x=>`<p style="margin:6px 0;">${x}</p>`).join("")}</div>`;
  html += `<div class="actionsRow" style="margin-top:10px;">`;
  if (fromIntro){
    html += `<button class="btn primary" onclick="introFinish()">我知道了</button>`;
    html += `<button class="btn sub" onclick="introSkipToGame()">跳过</button>`;
  } else {
    html += `<button class="btn primary" onclick="closeDrawer()">关闭</button>`;
  }
  html += `</div>`;
  openDrawer(html);
}

function introName(){
  const cur = state.playerName || "";
  let html = `<div class="drawerTitle">你要怎么称呼自己？</div>`;
  html += `<div class="small"><p style="margin:6px 0;">你可以跳过。也可以随便写一个。</p></div>`;
  html += `<div style="margin-top:8px;"><input id="nameInput" class="nameInput" maxlength="12" placeholder="无名" value="${safeText(cur)}"/></div>`;
  html += `<div class="actionsRow" style="margin-top:12px;">`;
  html += `<button class="btn primary" onclick="introSetName()">继续</button>`;
  html += `<button class="btn sub" onclick="introSkipName()">跳过</button>`;
  html += `</div>`;
  openDrawer(html);
  setTimeout(()=>{
    const el=document.getElementById("nameInput");
    if (el) el.focus();
  }, 30);
}

function introSetName(){
  const el = document.getElementById("nameInput");
  const v = (el && el.value) ? el.value.trim() : "";
  state.playerName = v ? v : "无名";
  state.flags = state.flags || {};
  state.flags.nameSet = true;
  save();
  introStory(0);
}

function introSkipName(){
  if (!state.playerName) state.playerName = "无名";
  state.flags = state.flags || {};
  state.flags.nameSet = true;
  save();
  introStory(0);
}

const INTRO_STEPS = [
  "这本该是一次很普通的旅行。",
  "你只是想去海边。",
  "后来你走偏了。走偏的时候，你没发现。",
  "你停在一个没有名字的地方。口袋里多了一张湿纸。",
  "没人解释发生了什么。你也没问。",
  "你开始徒步。鞋底潮。喉咙干。",
  "这里的光慢半拍。你也慢半拍。",
  "你随时可以停下来。只是你还在走。"
];

function introStory(i){
  state.flags = state.flags || {};
  state.flags.introStep = i;
  save();

  const t = INTRO_STEPS[i] || "";
  let html = `<div class="drawerTitle">开始</div>`;
  html += `<div class="introCard"><p>${t}</p></div>`;
  html += `<div class="actionsRow" style="margin-top:12px;">`;
  if (i < INTRO_STEPS.length-1){
    html += `<button class="btn primary" onclick="introStory(${i+1})">继续</button>`;
    html += `<button class="btn sub" onclick="showHelp(true)">跳到玩法</button>`;
  } else {
    html += `<button class="btn primary" onclick="showHelp(true)">继续</button>`;
    html += `<button class="btn sub" onclick="introSkipToGame()">跳过</button>`;
  }
  html += `</div>`;
  openDrawer(html);
}

function introSkipToGame(){
  state.flags = state.flags || {};
  state.flags.introDone = true;
  save();
  closeDrawer();
  main();
}

function introFinish(){
  state.flags = state.flags || {};
  state.flags.introDone = true;
  save();
  closeDrawer();
  // one-time gentle hint
  if (!state.flags.firstHintDone){
    state.flags.firstHintDone = true;
    save();
    log("你随身带着一本记事本。", "fade");
    log("如果你忘了自己做过什么，翻一翻就好。", "fade");
  }
  main();
}

function startIntroIfNeeded(){
  state.flags = state.flags || {};
  if (!state.flags.introDone){
    // ensure we don't stack drawers
    introName();
    return true;
  }
  return false;
}



function openMenuHub(){
  ensureDreamState();
  try{ ensureFlightState(); }catch(e){}

  const inDream = !!(state.flags && state.flags.inDream);
  const sleepLabel = inDream ? "醒来" : "闭眼";

  const hasPass = (typeof invCount==="function") ? (invCount("作者签名通行证")>0) : false;
  const hasCoupon = (typeof invCount==="function") ? (invCount("航路改签券")>0) : false;
  const hasBlackBox = (typeof invCount==="function") ? (invCount("黑匣子")>0) : false;

  let html = `<div class="drawerTitle">菜单</div>`;
  html += `<div class="card" style="margin:8px 0 10px;">
    <div class="small" style="color:#666;">位置：${escapeHTML(placeName[state.here] || state.here)}</div>
    <div class="small" style="color:#666;">时间：${escapeHTML(formatGameClock())}</div>`;

  try{
    if (window.Journey && typeof window.Journey.summary === "function"){
      html += `<div class="small" style="color:#666;">${escapeHTML(window.Journey.summary())}</div>`;
    }
  }catch(e){}

  try{
    const fc = (typeof flightFragCount === "function") ? flightFragCount() : 0;
    if (fc > 0) html += `<div class="small" style="color:#666;">广播碎片：${fc}</div>`;
  }catch(e){}

  html += `</div>`;

  html += `<div class="small" style="margin:6px 0;color:#666;">记录</div>`;
  html += `<div class="menuGrid">`;
  html += `<button class="btn sub" onclick="showDiary();">日记</button>`;
  html += `<button class="btn sub" onclick="showBulletinBoard();">留言板</button>`;
  html += `<button class="btn sub" onclick="showNotebook();">备忘</button>`;
  html += `<button class="btn sub" onclick="showTaskBoard();">任务板</button>`;
  html += `<button class="btn sub" onclick="showJourney();">旅程</button>`;
  html += `</div>`;

  html += `<div class="small" style="margin:10px 0 6px;color:#666;">查看</div>`;
  html += `<div class="menuGrid">`;
  html += `<button class="btn sub" onclick="showBag();">随身</button>`;
  html += `<button class="btn sub" onclick="showStatus();">状态</button>`;
  html += `<button class="btn sub" onclick="showNPCCodex();">NPC图鉴</button>`;
  html += `<button class="btn sub" onclick="showCodex();">梦图鉴</button>`;
  html += `<button class="btn sub" onclick="showAchievements();">成就</button>`;
  if (hasBlackBox) html += `<button class="btn sub" onclick="showBlackBox();">黑匣子</button>`;
  html += `</div>`;

  html += `<div class="small" style="margin:10px 0 6px;color:#666;">行动</div>`;
  html += `<div class="menuGrid">`;
  html += `<button class="btn primary" onclick="openSleepDrawer();">${sleepLabel}</button>`;
  html += `<button class="btn sub" onclick="(window.showObjectiveDrawer?window.showObjectiveDrawer():showHintDrawer());">方向</button>`;
  html += `<button class="btn ghost" onclick="openBreathDrawer();">传送</button>`;
  html += `<button class="btn ghost" onclick="openTerminal();">联系终端</button>`;
  if (hasPass || hasCoupon) html += `<button class="btn ghost" onclick="openRerouteDrawer();">改签</button>`;
  html += `</div>`;

  html += `<div class="small" style="margin:10px 0 6px;color:#666;">系统</div>`;
  html += `<div class="menuRow">`;
  html += `<button class="btn sub" onclick="showSettings();">设置</button>`;
  html += `<button class="btn sub" onclick="showHelp(false);">帮助</button>`;
  html += `<button class="btn sub" onclick="archiveMenu()">归档</button>`;
  html += `<button class="btn sub" onclick="closeDrawer()">关闭</button>`;
  html += `</div>`;

  openDrawer(html);
}



// ====== 改签（作者签名通行证 / 改签券） ======
function openRerouteDrawer(){
  try{ ensureDreamState(); }catch(e){}
  const hasPass = (typeof invCount==="function") ? (invCount("作者签名通行证")>0) : false;
  const coupons = (typeof invCount==="function") ? invCount("航路改签券") : 0;

  state.meta = state.meta || {};
  state.meta.author = state.meta.author || {};
  const a = state.meta.author;
  const today = (typeof dayKey === "function") ? dayKey() : "";
  const freeOK = hasPass && a.passRerouteDay !== today;

  let html = `<div class="drawerTitle">改签</div>`;
  if (freeOK){
    html += `<p class="small">你今天还有一次免费的改签。</p>`;
  } else if (coupons > 0){
    html += `<p class="small">你手里有改签券：${coupons}。</p>`;
  } else {
    html += `<p class="small">你现在没有可用的改签。</p>`;
  }

  html += `<div class="menuGrid">`;
  for (let ch=0; ch<=7; ch++){
    html += `<button class="btn ${ (freeOK || coupons>0) ? 'sub' : 'ghost' }" onclick="rerouteToChapter(${ch});">第${ch}章 · 去路上</button>`;
  }
  html += `</div>`;

  html += `<div class="menuRow">`+
    `<button class="btn sub" onclick="openMenuHub();">返回</button>`+
    `<button class="btn sub" onclick="closeDrawer();">关闭</button>`+
  `</div>`;

  openDrawer(html);
}

function rerouteToChapter(ch){
  try{ ensureDreamState(); }catch(e){}
  const hasPass = (typeof invCount==="function") ? (invCount("作者签名通行证")>0) : false;
  const coupons = (typeof invCount==="function") ? invCount("航路改签券") : 0;

  state.meta = state.meta || {};
  state.meta.author = state.meta.author || {};
  const a = state.meta.author;
  const today = (typeof dayKey === "function") ? dayKey() : "";
  const freeOK = hasPass && a.passRerouteDay !== today;

  if (!freeOK){
    if (coupons <= 0){
      toast("你没有可用的改签。");
      return;
    }
    loseItem("航路改签券", 1);
  } else {
    a.passRerouteDay = today;
  }

  save();
  try{ closeDrawer(); }catch(e){}
  if (typeof window.enterChapter === "function"){
    window.enterChapter(Number(ch));
  } else {
    toast("入口还没就绪。");
    main();
  }
}

// ====== 黑匣子（进度/结局回放） ======
function showBlackBox(){
  ensureCompletionTrack();
  const p = getTrueEndingProgress();

  const NAME = {
    board: "证据还在",
    stay: "留在梦里",
    loop: "二次醒来"
  };

  const ends = Object.keys(state.meta.endingsSeen||{}).filter(k=>state.meta.endingsSeen[k] && NAME[k]);

  let html = `<div class="drawerTitle">黑匣子</div>`;
  html += `<p class="small">它不解释发生了什么。它只记录你走过了什么。</p>`;
  html += `<div class="card" style="margin:10px 0; padding:12px;">`;
  html += `<div><b>完成度</b></div>`;
  html += `<div class="small" style="color:#666; margin-top:6px;">NPC：${p.npcSeen}/${p.npcTotal} · 地图：${p.mapSeen}/${p.mapTotal}</div>`;
  html += `</div>`;

  html += `<div class="card" style="margin:10px 0; padding:12px;">`;
  html += `<div><b>结局记录</b> <span class="small" style="color:#666;">(3)</span></div>`;
  if (!ends.length){
    html += `<p class="small" style="color:#666; margin-top:8px;">你还没有把任何结局写进黑匣子。</p>`;
  } else {
    const text = ends.map(k=>NAME[k]||k).join(" · ");
    html += `<p class="small" style="color:#666; margin-top:8px;">${escapeHTML(text)}</p>`;
  }
  html += `</div>`;

  html += `<div class="menuRow">`+
    `<button class="btn sub" onclick="openMenuHub();">返回</button>`+
    `<button class="btn sub" onclick="closeDrawer();">关闭</button>`+
  `</div>`;

  openDrawer(html);
}


// ====== 梦中机制：闭眼进入 / 醒来离开 ======
function ensureDreamState(){
  state.flags = state.flags || {};
  if (typeof state.flags.inDream !== "boolean") state.flags.inDream = false;
  if (!("beforeDreamHere" in state.flags)) state.flags.beforeDreamHere = null;
}

// ====== 路线回忆（主线轻量补全） ======
function ensureFlightState(){
  state.meta = state.meta || {};
  const f = state.meta.flight = state.meta.flight || {};
  f.frags = f.frags || {};
  if (!Array.isArray(f.order)) f.order = [];
  if (typeof f.heard !== 'number') f.heard = 0;
  if (typeof f.lastHeardMin !== 'number') f.lastHeardMin = -999999;
  f.flags = f.flags || {};
  return f;
}

function flightFragCount(){
  const f = ensureFlightState();
  return Object.keys(f.frags||{}).length;
}

function hasFlightFrag(id){
  const f = ensureFlightState();
  return !!(f.frags && f.frags[id]);
}

function flightMaybeUnlockGate(){
  // 门口的解锁改为：最后一关睡觉后才出现。
  // 这里仅记录“碎片足够”这一事实（如果你想用它做别的提示）。
  try{
    ensureFlightState();
    state.meta = state.meta || {};
    state.meta.flight = state.meta.flight || { frags:{}, flags:{} };
    state.meta.flight.flags = state.meta.flight.flags || {};
    if (flightFragCount() >= 4) state.meta.flight.flags.gateReady = true;
  }catch(e){}
}


const FLIGHT_BROADCAST_POOL = {
  base: [
    '你听见一段广播，断断续续。',
    '有电流声从很远处过来。',
    '一声『叮』。然后是安静。'
  ],
  sleep: [
    '你听见气流擦过机身。',
    '广播说了一个路线号，你没记住。',
    '『因天气原因……』后半句被吞掉。'
  ],
  blink: [
    '安全带提示灯亮了一下，又灭了。',
    '『叮』的一声，提醒你别乱想。',
    '有人推着小车过去，轮子压过地毯。'
  ],
  dream: [
    '你在梦里听见同样的广播。',
    '座椅前的屏幕黑了一秒。',
    '有人低声说：『到了吗？』'
  ],
  gate: [
    '广播又响了一次。你只听清两个词：偏航、备降。',
    '广播说：『因强对流，航路调整。』',
    '你听见广播最后一句：『请保持冷静。』'
  ]
};

function pickFlightBroadcast(kind){
  ensureFlightState();
  const n = flightFragCount();
  let pool = [];
  if (kind && FLIGHT_BROADCAST_POOL[kind]) pool = FLIGHT_BROADCAST_POOL[kind].slice();
  else pool = FLIGHT_BROADCAST_POOL.base.slice();

  if (n >= 1) pool = pool.concat([
    '广播里出现『偏航』两个字。',
    '你记得自己原本要去海边。'
  ]);
  if (n >= 2) pool = pool.concat([
    '有人说『备降』。你听得很清楚。',
    '你听见地图被翻动的声音。'
  ]);
  if (n >= 3) pool = pool.concat([
    '广播里提到『强对流』，语气很抱歉。',
    '你听见轮子收起的声音。'
  ]);
  if (n >= 4) pool = pool.concat([
    '广播最后变成一段很轻的白噪音。',
    '[meta]你不确定这是梦，还是回忆。[/meta]'
  ]);

  return pool.length ? rand(pool) : '你听见一段广播。';
}

function hearFlightBroadcast(kind, force){
  if (uiLocked) return;
  ensureFlightState();
  try{ ensureGameClock(); }catch(e){}

  const f = ensureFlightState();
  const nowMin = (state.meta && state.meta.gameClock && typeof state.meta.gameClock.minutes==='number') ? state.meta.gameClock.minutes : 0;
  const cd = 12;
  if (!force && (nowMin - (f.lastHeardMin||-999999) < cd)) return;
  if (!force && !chance(0.45)) return;

  f.lastHeardMin = nowMin;
  f.heard = (f.heard||0) + 1;
  log(pickFlightBroadcast(kind || 'base'), 'fade');
  try{ if (window.addEcho) addEcho(state, { fog: 0.03, tin: 0.01 }); }catch(e){}
  try{ flightMaybeExplainWorld(); }catch(e){}
  save();
}

function grantFlightFrag(id, title, lines){
  const f = ensureFlightState();
  if (f.frags[id]) return false;
  f.frags[id] = true;
  f.order.push({ id, title, lines, t: Date.now() });

  if (lines && Array.isArray(lines) && lines.length){
    lines.forEach((ln)=> log(ln, 'fade'));
  } else {
    log('你想起一段广播。', 'fade');
  }

  // also keep in rumors so player can peek later
  state.meta.rumors = state.meta.rumors || [];
  const mark = `【广播碎片】${title||id}`;
  if (!state.meta.rumors.includes(mark)) state.meta.rumors.unshift(mark);
  if (state.meta.rumors.length > 80) state.meta.rumors.pop();

  flightMaybeUnlockGate();
  save();
  return true;
}

function flightMaybeExplainWorld(){
  const f = ensureFlightState();
  if (f.flags.worldExplained) return;
  const seen = (state.meta && state.meta.seenPlaces) ? state.meta.seenPlaces : {};
  const ok = !!(seen && seen.market && seen.water && seen.diner && seen.arcade);
  if (!ok) return;
  if (flightFragCount() < 2) return;
  if (!chance(0.35)) return;
  f.flags.worldExplained = true;
  logUnlockOnce('worldExplained', [
    '[meta]你忽然明白：这些地方不是凭空来的。[/meta]',
    '水声、盐味、硬币声、热气——它们从同一段旅途里拆出来。'
  ], '• 你把几个地方串成了一段回忆');
}

// ====== 闭眼：更有用途（闭一下 / 睡过去） ======
function openSleepDrawer(){
  ensureDreamState();
  try{ ensureFlightState(); }catch(e){}
  const inDream = !!(state.flags && state.flags.inDream);

  let html = `<div class="drawerTitle">${inDream ? '醒来' : '闭眼'}</div>`;
  if (!inDream){
    html += `<p class="small">你可以只闭一下，听一听方向。也可以睡过去。</p>`;
    html += `<div class="menuRow">` +
      `<button class="btn sub" onclick="blinkDriftMenu();">闭一下</button>` +
      `<button class="btn primary" onclick="closeDrawer();enterSleep();">睡过去</button>` +
    `</div>`;
    html += `<div class="menuRow"><button class="btn sub" onclick="openMenuHub();">返回</button></div>`;
  } else {
    html += `<p class="small">你已经在梦里。你可以睁开，也可以继续沉下去。</p>`;
    html += `<div class="menuRow">` +
      `<button class="btn primary" onclick="closeDrawer();wakeUp();">睁开眼</button>` +
      `<button class="btn sub" onclick="closeDrawer();main();">继续做梦</button>` +
    `</div>`;
    html += `<div class="menuRow">` +
      `<button class="btn ghost" onclick="closeDrawer();sleepBlink(true);">再闭一下</button>` +
      `<button class="btn sub" onclick="openMenuHub();">返回</button>` +
    `</div>`;
  }
  openDrawer(html);
}

function sleepBlink(fromDream){
  if (uiLocked) return;
  ensureDreamState();
  fromDream = !!fromDream || !!(state.flags && state.flags.inDream);

  log(fromDream ? '你把眼睛合上又睁开。' : '你闭了一下眼睛。', 'fade');
  try{ hearFlightBroadcast(fromDream ? 'dream' : 'blink', false); }catch(e){}
  try{ applySanity(+1, []); }catch(e){}
  save();
  main();
}





// ====== 闭一下：听方向（可当作一次“绕路”） ======
function blinkDriftMenu(){
  try{ ensureDreamState(); }catch(e){}
  const inDream = !!(state.flags && state.flags.inDream);
  if (inDream){
    try{ closeDrawer(); }catch(e){}
    try{ sleepBlink(true); }catch(e){}
    return;
  }

  // 小冷却：防止一直靠闭眼乱跳（但不会太严格）
  try{ ensureGameClock(); }catch(e){}
  state.meta = state.meta || {};
  const nowMin = (state.meta && state.meta.gameClock && typeof state.meta.gameClock.minutes === "number") ? state.meta.gameClock.minutes : 0;
  const last = (typeof state.meta.blinkLastMin === "number") ? state.meta.blinkLastMin : -999999;
  const CD = 18; // 游戏分钟
  const left = CD - (nowMin - last);

  let html = `<div class="drawerTitle">闭一下</div>`;

  if (left > 0){
    html += `<p class="small">你刚闭过一次眼睛。现在再闭，只会觉得更黑。</p>`;
    html += `<p class="small" style="color:#666;">再等一会儿（约 ${Math.ceil(left)} 分钟）。</p>`;
    html += `<div class="menuRow" style="margin-top:10px;">`;
    html += `<button class="btn sub" onclick="openSleepDrawer();">返回</button>`;
    html += `<button class="btn sub" onclick="closeDrawer();">关闭</button>`;
    html += `</div>`;
    openDrawer(html);
    return;
  }

  html += `<p class="small">你闭了一下眼睛。</p>`;
  html += `<p class="small" style="color:#666;">你听见几种方向：水声、吆喝、热气、叮声。</p>`;

  const here = state.here || "road";
  const dirs = state.dirs || {};
  const opts = [];

  if (dirs.water && here !== "water"){
    opts.push({ dest:"water", mode:"water", label:`顺着水声走 → ${placeName.water}` });
  }
  if (dirs.market && here !== "market"){
    opts.push({ dest:"market", mode:"salt", label:`顺着吆喝走 → ${placeName.market}` });
  }
  if (dirs.diner && here !== "diner"){
    opts.push({ dest:"diner", mode:"heat", label:`顺着热气走 → ${placeName.diner}` });
  }
  if (dirs.arcade && here !== "arcade"){
    opts.push({ dest:"arcade", mode:"tin", label:`顺着叮声走 → ${placeName.arcade}` });
  }

  if (!opts.length){
    html += `<p class="small" style="color:#666; margin-top:8px;">你还没记住足够多的路。先走一走。</p>`;
    html += `<div class="menuRow" style="margin-top:10px;">`;
    html += `<button class="btn sub" onclick="openSleepDrawer();">返回</button>`;
    html += `<button class="btn sub" onclick="closeDrawer();">关闭</button>`;
    html += `</div>`;
    openDrawer(html);
    return;
  }

  html += `<div class="menuGrid" style="margin-top:8px;">`;
  opts.forEach(o=>{
    html += `<button class="btn sub" onclick="closeDrawer();blinkDriftGo('${o.dest}','${o.mode}');">${escapeHTML(o.label)}</button>`;
  });
  html += `</div>`;

  html += `<div class="menuRow" style="margin-top:10px;">`;
  html += `<button class="btn ghost" onclick="openSleepDrawer();">返回</button>`;
  html += `<button class="btn sub" onclick="closeDrawer();">算了</button>`;
  html += `</div>`;

  openDrawer(html);
}

function blinkDriftGo(dest, mode){
  dest = String(dest||"");
  mode = String(mode||"");
  if (!dest) { main(); return; }

  // 记冷却
  try{ ensureGameClock(); }catch(e){}
  state.meta = state.meta || {};
  if (state.meta && state.meta.gameClock && typeof state.meta.gameClock.minutes === "number"){
    state.meta.blinkLastMin = state.meta.gameClock.minutes;
  } else {
    state.meta.blinkLastMin = 0;
  }

  // 小幅稳定（更像“眨眼校准”）
  try{ applySanity(+1, []); }catch(e){}

  // 回声：给一点“味道”
  try{
    if (window.addEcho){
      if (mode === "salt") addEcho(state, { salt: 0.05, fog: 0.01 });
      else if (mode === "tin") addEcho(state, { tin: 0.06, fog: 0.01 });
      else if (mode === "heat") addEcho(state, { heat: 0.06, salt: 0.01 });
      else if (mode === "water") addEcho(state, { salt: 0.03, fog: 0.02 });
      else addEcho(state, { fog: 0.02 });
    }
  }catch(e){}

  // 路线广播：闭一下更容易听见
  try{ if (typeof hearFlightBroadcast === "function") hearFlightBroadcast("blink", true); }catch(e){}

  startBlinkTravel(dest, mode);
}

function startBlinkTravel(dest, mode){
  const lead =
    (mode === "salt") ? "你闭着眼，顺着盐味走。" :
    (mode === "tin") ? "你闭着眼，顺着叮声走。" :
    (mode === "heat") ? "你闭着眼，顺着热气走。" :
    (mode === "water") ? "你闭着眼，顺着水声走。" :
    "你闭着眼，往前走。";

  const tail = rand([
    "路像被人轻轻挪了一下。",
    "你睁开眼时，脚下已经换了地面。",
    "你以为会撞到什么。没有。",
    "你听见自己的脚步，忽然变得更近。"
  ]);

  state.meta = state.meta || {};
  state.meta.travel = { to: dest, lines: [lead, tail], i: 0 };

  clearActions();
  renderTravelStep();
}

// 闭眼：进入梦（inn 显示为“梦中”）
function enterSleep(){
  if (uiLocked) return;
  ensureDreamState();
  if (state.flags.inDream){
    // 已经在梦里：不用再“回到中心”
    if (typeof closeDrawer === "function") closeDrawer();
    main();
    return;
  }
  state.flags.beforeDreamHere = state.here;
  state.flags.inDream = true;
  try{ if (window.addEcho) addEcho(state, { fog: 0.08 }); }catch(e){}
  log("你闭上眼睛。", "fade");
  try{
    ensureFlightState();
    if (!hasFlightFrag('F1')){
      grantFlightFrag('F1', '安全带提示', [
        '你听见一段很熟的广播：',
        '“请系好安全带。”'
      ]);
    } else {
      hearFlightBroadcast('sleep', false);
    }
  }catch(e){}
  // 进入梦不当作“走路”，不做常规衰减
  try{
    const line = (window.pickTransitLine) ? pickTransitLine(state, true) : "";
    if (line) log(line, "fade");
  }catch(e){}
  goImmediate("inn", { skipEchoDecay: true });
  save();
}

// 醒来：离开梦（回到闭眼前的位置）
function wakeUp(){
  if (uiLocked) return;
  ensureDreamState();
  if (!state.flags.inDream){
    log("你睁开眼睛。", "fade");
    return;
  }
  const back = state.flags.beforeDreamHere || "road";
  state.flags.inDream = false;
  state.flags.beforeDreamHere = null;

  // 醒来时也衰减一次（比走路更明显）
  try{ if (window.decayEcho) decayEcho(state, 0.10); }catch(e){}
  log("你醒了。", "fade");
  try{ hearFlightBroadcast('blink', false); }catch(e){}
  goImmediate(back, { skipEchoDecay: true });
  save();
}

function replayOpening(){

  clearActions();
  intro();
  main();
}

function archiveMenu(){
  let html = `<div class="drawerTitle">封存记录</div>`;
  html += `<p class="small">你可以重看开头，也可以把现在放下。</p>`;
  html += `<div class="menuRow">`;
  html += `<button class="btn sub" onclick="closeDrawer();replayOpening();">重看开头</button>`;
  html += `</div>`;
  html += `<div class="menuRow">`;
  html += `<button class="btn primary" onclick="archiveConfirm();">真正重来</button>`;
  html += `</div>`;
  html += `<div class="menuRow">`;
  html += `<button class="btn sub" onclick="openMenuHub();">返回</button>`;
  html += `</div>`;
  openDrawer(html);
}

function archiveConfirm(){
  let html = `<div class="drawerTitle">真正重来</div>`;
  html += `<p class="small">你会把现在的一切放下。想回来的话，你也可以再走进来。</p>`;
  html += `<div class="menuRow">`;
  // Demo build must never delete the full-version save key.
  html += `<button class="btn primary" onclick="confirm('确定要放下现在的一切？') && (localStorage.removeItem(SAVE_KEY),location.reload())">确定放下</button>`;
  html += `<button class="btn sub" onclick="archiveMenu();">算了</button>`;
  html += `</div>`;
  openDrawer(html);
}


function npcInitMemory(id){
  state.meta = state.meta || {};
  state.meta.npcMemory = state.meta.npcMemory || {};
  if (!state.meta.npcMemory[id]) state.meta.npcMemory[id] = { lastTalkWalk: 0, lastPingWalk: 0 };
  return state.meta.npcMemory[id];
}

function npcPing(id, shortLines, longLines){
  try{
    const mem = npcInitMemory(id);
    const w = (state.stats && state.stats.walk) ? state.stats.walk : 0;
    const lastTalk = mem.lastTalkWalk || 0;
    const lastPing = mem.lastPingWalk || 0;

    const deltaTalk = w - lastTalk;
    const deltaPing = w - lastPing;

    if (deltaPing < 180) return; // 冷却，避免刷屏
    let pool = null;
    if (deltaTalk >= 600) pool = longLines;
    else if (deltaTalk >= 240) pool = shortLines;

    if (pool && pool.length){
      mem.lastPingWalk = w;
      log(rand(pool), "fade");
    }
  }catch(e){}
}

function npcMarkTalk(id){
  try{
    const mem = npcInitMemory(id);
    const w = (state.stats && state.stats.walk) ? state.stats.walk : 0;
    mem.lastTalkWalk = w;
    save();
  }catch(e){}
}


/* === 真结局解锁：全NPC + 全地图（v13） === */
function ensureCompletionTrack(){
  state.meta = state.meta || {};
  state.meta.npcSeen = state.meta.npcSeen || {};
  state.meta.mapSeen = state.meta.mapSeen || {};
  state.meta.endingsSeen = state.meta.endingsSeen || {};
}

const TRUE_ENDING_REQUIRED_NPCS = [
  "背灯的獾","抱地图的羊","收伞的乌鸦",
  "捡贝壳的海鸥","拎线的鸬鹚","抱着空桶的水獭",
  "卖灯泡的刺猬","推车的浣熊","拿纸面具的兔子",
  "靠窗的猫头鹰","端碗的貂","后厨的黄鼠狼",
  "投币的猴子","抱奖品的松鼠","拧螺丝的猫鼬",
  "值夜的熊","没有脸的猫","趴着的狗",
  "水边摊的猫","路上的鹿"
];

const TRUE_ENDING_PLACES = ["road","water","market","diner","arcade","inn"];

function buildTrueEndingMapKeys(){
  const keys = [];
  for (let ch=0; ch<=7; ch++) {
    for (const p of TRUE_ENDING_PLACES) keys.push("ch"+ch+"_"+p);
  }
  return keys;
}
const TRUE_ENDING_REQUIRED_MAP_KEYS = buildTrueEndingMapKeys();

function markNPCSeen(key){
  try{
    ensureCompletionTrack();
    if (!key) return;
    state.meta.npcSeen[key] = true;
  }catch(e){}
}

function markMapSeen(ch, place){
  try{
    ensureCompletionTrack();
    if (!place) return;
    if (state.flags && state.flags.inDream) return;
    ch = (typeof ch === "number") ? ch : ((state.meta && typeof state.meta.chapter === "number") ? state.meta.chapter : 0);
    const k = "ch"+ch+"_"+place;
    state.meta.mapSeen[k] = true;
  }catch(e){}
}

function getTrueEndingProgress(){
  ensureCompletionTrack();
  const npcSeen = TRUE_ENDING_REQUIRED_NPCS.filter(n=>!!state.meta.npcSeen[n]).length;
  const mapSeen = TRUE_ENDING_REQUIRED_MAP_KEYS.filter(k=>!!state.meta.mapSeen[k]).length;
  return {
    npcSeen, npcTotal: TRUE_ENDING_REQUIRED_NPCS.length,
    mapSeen, mapTotal: TRUE_ENDING_REQUIRED_MAP_KEYS.length
  };
}

function isTrueEndingUnlocked(){
  const p = getTrueEndingProgress();
  return p.npcSeen >= p.npcTotal && p.mapSeen >= p.mapTotal;
}

function markEndingSeen(type){
  try{
    ensureCompletionTrack();
    if (!type) return;
    state.meta.endingsSeen[type] = true;
  }catch(e){}
}
/* === 真结局解锁 end === */

function markMetCat(){
  state.flags = state.flags || {};
  // 计入“真结局”所需 NPC（不影响原逻辑）
  try{ markNPCSeen("水边摊的猫"); }catch(e){}
  if (!state.flags.metCat){
    state.flags.metCat = true;
    save();
  }
}

function markMetDeer(){
  state.flags = state.flags || {};
  // 计入“真结局”所需 NPC（不影响原逻辑）
  try{ markNPCSeen("路上的鹿"); }catch(e){}
  if (!state.flags.metDeer){
    state.flags.metDeer = true;
    save();
  }
}

function markRested(){
  state.flags = state.flags || {};
  if (!state.flags.restedOnce){
    state.flags.restedOnce = true;
    save();
  }
}

function checkPrologueReady(){
  state.flags = state.flags || {};
  if (state.flags.prologueReady) return true;

  const w = (state.stats && state.stats.walk) ? state.stats.walk : 0;
  const metCat = !!state.flags.metCat || ((state.meta||{}).catRel||0) > 0;
  const metDeer = !!state.flags.metDeer || ((state.meta||{}).deerMeet||0) > 0 || ((state.meta||{}).deerRel||0) > 0;
  const rested = !!state.flags.restedOnce;
  const cooked = (state.stats && state.stats.cook) ? state.stats.cook > 0 : false;

  // 走过一段 + 见过谁 + 有一次停下（休息或做饭）
  if (w >= 12 && (metCat || metDeer) && (rested || cooked)){
    state.flags.prologueReady = true;
    state.notes = state.notes || [];
    if (!state.flags.prologueNoteAdded){
      state.flags.prologueNoteAdded = true;
      state.notes.push("• 知道路不会跑掉");
      state.notes.push("• 你随时可以停下来");
    }
    unlockAchievement("序章：来过这里");
    save();
    return true;
  }
  return false;
}

function maybeShowPrologueReadyHint(){
  state.flags = state.flags || {};
  if (!checkPrologueReady()) return;
  if (state.flags.prologueHintShown) return;
  state.flags.prologueHintShown = true;

  const hasTicket = (invCount && invCount("潮湿票根")>0);
  if (!hasTicket){
    log("你忽然确信：那张湿纸不是“捡到的”。它在等你把它买下来。", "fade");
    log("热气、灯光、叫卖声——像从很远的地方递过来。", "fade");
    log("你只要去一趟集市。", "fade");
  } else {
    log("湿纸在口袋里安静着。", "fade");
    log("路还没走完。你可以再往远一点。", "fade");
  }
  if (chance(0.12)) log("[meta]不需要结束什么。只要继续走。[/meta]", "fade");
  save();
}


// 序章：给“软提示”的口袋动作（不讲机制，只给下一步的感觉）
function prologuePocketHint(){
  clearActions();
  state.flags = state.flags || {};
  // 轻轻记录一次
  if (!state.flags.pocketHintOnce){
    state.flags.pocketHintOnce = true;
    state.notes = state.notes || [];
    if (!state.notes.includes("我摸到一张湿纸。")) state.notes.push("我摸到一张湿纸。");
  }

  const w = (state.stats && state.stats.walk) ? state.stats.walk : 0;
  const metCat = !!state.flags.metCat || ((state.meta||{}).catRel||0) > 0;
  const metDeer = !!state.flags.metDeer || ((state.meta||{}).deerMeet||0) > 0 || ((state.meta||{}).deerRel||0) > 0;
  const rested = !!state.flags.restedOnce;
  const cooked = (state.stats && state.stats.cook) ? state.stats.cook > 0 : false;
  const ready = !!(state.flags && state.flags.prologueReady);
  const hasTicket = (typeof invCount==="function") ? (invCount("潮湿票根")>0) : false;

  log("你摸到口袋里的那张湿纸。", "fade");
  log("它比记忆更冷一点。", "fade");
  log("纸角粘住你的指腹，像在确认你还在。", "fade");

  if (ready && !hasTicket){
    log("你想起集市的热气。", "fade");
    log("不是“想去”。更像是——被叫了一声。", "fade");
  } else if (ready && hasTicket){
    log("它在口袋里安静着。", "fade");
    log("你知道自己随时能回去。", "fade");
    log("所以你更敢往前走。", "fade");
  } else {
    // 还没准备好：按缺的那一项给一句
    if (!metCat && w >= 1){
      log("你听见水声在脑后敲了一下。", "fade");
      log("水边也许有人。", "fade");
    } else if (!metDeer && w >= 6){
      log("路上的影子变长了。", "fade");
      log("再走几步，也许会遇见鹿。", "fade");
    } else if (!(rested || cooked) && w >= 5){
      log("你忽然想坐一会儿。", "fade");
      log("十秒也好。", "fade");
    } else {
      log("你什么也没想。", "fade");
    }
  }

  log("你把手缩回去。", "fade");
  log("纸还在。你也还在。", "fade");

  btn("把手拿出来", main, "primary");
  btn("算了", main, "sub");
  save();
}






function prologueSitTenSeconds(){
  clearActions();
  advanceGameMinutes(2);

  log("你坐下。", "fade");
  log("风从你身上掠过去。", "fade");
  log("你把手放在膝盖上。", "fade");
  log("十秒过去。", "fade");
  log("你没有消失。", "fade");

  // 轻量恢复：让“停一下”真的算一次停下（用于序章门槛）
  try{ applySanity(+1, []); }catch(e){}
  try{ markRested(); }catch(e){}

  btn("起身", main, "primary");
  btn("算了", main, "sub");
  save();
}

function endPrologueMenu(){
  // 已移除“序章独立结束按钮”，避免让玩家误以为必须在这里“结算”才能继续。
  // 想前往后续章节：可以在集市买到『潮湿票根』后回到路上选择“往更远处走”，或使用菜单里的“传送”。
  clearActions();
  openDrawer(`<div class="drawerTitle">继续走</div>
    <p class="small">不需要在这里做“离开”的结算。</p>
    <p class="small">你想去哪里，就用呼吸传送；或者带着票根继续往更远处走。</p>
    <div class="menuRow"><button class="btn primary" onclick="closeDrawer();openMenuHub();">知道了</button></div>`);
}

 // === CH1 进入更远处 ===
function enterChapter1(){
  state.meta = state.meta || {};
  state.flags = state.flags || {};
  state.meta.chapter = 1;
  state.flags.ch1Visited = true;

  // 第一章从路上开始（更远处）
  state.here = "road";

  // 入章：可点击推进下一句，但不一键跳过整段
  const lines = [
    "你顺着风走了一段。",
    "身后的声音被吹薄了。",
    "你没有赶路。",
    "路在自己往前。",
    "你停了一下。",
    "更远处。"
  ];

  let i = 0;
  clearActions();
  const step = ()=>{
    clearActions();
    if (i < lines.length){
      log(lines[i], "fade");
      i++;
      btn("继续", step, "primary");
      btn("快一点", step, "sub");
      return;
    }
    save();
    main();
  };
  step();
}


// === 传送回序章（临时版：下一步再做播片与锚点） ===
function breathBackToPrologue(){
  state.meta = state.meta || {};
  state.flags = state.flags || {};
  if (state.meta.chapter !== 1){ main(); return; }

  state.meta.chapter = 0;
  state.flags.ch1Returned = true;

  log("你按下传送键。", "fade");
  log("你感觉你的情感衍生到了大地，身边，体表。", "fade");
  log("最后是，内心。", "fade");
  log("再睁眼，你又回到了那个熟悉的地方。", "fade");

  save();
  main();
}


function endPrologue(){
  state.flags = state.flags || {};
  state.flags.prologueEnded = true;
  save();

  closeDrawer();
  log("你站了一会儿。", "fade");
  log("风把声音带走了。", "fade");
  log("潮汐仍在。", "fade");
  if (chance(0.35)) log("[meta]你确定你离开了吗？[/meta]", "fade");

  let html = `<div class="drawerTitle">你来过这里</div>`;
  html += `<p class="small">你在某一天，来过这里。</p>`;
  html += `<div class="menuRow">`;
  html += `<button class="btn primary" onclick="archiveMenu()">从头开始</button>`;
  html += `<button class="btn sub" onclick="closeDrawer();main();">继续停留</button>`;
  html += `</div>`;
  openDrawer(html);
}





function openDrawer(html) { drawerContent.innerHTML = html; drawer.style.display = "flex"; }
function closeDrawer() { drawer.style.display = "none"; }


function startCookMinigame(ctx){
  // ctx: {place:"diner"/"camp", mode, sel:[...], wild:boolean}
  state.meta = state.meta || {};
  state.stats = state.stats || {};
  const key = ctx.wild ? "campSkill" : "cookSkill";
  state.stats[key] = state.stats[key] || 0;
  const __skill = state.stats[key] || 0;
  if (__skill >= 12 && chance(0.55)){
    log(rand(["你的手不太需要想。","你知道该什么时候停。","你几乎不用看火。"]), "fade");
  } else if (__skill >= 6 && chance(0.45)){
    log(rand(["你开始熟悉这个节奏。","你知道火会怎么走。"]), "fade");
  }

  // one small narrative line (no spam: only once per cook attempt)
  if (ctx.wild){
    log(rand(["火苗跳了一下。","风把火按低了一点。","你把手围起来，热气才肯出来。"]), "fade");
  } else {
    log(rand(["水开始响。","锅里冒出一点很轻的热气。","你把火关小。时间也跟着慢下来。"]), "fade");
  }

  // difficulty tuning
  let baseSpeed = ctx.wild ? 2.8 : 2.2;   // px per tick
  let greenW = ctx.wild ? 18 : 26;        // percent width
  let yellowW = ctx.wild ? 34 : 44;

  if (ctx.mode==="easy"){ baseSpeed -= 0.2; greenW += 4; yellowW += 4; }
  if (ctx.mode==="care"){ baseSpeed += 0.2; greenW += 2; }
  if (ctx.mode==="leave"){ baseSpeed += 0.6; greenW -= 6; yellowW -= 6; }

  // tools & skill help
  if (invCount("便携锅")>0){ greenW += 3; yellowW += 3; baseSpeed -= 0.15; }
  if (invCount("小刀")>0){ greenW += 1; }
  const skill = state.stats[key];
  greenW += Math.min(10, Math.floor(skill/4));    // slow growth, no UI
  yellowW += Math.min(12, Math.floor(skill/3));
  baseSpeed -= Math.min(0.6, skill*0.03);

  greenW = Math.max(10, Math.min(40, greenW));
  yellowW = Math.max(greenW+8, Math.min(60, yellowW));
  baseSpeed = Math.max(1.6, baseSpeed);

  // build UI
  const title = ctx.wild ? "野外生火" : "后厨";
  const msg = ctx.wild ? "火很小，你得看准一点。" : "这里更稳一点，但你还是得看准。";
  openDrawer(`
    <div class="drawerTitle">${title}</div>
    <div class="cookpanel">
      <div class="small">${msg}</div>
      <div class="cookbar" id="cookbar">
        <div class="cookzone2" id="cz2"></div>
        <div class="cookzone" id="cz"></div>
        <div class="cookptr" id="cp"></div>
      </div>
      <div class="actionsRow">
        <button class="btn primary" id="cookStop">停</button>
        <button class="btn sub" id="cookGiveUp">算了</button>
      </div>
      <div class="cookhint">让指针停在绿色更容易做出好吃的。
黄色是“能吃”。</div>
    </div>
  `);

  const bar = document.getElementById("cookbar");
  const cz = document.getElementById("cz");
  const cz2 = document.getElementById("cz2");
  const cp = document.getElementById("cp");
  const stopBtn = document.getElementById("cookStop");
  const giveBtn = document.getElementById("cookGiveUp");

  // zones centered
  const setZone = (el, w)=>{
    const left = (100 - w) / 2;
    el.style.left = left + "%";
    el.style.width = w + "%";
  };
  setZone(cz, greenW);
  setZone(cz2, yellowW);

  // pointer movement
  let x = 0;
  let dir = 1;
  let done = false;

  const tick = ()=>{
    if (done) return;
    const w = bar.clientWidth;
    x += dir * baseSpeed;
    if (x <= 0){ x = 0; dir = 1; }
    if (x >= w-8){ x = w-8; dir = -1; }
    cp.style.left = x + "px";
  };

  clearInterval(window.__cookTimer);
  window.__cookTimer = setInterval(tick, 16);

  const finish = (kind)=>{
    if (done) return;
    done = true;
    clearInterval(window.__cookTimer);
    closeDrawer();
    cookMinigameResult(ctx, kind);
  };

  stopBtn.onclick = ()=>{
    if (done) return;
    // compute accuracy
    const w = bar.clientWidth;
    const pct = (x / (w-8)) * 100;
    const center = 50;
    const dist = Math.abs(pct - center);

    // dist thresholds based on zone widths
    const greenHalf = greenW/2;
    const yellowHalf = yellowW/2;

    let kind = "fail";
    if (dist <= greenHalf) kind = "great";
    else if (dist <= yellowHalf) kind = "ok";
    else kind = "fail";

    finish(kind);
  };

  giveBtn.onclick = ()=>finish("giveup");
}


function cookMinigameResult(ctx, kind){
  const t = nowTimeInfo();
  const weirdBoost = (t.weird || state.energy<=2 || state.hunger>=8);
  const pWeird = weirdBoost ? 0.02 : 0.007;

  const key = ctx.wild ? "campSkill" : "cookSkill";
  state.stats = state.stats || {};
  state.stats[key] = state.stats[key] || 0;

  if (kind==="giveup"){
    log("你把火收住。算了。", "fade");
    save(); main(); return;
  }

  if (chance(pWeird)) kind = "weird";

  const sel = ctx.sel || [];
  const has = (x)=>sel.includes(x);
  const any = (...xs)=>xs.some(has);
  const make = (name, line)=>{ invAdd(name,1); log(line,"fade"); };

  // ---------- recipe selection (soft rules) ----------
  let dish = "乱炖";
  const hasBroth = any("味噌","酱油","盐","海盐包","小鱼干");

  // rice
  if (has("生米") && any("咖喱块")) dish = "咖喱饭";
  else if (has("生米") && any("火腿","香肠") && has("鸡蛋")) dish = "火腿蛋炒饭";
  else if (has("生米") && any("海苔","海藻","海苔")) dish = "海苔饭团";
  else if (has("生米")) dish = "白粥";

  // noodles
  if (has("面条") && any("火腿","香肠") && any("洋葱","葱","胡萝卜","卷心菜")) dish = "炒面";
  else if (has("面条") && hasBroth) dish = "清汤面";
  else if (has("面条")) dish = "盐水面";

  // soups
  if (has("味噌") && any("豆腐","海藻","海苔")) dish = "味噌汤";
  if (has("鸡蛋") && hasBroth && !has("面条") && !has("生米")) dish = "蛋花汤";
  if (has("洋葱") && any("黄油") && !has("面条")) dish = "洋葱汤";
  if (has("番茄") && any("胡萝卜","卷心菜","土豆","洋葱")) dish = "番茄炖菜";

  // specials
  if (has("土豆") && any("奶酪")) dish = "奶酪土豆";
  else if (has("土豆") && !has("面条")) dish = "烤土豆";

  if (has("面包片")) dish = "烤吐司";
  if (has("小鱼干") && ctx.wild) dish = "烟熏小鱼";
  if (has("鸡蛋") && any("黄油") && !has("面条") && !has("生米")) dish = "煎蛋";

  // ---------- restrictions: camp vs kitchen + hidden proficiency gates ----------
  let restrictLine = "";
  const fallback = ()=>{
    if (has("面条")) return hasBroth ? "清汤面" : "盐水面";
    if (has("生米")) return "白粥";
    if (has("土豆")) return "烤土豆";
    if (has("鸡蛋") && any("黄油")) return "煎蛋";
    if (hasBroth) return "蛋花汤";
    return "乱炖";
  };

  const kitchenOnly = new Set(["咖喱饭","火腿蛋炒饭","炒面","奶酪土豆","番茄炖菜","洋葱汤"]);
  if (ctx.wild && kitchenOnly.has(dish)){
    restrictLine = "火太小，做不出那么细的味道。";
    dish = fallback();
  }

  if (!ctx.wild){
    const s = state.stats.cookSkill || 0;
    const gates = {
      "炒面": 6,
      "洋葱汤": 6,
      "奶酪土豆": 10,
      "番茄炖菜": 10,
      "咖喱饭": 14,
      "火腿蛋炒饭": 14
    };
    if (gates[dish] && s < gates[dish]){
      restrictLine = "你知道该怎么做，但还差一点。";
      dish = fallback();
    }
  }

  // ---------- outcome ----------
  if (kind==="weird"){
    const pool = ["没有味道的汤","多出来的一碗","写着字的饭团"];
    const w = rand(pool);
    make(w, rand([
      "锅里冒出一点热气。你盯着它，像盯着一段空白。",
      "你以为自己只是在做饭，但手里多了一点别的东西。"
    ]));
    log(ctx.wild ? "[meta]风把你的呼吸带走了一点。[/meta]" : "[meta]你是不是忘了眨眼？[/meta]", "fade");
    if (ctx.wild) unlockAchievement("野外也会偏移"); else unlockAchievement("你多做了一份");
    state.stats[key] += 1;
    save(); main(); return;
  }

  if (kind==="fail"){
    const failPool = ["夹生的饭","煮糊的面","咸得发苦的汤","腥味煮物","水一样的粥","发酸的汤","过火的蛋","烧焦的吐司片"];
    const f = rand(failPool);
    make(f, rand([
      "你尝了一口，又停住。",
      "味道不太对，但你不说。",
      ctx.wild ? "火太小，水响得不认真。" : "锅里发出很轻的声音。你没说话。"
    ]));
    if (chance(0.30)) make("糊底","锅底刮出一点糊底。");
    state.stats[key] += 1;
    if (!ctx.wild) unlockAchievement("凑合能吃");
    save(); main(); return;
  }

  if (restrictLine) log(restrictLine, "fade");

  if (kind==="ok"){
    make(dish, rand([
      "你做了一点能吃的东西。",
      "味道很普通，正好。",
      ctx.wild ? "你把它装好，像把路边的冷挪开一点。" : "你把它装好，像把今天挪回一点现实。"
    ]));
    state.stats[key] += 2;
    save(); main(); return;
  }

  make(dish, rand([
    ctx.wild ? "你把火护住。它竟然听话。" : "你把火关小。时间也跟着慢下来。",
    ctx.wild ? "你在野外做出了一点像样的东西。" : "你做得比自己想象的好。",
    "热气把你拉回来一点。"
  ]));
  state.stats[key] += 3;
  if (ctx.wild) unlockAchievement("野炊也能好吃"); else unlockAchievement("做得不错");
  save(); main();
}


function rand(arr) {
  // 容错：缺文本/空池子时不崩溃（用于发布版）
  if (!Array.isArray(arr) || arr.length === 0) return "";
  return arr[Math.floor(Math.random() * arr.length)];
}

// 从同一个池子里抽一句，尽量避免“刚说过的又说一遍”（用于 NPC 口吻去重）
function pickNonRepeat(key, pool){
  if (!Array.isArray(pool) || pool.length === 0) return "";
  state.meta = state.meta || {};
  state.meta._lastPick = state.meta._lastPick || {};

  const win = 6;
  let hist = state.meta._lastPick[key];

  // 兼容旧存档：字符串 -> [字符串]
  if (typeof hist === "string") hist = [hist];
  if (!Array.isArray(hist)) hist = [];

  let out = rand(pool);
  if (pool.length > 1){
    let guard = 0;
    while (hist.includes(out) && guard < 12){
      out = rand(pool);
      guard++;
    }
  }

  hist.unshift(out);
  if (hist.length > win) hist = hist.slice(0, win);
  state.meta._lastPick[key] = hist;

  return out;
}

function chance(p) { return Math.random() < p; }
function randInt(min, max){
  // inclusive [min, max]
  min = Number(min); max = Number(max);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return 0;
  if (max < min){ const t = min; min = max; max = t; }
  return Math.floor(min + Math.random() * (max - min + 1));
}
try{ window.randInt = randInt; }catch(e){}

function nowTimeInfo() {
  // 优先使用“游戏内时间”（由行动推进），避免玩家总是卡在现实的同一个时段。
  try{
    ensureGameClock();
    const total = Math.max(0, state.meta.gameClock.minutes || 0);
    const mins = Math.floor(total % (24*60));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const seg =
      (h >= 5 && h < 9) ? "dawn" :
      (h >= 9 && h < 17) ? "day" :
      (h >= 17 && h < 21) ? "dusk" : "night";
    const weird = (h === 3) || (h === 4 && m <= 30);
    const day = Math.floor(total / (24*60)) + 1;
    const band5 =
      (h >= 5 && h < 9) ? "dawn" :
      (h >= 9 && h < 17) ? "day" :
      (h >= 17 && h < 21) ? "dusk" :
      (h >= 21 || h < 1) ? "night" : "late";
    return { h, m, seg, band5, weird, day };
  }catch(e){
    // fallback：旧逻辑用现实时间
    const d = new Date();
    const h = d.getHours();
    const m = d.getMinutes();
    const seg =
      (h >= 5 && h < 9) ? "dawn" :
      (h >= 9 && h < 17) ? "day" :
      (h >= 17 && h < 21) ? "dusk" : "night";
    const weird = (h === 3) || (h === 4 && m <= 30);
    return { h, m, seg, weird };
  }
}

const placeName = {
  road:   (window.PLACE_DISPLAY_NAME && PLACE_DISPLAY_NAME.road)   || "路上",
  water:  (window.PLACE_DISPLAY_NAME && PLACE_DISPLAY_NAME.water)  || "水边",
  market: (window.PLACE_DISPLAY_NAME && PLACE_DISPLAY_NAME.market) || "集市",
  diner:  (window.PLACE_DISPLAY_NAME && PLACE_DISPLAY_NAME.diner)  || "小馆",
  arcade: (window.PLACE_DISPLAY_NAME && PLACE_DISPLAY_NAME.arcade) || "机器声那边",
  // inn = 休息点/安全屋（可随章节换皮）；“梦中”由状态(inDream)决定，不再强绑地点名
  inn:    (window.PLACE_DISPLAY_NAME && PLACE_DISPLAY_NAME.inn)    || "安全屋"
};

// === 序章：地点到达介绍（第一次进入某地点时） ===
const PROLOGUE_ARRIVAL_INTRO = {
  water:  "水声像从冰下面冒出来，贴着你的脚踝走。",
  market: "灯火在雾里漂浮，叫卖声隔着一层睡意。",
  diner:  "热气像梦里借来的温度，碰一下就要散。",
  arcade: "机器声像远处的心跳，节拍不属于你。",
  inn:    "屋子里很冷，但很安全——像有人替你把梦盖好。"
};

// 仅序章：首次“进入”某地点时，输出一行氛围 + 纯地点名标题（只显示地点名）
function maybeShowPrologueArrivalIntro(){
  try{
    state.meta = state.meta || {};
    state.flags = state.flags || {};
    const here = state.here || "road";
    const last = state.meta._lastHereForArrival;
    if (last === here) return;
    state.meta._lastHereForArrival = here;

    if (!inPrologue || !inPrologue()) return;

    const key = "p0_arrive_" + here;
    if (state.flags[key]) return;

    // 序章开场已经在路上，不重复打标题
    if (here === "road"){
      state.flags[key] = true;
      return;
    }

    const intro = PROLOGUE_ARRIVAL_INTRO[here];
    if (intro) log(intro);
    // 最后一行只显示地点名
    log(placeName[here] || here);

    state.flags[key] = true;
  }catch(e){ console.warn(e); }
}


// === 第一章：地点到达介绍（第一次进入某地点时） ===
const CH1_ARRIVAL_INTRO = {
  water:  "水声换了一种语气，更冷，也更清醒。",
  market: "人群像潮水改了方向，灯火把影子拉长。",
  diner:  "杯沿的温度不一样了，像有人刚离开。",
  arcade: "机器声更密了，像金属在咬合自己的梦。",
  inn:    "屋子里多了一层沉默，像把门轻轻关上。"
};

// 仅第一章：首次“进入”某地点时，输出一行氛围 + 纯地点名标题（只显示地点名）
function maybeShowChapter1ArrivalIntro(){
  try{
    state.meta = state.meta || {};
    state.flags = state.flags || {};
    const here = state.here || "road";
    const last = state.meta._lastHereForArrival_c1;
    if (last === here) return;
    state.meta._lastHereForArrival_c1 = here;

    if (!(typeof curChapter === "function" && Number(curChapter()) === 1)) return;

    const key = "c1_arrive_" + here;
    if (state.flags[key]) return;

    // 第一章开场一般也从路上进入，不重复打标题
    if (here === "road"){
      state.flags[key] = true;
      return;
    }

    const intro = CH1_ARRIVAL_INTRO[here];
    if (intro) log(intro);
    // 最后一行只显示地点名
    log(placeName[here] || here);

    state.flags[key] = true;
  }catch(e){ console.warn(e); }
}


// === 第二章：地点到达介绍（第一次进入某地点时） ===
const CH2_ARRIVAL_INTRO = {
  water:  "水声像被冻住的记忆，在脚踝处轻轻响。",
  market: "叫卖声隔着雾传来，像发生在别人的梦里；灯光在你眼底漂移。",
  diner:  "热气很薄，像借来的温度；杯壁却仍然冷。",
  arcade: "铁声像心跳，但节拍对不上——你听见自己慢半拍。",
  inn:    "这间屋子更像一层壳：冷，但把你包住。"
};

// 仅第二章：首次“进入”某地点时，输出一行氛围 + 纯地点名标题（只显示地点名）
function maybeShowChapter2ArrivalIntro(){
  try{
    if (!state || !state.here || !state.flags) return;
    const here = state.here;

    // 只在“刚进入/切换到新地点”的那一刻触发（避免同地点反复刷新重复打印）
    state.meta = state.meta || {};
    if (state.meta._lastHereForArrival_c2 === here) return;
    state.meta._lastHereForArrival_c2 = here;

    if (!(typeof curChapter === "function" && Number(curChapter()) === 2)) return;

    const key = "c2_arrive_" + here;
    if (state.flags[key]) return;

    // 第二章开场一般也从路上进入，不重复打标题
    if (here === "road"){
      state.flags[key] = true;
      return;
    }

    const intro = CH2_ARRIVAL_INTRO[here];
    if (intro) log(intro);
    // 最后一行只显示地点名
    log(placeName[here] || here);

    state.flags[key] = true;
  }catch(e){ console.warn(e); }
}



// === 第三章：地点到达介绍（第一次进入某地点时） ===
const CH3_ARRIVAL_INTRO = {
  water:  "水声不再贴着脚踝——它绕了一圈，从你背后回来。",
  market: "人声像被揉皱的纸，展开又合上；你听不清自己的那一份。",
  diner:  "热气更像一段旧梦的残影，落在桌面上就碎开。",
  arcade: "节拍变得熟悉，却总差一格，像卡在重播的地方。",
  inn:    "屋里有一点点暖，但暖得像错觉——像有人把手收回去。"
};

function maybeShowChapter3ArrivalIntro(){
  try{
    if (!state || !state.here) return;
    if (state.flags && state.flags.inDream) return;
    state.flags = state.flags || {};
    state.meta  = state.meta  || {};
    const here = state.here;
    if (state.meta._lastHereForArrival_c3 === here) return;
    state.meta._lastHereForArrival_c3 = here;
    if (!(typeof curChapter === "function" && Number(curChapter()) === 3)) return;
    const key = "c3_arrive_" + here;
    if (state.flags[key]) return;
    if (here === "road"){ state.flags[key] = true; return; }
    const intro = CH3_ARRIVAL_INTRO[here];
    if (intro) log(intro);
    log(placeName[here] || here);
    state.flags[key] = true;
  }catch(e){ console.warn(e); }
}


// === 第四章：地点到达介绍（第一次进入某地点时） ===
const CH4_ARRIVAL_INTRO = {
  water:  "水面像镜子坏掉了，映出的不是你。",
  market: "灯光变得锋利，摊位像排队的影子，等你经过。",
  diner:  "杯底有细小的响声，像一句话在咽回去。",
  arcade: "铁声在墙里走动，像有人用指节敲你的名字。",
  inn:    "门关得更紧了，连呼吸都像在室内回弹。"
};

function maybeShowChapter4ArrivalIntro(){
  try{
    if (!state || !state.here) return;
    if (state.flags && state.flags.inDream) return;
    state.flags = state.flags || {};
    state.meta  = state.meta  || {};
    const here = state.here;
    if (state.meta._lastHereForArrival_c4 === here) return;
    state.meta._lastHereForArrival_c4 = here;
    if (!(typeof curChapter === "function" && Number(curChapter()) === 4)) return;
    const key = "c4_arrive_" + here;
    if (state.flags[key]) return;
    if (here === "road"){ state.flags[key] = true; return; }
    const intro = CH4_ARRIVAL_INTRO[here];
    if (intro) log(intro);
    log(placeName[here] || here);
    state.flags[key] = true;
  }catch(e){ console.warn(e); }
}


// === 第五章：地点到达介绍（第一次进入某地点时） ===
const CH5_ARRIVAL_INTRO = {
  water:  "水冷得发痛，但痛让你确定自己还在。",
  market: "人群忽然有了重量，你被挤出一条路，像被命运推着。",
  diner:  "热气终于贴近皮肤，却带着一点苦，像醒前的药。",
  arcade: "屏幕一闪，你看见某个熟悉的画面；它立刻否认自己。",
  inn:    "你在这里短暂地安稳，像把破掉的地方用手压住。"
};

function maybeShowChapter5ArrivalIntro(){
  try{
    if (!state || !state.here) return;
    if (state.flags && state.flags.inDream) return;
    state.flags = state.flags || {};
    state.meta  = state.meta  || {};
    const here = state.here;
    if (state.meta._lastHereForArrival_c5 === here) return;
    state.meta._lastHereForArrival_c5 = here;
    if (!(typeof curChapter === "function" && Number(curChapter()) === 5)) return;
    const key = "c5_arrive_" + here;
    if (state.flags[key]) return;
    if (here === "road"){ state.flags[key] = true; return; }
    const intro = CH5_ARRIVAL_INTRO[here];
    if (intro) log(intro);
    log(placeName[here] || here);
    state.flags[key] = true;
  }catch(e){ console.warn(e); }
}


// === 第六章：地点到达介绍（第一次进入某地点时） ===
const CH6_ARRIVAL_INTRO = {
  water:  "水声像旧录音，重复到你想起忘掉的那段。",
  market: "叫卖声忽远忽近，像有人在背诵你走过的路。",
  diner:  "灯光把杯口照得太清楚，清楚得不真实。",
  arcade: "铁声停了一瞬——你以为要醒，结果只是换了个梦。",
  inn:    "屋子像你曾经躲过的地方，连冷都一模一样。"
};

function maybeShowChapter6ArrivalIntro(){
  try{
    if (!state || !state.here) return;
    if (state.flags && state.flags.inDream) return;
    state.flags = state.flags || {};
    state.meta  = state.meta  || {};
    const here = state.here;
    if (state.meta._lastHereForArrival_c6 === here) return;
    state.meta._lastHereForArrival_c6 = here;
    if (!(typeof curChapter === "function" && Number(curChapter()) === 6)) return;
    const key = "c6_arrive_" + here;
    if (state.flags[key]) return;
    if (here === "road"){ state.flags[key] = true; return; }
    const intro = CH6_ARRIVAL_INTRO[here];
    if (intro) log(intro);
    log(placeName[here] || here);
    state.flags[key] = true;
  }catch(e){ console.warn(e); }
}


// === 第七章：地点到达介绍（第一次进入某地点时） ===
const CH7_ARRIVAL_INTRO = {
  water:  "水面很平，像把所有声音都收好，只留给你一口气。",
  market: "灯火低下来，像散场前的最后一盏；人群在远处慢慢退潮。",
  diner:  "热气不再借来借去，它安静地在杯口停着，像允许。",
  arcade: "节拍终于对上了——不是胜利，更像结束时的点头。",
  inn:    "屋里不冷了，只剩下空和余温；你知道自己可以走出去。"
};

function maybeShowChapter7ArrivalIntro(){
  try{
    if (!state || !state.here) return;
    if (state.flags && state.flags.inDream) return;
    state.flags = state.flags || {};
    state.meta  = state.meta  || {};
    const here = state.here;
    if (state.meta._lastHereForArrival_c7 === here) return;
    state.meta._lastHereForArrival_c7 = here;
    if (!(typeof curChapter === "function" && Number(curChapter()) === 7)) return;
    const key = "c7_arrive_" + here;
    if (state.flags[key]) return;
    if (here === "road"){ state.flags[key] = true; return; }
    const intro = CH7_ARRIVAL_INTRO[here];
    if (intro) log(intro);
    log(placeName[here] || here);
    state.flags[key] = true;
  }catch(e){ console.warn(e); }
}

// 隐藏出口 / 方向可达性（让地图更像“你记住的路”，而不是传送菜单）
function ensureUnlockState(){
  state.flags = state.flags || {};
  state.flags.unlocks = state.flags.unlocks || {};
  state.flags.exitLabels = state.flags.exitLabels || {};
}

function travelAllowedFromHere(dest){
  if (!dest) return false;
  if (!state.dirs || !state.dirs[dest]) return false;
  if (dest === state.here) return false;
  ensureDreamState();
  if (state.flags && state.flags.inDream) return false;

  const here = state.here;

  // 路：作为“你记住的路”的中枢，能去所有已发现地点
  if (here === "road") return true;

  // 非路地点：默认只显示“回到路上”；隐藏出口用独立按钮显示
  return (dest === "road" || dest === "inn");
}

function updateLocations() {
  locationsDiv.innerHTML = "<strong>方向：</strong>";
  ensureDreamState();
  if (state.flags && state.flags.inDream){
    const s = document.createElement("span");
    s.className = "small";
    s.textContent = "（梦里没有方向）";
    locationsDiv.appendChild(s);
    return;
  }

  // 加入 inn：作为可回的休息点/安全屋
  const order = ["road","water","market","diner","arcade","inn"];
  for (const loc of order) {
    if (!travelAllowedFromHere(loc)) continue;
    const b = document.createElement("button");
    b.textContent = placeName[loc] || loc;
    b.onclick = () => {
      if (uiLocked) return;
      go(loc);
    };
    locationsDiv.appendChild(b);
  }
}

// ====== 隐藏出口：解锁/标签/按钮 ======
const EXIT_DEST = {
  road_to_arcade:   "arcade",
  market_to_arcade: "arcade",
  diner_to_water:   "water",
  arcade_to_water:  "water",
  water_to_market:  "market"
};

function getExitLabelOnce(key, fallback){
  ensureUnlockState();
  const labels = state.flags.exitLabels || {};
  if (labels[key]) return labels[key];

  let label = fallback || "";
  try{
    if (window.EXIT_LABEL_POOL && EXIT_LABEL_POOL[key] && EXIT_LABEL_POOL[key].length){
      label = rand(EXIT_LABEL_POOL[key]);
    }
  }catch(e){}

  labels[key] = label || fallback || key;
  state.flags.exitLabels = labels;
  return labels[key];
  try{ if (state && state.settings && state.settings.autoPlay) _clearAutoPlayTimer(); }catch(e){}

}

function unlockExit(key){
  ensureUnlockState();
  const u = state.flags.unlocks || {};
  if (u[key]) return false;

  u[key] = true;
  state.flags.unlocks = u;

  // 目的地也算“记住”了（让路上菜单出现）
  const dest = EXIT_DEST[key];
  if (dest){
    state.dirs = state.dirs || {};
    state.dirs[dest] = true;
  }

  // 固定一个标签（以后一直用同一句“出口叫法”）
  getExitLabelOnce(key, "");

  // 给一句“像是发现”的提示
  try{
    if (window.UNLOCK_HINT_POOL && UNLOCK_HINT_POOL[key] && UNLOCK_HINT_POOL[key].length){
      log(rand(UNLOCK_HINT_POOL[key]), "fade");
    }
  }catch(e){}

  updateLocations();
  return true;
}

function unlockExitWithLabel(key, forcedLabel){
  ensureUnlockState();
  state.flags.exitLabels = state.flags.exitLabels || {};
  if (forcedLabel && !state.flags.exitLabels[key]) state.flags.exitLabels[key] = forcedLabel;
  return unlockExit(key);
}


function renderHiddenExitButtons(){
  ensureUnlockState();
  const u = state.flags.unlocks || {};
  const here = state.here;

  // 一次性“票据背面”门：拿到票据后，下次离开必出现一次
  state.flags = state.flags || {};

  if (here === "market" && state.flags.marketReceiptDoorOnce){
    btn("回执背面", ()=>{
      state.flags.marketReceiptDoorOnce = false;
      try{ if (invCount("回执")>0) invDec("回执", 1); }catch(e){}
      unlockExitWithLabel("market_to_arcade", "回执背面");
      go("arcade");
    }, "sub");
  }

  if (here === "water" && state.flags.waterKnotDoorOnce){
    btn("沿着结的方向", ()=>{
      state.flags.waterKnotDoorOnce = false;
      try{ if (invCount("结")>0) invDec("结", 1); }catch(e){}
      unlockExitWithLabel("water_to_market", "沿着结的方向");
      go("market");
    }, "sub");
  }

  if (here === "arcade" && state.flags.arcadeDingDoorOnce){
    btn("灯光背面", ()=>{
      state.flags.arcadeDingDoorOnce = false;
      try{ if (invCount("叮")>0) invDec("叮", 1); }catch(e){}
      unlockExitWithLabel("arcade_to_water", "灯光背面");
      go("water");
    }, "sub");
  }


  if (here === "road" && u.road_to_arcade && state.dirs && state.dirs.arcade){
    const label = getExitLabelOnce("road_to_arcade", "顺着叮声走");
    btn(label, () => go("arcade"), "sub");
  }

  if (here === "market" && u.market_to_arcade && state.dirs && state.dirs.arcade){
    const label = getExitLabelOnce("market_to_arcade", "挤过去");
    btn(label, () => go("arcade"), "sub");
  }

  if (here === "diner" && u.diner_to_water && state.dirs && state.dirs.water){
    const label = getExitLabelOnce("diner_to_water", "从后门出去");
    btn(label, () => go("water"), "sub");
  }

  if (here === "arcade" && u.arcade_to_water && state.dirs && state.dirs.water){
    const label = getExitLabelOnce("arcade_to_water", "跟着海味走");
    btn(label, () => go("water"), "sub");
  }

  if (here === "water" && u.water_to_market && state.dirs && state.dirs.market){
    const label = getExitLabelOnce("water_to_market", "顺着吆喝走");
    btn(label, () => go("market"), "sub");
  }
}

// —— 文本池：开场 / 站一会儿 / 走路 —— //
const INTRO_POOL = [
  ["你站在这里。\n这里不像目的地，更像旅途中被放慢的一段。", "你摸了摸口袋：还有一点零钱。"],
  ["风很轻，路很长。\n你把脚步放在地上，像放下一件小事。", "你身上还有一些零钱。"],
  ["你醒来似的，站在路边。\n世界不吵，像刚擦过一遍。", "你确认了一下口袋：够用一阵子。"],
  ["路面有一点潮。\n你不知道从哪来，但你知道自己要往前走。", "零钱在口袋里发出很小的声响。"],
  ["你停在一段不急的时间里。\n周围很真实，真实得像梦。", "你还有一些零钱。"],
  ["你在路上。\n这句话本身，就够你走一会儿。", "你摸到几枚零钱。"]
];

const STAND_POOL = {
  dawn: [
    "你站着，没动。风从你身边过去。",
    "你看了一眼天色，像确认自己还在同一天里。",
    "你把手插进口袋，指尖碰到一枚硬币的边。",
    "你让时间先走两步，你再跟上。",
    "你站在这里，像给自己留了一个空白。"
  ],
  day: [
    "你站着，没动。风从你身边过去。",
    "你听见自己的呼吸。很轻，很稳。",
    "你盯着路面看了一会儿：尘土里有细小的亮点。",
    "你想起一件事，又决定先不想。",
    "你站在这里，像给自己留了一个空白。"
  ],
  dusk: [
    "你站着，没动。光从脚边慢慢变软。",
    "你看了一会儿远处，像在把今天收尾。",
    "风把影子拉长，你也跟着慢下来。",
    "你想写一句，又决定先留着。",
    "你站在这里，像给自己留了一个空白。"
  ],
  night: [
    "你站着，没动。夜色不催你走。",
    "夜里连脚步声都像别人的。你不急着证明什么。",
    "你站着，听见远处一声很小的门响。",
    "你忽然不太想说话。",
    "你站在这里，像给自己留了一个空白。"
  ],
  weird: [
    "你站着。\n……\n你本来想往后看一眼。算了。",
    "你盯着自己的影子。影子没动。你先移开视线。",
    "你站了很久。\n然后你决定：就到这里。"
  ]
};

const WALK_BASE = {
  dawn: [
    "你沿着路走了一会儿。天色像刚对齐。",
    "你往前走。清晨的风很薄。",
    "你走过一段安静的距离。"
  ],
  day: [
    "你沿着路走了一会儿。",
    "你把脚步放慢了一点，路也跟着慢下来。",
    "你走着走着，心里那点杂音变轻了。"
  ],
  dusk: [
    "你沿着路走了一会儿。光在脚边慢慢变软。",
    "你往前走。黄昏把每一步都放轻。",
    "你走过一段不急的距离。"
  ],
  night: [
    "你沿着路走了一会儿。夜把路拉得更长。",
    "你往前走。风里有一点冷意。",
    "你走着走着，周围更安静了。"
  ]
};

const WALK_ADD = {
  any: [
    "路边草叶上挂着水，像刚哭过又擦干。",
    "你闻到一点面包的味道，很快又散了。",
    "有只鸟从你头顶掠过去，影子很薄。",
    "你听见水声，像有人把远处轻轻打开。",
    "你踩到一小块石子，咔的一声，挺真实。",
    "你看见远处有人影晃了一下——也许只是热气。",
    "你把呼吸放慢了一点，心也跟着慢下来。"
  ],
  weird: [
    "你走过一个转角，忽然觉得自己已经走过这里。\n你眨了眨眼，这种感觉就没了。",
    "你听见自己的脚步声晚了半拍。\n……\n你不去追这件事。"
  ]
};

// === CH1 更远处：路更空，风更硬，湿气更近 ===
const CH1_WALK_BASE = {
  dawn: [
    "更远处的清晨很薄。风像刚醒。",
    "天亮得很慢。你听见水声声在远处挪动。",
    "你走着，脚下的石子比来路那边更硬。"
  ],
  day: [
    "风把话吹散了。你也不想把它们捡回来。",
    "更远处的白天有点亮，但不热。",
    "你看见硬边。像一条很长的肩膀。"
  ],
  dusk: [
    "黄昏让水面更平。平得像在忍。",
    "灯还没亮。你已经闻到湿气。",
    "你走过旧空架，铁锈味像一句没说完的话。"
  ],
  night: [
    "夜里的更远处很空。空得像只剩声音。",
    "你听见风穿过栈桥，像有人在试门。",
    "灯不亮也像在照。你走得更慢。"
  ]
};

const CH1_WALK_ADD = {
  any: [
    "你把衣领拉高一点。风还是进来。",
    "湿气贴在鼻尖，像一句很短的提醒。",
    "你看见一段绳子被水声打湿，又晾干。",
    "远处有人搬动铁桶，声音很轻。",
    "你踩到一片湿木屑，鞋底发出细小的响。",
    "你突然想起来路的水声，像想起一个房间。",
    "你停一下，又继续走。像把心放回口袋。"
  ],
  weird: [
    "你走过一个转角，风向突然换了。\n你像被谁轻轻拨了一下。",
    "你听见水声声像在叫你的名字。\n但你不记得自己叫什么。"
  ]
};


function intro() {
  const pick = rand(INTRO_POOL);
  log(pick[0]);
  log(pick[1], "fade");
  updateStatus();
  updateLocations();
  
}



function catSellFlow(){
  clearActions();
  log("你翻了翻背包。","fade");
  const items = listSellables();
  if (!items.length){ log("什么也没有。","fade"); btn("返回", main, "sub"); return; }
  items.forEach(({i,it})=>{
    btn(`${it.name}${it.count?` ×${it.count}`:""}`, ()=>catSellConfirm(i));
  });
  btn("返回", main, "sub");
}
function catSellConfirm(idx){
  const it = state.inv && state.inv[idx];
  clearActions();
  if (!it){
    log("你翻了翻。东西不见了。","fade");
    btn("返回", catSellFlow, "sub");
    return;
  }
  const price = it.price||1;
  log("他看了一眼。","fade");
  log(String(price), "fade");
  if (chance(0.7)) log(rand(CAT_TRADE_LINES.sell), "fade");
  btn("就这一条", ()=>{
    state.coins = (state.coins||0)+price;
    // decrement stack or remove
    if (it.count && it.count>1){ it.count -= 1; }
    else { state.inv.splice(idx,1); }
    applyStateEvent(1,0);
    save(); main();
  });
  btn("再卖一条", ()=>{
    state.coins = (state.coins||0)+price;
    if (it.count && it.count>1){ it.count -= 1; }
    else { state.inv.splice(idx,1); }
    applyStateEvent(1,0);
    save(); catSellFlow();
  });
  btn("返回", catSellFlow, "sub");
}
function catGiftFlow(){
  clearActions();
  log("你翻了翻背包。","fade");
  const items = listSellables();
  if (!items.length){ log("什么也没有。","fade"); btn("返回", main, "sub"); return; }
  items.forEach(({i,it})=>{
    btn(`${it.name}${it.count?` ×${it.count}`:""}`, ()=>{
      // give one
      if (it.count && it.count>1){ it.count -= 1; }
      else { state.inv.splice(i,1); }
      log("他接过来，看了一眼。","fade");
      if (it.type==="smoke"){ applyStateEvent(0,+2); }
      save(); main();
    });
  });
  btn("返回", main, "sub");
}


function npcInvEntries(){
  const out = [];
  const isArr = Array.isArray(state.inv);
  if (isArr){
    // array style: [{type,name,price,count}]
    (state.inv||[]).forEach((it)=>{
      if (!it || !it.name) return;
      const count = it.count ? it.count : 1;
      const type = it.type || (FISH_SET && FISH_SET.has(it.name) ? "fish" : (it.name.includes("烟") ? "smoke" : (it.name==="面包" ? "food" : "misc")));
      const price = (it.price!=null) ? it.price : (type==="fish" && FISH_PRICE ? (FISH_PRICE[it.name]||1) : 0);
      out.push({name: it.name, type, count, price});
    });
    return out;
  }
  // object style: { "银鳞": 2, "面包": 1, ... }
  const inv = state.inv || {};
  Object.keys(inv).forEach(name=>{
    const count = inv[name]||0;
    if (count<=0) return;
    let type = "misc";
    if (typeof FISH_SET!=="undefined" && FISH_SET && FISH_SET.has(name)) type="fish";
    else if (name.includes("烟")) type="smoke";
    else if (name==="面包") type="food";
    const price = (type==="fish" && typeof FISH_PRICE!=="undefined" && FISH_PRICE) ? (FISH_PRICE[name]||1) : 0;
    out.push({name, type, count, price});
  });
  return out;
}

function decInvOne(name, typeHint){
  // returns true if removed
  if (Array.isArray(state.inv)){
    const inv = state.inv||[];
    const idx = inv.findIndex(it=>it && it.name===name);
    if (idx<0) return false;
    const it = inv[idx];
    if (it.count && it.count>1) it.count -= 1;
    else inv.splice(idx,1);
    return true;
  }
  const inv = state.inv || {};
  if (!inv[name]) return false;
  inv[name] = Math.max(0, (inv[name]||0) - 1);
  if (inv[name]===0) delete inv[name];
  return true;
}

function catOpenBag(){
  clearActions();
  log("你翻了翻背包。", "fade");
  const items = npcInvEntries().filter(x=> x.type==="fish" || x.type==="smoke" || x.type==="food");
  if (!items.length){
    log("什么也没有。", "fade");
    btn("返回", openCat, "sub");
    return;
  }
  items.forEach(it=>{
    const label = it.count>1 ? `${it.name} ×${it.count}` : it.name;
    btn(label, ()=>catBagItemMenu(it));
  });
  btn("返回", openCat, "sub");
}

function catBagItemMenu(it){
  clearActions();
  const label = it.count>1 ? `${it.name} ×${it.count}` : it.name;
  log(label, "fade");

  if (it.type==="fish"){
    btn("卖", ()=>catSellConfirmItem(it), "primary");
  } else if (it.type==="smoke"){
    btn("送", ()=>catGiftConfirmItem(it), "primary");
  } else if (it.type==="food"){
    btn("送", ()=>catGiftConfirmItem(it), "primary");
  }
  btn("返回", catOpenBag, "sub");
}


const CAT_TRADE_LINES = {
  sell: ["他掂了掂。","他看了一眼。","他没说话，只是点了一下烟。","烟灰落在水边。","他把视线挪开了一点。"],
  sellMany: ["够了。","你急什么。","他把烟往一边弹了弹。"],
  gift: ["他接过来，看了一眼。","他闻了闻，像在确认什么。","他把东西收起来，动作很轻。"],
  smokeGift: ["他把烟夹住，停了一下。","他没道谢。烟味更近了。"],
  fishGift: ["他抬眼看了你一秒。","他把鱼放到一边。水声没变。"]
};

function catSellConfirmItem(it){
  clearActions();
  const price = it.price||1;
  log("他看了一眼。", "fade");
  log(String(price), "fade");

  const sellOne = ()=>{
    if (!state.meta) state.meta = {};
    state.meta.catSellCount = (state.meta.catSellCount||0)+1;
    if (decInvOne(it.name, it.type)){
      state.coins = (state.coins||0) + price;
      if ((state.meta.catSellCount||0) >= 3 && chance(0.35)) log(rand(CAT_TRADE_LINES.sellMany), "fade");
      applyStateEvent(1,0);
      save();
      return true;
    }
    return false;
  };

  btn("就这一条", ()=>{ if (!sellOne()) log("你翻了翻。东西不见了。","fade"); openCat(); }, "primary");
  btn("再卖一条", ()=>{ if (!sellOne()) log("你翻了翻。东西不见了。","fade"); catOpenBag(); }, "sub");
  btn("算了", ()=>catBagItemMenu(it), "sub");
}

function catGiftConfirmItem(it){
  clearActions();
  log("你要把这个留下吗？", "fade");
  btn("送", ()=>{
    if (!decInvOne(it.name, it.type)){
      log("你翻了翻。东西不见了。","fade");
      openCat(); return;
    }
    log(rand(CAT_TRADE_LINES.gift), "fade");
    if (it.type==="smoke" && chance(0.8)) log(rand(CAT_TRADE_LINES.smokeGift), "fade");
    if (it.type==="smoke") applyStateEvent(0,+2);
    save();
    openCat();
  }, "primary");
  btn("算了", ()=>catBagItemMenu(it), "sub");
}

function showNPCCodex(){
  // v8：补上“熟悉度/记忆”展示（含安全屋 NPC）
  ensureNPCMemory();

  // 特殊：猫&鹿仍保留原来的“位置感”
  state.meta = state.meta || {}; state.meta.catIrrit = state.meta.catIrrit||0;
  const catLoc = "水边（常在）";
  let deerLoc = "路上（不确定）";
  if (state.here === "road" && state.meta.deerHere) deerLoc = "路上（附近）";
  if (state.meta.deerLastSeen) deerLoc = `路上（上次：${state.meta.deerLastSeen}）`;

  const n = state.meta.npc || {};
  const metNew = n.met || {};
  const listNew = Object.keys(NPC_DEFS).filter(id=>metNew[id]).map(id=>{
    const a = npcAffinity(id);
    const stars = "★".repeat(Math.min(3, Math.floor(a/1))) + "☆".repeat(Math.max(0, 3-Math.min(3, Math.floor(a/1))));
    return { id, name: NPC_DEFS[id].name, a, stars };
  });

  let metClassic = [];
  if (state.meta){
    if (Array.isArray(state.meta.metNPC)){
      metClassic = state.meta.metNPC.slice();
    } else if (state.meta.metNPC && typeof state.meta.metNPC === "object"){
      metClassic = Object.keys(state.meta.metNPC).filter(k=>state.meta.metNPC[k]);
    }
  }

  let html = `<div class='drawerTitle'>NPC图鉴</div>`;
  html += `<p class='small'>他们不一定会等你，但他们会记得你来过。</p>`;

  // 真结局进度（NPC / 地图）
  try{
    const p2 = getTrueEndingProgress();
    html += `<div class='card' style='margin:10px 0; padding:12px;'>`;
    html += `<div><b>真结局进度</b></div>`;
    html += `<div class='small' style='color:#666; margin-top:6px;'>NPC：${p2.npcSeen}/${p2.npcTotal} · 地图：${p2.mapSeen}/${p2.mapTotal}</div>`;
    if (p2.npcSeen < p2.npcTotal){
      const miss = TRUE_ENDING_REQUIRED_NPCS.filter(n=>!state.meta.npcSeen[n]);
      html += `<details style='margin-top:8px;'><summary class='small' style='color:#666; cursor:pointer;'>还没见到：${miss.length}人</summary>`;
      html += `<div class='small' style='color:#666; margin-top:6px;'>${miss.map(escapeHTML).join(" · ")}</div>`;
      html += `</details>`;
    }
    if (p2.mapSeen < p2.mapTotal){
      html += `<div class='small' style='color:#666; margin-top:6px;'>还没走完：${p2.mapTotal - p2.mapSeen}处</div>`;
    }
    html += `</div>`;
  }catch(e){}

  html += `<div class='card' style='margin:10px 0; padding:12px;'>`;
  html += `<div><b>路与水边</b></div>`;
  html += `<div class='small' style='color:#666; margin-top:6px;'>• 水边摊的猫：${escapeHTML(catLoc)}<br>• 路上的鹿：${escapeHTML(deerLoc)}</div>`;
  html += `</div>`;

  html += `<div class='card' style='margin:10px 0; padding:12px;'>`;
  html += `<div><b>安全屋附近</b> <span class='small' style='color:#666;'>(熟悉度 ★)</span></div>`;
  if (!listNew.length){
    html += `<p class='small' style='color:#666; margin-top:8px;'>你还没有在走廊里记住任何人。</p>`;
  } else {
    html += `<div style='margin-top:8px; display:flex; flex-direction:column; gap:6px;'>`;
    listNew.forEach(x=>{
      html += `<div style='display:flex; justify-content:space-between; gap:10px; flex-wrap:wrap;'>
        <div>• ${escapeHTML(x.name)}</div>
        <div class='small' style='color:#666;'>${escapeHTML(x.stars)}</div>
      </div>`;
    });
    html += `</div>`;
  }
  html += `</div>`;

  if (metClassic.length){
    html += `<div class='card' style='margin:10px 0; padding:12px;'>`;
    html += `<div><b>你见过的人</b></div>`;
    html += `<div class='small' style='color:#666; margin-top:8px;'>${metClassic.map(escapeHTML).join(" · ")}</div>`;
    html += `</div>`;
  }

  openDrawer(html);
}





const ITEM_REACT = {
  "汽水": {lines:["你喝了一口，气泡在舌尖炸开。","甜味很亮，停了一下。","你打了个小嗝。"], toast:["气泡把你叫醒一点"]},
  "咖啡": {lines:["你喝了一口，苦味很直。","热从胃里往上走。","你把杯子握紧了一下。"], toast:["苦味让人清醒"]},
  "热茶": {lines:["你抿了一口，热气贴着喉咙。","茶味很淡。","你呼出一口白气。"], toast:["身体回来了些"]},
  "烤红薯": {lines:["你掰开它，热气冒出来。","烫得你换了一下手。","甜味慢慢爬上来。"], toast:["胃里暖了一点"]},
  "泡面": {lines:["你吸了一口面，烫得很认真。","汤味很熟悉。","你把碗靠近一点。"], toast:["饥饿缓了一点"]},
  "味噌汤": {lines:["你喝了一口，咸味把人拉回来。","味噌的香在鼻子里停着。"], toast:["精神安静一点"]},
  "清汤面": {lines:["你夹起面，热气绕到脸边。","汤很清，正好。"], toast:["饥饿缓了一点"]},
  "白粥": {lines:["你喝了一口，淡得像雾。","它慢慢落下去。"], toast:["胃里没那么空"]},
  "烤土豆": {lines:["皮裂开，热气冒出来。","你咬下去，很扎实。"], toast:["身体回来了些"]},
  "巧克力": {lines:["它在舌头上化开。","甜得很快。"], toast:["精神安静一点"]},
  "酸奶": {lines:["酸味让你眯了一下眼。","你把杯子刮得很干净。"], toast:["思绪清一点"]},
  "烟熏小鱼": {lines:["烟味贴在指尖。","你嚼得很慢。"], toast:["饥饿缓了一点"]},
  "咸得发苦的汤": {lines:["你尝了一口，就停住。","咸得发苦。你没说。"], toast:["思绪有点乱"]},
  "没有味道的汤": {lines:["你喝下去，但像什么也没发生。","你看着空碗，眨了一下眼。"], toast:["说不清发生了什么"]}
};

const EAT_REACT = {
  food: [
    "你咬了一口。",
    "碎屑落在指尖。",
    "你慢慢嚼着，像把时间嚼回去一点。",
    "热气从喉咙往下走。",
    "味道很普通，正好。",
    "你把最后一口吞下去。"
  ],
  drink: [
    "你喝了一口。",
    "杯壁烫手，你换了一下手。",
    "苦味停了一下。",
    "气泡在舌尖散开。",
    "热从胃里往上走。",
    "你抿了一下，像在确认自己还在。"
  ],
  fail: [
    "你尝了一口，就停住。",
    "你还是咽下去一点。",
    "味道不太对，但你不说。",
    "你把它放下，像放下一个念头。"
  ],
  util: [
    "你把它收拾好。",
    "你确认它还在。",
    "你把它放回口袋底。"
  ]
};
function statusToast(hd, ed, sd){
  const parts=[];
  if (hd<0) parts.push("饥饿缓了一点");
  if (hd>0) parts.push("更饿了");
  if (ed>0) parts.push("身体回来了些");
  if (ed<0) parts.push("更累了");
  if (sd>0) parts.push("精神安静一点");
  if (sd<0) parts.push("思绪有点乱");
  if (parts.length) toast(parts.join(" · "));
}

function useItemMenu(){
  clearActions();
  log("你翻了翻随身。", "fade");
  const names = Object.keys(state.inv||{}).filter(n=>invCount(n)>0);
  const usable = names.filter(n=>{
    const d=itemDef(n);
    return d && (d.hunger!=null || d.energy!=null || d.sanity!=null);
  });
  if (!usable.length){
    log("没什么能立刻派上用场的。", "fade");
    btn("返回", main, "sub");
    return;
  }
  usable.forEach(n=>{
    const d=itemDef(n);
    btn(`${n} ×${invCount(n)}`, ()=>{
      invDec(n,1);
      if (d.hunger!=null){
        // hunger lower is better
        const delta = d.hunger; // negative reduces hunger
        if (delta<0) state.hunger = Math.max(0, state.hunger + delta);
        if (delta>0) state.hunger = Math.min(MAX_HUNGER, state.hunger + delta);
      }
      if (d.energy!=null){
        const delta = d.energy;
        state.energy = Math.max(0, Math.min(MAX_ENERGY, state.energy + delta));
      }
      if (d.sanity!=null){
        // sanity stored in state.mind maybe; fallback to applyStateEvent
        applyStateEvent(0, d.sanity);
      }
      const typ = (d && d.type) ? d.type : "util";
      const isFail = (d && d.tags && d.tags.includes("失败物"));
      const sp = ITEM_REACT[n];
      if (sp && sp.lines && sp.lines.length){
        const line = rand(sp.lines);
        const second = (d && d.note && chance(0.45)) ? d.note : "";
        log(line + (second ? (" " + second) : ""), "fade");
        // item-specific toast has priority (still subtle)
        if (sp.toast && sp.toast.length) toast(rand(sp.toast));
        else statusToast(d.hunger||0, d.energy||0, d.sanity||0);
      } else {
        const pool = isFail ? EAT_REACT.fail : (typ==="drink" ? EAT_REACT.drink : (typ==="food" ? EAT_REACT.food : EAT_REACT.util));
        const first = rand(pool);
        const second = (d && d.note && chance(0.55)) ? d.note : "";
        log(first + (second ? (" " + second) : ""), "fade");
        statusToast(d.hunger||0, d.energy||0, d.sanity||0);
      }
      save(); main();
    }, "sub");
  });
  btn("算了", main, "sub");
}


function showStatus() {
  const p = getPlayerProfile();
  const g = ({ male:"男", female:"女", unsaid:"不说" }[p.gender] || "不说");
  const look = (p.look||"").trim();

  openDrawer(`<p class='small'>你停下来，确认自己还够不够用。</p>
     <p>名字：${escapeHtml(state.playerName||"无名")}</p>
     <p>语气：${toneLabel(playerToneKey())}</p>
     <p>性别：${g}</p>
     <p>外貌：${look ? escapeHtml(look) : "<span class='small'>（没写）</span>"}</p>
     <hr/>
     <p>零钱：${state.coins}</p>
     <p class='small'>把鼠标放在条上，会看到具体数值。</p>
     <p><button onclick="showAdmin()">管理员（测试）</button></p>
     <p><button onclick="archiveAndReset()">归档并重新开始</button>
        <button onclick="hardReset()">重新开始</button></p>`);
}

function clamp(n, a, b){ return Math.max(a, Math.min(b, n)); }

function showSettings(){
  state.settings = state.settings || {};
  const rate = clamp(Number(state.settings.timeRate||1), 0.5, 2);
  state.settings.timeRate = rate;

  const reduceFx = !!state.settings.reduceFx;
  const focusLog = !!state.settings.focusLog;
  const linePause = (typeof state.settings.linePause === "boolean") ? state.settings.linePause : true;
  const gentle   = (typeof state.settings.metaGentle === "boolean") ? state.settings.metaGentle : true;
  const freq     = (state.settings.metaFreq||"low");

  save();

  const freqLabel = (v)=> (v==="high"?"高":(v==="mid"?"中":"低"));
  const checked = (v)=> (v? "checked":"");

  const html = `
    <div class='drawerTitle'>设置</div>
    <p class='small'>你把手指停在界面上，慢慢调一调节奏。</p>

    <div class='card' style='margin:10px 0; padding:12px;'>
      <div><b>游戏时间速度</b> <span class='small' style='color:#666;'>(动作消耗的时间倍率)</span></div>
      <div class='small' style='color:#666;'>当前：<span id='set_rate_label'>${rate.toFixed(1)}x</span></div>
      <input type='range' min='0.5' max='2' step='0.1' value='${rate}'
        oninput='setTimeRate(this.value)'>
    </div>

    <div class='card' style='margin:10px 0; padding:12px;'>
      <div><b>可访问性</b> <span class='small' style='color:#666;'>(看得更舒服一点)</span></div>
      <div style='margin-top:8px; display:flex; flex-direction:column; gap:8px;'>
        <label style='display:flex; gap:8px; align-items:center;'>
          <input type='checkbox' ${checked(reduceFx)} onchange='setReduceFx(this.checked)'>
          <span>减少动效（关闭 meta 淡入淡出、关键词强调）</span>
        </label>

        <label style='display:flex; gap:8px; align-items:center;'>
          <input type='checkbox' ${checked(gentle)} onchange='setMetaGentle(this.checked)'>
          <span>柔和提示模式（meta 更像耳语，不像警告）</span>
        </label>

        <label style='display:flex; gap:8px; align-items:center;'>
          <input type='checkbox' ${checked(focusLog)} onchange='setFocusLog(this.checked)'>
          <span>专注显示（隐藏历史，只看当前触发文本）</span>
        </label><div style='margin-top:10px; padding-top:10px; border-top:1px dashed rgba(0,0,0,.12);'>
          <div><b>文本播放</b> <span class='small' style='color:#666;'>(读起来更像游戏)</span></div>
          <div style='margin-top:8px; display:flex; gap:12px; flex-wrap:wrap;'>
            <label style='display:flex; gap:6px; align-items:center;'>
              <input type='radio' name='textMode' value='auto' ${(state.settings.textMode||"auto")==="auto"?"checked":""} onchange='setTextMode(this.value)'>自动慢放
            </label>
            <label style='display:flex; gap:6px; align-items:center;'>
              <input type='radio' name='textMode' value='tap' ${(state.settings.textMode||"auto")==="tap"?"checked":""} onchange='setTextMode(this.value)'>点击继续
            </label>
          </div>

          <label style='display:flex; gap:8px; align-items:center; margin-top:8px;'>
            <input type='checkbox' ${checked(!!state.settings.fastForward)} onchange='setFastForward(this.checked)'>
            <span>按住空格/长按鼠标快进</span>
          </label>

          <label style='display:flex; gap:8px; align-items:center; margin-top:6px;'>
            <input type='checkbox' ${checked(!!state.settings.autoPlay)} onchange='setAutoPlay(this.checked)'>
            <span>自动播放（仅“点击继续”模式：会自动推进下一句）</span>
          </label>

          <div style='margin-top:8px; display:flex; gap:10px; flex-wrap:wrap;'>
            <button onclick='toggleHistory(true)' style='padding:6px 10px; border:1px solid var(--border); background:#fff; border-radius:10px; cursor:pointer;'>打开回放</button>
            <span class='small' style='color:#666;'>（回放不写入存档）</span>
          </div>
        </div>



        <label style='display:flex; gap:8px; align-items:center;'>
          <input type='checkbox' ${checked(linePause)} onchange='setLinePause(this.checked)'>
          <span>逐条慢放（连续文本会自动停一下）</span>
        </label>

      </div>
    </div>

    <div class='card' style='margin:10px 0; padding:12px;'>
      <div><b>Meta 出现频率</b> <span class='small' style='color:#666;'>(默认：低)</span></div>
      <div class='small' style='color:#666; margin-top:6px;'>当前：${freqLabel(freq)}</div>
      <div style='margin-top:8px; display:flex; gap:10px; flex-wrap:wrap;'>
        <label style='display:flex; gap:6px; align-items:center;'>
          <input type='radio' name='metaFreq' value='low' ${freq==="low"?"checked":""} onchange='setMetaFreq(this.value)'>低
        </label>
        <label style='display:flex; gap:6px; align-items:center;'>
          <input type='radio' name='metaFreq' value='mid' ${freq==="mid"?"checked":""} onchange='setMetaFreq(this.value)'>中
        </label>
        <label style='display:flex; gap:6px; align-items:center;'>
          <input type='radio' name='metaFreq' value='high' ${freq==="high"?"checked":""} onchange='setMetaFreq(this.value)'>高
        </label>
      </div>
      <p class='small' style='margin-top:10px;color:#666;'>提示：Meta 只会在幕间/梦境/关键抉择/极少数“停下时”出现；调高频率只会让这些时刻更容易遇到它。</p>
    </div>


    <div class='card' style='margin:10px 0; padding:12px;'>
      <div><b>存档</b> <span class='small' style='color:#666;'>(建议在大改前先备份)</span></div>
      <div class='row' style='margin-top:10px; gap:10px; flex-wrap:wrap;'>
        <button class='btn sub' onclick='exportSave()'>导出（复制）</button>
        <button class='btn sub' onclick='importSave()'>导入（覆盖）</button>
      </div>
      <p class='small' style='margin-top:10px; color:#666;'>导出会尝试复制到剪贴板；导入会覆盖当前存档（请先备份）。</p>
    </div>

  `;
  openDrawer(html);
}


function setTimeRate(v){
  const rate = clamp(Number(v)||1, 0.5, 2);
  state.settings.timeRate = rate;
  save();
  const elLabel = document.getElementById("set_rate_label");
  if (elLabel) elLabel.textContent = rate.toFixed(1) + "x";
  updateStatus();
}


function setReduceFx(v){
  state.settings = state.settings || {};
  state.settings.reduceFx = !!v;
  save();
  try{ applyUISettings(); }catch(e){}
  updateStatus();
}

function setFocusLog(v){
  state.settings = state.settings || {};
  state.settings.focusLog = !!v;
  save();
  updateStatus();
}

function setLinePause(v){
  state.settings = state.settings || {};
  state.settings.linePause = !!v;
  save();
  updateStatus();
}

function setTextMode(v){
  state.settings = state.settings || {};
  const mode = (v === "tap") ? "tap" : "auto";
  state.settings.textMode = mode;
  save();
  try{ _updateLogUX(); }catch(e){}
  try{ _scheduleAutoPlay(); }catch(e){}
  updateStatus();
}

function setFastForward(v){
  state.settings = state.settings || {};
  state.settings.fastForward = !!v;
  save();
  updateStatus();
}

function setAutoPlay(v){
  state.settings = state.settings || {};
  state.settings.autoPlay = !!v;
  save();
  try{ _scheduleAutoPlay(); }catch(e){}
  updateStatus();
}
function setMetaGentle(v){
  state.settings = state.settings || {};
  state.settings.metaGentle = !!v;
  save();
  try{ applyUISettings(); }catch(e){}
  updateStatus();
}

function setMetaFreq(v){
  state.settings = state.settings || {};
  const val = String(v||"low");
  state.settings.metaFreq = (["low","mid","high"].includes(val) ? val : "low");
  save();
  updateStatus();
}

function showNotebook() {
  let html = "<p class='small'>你把记事本摊开。</p>";
  if (!state.notes.length) html += "<p class='small'>纸页很干净。你合上它。</p>";
  else state.notes.forEach(n => html += `<p>${n}</p>`);
  openDrawer(html);
}


function itemCategory(name){
  if (typeof FISH_PRICE!=="undefined" && FISH_PRICE && FISH_PRICE[name]!=null) return "鱼";
  const d=itemDef(name);
  if (!d) return "杂物";
  if (d.type==="drink") return "饮料";
  if (d.type==="food") return "食物";
  if (d.type==="ing") return "食材";
  if (d.type==="tool") return "工具";
  if (d.tags && d.tags.includes("鱼")) return "鱼";
  if (d.type==="meta") return "偏移";
  return "杂物";
}
function itemUseHint(name){
  const d=itemDef(name);
  if (!d) return "";
  const bits=[];
  const cat=itemCategory(name);
  if (cat==="食物" || cat==="饮料"){
    bits.push("可食用");
    const hd = d.hunger||0;
    const ed = d.energy||0;
    const sd = d.sanity||0;
    const eff=[];
    if (hd) eff.push(hd<0?`饥饿↓${Math.abs(hd)}`:`饥饿↑${hd}`);
    if (ed) eff.push(ed>0?`体力↑${ed}`:`体力↓${Math.abs(ed)}`);
    if (sd) eff.push(sd>0?`精神↑${sd}`:`精神↓${Math.abs(sd)}`);
    if (eff.length) bits.push(eff.join(" "));
  }
  if (cat==="食材") bits.push("可做饭");
  if (cat==="鱼") bits.push("可卖 / 可给猫");
  if (cat==="工具") bits.push("会影响成功率");
  // gift hints (soft, no values)
  if (name==="烟" || (d.tags && d.tags.includes("烟"))) bits.push("猫会收下");
  if (cat==="食物" || cat==="饮料" || (d.tags && d.tags.includes("料理"))) bits.push("鹿可能会收下");
  if (isSellable(name)) bits.push("可卖");
  return bits.join(" · ");
}


function showBag(cat) {
  state.meta = state.meta || {};
  const items = Object.entries(state.inv||{}).filter(([_, v]) => v > 0).map(([k,v])=>({k,v,cat:itemCategory(k),hint:itemUseHint(k)}));
  const cats = ["全部","食物","饮料","食材","鱼","工具","杂物","偏移"];
  const cur = cat || (state.meta.bagCat || "全部");
  state.meta.bagCat = cur;

  let header = "<div class='drawerTitle'>随身</div>";
  header += "<div class='actionsRow'>";
  cats.forEach(c=>{
    const cls = (c===cur) ? "btn primary" : "btn sub";
    header += `<button class='${cls}' onclick='showBag("${c}")'>${c}</button>`;
  });
  header += "</div>";

  let html = header;
  html += "<p class='small'>你翻了翻随身的东西。</p>";

  const list = (cur==="全部") ? items : items.filter(x=>x.cat===cur);
  if (!list.length){
    html += "<p class='small'>这一页很空。</p>";
    openDrawer(html);
    return;
  }

  list.sort((a,b)=>a.cat.localeCompare(b.cat)).forEach(it=>{
    const hint = it.hint ? `<span class='small' style='color:#666;'>${it.hint}</span>` : "";
    html += `<div style="padding:6px 0;border-bottom:1px solid #eee;">
      <div><b>${it.k}</b> ×${it.v}</div>
      ${hint ? `<div>${hint}</div>` : ""}
    </div>`;
  });

  openDrawer(html);
}



function showCodex() {
  // v8：把“图鉴”用于收纳 meta 梦句（NPC 图鉴仍单独保留）
  try{
    showDreamBook();
  }catch(e){
    openDrawer("<p class='small'>梦的图鉴未能打开。</p>");
  }
}

// per-location actions
const locationActions = {
  road: () => { 
    btn("沿着路走", walk, "primary"); 
    // 序章：走了一段还没停下时，给一次“坐十秒/点火”的入口（只出现一次）
    if (inPrologue() && state.flags && state.flags.prologueStopBtnPending){
      btn("坐十秒", prologueSitTenSeconds, "ghost");
      btn("把火点起来", ()=>{ campfireMenu(); }, "ghost");
      state.flags.prologueStopBtnPending = false;
      save();
    }

    if (inPrologue()) btn("摸摸口袋里的湿纸", prologuePocketHint, "sub");
    btn("生火", campfireMenu, "sub");
    if ((state.meta && state.meta.chapter!==1) && (state.flags && state.flags.prologueReady) && invCount("潮湿票根")>0){
      btn("往更远处走", enterChapter1, "primary");
    }
    // 呼吸入口在菜单抽屉中（openMenuHub）
  },
  water: () => { 
    btn("钓鱼", fish, "primary");
    btn("沿岸走一段", shiftWaterProfile, "sub");
    if (inCh1() && state.meta && state.meta.netHere) btn("看一眼修网鹭", openNetMender, "sub");
  },
  market: () => { 
    btn("逛摊位", marketMenu, "primary");
    btn("听吆喝", marketListenChatter, "sub");
    if (inCh1() && state.meta && state.meta.saltHere) btn("看一眼盐摊", openSaltMaker, "sub"); 
  },
  diner: () => { 
    btn("进小馆", dinerMenu, "primary");
    btn("看窗外", dinerLookWindow, "sub");
  },
  arcade: () => { 
    btn("街机对战", arcadeRogue, "primary");
    btn("玩老虎机", arcadeSlot, "sub");
    btn("听一会儿硬币声", arcadeListen, "sub");
    btn("看一眼修机狐狸", openArcadeFox, "sub");
  },
  inn: () => { 
    ensureDreamState();
    const inDream = !!(state.flags && state.flags.inDream);
    if (inDream){
      dreamActions();
      return;
    }
    // 清醒：安全屋/休息点
    safeHouseActions();
  }
};

function logUnlockOnce(key, lines, note) {
  if (state.meta.unlockLogged[key]) return;
  state.meta.unlockLogged[key] = true;
  lines.forEach((t, i) => log(t, i === 0 ? "fade" : "fade"));
  if (note && Array.isArray(state.notes) && !state.notes.includes(note)) state.notes.push(note);
}


/* =========================================================
   安全屋 · 灯塔值班室（永远可回） + 日记/贴纸/留言板 + NPC 记忆
   目标：允许玩家“不推进剧情，只是待着”
   ========================================================= */

// —— 轻量工具：复制到剪贴板（file:// 下可能失败，提供降级）——
function copyText(text){
  const t = String(text||"");
  try{
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(t).then(()=>toast("已复制")).catch(()=>{ try{ prompt("复制这段：", t); }catch(e){} });
    } else {
      try{ prompt("复制这段：", t); }catch(e){}
    }
  }catch(e){
    try{ prompt("复制这段：", t); }catch(e2){}
  }
}

function ensureSafeHouseCore(){
  state.meta = state.meta || {};
  state.flags = state.flags || {};
  state.meta.safeHouse = state.meta.safeHouse || {};
  const sh = state.meta.safeHouse;
  if (typeof sh.visits !== "number") sh.visits = 0;
  if (typeof sh.lastArriveAt !== "number") sh.lastArriveAt = -1;
  if (typeof sh.lastHallDay !== "string") sh.lastHallDay = "";
  sh.board = sh.board || {};
  if (typeof sh.board.day !== "string") sh.board.day = "";
  if (typeof sh.board.theme !== "string") sh.board.theme = "";
  if (typeof sh.board.rumor !== "string") sh.board.rumor = "";
  if (typeof sh.board.task !== "string") sh.board.task = "";
  if (!Array.isArray(sh.board.user)) sh.board.user = [];
  // 活动起始日（用于“周主题”）
  if (typeof state.meta.campaignStartDay !== "string" || !state.meta.campaignStartDay){
    state.meta.campaignStartDay = dayKey();
  }
}

function ensureDiaryCore(){
  state.meta = state.meta || {};
  state.meta.diary = state.meta.diary || {};
  const d = state.meta.diary;
  if (typeof d.promptDay !== "string") d.promptDay = "";
  if (typeof d.promptText !== "string") d.promptText = "";
  if (!Array.isArray(d.entries)) d.entries = [];
}

function ensureStickerCore(){
  state.meta = state.meta || {};
  state.meta.stickers = state.meta.stickers || {};
  const s = state.meta.stickers;
  if (typeof s.nextId !== "number") s.nextId = 1;
  if (!Array.isArray(s.owned)) s.owned = [];
  if (typeof s.frags !== "number") s.frags = 0;
  if (typeof s.lastClaimDay !== "string") s.lastClaimDay = "";
  if (!Array.isArray(s.titles)) s.titles = [];
}

function grantFrags(n=1, reason=""){
  ensureStickerCore();
  const s = state.meta.stickers;
  s.frags = Math.max(0, (s.frags||0) + (Number(n)||0));
  if (n>0 && reason) toast(`获得碎片 +${n}（${reason}）`);
  save();
}

function claimDailySticker(){
  ensureStickerCore();
  const s = state.meta.stickers;
  const today = dayKey();
  if (s.lastClaimDay === today){
    toast("今天已经登记过了。");
    return;
  }
  s.lastClaimDay = today;
  const id = String(s.nextId||1).padStart(3,"0");
  s.nextId = (s.nextId||1) + 1;
  const sticker = `贴纸#${id}`;
  s.owned.push(sticker);

  // 少量碎片作为“称号线索”
  if (chance(0.65)) s.frags = (s.frags||0) + 1;

  save();
  log(`你把一枚小小的贴纸按进本子：${sticker}。`, "fade");
  if (chance(0.5)) log("它不说明什么，只是证明你今天来过。", "fade");
  updateStatus();
}

function ensureNPCMemory(){
  state.meta = state.meta || {};
  state.meta.npc = state.meta.npc || {};
  const n = state.meta.npc;
  n.met = n.met || {};
  n.aff = n.aff || {};
  n.lastTalkDay = n.lastTalkDay || {};
  n.unlock = n.unlock || {};
}

function npcBaseId(id){
  id = String(id||"");
  id = id.replace(/__c\d+__.*$/,'');
  id = id.replace(/_c\d+$/,'');
  return id;
}

// ====== Chapter-scoped helpers (避免 NPC 跨章重复出现) ======
function _ch(){
  try{
    if (typeof curChapter === "function") return Number(curChapter()) || 1;
  }catch(e){}
  return Number(state && state.chapter) || 1;
}
function npcIdScoped(id){
  id = String(id||"").trim();
  if (!id) return id;
  // already scoped: base__c#__place
  if (/__c\d+__/.test(id)) return id;
  // legacy scoped: base_c#
  if (/_c\d+$/.test(id)) return id;
  const ch = _ch();
  const place = String(state && state.here ? state.here : "nowhere");
  return `${id}__c${ch}__${place}`;
}
function getNpcDefScoped(id){
  id = npcIdScoped(id);
  if (NPC_DEFS[id]) return NPC_DEFS[id];

  // 新格式：base__c#__place
  let m = id.match(/^(.*)__c(\d+)__(.*)$/);
  if (m && NPC_DEFS[m[1]]){
    const baseId = m[1];
    const base = NPC_DEFS[baseId];
    const ch = Number(m[2]) || 1;
    const place = m[3] || "";
    const placeHint = (window.PLACE_DISPLAY_NAME && PLACE_DISPLAY_NAME[place]) ? PLACE_DISPLAY_NAME[place] : "";
    const nameHint = placeHint ? ("·" + placeHint) : ("·第" + ch + "章");
    NPC_DEFS[id] = Object.assign({}, base, { name: (base.name || "旅人") + nameHint });
    return NPC_DEFS[id];
  }

  // 旧格式：base_c#（兼容存档）
  m = id.match(/^(.*)_c(\d+)$/);
  if (m && NPC_DEFS[m[1]]){
    const baseId = m[1];
    const base = NPC_DEFS[baseId];
    const ch = Number(m[2]) || 1;
    const placeHint = (window.PLACE_DISPLAY_NAME && PLACE_DISPLAY_NAME[state.here]) ? PLACE_DISPLAY_NAME[state.here] : "";
    const nameHint = placeHint ? ("·" + placeHint) : ("·第" + ch + "章");
    NPC_DEFS[id] = Object.assign({}, base, { name: (base.name || "旅人") + nameHint });
    return NPC_DEFS[id];
  }

  return NPC_DEFS[id];
}
const NPC_DEFS = {
  keeper: {
    name: "值班员",
    base: [
      "她把玻璃擦到一半，抬眼看了你一下：回来了。",
      "她指了指暖壶：热水在。杯子自己找。",
      "她说：鞋底不要太湿。地会记仇。"
    ],
    unlock: [
      "她说：你每次进门都先看灯。像在确认世界还在。",
      "她把一枚旧钥匙放在桌角：上楼也行。别太吵。",
      "她说：你要是想留下些什么，留言板上留一行就够。"
    ]
  },
  postman: {
    name: "传信人",
    base: [
      "邮袋撞在墙上发出一声闷响。他说：路上风大，字会掉。",
      "他递给你一张空明信片：写不写都行。空着也算一封信。",
      "他说：我只是转手。别把我当目的地。"
    ],
    unlock: [
      "他问：你现在更像在走，还是更像在回？",
      "他说：有人托我带一句话给你——『先把这一口气留住。』",
      "他把邮戳按得很轻：今天这页，就算盖过了。"
    ]
  },
  collector: {
    name: "收藏摊主",
    base: [
      "他摆着一排小东西：瓶盖、扣子、短绳头。每样都像故事的尾巴。",
      "他看了看你的口袋：别急着扔。旅途最会长出碎片。",
      "他说：你想换什么？称号？一句话？还是一张更干净的纸。"
    ],
    unlock: [
      "他说：凑够碎片，我就给你一个可以挂在身上的名字。",
      "他笑了一下：你不需要很多。两三样就能证明你来过。",
      "他低声说：有些梦句，收起来才不会伤人。"
    ]
  },
  shadow: {
    name: "走廊影子",
    base: [
      "有人从你身后走过，像一段被剪掉的时间。",
      "你听见鞋跟轻敲，像在提醒你：你还在这里。",
      "灯影晃了一下。你以为那是海。"
    ],
    unlock: [
      "他（或她）说：[meta]你不用证明你是谁。[/meta]",
      "他说：[meta]别把每一步都走成任务。[/meta]",
      "他说：[meta]你可以回头，但不要回去。[/meta]"
    ]
  }
};

function npcAffinity(id){
  ensureNPCMemory();
  const n = state.meta.npc;
  return Number(n.aff[id]||0) || 0;
}

function npcTalk(id){
  ensureNPCMemory();
  ensureSafeHouseCore();

  id = npcIdScoped(id);
  const def = getNpcDefScoped(id);
  if (!def) { log("你看见一个人，但你记不住他的样子。", "fade"); return; }

  const n = state.meta.npc;
  n.met[id] = true;
  try{ markNPCSeen(def.name); }catch(e){}

  const today = dayKey();
  let gain = 0;
  if (n.lastTalkDay[id] !== today){
    n.lastTalkDay[id] = today;
    gain = 1;
    n.aff[id] = npcAffinity(id) + 1;
  }

  const a = npcAffinity(id);
  const unlocked = a >= 3;

  // 选一条台词：优先未出现过的
  n._seen = n._seen || {};
  n._seen[id] = n._seen[id] || { base:[], unlock:[] };

  function pick(poolKey, pool){
    const seen = n._seen[id][poolKey] || [];
    const candidates = pool.filter(x=>!seen.includes(x));
    const line = (candidates.length ? rand(candidates) : rand(pool));
    if (!seen.includes(line)) seen.push(line);
    // 限制缓存长度
    if (seen.length > 12) seen.shift();
    n._seen[id][poolKey] = seen;
    return line;
  }

  let line = "";
  if (unlocked && def.unlock && def.unlock.length){
    // 影子系的 unlock 可能包含 [meta]；允许它作为世界语言出现
    line = pick("unlock", def.unlock);
  } else {
    line = pick("base", def.base);
  }

  log(`【${def.name}】` + line, "fade");
  if (gain){
    // 轻量奖励：熟悉到一定程度给一点碎片/权限
    if (npcBaseId(id) === "keeper" && a === 3 && !n.unlock.keeperUpstairs){
      n.unlock.keeperUpstairs = true;
      grantFrags(1, "熟悉了一点");
      log("她把一枚旧钥匙放到桌角。", "fade");
      log("你明白了：楼上也许可以去。", "fade");
    }
    if (npcBaseId(id) === "postman" && a === 3 && !n.unlock.postcard){
      n.unlock.postcard = true;
      grantFrags(1, "收到一张空白");
      invAdd("空明信片", 1);
      log("他把一张空明信片塞给你。", "fade");
    }
    if (npcBaseId(id) === "collector" && a === 3 && !n.unlock.collectorTrade){
      n.unlock.collectorTrade = true;
      grantFrags(1, "学会交换");
      log("他把一只小盒子推过来：碎片可以换名字。", "fade");
    }
  }

  save();
}

const SAFEHOUSE_ARRIVE_POOL = [
  "桌上那盏灯换了个角度。光更低，像更容易说话。",
  "窗缝里卡着一点盐味。你不知道它从哪来。",
  "暖壶的金属外壁有水珠。你指尖碰到它，凉了一下。",
  "地板有一条浅浅的擦痕，像有人拖着椅子想了很久。",
  "你闻到一点旧纸味。像有人把某一页翻了又翻。",
  "墙角的潮气比昨天更重。你不去解释它。",
  "门扣轻响。你忽然觉得：能回来就够了。",
  "你把鞋摆齐。鞋尖朝外——像给自己留退路。",
  "你看见桌角压着一张纸。上面留着一个空白：_____。",
  "灯光照到杯沿，你才发现杯口有一圈很浅的唇印。"
];

const SAFEHOUSE_SIT_POOL = [
  "你坐下去。椅子吱一声，又安静。",
  "你把手贴在杯壁上，热慢慢回到指尖。",
  "窗外的风把雨推得更斜。玻璃像在练习呼吸。",
  "你听见远处的水声声，像一个城市被放小。",
  "你盯着灯。灯也盯着你。你们都不说话。",
  "你把一张纸对折，又摊开。折痕像路。",
  "你想起了_____. 但你不急着补完。",
  "你把____塞进口袋。动作很小，像在安慰自己。",
  "你决定把____留在这里。留不留都可以。",
  "杯底敲到桌面，声音很轻。像有人在敲门，又不想打扰。",
  "潮味贴在衣服上。你也不急着换。",
  "你听见楼上传来一点脚步声——可能只是木头在变形。",
  "光从窗帘边漏进来，像一条细线，慢慢走。",
  "你把脚趾动了动，确认自己还在身体里。",
  "你看见水珠从玻璃上滑下去。它走得比你认真。",
  "你把目光放空一会儿。世界没有立刻要求你。",
  "你想起一段路：不是目的地，只是一段路。",
  "你把杯子转了半圈。杯沿的热变得均匀。",
  "你听见有人在走廊咳了一声，又像什么都没发生。",
  "你靠着墙。墙很冷，但可靠。",
  "你突然明白：今天不必表现得很勇敢。",
  "你把一口气留住。再慢慢放掉。"
];

const SAFEHOUSE_BREW_POOL = [
  ["你把热水倒进杯里。", "白气升起来，又贴回杯壁。", "你闻到一点淡淡的茶味。"],
  ["你把杯子握紧。", "热从掌心往上走。", "你终于想起自己也需要水。"],
  ["你在壶里翻出一包茶。", "纸边有点软，像被潮气摸过。", "你把它放进去，像放下一句话。"],
  ["你倒了一点热水，又停住。", "你听见水声声在杯里转。", "今天的胃不需要太多解释。"]
];

const BOARD_THEME_POOL = [
  "到达与安放", "相遇与交换", "迷路与梦", "告别与纪念",
  "不急着证明", "把路折起来", "把东西放下", "只做一件小事"
];

const BOARD_RUMOR_POOL = [
  "有人说：雾里有一条更短的路，但走过的人都记不清。",
  "有人说：灯塔的灯会记住每一个回来的脚步。",
  "有人说：把票根夹进本子里，梦就会少一点刺。",
  "有人说：别在夜里数硬币。硬币会数你。",
  "有人说：海边的屋檐下有人在等一封从未寄出的信。",
  "有人说：如果听见自己的名字，不必回头。",
  "有人说：有些地方越像目的地，越不该停太久。",
  "有人说：走得慢的人，鞋底更干净。"
];

const BOARD_TASK_POOL = [
  "如果你愿意：写下一句今天的提示句，哪怕只写一个词。",
  "如果你愿意：把一件小物放在桌上，拍照或画下来。",
  "如果你愿意：在路上停一下，听三秒钟的声音。",
  "如果你愿意：回到这里，什么都不做。"
];

function daysBetween(a, b){
  // a/b: YYYY-MM-DD
  try{
    const pa = a.split("-").map(Number);
    const pb = b.split("-").map(Number);
    const da = new Date(pa[0], pa[1]-1, pa[2]).getTime();
    const db = new Date(pb[0], pb[1]-1, pb[2]).getTime();
    return Math.floor((db - da) / (24*3600*1000));
  }catch(e){ return 0; }
}

function getWeekTheme(){
  ensureSafeHouseCore();
  const start = state.meta.campaignStartDay;
  const today = dayKey();
  const diff = Math.max(0, daysBetween(start, today));
  const week = Math.floor(diff / 7) + 1;
  const idx = (week-1) % 4;
  const themes = [
    { title:"第1周：到达与安放", desc:"把东西放下，把路认出来。"},
    { title:"第2周：相遇与交换", desc:"留一句话，换一张更干净的纸。"},
    { title:"第3周：迷路与梦", desc:"允许错位，允许慢半拍。"},
    { title:"第4周：告别与纪念", desc:"把某一页夹好，然后继续走。"}
  ];
  return { week, ...themes[idx] };
}

const PROMPT_OBJECTS = [
  "潮湿票根","一枚硬币","一只空杯","鞋带头","一张褶皱纸","玻璃上的水珠","旧钥匙","一段短绳"
];
const PROMPT_EMOTIONS = [
  "想停下","有点发冷","忽然安心","微微心虚","不想解释","想回头又不想回去","把声音放轻"
];
const PROMPT_ACTIONS = [
  "把东西放在桌上","把手插进兜里","把鞋摆齐","把灯关小一点","把门轻轻带上","写下一句话","把____留给明天"
];

function generateDailyPrompt(){
  const obj = rand(PROMPT_OBJECTS);
  const emo = rand(PROMPT_EMOTIONS);
  const act = rand(PROMPT_ACTIONS);
  return `今日提示句：${obj} / ${emo} / ${act}。`;
}

function ensureDailyPrompt(){
  ensureDiaryCore();
  const d = state.meta.diary;
  const today = dayKey();
  if (d.promptDay !== today || !d.promptText){
    d.promptDay = today;
    d.promptText = generateDailyPrompt();
    // 自动留一条“空白提示”到历史里（不算玩家写的）
    save();
  }
  return d.promptText;
}

function ensureBoardDaily(){
  ensureSafeHouseCore();
  const sh = state.meta.safeHouse;
  const today = dayKey();
  if (sh.board.day !== today){
    sh.board.day = today;
    sh.board.theme = rand(BOARD_THEME_POOL);
    // 传言：优先用“章节化安全屋/休息点”的池，避免地点错位
    let rumor = rand(BOARD_RUMOR_POOL);
    try{
      const ch = (state.meta && typeof state.meta.chapter === "number") ? state.meta.chapter : 0;
      if (ch > 0 && window.CHAPTER_RUMOR_POOL && CHAPTER_RUMOR_POOL[ch] && Array.isArray(CHAPTER_RUMOR_POOL[ch].inn) && CHAPTER_RUMOR_POOL[ch].inn.length){
        rumor = rand(CHAPTER_RUMOR_POOL[ch].inn);
      }
    }catch(e){}
    sh.board.rumor = rumor;
    sh.board.task  = rand(BOARD_TASK_POOL);
    save();
  }
}

// —— 今日打卡目标（每天 2 条，可领取奖励）——
// 目标设计原则：
// 1) 必须可完成（不依赖 RNG 成败）；
// 2) 既能在序章完成，也能在章节脚手架里完成；
// 3) 输出能作为 OC 打卡“行动记录”。
function ensureDailyGoals(){
  state.meta = state.meta || {};
  const today = dayKey();
  state.meta.dailyGoals = state.meta.dailyGoals || {};
  const dg = state.meta.dailyGoals;
  if (dg.day !== today || !Array.isArray(dg.goals) || dg.goals.length !== 2){
    dg.day = today;
    dg.claimed = false;
    dg.goals = genDailyGoals();
    save();
  }
  // 规范化字段（兼容旧存档/临时字段）
  dg.goals.forEach(g=>{
    if (!g || typeof g !== "object") return;
    if (typeof g.done !== "boolean") g.done = false;
    if (typeof g.type !== "string") g.type = "action";
  });
  return dg;
}

function genDailyGoals(){
  const dirs = state.dirs || {};
  // 目标 1：去一个可到达地点（尽量不要是当前所在）
  let places = Object.keys(dirs).filter(p=>dirs[p] && p !== "inn");
  if (!places.length) places = ["road"];
  const here = state.here || "road";
  const candidates = (places.length > 1) ? places.filter(p=>p !== here) : places;
  const dest = rand(candidates.length ? candidates : places);

  // 目标 2：做一件“可选择完成”的事
  const acts = [];
  acts.push({ type:"action", key:"stand" });
  acts.push({ type:"action", key:"look" });
  acts.push({ type:"action", key:"sleep" });
  acts.push({ type:"action", key:"diary" });
  if (dirs.water) acts.push({ type:"action", key:"fish", place:"water" });

  // 让“地点目标”和“行为目标”尽量不重复（如果可选）
  let actPick = rand(acts);
  if (acts.length > 1 && actPick.place && actPick.place === dest){
    const alt = acts.filter(a=>!(a.place && a.place === dest));
    if (alt.length) actPick = rand(alt);
  }

  return [
    { id:`visit_${dest}`, type:"visit", place:dest, done:false },
    { id:`do_${actPick.key||"act"}`, ...actPick, done:false }
  ];
}

function dailyGoalText(g){
  const pn = (p)=> (placeName && placeName[p]) ? placeName[p] : p;
  if (!g) return "";
  if (g.type === "visit"){
    return `到 ${pn(g.place)} 走走（到达即可）`;
  }
  if (g.type === "action"){
    switch(String(g.key||"")){
      case "fish":
        return `在 ${pn("water")} 钓一次鱼（不论成败）`;
      case "stand":
        return "站一会儿（让自己慢下来）";
      case "look":
        return "环顾一下（或看一眼周围）";
      case "sleep":
        return `在 ${pn("inn")} 休息一下（小憩/住一晚都算）`;
      case "diary":
        return "写一段日记（或留一句话）";
      default:
        return "做一件小事";
    }
  }
  return "做一件小事";
}

function dailyGoalsAllDone(){
  const dg = ensureDailyGoals();
  return Array.isArray(dg.goals) && dg.goals.length && dg.goals.every(x=>x && x.done);
}

function dailyMark(kind, payload){
  // kind: "visit" / "action"
  try{
    const dg = ensureDailyGoals();
    if (!dg || !Array.isArray(dg.goals)) return;

    const here = state.here || "road";
    let changed = false;

    dg.goals.forEach(g=>{
      if (!g || g.done) return;

      if (g.type === "visit" && kind === "visit"){
        if (payload && payload.place === g.place){
          g.done = true; changed = true;
          log(`（今日目标完成）${dailyGoalText(g)}`, "fade");
        }
        return;
      }

      if (g.type === "action" && kind === "action"){
        const key = payload && payload.key;
        if (!key) return;

        // diary：写日记 / 留言都算
        if (g.key === "diary" && (key === "diary" || key === "boardmsg")){
          g.done = true; changed = true;
          log(`（今日目标完成）${dailyGoalText(g)}`, "fade");
          return;
        }

        if (g.key !== key) return;

        // 有地点约束时：必须在对应地点完成（sleep 例外：睡觉入口都在 inn）
        if (g.place && g.place !== "any" && g.place !== here && key !== "sleep") return;

        g.done = true; changed = true;
        log(`（今日目标完成）${dailyGoalText(g)}`, "fade");
      }
    });

    if (changed){
      save();
      if (dailyGoalsAllDone() && !dg.claimed){
        toast("今日两条都完成了：去留言板领取奖励。");
      }
    }
  }catch(e){}
}

function claimDailyGoalsReward(){
  ensureDailyGoals();
  ensureStickerCore();
  const dg = state.meta.dailyGoals;
  if (!dg || !Array.isArray(dg.goals)) return;

  if (!dg.goals.every(g=>g && g.done)){
    toast("还没完成今日两条目标。");
    return;
  }
  if (dg.claimed){
    toast("今天已经领过了。");
    return;
  }
  dg.claimed = true;

  // 奖励：碎片 +2（用于称号/留言，不影响主线）
  grantFrags(2, "今日目标");
  // 很小的硬币补贴（可无）
  state.coins = (state.coins||0) + 1;
  toast("奖励：硬币 +1");

  save();
  // 若正在看留言板，刷新内容
  try{ openDrawer(bulletinHTML()); }catch(e){}
}

// 每次进入安全屋时追加一句“变化”（由 goImmediate 调用）
function safeHouseOnArriveLog(){
  try{ ensureGameClock(); }catch(e){}
  ensureSafeHouseCore();
  ensureBoardDaily();
  ensureDailyPrompt();

  const sh = state.meta.safeHouse;
  const nowMin = (state.meta.gameClock && typeof state.meta.gameClock.minutes === "number") ? state.meta.gameClock.minutes : 0;
  if (sh.lastArriveAt === nowMin) return;
  sh.lastArriveAt = nowMin;
  sh.visits = (sh.visits||0) + 1;

  state.flags.safehouseVisited = true;

  // 每次进门一条短变化，不抢主叙事
  log(rand(SAFEHOUSE_ARRIVE_POOL), "fade");

  // 极低概率：门口的“关键抉择”式 meta（受频率影响，但不刷屏）
  if (chance(0.05 * metaFreqFactor())) {
    maybeMetaLine("choice", "你可以在这里待着。也可以出门。");
  }

  save();
}

// —— 安全屋交互（locationActions.inn 会调用）——
function safeHouseActions(){
  ensureSafeHouseCore();
  ensureBoardDaily();
  ensureDailyPrompt();
  ensureStickerCore();
  ensureNPCMemory();

  // Primary: 泡一杯热的
  btn("泡一杯热的", safeHouseBrew, "primary");

  // Sub: 待着/看板/写日记/整理背包/走廊
  btn("坐一会儿", safeHouseSit, "sub");
  btn("看看留言板", showBulletinBoard, "sub");
  btn("写在日记里", showDiary, "sub");
  btn("整理背包", ()=>{ showBag(); }, "sub");
  btn("听见走廊说话", safeHouseHallway, "sub");

  // NPC：值班员常在
  btn("和值班员说句话", ()=>npcTalk("keeper"), "sub");

  // 轻量休息
  btn("小睡一下", safeHouseNap, "sub");
  btn("休息（小憩/住一晚）", innMenu, "ghost");

  // 解锁：上楼（值班员熟悉度>=3）
  if (state.meta.npc && state.meta.npc.unlock && state.meta.npc.unlock.keeperUpstairs){
    btn("上楼看一眼", safeHouseUpstairs, "sub");
  }

  // 贴纸登记（每天一次）
  btn("登记一次打卡", claimDailySticker, "ghost");
}

function safeHouseBrew(){
  clearActions();
  advanceGameMinutes(8);
  const lines = rand(SAFEHOUSE_BREW_POOL);
  lines.forEach(l=>log(l,"fade"));
  applyRest(+1, 0, []);
  // 很轻的“意识到”：只在停下类场景出现
  if (chance(0.06 * metaFreqFactor())) maybeMetaLine("realize", "你不需要把每一步都走得很用力。", 0.06);
  btn("把杯子放下", main, "sub");
  save();
}

function safeHouseSit(){
  clearActions();
  advanceGameMinutes(10);
  log(rand(SAFEHOUSE_SIT_POOL), "fade");
  applySanity(+1, []);
  // 停下时的 rare meta
  if (chance(0.08 * metaFreqFactor())) maybeMetaLine("realize", rand([
    "你不是为了来而来。",
    "今天就到这里也可以。",
    "路会等你。"
  ]), 0.08);
  btn("继续待着", safeHouseSit, "sub");
  btn("起身", main, "primary");
  save();
}

function safeHouseNap(){
  clearActions();
  advanceGameMinutes(45);
  try{ dailyMark("action", { key:"sleep", place:"inn" }); }catch(e){}
  applyRest(+3, 0, [
    "你躺下去。被子有点潮，但很轻。",
    "你把眼睛闭上。世界没催你。"
  ]);
  markRested();
  unlockAchievement("在安全屋歇过");
  btn("醒了", main, "primary");
  save();
}

function safeHouseUpstairs(){
  clearActions();
  advanceGameMinutes(12);
  log("你沿着窄楼梯上去。木头每一步都响一下。", "fade");
  log(rand([
    "楼上有一扇小窗。你看见远处的雾在移动，像有人在翻页。",
    "楼上堆着旧箱子。你不打开——你只是确认它们在。",
    "楼上很安静。你听见自己的呼吸，像听见另一条路。"
  ]), "fade");
  if (chance(0.35)) grantFrags(1, "楼上带回一点");
  btn("下楼", main, "primary");
  save();
}

function safeHouseHallway(){
  clearActions();
  advanceGameMinutes(4);
  ensureNPCMemory();
  ensureStickerCore();
  ensureBoardDaily();

  // 每天第一次“走廊”更容易遇到人；后续更像听见风
  const today = dayKey();
  ensureSafeHouseCore();
  const sh = state.meta.safeHouse;
  const firstToday = (sh.lastHallDay !== today);
  sh.lastHallDay = today;

  const roll = Math.random();
  if (firstToday && roll < 0.45){
    npcTalk("postman");
    if (chance(0.55)) grantFrags(1, "收到一句话");
  } else if (firstToday && roll < 0.78){
    npcTalk("collector");
    if (chance(0.35)) grantFrags(1, "换来一点线索");
  } else if (roll < 0.9){
    // 影子：可能吐 meta
    const a = npcAffinity("shadow");
    if (a < 3 && chance(0.6)) {
      // 先给普通句
      log("走廊尽头有人影晃了一下，又不见了。", "fade");
      state.meta.npc.aff.shadow = a + 1;
    } else {
      // unlock meta 句
      npcTalk("shadow");
      state.meta.npc.aff.shadow = Math.max(a, 3);
    }
  } else {
    // 纯氛围：板上的传言漏出来
    const shb = state.meta.safeHouse.board;
    log("你听见有人低声说话。", "fade");
    log("像是从留言板背后漏出来的：", "fade");
    log("“" + (shb && shb.rumor ? shb.rumor : rand(BOARD_RUMOR_POOL)) + "”", "fade");
  }

  save();
  btn("回到屋里", main, "primary");
}

// —— 留言板 / 公告板（可在任何地点打开；安全屋里更像它）——
function bulletinHTML(){
  ensureSafeHouseCore();
  ensureBoardDaily();
  ensureDailyPrompt();
  ensureStickerCore();
  ensureNPCMemory();
  ensureDailyGoals();

  const sh = state.meta.safeHouse;
  const s  = state.meta.stickers;
  const d  = state.meta.diary;
  const wt = getWeekTheme();

  const weatherLine = (()=> {
    try{
      const t = nowTimeInfo();
      const w = journeyWeatherLabel();
      return `现在是${t.label}，${w}。`;
    }catch(e){
      return "天气不急。";
    }
  })();

  const userMsgs = (sh.board.user||[]).slice().reverse().slice(0, 8);
  const userHTML = userMsgs.length ? userMsgs.map(x=>{
    const when = escapeHTML(x.when||"");
    const txt  = escapeHTML(x.text||"");
    return `<div class='card' style='margin:6px 0; padding:10px;'><div class='small' style='color:#666;'>${when}</div><div>${txt}</div></div>`;
  }).join("") : `<p class='small' style='color:#666;'>还没有人把一句话留在这里。</p>`;

  const canLeave = (s.frags||0) >= 3;

  const dg = state.meta.dailyGoals || { goals:[], claimed:false };
  const dgGoals = Array.isArray(dg.goals) ? dg.goals : [];
  const dgDone = dgGoals.filter(g=>g && g.done).length;
  const dgAll = dgGoals.length && dgGoals.every(g=>g && g.done);
  const dgCanClaim = dgAll && !dg.claimed;
  const dgStatus = dg.claimed ? "已领取" : (dgCanClaim ? "可领取" : `${dgDone}/2`);
  const dgListHTML = dgGoals.length ? dgGoals.map(g=>{
    const mark = g.done ? "✅" : "⬜";
    return `<div class='small' style='color:#666; margin-top:4px;'>${mark} ${escapeHTML(dailyGoalText(g))}</div>`;
  }).join("") : `<p class='small' style='color:#666;'>（今天的目标还没写好。）</p>`;

  const freqLabel = (v)=> (v==="high"?"高":(v==="mid"?"中":"低"));
  const freq = (state.settings && state.settings.metaFreq) ? String(state.settings.metaFreq) : "low";

  return `
    <div class='drawerTitle'>留言板</div>
    <p class='small'>这里不催你。这里把东西放好。</p>

    <div class='card' style='margin:10px 0; padding:12px;'>
      <div><b>今日</b> <span class='small' style='color:#666;'>(${escapeHTML(sh.board.day)})</span></div>
      <div style='margin-top:6px;'>${escapeHTML(weatherLine)}</div>
      <div class='small' style='color:#666; margin-top:6px;'>主题：${escapeHTML(sh.board.theme||"")}</div>
    </div>

    <div class='card' style='margin:10px 0; padding:12px;'>
      <div><b>今日提示句</b></div>
      <div style='margin-top:6px;'>${escapeHTML(d.promptText||"")}</div>
      <div class='menuRow' style='margin-top:10px;'>
        <button onclick='copyText(${JSON.stringify(d.promptText||"")})'>复制提示句</button>
        <button onclick='showDiary()'>写在日记里</button>
      </div>
    </div>

    <div class='card' style='margin:10px 0; padding:12px;'>
      <div><b>传言</b></div>
      <div style='margin-top:6px;'>${escapeHTML(sh.board.rumor||"")}</div>
    </div>

    <div class='card' style='margin:10px 0; padding:12px;'>
      <div><b>你可以做一件小事</b></div>
      <div style='margin-top:6px;'>${escapeHTML(sh.board.task||"")}</div>
    </div>

    <div class='card' style='margin:10px 0; padding:12px;'>
      <div style='display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;'>
        <div><b>今日打卡目标</b></div>
        <div class='small' style='color:#666;'>${escapeHTML(dgStatus)}</div>
      </div>
      <div style='margin-top:6px;'>${dgListHTML}</div>
      <div class='menuRow' style='margin-top:10px;'>
        <button ${dgCanClaim?"":"disabled"} onclick='claimDailyGoalsReward()'>领取奖励（碎片+2）</button>
      </div>
      <div class='small' style='color:#666; margin-top:8px;'>提示：两条都完成再领；每天刷新。</div>
    </div>

    <div class='card' style='margin:10px 0; padding:12px;'>
      <div><b>本周主题</b> <span class='small' style='color:#666;'>(${escapeHTML(wt.title)})</span></div>
      <div class='small' style='color:#666; margin-top:6px;'>${escapeHTML(wt.desc)}</div>
    </div>

    <div class='card' style='margin:10px 0; padding:12px;'>
      <div style='display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;'>
        <div><b>贴纸与碎片</b></div>
        <div class='small' style='color:#666;'>贴纸：${(s.owned||[]).length}　碎片：${s.frags||0}</div>
      </div>
      <div class='menuRow' style='margin-top:10px;'>
        <button onclick='claimDailySticker()'>登记一次打卡</button>
        <button onclick='openStickerTrade()'>去找收藏摊主</button>
      </div>
      <div class='small' style='color:#666; margin-top:8px;'>提示：碎片用于换“称号”或留言权限；不影响主线。</div>
    </div>

    <div class='card' style='margin:10px 0; padding:12px;'>
      <div style='display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;'>
        <div><b>留言</b></div>
        <div class='small' style='color:#666;'>需要碎片 ≥ 3 才能留一句话</div>
      </div>
      <div class='menuRow' style='margin-top:10px;'>
        <button ${canLeave?"":"disabled"} onclick='leaveBoardMessage()'>留一句话</button>
      </div>
      ${canLeave?`<p class='small' style='color:#666;margin-top:8px;'>你可以留一句话，不署名也可以。</p>`:`<p class='small' style='color:#666;margin-top:8px;'>你还差一点碎片。没关系，先坐一会儿。</p>`}
      <div style='margin-top:10px;'>${userHTML}</div>
    </div>

    <p class='small' style='color:#666;margin-top:8px;'>Meta 频率：${freqLabel(freq)}（在设置里可调）</p>
  `;
}

function showBulletinBoard(){
  openDrawer(bulletinHTML());
}

function leaveBoardMessage(){
  ensureSafeHouseCore();
  ensureStickerCore();
  const s = state.meta.stickers;
  if ((s.frags||0) < 3){
    toast("碎片不够。");
    return;
  }
  let txt = "";
  try{ txt = prompt("留一句话（不超过 60 字）：",""); }catch(e){}
  txt = String(txt||"").trim();
  if (!txt) return;

  // 消耗碎片（轻微成本）
  s.frags = Math.max(0, (s.frags||0) - 3);

  const sh = state.meta.safeHouse;
  sh.board.user = sh.board.user || [];
  sh.board.user.push({ when: dayKey(), text: txt });
  // 限制长度
  if (sh.board.user.length > 40) sh.board.user.shift();

  try{ dailyMark("action", { key:"boardmsg" }); }catch(e){}

  save();
  openDrawer(bulletinHTML());
}

function openStickerTrade(){
  ensureStickerCore();
  ensureNPCMemory();
  const s = META[K("stickers")];
  const n = META[K("npc")];
  const unlocked = n && n.unlock && n.unlock.collectorTrade;

  const titles = [
    { name:"灯下人", cost:5, desc:"你学会在灯下停一下。" },
    { name:"回声收藏", cost:8, desc:"你把一些声音收起来，不让它们咬人。" },
    { name:"不急的旅人", cost:12, desc:"你走得慢，但你会回来。" }
  ];

  let html = `<div class='drawerTitle'>收藏摊主</div>`;
  html += `<p class='small'>他把盒子打开一点点：碎片可以换一个名字。</p>`;
  if (!unlocked){
    html += `<p class='small' style='color:#666;'>（你们还不够熟。多在走廊遇见他几次。）</p>`;
    openDrawer(html);
    return;
  }

  html += `<div class='card' style='margin:10px 0; padding:12px;'>碎片：${s.frags||0}</div>`;
  titles.forEach(t=>{
    const can = (s.frags||0) >= t.cost;
    const have = (s.titles||[]).includes(t.name);
    html += `<div class='card' style='margin:8px 0; padding:12px;'>
      <div style='display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;'>
        <div><b>${escapeHTML(t.name)}</b> <span class='small' style='color:#666;'>（${t.cost} 碎片）</span></div>
        <div class='small' style='color:#666;'>${have?"已拥有":""}</div>
      </div>
      <div class='small' style='color:#666; margin-top:6px;'>${escapeHTML(t.desc)}</div>
      <div class='menuRow' style='margin-top:10px;'>
        <button ${(!can||have)?"disabled":""} onclick='buyTitle(${JSON.stringify(t.name)}, ${t.cost})'>兑换</button>
      </div>
    </div>`;
  });

  openDrawer(html);
}

function buyTitle(name, cost){
  ensureStickerCore();
  const s = state.meta.stickers;
  const n = String(name||"").trim();
  const c = Number(cost)||0;
  if (!n || c<=0) return;
  if ((s.frags||0) < c){ toast("碎片不够。"); return; }
  if ((s.titles||[]).includes(n)){ toast("已经拥有。"); return; }
  s.frags -= c;
  s.titles.push(n);
  save();
  toast("获得称号：" + n);
  openStickerTrade();
}

// —— 日记 / 速写本 —— 
function diaryHTML(){
  ensureDiaryCore();
  ensureDailyPrompt();
  ensureStickerCore();

  const d = state.meta.diary;
  const s = state.meta.stickers;

  const entries = (d.entries||[]).slice().reverse().slice(0, 12);
  const list = entries.length ? entries.map(e=>{
    const when = escapeHTML(e.when||"");
    const text = escapeHTML(e.text||"");
    return `<div class='card' style='margin:6px 0; padding:10px;'><div class='small' style='color:#666;'>${when}</div><div>${text}</div></div>`;
  }).join("") : `<p class='small' style='color:#666;'>纸页很干净。你可以不写。</p>`;

  return `
    <div class='drawerTitle'>日记 / 速写本</div>
    <p class='small'>你把本子摊开。纸有点潮，但还能写。</p>

    <div class='card' style='margin:10px 0; padding:12px;'>
      <div><b>今日提示句</b></div>
      <div style='margin-top:6px;'>${escapeHTML(d.promptText||"")}</div>
      <div class='menuRow' style='margin-top:10px;'>
        <button onclick='copyText(${JSON.stringify(d.promptText||"")})'>复制提示句</button>
        <button onclick='writeDiaryEntry()'>写一段</button>
      </div>
      <div class='small' style='color:#666;margin-top:8px;'>贴纸：${(s.owned||[]).length}　碎片：${s.frags||0}</div>
    </div>

    <div>${list}</div>
  `;
}

function showDiary(){
  openDrawer(diaryHTML());
}

function writeDiaryEntry(){
  ensureDiaryCore();
  ensureDailyPrompt();
  const d = state.meta.diary;
  let txt = "";
  try{ txt = prompt("写一段（建议 60 字以内）：", ""); }catch(e){}
  txt = String(txt||"").trim();
  if (!txt) return;
  d.entries = d.entries || [];
  d.entries.push({ when: dayKey(), text: txt, prompt: d.promptText||"" });
  if (d.entries.length > 80) d.entries.shift();
  try{ dailyMark("action", { key:"diary" }); }catch(e){}
  save();
  openDrawer(diaryHTML());
}

// —— 梦的图鉴：记录 meta 行 —— 
function ensureDreamBook(){
  state.meta = state.meta || {};
  state.meta.dreamBook = state.meta.dreamBook || {};
  const b = state.meta.dreamBook;
  if (!Array.isArray(b.entries)) b.entries = [];
}

function recordDreamLine(text){
  ensureDreamBook();
  const t = String(text||"").replace(/\s+/g," ").trim();
  if (!t) return;

  // 去重：和上一条一样就不记
  const arr = state.meta.dreamBook.entries;
  const last = arr.length ? arr[arr.length-1] : null;
  if (last && last.text === t) return;

  let at = "";
  let day = "";
  try{
    ensureGameClock();
    at = formatGameClock();
    const total = Math.max(0, state.meta.gameClock.minutes || 0);
    day = "第" + (Math.floor(total/(24*60))+1) + "天";
  }catch(e){}
  const place = state.here || "";
  arr.push({ text:t, at, day, place });
  if (arr.length > 160) arr.shift();
  save();
}

function showDreamBook(){
  ensureDreamBook();
  const arr = (state.meta.dreamBook.entries||[]).slice().reverse();
  let html = `<div class='drawerTitle'>梦的图鉴</div>`;
  html += `<p class='small'>你把那些断句收起来。它们不解释，只是存在。</p>`;
  if (!arr.length){
    html += `<p class='small' style='color:#666;'>现在还没有梦句。</p>`;
    openDrawer(html);
    return;
  }
  const view = arr.slice(0, 60);
  view.forEach(e=>{
    const when = escapeHTML(((e.day||"") + " " + (e.at||"")).trim());
    const pl = escapeHTML(placeName[e.place] || e.place || "");
    const tx = escapeHTML(e.text||"");
    html += `<div class='card' style='margin:8px 0; padding:12px;'>
      <div class='small' style='color:#666;'>${when}${pl?(" · "+pl):""}</div>
      <div>${tx}</div>
    </div>`;
  });
  openDrawer(html);
}


function walk() {
  decayStats();
  state.stats.walk++;

  // 徒步会推进“游戏时间”（饥饿/精神主要由时间与事件叠加产生）
  const urge = Number(state.urgeStacks||0);
  const fast = (urge > 0) && chance(0.55 + 0.10*urge);
  if (fast) state.urgeStacks = Math.max(0, urge - 1);
  advanceGameMinutes(fast ? randInt(14, 20) : randInt(18, 28));

  // 旅程：里程/天气/负重（走路时给轻提示）
  let jinfo = null;
  try{
    if (window.Journey && typeof window.Journey.stride === 'function'){
      jinfo = window.Journey.stride({ fast, silent:false });
    }
  }catch(e){}

  const t = nowTimeInfo();
  const _WB = ((state.meta && state.meta.chapter===1) ? CH1_WALK_BASE : WALK_BASE);
  log(rand(_WB[t.seg] || _WB.day));
  const _WA = ((state.meta && state.meta.chapter===1) ? CH1_WALK_ADD : WALK_ADD);
  if (chance(0.35)) log(rand(_WA.any), "fade");

  // 天气/路标/负重的轻提示（不打断）
  if (jinfo){
    if (jinfo.weatherLine) log(jinfo.weatherLine, "fade");
    if (jinfo.markerLine) log(jinfo.markerLine, "fade");
    if (jinfo.heavyLine) log(jinfo.heavyLine, "fade");
    if (jinfo.shoeLine) log(jinfo.shoeLine, "fade");
    if (fast && chance(0.45)) log("你今天走得快一点。", "fade");
  }

  // 极小概率小奖励
  if (chance(0.02)) {
    state.coins += 1;
    log("你在路边捡到一枚硬币。", "fade");
    if (chance(0.25)) state.notes.push("今天运气很小，但很真。");
  }

  // 很低的“梦感”错位（不吓人、不中断）
  if (t.weird && chance(0.05)) log(rand(_WA.weird), "fade");
  else if (!t.weird && chance(0.01)) log("你走过一个转角，突然觉得自己已经走过这里。\n你眨了眨眼，这种感觉就没了。", "fade");

  // 地点解锁：用 >= 防止错过；并只在第一次播报“发现感”
  const w = state.stats.walk || 0;

  if (w >= 1 && !state.dirs.water) state.dirs.water = true;
  if (w >= 3 && !state.dirs.market) state.dirs.market = true;
  if (w >= 1 && !state.dirs.inn) state.dirs.inn = true;
  if (w >= 5 && !state.dirs.diner) state.dirs.diner = true;
  if (w >= 7 && !state.dirs.arcade) state.dirs.arcade = true;

  if (w >= 1) logUnlockOnce("water",
    ["脚步声比预期要慢。", "你听见了水声。", "水不急，像一直在等你。"],
    "我听见了水声。"
  );

  if (w >= 1) logUnlockOnce("inn",
    ["你在路边看见灯塔的影子。", "值班室的门半掩着。它等你把鞋上的水甩干。", "你记住了：那里可以回去。"],
    "我记住了那盏灯。"
  );

  if (w >= 3) logUnlockOnce("market",
    ["风里有点油香。", "你看见前面有人摆摊。", "热闹很轻，不吵。灯开着。"],
    "我闻到了热气。"
  );

  if (w >= 5) logUnlockOnce("diner",
    ["你走到一间有灯的屋子旁。", "门帘动了一下，里面是热的。"],
    "我想吃点热的。"
  );

  if (w >= 7) logUnlockOnce("arcade",
    ["你听见一声很小的“叮”。", "不是召唤，只是声音在那里。"],
    "硬币的声音会让人停下。"
  );

  maybeDeer();
  maybeSaltMaker();
  maybeNetMender();
  // 意识流：路上也会有短偶遇/回声
  try{ if (window.addEcho) addEcho(state, { fog: 0.02, tin: (t.seg==="night"?0.03:0.01) }); }catch(e){}
  if (typeof maybeEncounter === "function") maybeEncounter();
  if (typeof maybeInsertEchoWhisper === "function") maybeInsertEchoWhisper(0.015);

  // 隐藏出口：夜里偶尔听到“叮”，路就变短了
  try{
    ensureUnlockState();
    const u = state.flags.unlocks || {};
    if (t.seg === "night" && !u.road_to_arcade){
      const e = (window.getEcho) ? getEcho(state) : { tin:0, fog:0 };
      const p = 0.02 + e.tin*0.04 + e.fog*0.02;
      if (chance(clamp(p, 0, 0.25))) unlockExit("road_to_arcade");
    }
  }catch(e){}


  // 序章：小概率怪一下（只触发一次）
  try{
    if (inPrologue()){
      state.flags = state.flags || {};
      if (!state.flags.prologueTinPocketSeen && chance(0.03)){
        state.flags.prologueTinPocketSeen = true;
        log("你听见一声很轻的“叮”。", "fade");
        log("像有人把它放回口袋。", "fade");
      }
    }
  }catch(e){}

  // 序章：走了一段还没真正停下时，给一次很软的停靠（提示 + 临时按钮）
  try{
    if (inPrologue()){
      state.flags = state.flags || {};
      const w2 = state.stats.walk || 0;
      const rested2 = !!state.flags.restedOnce;
      const cooked2 = (state.stats && state.stats.cook) ? state.stats.cook > 0 : false;
      if (w2 >= 6 && !(rested2 || cooked2) && !state.flags.prologueStopNudgeDone){
        state.flags.prologueStopNudgeDone = true;
        state.flags.prologueStopBtnPending = true;
        log("你想停一下。手指有点僵。", "fade");
      }
    }
  }catch(e){}
// CH1：雾玻璃城：走了一段还没呼气/没拿门牌时，给一次很软的提醒
try{
  if (state.meta && state.meta.chapter === 1){
    state.flags = state.flags || {};
    state.meta.ch1Walks = (state.meta.ch1Walks||0) + 1;
    const m = state.meta.ch1 || {};
    const breaths = m.breaths||0;
    const hasPlate = (typeof invCount === "function") ? (invCount("镜塔门牌")>0) : false;

    if (!state.flags.ch1BreatheNudgeDone && state.meta.ch1Walks >= 4 && breaths === 0){
      state.flags.ch1BreatheNudgeDone = true;
      log("你想起玻璃上那层雾。你可以试着呼一口气。", "fade");
    }
    if (!state.flags.ch1TowerNudgeDone && state.meta.ch1Walks >= 6 && hasPlate){
      state.flags.ch1TowerNudgeDone = true;
      log("袖口里的数字很冷。你想起镜塔。", "fade");
    }
  }
}catch(e){}

  save();
  main();
  checkPrologueReady();
}




function dayKey(){
  // 统一 YYYY-MM-DD（带 0 补齐），避免不同模块日切 key 不一致
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function ensurePlaceMoods(){
  state.flags = state.flags || {};
  state.flags.placeMood = state.flags.placeMood || {};
  const key = dayKey();
  if (state.flags.placeMoodDay !== key){
    state.flags.placeMoodDay = key;
    const pools = {
      road: ["路很可靠。","路边的草被风压弯。","你走着，脚步像借来的。","你听见自己的呼吸，跟着路一起。"],
      water: ["水面今天很平。","雾在水上停了一下。","水声不大，但一直有。","潮味贴在衣服上。","水边有一点冷。"],
      market:["布有点皱。刚收起又摊开。","硬币的声音先响起来。","有人把东西摆得很整齐。","摊位少了几样。"],
      diner: ["灯不怎么亮，但够用。","碗碰到桌面，声音很轻。","后厨有一点动静。","有人低声说话，又停了。"],
      arcade:["机器的灯一直亮着。","叮的一声，像在空里敲门。","好像刚有人玩过。","灯闪了一下，又稳住。"]
    };
    for (const k in pools){
      state.flags.placeMood[k] = rand(pools[k]);
    }
  }
}

function maybePasserby(place){
  const tired = (state.energy <= 3);
  const hungry = (state.hunger >= 7);
  let p = 0.06;
  if (tired) p += 0.05;
  if (hungry) p += 0.03;
  if (place === "road") p += 0.03;
  if (!chance(p)) return;

  const lines = [
    "有人从你身边走过去，没有抬头。",
    "你听见一声笑，像隔着水。",
    "你以为有人在等你，但那里是空的。",
    "有人擦肩而过，衣角带走一点温度。",
    "你看见一个背影，下一秒就和雾混在一起。"
  ];
  const l = rand(lines);
  log(tired ? `[weird]${l}[/weird]` : l, "fade");
}

function firstVisitLine(place){
  const lines = {
    water: "你原本要去海边。现在好像到了，但又不像。",
    diner: "你闻到油烟，才意识到自己一直在空着。",
    market:"你听见硬币声，才想起自己一路都没怎么说话。",
    arcade:"你不知道它一直在这里，还是刚刚出现的。",
    road:"你回到路上，像回到一段更长的呼吸。"
  };
  return lines[place] || "";
}


// === travel wrapper: switching places should be walked out step by step ===
function go(place){
  if (uiLocked) return;
  ensureDreamState();
  const inDream = !!(state.flags && state.flags.inDream);

  // 梦里不能随便走到现实地点：先醒来
  if (inDream && place !== "inn"){
    log("你还在梦里。先醒来。", "fade");
    return;
  }

  // inn 现在作为“休息点/安全屋”：可以正常前往
  startTravel(place);
}

function startTravel(place){
  state.meta = state.meta || {};
  // prevent nested travel
  if (state.meta.travel && state.meta.travel.to === place) return;

  // 走路不额外消耗数值（饥饿/精神等由时间与事件驱动）
  ensurePlaceMoods();

  const t = nowTimeInfo();
  const isCh1 = inCh1 && inCh1();
  const WB = isCh1 ? CH1_WALK_BASE : WALK_BASE;
  const WA = isCh1 ? CH1_WALK_ADD : WALK_ADD;

  const lines = [];
  // 2~3 steps: feel like you walk out of the place
  lines.push(rand((WB && WB[t.seg]) || (WB && WB.day) || ["你走了一段。"]));
  // 过渡句：优先用 TRANSIT_POOL（会受回声影响，偶尔更怪）
  try{
    if (window.pickTransitLine){
      const tl = pickTransitLine(state, t.seg === "night");
      if (tl) lines.push(tl);
    } else if (window.TRANSIT_POOL){
      const fallback = (t.seg === "night" && TRANSIT_POOL.night) ? TRANSIT_POOL.night : TRANSIT_POOL.normal;
      if (fallback && fallback.length) lines.push(rand(fallback));
    }
  }catch(e){}
  if (WA && WA.any && chance(0.65)) lines.push(rand(WA.any));
  if (chance(0.35) && WA && WA.weird && t.weird) lines.push(rand(WA.weird));
  lines.push(rand([
    "你把脚步放慢，又放回去。",
    "你知道自己在往那边去。",
    "你走着，像把心往前放一点。"
  ]));

  state.meta.travel = { to: place, lines, i: 0 };

  clearActions();
  renderTravelStep();
}

function renderTravelStep(){
  clearActions();
  const tr = state.meta && state.meta.travel;
  if (!tr) { main(); return; }

  if (tr.i < tr.lines.length){
    log(tr.lines[tr.i], "fade");
    tr.i++;
    btn("继续", ()=>{
      try{ if (window.Journey && typeof window.Journey.stride === 'function') window.Journey.stride({ silent:true, km:0.12 }); }catch(e){}
      advanceGameMinutes(6);
      renderTravelStep();
    }, "primary");
    btn("快一点", ()=>{
      state.urgeStacks = Math.min(3,(state.urgeStacks||0)+1);
      try{ if (window.Journey && typeof window.Journey.stride === 'function') window.Journey.stride({ silent:true, km:0.18 }); }catch(e){}
      advanceGameMinutes(3);
      renderTravelStep();
    }, "sub");
    return;
  }

  const dest = tr.to;
  delete state.meta.travel;

  // arrive without extra pre/decay (already done)
  goImmediate(dest, { skipDecay:true, skipPre:true });
}

function goImmediate(place, opts) {
  opts = opts || {};

  // 若本次移动来自「呼吸锚点」，在到达前应用章节/子锚点信息
  if (state.meta && state.meta.pendingAnchor){
    const a = state.meta.pendingAnchor;
    state.meta.chapter = a.chapter || 0;
    if (a.sub) state.meta.waterProfile = a.sub;
    else delete state.meta.waterProfile;
    // 进入新章即视为解锁
    state.flags = state.flags || {};
    if (a.chapter === 1) state.flags.ch1Visited = true;
    if (a.chapter === 2) state.flags.ch2Visited = true;
    if (a.chapter === 3) state.flags.ch3Visited = true;
    if (a.chapter === 4) state.flags.ch4Visited = true;
    delete state.meta.pendingAnchor;
  }

  if (!opts.skipDecay) {
    // 走路不额外结算数值；数值只按时间/事件更新
    ensurePlaceMoods();
  }

  state.flags = state.flags || {};
  state.flags.firstVisit = state.flags.firstVisit || {};

  if (!opts.skipPre){
    // small transition: make it feel like walking
    const pre = rand([
      "你走了一小段。",
      "你沿着路挪过去。",
      "脚步慢下来。",
      "你在路上，也在回忆里走路。"
    ]);
    log(pre, "fade");
  }

  state.here = place;
  try{
    state.meta = state.meta || {};
    state.meta.seenPlaces = state.meta.seenPlaces || {};
    state.meta.seenPlaces[place] = true;
    try{ recapMarkPlace(_chNum(), place); }catch(e){}
  }catch(e){}
  try{ markMapSeen(null, place); }catch(e){}
  // 今日目标：到达地点
  try{ dailyMark("visit", { place }); }catch(e){}
  // 场景切换时，靠近水边状态清空
  if (state.flags) state.flags.atWaterEdge = false;

  const t = nowTimeInfo();
    // arrive line: time+place（优先使用外部 ARRIVE_POOL）
  let arriveLine = "";
  try{
    const pool = (window.ARRIVE_POOL && ARRIVE_POOL[place]) ? ARRIVE_POOL[place] : null;
    if (pool){
      const band = t.band5 || t.seg;
      const key = (band === "dawn") ? "day" : (band === "late") ? "night" : band;
      const arr = pool[key] || pool[t.seg] || pool.day || pool.night;
      if (arr && arr.length) arriveLine = rand(arr);
    }
  }catch(e){}

  if (!arriveLine){
      const text = {
          road: {
            dawn: "你回到路上。天色像刚对齐。",
            day: "你回到路上。路很可靠。",
            dusk: "你回到路上。光在脚边慢慢变软。",
            night: "你回到路上。夜把路拉得更长。"
          },
          water: {
            dawn: "你走近水声。水面像醒得比你早。",
            day: "你走近水边。风把细小的波纹摆好。",
            dusk: "你走近水边。颜色在水上混了一下。",
            night: "你走近水声。黑里那点亮更亮。"
          },
          market: {
            dawn: "你走到摆摊的地方。有人已经开始忙了。",
            day: "你走到集市边。买卖声不吵，像日常。",
            dusk: "你走到摊前。热气和光一起冒出来。",
            night: "你走到集市边。摊位收得差不多了，剩下几盏灯。"
          },
          diner: {
            dawn: "你推开门。热气扑了一下，很礼貌。",
            day: "你走进小馆。里面有人说话，声音很低。",
            dusk: "你走进有热气的屋子。灯光把你照得更软。",
            night: "你走进小馆。夜里吃饭这件事，莫名认真。"
          },
          arcade: {
            dawn: "你听见叮的一声。像有人在叫醒硬币。",
            day: "你走向机器声。声音一下一下，很规矩。",
            dusk: "你走向机器声。灯光有点晃，像水面。",
            night: "你走向机器声。叮的一下，像在空里敲门。"
          }
        };

      const textCh1 = {
        road: {
          dawn: "你走进更远处的路。风很硬，像在校准你。",
          day: "你沿着堤走。石头的缝里有白色的盐。",
          dusk: "你走进更远处的黄昏。水声声更近了。",
          night: "你走进更远处的夜。空得像只剩你和风。"
        },
        water: {
          dawn: "你走到水边。水声不急，但很有力。",
          day: "你站在水边。水面碎亮，像被揉过。",
          dusk: "你走到水边。水面更平，湿气更重。",
          night: "你走到水边。黑得很深，深得很安静。"
        },
        market: {
          dawn: "更远处清晨的摊位很少。东西却摆得很整齐。",
          day: "你走进更远处的集市。声音都被风吹薄了。",
          dusk: "摊灯亮起来。光很冷，但够用。",
          night: "夜里还有人在摆摊。像在等一个迟到的人。"
        },
        diner: {
          dawn: "你推开门。热气扑了一下，像把你接回来。",
          day: "小馆里很暖。暖得有点不真实。",
          dusk: "你走进小馆。灯光把湿气遮住一点。",
          night: "夜里吃一口热的，像确认自己还在。"
        },
        arcade: {
          dawn: "你听见叮的一声。更远处的硬币声更孤。",
          day: "你走向机器声。它规矩得像一条线。",
          dusk: "灯光晃一下。你以为那是水面。",
          night: "叮的一下。像在空里敲门。"
        },
        inn: {
          dawn: "你推开灯塔值班室的门。灯还没完全醒，窗上全是潮。",
          day: "你走进灯塔值班室。玻璃上有水痕，像有人刚擦过。",
          dusk: "你回到灯塔值班室。灯光泛黄，你把鞋摆好，像把路放下。",
          night: "你回到灯塔值班室。雨声贴着墙走。你终于能把气吐出来。"
        }
      };


        const useText = ((state.meta && state.meta.chapter===1) ? textCh1 : text);
        arriveLine = (useText[place] && useText[place][t.seg]) ? useText[place][t.seg] : "你走了一段。";
  
  }

  if (!arriveLine) arriveLine = "你走了一段。";
  log(arriveLine, "fade");

  // 到达 inn（清醒）时给一条“进门变化”提示
  if (place === "inn" && !(state.flags && state.flags.inDream) && typeof safeHouseOnArriveLog === "function"){
    safeHouseOnArriveLog();
  }

  // today's mood line (one more line, very light)
  if (state.flags.placeMood && state.flags.placeMood[place]){
    log(state.flags.placeMood[place], "fade");
  }

  // first visit weight (only once per save)
  if (!state.flags.firstVisit[place]){
    const fv = firstVisitLine(place);
    if (fv) log(fv, "fade");
    state.flags.firstVisit[place] = true;
  }

  // occasional passerby shadow
  maybePasserby(place);

  save();
  main();
}


// —— 钓鱼：更真实的鱼和杂物（按“走了多少路”改变水域气质） —— //
const WATER_PROFILES = [
  { key: "stream", name: "小河", catchRate: 0.55,
    fish: [
      ["鲫鱼", 30], ["白条", 24], ["麦穗鱼", 18], ["小鲤鱼", 14], ["泥鳅", 14], ["玻璃鲶", 6], ["鳟鱼", 4]
    ,["碎秒鲦",4],["月光鲫",3]],
    junk: [
      ["树叶", 18], ["线头", 16], ["旧瓶盖", 14], ["湿纸片", 12], ["断掉的浮漂", 10], ["小石子", 10], ["生锈的鱼钩", 8], ["塑料袋", 8], ["空罐", 4], ["玻璃珠", 4], ["潮湿照片", 2]
    ,["鱼鳞",1]],
    feel: [
      "水面轻轻动了一下。",
      "风把水面抹平了，又起了一点纹。",
      "你等了一会儿，线才有反应。"
    ],
    fail: [
      "水面很平静。",
      "你等了一会儿，什么也没发生。",
      "浮漂轻轻晃了两下，又回到了原处。"
    ]
  },
  { key: "pond", name: "池塘", catchRate: 0.53,
    fish: [
      ["鲫鱼", 26], ["鲤鱼", 22], ["罗非鱼", 16], ["乌鳢", 10], ["小草鱼", 14], ["泥鳅", 12], ["玻璃鲶", 4], ["鳟鱼", 2]
    ,["倒游鲤",3],["月光鲫",4]],
    junk: [
      ["塑料袋", 18], ["旧瓶盖", 14], ["线头", 14], ["断掉的浮漂", 12], ["湿纸片", 10], ["生锈的鱼钩", 10], ["空罐", 8], ["小石子", 6], ["旧牙刷", 2], ["旧磁带", 3], ["潮湿照片", 2]
    ,["鱼骨",1]],
    feel: [
      "水面没什么风，声音更清楚。",
      "你感觉到线在水里轻轻一紧。",
      "你拉起鱼线时，水面反光晃了一下。"
    ],
    fail: [
      "水面只是泛了一点波纹。",
      "你像是钓到了一句没说完的话。",
      "你换了换握竿的姿势，还是没动静。"
    ]
  },
  { key: "reservoir", name: "水库", catchRate: 0.50,
    fish: [
      ["鲤鱼", 24], ["草鱼", 18], ["翘嘴", 14], ["鲢鱼", 10], ["鳙鱼", 10], ["鲶鱼", 8], ["黄辣丁", 16], ["鳟鱼", 6], ["玻璃鲶", 3]
    ,["雾带鱼",2]],
    junk: [
      ["线头", 16], ["生锈的鱼钩", 14], ["断掉的浮漂", 12], ["塑料袋", 12], ["旧瓶盖", 10], ["空罐", 10], ["湿纸片", 8], ["小石子", 8], ["旧网片", 2], ["湿唱片", 3], ["旧磁带", 3]
    ,["鱼鳞",1]],
    feel: [
      "线往下沉得更慢一些。",
      "你突然觉得这里很深——又很安静。",
      "水面亮了一下，像有人把远处掀开。"
    ],
    fail: [
      "水面很稳，稳得像在装作没事。",
      "你等到手腕发酸，也没等到那一下。",
      "你收线时，指尖有点凉。"
    ]
  },
  { key: "lake", name: "湖边", catchRate: 0.49,
    fish: [
      ["草鱼", 20], ["鲤鱼", 18], ["翘嘴", 16], ["鲈鱼", 12], ["鲶鱼", 10], ["鳙鱼", 8], ["青鱼", 4], ["鳟鱼", 6], ["针鱼", 4], ["玻璃鲶", 2]
    ,["玻璃针鱼",2]],
    junk: [
      ["树叶", 14], ["线头", 14], ["塑料袋", 12], ["断掉的浮漂", 12], ["旧瓶盖", 10], ["空罐", 10], ["湿纸片", 8], ["生锈的鱼钩", 8], ["旧硬币", 2], ["玻璃珠", 5], ["湿唱片", 2]
    ,["鱼骨",1],["鱼拓纸",0.6]],
    feel: [
      "风有点大，水面把光揉碎了。",
      "你拉线时，水像轻轻往回拽。",
      "你看见水下的影子动了一下，就没了。"
    ],
    fail: [
      "只有风在水面上走来走去。",
      "你等了一阵，线还是很轻。",
      "你收线时，水滴落回去的声音很清楚。"
    ]
  }
];

// === CH1 更远处水域（更硬、更空、更有湿气） ===
const CH1_WATER_PROFILES = [
  { key:"breakwater", name:"硬边", catchRate:0.50,
    fish: [
      ["海鲈", 22], ["梭鱼", 18], ["鲻鱼", 16], ["鳗鲡", 10], ["银鱼", 14],
      ["红鳍鲫", 12], ["鳜鱼", 8],
      ["沙丁鱼", 22], ["鳀鱼", 18], ["秋刀鱼", 12], ["银鲳", 10], ["海马", 6], ["灯笼鱼", 3]
    ,["回声鳗",2],["纸鳞鱼",1]],
    junk: [
      ["铁扣", 16], ["湿绳头", 14], ["旧网片", 12], ["生锈的鱼钩", 10], ["空罐", 10],
      ["海草", 10], ["断掉的浮漂", 8], ["湿纸片", 8], ["旧瓶盖", 8], ["旧硬币", 4],
      ["湿唱片", 3], ["折叠海风", 2], ["发光浮游", 2]
    ,["鱼骨",0.9],["鱼拓纸",0.7]],
    feel: [
      "风把水面揉得很碎。",
      "线下去的时候，像碰到更硬的水。",
      "你听见水声打在石头上，声音不大，但很真。"
    ],
    fail: [
      "水声把浮漂推远了，又推回来。",
      "你等到手指发凉，也没等到那一下。",
      "你收线时，湿气贴在指尖。"
    ]
  },

  { key:"dock", name:"旧空架", catchRate:0.48,
    fish: [
      ["鳗鲡", 18], ["江鳗", 8], ["海鲈", 18], ["鲻鱼", 14], ["石斑（小）", 10],
      ["梭鱼", 14], ["银鱼", 10], ["鳜鱼", 8],
      ["沙丁鱼", 20], ["鳀鱼", 18], ["秋刀鱼", 14], ["银鲳", 10], ["灯笼鱼", 4]
    ],
    junk: [
      ["铁皮片", 16], ["旧螺丝", 14], ["线头", 12], ["湿木屑", 12], ["旧瓶盖", 10],
      ["空罐", 10], ["旧网片", 8], ["生锈的鱼钩", 8], ["断掉的浮漂", 6], ["旧硬币", 4],
      ["旧磁带", 3], ["潮湿照片", 2], ["发光浮游", 1]
    ],
    feel: [
      "你闻到一点铁锈味。",
      "水很深，深得像不想被看见。",
      "线在水里轻轻磨了一下，像碰到木头。"
    ],
    fail: [
      "只有绳索在远处摩擦。",
      "你等了一阵，水面也没有改口。",
      "你收线时，感觉自己离岸更远了一点。"
    ]
  },

  { key:"reed", name:"芦苇滩", catchRate:0.54,
    fish: [
      ["红鳍鲫", 26], ["银鱼", 20], ["鲻鱼", 14], ["海鲈", 10], ["鳜鱼", 8],
      ["梭鱼", 10], ["鳗鲡", 6],
      ["沙丁鱼", 16], ["鳀鱼", 14], ["海马", 8]
    ],
    junk: [
      ["芦苇叶", 18], ["湿纸片", 14], ["线头", 12], ["塑料袋", 12], ["断掉的浮漂", 10],
      ["旧瓶盖", 10], ["小石子", 10], ["生锈的鱼钩", 8], ["空罐", 6],
      ["玻璃珠", 3], ["潮湿照片", 2], ["折叠海风", 1]
    ],
    feel: [
      "风一过，芦苇像有人轻轻挪步。",
      "水面更软一些，但不更浅。",
      "你感觉到线被什么轻轻碰了一下，就没了。"
    ],
    fail: [
      "芦苇一直在动，像替你在等。",
      "你收线时，水滴落回去的声音很清楚。",
      "你站着不动，反而更像在走。"
    ]
  },

  { key:"pier", name:"灰色栈桥", catchRate:0.46,
    fish: [
      ["海鲈", 20], ["鳗鲡", 14], ["石斑（小）", 12], ["江鳗", 8],
      ["梭鱼", 14], ["鲻鱼", 12], ["银鱼", 10], ["鳜鱼", 10],
      ["秋刀鱼", 16], ["沙丁鱼", 18], ["鳀鱼", 16], ["银鲳", 10], ["海马", 6], ["灯笼鱼", 5], ["翻车鱼", 2]
    ],
    junk: [
      ["铁扣", 14], ["旧螺丝", 14], ["湿绳头", 12], ["铁皮片", 12], ["空罐", 10],
      ["旧网片", 10], ["生锈的鱼钩", 8], ["旧瓶盖", 8], ["旧硬币", 6], ["碎玻璃", 4],
      ["湿唱片", 3], ["旧磁带", 3], ["折叠海风", 2], ["发光浮游", 2]
    ],
    feel: [
      "你走到栈桥尽头，风更大了。",
      "水面很暗，暗得像一张反光的纸。",
      "你忽然觉得：这里什么都能发生，也什么都不会发生。"
    ],
    fail: [
      "你等了一会儿，水没有回话。",
      "水声声一直在，但像不针对你。",
      "你收线时，指尖有点空。"
    ]
  }
];


const FISH_PRICE = {
  "白条": 1, "麦穗鱼": 1, "泥鳅": 2, "鲫鱼": 2, "小鲤鱼": 2,
  "鲤鱼": 3, "罗非鱼": 3, "小草鱼": 3,
  "草鱼": 4, "翘嘴": 4, "黄辣丁": 3,
  "鲢鱼": 4, "鳙鱼": 4, "鲶鱼": 5,
  "鲈鱼": 5, "乌鳢": 6,
  "青鱼": 8
    ,
// === CH1 更远处新增鱼类 ===
"银鱼": 3,
"梭鱼": 5,
"鲻鱼": 4,
"海鲈": 6,
"鳗鲡": 7,
"江鳗": 8,
"石斑（小）": 7,
"红鳍鲫": 3,
"鳜鱼": 6,

  // === 新增鱼类（更意识流/更海边） ===
  "玻璃鲶": 6,
  "鳟鱼": 8,
  "针鱼": 4,
  "银鲳": 5,
  "沙丁鱼": 4,
  "鳀鱼": 3,
  "秋刀鱼": 5,
  "海马": 7,
  "灯笼鱼": 9,
  "翻车鱼": 12,


  // === 新增：回声/雾系鱼类 ===
  "回声鳗": 9,
  "雾带鱼": 7,
  "纸鳞鱼": 6,
  "倒游鲤": 5,
  "碎秒鲦": 3,
  "盐尾鲻": 5,
  "玻璃针鱼": 6,
  "月光鲫": 4,
};

const ITEM_DB = [
  // Food & drink (usable)
  {name:"面包", type:"food", buy:3, sell:1, hunger:-2, energy:+0, note:"纸袋是温的。", tags:["吃的"]},
  {name:"热茶", type:"drink", buy:2, sell:1, hunger:-0, energy:+1, sanity:+1, note:"杯壁烫手。", tags:["喝的"]},
  {name:"罐头汤", type:"food", buy:5, sell:2, hunger:-3, energy:+1, note:"金属很凉。", tags:["吃的"]},
  {name:"咖啡", type:"drink", buy:4, sell:2, hunger:0, energy:+2, sanity:-1, note:"苦得很清醒。", tags:["喝的"]},
  {name:"糖包", type:"food", buy:1, sell:0, hunger:-1, energy:+0, note:"甜得发空。", tags:["吃的"]},
  {name:"咸饼干", type:"food", buy:2, sell:1, hunger:-1, energy:+0, note:"碎屑落在指尖。", tags:["吃的"]},
  {name:"热汤", type:"food", buy:4, sell:1, hunger:-2, energy:+1, note:"热气往上冒。", tags:["吃的"]},

  // Ingredients (for later cooking; can be used raw with small effect or none)
  {name:"生米", type:"ing", buy:3, sell:1, note:"一小袋。", tags:["食材"]},
  {name:"面条", type:"ing", buy:3, sell:1, note:"干的，轻。", tags:["食材"]},
  {name:"土豆", type:"ing", buy:2, sell:1, note:"表皮粗糙。", tags:["食材"]},
  {name:"蘑菇", type:"ing", buy:0, sell:1, note:"闻起来像潮湿的木头。", tags:["食材"]},
  {name:"海藻", type:"ing", buy:0, sell:1, note:"湿气黏在手上。", tags:["食材"]},
  {name:"贝肉", type:"ing", buy:0, sell:2, note:"很难说新不新。", tags:["食材"]},
  {name:"鸡蛋", type:"ing", buy:3, sell:1, note:"摇一摇会响。", tags:["食材"]},
  {name:"黄油", type:"ing", buy:4, sell:2, note:"摸上去像要化。", tags:["食材"]},
  {name:"辣椒粉", type:"ing", buy:2, sell:1, note:"一点就够。", tags:["食材"]},

  // Utility / gifts
  {name:"烟", type:"smoke", buy:6, sell:3, note:"一小包。", tags:["礼物"]},
  {name:"打火机", type:"util", buy:5, sell:2, note:"有一道划痕。", tags:["工具"]},
  {name:"旧绷带", type:"util", buy:4, sell:1, note:"干净得不太真实。", tags:["工具"]},
  {name:"纸巾", type:"util", buy:1, sell:0, note:"薄薄一包。", tags:["工具"]},

  // Finds / junk
  {name:"贝壳", type:"find", buy:0, sell:1, note:"里面是空的。", tags:["拾取"]},
  {name:"石子", type:"find", buy:0, sell:0, note:"沉在口袋底。", tags:["拾取"]},
  {name:"漂流木", type:"find", buy:0, sell:1, note:"带着很淡的海味。", tags:["拾取"]},
  {name:"碎玻璃", type:"find", buy:0, sell:1, note:"边缘很亮。", tags:["拾取"]},

  // Meta items (rare; usually not sellable)
  {name:"潮湿的纸条", type:"meta", buy:0, sell:0, note:"字迹像被洗掉一半。", tags:["偏移"]},
  {name:"没写完的车票", type:"meta", buy:0, sell:0, note:"目的地是空白。", tags:["偏移"]},
  {name:"反光硬币", type:"meta", buy:0, sell:0, note:"你不记得什么时候捡到的。", tags:["偏移"]},
,
  {name:"牛奶", type:"drink", buy:3, sell:1, energy:1, note:"有点腥。", tags:["喝的"]},
  {name:"果汁", type:"drink", buy:3, sell:1, energy:1, sanity:1, note:"甜得像回忆。", tags:["喝的"]},
  {name:"汽水", type:"drink", buy:2, sell:1, energy:1, sanity:-1, note:"气泡刺得舌尖发麻。", tags:["喝的"]},
  {name:"巧克力", type:"food", buy:3, sell:1, hunger:-1, energy:1, sanity:1, note:"化得很快。", tags:["吃的"]},
  {name:"饭团", type:"food", buy:4, sell:2, hunger:-3, note:"海苔有点软。", tags:["吃的"]},
  {name:"烤红薯", type:"food", buy:5, sell:2, hunger:-3, energy:1, note:"烫得握不住。", tags:["吃的"]},
  {name:"泡面", type:"food", buy:4, sell:1, hunger:-2, energy:1, note:"像在吞下热气。", tags:["吃的"]},
  {name:"酸奶", type:"food", buy:4, sell:2, hunger:-1, energy:1, sanity:1, note:"酸得清醒。", tags:["吃的"]},
  {name:"苹果", type:"food", buy:2, sell:1, hunger:-1, note:"咬下去很脆。", tags:["吃的"]},
  {name:"香蕉", type:"food", buy:2, sell:1, hunger:-1, note:"皮很薄。", tags:["吃的"]},
  {name:"盐", type:"ing", buy:1, sell:0, note:"一小撮。", tags:["食材"]},
  {name:"酱油", type:"ing", buy:2, sell:1, note:"瓶口有点黏。", tags:["食材"]},
  {name:"味噌", type:"ing", buy:4, sell:2, note:"颜色很深。", tags:["食材"]},
  {name:"葱", type:"ing", buy:2, sell:1, note:"有一点辛辣。", tags:["食材"]},
  {name:"胡萝卜", type:"ing", buy:2, sell:1, note:"表面有土。", tags:["食材"]},
  {name:"洋葱", type:"ing", buy:2, sell:1, note:"闻着就想流泪。", tags:["食材"]},
  {name:"火腿", type:"ing", buy:5, sell:2, note:"切开会冒油。", tags:["食材"]},
  {name:"奶酪", type:"ing", buy:5, sell:2, note:"有点咸。", tags:["食材"]},
  {name:"豆腐", type:"ing", buy:3, sell:1, note:"很容易碎。", tags:["食材"]},
  {name:"青菜", type:"ing", buy:3, sell:1, note:"叶脉很清楚。", tags:["食材"]},
  {name:"姜片", type:"ing", buy:2, sell:1, note:"辣得直白。", tags:["食材"]},
  {name:"小刀", type:"util", buy:6, sell:3, note:"刀背发凉。", tags:["工具"]},
  {name:"便携锅", type:"util", buy:8, sell:4, note:"底部有烧痕。", tags:["工具"]},
  {name:"火柴", type:"util", buy:2, sell:1, note:"一盒。", tags:["工具"]},
  {name:"创可贴", type:"util", buy:2, sell:1, note:"包装很新。", tags:["工具"]},
  {name:"止痛片", type:"util", buy:6, sell:2, note:"摇一摇会响。", tags:["工具"]},
  {name:"小手电", type:"util", buy:7, sell:3, note:"电池还行。", tags:["工具"]},
  {name:"雨衣", type:"util", buy:6, sell:2, note:"塑料味很轻。", tags:["工具"]},
  {name:"旧围巾", type:"util", buy:5, sell:2, note:"有一点毛刺。", tags:["工具"]},
  {name:"硬币串", type:"find", sell:2, note:"叮当作响。", tags:["拾取"]},
  {name:"玻璃弹珠", type:"find", sell:1, note:"里面像有海。", tags:["拾取"]},
  {name:"旧明信片", type:"find", sell:1, note:"背面空白。", tags:["拾取"]},
  {name:"折过的地图", type:"find", sell:2, note:"折痕把路切成碎片。", tags:["拾取"]},
  {name:"空白菜单", type:"meta", note:"你翻开时，字不见了。", tags:["偏移"]},
  {name:"多出的一张钥匙卡", type:"meta", note:"上面没有编号。", tags:["偏移"]},
  {name:"对折的照片", type:"meta", note:"脸被折掉了。", tags:["偏移"]}
,
  {name:"清汤面", type:"food", buy:0, sell:2, hunger:-3, energy:1, sanity:1, note:"热气很轻。", tags:["料理"]},
  {name:"味噌汤", type:"food", buy:0, sell:2, hunger:-2, energy:1, sanity:2, note:"咸味把人拉回来。", tags:["料理"]},
  {name:"煎蛋", type:"food", buy:0, sell:1, hunger:-2, energy:1, note:"边缘有点焦。", tags:["料理"]},
  {name:"烤土豆", type:"food", buy:0, sell:2, hunger:-3, energy:0, note:"皮裂开，冒热气。", tags:["料理"]},
  {name:"海藻饭", type:"food", buy:0, sell:2, hunger:-3, energy:0, sanity:1, note:"海味很淡。", tags:["料理"]},
  {name:"乱炖", type:"food", buy:0, sell:3, hunger:-4, energy:1, note:"说不清是什么，但能吃。", tags:["料理"]},
  {name:"夹生的饭", type:"food", buy:0, sell:1, hunger:-1, energy:0, sanity:-1, note:"硬得像在嚼时间。", tags:["失败物"]},
  {name:"煮糊的面", type:"food", buy:0, sell:1, hunger:-1, energy:0, sanity:-1, note:"糊味贴着喉咙。", tags:["失败物"]},
  {name:"咸得发苦的汤", type:"food", buy:0, sell:1, hunger:-1, energy:0, sanity:-1, note:"你喝了一口就停住。", tags:["失败物"]},
  {name:"糊底", type:"find", buy:0, sell:0, note:"刮不下来。", tags:["失败物"]},
  {name:"腥味煮物", type:"food", buy:0, sell:1, hunger:0, energy:0, sanity:-1, note:"你不太确定要不要吞下去。", tags:["失败物"]},
  {name:"没有味道的汤", type:"meta", buy:0, sell:0, note:"你喝下去，但像什么也没发生。", tags:["偏移"]},
  {name:"多出来的一碗", type:"meta", buy:0, sell:0, note:"你数了一下，明明只做了一碗。", tags:["偏移"]},
  {name:"写着字的饭团", type:"meta", buy:0, sell:0, note:"海苔上像有一行你不认识的字。", tags:["偏移"]}
,
  {name:"蒜", type:"ing", buy:2, sell:1, note:"味道很直接。", tags:["食材"]},
  {name:"胡椒", type:"ing", buy:2, sell:1, note:"一点点就够。", tags:["食材"]},
  {name:"砂糖", type:"ing", buy:1, sell:0, note:"会结块。", tags:["食材"]},
  {name:"醋", type:"ing", buy:2, sell:1, note:"酸得干净。", tags:["食材"]},
  {name:"海苔", type:"ing", buy:3, sell:1, note:"薄得像纸。", tags:["食材"]},
  {name:"小鱼干", type:"ing", buy:4, sell:2, note:"很咸。", tags:["食材"]},
  {name:"罐头鱼", type:"food", buy:6, sell:3, hunger:-2, energy:1, sanity:0, note:"盖子很紧。", tags:["吃的"]},
  {name:"罐头肉", type:"food", buy:7, sell:3, hunger:-2, energy:1, sanity:0, note:"油脂凝住了。", tags:["吃的"]},
  {name:"香肠", type:"ing", buy:6, sell:3, note:"切开会冒油。", tags:["食材"]},
  {name:"番茄", type:"ing", buy:3, sell:1, note:"有点软。", tags:["食材"]},
  {name:"卷心菜", type:"ing", buy:3, sell:1, note:"叶子很厚。", tags:["食材"]},
  {name:"玉米粒", type:"ing", buy:3, sell:1, note:"甜味很轻。", tags:["食材"]},
  {name:"咖喱块", type:"ing", buy:5, sell:2, note:"闻起来就饿。", tags:["食材"]},
  {name:"芝麻", type:"ing", buy:2, sell:1, note:"会粘在手上。", tags:["食材"]},
  {name:"海盐包", type:"ing", buy:2, sell:1, note:"潮湿一点。", tags:["食材"]},
  {name:"面包片", type:"ing", buy:3, sell:1, note:"边缘有点硬。", tags:["食材"]},
  {name:"蘑菇", type:"ing", buy:3, sell:1, note:"柄有点滑。", tags:["食材"]},
  {name:"白粥", type:"food", buy:0, sell:2, hunger:-3, energy:0, sanity:1, note:"淡得像雾。", tags:["料理"]},
  {name:"盐水面", type:"food", buy:0, sell:2, hunger:-2, energy:0, sanity:0, note:"很简单。", tags:["料理"]},
  {name:"洋葱汤", type:"food", buy:0, sell:3, hunger:-2, energy:1, sanity:1, note:"甜味藏在后面。", tags:["料理"]},
  {name:"蛋花汤", type:"food", buy:0, sell:2, hunger:-2, energy:1, sanity:1, note:"蛋花散得很细。", tags:["料理"]},
  {name:"海苔饭团", type:"food", buy:0, sell:3, hunger:-3, energy:0, sanity:1, note:"握紧会变形。", tags:["料理"]},
  {name:"炒面", type:"food", buy:0, sell:4, hunger:-4, energy:1, sanity:1, note:"锅气很轻。", tags:["料理"]},
  {name:"奶酪土豆", type:"food", buy:0, sell:4, hunger:-4, energy:1, sanity:1, note:"拉丝拉得很慢。", tags:["料理"]},
  {name:"烤吐司", type:"food", buy:0, sell:2, hunger:-2, energy:0, sanity:0, note:"边缘有点焦。", tags:["料理"]},
  {name:"烟熏小鱼", type:"food", buy:0, sell:4, hunger:-3, energy:1, sanity:0, note:"烟味贴在指尖。", tags:["料理"]},
  {name:"番茄炖菜", type:"food", buy:0, sell:4, hunger:-4, energy:1, sanity:2, note:"酸味把人叫醒。", tags:["料理"]},
  {name:"咖喱饭", type:"food", buy:0, sell:5, hunger:-5, energy:1, sanity:1, note:"香味很浓。", tags:["料理"]},
  {name:"火腿蛋炒饭", type:"food", buy:0, sell:5, hunger:-5, energy:1, sanity:1, note:"米粒分得很开。", tags:["料理"]},
  {name:"烧焦的吐司片", type:"food", buy:0, sell:0, hunger:0, energy:0, sanity:-1, note:"黑得很彻底。", tags:["失败物"]},
  {name:"过火的蛋", type:"food", buy:0, sell:0, hunger:-1, energy:0, sanity:-1, note:"边缘发苦。", tags:["失败物"]},
  {name:"水一样的粥", type:"food", buy:0, sell:0, hunger:-1, energy:0, sanity:0, note:"像喝了一口白开水。", tags:["失败物"]},
  {name:"发酸的汤", type:"food", buy:0, sell:0, hunger:0, energy:0, sanity:-1, note:"酸得不对。", tags:["失败物"]}

  ,
// === CH1 更远处新增商品 ===
{name:"潮湿票根", type:"tool", buy:6, sell:0, note:"纸软，边缘起毛。被攥过很久。", tags:["工具"]},
{name:"通行证残角", type:"misc", buy:0, sell:0, note:"纸角潮，印着半个路线号。", tags:["回忆","路线"]},
{name:"回执", type:"misc", buy:0, sell:0, note:"纸很潮。背面留给你自己。", tags:["票据","门"]},
{name:"结", type:"misc", buy:0, sell:0, note:"线扣收紧。你别碰它。", tags:["票据","门"]},
{name:"热", type:"misc", buy:0, sell:0, note:"纸角写着一个字：热。", tags:["票据","门"]},
{name:"叮", type:"misc", buy:0, sell:0, note:"一声很干净的提示。", tags:["票据","门"]},
{name:"旧盐糖", type:"food", buy:2, sell:1, hunger:-1, energy:+0, sanity:+1, note:"甜味很淡，湿气更久。", tags:["吃的"]},
{name:"铁皮火柴盒", type:"tool", buy:4, sell:2, note:"盒盖合上时很干脆。", tags:["工具"]},
{name:"细线轴", type:"tool", buy:5, sell:2, note:"线更细，手感更稳。", tags:["工具"]},
{name:"干净布片", type:"misc", buy:2, sell:1, note:"折起来很小。", tags:["杂物"]},
{name:"小风铃", type:"misc", buy:3, sell:1, note:"风一过，它就响一下，确认你还在。", tags:["杂物"]},
{name:"空白明信片", type:"misc", buy:2, sell:1, note:"纸很硬。你不知道要写给谁。", tags:["杂物"]},
{name:"铁扣", type:"misc", buy:0, sell:1, note:"盐霜卡在缝里。", tags:["杂物"]},
{name:"湿绳头", type:"misc", buy:0, sell:1, note:"摸上去很凉。", tags:["杂物"]},
{name:"铁皮片", type:"misc", buy:0, sell:1, note:"边缘锋利，但你不会割到自己。", tags:["杂物"]},
{name:"旧螺丝", type:"misc", buy:0, sell:1, note:"很小，很硬。", tags:["杂物"]},
{name:"海草", type:"misc", buy:0, sell:1, note:"晒干后会变轻。", tags:["杂物"]},
{name:"湿木屑", type:"misc", buy:0, sell:1, note:"有一点船的味道。", tags:["杂物"]},
{name:"芦苇叶", type:"misc", buy:0, sell:0, note:"风一来，它就先动。", tags:["杂物"]},
{name:"碎玻璃", type:"misc", buy:0, sell:1, note:"你不想握太久。", tags:["杂物"]}
,
{name:"玻璃珠", type:"misc", buy:0, sell:1, note:"在手心里滚动，像一颗小小的月亮。", tags:["杂物","回声"]},
{name:"旧磁带", type:"misc", buy:0, sell:2, note:"标签褪色。按一下会有空白。", tags:["杂物","回声"]},
{name:"湿唱片", type:"misc", buy:0, sell:2, note:"黑色的圈圈，像一道道小路。", tags:["杂物","回声"]},
{name:"潮湿照片", type:"misc", buy:0, sell:2, note:"影像被水揉皱，像还在呼吸。", tags:["杂物","回声"]},
{name:"纸面具", type:"misc", buy:6, sell:2, note:"戴上时，脸会变轻。", tags:["杂物","梦"]},
{name:"折叠海风", type:"misc", buy:0, sell:0, note:"捏开会发出很轻的响。", tags:["杂物","梦"]},
{name:"发光浮游", type:"misc", buy:0, sell:1, note:"亮一下就停。", tags:["杂物","梦"]}
  ,{name:"鱼鳞", type:"misc", buy:0, sell:1, note:"薄得像纸。", tags:["杂物","鱼"]}
  ,{name:"鱼骨", type:"misc", buy:0, sell:1, note:"摸上去很冷。", tags:["杂物","鱼"]}
  ,{name:"鱼拓纸", type:"misc", buy:0, sell:2, note:"压一下，会留下轮廓。", tags:["杂物","打卡","鱼"]}
  ,{name:"盐渍鱼皮", type:"misc", buy:0, sell:2, note:"咸得像海风。", tags:["杂物","鱼"]}
];

function itemDef(name){
  return ITEM_DB.find(x=>x && x.name===name) || null;
}
function itemBuyPrice(name){
  const d=itemDef(name); return d ? (d.buy||0) : 0;
}
function itemSellPrice(name){
  if (typeof FISH_PRICE!=="undefined" && FISH_PRICE && FISH_PRICE[name]!=null) return FISH_PRICE[name];
  const d=itemDef(name); return d ? (d.sell||0) : 0;
}
function isSellable(name){
  const p=itemSellPrice(name);
  if (!p) return false;
  const d=itemDef(name);
  if (d && d.type==="meta") return false;
  return true;
}

const FISH_SET = new Set(Object.keys(FISH_PRICE));

function weightedPick(pairs) {
  // pairs: [ [name, weight], ... ]
  let total = 0;
  for (const [, w] of pairs) total += w;
  let r = Math.random() * total;
  for (const [name, w] of pairs) {
    r -= w;
    if (r <= 0) return name;
  }
  return pairs[pairs.length - 1][0];
}

function currentWaterProfile() {
  const w = state.stats.walk || 0;
  const f = (state.stats.fish || 0);
  const ch = (state.meta && typeof state.meta.chapter==="number") ? state.meta.chapter : 0;

  // 章节池：更远处（CH1）用独立水域
  const ch1List = (ch === 1 && typeof CH1_WATER_PROFILES !== "undefined" && CH1_WATER_PROFILES.length) ? CH1_WATER_PROFILES : null;
  const baseList = ch1List || WATER_PROFILES;

  // 玩家“沿岸走一段”造成的临时覆盖（按索引）
  if (state.meta && typeof state.meta.waterProfileOverrideIndex === "number" && baseList && baseList.length){
    const idx = ((state.meta.waterProfileOverrideIndex % baseList.length) + baseList.length) % baseList.length;
    return baseList[idx];
  }

  // CH1：随着行走/钓鱼轻微轮换
  if (ch1List){
    const idx = Math.abs(w + f) % ch1List.length;
    return ch1List[idx];
  }

  // 序章：旅行会变：走得越久，水域印象越往后走
  if (w < 10) return WATER_PROFILES[0];
  if (w < 22) return WATER_PROFILES[1];
  if (w < 40) return WATER_PROFILES[2];
  return WATER_PROFILES[3];
}



function fish() {
  // 钓鱼：只保留“选位置”，然后进入最普通的一次钓鱼条（多绿区 + 多次命中）
  // 今日目标：钓一次（不依赖成败）
  try{ dailyMark("action", { key:"fish", place:"water" }); }catch(e){}
  if (typeof advanceGameMinutes === "function") advanceGameMinutes(20);
  decayStats();

  state.meta = state.meta || {};
  state.meta.fish = state.meta.fish || {};

  log("你把线放进水里。", "fade");
  clearActions();

  btn("近岸", ()=> fishStartAtSpot("near"), "primary");
  btn("草边", ()=> fishStartAtSpot("grass"), "sub");
  btn("深水", ()=> fishStartAtSpot("deep"), "sub");
  btn("算了", ()=>{ log("你把线收回来。\n今天先这样。", "fade"); save(); main(); }, "sub");
}

function fishStartAtSpot(spot){
  state.meta = state.meta || {};
  state.meta.fish = state.meta.fish || {};
  state.meta.fish.lastSpot = spot;
  // session: 给后续结算用（深水回声偏置等）
  state.meta.fish.session = state.meta.fish.session || {};
  state.meta.fish.session.spot = spot;

  const prof = currentWaterProfile();
  const t = nowTimeInfo();
  const band = (t && t.band5) ? t.band5 : null;

  // —— 1) 掷出目标（类别 + 难度档）——
  // 类别：fish / junk / echo
  // spot 只影响倾向，不再做多层选择
  let wFish = 0.72, wJunk = 0.24, wEcho = 0.04;
  if (spot === "grass"){ wFish -= 0.12; wJunk += 0.10; wEcho += 0.02; }
  if (spot === "deep"){ wFish -= 0.18; wJunk -= 0.02; wEcho += 0.20; }
  if (band === "dusk"){ wJunk += 0.06; wFish -= 0.04; }
  if (band === "late"){ wEcho += 0.10; wFish -= 0.06; }

  // 归一化
  const s = Math.max(0.01, wFish+wJunk+wEcho);
  wFish/=s; wJunk/=s; wEcho/=s;

  let cat = "fish";
  const r = Math.random();
  if (r < wEcho) cat = "echo";
  else if (r < wEcho + wJunk) cat = "junk";

  // 尺寸/档：small / mid / big / echo（echo 用单独档）
  let size = "small";
  if (cat === "echo") size = "echo";
  else {
    // spot 决定“大鱼概率”
    let pBig = (spot==="deep") ? 0.22 : (spot==="near" ? 0.08 : 0.12);
    let pMid = (spot==="deep") ? 0.48 : 0.42;
    if (band === "late") pBig += 0.06;
    const rr = Math.random();
    if (rr < pBig) size = "big";
    else if (rr < pBig + pMid) size = "mid";
    else size = "small";
  }

  const hitsRequired = (size==="small"?2 : size==="mid"?4 : size==="big"?6 : 5);

  // —— 2) 由 spot + size 生成条参数（绿色区数量/面积/速度）——
  const base = {
    near:  { green: 0.30, seg: 2, speed: 0.55 },
    grass: { green: 0.28, seg: 3, speed: 0.65 },
    deep:  { green: 0.22, seg: 2, speed: 0.75 }
  }[spot] || { green:0.28, seg:2, speed:0.60 };

  const greenFactor = (size==="small"?1.00 : size==="mid"?0.90 : size==="big"?0.80 : 0.85);
  const speedAdd = (size==="small"?0.00 : size==="mid"?0.05 : size==="big"?0.08 : 0.06);

  const totalGreen = clamp(base.green * greenFactor, 0.12, 0.40);
  const segCount = base.seg;
  const speed = clamp(base.speed + speedAdd, 0.40, 1.05);

  const zones = genFishingZones(totalGreen, segCount, 0.07, 0.06);

  // —— 3) 启动一次“普通钓鱼条”——
  startFishingZoneMeter((res)=>{
    if (res === null){
      log("你把线收回来。\n今天先这样。", "fade");
      save(); main(); return;
    }
    if (res === false){
      // 失败温柔：给一点痕迹的概率（草边更高）
      if (chance(spot==="grass" ? 0.55 : 0.35)){
        const trace = weightedPick((prof && prof.junk) ? prof.junk : [["线头",10],["湿纸片",8],["旧瓶盖",6]]);
        state.inv[trace] = (state.inv[trace] || 0) + 1;
        log("你收得太急了。\n线带上来一点东西："+trace+"。", "fade");
      } else {
        log("你收得太急了。\n那点感觉散掉了。", "fade");
      }
      save(); main(); return;
    }

    // 成功：结算（回归“原有鱼类/水域表”）
    fishResolveAfterMeter({ band, echoBias: wEcho, junkBias: wJunk });

  }, { zones, speed, hitsRequired, title: "线在水里。\n你等着。", hint: "盯住条。指针扫到绿色就点。大东西要点更多次。" });
}

function fishResolveSimple(ctx){
  const prof = currentWaterProfile();

  // 做了事的感觉：轻微调整（沿用旧逻辑的方向）
  state.energy = Math.max(0, state.energy - 1);
  state.hunger = Math.min(MAX_HUNGER, state.hunger + 1);

  // 产出：按类别走
  if (ctx.cat === "echo") {
    const echoCandidates = (prof && prof.junk)
      ? prof.junk.filter(x=> (x[0].includes("纸") || x[0].includes("硬币") || x[0].includes("网") || x[0].includes("绳") || x[0].includes("扣")))
      : [["湿纸片",10],["旧硬币",2],["旧网片",1]];
    const echoItem = weightedPick(echoCandidates.length?echoCandidates:(prof?prof.junk:[["湿纸片",10]]));
    state.inv[echoItem] = (state.inv[echoItem] || 0) + 1;
    const echoLines = fishEchoLinesByBand(ctx.band);
    log("你钓到了一样东西："+echoItem+"。\n"+rand(echoLines), "fade");
    fishMaybeNpcAside(ctx.band);
    try{ if (window.addEcho) addEcho(state, { fog: 0.05, salt: 0.02 }); }catch(e){}
    if (typeof maybeEncounter === "function") maybeEncounter();
    if (typeof maybeInsertEchoWhisper === "function") maybeInsertEchoWhisper(0.025);
    save(); main(); return;
  }

  if (ctx.cat === "junk") {
    const item = weightedPick((prof && prof.junk) ? prof.junk : [["线头",10],["旧瓶盖",8],["玻璃珠",5],["小扣子",4]]);
    state.inv[item] = (state.inv[item] || 0) + 1;
    log("你钓到了一样东西："+item+"。", "fade");
    fishMaybeNpcAside(ctx.band);
    try{ if (window.addEcho) addEcho(state, { tin: 0.03, fog: 0.01 }); }catch(e){}
    if (typeof maybeEncounter === "function") maybeEncounter();
    if (typeof maybeInsertEchoWhisper === "function") maybeInsertEchoWhisper(0.015);
    save(); main(); return;
  }

  // fish
  const fishName = fishNameBySize(ctx.size, prof);
  state.stats.fish = (state.stats.fish || 0) + 1;
  log("你钓到了一条"+fishName+"。", "fade");
  fishMaybeNpcAside(ctx.band);
  try{ if (window.addEcho) addEcho(state, { salt: 0.05, fog: 0.01 }); }catch(e){}
  if (typeof maybeEncounter === "function") maybeEncounter();
  if (typeof maybeInsertEchoWhisper === "function") maybeInsertEchoWhisper(0.02);
  save(); main();
}

function fishNameBySize(size, prof){
  // 优先使用水域画像里的鱼表（带权重），这样钓到的就是“可售卖的具体鱼名”
  if (prof && Array.isArray(prof.fish) && prof.fish.length){
    const list = prof.fish.map(([name, w])=>{
      const p = (window.FISH_PRICE && FISH_PRICE[name]) ? FISH_PRICE[name] : (FISH_PRICE && FISH_PRICE[name]) ? FISH_PRICE[name] : 1;
      let factor = 1;
      if (size === "small"){
        // 小鱼更偏便宜的
        factor = (p >= 10) ? 0.5 : (p >= 7) ? 0.8 : 1.2;
      } else if (size === "big"){
        // 大鱼更容易出现高价/稀有
        factor = (p >= 10) ? 1.6 : (p >= 7) ? 1.25 : 0.9;
      }
      return [name, Math.max(0.01, w * factor)];
    });
    return weightedPick(list);
  }

  // 兜底：如果画像缺失，就仍然返回“泛鱼名”
  const small = (prof && prof.fishSmall) ? prof.fishSmall : ["小鱼","一条小鱼","一条细鱼"];
  const mid   = (prof && prof.fishMid)   ? prof.fishMid   : ["鱼","一条鱼","一条湿漉漉的鱼"];
  const big   = (prof && prof.fishBig)   ? prof.fishBig   : ["大鱼","一条大鱼","一条沉甸甸的鱼"];
  if (size==="small") return rand(small);
  if (size==="big") return rand(big);
  return rand(mid);
}

function fishMaybeNpcAside(band){
  // 序章：猫/鹿极低概率插一句（不刷屏）
  if (!inPrologue()) return;
  if (!chance(band==="late" || band==="dusk" ? 0.06 : 0.03)) return;
  const who = chance(0.55) ? "cat" : "deer";
  const lines = (who==="cat")
    ? ["猫在旁边打了个哈欠。","猫像是在笑，又像只是眯了眯眼。","猫甩了甩尾巴。"]
    : ["鹿站在远一点的地方，听着水声。","鹿把头抬了一下，又放下了。","鹿像是看了你一眼。"];
  log(rand(lines), "fade");
}

function genFishingZones(totalGreen, segCount, minWidth, minGap){
  totalGreen = clamp(totalGreen, 0.10, 0.45);
  segCount = Math.max(1, Math.min(3, segCount|0));
  minWidth = Math.max(0.04, minWidth || 0.07);
  minGap = Math.max(0.03, minGap || 0.06);

  // 尝试多次生成，确保可用
  for (let tries=0; tries<60; tries++){
    let remaining = totalGreen;
    const widths = [];
    for (let i=0;i<segCount;i++){
      const leftSegs = segCount - i;
      const wMin = minWidth;
      const wMax = Math.min(remaining - (leftSegs-1)*minWidth, 0.22);
      if (wMax < wMin) break;
      const w = (i===segCount-1) ? remaining : (wMin + Math.random()*(wMax-wMin));
      widths.push(w);
      remaining -= w;
    }
    if (widths.length !== segCount) continue;

    const gapsTotal = minGap*(segCount-1);
    const free = 1 - gapsTotal - widths.reduce((a,b)=>a+b,0);
    if (free < 0.02) continue;

    // 分配 free 到段前/段间/段后
    let cursor = Math.random()*free;
    const zones = [];
    for (let i=0;i<segCount;i++){
      const start = cursor;
      const end = start + widths[i];
      zones.push({start, end});
      cursor = end + minGap + Math.random()*((free/(segCount+1)) || 0);
    }

    // 规范化：确保在 [0,1]
    const maxEnd = zones[zones.length-1].end;
    if (maxEnd > 1) {
      const shift = maxEnd - 1;
      for (const z of zones){ z.start -= shift; z.end -= shift; }
    }
    if (zones[0].start < 0) {
      const shift = -zones[0].start;
      for (const z of zones){ z.start += shift; z.end += shift; }
    }

    // 校验间隔
    let ok = true;
    for (let i=1;i<zones.length;i++){
      if (zones[i].start - zones[i-1].end < minGap-1e-6) ok = false;
    }
    if (!ok) continue;

    return zones;
  }

  // fallback：一段居中
  const w = Math.max(minWidth, totalGreen);
  return [{start: 0.5 - w/2, end: 0.5 + w/2}];
}

function startFishingZoneMeter(onDone, opts){
  const overlay = document.getElementById("meterOverlay");
  const track   = document.getElementById("meterTrack");
  const needle  = document.getElementById("meterNeedle");
  const pullBtn = document.getElementById("meterPullBtn");
  const cancelBtn = document.getElementById("meterCancelBtn");
  const title = document.getElementById("meterTitle");
  const hint = document.getElementById("meterHint");

  const zones = (opts && opts.zones) ? opts.zones : [{start:0.42,end:0.58}];
  const speed = (opts && typeof opts.speed === "number") ? opts.speed : 0.60; // 往返速度
  const hitsRequired = (opts && opts.hitsRequired) ? opts.hitsRequired : 2;
  title.textContent = (opts && opts.title) ? opts.title : "线在水里。";
  hint.textContent = (opts && opts.hint) ? opts.hint : "指针到绿色时点一下。";

  // 生成多段绿色区
  // 清掉旧绿块
  Array.from(track.querySelectorAll(".meterGreen")).forEach(n=> n.remove());
  zones.forEach(z=>{
    const g = document.createElement("div");
    g.className = "meterGreen";
    g.style.left = `${Math.floor(z.start*1000)/10}%`;
    g.style.width = `${Math.floor((z.end-z.start)*1000)/10}%`;
    track.appendChild(g);
  });

  overlay.style.display = "flex";

  let hits = 0;
  let startAt = performance.now();
  let last = startAt;
  let dir = 1;
  let cursor = 0;
  const maxMs = 20000; // 温柔上限：20s

  function inGreen(x){
    for (const z of zones){
      if (x >= z.start && x <= z.end) return true;
    }
    return false;
  }

  function cleanup(){
    pullBtn.onclick = null;
    cancelBtn.onclick = null;
    if (_raf) cancelAnimationFrame(_raf);
    overlay.style.display = "none";
  }

  cancelBtn.onclick = ()=>{ cleanup(); onDone(null); };

  pullBtn.onclick = ()=>{
    const ok = inGreen(cursor);
    if (ok){
      hits += 1;
      hint.textContent = `命中 ${hits}/${hitsRequired}`;
      // 轻微闪一下
      track.style.opacity = "0.75";
      setTimeout(()=>{ track.style.opacity = ""; }, 90);
      if (hits >= hitsRequired){
        cleanup();
        onDone(true);
      }
    } else {
      hint.textContent = `没对上（${hits}/${hitsRequired}）`;
      // 轻微抖一下
      needle.style.transform = "translateX(-2px)";
      setTimeout(()=>{ needle.style.transform = ""; }, 80);
    }
  };

  function step(now){
    const dt = (now - last) / 1000;
    last = now;

    // ping-pong
    cursor += dir * speed * dt;
    if (cursor >= 1){ cursor = 1; dir = -1; }
    if (cursor <= 0){ cursor = 0; dir = 1; }

    needle.style.left = `${Math.floor(cursor*1000)/10}%`;

    if (now - startAt > maxMs){
      cleanup();
      onDone(false);
      return;
    }
    _raf = requestAnimationFrame(step);
  }
  let _raf = requestAnimationFrame(step);
}

function fishResolveAfterMeter(ctx){
  const sess = state.meta.fish.session || {};
  const prof = currentWaterProfile();
  const band = ctx.band;

  // 成功：精神/饥饿微调（沿用旧钓鱼逻辑的“做了事”的感觉）
  state.energy = Math.max(0, state.energy - 1);
  state.hunger = Math.min(MAX_HUNGER, state.hunger + 1);

  // 类别：鱼 / 杂物 / 回声物（由选择倾向轻轻偏转）
  let echoBias = Math.max(0, Math.min(0.35, ctx.echoBias));
  let junkBias = Math.max(0.05, Math.min(0.55, ctx.junkBias));

  let r = Math.random();
  let gotEcho = (r < echoBias);
  let gotJunk = (!gotEcho) && (r < (echoBias + junkBias));

  // 深水更容易“回声物”
  if (sess.spot === "deep" && !gotEcho && chance(0.18)) { gotEcho = true; gotJunk = false; }

  if (gotEcho) {
    const echoCandidates = (prof && prof.junk)
      ? prof.junk.filter(x=> (x[0].includes("纸") || x[0].includes("硬币") || x[0].includes("网") || x[0].includes("绳") || x[0].includes("扣")))
      : [["湿纸片",10],["旧硬币",2],["旧网片",1]];
    const echoItem = weightedPick(echoCandidates.length?echoCandidates:(prof?prof.junk:[["湿纸片",10]]));
    state.inv[echoItem] = (state.inv[echoItem] || 0) + 1;
    const echoLines = fishEchoLinesByBand(band);
    log("你钓到了一样东西："+echoItem+"。\n"+rand(echoLines), "fade");
    maybeFishNpcAside(band);
    save(); main();
    return;
  }

  if (gotJunk) {
    const item = weightedPick((prof && prof.junk) ? prof.junk : [["线头",10],["旧瓶盖",8],["湿纸片",6]]);
    if (item === "旧硬币") { if (chance(0.5)) state.coins += 1; }
    state.inv[item] = (state.inv[item] || 0) + 1;
    log(rand((prof && prof.feel) ? prof.feel : ["水面轻轻动了一下。"]), "fade");
    log("你钓到了一样东西："+item+"。", "fade");
    maybeFishNpcAside(band);
    save(); main();
    return;
  }

  const fishName = weightedPick((prof && prof.fish) ? prof.fish : [["鲫鱼",10]]);
  state.inv[fishName] = (state.inv[fishName] || 0) + 1;
  state.stats.fish = (state.stats.fish||0) + 1;
  log(rand((prof && prof.feel) ? prof.feel : ["你感觉到线在水里轻轻一紧。"]), "fade");
  log("你钓到了一条"+fishName+"。", "fade");
  maybeFishNpcAside(band);
  state.meta = state.meta || {};
  state.meta.lastCatch = { name: fishName, band };
  try{ if (window.addEcho) addEcho(state, { salt: 0.05, fog: 0.01 }); }catch(e){}
  if (typeof maybeEncounter === "function") maybeEncounter();
  if (typeof maybeInsertEchoWhisper === "function") maybeInsertEchoWhisper(0.02);

  save();

  clearActions();
  btn("收好", ()=>{ save(); main(); }, "primary");
  btn("炫耀一下", fishBoastLastCatch, "sub");
}

function fishBoastLastCatch(){
  const last = (state.meta && state.meta.lastCatch) ? state.meta.lastCatch : null;
  if (!last || !last.name) { save(); main(); return; }
  const fishName = last.name;
  const band = last.band || "morning";

  clearActions();

  // 你先开口：尽量不重复
  log(pickNonRepeat("boast_open", [
    "你把鱼提起来。",
    "你把鱼举给他看。",
    "你晃了晃线上的那条鱼。",
    "你把鱼放到更亮的地方。",
    "你清了清嗓子，像要宣布一件小事。",
    "你把鱼的鳞光对准他的眼睛。"
  ]), "fade");

  state.meta = state.meta || {};
  const rel   = (state.meta && state.meta.catRel) ? state.meta.catRel : 0;
  const irrit = (state.meta && state.meta.catIrrit) ? state.meta.catIrrit : 0;
  const basePrice = (typeof FISH_PRICE !== "undefined" && FISH_PRICE[fishName]) ? FISH_PRICE[fishName] : 0;

  // 如果你太频繁“炫耀”，他会直接懒得搭理（但偶尔也会停一下）
  if (irrit >= 6 && chance(0.35)){
    log(pickNonRepeat("boast_cat_tired1", [
      "他看也不看，把尾巴往另一边挪了挪。",
      "他像听见了，但没把它算作一句话。",
      "他把眼睛闭了一秒，像是在把你从画面里擦掉。"
    ]), "fade");
    if (rel >= 3 && chance(0.25)){
      log("过了一会儿，他又睁开眼。视线落在你那条鱼上，又移开。", "fade");
    }
    // 稍微降一点烦躁：反正他已经“反击”过很多次
    state.meta.catIrrit = Math.max(0, irrit - 2);
    btn("收好", ()=>{ save(); main(); }, "primary");
    return;
  }

  // 猫儿不会被这种东西吓到：他要么反击，要么假装不在意。
  const glanceKey = rel >= 3 ? "boast_glance_warm" : "boast_glance_cold";
  log(pickNonRepeat(glanceKey, rel >= 3 ? [
    "他抬眼看了你一下，像在确认你还在玩。",
    "他瞟了你一眼，眼神里有一点点『行吧』。",
    "他没有接话，但耳朵动了一下。",
    "他像要笑，又把那一点笑收回去。"
  ] : [
    "他抬眼看了你一下就收回去。",
    "他瞟了你一眼，眼神就收了回去。",
    "他没有接话。",
    "他把注意力放回水面，好像你只是路过。"
  ]), "fade");

  // 反击的方式：大多拿出“更好”的；少量改成别的东西（让反击不总是同一招）
  const useAltCounter = chance(0.18) && (state.stats && state.stats.fish >= 3);
  if (useAltCounter){
    log(pickNonRepeat("boast_counter_alt", [
      "他不拿鱼。　他拿出一枚旧硬币，在指间转了半圈。",
      "他把一段线头抛到你脚边，像丢下一句『别吵』。",
      "他把一片湿纸片摊开，纸上什么也没有。"
    ]), "fade");
  } else {
    const better = fishPickBetterThan(fishName);
    log(pickNonRepeat("boast_counter_fish", [
      `他伸手把一条${better}从袋口掏出来，停在你面前一瞬。`,
      `他把${better}往灯下晃了一下，又收回去。`,
      `他把${better}拎起来，比划了个更高的。`,
      `他把${better}按在袋口，像在盖章：『更大。』`,
      `他把${better}摆到你那条旁边，沉默得很认真。`
    ]), "fade");

    // 关系好一点时，偶尔会“装作随手”给你
    const giveChance = Math.min(0.55, (rel >= 4 ? 0.32 : rel >= 3 ? 0.22 : 0.10) + (basePrice>=8?0.08:0));
    if (rel >= 3 && chance(giveChance)) {
      state.inv[better] = (state.inv[better] || 0) + 1;
      log(pickNonRepeat("boast_give", [
        `那条${better}落在你脚边。`,
        `他把${better}丢过来，力道不重。`,
        `他把${better}放下，转开了视线。`,
        `他把${better}推到你手边：『别弄丢。』`
      ]), "fade");
    } else {
      log(pickNonRepeat("boast_end", [
        "他把手收回兜里。",
        "他把袋口扣住。",
        "他站回原来的位置。",
        "他把尾巴轻轻一摆，像把话划掉。"
      ]), "fade");
    }
  }

  // 一点点关系变化：你越吵他越烦，但反击完也就算了
  const irritUp = (rel >= 4) ? 0.28 : (rel >= 2 ? 0.45 : 0.55);
  if (chance(irritUp)) state.meta.catIrrit = (state.meta.catIrrit||0) + 1;
  if (rel >= 2 && chance(0.18)) state.meta.catRel = rel + 1;

  btn("收好", ()=>{ save(); main(); }, "primary");
}



function fishTagsOf(name){
  const tags = [];
  if (!name) return tags;
  const add = (t)=>{ if (t && !tags.includes(t)) tags.push(t); };

  // 8个标签：发光 / 透明 / 尖刺 / 巨大 / 成群/碎 / 海的证据 / 机械错觉 / 温热可食
  if (name.includes("灯笼") || name.includes("月光")) add("发光");
  if (name.includes("玻璃")) add("透明");
  if (name.includes("针") || name.includes("梭") || name.includes("刺")) add("尖刺");
  if (name === "翻车鱼") add("巨大");
  if (["沙丁鱼","鳀鱼","银鱼","碎秒鲦"].includes(name) || name.includes("碎秒")) add("成群/碎");
  if (name.includes("海") || ["鲻鱼","海鲈","银鲳","沙丁鱼","鳀鱼","秋刀鱼","海马","灯笼鱼","翻车鱼","盐尾鲻"].includes(name)) add("海的证据");
  if (name.includes("纸") || name.includes("倒游") || name.includes("回声") || name.includes("盐尾") || name.includes("碎秒")) add("机械错觉");

  // 默认：不太怪的，就算“温热可食”
  if (!tags.includes("发光") && !tags.includes("透明") && !tags.includes("机械错觉") && !tags.includes("巨大")) add("温热可食");

  return tags;
}

function fishBoastTo(target, onDone){
  const last = (state.meta && state.meta.lastCatch) ? state.meta.lastCatch : null;
  const back = onDone || ({
    salt: openSaltMaker,
    net: openNetMender,
    turtle: openTurtleBoss,
    fox: openArcadeFox,
    cat: openCat
  }[target] || main);

  if (!last || !last.name){
    log("你口袋里空着。", "fade");
    save();
    back();
    return;
  }

  clearActions();

  const fishName = last.name;
  const tags = fishTagsOf(fishName);
  const tag = (tags && tags.length) ? tags[0] : "温热可食";

  const npcName = ({
    salt:"海鸥",
    net:"鹭",
    turtle:"龟",
    fox:"狐狸",
    cat:"猫",
    deer:"鹿"
  }[target] || "对方");

  const npcSay = (t)=>log(`【${npcName}】“${t}”`, "fade");

  log(`你把鱼拿出来：${fishName}。`, "fade");

  // 猫：会看心情，不一定回应
  if (target==="cat"){
    const irrit = (state.meta && state.meta.catIrrit) ? state.meta.catIrrit : 0;
    const lvl = (irrit>=6) ? 3 : (irrit>=4) ? 2 : (irrit>=2) ? 1 : 0;

    if (lvl>=3){
      log("猫整理绳子，不抬头。", "fade");
      btn("收回去", back, "sub");
      return;
    }
    if (lvl>=2){
      log("猫的视线扫过一眼。", "fade");
      log("猫把灯罩转开。", "fade");
      log("。。。。", "fade");
      btn("收回去", back, "sub");
      return;
    }
  }

  const pools = {
    salt:{
      "海的证据":["嗯，对味。","你身上盐更重了。","别给我看。看了就想喝水。"],
      "成群/碎":["一把就够，别数。","碎的东西最好卖。","你也像这一把，散。"],
      "发光":["亮的东西更渴。","拿远点，晃眼。","你拿它照路？路会收费。"],
      "透明":["这算什么货？","看不见就别硬说有。","你就爱证明自己没睡。"],
      "尖刺":["扎手，不收。","你自己捧着，别戳我摊。"],
      "巨大":["袋子装不下。","你拿它压什么？压不住。"],
      "机械错觉":["叮味儿。","这不是鱼，是零钱。"],
      "温热可食":["这个像真的。","拿去小馆，别在我这儿晃。"]
    },
    net:{
      "尖刺":["扎线。","别靠近结。","你拿着，小心别扎自己。"],
      "发光":["光会让结松。","别照我手。"],
      "透明":["像没打完的结。","你想让我假装看见？"],
      "海的证据":["盐会把线变硬。","你快到潮线了。"],
      "巨大":["网装不下。","你背不走。"],
      "机械错觉":["叮声会把线震断。"],
      "温热可食":["拿去小馆。别在水边晾。"],
      "成群/碎":["别数。数久了就松。"]
    },
    turtle:{
      "温热可食":["这个像真的。","能炖。","你终于捞到点能压住自己的。"],
      "发光":["凉。不顶胃。","别照我眼。"],
      "透明":["没味。","你就爱捞空的。"],
      "海的证据":["海味会让你更渴。","你快到了。"],
      "尖刺":["麻烦。","扎嘴。"],
      "巨大":["炖一晚上也不一定熟。"],
      "机械错觉":["这像零件，不像鱼。"],
      "成群/碎":["一碗不够。","别急着吃。"]
    },
    fox:{
      "发光":["叮叮叮。","奖励音效。"],
      "巨大":["boss。","打不过。"],
      "透明":["bug。","贴图丢了。"],
      "机械错觉":["同类。","这能当硬币。"],
      "海的证据":["下一关在潮线。","你闻到盐了。"],
      "尖刺":["道具。","小心扎手，别扎我机子。"],
      "温热可食":["不吃。拿去热的地方。"],
      "成群/碎":["碎得刚好。","投进去也许能响。"]
    },
    cat:{
      "发光":[
        ["猫把灯罩转偏，光避开你的手。","【猫】“收起来。”"],
        ["猫看一秒就移开。","【猫】“晃眼。”"]
      ],
      "透明":[
        ["猫盯着看很久。","【猫】“别硬说有。”"],
        ["猫把收据翻面，背面空白。","【猫】“空的。”"]
      ],
      "尖刺":[
        ["猫把袋子推过来，袋口折好。","【猫】“装好。”"]
      ],
      "巨大":[
        ["猫把秤砣收起来。","【猫】“称不了。”"]
      ],
      "海的证据":[
        ["猫闻到盐味，动作停一下。","【猫】“快到了。”"]
      ],
      "机械错觉":[
        ["猫耳朵动一下。","【猫】“别敲。”"]
      ],
      "温热可食":[
        ["猫把鱼推回你那边。","【猫】“拿走。”"]
      ],
      "成群/碎":[
        ["猫看了一眼。","。。。。"]
      ]
    },
    deer:{
      "海的证据":["你闻到盐了吗？","你快到了。"],
      "发光":["亮的是你。","别照太久。"],
      "透明":["你在证明什么？","看不见不代表没有。"],
      "尖刺":["小心。","梦会扎人。"],
      "巨大":["你背得动，但你带不走。","它会记得你。"],
      "机械错觉":["像铃。","你按过。"],
      "温热可食":["你想变重一点。","去小馆坐下。"],
      "成群/碎":["你手里很满。","你话也很满。"]
    }
  };

  if (target==="cat"){
    const pool = pools.cat[tag] || pools.cat["温热可食"];
    const entry = rand(pool);
    (entry || []).forEach(line=>log(line, "fade"));
  } else {
    const pool = (pools[target] || {});
    const arr = pool[tag] || pool["温热可食"] || ["……"];
    const t = rand(arr);
    npcSay(t);
  }

  save();
  btn("收回去", back, "sub");
}

function fishPickBetterThan(name){
  // 基于配置表大致“更好”的鱼：优先选价格更高的
  const basePrice = (typeof FISH_PRICE !== "undefined" && FISH_PRICE[name]) ? FISH_PRICE[name] : 0;
  const candidates = (typeof FISH_PRICE !== "undefined")
    ? Object.keys(FISH_PRICE).filter(k => (FISH_PRICE[k]||0) > basePrice)
    : [];
  if (!candidates.length) {
    // 找不到就给一个常见更“体面”的
    return chance(0.5) ? "青鱼" : "黑鱼";
  }
  // 越大差价越容易出现
  candidates.sort((a,b)=>(FISH_PRICE[b]||0)-(FISH_PRICE[a]||0));
  const top = candidates.slice(0, Math.min(6, candidates.length));
  return rand(top);
}


function fishEchoLinesByBand(band){
  const L = {
    dawn: ["纸是湿的。字却很清楚。","像有人刚刚放下。","你读完，水声还是水声。"],
    morning: ["你把它摊开，又合上。","字很短，短得像怕被看见。","你没有急着读第二遍。"],
    afternoon: ["纸边晒得发白。","你读完才发现手心也湿了。","像从水里捞起一口气。"],
    dusk: ["字有点旧。","像是傍晚才会说出口的那种话。","你把它收好，没声张。"],
    late: ["字像被夜压过。","你读到一半停了一下。","你把它交给口袋。"]
  };
  return L[band] || ["你把它收好。"];
}

function maybeFishNpcAside(band){
  // 序章：猫/鹿插一句（很低概率，不刷屏）
  if (!inPrologue || !inPrologue()) return;
  if (!chance(0.10)) return;
  const who = chance(0.55) ? "cat" : "deer";
  if (who === "cat") {
    const lines = {
      dawn:["猫在远处伸了个懒腰。像在说：别急。"],
      morning:["猫看了你一眼，又把视线收回去。"],
      afternoon:["猫把尾巴甩了一下。水面也跟着抖了抖。"],
      dusk:["猫像是笑了一声。你没回头。"],
      late:["猫的眼睛亮了一下，又暗下去。"]
    };
    log(rand((lines[band]||["猫没有说话。"])) , "fade");
  } else {
    const lines = {
      dawn:["鹿站得很远。风把它的影子拉长。"],
      morning:["鹿听了一会儿水声，像在替你等。"],
      afternoon:["鹿抬了抬头。你不知道它在看哪里。"],
      dusk:["鹿走过的时候，草里有很轻的响。"],
      late:["鹿没有靠近。它只是还在。"]
    };
    log(rand((lines[band]||["鹿没有说话。"])) , "fade");
  }
}

// 旧接口保留：防止其他地方还调用（现在不再使用）
function resolveFishAttempt(_meterOk) {
  // 已弃用：钓鱼改为“读水 + 选择”
  log("你把线收回来。\n今天先这样。", "fade");
  save();
  main();
}








function catGiveSmoke(){
  clearActions();
  const has = invCount("烟")>0;
  if (!has){
    log("你摸了摸口袋：没有烟。", "fade");
    btn("返回", openCat, "sub");
    return;
  }
  log("你把烟递过去。", "fade");
  btn("递过去", ()=>{
    invDec("烟",1);
    state.meta = state.meta || {};
    state.meta.catRel = (state.meta.catRel||0) + 1;

    // enter smoking state: lasts several returns to this menu
    state.meta.catSmokeTurns = 6;

    log(rand([
      "猫接过烟，低头点上。",
      "猫把烟夹回指间，火光亮了一下。",
      "猫停了一下，才把烟点起来。"
    ]), "fade");
    log(rand([
      "他还是没看你。",
      "烟味很淡，像从别处吹来的。"
    ]), "fade");

    // tiny calm for player
    if (chance(0.35)) applySanity(+1, []);

    if ((state.meta.catRel||0) >= 3) unlockAchievement("猫认可了一点点");
    unlockAchievement("看见猫抽烟");
    save(); openCat();
  }, "primary");
  btn("算了", openCat, "sub");
}



function catGiveFish(){
  clearActions();
  // any fish items are tagged "鱼" or have name includes "鱼"
  const fish = Object.keys(state.inv||{}).filter(n=>{
    const d = itemDef(n);
    if (!d) return false;
    const tagFish = d.tags && d.tags.includes("鱼");
    return tagFish || n.includes("鱼");
  });
  if (!fish.length){
    log("你翻了翻：没有鱼。", "fade");
    btn("返回", openCat, "sub");
    return;
  }
  log("你挑一条鱼递过去。", "fade");
  fish.forEach(n=>{
    btn(`${n} ×${invCount(n)}`, ()=>{
      invDec(n,1);
      const silent = (state.meta && state.meta.catMuteTurns>0) || ((state.meta && (state.meta.catIrrit||0)>=6) ? true : false);
      const pool = silent ? [
        "猫没出声，只把鱼收走。",
        "猫接过鱼，视线没有抬起来。",
        "猫把鱼压进袋口，灯罩没动。"
      ] : [
        "猫的眼睛亮了一下，很快又暗下去。",
        "猫接过鱼，动作很快。",
        "猫没有说谢谢。"
      ];
      log(rand(pool), "fade");
      state.meta.catRel = (state.meta.catRel||0) + 1;
      // sometimes cat gives small food back when you're hungry
      if (state.hunger>=7 && chance(0.45)){
        invAdd("干粮",1);
        log("猫把一小包干粮丢到你脚边。", "fade");
      }
      save(); openCat();
    }, "sub");
  });
  btn("算了", openCat, "sub");
}


function catWatchSmoke(){
  clearActions();
  state.meta = state.meta || {};
  state.meta.catWatch = (state.meta.catWatch||0) + 1;

  log(rand([
    "你没有说话。",
    "你站在他旁边。",
    "你把脚步放轻。"
  ]), "fade");

  log(rand([
    "他没看你，只把火点稳。",
    "你停在他旁边，他的视线绕过你，落在更远处。",
    "他把烟换了个手。"
  ]), "fade");

  // small calm effect
  applyRest(+1, 0, []);
  if (chance(0.18)) log("[meta]你是不是也在被看着？[/meta]", "fade");

  if (state.meta.catWatch === 1) unlockAchievement("陪猫抽一会儿");
  if (state.meta.catWatch >= 3 && chance(0.35)){
    state.meta.catIrrit = (state.meta.catIrrit||0) + 1;
    log(rand(["猫抖了抖烟灰。","猫把烟掐得很干净。"]), "fade");
  }

  save(); openCat();
}

function catBorrowFireMenu(){
  clearActions();
  log("你伸手示意了一下。", "fade");

  btn("借火", catBorrowFire, "primary");
  btn("给他点火", catLightForCat, "sub");
  btn("一起抽烟", catSmokeTogether, "sub");
  btn("算了", openCat, "sub");
}

function catSmokeMainLabel(){
  return "抽烟";
}

function catSmokeMainAction(){
  clearActions();
  state.meta = state.meta || {};
  const irrit = Number(state.meta.catIrrit||0);
  const lvl = (irrit>=6) ? 3 : (irrit>=4) ? 2 : (irrit>=2) ? 1 : 0;

  log(pickNonRepeat("cat_smoke_start2", [
    "猫把烟叼着，火停在半路。",
    "猫把火按下去又松开。",
    "火亮一下就灭。猫没急。",
    "猫把烟灰先弹掉，再点烟。",
    "猫把打火机放桌上，没推给你。"
  ]), "fade");

  addToneChoices({
    soft:{ line:"我也点一根。", run:()=>{
      logPlayerTone("soft", "我也点一根。");
      if (invCount("烟")<=0){
        log("你摸了摸口袋，空的。", "fade");
        save();
        btn("回去", openCat, "sub");
        return;
      }
      if (lvl<=1){
        log("猫把打火机推到桌边。", "fade");
      } else {
        log("猫把打火机收回台下。", "fade");
      }
      save();
      btn("回去", openCat, "sub");
    }},
    tease:{ line:"你抽烟是怕自己醒？", run:()=>{
      logPlayerTone("tease", "你抽烟是怕自己醒？");
      state.meta.catIrrit = Number(state.meta.catIrrit||0) + 1;
      const lvl2 = (state.meta.catIrrit>=6) ? 3 : (state.meta.catIrrit>=4) ? 2 : (state.meta.catIrrit>=2) ? 1 : 0;

      if (lvl2===0){
        log("猫盯你一秒。", "fade");
        log("【猫】“你话真多。”", "fade");
      } else if (lvl2<=2){
        log("猫把烟掐了。", "fade");
        log("。。。。", "fade");
      } else {
        state.meta.catClosedTurns = Math.max(Number(state.meta.catClosedTurns||0), 2);
        log("猫起身把灯罩转开。", "fade");
        log("。。。。", "fade");
      }
      save();
      btn("回去", openCat, "sub");
    }},
    silent:{ line:"。。。。", run:()=>{
      logPlayerTone("silent", "。。。。");
      log("猫继续抽。烟往水面飘。", "fade");
      if (state.meta.catIrrit>0) state.meta.catIrrit -= 1;
      save();
      btn("回去", openCat, "sub");
    }}
  }, openCat, "算了");
}

function catLightForCat(){
  clearActions();
  const hasFire = (invCount("打火机")>0 || invCount("火柴")>0);
  if (!hasFire){
    log("你伸手翻了翻口袋。", "fade");
    log("没有火。", "fade");
    btn("返回", catBorrowFireMenu, "sub");
    return;
  }
  // 不消耗你的烟；只耗一次火柴（如果你用火柴）
  if (invCount("火柴")>0 && invCount("打火机")<=0 && chance(0.6)) invDec("火柴", 1);
  log(rand([
    "你把火点稳，凑到他那边。",
    "你把火凑过去，停得很稳。",
    "你抬手挡了一下风，火光贴近他。"
  ]), "fade");
  log(rand([
    "他没有说谢谢。",
    "他把烟含住，吸了一口就收回去。",
    "他把烟点上，手指扣住火光的边缘。"
  ]), "fade");
  // 小概率敏感受惊（不加“猫动作”，只给反差）
  if (chance(0.12)){
    log(rand([
      "火石声一响，他眼睫抖了一下。",
      "火光跳了一下，他把视线移开。",
      "你刚合上打火机，他指节用力了一瞬。"
    ]), "fade");
  }
  advanceGameMinutes(1);
  btn("返回", openCat, "sub");
}

function catSmokeTogether(){
  clearActions();
  state.meta = state.meta || {};
  state.meta.catRel = state.meta.catRel || 0;

  // 需要你有烟
  const sm = Object.keys(state.inv||{}).find(k=>invCount(k)>0 && (itemDef(k)?.type==="smoke"));
  if (!sm){
    log("你摸了摸口袋。", "fade");
    log("没摸到烟。", "fade");
    btn("返回", openCat, "sub");
    return;
  }

  // 点火时他很容易被惊到（小概率）
  if (chance(0.18)){
    log(rand([
      "火光跳了一下，他眨得很快。",
      "你刚碰到打火机，他肩膀抖了一下。",
      "火石声一响，他手指收紧。"
    ]), "fade");
  }

  invDec(sm, 1);
  log(rand([
    "你抽出一根烟，放在他手边。",
    "你把烟放到他手边。",
    "你从盒里抽出一根，轻轻放下。"
  ]), "fade");

  log(rand([
    "猫把烟夹走，没抬眼。",
    "猫把烟叼走，又换到另一边。",
    "猫停了一下，才把烟叼上去。"
  ]), "fade");

  log(rand([
    "你们都没说话。",
    "烟烧得很慢。",
    "风把灰吹走。"
  ]), "fade");

  // 反差萌：极小概率被吓到哭（不解释）
  if (chance(0.04)){
    log(rand([
      "他抬手按住眼角。",
      "他偏开脸，吸了一口，又停住。",
      "他把烟掐得很快，指节发白。"
    ]), "fade");
  }

  state.meta.catRel += chance(0.6) ? 1 : 0;
  applySanity(+1, []);
  applyRest(+1, 0, []);
  save(); openCat();
}

function catBorrowFire(){
  clearActions();
  log("你把打火机抬了抬。", "fade");
  if (chance(0.58)){
    log(rand([
      "他把火递过来，又收回去。",
      "火光贴近一下，很快稳住。",
      "火石声响了一下。"
    ]), "fade");
    applySanity(+1, []);
    applyRest(+0, 0, []);
    save(); openCat();
  } else {
    log(rand([
      "他没理你。",
      "他把视线移开。",
      "你等了一会儿，火没有来。"
    ]), "fade");
    state.meta.catIrrit = (state.meta.catIrrit||0) + 1;
    save(); openCat();
  }
}


function catHarass(){
  clearActions();
  state.meta = state.meta || {};
  state.meta.catIrrit = Number(state.meta.catIrrit||0) + 1;

  const irrit = state.meta.catIrrit||0;
  const lvl = (irrit>=6) ? 3 : (irrit>=4) ? 2 : (irrit>=2) ? 1 : 0;

  const light = [
    "你伸手靠近秤砣。猫把秤砣挪开。",
    "你凑近看鱼。猫把灯罩转偏。",
    "你盯着猫的眼。猫把视线移开。",
    "你敲了敲台面。猫把收据压住。",
    "你学了一声“喵”。猫把烟掐了。"
  ];

  const heavy = [
    "猫把收据整叠收进台下。",
    "猫把灯罩转开，光落到水面。",
    "猫把鱼全部挪到后面，只留空秤。",
    "猫开始擦台面，擦得很久。",
    "猫把“买/卖”的牌子翻过去，背面空白。"
  ];

  const closePool = [
    "猫收摊。灯灭。",
    "猫把秤盘清空。你这边只剩潮气。",
    "猫把灯罩转开，光落到水面。它不再看你。"
  ];

  if (lvl>=3){
    state.meta.catClosedTurns = Math.max(Number(state.meta.catClosedTurns||0), 2);
    log(pickNonRepeat("cat_harass_close", closePool), "fade");
    save();
    btn("走开", ()=>{ save(); main(); }, "primary");
    return;
  }

  if (lvl>=2){
    log(pickNonRepeat("cat_harass_heavy", heavy), "fade");
    if (chance(0.28)){
      log(`【猫】“${rand(["别闹了。","走开。","不做了。"])}”`, "fade");
    } else {
      log("。。。。", "fade");
    }
    state.meta.catMuteTurns = Math.max(state.meta.catMuteTurns||0, 2);
    save();
    btn("回去", openCat, "sub");
    return;
  }

  // lvl 0-1：轻骚扰
  log(pickNonRepeat("cat_harass_light", light), "fade");
  log(rand(["。。。.","猫把价签翻面。","猫把袋口折起来。","猫把灯罩拨开一点。"]), "fade");

  if (lvl===1) state.meta.catMuteTurns = Math.max(state.meta.catMuteTurns||0, 1);
  save();
  btn("回去", openCat, "sub");
}


function openCatMore(){
  clearActions();
  if (chance(0.55)){
    log(rand([
      "你停了一会儿。",
      "你把脚尖收住。",
      "你把手放回兜里。",
      "你把视线挪开一点。",
      "你站得很轻。"
    ]), "fade");
  }

  btn("一起打牌", catPlayCards, "sub");
  btn("邀请吃饭", catInviteMeal, "sub");
  btn("去河边坐下", catSitRiverside, "sub");
  if (!state.flags || !state.flags.atWaterEdge){
    btn("靠近水边", catApproachWaterEdge, "sub");
  } else {
    btn("看看倒影", catLookReflection, "sub");
  }

  btn("返回", openCat, "sub");
}

function catApproachWaterEdge(){
  clearActions();
  advanceGameMinutes(1);
  log(rand([
    "你沿着岸边走近一点。",
    "你把鞋尖停在湿线外。",
    "你蹲下，离水面只剩一掌。"
  ]), "fade");

  if (chance(0.18)){
    log(rand([
      "他像被什么惊到一样，肩膀抖了一下。",
      "他手里的烟差点烫到指节，火星掉了一点。",
      "他吸了口气，咽得很快。"
    ]), "fade");
  }

  state.flags = state.flags || {}; state.flags.atWaterEdge = true;
  btn("看看倒影", catLookReflection, "sub");
  btn("返回", openCatMore, "sub");
}


function catPlayCards(){
  clearActions();
  state.meta = state.meta || {};
  state.meta.catRel = state.meta.catRel || 0;

  // 关系太浅时，他大概率不搭理
  if (state.meta.catRel < 1 && chance(0.6)){
    log("你把牌递过去。", "fade");
    log("他没接。", "fade");
    btn("返回", openCatMore, "sub");
    return;
  }

  // 初始化抽鬼牌局（3轮）
  state.tmp = state.tmp || {};
  state.tmp.ghost = { round: 1, you: 0, him: 0, cheated: 0 };

  log(rand([
    "你把牌放在你们中间。",
    "你把牌摊开一点，推到他那边。",
    "你把牌扣在台阶边，指尖敲了敲。"
  ]), "fade");

  log(rand([
    "他把烟含着，手伸过来把牌拢平。",
    "他把帽檐压低一点，伸手把牌扣住。",
    "他把牌拎起来掂了掂，又放回去。"
  ]), "fade");

  btn("开始", catGhostRound, "sub");
  btn("返回", openCatMore, "sub");
}

function catGhostRound(){
  clearActions();
  const g = state.tmp && state.tmp.ghost;
  if (!g){ openCatMore(); return; }

  if (g.round > 3){
    return catGhostEnd();
  }

  log("第" + g.round + "轮。", "fade");

  log(rand([
    "他把牌在指尖转了半圈。",
    "他把牌背朝上推到你面前。",
    "他把牌扣着，等你先动。"
  ]), "fade");

  btn("抽一张", ()=>catGhostResolve("draw"), "sub");
  btn("让他抽你", ()=>catGhostResolve("give"), "sub");
  btn("作弊", catGhostCheat, "sub");
  btn("不玩了", ()=>{ delete state.tmp.ghost; save(); openCatMore(); }, "sub");
}

function catGhostCheat(){
  clearActions();
  const g = state.tmp && state.tmp.ghost;
  if (!g){ openCatMore(); return; }

  // 作弊：小概率蒙混过关；被发现他会生气
  log(rand([
    "你把牌靠近一点。",
    "你伸手时慢了一拍。",
    "你指尖在牌边停了一下。"
  ]), "fade");

  const slip = chance(0.22); // 蒙混过关（小概率）
  if (!slip){
    log(rand([
      "他把牌一合，扣回去。",
      "他手一抬，挡住你的指尖。",
      "他把那叠牌收紧，没让你再碰。"
    ]), "fade");
    log(rand([
      "“别来这套。”",
      "“收手。”",
      "“别试我。”"
    ]), "fade");

    // 生气：关系下降，烦躁上升
    state.meta = state.meta || {};
    state.meta.catRel = Math.max(0, (state.meta.catRel||0) - 1);
    state.meta.catIrrit = (state.meta.catIrrit||0) + 1;

    delete state.tmp.ghost;
    save();
    btn("返回", openCatMore, "sub");
    return;
  }

  // 作弊成功：不解释他在想什么，只落动作
  g.cheated += 1;
  log(rand([
    "你把那张换了个位置。",
    "你把牌背压平，手指收回去。",
    "你把指尖从牌缝里抽出来。"
  ]), "fade");

  // 继续本轮
  btn("继续", catGhostRound, "sub");
}

function catGhostResolve(mode){
  clearActions();
  const g = state.tmp && state.tmp.ghost;
  if (!g){ openCatMore(); return; }

  const rel = (state.meta && state.meta.catRel) ? state.meta.catRel : 0;
  let pYouLose = 0.50 - 0.04*rel; // 关系高一点，你没那么容易吃亏
  if (mode === "give") pYouLose += 0.08; // 让他抽你：更危险一点
  if (g.cheated > 0) pYouLose -= 0.10;   // 作弊成功过：这局更偏你

  pYouLose = clamp(pYouLose, 0, 1);

  log(mode==="draw"
    ? rand(["你伸手抽了一张。","你从他那边抽走一张。","你把一张牌拉出来，没翻。"])
    : rand(["他伸手抽走一张。","他从你这边抽了一张。","他抽走一张牌，指尖没停。"])
  , "fade");

  const youLose = chance(pYouLose);

  if (youLose){
    g.you += 1;
    log(rand([
      "你翻开那张，手指顿了一下。",
      "你把那张扣回去，又拿起来。",
      "你把牌按在掌心里，没说话。"
    ]), "fade");
  } else {
    g.him += 1;
    log(rand([
      "他翻开那张，没出声。",
      "他把那张牌扣住，指尖轻敲了一下。",
      "他把牌推回去，像什么都没发生。"
    ]), "fade");
  }

  // 小收束
  log(rand([
    "你们都没急着说话。",
    "风从牌缝里过去。",
    "烟灰落下去一小截。"
  ]), "fade");

  // 清掉本轮作弊影响，进下一轮
  g.cheated = 0;
  g.round += 1;

  btn("下一轮", catGhostRound, "sub");
}

function catGhostEnd(){
  clearActions();
  const g = state.tmp && state.tmp.ghost;
  if (!g){ openCatMore(); return; }

  // 你输的次数更多 -> 你拿到鬼牌更多
  const youWin = (g.him > g.you);

  if (youWin){
    log(rand([
      "他把牌收起来，没看你。",
      "他把牌一合，塞回去。",
      "他把牌推开，手指松了松。"
    ]), "fade");
    if (chance(0.45)){
      log(rand([
        "一枚硬币落在你手边。",
        "有东西轻轻碰了一下你的鞋尖。",
        "他把一枚硬币丢过来，又移开视线。"
      ]), "fade");
      state.coins = (state.coins||0) + 1;
    }
    if (chance(0.55)){
      state.meta.catRel = (state.meta.catRel||0) + 1;
    }
  } else {
    log(rand([
      "你把牌收回去，指尖有点凉。",
      "你把那叠牌扣住，没急着放。",
      "你把牌放回包里，动作慢了点。"
    ]), "fade");
  }

  applyRest(+1, 0, []);
  save();
  delete state.tmp.ghost;

  btn("返回", openCatMore, "sub");
}


function catInviteMeal(){
  clearActions();
  state.meta = state.meta || {};
  const irrit = Number(state.meta.catIrrit||0);
  const lvl = (irrit>=6) ? 3 : (irrit>=4) ? 2 : (irrit>=2) ? 1 : 0;

  log("你提了一句吃饭。", "fade");

  addToneChoices({
    soft:{ line:"一起吃点？", run:()=>{
      logPlayerTone("soft", "一起吃点？");
      if (lvl===0){
        log("猫把烟掐了。", "fade");
        log("【猫】“不去。”", "fade");
      } else {
        log("猫不动。", "fade");
        log("。。。。", "fade");
      }
      save();
      btn("回去", openCat, "sub");
    }},
    tease:{ line:"你不吃饭靠什么活？靠冷灯？", run:()=>{
      logPlayerTone("tease", "你不吃饭靠什么活？靠冷灯？");
      state.meta.catIrrit = Number(state.meta.catIrrit||0) + 1;
      const lvl2 = (state.meta.catIrrit>=6) ? 3 : (state.meta.catIrrit>=4) ? 2 : (state.meta.catIrrit>=2) ? 1 : 0;
      if (lvl2===0){
        log("猫抬眼。", "fade");
        log("【猫】“靠清净。”", "fade");
      } else {
        log("猫把灯罩转开。", "fade");
        log("。。。。", "fade");
      }
      save();
      btn("回去", openCat, "sub");
    }},
    silent:{ line:"。。。。", run:()=>{
      logPlayerTone("silent", "。。。。");
      log("猫看你一秒，移开视线。", "fade");
      save();
      btn("回去", openCat, "sub");
    }}
  });
}

function catSitRiverside(){
  clearActions();
  state.meta = state.meta || {};
  if (state.meta.catIrrit>0) state.meta.catIrrit -= 1;

  log(pickNonRepeat("cat_sit2", [
    "你坐下，风从水面过去。",
    "你坐下，鞋底潮，脚后跟发冷。",
    "你坐下，远处有一声很短的叮。",
    "你坐下，灯光在水面断成几段。",
    "你坐下，收据纸角贴在指尖，撕不开。",
    "你坐下，喉咙发干。",
    "你坐下，耳朵里有一段白噪。",
    "你坐下，背包的拉链自己松了一格。",
    "你坐下，脑子空了一秒。",
    "你坐下，风停了一瞬又起来。"
  ]), "fade");

  applySanity(+1, []);
  if (chance(0.22)) hearFlightBroadcast("water", false);

  save();
  btn("回去", openCat, "sub");
}

function catLookReflection(){
  clearActions();
  state.meta = state.meta || {};
  const irrit = Number(state.meta.catIrrit||0);
  const lvl = (irrit>=6) ? 3 : (irrit>=4) ? 2 : (irrit>=2) ? 1 : 0;

  log(pickNonRepeat("cat_reflect2", [
    "倒影抬头。你没动。",
    "倒影的嘴没动，你听见一声叮。",
    "水面闪一下，灯光断开。",
    "倒影的眼眨了一次，慢半拍。",
    "倒影站得更直，你站得更歪。",
    "倒影伸手，水面起一圈纹。",
    "倒影回头，你没回头。",
    "倒影的口袋鼓了一点，你的口袋空。",
    "倒影的脚边有白霜，你脚边没有。",
    "倒影靠近一点，你觉得更冷。"
  ]), "fade");

  if (lvl<=1 && chance(0.22)){
    log(`【猫】“${rand(["别看久。","会晕。"])}”`, "fade");
  }

  applySanity(+1, []);
  save();
  btn("回去", openCat, "sub");
}


function catShopBuy(){
  log("你看了看猫摆出来的东西。", "fade");
  // reuse market buy with current category selection; cat shares the same goods list for now
  marketBuyMenu(null);
}
function catShopSell(){
  log("猫抖了抖烟灰。", "fade");
  marketSellMenu();
}

function marketMenu(){
  clearActions();
  log("摊位的布有点皱。刚收起又摊开。", "fade");
  // 序章：小概率怪一下（卖“空白”的摊）
  try{
    if (inPrologue()){
      state.flags = state.flags || {};
      if (!state.flags.prologueBlankStallSeen && chance(0.07)){
        state.flags.prologueBlankStallSeen = true;
        log("有个摊位什么都没摆。", "fade");
        log("摊主把手掌摊开：空的。", "fade");
        log("你问价。它说：你已经付过。", "fade");
      }
    }
  }catch(e){}

  btn("买", ()=>marketBuyMenu(null), "primary");
  btn("卖", marketSellMenu, "sub");
  btn("回去", main, "sub");
}


const MARKET_TOOL_NAMES = new Set([
  "便携锅","小刀","火柴","打火机","鱼竿","背包扩容","望远镜","钓鱼手套","保温杯"
]);

function marketCatOf(g){
  if (!g) return "杂物";
  if (g.type==="food") return "食物";
  if (g.type==="drink") return "饮料";
  if (g.type==="ing") return "食材";
  if (g.type==="tool" || MARKET_TOOL_NAMES.has(g.name) || (g.tags && g.tags.includes("工具"))) return "工具";
  return "杂物";
}


function marketBuyMenu(cat){
  clearActions();
  state.meta = state.meta || {};
  const goods = ITEM_DB.filter(x=>{
    if(!(x && x.buy && x.buy>0)) return false;
    if(x.type==="meta") return false;
    // 特殊门槛：序章准备好后才出现通往更远处的票根
    if(x.name==="潮湿票根" && (inCh1() || !(state.flags && state.flags.prologueReady))) return false;
    // 更远处回来后猫才会愿意多摆两样小工具
    if((x.name==="铁皮火柴盒" || x.name==="细线轴") && !(state.flags && state.flags.catCh1Goods)) return false;
    return true;
  });
  const cats = ["全部","食物","饮料","食材","工具","杂物"];

  if (!cat){
    log("你看了看摆出来的东西。", "fade");
    // 序章：票根还没出现时，给一个不打断的“缺口”提示，避免玩家以为自己漏了
    if (inPrologue() && !(state.flags && state.flags.prologueReady) && chance(0.75)){
      log("有个价签翻过去。背面空白。", "fade");
    }
    cats.forEach(c=>{
      btn(c, ()=>{ state.meta.marketCat = c; marketBuyMenu(c); }, "sub");
    });
    btn("算了", marketMenu, "sub");
    return;
  }

  const list = (cat==="全部") ? goods : goods.filter(g=>marketCatOf(g)===cat);
  log(`${cat}：`, "fade");

  // 序章：票根锁定时给一个“影子入口”（不卖，只提示方向）
  if (inPrologue() && !(state.flags && state.flags.prologueReady) && !inCh1() && (cat==="全部" || cat==="杂物")){
    btn("潮湿票根（价签空着）", ()=>{
      log("你伸手去碰那张价签。", "fade");
      log("纸背面是空白的。现在还不到时候。", "fade");
      marketBuyMenu(cat);
    }, "ghost");
  }

  if (!list.length){
    log("这一栏空着。", "fade");
  } else {
    list.forEach(g=>{
      btn(`${g.name}（${g.buy}）`, ()=>{
        if ((state.coins||0) < g.buy){
          log("你摸了摸口袋：还不太够。","fade");
          marketBuyMenu(cat);
          return;
        }
        state.coins -= g.buy;
        invAdd(g.name, 1);
        state.stats.shop++;
        log(rand([
          `你买了一点${g.name}。${g.note||''}`,
          `摊主把${g.name}递给你。你没多说话。`,
          `你把${g.name}收好，像把今天挪回一点现实。`
        ]), "fade");
        save(); marketBuyMenu(cat);
      }, "sub");
    });
  }

  btn("分类", ()=>marketBuyMenu(null), "sub");
  btn("算了", marketMenu, "sub");
}


function marketSellMenu(){
  clearActions();
  log("你翻了翻随身。", "fade");
  const sellables = Object.keys(state.inv).filter(k => invCount(k)>0 && isSellable(k));
  if (!sellables.length){
    log("你翻了翻：没什么能换成硬币的。", "fade");
    btn("返回", marketMenu, "sub");
    return;
  }
  sellables.forEach(name=>{
    const price = itemSellPrice(name) || 1;
    const cnt = invCount(name);
    btn(`${name} ×${cnt}`, ()=>marketSellConfirm(name, price), "sub");
  });
  btn("返回", marketMenu, "sub");
}

function marketSellConfirm(f, price){
  clearActions();
  log("摊主看了一眼。", "fade");
  log(String(price), "fade");
  btn("就这一条", ()=>{
    if (invCount(f)<=0){ log("你翻了翻。东西不见了。","fade"); marketSellMenu(); return; }
    invDec(f,1);
    state.coins = (state.coins||0) + price;
    state.stats.shop++;
    log(rand([
      `交易很简单。你收下${price}枚硬币。`,
      `你把${f}交出去。
你收下${price}枚硬币。`
    ]), "fade");
    save(); main();
  }, "primary");
  btn("再卖一条", ()=>{
    if (invCount(f)<=0){ log("你翻了翻。东西不见了。","fade"); marketSellMenu(); return; }
    invDec(f,1);
    state.coins = (state.coins||0) + price;
    state.stats.shop++;
    save();
    marketSellMenu();
  }, "sub");
  btn("算了", marketSellMenu, "sub");
}

function buy() {
  if (state.coins < 3) { log("你摸了摸口袋：还不太够。", "fade"); return; }
  state.coins -= 3;
  state.inv["面包"] = (state.inv["面包"] || 0) + 1;
  state.stats.shop++;
  log(rand(["你买了一点面包。纸袋是温的。", "摊主把面包递给你。你闻到一点麦香。", "你买下它，像给今天加了一点确定。"]), "fade");
  save(); main();
}

function sell() {
  // 卖一条鱼（不卖面包/杂物）
  const fishes = Object.keys(state.inv).filter(k => (state.inv[k] || 0) > 0 && FISH_SET.has(k));
  if (!fishes.length) { log("你翻了翻随身：没有能卖的鱼。", "fade"); return; }
  // 默认卖最便宜的那条（更像“顺手处理”）
  fishes.sort((a, b) => (FISH_PRICE[a] || 0) - (FISH_PRICE[b] || 0));
  const f = fishes[0];
  state.inv[f] -= 1;
  const earn = FISH_PRICE[f] || 2;
  state.coins += earn;
  state.stats.shop++;
  log(rand([
    `摊主收下了${f}，给你${earn}枚硬币。`,
    `你把${f}交出去。重量从你手里离开了。\n你收下${earn}枚硬币。`,
    `交易很简单。你换回${earn}枚硬币。`
  ]), "fade");
  save(); main();
}



function hasTool(name){ return invCount(name)>0; }
function cookMaxPick(){
  let m = 2;
  if (hasTool("便携锅") || hasTool("打火机") || hasTool("火柴")) m = 3;
  return m;
}
function cookEligibleIngredients(){
  const names = Object.keys(state.inv||{}).filter(n=>invCount(n)>0);
  return names.filter(n=>{
    const d=itemDef(n);
    return d && d.type==="ing";
  });
}

function cookMenu(silent){
  clearActions();
  silent = !!silent;
  state.meta = state.meta || {};
  const key = "cookMenu_intro";
  if (!silent && !state.meta[key]) {
    state.meta[key] = true;
    log("门帘后面更暖一点。油烟很淡。","fade");
  }
  state.meta = state.meta || {};
  state.meta.cookSel = state.meta.cookSel || [];
  const max = cookMaxPick();
  log("门帘后面更暖一点。油烟很淡。","fade");
  if(!silent) log(`你可以选 ${max} 样材料。`, "fade");

  const ing = cookEligibleIngredients();
  if (!ing.length){
    log("你翻了翻：没什么能下锅的。","fade");
    btn("回去", dinerMenu, "sub");
    return;
  }

  ing.forEach(n=>{
    const picked = state.meta.cookSel.includes(n);
    const mark = picked ? "✓ " : "";
    btn(`${mark}${n} ×${invCount(n)}`, ()=>toggleCookPick(n), "sub");
  });

  btn("开始做", cookMethodMenu, "primary");
  btn("算了", dinerMenu, "sub");
}

function toggleCookPick(n){
  state.meta = state.meta || {};
  state.meta.cookSel = state.meta.cookSel || [];
  const sel = state.meta.cookSel;
  const max = cookMaxPick();
  if (sel.includes(n)){
    state.meta.cookSel = sel.filter(x=>x!==n);
    cookMenu(true); return;
  }
  if (sel.length >= max){
    log("你停了一下：锅里装不下那么多想法。","fade");
    return;
  }
  sel.push(n);
  cookMenu(true);
}

function cookMethodMenu(){
  clearActions();
  state.meta = state.meta || {};
  const sel = state.meta.cookSel || [];
  if (!sel.length){
    log("你手停在半空：还没选材料。","fade");
    btn("返回", cookMenu, "sub");
    return;
  }
  log("你把材料放在一起。", "fade");
  log(sel.join("、"), "fade");
  btn("凑合煮煮", ()=>cookResolve("easy"), "sub");
  btn("认真做", ()=>cookResolve("care"), "primary");
  btn("放着不管", ()=>cookResolve("leave"), "sub");
  btn("返回", cookMenu, "sub");
}

function cookResolve(mode){
  clearActions();
  state.flags = state.flags || {};
  state.stats = state.stats || {};
  state.stats.cook = (state.stats.cook||0) + 1;
  if (state.stats.cook===1) unlockAchievement("第一次开火");

  const sel = (state.meta && state.meta.cookSel) ? state.meta.cookSel.slice() : [];
  const max = cookMaxPick();
  // consume ingredients
  sel.forEach(n=>invDec(n,1));
  state.meta.cookSel = [];

  // minigame instead of instant resolve
  startCookMinigame({place:"diner", mode:mode, sel:sel, wild:false});
  return;
}


function canLightFire(){
  // easier with tools; still possible without (dream logic)
  const has = (invCount("打火机")>0 || invCount("火柴")>0);
  return {hasTool: has};
}

function campfireMenu(silent){
  clearActions();
  silent = !!silent;
  state.meta = state.meta || {};
  const key = "campfireMenu_intro";
  if (!silent && !state.meta[key]) {
    state.meta[key] = true;
    log("你在路边停住。","fade");
    log("你试着点起一点火。","fade");
  }
  state.meta = state.meta || {};
  state.meta.campSel = state.meta.campSel || [];
  const f = canLightFire();
  log("你在路边停住。", "fade");
  log("你试着点起一点火。", "fade");
  if (!f.hasTool){
    if(!silent) log("你没有火柴，也没有打火机。你还是蹲下去，像在和风较劲。", "fade");
  } else {
    if(!silent) log("火光很小。够你把锅放上去。", "fade");
  }

  const ing = cookEligibleIngredients();
  const max = 2; // wilderness always stricter
  if(!silent) log(`你最多选 ${max} 样材料。`, "fade");
  if (!ing.length){
    log("你翻了翻：没什么能下锅的。", "fade");
    btn("回到路上", main, "sub");
    return;
  }

  ing.forEach(n=>{
    const picked = state.meta.campSel.includes(n);
    const mark = picked ? "✓ " : "";
    btn(`${mark}${n} ×${invCount(n)}`, ()=>toggleCampPick(n, max), "sub");
  });

  btn("开始做", campMethodMenu, "primary");
  btn("算了", main, "sub");
}

function toggleCampPick(n, max){
  state.meta = state.meta || {};
  state.meta.campSel = state.meta.campSel || [];
  const sel = state.meta.campSel;
  if (sel.includes(n)){
    state.meta.campSel = sel.filter(x=>x!==n);
    campfireMenu(true); return;
  }
  if (sel.length >= max){
    log("你把手收回来：火太小，装不下那么多。", "fade");
    return;
  }
  sel.push(n);
  campfireMenu(true);
}

function campMethodMenu(){
  clearActions();
  state.meta = state.meta || {};
  const sel = state.meta.campSel || [];
  if (!sel.length){
    log("你手停在半空：还没选材料。", "fade");
    btn("返回", campfireMenu, "sub");
    return;
  }
  log("你把材料凑在一起。", "fade");
  log(sel.join("、"), "fade");
  btn("凑合煮煮", ()=>campResolve("easy"), "sub");
  btn("认真做", ()=>campResolve("care"), "primary");
  btn("放着不管", ()=>campResolve("leave"), "sub");
  btn("返回", campfireMenu, "sub");
}

function campResolve(mode){
  clearActions();
  state.flags = state.flags || {};
  state.stats = state.stats || {};
  state.stats.campCook = (state.stats.campCook||0) + 1;
  if (state.stats.campCook===1) unlockAchievement("第一次野炊");

  const sel = (state.meta && state.meta.campSel) ? state.meta.campSel.slice() : [];
  // consume ingredients first (like real risk)
  sel.forEach(n=>invDec(n,1));
  state.meta.campSel = [];

  const f = canLightFire();
  // base probabilities: harder than diner
  let pFail = 0.40;
  let pGreat = 0.06;
  let pOut = f.hasTool ? 0.10 : 0.22; // fire goes out
  if (mode==="easy"){ pFail = 0.32; pGreat = 0.04; pOut += 0.02; }
  if (mode==="care"){ pFail = 0.42; pGreat = 0.08; pOut += 0.01; }
  if (mode==="leave"){ pFail = 0.55; pGreat = 0.03; pOut += 0.08; }

  if (hasTool("便携锅")) { pFail -= 0.06; pGreat += 0.02; }
  if (!f.hasTool) { pFail += 0.06; }

  // weird is still tiny
  const t = nowTimeInfo();
  const weirdBoost = (t.weird || state.energy<=2 || state.hunger>=8);
  let pWeird = weirdBoost ? 0.018 : 0.006;

  // fire out check (separate)
  if (chance(pOut)){
    log(rand([
      "火忽然灭了。你愣了一下。",
      "风把火吹散。只剩一点烟。",
      "火光缩回黑里，像从没来过。"
    ]), "fade");
    // small consolation: sometimes you salvage one ingredient back
    if (sel.length && chance(0.45)){
      const back = rand(sel);
      invAdd(back,1);
      log(`你把${back}收回来。`, "fade");
    }
    save(); main(); return;
  }

  
  // pass fire-out check -> minigame
  startCookMinigame({place:"camp", mode:mode, sel:sel, wild:true});
  return;
}





// ------------------------------
// Intro Overlay (black screen)
// ------------------------------
const INTRO_OVERLAY_STEPS = [
  "这本该是一次很普通的旅行。",
  "你只是想去海边。",
  "后来你走偏了。走偏的时候，你没发现。",
  "你停在一个没有名字的地方。口袋里多了一张湿纸。",
  "没人解释发生了什么。你也没问。",
  "你开始徒步。鞋底潮。喉咙干。",
  "这里的光慢半拍。你也慢半拍。",
  "[meta]有一瞬间，你觉得文字在看你。[/meta]",
  "你随时可以停下来。只是你还在走。"
];

function introOverlayEl(id){ return document.getElementById(id); }

function escapeHtml(s){
  return (s||"").replace(/[<>&]/g, c=>({ "<":"&lt;", ">":"&gt;", "&":"&amp;" }[c]));
}

function escapeAttr(s){
  return String(s||"").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}
function formatMeta(s){
  if (!s) return "";
  return escapeHtml(s)
    .replace(/\[meta\]/g, "<span class='metaLine'>")
    .replace(/\[\/meta\]/g, "</span>");
}

function introOverlayShow(){
  const o = introOverlayEl("introOverlay");
  if (!o) return;
  o.classList.remove("hidden");
}
function introOverlayHide(){
  const o = introOverlayEl("introOverlay");
  if (!o) return;
  o.classList.add("hidden");
}
function introOverlaySetText(text, sub){
  const t = introOverlayEl("introText");
  const s = introOverlayEl("introSub");
  if (!t || !s) return;
  t.classList.remove("show");
  s.classList.remove("show");
  setTimeout(()=>{
    t.innerHTML = formatMeta(text || "");
    s.textContent = sub || "";
    t.classList.add("show");
    if (sub) s.classList.add("show");
  }, 40);
}

function introOverlayBindOnce(){
  const o = introOverlayEl("introOverlay");
  if (!o || o.dataset.bound==="1") return;
  o.dataset.bound="1";

  const skipBtn = introOverlayEl("introSkipBtn");
  if (skipBtn) skipBtn.onclick = ()=>introOverlaySkip();

  o.addEventListener("click", (e)=>{
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
    if (tag==="input" || tag==="button") return;
    introOverlayAdvance();
  });

  document.addEventListener("keydown", (e)=>{
    const ov = introOverlayEl("introOverlay");
    if (!ov || ov.classList.contains("hidden")) return;
    const ae = document.activeElement;
    if (ae && (ae.id==="introNameInput" || ae.id==="introLookInput")) return;
    if (e.key===" " || e.key==="Enter") introOverlayAdvance();
    if (e.key==="Escape") introOverlaySkip();
  });

  const ok = introOverlayEl("introNameOk");
  const sk = introOverlayEl("introNameSkip");
  if (ok) ok.onclick = ()=>introOverlayNameOk();
  if (sk) sk.onclick = ()=>introOverlayNameSkip();

  const pok = introOverlayEl("introProfileOk");
  const psk = introOverlayEl("introProfileSkip");
  if (pok) pok.onclick = ()=>introOverlayProfileOk();
  if (psk) psk.onclick = ()=>introOverlayProfileSkip();

  const hok = introOverlayEl("introHelpOk");
  const hsk = introOverlayEl("introHelpSkip");
  if (hok) hok.onclick = ()=>introOverlayFinish();
  if (hsk) hsk.onclick = ()=>introOverlaySkip();
}

function introOverlayShowStory(step){
  state.flags = state.flags || {};
  state.flags.introPhase = "story";
  state.flags.introStep = step;
  save();

  const text = INTRO_OVERLAY_STEPS[step] || "";
  introOverlayEl("introHint")?.classList.remove("hidden");
  introOverlayEl("introNameWrap")?.classList.add("hidden");
  introOverlayEl("introProfileWrap")?.classList.add("hidden");
  introOverlayEl("introHelpWrap")?.classList.add("hidden");
  introOverlayEl("introProfileWrap")?.classList.add("hidden");
  introOverlaySetText(text, "");
}

function introOverlayShowName(){
  state.flags = state.flags || {};
  state.flags.introPhase = "name";
  save();

  introOverlaySetText("你回想起别人怎么叫你。", "");
  introOverlayEl("introHint")?.classList.add("hidden");
  introOverlayEl("introHelpWrap")?.classList.add("hidden");
  introOverlayEl("introProfileWrap")?.classList.add("hidden");

  const wrap = introOverlayEl("introNameWrap");
  if (wrap) wrap.classList.remove("hidden");
  const inp = introOverlayEl("introNameInput");
  if (inp){
    inp.value = (state.playerName && state.playerName!=="无名") ? state.playerName : "";
    setTimeout(()=>inp.focus(), 60);
  }
}

function introOverlayShowProfile(){
  state.flags = state.flags || {};
  state.flags.introPhase = "profile";
  save();

  introOverlaySetText("你把自己调整一下。", "");
  introOverlayEl("introHint")?.classList.add("hidden");
  introOverlayEl("introNameWrap")?.classList.add("hidden");
  introOverlayEl("introHelpWrap")?.classList.add("hidden");

  const wrap = introOverlayEl("introProfileWrap");
  if (wrap) wrap.classList.remove("hidden");

  // preset
  const p = state.profile || {};
  const tone = p.tone || "soft";
  const gender = p.gender || "unsaid";
  try{
    const tEl = document.querySelector(`input[name='introTone'][value='${escapeAttr(tone)}']`);
    if (tEl) tEl.checked = true;
    const gEl = document.querySelector(`input[name='introGender'][value='${escapeAttr(gender)}']`);
    if (gEl) gEl.checked = true;
  }catch(e){}

  const inp = introOverlayEl("introLookInput");
  if (inp){
    inp.value = (p.look || "");
    setTimeout(()=>inp.focus(), 60);
  }
}

function introOverlayProfileOk(){
  const readRadio = (name, def)=>{
    try{
      const el = document.querySelector(`input[name='${name}']:checked`);
      return el ? el.value : def;
    }catch(e){
      return def;
    }
  };
  const tone = readRadio("introTone", "soft");
  const gender = readRadio("introGender", "unsaid");
  const inp = introOverlayEl("introLookInput");
  const look = (inp && inp.value) ? inp.value.trim() : "";

  state.profile = state.profile || {};
  state.profile.tone = tone;
  state.profile.gender = gender;
  state.profile.look = look;

  save();
  introOverlayShowProfile();
}

function introOverlayProfileSkip(){
  state.profile = state.profile || {};
  if (!state.profile.tone) state.profile.tone = "soft";
  if (!state.profile.gender) state.profile.gender = "unsaid";
  if (typeof state.profile.look !== "string") state.profile.look = "";
  save();
  introOverlayShowProfile();
}

function introOverlayShowHelp(){
  state.flags = state.flags || {};
  state.flags.introPhase = "help";
  save();

  introOverlaySetText("你可以做的事", "");
  introOverlayEl("introHint")?.classList.add("hidden");
  introOverlayEl("introNameWrap")?.classList.add("hidden");

  const wrap = introOverlayEl("introHelpWrap");
  if (wrap) wrap.classList.remove("hidden");

  const body = introOverlayEl("introHelpBody");
  if (body){
    const lines = [
      "去哪里：路上 / 水边 / 集市 / 小馆 / 灯塔值班室 / 机器声那边。",
      "随身：可分类查看；食材可做饭；鱼和杂物可以卖；有些东西也能当作礼物。",
      "钓鱼：盯住条，停在绿色更容易成功；贵的鱼更难。",
      "做饭：野外更粗糙，后厨更稳定；你会越来越熟练（不会显示经验条）。",
      "NPC：水边常有一只猫；路上可能遇到一只鹿。他们不一定理你。",
      "状态：饥饿/精神会影响你看到的东西与手感。",
      "时间：这里的白天黑夜跟着你的行动走。你走得越快，天色也越快换。"
    ];
    body.innerHTML = lines.map(x=>`<p>${escapeHtml(x)}</p>`).join("");
  }
}

function introOverlayAdvance(){
  state.flags = state.flags || {};
  const phase = state.flags.introPhase || "story";
  if (phase==="story"){
    const step = state.flags.introStep || 0;
    if (step < INTRO_OVERLAY_STEPS.length-1){
      introOverlayShowStory(step+1);
    } else {
      introOverlayShowName();
    }
  }
}

function introOverlayNameOk(){
  const inp = introOverlayEl("introNameInput");
  const v = (inp && inp.value) ? inp.value.trim() : "";
  state.playerName = v ? v : "无名";
  state.flags = state.flags || {};
  state.flags.nameSet = true;
  save();
  introOverlayShowProfile();
}

function introOverlayNameSkip(){
  if (!state.playerName) state.playerName = "无名";
  state.flags = state.flags || {};
  state.flags.nameSet = true;
  save();
  introOverlayShowProfile();
}

function introOverlayFinish(){
  state.flags = state.flags || {};
  state.flags.introDone = true;
  save();
  introOverlayHide();
  if (!state.flags.firstHintDone){
    state.flags.firstHintDone = true;
    save();
    log("你随身带着一本记事本。", "fade");
    log("如果你忘了自己做过什么，翻一翻就好。", "fade");
  }
  main();
}

function introOverlaySkip(){
  state.flags = state.flags || {};
  state.flags.introDone = true;
  save();
  introOverlayHide();
  main();
}

function startIntroIfNeeded(){
  state.flags = state.flags || {};
  if (state.flags.introDone) return false;
  introOverlayBindOnce();
  introOverlayShow();
  const phase = state.flags.introPhase || "story";
  if (phase==="name") introOverlayShowName();
  else if (phase==="profile") introOverlayShowProfile();
  else if (phase==="help") introOverlayShowHelp();
  else introOverlayShowStory(state.flags.introStep || 0);
  return true;
}


function clamp(v,min,max){ return Math.max(min, Math.min(max, v)); }

function applyRest(deltaEnergy, deltaHunger, lines){
  const beforeE = state.energy, beforeH = state.hunger;
  state.energy = clamp(state.energy + deltaEnergy, 0, MAX_ENERGY);
  state.hunger = clamp(state.hunger + deltaHunger, 0, MAX_HUNGER);
  (lines||[]).forEach(l=>log(l,"fade"));
  updateStatus();
}

function applySanity(ds, lines){
  const before = state.sanity;
  state.sanity = clamp((state.sanity||0) + ds, 0, MAX_SANITY);
  (lines||[]).forEach(l=>log(l,"fade"));
  updateStatus();
}


function innMenu(){
  clearActions();
  const innLabel = (placeName && placeName.inn) ? placeName.inn : "休息点";
  log(`${innLabel}的门半掩着。`, "fade");
  log("房间不多。你听见自己的脚步。", "fade");

  const night = nowTimeInfo().night;
  const priceNap = 2;
  const priceSleep = 6;

  btn(`小憩（${priceNap}）`, ()=>{
    if (state.coins < priceNap){ log("你摸了摸口袋：不太够。","fade"); return; }
    state.coins -= priceNap;
    try{ dailyMark("action", { key:"sleep", place:"inn" }); }catch(e){}
    applyRest(+3, +1, [
      "你坐下去。床垫有一点旧。",
      "你闭上眼睛。风被挡在外面。"
    ]);
    unlockAchievement("在安全屋歇过");
    // 小憩也给一点“醒来后记住的句子”
    try{
      ensureDailyPrompt();
      if (state.meta && state.meta.diary && state.meta.diary.promptText && chance(0.6)){
        log("你醒来时，脑子里浮现一行字：", "fade");
        log(state.meta.diary.promptText, "fade");
      }
    }catch(e){}
    save(); main();
  }, "sub");

  btn(`住一晚（${priceSleep}）`, ()=>{
    if (state.coins < priceSleep){ log("你摸了摸口袋：不太够。","fade"); return; }
    state.coins -= priceSleep;
    try{ dailyMark("action", { key:"sleep", place:"inn" }); }catch(e){}
    applyRest(+6, 0, [
      "你把门关上。灯光很湿。",
      "你睡得很浅，但够用。",
      "你醒来时，天还没完全亮。"
    ]);
    markRested();
    // 最后一关睡觉后：解锁门口（结局入口）
    try{
      state.meta = state.meta || {};
      if (state.meta.chapter === 7 && !state.meta.endingsUnlocked){
        state.meta.endingsUnlocked = true;
        log("你醒来时，你知道：梦里有个门口。", "fade");
      }
    }catch(e){}
    unlockAchievement("在这里睡过一晚");
    // 睡一晚：给一条梦句 + 今日提示
    try{
      const dreamLine = (window.DREAM_RECORD_POOL && Array.isArray(window.DREAM_RECORD_POOL) && window.DREAM_RECORD_POOL.length)
        ? rand(window.DREAM_RECORD_POOL)
        : null;
      ensureDailyPrompt();
      if (dreamLine){
        log("你记得一行梦句：", "fade");
        log("“"+dreamLine+"”", "fade");
      }
      if (state.meta && state.meta.diary && state.meta.diary.promptText){
        log("今日提示： "+state.meta.diary.promptText, "fade");
      }
    }catch(e){}
    save(); main();
  }, "primary");

  // light meta sometimes at night or low energy
  if ((night && chance(0.12)) || state.energy<=2){
    log("[meta]你确定你是自己醒来的吗？[/meta]", "fade");
  }

  if (inCh1()){
    btn("靠窗听水声（0）", ()=>{
      clearActions();
      decayStats();
      log("你靠在窗边。水声声一直在。", "fade");
      log(rand([
        "你听着它，像听着一个很远的城市。",
        "风把湿气送进来，又带走。",
        "你忽然觉得：能回来就够了。"
      ]), "fade");
      applySanity(+1, []);
      btn("回去", main, "sub");
    }, "sub");
  }

  btn("离开"+innLabel, ()=>go("road"), "sub");
}

function campRestMenu(){
  clearActions();
  const t = nowTimeInfo();
  log("你找了一块勉强平的地方。", "fade");
  log(rand(["风从远处吹过来。","草被压住一点。","你听见水声，但看不见水。"]), "fade");

  const hasFire = (invCount("打火机")>0 || invCount("火柴")>0);
  const baseFail = hasFire ? 0.18 : 0.32;
  const fail = baseFail + (t.night ? 0.06 : 0) + (state.energy<=2 ? 0.06 : 0);

  btn("扎营", ()=>{
    if (chance(fail)){
      applyRest(+1, +1, [
        rand(["风太大。你没睡成。","地太湿。你翻来覆去。","你刚合眼，就又睁开。"]),
        "你还是在这里待了一会儿。"
      ]);
      unlockAchievement("不太成功的扎营");
      save(); main(); return;
    }
    applyRest(+4, +1, [
      "你把呼吸放慢。",
      rand(["火光很小，但一直亮着。","你缩在毯子里，像缩进一个句号。","夜把声音收走了一半。"]),
      "你醒来时，手还热着。"
    ]);
    unlockAchievement("第一次扎营");
    save(); main();
  }, "primary");

  if (!hasFire) log("你没有火种。你只能靠身体把自己捂暖。", "fade");

  btn("算了", main, "sub");
}

function dinerMenu(){
  clearActions();
  log(rand([
    "小馆里很安静。碗碰到桌面时发出很轻的声音。",
    "龟老板把碗放下，没多说话。小馆里很安静。",
    "炉火很小。龟老板抬眼看你一下，又继续擦桌。"
  ]),"fade");
  btn("点一碗热的（4）", ()=>dinerEat(4,2,3,"你吃了一点热的。胃里安静下来。"), "primary");
  if (inCh1()){
    btn("点一碗热盐汤（3）", ()=>dinerEat(3,1,2,"湿气很轻。热气把你拉回一点。"), "sub");
    btn("加一小碟腌菜（1）", ()=>dinerEat(1,0,1,"你吃到一点酸。\n你咽下去。路上的风停了一下。"), "sub");
  }
  btn("喝一杯热茶（2）", ()=>dinerEat(2,1,1,"热气往上冒，你跟着松了一口气。"), "sub");
  btn("坐一会儿（0）", ()=>{ log("你坐着。灯没怎么亮，但够用。","fade"); applyStateEvent(0,+1); save(); main(); }, "sub");
  btn("看一眼龟老板", openTurtleBoss, "sub");
  btn("去后厨", cookMenu, "sub");
  if (state.flags && state.flags.dinerHeatDoorOnce){
    btn("穿过热气", ()=>{
      state.flags.dinerHeatDoorOnce = false;
      try{ if (invCount("热")>0) invDec("热", 1); }catch(e){}
      unlockExitWithLabel("diner_to_water", "穿过热气");
      go("water");
    }, "primary");
  }
  btn("回去", main, "sub");
}
function dinerEat(cost, dE, dH, line){
  decayStats();
  if ((state.coins||0) < cost){ log("你看了看价目，还是算了。","fade"); main(); return; }
  state.coins -= cost;
  state.energy = Math.min(MAX_ENERGY, state.energy + dE);
  state.hunger = Math.max(0, state.hunger - dH);
  state.stats.eat++;
  log(line, "fade");
  if (chance(0.18)) state.notes.push(rand(["热的东西能把人拉回来。","今天的我，至少吃到了一口热气。"]));
  save(); main();
}


function openTurtleBoss(){
  clearActions();
  state.meta = state.meta || {};
  const META = state.meta;
  const CH = _ch();
  const K = (s)=> (s + '_c' + CH);
  state.meta = state.meta || {};
  META[K("turtle")] = META[K("turtle")] || { meet:0, hotTakenDay:"", cardTakenDay:"" };
  const n = META[K("turtle")];
  n.meet = (n.meet||0) + 1;
  const first = (n.meet===1);

  const npc = "龟" + "·" + ((window.PLACE_DISPLAY_NAME && PLACE_DISPLAY_NAME[state.here]) ? PLACE_DISPLAY_NAME[state.here] : ("第"+CH+"章"));
  const today = dayKey();

  const takeCard = (silent)=>{
    if (n.cardTakenDay === today){
      if (!silent) log(`【${npc}】“卡你今天看过了。”`, "fade");
      return false;
    }
    n.cardTakenDay = today;
    invAdd("安全须知卡", 1);
    toast("获得：安全须知卡");
    log("那张皱皱的卡片被你收进了口袋。", "fade");
    return true;
  };

  const takeHot = ()=>{
    if (n.hotTakenDay === today){
      log(`【${npc}】“今天的热给过你了。”`, "fade");
      return false;
    }
    n.hotTakenDay = today;
    invAdd("热", 1);
    toast("获得：热");
    state.flags = state.flags || {};
    state.flags.dinerWarmDoorOnce = true;
    state.dirs = state.dirs || {};
    state.dirs.inn = true;
    log("你喝了一口。热从胃里往上顶。", "fade");
    return true;
  };

  const renderMenu = ()=>{
    clearActions();

    log(pickNonRepeat("turtle_idle2", [
      "你太轻。",
      "轻的人容易走偏。",
      "先喝。",
      "别空着胃。",
      "热的才像真的。",
      "你嘴里有盐味。",
      "今天风把你吹薄了。",
      "坐着别乱想。",
      "你要去海边？",
      "海边不一定出现。",
      "你说话挺贱的，胃倒挺诚实。",
      "别问为什么。问了也没用。",
      "你听见叮声了吗？",
      "广播像汤，反复热。",
      "再坐一会儿。"
    ]), "fade");

    btn("喝一口热的", ()=>{
      clearActions();
      takeHot();
      META[K("turtleHere")] = false;
      save(); main();
    }, "primary");

    btn("坐一会儿", ()=>{
      clearActions();
      log(rand([
        "你坐下。热气贴在膝盖附近。",
        "你坐下。喉咙松了一点。",
        "你坐下。窗外有一声很短的叮。"
      ]), "fade");
      applySanity(+1, []);
      if (chance(0.35)) hearFlightBroadcast("diner", false);
      META[K("turtleHere")] = false;
      save(); main();
    }, "sub");

    btn("看看桌下", ()=>{
      clearActions();
      takeCard(false);
      META[K("turtleHere")] = false;
      save(); main();
    }, "sub");

    btn("问一句", ()=>{
      clearActions();
      log(`【${npc}】“说。”`, "fade");

      const backToTopics = ()=>{
        clearActions();
        log("你想问一句。", "fade");
        btn("这是什么地方", ()=>askTopic("where"), "sub");
        btn("我为什么会到这儿", ()=>askTopic("why"), "sub");
        btn("怎么回去", ()=>askTopic("back"), "sub");
        btn("算了", renderMenu, "sub");
      };

      const finish = ()=>{
        META[K("turtleHere")] = false;
        save(); main();
      };

      const askTopic = (id)=>{
        clearActions();

        const topic = {
          where:{
            head:"歇脚的地方。你也可以当作餐车。",
            soft:{ line:"餐车？", reply:"嗯。热气一走你就冷。"},
            tease:{ line:"那你是空乘还是厨子？", reply:"我是让你别倒的那个。"},
            silent:{ line:"……", action:()=>{ log("龟没解释，只给你续了一点热水。", "fade"); } }
          },
          why:{
            head:"你睡着了。或者你以为你没睡。",
            soft:{ line:"那我现在醒着吗？", reply:"你先把胃暖起来再说。"},
            tease:{ line:"你这回答跟算命一样敷衍。", reply:"你这人跟风一样难伺候。"},
            silent:{ line:"……", action:()=>{ log("龟点点头。", "fade"); } }
          },
          back:{
            head:"回去不难。难的是你舍不舍得醒。",
            soft:{ line:"我想醒。", reply:"那就少闭眼，多坐下。"},
            tease:{ line:"我想醒又不想醒，你给我开VIP通道？", reply:"VIP也要系安全带。"},
            silent:{ line:"……", action:()=>{ log("龟把碗往你这边推。", "fade"); takeHot(); } }
          }
        }[id];

        if (!topic){ backToTopics(); return; }

        log(`【${npc}】“${topic.head}”`, "fade");

        addToneChoices({
          soft:{ line: topic.soft.line, run:()=>{
            logPlayerTone("soft", topic.soft.line);
            log(`【${npc}】“${topic.soft.reply}”`, "fade");
            finish();
          }},
          tease:{ line: topic.tease.line, run:()=>{
            logPlayerTone("tease", topic.tease.line);
            log(`【${npc}】“${topic.tease.reply}”`, "fade");
            finish();
          }},
          silent:{ line: topic.silent.line, run:()=>{
            logPlayerTone("silent", topic.silent.line);
            if (topic.silent.action) topic.silent.action();
            finish();
          }}
        }, backToTopics, "换个问题");
      };

      backToTopics();
    }, "sub");

    btn("炫耀鱼", ()=>{
      fishBoastTo("turtle", ()=>{
        META[K("turtleHere")] = false;
        save(); main();
      });
    }, "ghost");

    btn("走开", ()=>{
      META[K("turtleHere")] = false;
      save(); main();
    }, "sub");
  };

  if (first){
    clearActions();
    log("热气贴得很低。桌面湿了一圈。", "fade");
    log("龟把碗放下，碗底压着一张皱皱的卡片。", "fade");
    log(`【${npc}】“坐。”`, "fade");

    addToneChoices({
      soft:{ line:"我坐一下。", run:()=>{
        logPlayerTone("soft", "我坐一下。");
        log(`【${npc}】“好。坐下就不会被风带走。”`, "fade");
        takeCard(true);
        META[K("turtleHere")] = true;
        save();
        renderMenu();
      }},
      tease:{ line:"你这汤是不是把人煮醒的？喝完能退票吗？", run:()=>{
        logPlayerTone("tease", "你这汤是不是把人煮醒的？喝完能退票吗？");
        log(`【${npc}】“退不了。你醒不醒都得喝。”`, "fade");
        META[K("turtleHere")] = true;
        save();
        renderMenu();
      }},
      silent:{ line:"……", run:()=>{
        logPlayerTone("silent", "……");
        log("龟把碗推近一点点。", "fade");
        log(`【${npc}】“喝。”`, "fade");
        META[K("turtleHere")] = true;
        save();
        renderMenu();
      }}
    });
    return;
  }

  renderMenu();
}




function diner() {
  decayStats();
  if (state.coins < 4) { log("你看了看价目，还是算了。", "fade"); return; }
  state.coins -= 4;
  state.energy = Math.min(MAX_ENERGY, state.energy + 2);
  state.hunger = Math.max(0, state.hunger - 3);
  state.stats.eat++;
  log(rand([
    "你吃了一点热的。胃里安静下来。",
    "热气往上冒，你跟着松了一口气。",
    "你吃得不多，但够了。",
    "你把碗放下时，觉得自己回到身体里了。"
  ]), "fade");
  if (chance(0.12)) state.notes.push(rand(["热的东西能把人拉回来。", "今天的我，至少吃到了一口热气。"]));
  save(); main();
}



function arcadeListen(){
  clearActions();
  decayStats();
  log(rand([
    "你站在机器声旁边，没投币。",
    "你听着叮的一下，又一下。",
    "硬币声很规矩，像有人在把时间排好。"
  ]), "fade");
  if (inCh1() && chance(0.35)){
    log(rand([
      "更远处的叮声更孤。你却不觉得冷。",
      "你忽然想起来路那边的水声。\n它们像两种呼吸。"
    ]), "fade");
    applySanity(+1, []);
  }
  try{ if (window.addEcho) addEcho(state, { tin: 0.05, heat: 0.02 }); }catch(e){}

  // arcade -> water：硬币声里夹海味
  try{
    ensureUnlockState();
    const u = state.flags.unlocks || {};
    if (!u.arcade_to_water){
      const t = nowTimeInfo();
      const e = (window.getEcho) ? getEcho(state) : { salt:0, fog:0 };
      const p = 0.03 + e.salt*0.04 + e.fog*0.02 + (t.seg==="night"?0.03:0);
      if (chance(clamp(p, 0, 0.25))) unlockExit("arcade_to_water");
    }
  }catch(e){}

  if (typeof maybeEncounter === "function") maybeEncounter();
  if (typeof maybeInsertEchoWhisper === "function") maybeInsertEchoWhisper(0.02);

  btn("回去", main, "sub");
}


function openArcadeFox(){
  clearActions();
  state.meta = state.meta || {};
  const META = state.meta;
  const CH = _ch();
  const K = (s)=> (s + '_c' + CH);
  state.meta = state.meta || {};
  META[K("foxMeet")] = (META[K("foxMeet")]||0) + 1;
  const first = (META[K("foxMeet")]===1);
  const introDone = !!META[K("foxIntroDone")];
  const npc = "狐狸" + "·" + ((window.PLACE_DISPLAY_NAME && PLACE_DISPLAY_NAME[state.here]) ? PLACE_DISPLAY_NAME[state.here] : ("第"+CH+"章"));

  const giveDingTicket = ()=>{
    state.meta = state.meta || {};
    const key = dayKey() + "_foxDing";
    if (state.meta[key]) return false;
    state.meta[key] = true;

    invAdd("叮", 1);
    toast("获得：叮");

    state.flags = state.flags || {};
    state.flags.arcadeDingDoorOnce = true;

    state.dirs = state.dirs || {};
    state.dirs.water = true;

    return true;
  };

  const spendCoin = ()=>{
    if ((state.coins||0) <= 0){
      log("你摸了摸口袋：没有硬币。", "fade");
      return;
    }
    state.coins -= 1;
    log("叮。硬币落下去，声音很干。", "fade");

    const roll = Math.random();
    if (roll < 0.18){
      if (giveDingTicket()){
        log("狐狸抬了一下眼。", "fade");
        log("【狐狸】“门在背面。”", "fade");
      } else {
        log("屏幕闪了一下，又卡住。", "fade");
      }
      return;
    }

    const reward = rand(["弹珠","旧车票","干净布片","线头","硬糖"]);
    invAdd(reward, 1);
    toast("获得："+reward);

    log(pickNonRepeat("fox_reward2", [
      "吐出一点小东西。",
      "机器抖了一下，像在清喉咙。",
      "投币口吐出一个很轻的回声。"
    ]), "fade");
  };

  const listenDing = ()=>{
    log(pickNonRepeat("fox_listen2", [
      "叮声断断续续。有人没投币也在玩。",
      "你听了一会儿，耳朵里多了一个空格。",
      "叮。叮。叮。像故障提示。",
      "屏幕闪着不连贯的海。"
    ]), "fade");

    if (chance(0.22)){
      if (giveDingTicket()){
        log("狐狸用指尖敲了敲投币口。", "fade");
        log("【狐狸】“叮。”", "fade");
      }
    }
  };

  const renderMenu = ()=>{
    clearActions();

    log(pickNonRepeat("fox_idle2", [
      "叮。",
      "再来。",
      "卡住了。",
      "别盯太久。",
      "你听见了吗？",
      "投不投都算。",
      "你不投币也在付钱。",
      "海在闪。",
      "门在背面。",
      "你走偏了。",
      "退币？退你个梦。",
      "你嘴真碎，像硬币。",
      "你今天更像bug。",
      "叮声不是硬币。",
      "你按过铃。"
    ]), "fade");

    btn("投币（1）", ()=>{
      clearActions();
      spendCoin();
      META[K("foxHere")] = false;
      save(); main();
    }, "primary");

    btn("听叮声", ()=>{
      clearActions();
      listenDing();
      META[K("foxHere")] = false;
      save(); main();
    }, "sub");

    btn("看屏幕", ()=>{
      clearActions();
      log(pickNonRepeat("fox_screen2", [
        "屏幕里是海。海一格一格往前跳。",
        "屏幕里一闪而过机舱灯。你眨了下眼就没了。",
        "屏幕上写着：返回。你没按。",
        "屏幕亮一下又黑。像有人在背面走过。"
      ]), "fade");
      META[K("foxHere")] = false;
      save(); main();
    }, "sub");

    btn("问一句", ()=>{
      clearActions();
      log("【狐狸】“叮。”", "fade");

      const backToTopics = ()=>{
        clearActions();
        log("你想问一句。", "fade");
        btn("叮是什么", ()=>askTopic("ding"), "sub");
        btn("你在修什么", ()=>askTopic("fix"), "sub");
        btn("我为什么会在这里", ()=>askTopic("why"), "sub");
        btn("算了", renderMenu, "sub");
      };

      const finish = ()=>{
        META[K("foxHere")] = false;
        save(); main();
      };

      const askTopic = (id)=>{
        clearActions();

        const topic = {
          ding:{
            head:"叮是门铃。也是塔台。",
            soft:{ line:"我能跟着叮走吗？", reply:"能。闭眼走。"},
            tease:{ line:"那你叮两下给我开个近路。", reply:"你先投币，嘴别白动。"},
            silent:{ line:"……", action:()=>{
              if (giveDingTicket()){
                log("狐狸点点头。", "fade");
              } else {
                log("狐狸继续盯着投币口。", "fade");
              }
            } }
          },
          fix:{
            head:"修一个回不去的海。",
            soft:{ line:"回不去？", reply:"回不去才好玩。"},
            tease:{ line:"你这工作态度跟路线一样敷衍。", reply:"你这乘客态度跟门口一样找不到。"},
            silent:{ line:"……", action:()=>{
              log("狐狸继续敲投币口。", "fade");
              state.flags = state.flags || {};
              state.flags.arcadeDingDoorOnce = true;
              state.dirs = state.dirs || {};
              state.dirs.water = true;
            } }
          },
          why:{
            head:"你睡着了。或者你假装醒着。",
            soft:{ line:"那我该醒吗？", reply:"醒不醒都得投币。"},
            tease:{ line:"你这回答真欠揍。", reply:"你这问题真欠退票。"},
            silent:{ line:"……", action:()=>{
              log("【狐狸】“叮。”", "fade");
            } }
          }
        }[id];

        if (!topic){ backToTopics(); return; }

        log(`【狐狸】“${topic.head}”`, "fade");

        addToneChoices({
          soft:{ line: topic.soft.line, run:()=>{
            logPlayerTone("soft", topic.soft.line);
            log(`【狐狸】“${topic.soft.reply}”`, "fade");
            finish();
          }},
          tease:{ line: topic.tease.line, run:()=>{
            logPlayerTone("tease", topic.tease.line);
            log(`【狐狸】“${topic.tease.reply}”`, "fade");
            finish();
          }},
          silent:{ line: topic.silent.line, run:()=>{
            logPlayerTone("silent", topic.silent.line);
            if (topic.silent.action) topic.silent.action();
            finish();
          }}
        }, backToTopics, "换个问题");
      };

      backToTopics();
    }, "sub");

    btn("炫耀鱼", ()=>{
      fishBoastTo("fox", ()=>{
        META[K("foxHere")] = false;
        save(); main();
      });
    }, "ghost");

    btn("回去", ()=>{
      META[K("foxHere")] = false;
      save(); main();
    }, "sub");
  };

  if (first && !introDone){
    clearActions();
    log("屏幕闪着不连贯的海。硬币声像雨点。", "fade");
    log("狐狸趴在投币口旁，抬眼看你一下。", "fade");
    log("【狐狸】“叮。”", "fade");

    addToneChoices({
      soft:{ line:"你在叫我吗？", run:()=>{
        logPlayerTone("soft", "你在叫我吗？");
        log("【狐狸】“叮就是名字。”", "fade");
        META[K("foxIntroDone")] = true;
        save();
        renderMenu();
      }},
      tease:{ line:"这破机子能退币吗？别让我白做梦。", run:()=>{
        logPlayerTone("tease", "这破机子能退币吗？别让我白做梦。");
        log("【狐狸】“退币？退你个清醒。”", "fade");
        META[K("foxIntroDone")] = true;
        save();
        renderMenu();
      }},
      silent:{ line:"……", run:()=>{
        logPlayerTone("silent", "……");
        log("狐狸用指尖敲两下投币口。", "fade");
        log("【狐狸】“叮。”", "fade");
        giveDingTicket();
        META[K("foxIntroDone")] = true;
        save();
        renderMenu();
      }}
    });
    return;
  }

  renderMenu();
}


function arcadeSlot(){
  decayStats();
  if (!state.flags) state.flags = {};

  const symbols = ["🍒","🐟","🌊","🚬","⭐","7"];
  const payout = (a,b,c,bet)=>{
    if (a===b && b===c){
      if (a==="7") return bet*12;
      if (a==="⭐") return bet*8;
      return bet*5;
    }
    if (a===b || b===c || a===c) return bet*2;
    return 0;
  };

  openDrawer(`
    <div class="slotWrap">
      <div class="slotHeader">
        <div><b>老虎机</b> <span class="small">口袋：${state.coins} 枚</span></div>
        <button onclick="closeDrawer()">关上</button>
      </div>
      <div class="slotReels">
        <div id="reelA" class="slotReel">?</div>
        <div id="reelB" class="slotReel">?</div>
        <div id="reelC" class="slotReel">?</div>
      </div>
      <div class="slotMsg" id="slotMsg">你把硬币放在掌心里，摸到一点温度。</div>
      <div class="toolbar">
        <button onclick="slotSpin(1)">投 1</button>
        <button onclick="slotSpin(2)">投 2</button>
        <button onclick="slotSpin(3)">投 3</button>
      </div>
      <div class="small">三连 7：×12｜三连 ⭐：×8｜三连其它：×5｜两连：×2</div>
    </div>
  `);

  const reelEls = [document.getElementById("reelA"), document.getElementById("reelB"), document.getElementById("reelC")];
  const msgEl = document.getElementById("slotMsg");

  let spinning = false;
  function spin(bet){
    if (spinning) return;
    if (state.coins < bet){
      msgEl.textContent = "你掂了掂口袋：不太够。";
      return;
    }
    state.coins -= bet;
    state.stats.slot++;
    try{ if (state.stats.slot===1 && !hasFlightFrag('F3')){
      grantFlightFrag('F3', '叮的一声', [
        '叮的一声。你想起机舱里同样的声音。',
        '提示灯亮起，又灭掉。'
      ]);
    } }catch(e){} if (state.stats.slot===1) unlockAchievement('第一次投币'); if (state.stats.slot===20) unlockAchievement('再来一次');
    save();
spinning = true;
    msgEl.textContent = "你把硬币投进去。转动声很干净。";

    // start spin
    reelEls.forEach(e=>e.classList.add("spin"));
    let ticks = 0;
    const iv = setInterval(()=>{
      ticks++;
      reelEls.forEach(e=> e.textContent = symbols[Math.floor(Math.random()*symbols.length)]);
      if (ticks>18){
        clearInterval(iv);
        // stop sequentially for nicer feel
        stopReel(0, ()=>stopReel(1, ()=>stopReel(2, finish)));
      }
    }, 70);

    function stopReel(i, cb){
      let t=0;
      const iv2=setInterval(()=>{
        t++;
        reelEls[i].textContent = symbols[Math.floor(Math.random()*symbols.length)];
        if (t>6){
          clearInterval(iv2);
          reelEls[i].classList.remove("spin");
          cb();
        }
      }, 70);
    }

    function finish(){
      // jackpot: tiny chance, even if you lose normally
      const jackpot = chance(0.005);

      const a=reelEls[0].textContent, b=reelEls[1].textContent, c=reelEls[2].textContent;
      const win = payout(a,b,c,bet);
      if (jackpot){
        const mega = 200;
        state.coins += mega;
        unlockAchievement("超级大奖");
        msgEl.textContent = `机器忽然亮了一下。
它吐出 ${mega} 枚硬币。`;
        try{ reelEls.forEach(e=>e.classList.add("jackpot")); setTimeout(()=>reelEls.forEach(e=>e.classList.remove("jackpot")), 900);}catch(err){}
      } else if (win>0){
        state.coins += win;
        msgEl.textContent = `它吐出 ${win} 枚硬币。你没笑，只是把它们收好。`;
      } else {
        msgEl.textContent = rand([
          "灯闪了一下，又暗下去。很平常。",
          "转了一圈，停住了。你当作买了个声音。",
          "叮的一声，然后什么也没有。"
        ]);
      }
      // small chance meta gaze late night
      const tinfo = nowTimeInfo();
      if (tinfo.weird && chance(0.08)){
        msgEl.innerHTML = renderMarkup("[meta]你为什么还在投？[/meta]");
      }
      save();
spinning = false;
    }
  }

  // expose for inline onclick
  window.slotSpin = spin;


  }

// ====== 街机对战：肉鸽短跑（仅在“游戏厅/机器声那边”里） ======
/*
  目标：短跑、可重复、读起来像“在机台里冒险”而不是主线战斗系统。
  - 楼层：6（第 6 层 Boss）
  - 房间：战斗 / 事件 / 商店（三选二路线）
  - 资源：HP / 攻击 / 格挡 / 维修券 / 代币
  - 被动：遗物（run 内生效）
*/

// --- RNG（稳定但不需要外部库） ---
function _arcRng(run){
  run._rngState = (run._rngState * 1664525 + 1013904223) >>> 0;
  return (run._rngState >>> 8) / 0x01000000;
}
function _arcPick(run, arr){
  return arr[Math.floor(_arcRng(run) * arr.length)];
}
function _arcHasRelic(run, name){
  return !!(run.player.relics||[]).includes(name);
}

// --- 入口 ---
function arcadeRogue(){
  decayStats();
  state.meta = state.meta || {};
  const ch = _ch();
  const key = "arcadeRun_c" + ch;
  const run = state.meta[key];

  clearActions();

  if (!run || run.over){
    log("你站在一排旧机台前。屏幕闪烁，像在等你把硬币投进去。", "fade");
    log("规则：短跑 6 层。每层在两条路里选一条。输了就结束；赢到最后，会给你一点代币。", "meta");
    btn("投币开始", ()=>arcadeRunStart(key), "primary");
    btn("返回", main, "sub");
    return;
  }

  // 继续
  log("机台还亮着。你的手指停在按钮上方。", "fade");
  arcadeRunRender(key);
}

function arcadeRunStart(key){
  state.meta[key] = {
    over:false,
    phase:"choose",
    floor:1,
    maxFloor:6,
    _rngState: (Date.now() ^ (Math.random()*1e9|0)) >>> 0,
    player:{
      hp: 12,
      maxHp: 12,
      atk: 3,
      block: 0,
      pot: 2,        // 维修券
      coin: 0,       // run 内代币
      skills: [],
      relics: []
    },
    enemy:null,
    flags:{}
  };

  log("你把硬币推进去。屏幕像醒来一样亮起来。", "fade");
  arcadeRunRender(key);
}

function arcadeRunRender(key){
  clearActions();
  const run = state.meta[key];
  if (!run || run.over) return arcadeRogue();

  const p = run.player;
  const floorLabel = `第 ${run.floor}/${run.maxFloor} 层`;
  const relicTxt = (p.relics && p.relics.length) ? ("  遗物：" + p.relics.join("、")) : "";
  const skillTxt = (p.skills && p.skills.length) ? ("  程序：" + p.skills.join("、")) : "";
  log(`【街机短跑】${floorLabel}`, "meta");
  log(`【你】HP ${p.hp}/${p.maxHp}  攻 ${p.atk}  格挡 ${p.block}  维修券 ${p.pot}  代币 ${p.coin}${relicTxt}`, "meta");
  if (skillTxt) log(skillTxt, "meta");

  if (run.phase === "choose"){
    log("屏幕上跳出两条路线。你要按哪一侧的按钮？", "fade");

    const a = _arcRollRoom(run);
    const b = _arcRollRoom(run);
    // 避免两条完全一样
    if (a.type === b.type && _arcRng(run) < 0.85) b.type = (a.type === "fight") ? "event" : "fight";

    btn(_arcRoomLabel(a), ()=>arcadeRunEnterRoom(key, a), "primary");
    btn(_arcRoomLabel(b), ()=>arcadeRunEnterRoom(key, b), "sub");
    btn("退出机台", ()=>arcadeRunGiveUp(key), "sub");
    return;
  }

  if (run.phase === "fight"){
    const e = run.enemy;
    if (!e) { run.enemy = arcadeRollEnemy(run); return arcadeRunRender(key); }

    log(`【对手】${e.name}  HP ${e.hp}  攻 ${e.atk}`, "meta");
    if (e.tag) log(e.tag, "fade");

    btn("攻击", ()=>arcadeActAttack(key), "primary");
    btn("格挡", ()=>arcadeActGuard(key), "sub");
    if (p.pot > 0) btn("维修（-1券，+4HP）", ()=>arcadeActRepair(key), "sub");

    // 程序按钮
    (p.skills||[]).forEach(sk=>{
      btn(`程序：${sk}`, ()=>arcadeUseSkill(key, sk), "sub");
    });

    btn("退出机台", ()=>arcadeRunGiveUp(key), "sub");
    return;
  }

  if (run.phase === "reward"){
    log("胜利后弹出一排奖励，你只能选一个。", "fade");
    const opts = _arcRollRewards(run);
    opts.forEach((o, i)=>{
      btn(o.label, ()=>arcadeReward(key, o), i===0?"primary":"sub");
    });
    btn("放弃奖励", ()=>{ run.phase="choose"; arcadeRunRender(key); }, "sub");
    return;
  }

  if (run.phase === "shop"){
    log("屏幕变成了商店界面：像是有人把旧菜单贴了上去。", "fade");
    log("你把代币在指腹转了一下。", "fade");

    btn(`补给：+6HP（2代币）`, ()=>arcadeShopBuy(key,"heal6"), "primary");
    btn(`加固：+2上限（3代币）`, ()=>arcadeShopBuy(key,"maxhp2"), "sub");
    btn(`改装：+1攻击（3代币）`, ()=>arcadeShopBuy(key,"atk1"), "sub");
    btn(`再来一张维修券（2代币）`, ()=>arcadeShopBuy(key,"pot1"), "sub");

    // 小概率移除负面遗物（如果你想以后加“诅咒”会很有用）
    btn("离开商店", ()=>{ run.phase="choose"; arcadeRunRender(key); }, "sub");
    return;
  }

  if (run.phase === "event"){
    _arcEventRender(key);
    return;
  }

  arcadeRogue();
}

function _arcRoomLabel(r){
  if (r.type==="fight") return "→ 战斗房（对手）";
  if (r.type==="shop") return "→ 商店房（花代币）";
  return "→ 事件房（选择）";
}
function _arcRollRoom(run){
  const isBoss = (run.floor >= run.maxFloor);
  if (isBoss) return {type:"fight", boss:true};
  const t = _arcRng(run);
  if (t < 0.58) return {type:"fight"};
  if (t < 0.78) return {type:"event"};
  return {type:"shop"};
}

function arcadeRunEnterRoom(key, room){
  const run = state.meta[key];
  if (!run || run.over) return arcadeRogue();

  // 每进房前，格挡清零；遗物可能给开场格挡
  run.player.block = 0;
  if (_arcHasRelic(run, "硬币护符")) run.player.block += 1;
  if (_arcHasRelic(run, "纸板盾")) run.player.block += 1;

  if (room.type === "shop"){
    run.phase = "shop";
    return arcadeRunRender(key);
  }
  if (room.type === "event"){
    run.phase = "event";
    run._event = _arcRollEvent(run);
    return arcadeRunRender(key);
  }

  run.phase = "fight";
  run.enemy = arcadeRollEnemy(run, !!room.boss);
  log("你按下按钮。屏幕抖了一下。", "fade");
  arcadeRunRender(key);
}

function arcadeRunGiveUp(key){
  const run = state.meta[key];
  if (!run) return main();
  run.over = true;
  log("你把手收回来。屏幕暗下去，像一口气被掐断。", "fade");
  btn("返回", main, "sub");
  save();
}

function arcadeActAttack(key){
  const run = state.meta[key];
  if (!run || run.over) return arcadeRogue();
  const p = run.player, e = run.enemy;
  const crit = _arcHasRelic(run, "缺口按钮") && _arcRng(run) < 0.25;
  const base = p.atk + (_arcHasRelic(run, "弹簧") ? 1 : 0);
  const dmg = Math.max(1, base + (crit ? 2 : 0));
  e.hp -= dmg;
  log(crit ? `你按得更深一点：暴击！造成 ${dmg}。` : `你按下去：造成 ${dmg}。`, "fade");
  if (e.hp <= 0) return arcadeWinFight(key);
  arcadeEnemyTurn(key);
}

function arcadeActGuard(key){
  const run = state.meta[key];
  if (!run || run.over) return arcadeRogue();
  const p = run.player;
  const gain = 2 + (_arcHasRelic(run, "纸板盾") ? 1 : 0);
  p.block += gain;
  log("你把手掌压在机台边缘，像给自己找了个支点。", "fade");
  arcadeEnemyTurn(key);
}

function arcadeActRepair(key){
  const run = state.meta[key];
  if (!run || run.over) return arcadeRogue();
  const p = run.player;
  if (p.pot <= 0) return arcadeRunRender(key);
  p.pot -= 1;
  const heal = 4 + (_arcHasRelic(run, "备用线") ? 2 : 0);
  p.hp = Math.min(p.maxHp, p.hp + heal);
  log("你掀开侧盖，拨动一根线。屏幕稳定了一点。", "fade");
  arcadeEnemyTurn(key);
}

function arcadeEnemyTurn(key){
  const run = state.meta[key];
  if (!run || run.over) return arcadeRogue();
  const p = run.player, e = run.enemy;

  // 敌方一回合结束时，格挡不会清空，但我们让它更“街机”：每回合衰减 1
  const atk = e.atk + (e.boss ? 1 : 0);
  const raw = Math.max(1, atk + (_arcRng(run) < 0.15 ? 1 : 0));
  const blocked = Math.min(p.block, raw);
  const dmg = raw - blocked;

  p.block = Math.max(0, p.block - 1); // 衰减
  p.hp -= dmg;

  log(dmg<=0 ? "对手打过来，你的支点没松。":`对手打过来：你吃下 ${dmg}。`, "fade");

  if (p.hp <= 0){
    run.over = true;
    const earn = Math.max(0, Math.floor(run.floor/2));
    if (earn>0){ invAdd("街机代币", earn); toast(`获得：街机代币×${earn}`); }
    log("屏幕一黑。你听见硬币滚走的声音。", "fade");
    btn("离开机台", main, "primary");
    save();
    return;
  }

  arcadeRunRender(key);
}

function arcadeWinFight(key){
  const run = state.meta[key];
  if (!run || run.over) return arcadeRogue();
  const p = run.player;

  // 结算：给 run 内代币
  const gain = 1 + (run.enemy && run.enemy.boss ? 2 : 0);
  p.coin += gain;
  log(`你赢了。这局吐出 ${gain} 枚代币。`, "fade");

  // boss 结束：通关
  const isBoss = !!(run.enemy && run.enemy.boss);
  run.enemy = null;

  if (isBoss){
    run.over = true;
    log("屏幕闪了一下，像给你盖了个章：通关。", "fade");
    invAdd("街机代币", 3);
    toast("获得：街机代币×3");
    btn("离开机台", main, "primary");
    save();
    return;
  }

  run.phase = "reward";
  arcadeRunRender(key);
}

function _arcRollRewards(run){
  const opts = [];
  const p = run.player;

  // 3 选 1：数值 / 资源 / 遗物/程序
  opts.push({kind:"maxhp", label:"加固（+2上限）"});
  opts.push({kind:"atk", label:"改装（+1攻击）"});
  if (p.pot < 3) opts.push({kind:"pot", label:"捡到维修券（+1券）"});
  else opts.push({kind:"heal", label:"润滑（回满）"});

  // 随机换掉一个为“遗物”或“程序”
  const t = _arcRng(run);
  if (t < 0.55){
    const r = _arcPick(run, ["硬币护符","纸板盾","备用线","弹簧","缺口按钮"]);
    opts[1] = {kind:"relic", value:r, label:`遗物：${r}`};
  } else {
    const sk = _arcPick(run, ["连打","过载"]);
    if (!(p.skills||[]).includes(sk)) opts[2] = {kind:"skill", value:sk, label:`安装程序：${sk}`};
  }

  // 去重 label
  const seen = {};
  return opts.filter(o=>{
    if (seen[o.label]) return false;
    seen[o.label]=true; return true;
  }).slice(0,3);
}

function arcadeReward(key, opt){
  const run = state.meta[key];
  if (!run || run.over) return arcadeRogue();
  const p = run.player;

  const kind = (typeof opt==="string") ? opt : opt.kind;

  if (kind === "maxhp"){ p.maxHp += 2; p.hp += 2; }
  if (kind === "atk"){ p.atk += 1; }
  if (kind === "heal"){ p.hp = p.maxHp; }
  if (kind === "pot"){ p.pot += 1; }
  if (kind === "relic"){
    p.relics = p.relics || [];
    if (!p.relics.includes(opt.value)) p.relics.push(opt.value);
  }
  if (kind === "skill"){
    p.skills = p.skills || [];
    if (!p.skills.includes(opt.value)) p.skills.push(opt.value);
  }

  log("你把奖励按下去。屏幕像吞进了一口气。", "fade");

  // 进入下一层
  run.floor += 1;
  if (run.floor > run.maxFloor) run.floor = run.maxFloor;
  run.phase = "choose";
  arcadeRunRender(key);
  save();
}

function arcadeShopBuy(key, what){
  const run = state.meta[key];
  if (!run || run.over) return arcadeRogue();
  const p = run.player;

  const cost = (what==="heal6")?2:(what==="pot1")?2:3;
  if (p.coin < cost){
    log("代币不够。屏幕给你弹了个轻飘飘的红字。", "fade");
    return arcadeRunRender(key);
  }
  p.coin -= cost;

  if (what==="heal6") p.hp = Math.min(p.maxHp, p.hp + 6);
  if (what==="maxhp2"){ p.maxHp += 2; p.hp += 2; }
  if (what==="atk1") p.atk += 1;
  if (what==="pot1") p.pot += 1;

  log("你买下了它。按钮的触感像旧塑料。", "fade");
  arcadeRunRender(key);
  save();
}

// --- 事件房 ---
function _arcRollEvent(run){
  const pool = ["spark","trade","quiet","relic"];
  return _arcPick(run, pool);
}
function _arcEventRender(key){
  const run = state.meta[key];
  if (!run || run.over) return arcadeRogue();
  const p = run.player;
  const ev = run._event || "quiet";

  clearActions();
  log("【事件房】", "meta");

  if (ev==="spark"){
    log("屏幕冒出一串火花。你有一瞬间想把手缩回去。", "fade");
    btn("忍一下（+1攻击，-2HP）", ()=>{
      p.atk += 1; p.hp = Math.max(1, p.hp-2);
      log("你没缩手。火花像把你的心敲亮了一点。", "fade");
      run.phase="choose"; arcadeRunRender(key); save();
    }, "primary");
    btn("躲开（+1维修券）", ()=>{
      p.pot += 1;
      log("你把手藏到袖口里，等火花过去。", "fade");
      run.phase="choose"; arcadeRunRender(key); save();
    }, "sub");
    btn("退出机台", ()=>arcadeRunGiveUp(key), "sub");
    return;
  }

  if (ev==="trade"){
    log("一行字跳出来：『用疼换一点东西。』", "fade");
    btn("付 3HP（+3代币）", ()=>{
      p.hp = Math.max(1, p.hp-3); p.coin += 3;
      log("你点了确定。像在自己身上划了一条很浅的线。", "fade");
      run.phase="choose"; arcadeRunRender(key); save();
    }, "primary");
    btn("算了（回去）", ()=>{
      log("你把它当作误触。", "fade");
      run.phase="choose"; arcadeRunRender(key); save();
    }, "sub");
    btn("退出机台", ()=>arcadeRunGiveUp(key), "sub");
    return;
  }

  if (ev==="relic"){
    const r = _arcPick(run, ["硬币护符","纸板盾","备用线","弹簧","缺口按钮"]);
    log("你在机台边缘摸到一个小东西，像是遗落的配件。", "fade");
    btn(`捡起来（遗物：${r}）`, ()=>{
      p.relics = p.relics || [];
      if (!p.relics.includes(r)) p.relics.push(r);
      log("你把它塞进掌心，像塞进一个秘密。", "fade");
      run.phase="choose"; arcadeRunRender(key); save();
    }, "primary");
    btn("不拿（回去）", ()=>{
      log("你把手收回去。", "fade");
      run.phase="choose"; arcadeRunRender(key); save();
    }, "sub");
    btn("退出机台", ()=>arcadeRunGiveUp(key), "sub");
    return;
  }

  // quiet
  log("这里很安静。机器声像被棉布包住。", "fade");
  btn("坐一会儿（回 4HP）", ()=>{
    p.hp = Math.min(p.maxHp, p.hp + 4);
    log("你坐了一会儿。呼吸和闪烁同步了。", "fade");
    run.phase="choose"; arcadeRunRender(key); save();
  }, "primary");
  btn("回去", ()=>{
    run.phase="choose"; arcadeRunRender(key); save();
  }, "sub");
  btn("退出机台", ()=>arcadeRunGiveUp(key), "sub");
}

// --- 敌人 ---
function arcadeRollEnemy(run, forceBoss){
  const f = run.floor || 1;
  const boss = !!forceBoss || (f >= run.maxFloor);
  const r = _arcRng(run);

  const pool = boss ? [
    { name:"黑屏管理员", hp: 22+f*3, atk: 5+Math.floor(f/2), tag:"它像是在管理你的失败。", boss:true },
    { name:"退币口", hp: 18+f*3, atk: 6+Math.floor(f/2), tag:"它每一下都像把硬币往回推。", boss:true }
  ] : [
    { name:"纸片拳手", hp: 8+f*2, atk: 2+Math.floor(f/3), tag:"它的拳头像折角一样利。", boss:false },
    { name:"玻璃眼", hp: 7+f*2, atk: 3+Math.floor(f/4), tag:"它盯着你按错的那一次。", boss:false },
    { name:"投币鬼", hp: 9+f*2, atk: 2+Math.floor(f/2), tag:"它喜欢把节奏打乱。", boss:false },
    { name:"摇杆病", hp: 6+f*2, atk: 3+Math.floor(f/3), tag:"它总往左偏。", boss:false }
  ];

  const e = Object.assign({}, _arcPick(run, pool));
  // 小随机词缀
  if (!e.boss && r < 0.22){ e.hp += 3; e.tag = (e.tag||"") + " 它更耐打。"; }
  if (!e.boss && r > 0.78){ e.atk += 1; e.tag = (e.tag||"") + " 它更凶。"; }

  return e;
}

function arcadeUseSkill(key, sk){
  const run = state.meta[key];
  if (!run || run.over) return arcadeRogue();
  const p = run.player, e = run.enemy;

  if (sk === "连打"){
    const dmg = Math.max(2, p.atk*2);
    e.hp -= dmg;
    p.hp = Math.max(1, p.hp - 1);
    log(`你让程序连跳两次：打出 ${dmg}，但手指也被震到发麻（-1HP）。`, "fade");
    if (e.hp <= 0) return arcadeWinFight(key);
    return arcadeEnemyTurn(key);
  }

  if (sk === "过载"){
    const dmg = Math.max(3, p.atk+3);
    e.hp -= dmg;
    p.block = Math.max(0, p.block - 2);
    log(`你把电流往前推：造成 ${dmg}，但支点被震散（-2格挡）。`, "fade");
    if (e.hp <= 0) return arcadeWinFight(key);
    return arcadeEnemyTurn(key);
  }

  arcadeRunRender(key);
}
function deerOfferFood(){
  markMetDeer();
  clearActions();
  const foods = Object.keys(state.inv||{}).filter(n=>{
    const d = itemDef(n);
    return d && (d.type==="food" || d.type==="drink" || (d.tags && d.tags.includes("料理")));
  });
  if (!foods.length){
    log("你翻了翻：没有适合递出去的东西。", "fade");
    btn("返回", main, "sub");
    return;
  }
  log("你从随身里挑一点递过去。", "fade");
  foods.forEach(n=>{
    btn(`${n} ×${invCount(n)}`, ()=>{
      invDec(n,1);
      // relationship progress
      state.meta = state.meta || {};
      state.meta.deerRel = (state.meta.deerRel||0) + 1;
      if (chance(0.55)){
        log(rand([
          "鹿没有接，只往旁边退了一点。",
          "鹿像没看见一样，把视线移开。",
          "鹿停了一下，然后继续走。"
        ]), "fade");
      } else {
        log(rand([
          "鹿伸手接过，很快收起来。",
          "鹿轻轻点头。她还是不看你。",
          "鹿把东西放进怀里，像把一段话藏起来。"
        ]), "fade");
        applyRest(+1, 0, []);
      }
      if ((state.meta.deerRel||0) >= 3) unlockAchievement("鹿记住了你一点点");
      // deer usually leaves after offer
      if (chance(0.75)){
        state.meta.deerHere = false;
        log("你抬头时，鹿已经不在原地了。", "fade");
      }
      save(); main();
    }, "sub");
  });
  btn("算了", main, "sub");
}

// —— 路上的鹿：补齐交互（避免按钮引用未定义导致崩溃）——
function deerPause(){
  markMetDeer();
  clearActions();
  log(rand([
    "你们一起停了一下。风把你们的影子吹得更短。",
    "你停下脚步。鹿也停下，像在等一句你没说出口的话。",
    "你们都不动。世界像被按了暂停键。"
  ]), "fade");
  applyRest(+0, +0, []);
  btn("继续走", main, "sub");
}

function deerWalkTogether(){
  markMetDeer();
  clearActions();
  log(rand([
    "鹿走在你前面半步。你跟着，像跟着一条不发光的路标。",
    "你们同走一段。你没问她要去哪里，她也没问你从哪里来。",
    "鹿的步伐很稳。你发现自己也稳了一点。"
  ]), "fade");
  // 轻微恢复：像把心跳调匀
  applyRest(+1, +0, []);
  // 小幅推进时间（如果有时钟）
  try{ advanceGameMinutes(8); }catch(e){}
  btn("回到路上", main, "sub");
}

function deerAskMenu(){
  markMetDeer();
  clearActions();
  log("你想问一句，但又怕问出来就散。", "fade");
  btn("问：你在等谁？", ()=>{
    clearActions();
    log(rand([
      "鹿没回答。她把视线放到更远的地方，像把答案放进雾里。",
      "鹿说：『不等。只是路会自己回头。』",
      "鹿轻轻摇头：『等也是一种走。』"
    ]), "fade");
    btn("返回", main, "sub");
  }, "sub");
  btn("问：这里是哪？", ()=>{
    clearActions();
    log(rand([
      "鹿说：『这里就是这里。你每次说它，它就换一个名字。』",
      "鹿看了看脚下：『你站着的地方。』",
      "鹿说：『别用地图。用呼吸。』"
    ]), "fade");
    btn("返回", main, "sub");
  }, "sub");
  btn("问：我该怎么走？", ()=>{
    clearActions();
    log(rand([
      "鹿说：『别追答案。追你能承受的速度。』",
      "鹿说：『你要是停不下来，就先把心放慢。』",
      "鹿说：『走的时候记得回头一次。只一次。』"
    ]), "fade");
    btn("返回", main, "sub");
  }, "sub");
  btn("不问了", main, "ghost");
}

function deerBoastFish(){
  markMetDeer();
  clearActions();
  log(rand([
    "你把鱼举起来炫了一下。鹿瞟了一眼，像在看一张旧车票。",
    "你说你今天很能干。鹿没有反驳，只把沉默放得更温柔。",
    "你把收获给她看。鹿点点头：像承认你确实在这里活过。"
  ]), "fade");
  applyRest(+0, +1, []);
  btn("收好", main, "sub");
}



function standStill() {
  const t = nowTimeInfo();
  const here = state.here;
  ensureDreamState();
  // 今日目标：站一会儿
  try{ dailyMark("action", { key:"stand", place: here }); }catch(e){}
  const idle = (window.PLACE_IDLE_POOL && PLACE_IDLE_POOL[here]) ? PLACE_IDLE_POOL[here] : null;

  const inDream = !!(state.flags && state.flags.inDream);

  // 章节换皮：站一会儿用当前章节的“环顾”文本，避免地点不匹配
  const ch = (state.meta && typeof state.meta.chapter === "number") ? state.meta.chapter : 0;
  if (!inDream && ch > 0 && window.CHAPTER_LOOK_POOL && window.CHAPTER_LOOK_POOL[ch] && Array.isArray(window.CHAPTER_LOOK_POOL[ch][here]) && window.CHAPTER_LOOK_POOL[ch][here].length){
    log(rand(window.CHAPTER_LOOK_POOL[ch][here]), "fade");
    if (typeof maybeInsertEchoWhisper === "function") maybeInsertEchoWhisper(0.02);
    if (typeof maybeEncounter === "function") maybeEncounter();
    return;
  }
  const baseWeird = inDream ? 0.12 : 0.08;
  const bonus = (window.getWeirdBonus) ? getWeirdBonus(state) : 0;
  const weirdChance = clamp(baseWeird + bonus, 0, 0.35);

  // 优先：地点专属 idle 池
  if (idle && idle.weird && idle.weird.length && (t.seg === "night" || t.weird) && chance(weirdChance)) {
    log(rand(idle.weird), "fade");
    if (typeof maybeInsertEchoWhisper === "function") maybeInsertEchoWhisper(0.03);
    return;
  }

  if (idle && idle.any && idle.any.length && chance(0.75)) {
    log(rand(idle.any), "fade");
  } else {
    // fallback：旧 stand 池
    if (t.weird && chance(0.15)) log(rand(STAND_POOL.weird), "fade");
    else log(rand(STAND_POOL[t.seg] || STAND_POOL.day), "fade");
  }

  if (typeof maybeInsertEchoWhisper === "function") maybeInsertEchoWhisper(0.02);
  if (typeof maybeEncounter === "function") maybeEncounter();
}

// =====================================================
// 意识流补丁：观察/偶遇/回声/隐藏出口（不做任务，只做“记住一条路”）
// =====================================================

// 插一句“回声小句”（极低概率）
function maybeInsertEchoWhisper(base=0.02){
  try{
    if (!window.pickEchoWhisper || !window.getEcho) return false;
    if (window.initEchoIfNeeded) initEchoIfNeeded(state);
    const e = getEcho(state);
    const p = clamp(Number(base)||0, 0, 1) + (e.fog*0.04 + e.tin*0.04 + e.salt*0.03 + e.heat*0.03);
    if (!chance(clamp(p, 0, 0.45))) return false;
    const line = pickEchoWhisper(state);
    if (line) log(line, "fade");
    return !!line;
  }catch(e){
    return false;
  }
}

// 短偶遇：在走/站/钓之后偶尔插一句
function maybeEncounter(){
  try{
    if (!window.ENCOUNTER_POOL) return false;
    const here = state.here;
    const pool = ENCOUNTER_POOL[here];
    if (!pool || !pool.length) return false;

    const t = nowTimeInfo();
    let p = (state.flags && state.flags.inDream) ? 0.08 : 0.06;
    if (t.seg === "night") p += 0.02;

    try{
      if (window.getEcho){
        const e = getEcho(state);
        p += (e.fog*0.02 + e.tin*0.01 + e.heat*0.01 + e.salt*0.01);
      }
    }catch(e){}

    if (!chance(clamp(p, 0, 0.20))) return false;
    log(rand(pool), "fade");
    return true;
  }catch(e){
    return false;
  }
}

// 观察（看/听/摸）
function observe(kind){
  const here = state.here;
  // 今日目标：环顾一下（序章使用 observe；章节使用 chLook）
  if (kind === "look"){
    try{ dailyMark("action", { key:"look", place: here }); }catch(e){}
  }
  const pool = (window.OBS_POOL && OBS_POOL[here] && OBS_POOL[here][kind]) ? OBS_POOL[here][kind] : null;
  if (pool && pool.length) log(rand(pool), "fade");
  else log("你停下来，盯了一会儿。", "fade");

  advanceGameMinutes(6);

  // 观察会把某种“回声”带进来
  try{
    if (window.addEcho){
      if (here === "water") addEcho(state, { salt: 0.05, fog: (kind==="listen"?0.01:0) });
      else if (here === "arcade") addEcho(state, { tin: 0.05, heat: (kind==="look"?0.01:0) });
      else if (here === "market") addEcho(state, { heat: 0.04, tin: 0.02 });
      else if (here === "diner") addEcho(state, { heat: 0.05, salt: (chance(0.35)?0.01:0), fog: (chance(0.25)?0.01:0) });
      else if (here === "road") addEcho(state, { fog: 0.02, tin: (kind==="listen"?0.02:0.01) });
      else if (here === "inn") addEcho(state, { fog: 0.05 });
    }
  }catch(e){}

  // 某些隐藏出口靠“听见/看见”触发
  try{ maybeUnlockFromObserve(here, kind); }catch(e){}

  maybeInsertEchoWhisper(0.02);
  save();
  main();
}

// 观察触发的隐藏出口（只给一点点提示，不做系统弹窗）
function maybeUnlockFromObserve(here, kind){
  ensureUnlockState();
  const u = state.flags.unlocks || {};
  const t = nowTimeInfo();
  const e = (window.getEcho) ? getEcho(state) : { salt:0, tin:0, heat:0, fog:0 };

  // road -> arcade：夜里听到叮声
  if (here === "road" && kind === "listen" && !u.road_to_arcade && t.seg === "night") {
    const p = 0.03 + e.tin*0.05 + e.fog*0.02;
    if (chance(clamp(p, 0, 0.25))) unlockExit("road_to_arcade");
  }

  // water -> market：风里夹叫卖声
  if (here === "water" && kind === "listen" && !u.water_to_market) {
    const p = 0.03 + e.heat*0.04 + e.fog*0.02;
    if (chance(clamp(p, 0, 0.22))) unlockExit("water_to_market");
  }
}

// 集市：听吆喝
function marketListenChatter(){
  const pool = window.MARKET_CHATTER_POOL || [];
  log(pool.length ? rand(pool) : "叫卖声像潮水，一次只到脚踝。", "fade");

  advanceGameMinutes(6);
  try{ if (window.addEcho) addEcho(state, { heat: 0.05, tin: 0.02 }); }catch(e){}

  // market -> arcade：找零声里夹一声叮
  try{
    ensureUnlockState();
    const u = state.flags.unlocks || {};
    if (!u.market_to_arcade){
      const t = nowTimeInfo();
      const e = (window.getEcho) ? getEcho(state) : { tin:0, heat:0, fog:0 };
      const p = 0.03 + e.tin*0.04 + (t.seg==="dusk"?0.03:0) + (t.seg==="night"?0.05:0);
      if (chance(clamp(p, 0, 0.25))) unlockExit("market_to_arcade");
    }
  }catch(e){}

  maybeInsertEchoWhisper(0.02);
  save();
  main();
}

// 小馆：看窗外
function dinerLookWindow(){
  const pool = (window.OBS_POOL && OBS_POOL.diner && OBS_POOL.diner.look) ? OBS_POOL.diner.look : null;
  log(pool && pool.length ? rand(pool) : "窗外像一张反光的纸。", "fade");

  advanceGameMinutes(6);
  try{ if (window.addEcho) addEcho(state, { heat: 0.05, salt: 0.01, fog: 0.01 }); }catch(e){}

  // diner -> water：毛毛雨/夜里，玻璃上出现水纹方向
  try{
    ensureUnlockState();
    const u = state.flags.unlocks || {};
    if (!u.diner_to_water){
      const weatherKey = state.meta && state.meta.journey && state.meta.journey.weatherKey;
      const t = nowTimeInfo();
      const e = (window.getEcho) ? getEcho(state) : { salt:0, fog:0 };
      const ok = (weatherKey === "drizzle") || (t.seg === "night") || (t.seg === "dusk");
      if (ok){
        const p = 0.04 + e.salt*0.03 + e.fog*0.02;
        if (chance(clamp(p, 0, 0.25))) unlockExit("diner_to_water");
      }
    }
  }catch(e){}

  maybeInsertEchoWhisper(0.02);
  save();
  main();
}

// 梦中动作入口（地点 inn）
function dreamActions(){
  try{ ensureFlightState(); }catch(e){}
  state.meta = state.meta || {};
  const gate = !!state.meta.endingsUnlocked;

  if (gate) btn('门口', openGateScene, 'primary');
  btn('听', dreamHear, gate ? 'sub' : 'primary');
  btn('听广播', ()=>{ hearFlightBroadcast('dream', true); main(); }, 'ghost');
  btn('写下', dreamWrite, 'sub');
  btn('醒来', wakeUp, 'sub');
}


function openGateScene(){
  clearActions();
  try{ ensureFlightState(); }catch(e){}
  state.meta = state.meta || {};

  if (!state.meta.endingsUnlocked){
    log("你走到一段走廊。", "fade");
    log("光很亮。", "fade");
    log("你停住。", "fade");
    log("你还没走到最后。", "fade");
    btn("退回去", ()=>{ main(); }, "primary");
    return;
  }

  log("你走到一段很亮的走廊。", "fade");
  log("墙上没有广告。", "fade");
  log("只有箭头。", "fade");
  log("尽头写着：门口。", "fade");

  btn("走过去", gateBoardMenu, "primary");
  btn("退回去", ()=>{ main(); }, "sub");
  btn("醒来", wakeUp, "sub");
}



function gateBoardMenu(){
  clearActions();
  log("门口只剩最后一段灯。", "fade");
  log("你把票根夹在指间。", "fade");

  btn("离开", gateEndingBoard, "primary");
  btn("不离开", gateEndingStay, "sub");
  btn("醒了仍在梦里", gateEndingLoop, "primary");

  // 额外结局（不删）
  btn("撕掉票根", gateEndingRip, "sub");
  btn("封存记录", gateEndingArchive, "sub");

  // 真结局：收齐NPC + 地图后解锁
  if (isTrueEndingUnlocked && isTrueEndingUnlocked()){
    btn("抵达", gateEndingArrive, "primary");
  } else {
    btn("抵达（未解锁）", ()=>{
      try{
        const p = getTrueEndingProgress();
        toast(`未解锁：NPC ${p.npcSeen}/${p.npcTotal}，地图 ${p.mapSeen}/${p.mapTotal}`);
      }catch(e){
        toast("未解锁：需要收齐NPC与地图。");
      }
      try{ showTaskBoard(); }catch(e){}
    }, "ghost");
  }

  btn("先不选", main, "ghost");
}




// ====== Ending screen template (multi-ending) ======
function restartToPrologue(){
  try{
    // keep endings/achievements record, but return player to prologue
    state.meta = state.meta || {};
    state.meta.chapter = 0;
    // 重置“本轮回顾”（新一轮从序章开始）
    try{
      state.meta.runRecap = { startedAt: Date.now(), chapters:{}, placesByChapter:{}, notes:[], lastChapter:0 };
      state.meta.runRecap.chapters["0"] = true;
      state.meta.runRecap.placesByChapter["0"] = { road:true };
      state.meta._chapterGateSeen = 0;
    }catch(e){}
    state.flags = state.flags || {};
    state.flags.inDream = false;
    state.flags.beforeDreamHere = null;
    state.here = "road";
    save();
    try{ closeDrawer(); }catch(e){}
    try{ main(); }catch(e){}
  }catch(e){
    console.warn("restartToPrologue failed:", e);
    try{ location.reload(); }catch(_){}
  }
}

function endingStatsLine(){
  try{
    const seen = (state && state.meta && state.meta.endingsSeen) ? state.meta.endingsSeen : {};
    const got = Object.keys(seen).filter(k=>seen[k]).length;
    return `已记录结局：${got} / ${Object.keys(seen).length || 6}`;
  }catch(e){
    return "";
  }
}

function endingRunRecapHTML(){
  try{
    ensureRunRecap();
    const r = state.meta.runRecap || {};
    const chs = Object.keys(r.chapters||{}).map(n=>Number(n)).filter(n=>Number.isFinite(n)).sort((a,b)=>a-b);
    if (!chs.length) return "";
    let html = `<div style="margin-top:14px; padding-top:10px; border-top:1px solid rgba(0,0,0,.06);">`;
    html += `<div class="small" style="opacity:.8; margin-bottom:6px;"><b>本轮回顾</b></div>`;
    chs.forEach(ch=>{
      const placesObj = (r.placesByChapter && r.placesByChapter[String(ch)]) ? r.placesByChapter[String(ch)] : {};
      const places = Object.keys(placesObj||{});
      const names = places.map(p => (placeName && placeName[p]) ? placeName[p] : p);
      html += `<div class="small" style="margin:6px 0 0; opacity:.9;">第${ch}章：${escapeHtml(names.join(" · ") || "（未记录）")}</div>`;
    });
    if (r.notes && r.notes.length){
      const last = r.notes.slice(-6);
      html += `<div class="small" style="margin-top:10px; opacity:.7;">${last.map(s=>escapeHtml("· "+s)).join("<br>")}</div>`;
    }
    html += `</div>`;
    return html;
  }catch(e){
    return "";
  }
}

function showEndingScreen(opts){
  const id = opts && opts.id || "unknown";
  const title = opts && opts.title || "结局";
  const summary = opts && opts.summary || "";
  const extra = opts && opts.extraHTML || "";
  const primary = opts && opts.primary || { label: "继续走", onclick: "closeDrawer();main();" };
  const secondary = opts && opts.secondary || { label: "回到序章", onclick: "restartToPrologue();" };

  const statLine = endingStatsLine();
  const recap = endingRunRecapHTML();
  const html = `
    <div class="drawerTitle">结局 · ${escapeHtml(title)}</div>
    <p class="small" style="margin-top:6px;">${escapeHtml(summary)}</p>
    ${statLine ? `<div class="small" style="opacity:.75; margin:10px 0 0;">${escapeHtml(statLine)}</div>` : ``}
    ${recap || ``}
    ${extra}
    <div class="row" style="margin-top:14px; gap:10px; flex-wrap:wrap;">
      <button class="btn primary" onclick="${primary.onclick}">${escapeHtml(primary.label)}</button>
      <button class="btn sub" onclick="${secondary.onclick}">${escapeHtml(secondary.label)}</button>
      <button class="btn sub" onclick="archiveMenu();">黑匣子</button>
    </div>
  `;
  try{ openDrawer(html); }catch(e){ console.warn("openDrawer failed:", e); }
}
// ====== Ending screen template end ======
function gateEndingBoard(){
  clearActions();
  ensureDreamState();
  try{ ensureFlightState(); }catch(e){}
  state.flags = state.flags || {};
  state.flags.endingSeen = true;
  state.flags.endingType = "board";
  try{ markEndingSeen("board"); }catch(e){}
  try{ unlockAchievement("证据还在"); }catch(e){}

  const back = state.flags.beforeDreamHere || "road";
  state.flags.inDream = false;
  state.flags.beforeDreamHere = null;

  // 留一点证据：梦不只是梦
  if (invCount("通行证残角") <= 0) invAdd("通行证残角", 1);

  log("你往前走。", "fade");
  log("你在座位上睁眼。", "fade");
  log("机舱灯很暗。", "fade");
  log("安全带提示灯刚好熄灭。", "fade");
  log("你摸到口袋里的纸角。", "fade");
  log("纸角是潮的。", "fade");
  log("你把它捏平。", "fade");
  log("你闻到一点盐味。", "fade");
  log("你把纸角夹进日记本。", "fade");
  log("你抬头看了一眼前排。", "fade");
  log("没有人回头。", "fade");
  log("你把手放回口袋。", "fade");

  state.here = back;
  save();

  showEndingScreen({id:"board", title:"证据还在", summary:"你在座位上醒来。口袋里仍有潮湿的纸角。"});
}


function gateEndingStay(){
  clearActions();
  ensureDreamState();
  try{ ensureFlightState(); }catch(e){}
  state.flags = state.flags || {};
  state.flags.endingSeen = true;
  state.flags.endingType = "stay";
  try{ markEndingSeen("stay"); }catch(e){}
  try{ unlockAchievement("留在梦里"); }catch(e){}

  log("你停住。", "fade");
  log("走廊的光往后退。", "fade");
  log("箭头不见。", "fade");
  log("你听见自己的呼吸。", "fade");
  log("你把呼吸放慢。", "fade");
  log("广播断了一截。", "fade");
  log("你没去接那句话。", "fade");
  log("你转身。", "fade");
  log("你回到梦里的路上。", "fade");
  log("你看见一块熟悉的门牌槽。", "fade");
  log("你决定先把今天写下来。", "fade");

  save();

  showEndingScreen({id:"stay", title:"留在梦里", summary:"你没有醒来。你让路继续成为梦。"});
}

function gateEndingLoop(){
  clearActions();
  ensureDreamState();
  try{ ensureFlightState(); }catch(e){}
  state.meta = state.meta || {};

  // 结局统一：需要在最后一关睡过一晚后才会解锁
  if (!state.meta.endingsUnlocked){
    log("你按下去。", "fade");
    log("门没开。", "fade");
    log("你还没走到最后。", "fade");
    btn("退回去", ()=>{ main(); }, "primary");
    return;
  }

  state.flags = state.flags || {};
  state.flags.endingSeen = true;
  state.flags.endingType = "loop";
  try{ markEndingSeen("loop"); }catch(e){}
  try{ unlockAchievement("二次醒来"); }catch(e){}

  log("你说要醒来。", "fade");
  log("你睁眼。", "fade");
  log("你听见脚步声。", "fade");
  log("你坐起来。", "fade");
  log("你看见一段走廊。", "fade");
  log("走廊很亮。", "fade");
  log("墙上没有广告。", "fade");
  log("只有箭头。", "fade");
  log("你走过：雾。", "fade");
  log("你走过：空白页。", "fade");
  log("你走过：回声。", "fade");
  log("你走过：失重。", "fade");
  log("你走过：人群。", "fade");
  log("你走过：裂缝。", "fade");
  log("你呼过气。", "fade");
  log("你塞过词。", "fade");
  log("你敲过墙。", "fade");
  log("你拨过阀门。", "fade");
  log("你换过面具。", "fade");
  log("你剪过十秒。", "fade");
  log("你坐过十秒。", "fade");
  log("你以为这些都结束了。", "fade");
  log("你往前看。", "fade");
  log("尽头写着：门口。", "fade");
  log("你把手伸进口袋。", "fade");
  log("纸角还在。", "fade");
  log("你闭眼。", "fade");
  log("你没有醒。", "fade");

  save();

  showEndingScreen({id:"loop", title:"二次醒来", summary:"你醒了，又醒了一次。世界不解释。"});
}







function gateEndingArrive(){
  clearActions();
  ensureDreamState();
  try{ ensureFlightState(); }catch(e){}
  state.flags = state.flags || {};
  state.flags.endingSeen = true;
  state.flags.endingType = 'arrive';
  try{ markEndingSeen('arrive'); }catch(e){}
  try{ unlockAchievement('结局：抵达'); }catch(e){}

  const back = state.flags.beforeDreamHere || 'road';
  state.flags.inDream = false;
  state.flags.beforeDreamHere = null;

  // 留一点证据：梦不只是梦
  if (invCount('通行证残角') <= 0) invAdd('通行证残角', 1);

  const lines = [
    "你推开那道门。",
    "你在座位上醒来。",
    "机舱灯很暗。安全带提示灯亮着。",
    "广播说：各位旅客，我们即将抵达。",
    "",
    "你想起梦里的路。",
    "每一处拐角都像有人提前折好。",
    "你以为那只是『听说』，是雾写出来的传闻。",
    "可你现在闻到同样的盐味。",
    "",
    "你把手伸进外套口袋。",
    "指腹摸到一张潮湿的纸角。",
    "你翻过来。",
    "",
    "背面是一串很浅的数字。",
    "2。",
    "3。",
    "4。",
    "5。",
    "6。",
    "7。",
    "",
    "你没有写过它们。",
    "可它们像从很早以前就在那里。"
  ];

  const done = ()=>{
    state.here = back;
    save();
    showEndingScreen({id:"arrive", title:"抵达", summary:"你抵达了。然后你发现，抵达也是一种离开。"});
  };

  if (window.TextPlayer && typeof TextPlayer.playLines === "function"){
    setUILocked(true);
    TextPlayer.playLines(lines, {
      allowEscClose:false,
      allowClickAdvance:true,
      allowClickToClose:false,
      holdLastLineRangeMs:[1200,1600]
    }).then(()=>{
      setUILocked(false);
      done();
    });
    return;
  }

  // fallback：直接写入日志
  lines.forEach(l=>{ if (l==="") return; log(l, "fade"); });
  done();
}

function gateEndingRip(){
  clearActions();
  ensureDreamState();
  try{ ensureFlightState(); }catch(e){}
  state.flags = state.flags || {};
  state.flags.endingSeen = true;
  state.flags.endingType = 'rip';
  try{ markEndingSeen('rip'); }catch(e){}
  try{ unlockAchievement('结局：撕票'); }catch(e){}

  const back = state.flags.beforeDreamHere || 'road';
  state.flags.inDream = false;
  state.flags.beforeDreamHere = null;

  log("你把那张票根撕掉。", "fade");
  log("纸屑像雪一样落下去。", "fade");
  log("走廊没有说话。", "fade");

  // 放弃证据：清掉广播碎片与门口
  try{
    const f = ensureFlightState();
    f.frags = {};
    f.flags.gateUnlocked = false;
  }catch(e){}

  // 也把残角放下（如果有）
  if (invCount('通行证残角') > 0) loseItem('通行证残角', invCount('通行证残角'));

  state.here = back;
  save();

  showEndingScreen({id:"rip", title:"你把它放下了", summary:"你把某样东西从身上取下。手终于空了。"});
}

function gateEndingArchive(){
  clearActions();
  ensureDreamState();
  try{ ensureFlightState(); }catch(e){}
  state.flags = state.flags || {};
  state.flags.endingSeen = true;
  state.flags.endingType = 'archive';
  try{ markEndingSeen('archive'); }catch(e){}
  try{ unlockAchievement('结局：封存'); }catch(e){}

  const back = state.flags.beforeDreamHere || 'road';
  state.flags.inDream = false;
  state.flags.beforeDreamHere = null;

  log("你把那张票根折好。", "fade");
  log("你没有离开。你也没有停留。", "fade");
  log("你只是把它收起来。", "fade");

  state.here = back;
  save();

  showEndingScreen({id:"archive", title:"封存", summary:"你把记录封进黑匣子里，像把灯关小。"});
}

function dreamHear(){
  const pool = window.DREAM_WHISPER_POOL || [];
  log(pool.length ? rand(pool) : "你听见一段没有来源的低语。", "fade");
  advanceGameMinutes(4);
  try{ if (window.addEcho) addEcho(state, { fog: 0.06 }); }catch(e){}
  maybeInsertEchoWhisper(0.04);
  save();
  if (typeof maybeTriggerAuthorRoom === 'function' && maybeTriggerAuthorRoom()) return;
  main();
}

function dreamWrite(){
  const pool = (window.DREAM_RECORD_POOL && DREAM_RECORD_POOL.any) ? DREAM_RECORD_POOL.any : [];
  const line = pool.length ? rand(pool) : "把一句话写在不存在的纸上。";
  log("你写下：\n“"+line+"”", "fade");
  try{ if (typeof recordDreamLine === "function") recordDreamLine(line); }catch(e){}
  state.meta = state.meta || {};
  state.meta.rumors = state.meta.rumors || [];
  if (!state.meta.rumors.includes(line)){
    state.meta.rumors.unshift(line);
    if (state.meta.rumors.length > 80) state.meta.rumors.pop();
  }
  advanceGameMinutes(7);
  try{ if (window.addEcho) addEcho(state, { fog: 0.05, salt: 0.01 }); }catch(e){}
  maybeInsertEchoWhisper(0.04);
  save();
  if (typeof maybeTriggerAuthorRoom === 'function' && maybeTriggerAuthorRoom()) return;
  main();
}


/* ====== 隐藏房间：作者（梦里概率触发） ====== */

// 触发：仅在梦里；前置 + 低概率 + 冷却，避免刷屏
function maybeTriggerAuthorRoom(){
  try{ ensureDreamState(); }catch(e){}
  if (!(state.flags && state.flags.inDream)) return false;

  state.meta = state.meta || {};
  state.meta.author = state.meta.author || {};
  const a = state.meta.author;

  // ===== 前置：隐藏类型 =====
  // 需要：章节推进较后 + 猫有一定好感 + 写下过一些梦句
  const ch = (state.meta && typeof state.meta.chapter === "number") ? state.meta.chapter : 0;
  const catRel = (state.meta && typeof state.meta.catRel === "number") ? state.meta.catRel : 0;
  const wrote = (state.meta && Array.isArray(state.meta.rumors)) ? state.meta.rumors.length : 0;

  a.unlocked = !!a.unlocked || (ch >= 6 && catRel >= 3 && wrote >= 5);
  if (!a.unlocked) return false;

  // 冷却（避免连续触发）
  a.cooldown = (typeof a.cooldown === "number") ? a.cooldown : 0;
  if (a.cooldown > 0){ a.cooldown--; return false; }

  // 触发概率（非常低）
  let p = 0.003; // 0.3%
  if ((a.visits||0) >= 1) p += 0.001;

  if (!chance(p)) return false;

  // 触发后给一段冷却
  a.cooldown = 14;

  openAuthorHallway();
  return true;
}

function openAuthorHallway(){
  clearActions();
  state.meta = state.meta || {};
  const META = state.meta;
  const CH = _ch();
  const K = (s)=> (s + '_c' + CH);
  ensureDreamState();
  state.meta = state.meta || {};
  META[K("author")] = META[K("author")] || {};
  const a = META[K("author")];

  a.visits = (a.visits||0) + 1;
  a.knocks = 0;

  log("你走到一段更长的走廊。", "fade");
  log("地毯吸声。", "fade");
  log("灯一直亮。", "fade");
  log("尽头一扇门。", "fade");
  log("门上没有门牌。", "fade");
  log("门缝里有热气。", "fade");

  btn("敲一下", authorKnock, "primary");
  btn("不敲", ()=>{
    clearActions();
    log("你停住。", "fade");
    log("你把手放下。", "fade");
    log("你转身。", "fade");
    log("走廊在你背后消失。", "fade");
    save(); main();
  }, "sub");
  btn("走开", ()=>{
    clearActions();
    log("你走开了。", "fade");
    save(); main();
  }, "ghost");
}

function authorKnock(){
  ensureDreamState();
  state.meta = state.meta || {};
  state.meta.author = state.meta.author || {};
  const a = state.meta.author;

  a.knocks = (a.knocks||0) + 1;
  const k = a.knocks;
  const v = (a.visits||1);

  clearActions();

  if (k === 1){
    log("你敲了一下。", "fade");
    if (v >= 2) log("门里停了半秒。", "fade");
    log("“外卖放门口。”", "fade");

    btn("走开", ()=>{
      clearActions();
      log("你走开了。", "fade");
      save(); main();
    }, "sub");

    btn("再敲一下", authorKnock, "primary");
    btn("把外卖放门口", ()=>{
      clearActions();
      log("你把外卖放在门口。", "fade");
      log("门里说：“谢谢。”", "fade");
      try{ unlockAchievement("外卖放门口"); }catch(e){}
      save(); main();
    }, "ghost");
    return;
  }

  if (k === 2){
    log("你又敲了一下。", "fade");
    log("门里停了两秒。", "fade");
    log("“外卖放门口。谢谢。”", "fade");

    btn("走开", ()=>{
      clearActions();
      log("你走开了。", "fade");
      save(); main();
    }, "sub");

    btn("再敲一下", authorKnock, "primary");
    btn("把外卖放门口", ()=>{
      clearActions();
      log("你把外卖放在门口。", "fade");
      log("门里说：“谢谢。”", "fade");
      try{ unlockAchievement("外卖放门口"); }catch(e){}
      save(); main();
    }, "ghost");
    return;
  }

  // 第三次：他会出来
  log("你敲了第三下。", "fade");
  log("门里响了一声椅子拖地。", "fade");

  if (v === 1) log("“行了行了。”", "fade");
  else if (v === 2) log("“又是你。”", "fade");
  else log("“你还真敢敲。”", "fade");

  log("门开了一条缝。", "fade");
  log("里面的人抬头。", "fade");
  log("他看见你。", "fade");
    try{ unlockAchievement("作者本人"); }catch(e){}
  log("他把门往回关。", "fade");
  log("“别进来。”", "fade");

  btn("走开", ()=>{
    clearActions();
    log("你后退一步。", "fade");
    log("门关上。", "fade");
    try{ unlockAchievement("别敲了"); }catch(e){}
    save(); main();
  }, "sub");

  btn("道歉离开", ()=>{
    clearActions();
    log("你说：对不起。", "fade");
    log("门关上。", "fade");
    try{ unlockAchievement("别敲了"); }catch(e){}
    save(); main();
  }, "sub");

  btn("拉住门", authorHoldDoor, "primary");
}

function authorHoldDoor(){
  ensureDreamState();
  state.meta = state.meta || {};
  state.meta.author = state.meta.author || {};
  const a = state.meta.author;

  clearActions();

  log("你把门拉住。", "fade");
  try{ unlockAchievement("拉住门"); }catch(e){}
  log("门停住。", "fade");
  log("里面的人压低声音。", "fade");
  log("“你怎么走到这里。”", "fade");
  log("“这段不该被看见。”", "fade");

  if (!a._introDone){
    a._introDone = true;
    log("他深吸一口气。", "fade");
    log("“你先退一步。”", "fade");
    log("你不退。", "fade");
    log("他把门开大一点。", "fade");
    log("他很快看了一眼走廊两头。", "fade");
    log("他又把门关回一半。", "fade");
  }

  btn("你是谁", ()=>{
    clearActions();
    log("你问：你是谁。", "fade");
    log("“写这堆东西的人。”", "fade");
    log("“别盯着我。”", "fade");
    save(); authorHoldDoor();
  }, "sub");

  btn("为什么要写这个", ()=>{
    clearActions();
    log("你问：为什么要写这个。", "fade");
    log("他沉默一会儿。", "fade");
    log("“想写点东西。”", "fade");
    log("“那天很晚。”", "fade");
    log("“心情不稳。”", "fade");
    log("“就写了几句。”", "fade");
    log("“写完没删。”", "fade");
    log("“第二天又写了几句。”", "fade");
    log("“越写越多。”", "fade");
    log("“写得很乱。”", "fade");
    log("“我也懒得改。”", "fade");
    log("“但它就变成一条路。”", "fade");
    log("“你走进来了。”", "fade");
    log("“你还走到了这里。”", "fade");
    log("“别在这里找结论。”", "fade");
    log("“结论在你写下的那句里。”", "fade");
    save(); authorHoldDoor();
  }, "sub");

  btn("我要好处", authorOfferReward, "primary");

  btn("放手离开", ()=>{
    clearActions();
    log("你松开手。", "fade");
    log("门立刻关上。", "fade");
    save(); main();
  }, "sub");
}

function authorOfferReward(){
  ensureDreamState();
  state.meta = state.meta || {};
  state.meta.author = state.meta.author || {};
  const a = state.meta.author;

  clearActions();

  // 拿过就走
  if (a.rewardTaken){
    log("“拿过就走。”", "fade");
    btn("离开", ()=>{
      clearActions();
      log("你走开了。", "fade");
      save(); main();
    }, "primary");
    return;
  }

  log("他叹气。", "fade");
  log("“你想要什么。”", "fade");

  const leaveNow = ()=>{
    clearActions();
    log("你后退一步。", "fade");
    log("门关上。", "fade");
    save(); main();
  };

  btn("钱", ()=>{
    clearActions();
    a.rewardTaken = true;
    const n = 10;
    state.coins = (state.coins||0) + n;
    log("“行。”", "fade");
    log("“拿着。”", "fade");
    log("“别再敲门。”", "fade");
    toast("硬币 +" + n);
    try{ unlockAchievement("作者给了你钱"); }catch(e){}
        try{ unlockAchievement("拿到好处"); }catch(e){}
    save(); leaveNow();
  }, "sub");

  btn("物品", authorGiveOneItem, "primary");

  btn("一句话", ()=>{
    clearActions();
    a.rewardTaken = true;
    log("“我给你一句短的。”", "fade");
    log("“写在日记里。”", "fade");
    log("“别丢。”", "fade");
    log("他递出一张纸。", "fade");
    log("纸上只有一行：", "fade");
    log("“你今天还在。”", "fade");
    try{ unlockAchievement("作者给了你一句话"); }catch(e){}
        try{ unlockAchievement("拿到好处"); }catch(e){}
    save(); leaveNow();
  }, "sub");

  btn("真相", ()=>{
    clearActions();
    log("他沉默。", "fade");
    log("“真相没有统一版本。”", "fade");
    log("“你要的话，我给你一个出口。”", "fade");
    log("“你按下去会以为醒了。”", "fade");
    log("“你要不要试。”", "fade");

    btn("试", ()=>{
      a.rewardTaken = true;
      try{ unlockAchievement("要真相"); }catch(e){}
      try{ unlockAchievement("拿到好处"); }catch(e){}
      save();
      gateEndingLoop();
    }, "primary");

    btn("不试", ()=>{
      clearActions();
      log("你没按。", "fade");
      save(); leaveNow();
    }, "sub");
  }, "sub");

  btn("算了", authorHoldDoor, "sub");
}

function authorGiveOneItem(){
  ensureDreamState();
  state.meta = state.meta || {};
  state.meta.author = state.meta.author || {};
  const a = state.meta.author;

  clearActions();

  if (a.rewardTaken){
    log("“拿过就走。”", "fade");
    btn("离开", ()=>{
      clearActions();
      log("你走开了。", "fade");
      save(); main();
    }, "primary");
    return;
  }

  log("“随便拿一个。”", "fade");
  log("“拿完就走。”", "fade");

  btn("作者签名通行证", ()=>{
    a.rewardTaken = true;
    invAdd("作者签名通行证", 1);
    log("他把一个小袋子放到门口。", "fade");
    log("你捡起来。", "fade");
    log("你拿到：作者签名通行证。", "fade");
    try{ unlockAchievement("作者通行证"); }catch(e){}
    try{ unlockAchievement("拿到好处"); }catch(e){}
    clearActions();
    log("“走。”", "fade");
    save(); main();
  }, "primary");

  btn("算了", authorOfferReward, "sub");
}

/* ====== 隐藏房间：作者 end ====== */


// 随机 NPC 对话（轻量）
const NPC_CHAT_POOL = {
  road: {
    "背灯的獾": ["灯不照路，照想法。", "你走过的地方会把你记住。", "别盯着路牌，盯着风。", "今天的路更像昨天的梦。"],
    "抱地图的羊": ["你听见了吗？不是脚步声。", "别把话说太满，会掉在地上。", "走到拐角，拐角也在动。", "你要去的地方正在靠近。"],
    "收伞的乌鸦": ["雨停了，水没停。", "你身上有盐味。", "别急，路会自己接上。", "夜里路更宽。"]
  },
  water: {
    "捡贝壳的海鸥": ["这不是贝壳，是耳朵。", "别问海从哪来，问它往哪去。", "水把东西还回来的时候，会装作没见过。", "你看，那一圈光不是月亮。"],
    "拎线的鸬鹚": ["网不是用来抓鱼的。", "线头一拉，心就先松。", "别碰结。结会记仇。", "水里偶尔有金属声，你别追。"],
    "抱着空桶的水獭": ["桶里装的是风。", "装满就会沉。", "你要的东西不在水里。", "但你还是会伸手。"]
  },
  market: {
    "卖灯泡的刺猬": ["灯泡里住着一小段夜。", "挑亮一点的，梦会更轻。", "零钱别数，会变。", "你看见的不是我卖的。"],
    "推车的浣熊": ["车轮子会记路。", "别问价，问你舍不舍得。", "今天的硬币有点凉。", "你买的不是东西，是一口气。"],
    "拿纸面具的兔子": ["戴上就能假装不认识自己。", "面具背面是空的。", "别盯太久，会粘上。", "你要不要一张？"]
  },
  diner: {
    "靠窗的猫头鹰": ["窗外不是夜，是一口锅。", "热气能把人拉回来。", "别急着走，汤会凉。", "你从哪儿来都不重要。"],
    "端碗的貂": ["碗要端稳。梦也是。", "热的东西有用。", "别盯着灶火。它会盯回去。", "坐下，慢一点。"],
    "后厨的黄鼠狼": ["刀别乱放，会跑。", "油温刚好就别再问。", "你闻到盐味了吗？", "锅里有答案。"]
  },
  arcade: {
    "投币的猴子": ["再来一次。", "这机器不认脸。", "叮一下就够了。", "你想赢什么？"],
    "抱奖品的松鼠": ["奖品轻得像借来的。", "别抱太紧，会碎。", "你看，灯在抖。", "我没哭，是灰。"],
    "拧螺丝的猫鼬": ["别拍，它会学你。", "硬币凉一点更顺。", "你想听叮声？那就投。", "别问为什么亮。"]
  },
  inn: {
    "值夜的熊": ["你醒着也算睡着。", "门在这里，走不走随你。", "别急着找出口。", "你在梦里。"],
    "没有脸的猫": ["……", "它站着不动。", "它的影子先走了一步。", "你别盯它。"],
    "趴着的狗": ["它呼吸得很慢。", "你听见自己的心跳。", "别吵，它在替你睡。", "你可以放下。"]
  }
};

function hearPasserby(){
  const here = state.here;
  const table = NPC_CHAT_POOL[here] || NPC_CHAT_POOL.road;
  const names = Object.keys(table || {});
  if (!names.length) {
    log("你跟空气说了一句。空气没有回答。", "fade");
    advanceGameMinutes(3);
    save(); main();
    return;
  }
  const who = rand(names);
  const line = rand(table[who]);

  state.meta = state.meta || {};
  // 兼容旧存档：metNPC 可能是数组
  if (Array.isArray(state.meta.metNPC)){
    const obj = {};
    state.meta.metNPC.forEach(n=>obj[n]=true);
    state.meta.metNPC = obj;
  }
  state.meta.metNPC = state.meta.metNPC || {};
  state.meta.metNPC[who] = true;
  try{ markNPCSeen(who); }catch(e){}

  log("你听见"+who+"说：“"+line+"”", "fade");
  advanceGameMinutes(4);
  try{ if (window.addEcho) addEcho(state, { heat: 0.02, fog: 0.01 }); }catch(e){}
  maybeInsertEchoWhisper(0.01);
  save();
  main();
}

// 水边“沿岸走一段”：切换水域质感（让钓鱼地点更有差异）
function shiftWaterProfile(){
  if (uiLocked) return;
  if (state.here !== "water") return;

  const list = (inCh1() && typeof CH1_WATER_PROFILES !== "undefined" && CH1_WATER_PROFILES.length) ? CH1_WATER_PROFILES : WATER_PROFILES;
  if (!list || !list.length) return;

  const curr = currentWaterProfile();
  let idx = list.indexOf(curr);
  if (idx < 0) idx = 0;
  const next = (idx + 1) % list.length;

  state.meta = state.meta || {};
  state.meta.waterProfileOverrideIndex = next;

  log("你沿岸走了一段。", "fade");
  // 只给感觉，不写“你切换到X”
  const feel = list[next] && list[next].feel && list[next].feel.length ? rand(list[next].feel) : "";
  if (feel) log(feel, "fade");
  // 序章：小概率怪一下（水面先眨眼）
  try{
    if (inPrologue()){
      state.flags = state.flags || {};
      if (!state.flags.prologueWaterBlinkSeen && chance(0.06)){
        state.flags.prologueWaterBlinkSeen = true;
        log("水面闪一下。", "fade");
        log("倒影先眨眼。你慢半拍。", "fade");
      }
    }
  }catch(e){}


  advanceGameMinutes(8);
  try{ if (window.addEcho) addEcho(state, { salt: 0.01, fog: 0.01 }); }catch(e){}
  maybeInsertEchoWhisper(0.01);
  save();
  main();
}



function showTaskBoard(){
  ensureTaskBoard();
  const t = state.meta.task;
  const lines = t.items.map((s, idx) => (t.crossed[idx] ? `— ${s}` : `• ${s}`)).join("\n");

  let hint = "";
  try{
    if (typeof window.getGameHint === "function"){
      const h = window.getGameHint();
      if (h && String(h).trim()){
        hint = `\n【提示】\n${h}\n`;
      }
    }
  }catch(e){}

  showEndingScreen({id:"board", title:"证据还在", summary:"你在座位上醒来。口袋里仍有潮湿的纸角。"});
}

function showAchievements(){
  try { if (window.AchievementSystem) window.AchievementSystem.check(state); } catch(e){}
  let newly = null;
  if (chance(0.55)) {
    try { newly = window.AchievementSystem && window.AchievementSystem.revealOne(state); } catch(e){}
  }
  const list = (state.achievements || []).slice().reverse();
  const body = list.length ? list.map(x=>`• ${x}`).join("\n") : "纸页很干净。\n你合上它。";
  const extra = newly ? `\n\n你翻到一页旧痕迹：\n• ${newly}` : "";
  showEndingScreen({id:"stay", title:"留在梦里", summary:"你没有醒来。你让路继续成为梦。"});
  save();
}

let _meterRAF = null;

function fishTierFromPrice(price){
  if (price >= 8) return 3; // expensive
  if (price >= 4) return 2; // mid
  return 1; // cheap
}

function startFishingMeter(onDone, tier=1, stage=1){
  const overlay = document.getElementById("meterOverlay");
  const needle  = document.getElementById("meterNeedle");
  const pullBtn = document.getElementById("meterPullBtn");
  const cancelBtn = document.getElementById("meterCancelBtn");
  const title = document.getElementById("meterTitle");
  const hint = document.getElementById("meterHint");

  // B版：节奏起竿 + 张力收线（按住/松开）
  title.textContent = "线在水里。\n你等着。";
  hint.textContent = "看水面。感觉到了就点一下起竿。";

  overlay.style.display = "flex";

  // --- phase A: 等口信号 ---
  // 信号类型：ripple(短窗口)、bubbles(中)、dip(长)
  const signalTypes = ["ripple","bubbles","dip"];
  const wRipple = (tier===1?0.48:(tier===2?0.34:0.24));
  const wBubbles = (tier===1?0.38:(tier===2?0.44:0.36));
  const wDip = (tier===1?0.14:(tier===2?0.22:0.40));
  function pickSignal(){
    const r = Math.random();
    if (r < wRipple) return "ripple";
    if (r < wRipple + wBubbles) return "bubbles";
    return "dip";
  }

  const signal = pickSignal();
  const signalWait = (signal==="ripple" ? (600+Math.random()*800)
                    : signal==="bubbles" ? (900+Math.random()*1200)
                    : (1200+Math.random()*1700));
  const win = (signal==="ripple" ? (650+Math.random()*200)
             : signal==="bubbles" ? (850+Math.random()*250)
             : (1050+Math.random()*450));

  let phase = "waiting";
  let winStart = 0;
  let winEnd = 0;
  let nowMs = performance.now();
  let _timerSignal = null;
  let _meterTimer = null;

  // 用 needle 做“闪烁提示”：等待时缓慢漂移；窗口期快速跳动
  let t0 = performance.now();
  let current = 0.2 + Math.random()*0.6;
  let driftSpeed = 0.18 + Math.random()*0.10;
  function tick(now){
    const dt = (now - t0)/1000;
    if (phase === "waiting") {
      current = 0.5 + 0.35*Math.sin(dt*driftSpeed*2*Math.PI);
    } else if (phase === "window") {
      current = 0.5 + 0.45*Math.sin(dt*1.8*2*Math.PI);
    } else if (phase === "tension") {
      // 张力阶段：needle 显示张力（0..1）
      // current 由外部更新
    }
    needle.style.left = `${Math.floor(current*1000)/10}%`;
    _meterRAF = requestAnimationFrame(tick);
  }
  _meterRAF = requestAnimationFrame(tick);

  function showSignalLine(){
    if (signal === "ripple") title.textContent = "水面起了细涟。";
    else if (signal === "bubbles") title.textContent = "气泡一串串上来。";
    else title.textContent = "水面像是沉了一下。";
  }

  // 进入窗口
  _timerSignal = setTimeout(()=>{
    showSignalLine();
    hint.textContent = "现在。点一下起竿。";
    phase = "window";
    winStart = performance.now();
    winEnd = winStart + win;
    // 窗口结束后如果没点：判定跑鱼
    setTimeout(()=>{
      if (phase === "window") {
        cleanup();
        onDone(false);
      }
    }, win + 40);
  }, signalWait);

  function cleanup(){
    if (_meterRAF) cancelAnimationFrame(_meterRAF);
    _meterRAF = null;
    if (typeof _meterRAF2 !== "undefined" && _meterRAF2) cancelAnimationFrame(_meterRAF2);
    _meterRAF2 = null;
    pullBtn.onclick = null;
    cancelBtn.onclick = null;
    if (_timerSignal) { clearTimeout(_timerSignal); _timerSignal = null; }
    if (typeof _meterTimer !== "undefined" && _meterTimer) { clearInterval(_meterTimer); _meterTimer = null; }
    overlay.style.display = "none";
  }

  // --- phase B: 起竿 + 张力收线 ---
  pullBtn.onclick = () => {
    const now = performance.now();
    if (phase === "waiting") {
      // 点太早：空杆（不算失败惩罚，按“没挂住”）
      cleanup();
      onDone(false);
      return;
    }
    if (phase === "window") {
      // 是否在窗口内
      if (now < winStart || now > winEnd) { cleanup(); onDone(false); return; }

      // 进入张力阶段
      phase = "tension";
      title.textContent = "线绷住了。";
      hint.textContent = "按住收线，松开放松。别把线拉断。";

      // 用 needle 表示张力，按住上升，松开下降。
      let tension = 0.40;
      let progress = 0.0;

      // === 人类速度：100ms 步进（不要用每帧累加） ===
      const TICK_MS = 100;
      const upStep   = (tier===3?0.030:(tier===2?0.028:0.025));
      const downStep = 0.035;
      const holdProg = (tier===3?0.018:(tier===2?0.016:0.014));
      const relaxProg= 0.004;
      const target   = (tier===3?1.55:(tier===2?1.35:1.20));

      let holding = false;
      let redTicks = 0;
      let timer = null;

      const setHold = (v)=>{ holding = v; };
      pullBtn.onmousedown = () => setHold(true);
      pullBtn.onmouseup = () => setHold(false);
      pullBtn.onmouseleave = () => setHold(false);
      pullBtn.ontouchstart = (e) => { setHold(true); e.preventDefault(); };
      pullBtn.ontouchend = () => setHold(false);
      pullBtn.ontouchcancel = () => setHold(false);

      function stopTimer(){
        if (timer){ clearInterval(timer); timer = null; }
        if (_meterTimer){ clearInterval(_meterTimer); _meterTimer = null; }
      }

      // 每个 tick：更新张力 + 进度
      _meterTimer = timer = setInterval(()=>{
        // 张力
        if (holding) tension += upStep;
        else tension -= downStep;
        // 轻微扰动（更像“活物”，但不会发疯）
        tension += (Math.random()-0.5) * 0.006;
        tension = Math.max(0, Math.min(1, tension));
        current = tension;

        // 进度：越靠近绿区中心越快
        const greenCenter = 0.50;
        const dist = Math.abs(tension - greenCenter);
        const greenFactor = Math.max(0.25, 1.0 - dist*2.0);
        progress += (holding ? holdProg : relaxProg) * greenFactor;

        // 红区：容错（累计 300ms 才断）
        if (tension >= 0.90) redTicks += 1;
        else redTicks = 0;
        if (redTicks >= 3) {
          stopTimer();
          cleanup();
          onDone(false);
          return;
        }

        if (progress >= target) {
          stopTimer();
          cleanup();
          onDone(true);
          return;
        }
      }, TICK_MS);

      return;
    }
  };
  cancelBtn.onclick = () => { cleanup(); onDone(null); };
}









function catLine(){
  const m = state.meta || {};
  const meet = m.catMeet || 0;
  const hungry = state.hunger >= 8;
  const low = state.energy <= 2;
  const t = nowTimeInfo();

  // 酒：厌恶（如果以后你加酒类物品，这里就会生效）
  const hasAlcohol = (state.inv && (state.inv["酒"] || state.inv["啤酒"] || state.inv["白酒"] || state.inv["红酒"]));
  if (hasAlcohol && chance(0.65)) return "别在这儿。";

  // 凝视（极低概率）
  if ((t.seg === "night" || t.seg === "late") && low && chance(0.06)) {
    state.meta.catMeta = true;
    return "你在确认什么？";
  }

  if (hungry && chance(0.10)) return "吃点。";
  if (meet >= 6 && chance(0.18)) return "你今天来得挺勤。";
  if (meet >= 3 && chance(0.14)) return "你不是来卖鱼的。";
  return rand(["……","猫把目光放在水面上。","风有点冷。","水不会跑。"]);
}


function catState(){
  state.meta = state.meta || {}; state.meta.catIrrit = state.meta.catIrrit||0;
  if (state.meta.catSmokingUntil && Date.now() < state.meta.catSmokingUntil) return "smoking";
  if (chance(0.35)) {
    state.meta.catSmokingUntil = Date.now() + 1000*60*5;
    return "smoking";
  }
  return "stall";
}




function openCat(){
  clearActions();
  state.meta = state.meta || {};
  const META = state.meta;
  const CH = _ch();
  const K = (s)=> (s + '_c' + CH);

  const wasMet = !!(state.flags && state.flags.metCat);
  markMetCat();

  state.meta = state.meta || {};
  META[K("catIrrit")] = Number(META[K("catIrrit")]||0);
  META[K("catRel")] = Number(META[K("catRel")]||0);
  META[K("catSmokeTurns")] = Number(META[K("catSmokeTurns")]||0);
  META[K("catMuteTurns")] = Number(META[K("catMuteTurns")]||0);
  META[K("catClosedTurns")] = Number(META[K("catClosedTurns")]||0);
  META[K("catIntroDone")] = !!META[K("catIntroDone")];

  // 轻微降温
  if (META[K("catIrrit")] > 0 && chance(0.22)) META[K("catIrrit")] -= 1;
  if (META[K("catMuteTurns")] > 0) META[K("catMuteTurns")] -= 1;
  if (META[K("catSmokeTurns")] > 0) META[K("catSmokeTurns")] -= 1;

  const irrit = META[K("catIrrit")]||0;
  const lvl = (irrit>=6) ? 3 : (irrit>=4) ? 2 : (irrit>=2) ? 1 : 0;

  const closeEvent = ()=>{
    log(pickNonRepeat("cat_close", [
      "猫把鱼一条条收进箱子。灯没关，光照到空台面。",
      "猫把“买/卖”那张湿纸翻过去，背面空白。",
      "猫掐烟，铁盒盖扣上。猫起身，站到灯后面。",
      "猫把灯罩转开，光落到水面。摊位暗下来。",
      "猫把秤砣收起来。秤盘空着。",
      "猫把袋子叠好塞回台下。台上只剩潮气。",
      "猫坐着不动。你说什么都没有回应。"
    ]), "fade");
  };

  // 怒：直接收摊一段时间
  if (META[K("catClosedTurns")] > 0){
    META[K("catClosedTurns")] -= 1;
    closeEvent();
    save();
    btn("离开", ()=>{ save(); main(); }, "primary");
    return;
  }
  if (lvl>=3){
    META[K("catClosedTurns")] = 2;
    META[K("catMuteTurns")] = Math.max(META[K("catMuteTurns")], 2);
    closeEvent();
    save();
    btn("离开", ()=>{ save(); main(); }, "primary");
    return;
  }

  log(pickNonRepeat("cat_enter2", [
    "摊灯压得很低。台面有潮气。",
    "鱼放在秤上。秤针抖两下停住。",
    "收据纸潮得发软，边角粘在木头上。",
    "烟味很淡。风把烟拉直又扯断。",
    "水声没停。你站近一点，水声也没变大。",
    "灯照到鱼眼，反光一闪就没了。",
    "猫在整理绳子，把结换了个位置。",
    "猫把纸压住，免得被风卷走。",
    "台面干净得过分，只有盐点。",
    "灯罩转过来一点，光落在秤盘上。"
  ]), "fade");

  const renderMenu = ()=>{
    clearActions();

    const mute = (META[K("catMuteTurns")]||0) > 0;

    if (META[K("catSmokeTurns")] > 0){
      btn("看它抽一会儿", catWatchSmoke, "sub");
    }

    btn("买", catShopBuy, "primary");
    btn("卖", catShopSell, "sub");

    // 语气入口：抽烟
    btn(catSmokeMainLabel(), catSmokeMainAction, "sub");

    // 猫更烦时，优先沉默
    btn("问一句", ()=>{
      clearActions();
      const lvl2 = (META[K("catIrrit")]>=6) ? 3 : (META[K("catIrrit")]>=4) ? 2 : (META[K("catIrrit")]>=2) ? 1 : 0;

      if (lvl2>=3){
        log("猫没理你。", "fade");
        btn("回去", openCat, "sub");
        return;
      }

      const sayOrSilent = (a0, a1)=>{
        if (lvl2===0){
          log(`【猫】“${a0}”`, "fade"); return;
        }
        if (lvl2===1){
          log(`【猫】“${a1}”`, "fade"); return;
        }
        log("。。。。", "fade");
      };

      log("你想问一句。", "fade");
      btn("你认识盐摊那边吗", ()=>{
        clearActions();
        sayOrSilent("海鸥嘴欠。", "别学它。");
        btn("回去", openCat, "sub");
      }, "sub");
      btn("你认识修网那位吗", ()=>{
        clearActions();
        sayOrSilent("鹭手稳。", "少碰结。");
        btn("回去", openCat, "sub");
      }, "sub");
      btn("路上那只鹿", ()=>{
        clearActions();
        sayOrSilent("它爱站着。", "它不卖东西。");
        btn("回去", openCat, "sub");
      }, "sub");
      btn("我怎么去海边", ()=>{
        clearActions();
        // 反复问路更容易烦
        META[K("catIrrit")] = Number(META[K("catIrrit")]||0) + 1;
        const lvl3 = (META[K("catIrrit")]>=6) ? 3 : (META[K("catIrrit")]>=4) ? 2 : (META[K("catIrrit")]>=2) ? 1 : 0;
        if (lvl3===0){
          log("【猫】“一直走。”", "fade");
        } else if (lvl3===1){
          log("【猫】“走慢点。”", "fade");
        } else if (lvl3===2){
          log("。。。。", "fade");
        } else {
          log("猫没理你。", "fade");
        }
        btn("回去", openCat, "sub");
      }, "sub");
      btn("你为什么不爱说话", ()=>{
        clearActions();
        // 反复问更容易烦
        META[K("catIrrit")] = Number(META[K("catIrrit")]||0) + 1;
        const lvl3 = (META[K("catIrrit")]>=6) ? 3 : (META[K("catIrrit")]>=4) ? 2 : (META[K("catIrrit")]>=2) ? 1 : 0;
        if (lvl3===0){
          log("【猫】“省事。”", "fade");
        } else if (lvl3===1){
          log("【猫】“你别问了。”", "fade");
        } else {
          log("。。。。", "fade");
        }
        btn("回去", openCat, "sub");
      }, "sub");
      btn("算了", openCat, "sub");
    }, "sub");

    btn("炫耀鱼", ()=>fishBoastTo("cat", openCat), "ghost");

    if (!mute){
      btn("骚扰一下", catHarass, "ghost");
    }

    if (META[K("catRel")] >= 3){
      btn("更多", openCatMore, "sub");
    } else {
      btn("更多（还不熟）", ()=>{
        clearActions();
        log("猫没搭理。", "fade");
        btn("回去", openCat, "sub");
      }, "sub");
    }

    btn("走开", ()=>{ save(); main(); }, "sub");
  };

  // 初见互动：插入一次
  if (!wasMet && !META[K("catIntroDone")]){
    clearActions();
    log("猫把一张湿纸推到你面前。", "fade");
    log("纸上只有两格空白：买 / 卖", "fade");
    log("（猫不抬头。）", "fade");

    addToneChoices({
      soft:{ line:"我先看看。", run:()=>{
        logPlayerTone("soft", "我先看看。");
        log("猫把灯罩转开一点。", "fade");
        META[K("catIntroDone")] = true;
        save();
        renderMenu();
      }},
      tease:{ line:"你这摊专宰迷路的人吧？", run:()=>{
        logPlayerTone("tease", "你这摊专宰迷路的人吧？");
        log("猫停两秒。烟灰弹进铁盒。", "fade");
        log("【猫】“不做生意也饿不死。”", "fade");
        META[K("catIntroDone")] = true;
        save();
        renderMenu();
      }},
      silent:{ line:"。。。。", run:()=>{
        logPlayerTone("silent", "。。。。");
        log("猫把收据压回台下。", "fade");
        META[K("catIntroDone")] = true;
        save();
        renderMenu();
      }}
    });
    return;
  }

  // 如果太烦：少话
  if (lvl>=2 || (META[K("catMuteTurns")]||0)>0){
    log("猫没看你。", "fade");
  }

  renderMenu();
}






function listSellables(){
  const items = [];
  (state.inv||[]).forEach((it,i)=>{
    if (it.type==="fish" || it.type==="smoke"){
      items.push({i, it});
    }
  });
  return items;
}
function listFishInBag(){

  // state.inv 里，除了面包/杂物，能卖的按价格表识别
  const res = [];
  if (!state.inv) return res;
  for (const k in state.inv){
    if (!state.inv[k]) continue;
    if (k === "面包") continue;
    if (FISH_PRICE[k] != null) res.push(k);
  }
  return res;
}

function catSellFish(){
  const fishes = listFishInBag();
  if (!fishes.length) { log("……", "fade"); main(); return; }
  const name = fishes[randInt(0, fishes.length-1)];
  state.inv[name] -= 1;
  if (state.inv[name] <= 0) delete state.inv[name];
  const p = fishPrice(name);
  state.coins += p;
  state.meta.catSold = (state.meta.catSold || 0) + 1;
  log("你把鱼放下。猫看了一眼，把它收走。", "fade");
  save(); main();
}

function catGoods(){
  const goods = [];
  goods.push({name:"热饮", price:2, act:()=>{ state.energy = Math.min(MAX_ENERGY, state.energy + 2); state.hunger = Math.max(0, state.hunger - 1);} });
  if (chance(0.7)) goods.push({name:"线", price:3, act:()=>{ state.meta.lineBoost = (state.meta.lineBoost||0)+1; }});
  if (chance(0.6)) goods.push({name:"饵", price:2, act:()=>{ state.meta.baitBoost = (state.meta.baitBoost||0)+1; }});

  clearActions();
  goods.forEach(g=>{
    btn(`• ${g.name} ${g.price}`, ()=>{
      if ((state.coins||0) < g.price){ log("猫没抬眼。", "fade"); main(); return; }
      state.coins -= g.price;
      g.act();
      log(rand(["猫把东西推到你这边。","东西落在你手边。","猫把包装摆正。"]), "fade");
      save(); main();
    }, "sub");
  });
  btn("算了", main, "sub");
}



function maybeDeer(){
  state.meta = state.meta || {}; state.meta.catIrrit = state.meta.catIrrit||0;
  // 只在路上“走着走着”遇见
  if (state.here !== "road") return;
  const cd = state.meta.deerCD || 0;
  if (cd > 0) { state.meta.deerCD = cd - 1; return; }
  if (chance(0.12)) {
    state.meta.deerHere = true;
    state.meta.deerCD = 2; // 小冷却：别刷
  }
}

function inCh1(){ return !!(state.meta && state.meta.chapter===1); }

function maybeSaltMaker(){
  if (!inCh1()) return;
  if (state.here !== "market") return;
  state.meta = state.meta || {};
  const cd = state.meta.saltCD || 0;
  if (cd > 0) { state.meta.saltCD = cd - 1; return; }
  if (chance(0.18)) {
    state.meta.saltHere = true;
    state.meta.saltCD = 2;
    state.meta.metSalt = true;
  }
}

function maybeNetMender(){
  if (!inCh1()) return;
  if (state.here !== "water") return;
  state.meta = state.meta || {};
  const cd = state.meta.netCD || 0;
  if (cd > 0) { state.meta.netCD = cd - 1; return; }
  if (chance(0.16)) {
    state.meta.netHere = true;
    state.meta.netCD = 2;
    state.meta.metNet = true;
  }
}

function openSaltMaker(){
  clearActions();
  state.meta = state.meta || {};
  state.meta.saltMeet = (state.meta.saltMeet||0) + 1;
  const first = (state.meta.saltMeet===1);
  const introDone = !!state.meta.saltIntroDone;

  const npc = "海鸥";

  const buyOne = (name)=>{
    const it = ITEM_DB.find(x=>x && x.name===name);
    if (!it || !(it.buy>0)) { log("它没摆这个。","fade"); return false; }
    if ((state.coins||0) < it.buy){ log("你摸了摸口袋：还不太够。","fade"); return false; }
    state.coins -= it.buy;
    invAdd(name, 1);
    state.stats.shop++;
    log(`你买了一点${name}。${it.note||""}`, "fade");
    return true;
  };

  const giveReceipt = ()=>{
    state.meta = state.meta || {};
    const key = dayKey() + "_saltReceipt";
    if (state.meta[key]){
      log(`【${npc}】“回执今天给过了。”`, "fade");
      return false;
    }
    state.meta[key] = true;

    log(rand([
      "海鸥从最上面抽出一张，重重按在你这边。",
      "海鸥把一张回执推过来。纸很潮，边角发软。",
      "海鸥叼起一张回执，放下时纸角粘了一下。"
    ]), "fade");
    log(rand([
      "回执背面是空白。",
      "回执上只有一行很淡的印：别急。",
      "回执被折过一次，折痕很直。"
    ]), "fade");

    invAdd("回执", 1);
    toast("获得：回执");
    state.flags = state.flags || {};
    state.flags.marketReceiptDoorOnce = true;
    state.dirs = state.dirs || {};
    state.dirs.arcade = true;

    log(`【${npc}】“签收。”`, "fade");
    return true;
  };

  const renderMenu = ()=>{
    clearActions();

    // 进场一行（海鸥说话池）
    log(pickNonRepeat("salt_idle", [
      "别舔。越舔越渴。",
      "盐是路。路也会渴。",
      "你来过。",
      "你没来过。",
      "要不要回执？不给也行，你反正记不住。",
      "海边？海边也卖盐。",
      "你口袋里有潮气。",
      "别问目的地。目的地会跑。",
      "你脸色像没盖章。",
      "签了就算你的。没签也算你的。",
      "今天风大，盐会飞。",
      "你说话挺甜的，不用盐。",
      "你别笑，笑也要收费。",
      "想换点咸的？你先把眼泪掏出来。",
      "拿走吧。别再回来……算了，你会回来的。"
    ]), "fade");

    btn("买盐：潮湿票根（6）", ()=>{ clearActions(); buyOne("潮湿票根"); state.meta.saltHere = false; save(); main(); }, "primary");
    btn("买盐：旧盐糖（2）", ()=>{ clearActions(); buyOne("旧盐糖"); state.meta.saltHere = false; save(); main(); }, "sub");

    btn("闻一口", ()=>{
      clearActions();
      log(pickNonRepeat("salt_smell", [
        "盐的味道很直，没有拐弯。",
        "你闻到的不是海，是‘回去’这个念头。",
        "瓶口的盐霜绕了一圈白线，提醒你：别太湿。",
        "你忽然想起：口渴不等于想喝水。",
        "海鸥抖了抖翅，盐霜掉了一点。"
      ]), "fade");
      state.meta.saltHere = false;
      save(); main();
    }, "sub");

    btn("要回执", ()=>{
      clearActions();
      log("你指了指台面那叠潮湿的纸。", "fade");
      giveReceipt();
      state.meta.saltHere = false;
      save(); main();
    }, "sub");

    btn("问一句", ()=>{
      clearActions();
      log("【海鸥】“嗯？”", "fade");

      const backToTopics = ()=>{
        clearActions();
        log("你想问一句。", "fade");
        btn("你这摊在卖什么", ()=>askTopic("goods"), "sub");
        btn("你知道我为什么会到这儿吗", ()=>askTopic("whyhere"), "sub");
        btn("怎么去海边", ()=>askTopic("sea"), "sub");
        btn("你认识水边摊那只猫吗", ()=>askTopic("cat"), "sub");
        btn("算了", renderMenu, "sub");
      };

      const finish = ()=>{
        state.meta.saltHere = false;
        save(); main();
      };

      const askTopic = (id)=>{
        clearActions();

        const topic = {
          goods:{
            head:"盐。回执。还有你那点不肯承认的海味。",
            soft:{ line:"海味也能卖吗？", reply:"能。卖给渴的人。"},
            tease:{ line:"那你顺便卖个良心？", reply:"良心不防潮，早烂了。"},
            silent:{ line:"……", reply:"", action:()=>{ giveReceipt(); } }
          },
          whyhere:{
            head:"偏航。或者你自己拐弯了。",
            soft:{ line:"那我怎么回去？", reply:"回去？先学会不问。"},
            tease:{ line:"你这回答跟凭据一样没用。", reply:"你这嘴跟门口一样找不到。"},
            silent:{ line:"……", reply:"", action:()=>{
              log("海鸥盯着你看两秒。", "fade");
              log("啪。它盖了一下章。", "fade");
            } }
          },
          sea:{
            head:"你一直在去。只是你不承认。",
            soft:{ line:"那我该往哪走？", reply:"往更渴的方向。"},
            tease:{ line:"我现在就挺渴的，给我开条近路。", reply:"近路要签收。"},
            silent:{ line:"……", reply:"", action:()=>{
              invAdd("盐", 1);
              toast("获得：盐");
            } }
          },
          cat:{
            head:"认识。那只不爱说话的。",
            soft:{ line:"它为什么不说？", reply:"说了也没人信。"},
            tease:{ line:"它是不是嫌我烦？", reply:"你不烦谁烦。"},
            silent:{ line:"……", reply:"", action:()=>{
              log("海鸥耸了耸肩。", "fade");
            } }
          }
        }[id];

        if (!topic){ backToTopics(); return; }

        log(`【海鸥】“${topic.head}”`, "fade");

        addToneChoices({
          soft:{ line: topic.soft.line, run:()=>{
            logPlayerTone("soft", topic.soft.line);
            log(`【海鸥】“${topic.soft.reply}”`, "fade");
            finish();
          }},
          tease:{ line: topic.tease.line, run:()=>{
            logPlayerTone("tease", topic.tease.line);
            log(`【海鸥】“${topic.tease.reply}”`, "fade");
            finish();
          }},
          silent:{ line: topic.silent.line, run:()=>{
            logPlayerTone("silent", topic.silent.line);
            if (topic.silent.action) topic.silent.action();
            if (topic.silent.reply) log(`【海鸥】“${topic.silent.reply}”`, "fade");
            finish();
          }}
        }, backToTopics, "换个问题");
      };

      backToTopics();
    }, "sub");

    btn("炫耀鱼", ()=>{
      fishBoastTo("salt", ()=>{
        state.meta.saltHere = false;
        save(); main();
      });
    }, "ghost");

    btn("走开", ()=>{
      state.meta.saltHere = false;
      save(); main();
    }, "sub");
  };

  if (first && !introDone){
    clearActions();
    log("盐瓶排得很直。白霜压在瓶口。", "fade");
    log("海鸥站在瓶口边，盯着你像盯一张没盖章的票。", "fade");
    log("【海鸥】“尝？买？还是光闻？”", "fade");

    addToneChoices({
      soft:{ line:"我就闻闻。", run:()=>{
        logPlayerTone("soft", "我就闻闻。");
        log("【海鸥】“闻不算买。别贴太近。”", "fade");
        state.meta.saltIntroDone = true;
        save();
        renderMenu();
      }},
      tease:{ line:"你这盐从谁汗里刮的？闻着像人味。", run:()=>{
        logPlayerTone("tease", "你这盐从谁汗里刮的？闻着像人味。");
        log("【海鸥】“你汗不够咸。得加钱。”", "fade");
        state.meta.saltIntroDone = true;
        save();
        renderMenu();
      }},
      silent:{ line:"……", run:()=>{
        logPlayerTone("silent", "……");
        log("海鸥把一张湿纸“啪”地按在台上。", "fade");
        log("【海鸥】“签收。”", "fade");
        state.meta.saltIntroDone = true;
        save();
        renderMenu();
      }}
    });
    return;
  }

  renderMenu();
}


function openNetMender(){
  clearActions();
  state.meta = state.meta || {};
  const META = state.meta;
  const CH = _ch();
  const K = (s)=> (s + '_c' + CH);
  state.meta = state.meta || {};
  META[K("netMeet")] = (META[K("netMeet")]||0) + 1;
  const first = (META[K("netMeet")]===1);
  const introDone = !!META[K("netIntroDone")];
  const npc = "鹭" + "·" + ((window.PLACE_DISPLAY_NAME && PLACE_DISPLAY_NAME[state.here]) ? PLACE_DISPLAY_NAME[state.here] : ("第"+CH+"章"));

  const giveKnotTicket = (silent)=>{
    state.meta = state.meta || {};
    const key = dayKey() + "_netKnotTicket";
    if (state.meta[key]){
      if (!silent){
        log("【鹭】“今天够了。”", "fade");
      }
      return false;
    }
    state.meta[key] = true;

    log(silent ? "它没抬头，把一枚小结扣推到你手边。" : "【鹭】“别碰结。”", "fade");
    log("结扣很小，很紧。", "fade");

    invAdd("结", 1);
    toast("获得：结");

    state.flags = state.flags || {};
    state.flags.waterKnotDoorOnce = true;

    state.dirs = state.dirs || {};
    state.dirs.market = true;

    try{ if (window.addEcho) addEcho(state, { fog: 0.06 }); }catch(e){}
    return true;
  };

  const renderMenu = ()=>{
    clearActions();

    log(pickNonRepeat("net_idle", [
      "线要湿一点才听话。",
      "结打得好，路才不会漏。",
      "别急。急会松。",
      "你今天更轻。",
      "轻的人容易走偏。",
      "网修得好，人还是会掉。",
      "你手上有盐。",
      "别摸水。水会记住。",
      "你想去海边？",
      "海边也会漏。",
      "你说话太快了，线追不上。",
      "你想把自己绑住吗？",
      "别盯着我喙看。",
      "叮声会把结震松。",
      "你不说话的时候，比较像真的。"
    ]), "fade");

    btn("看它修", ()=>{
      clearActions();
      log(pickNonRepeat("net_watch2", [
        "线从破口穿过去，又回来。",
        "它手指很稳。你呼吸慢了一点。",
        "结扣收紧，声音很轻。",
        "它没看你，但你知道它知道你在。",
        "你站久了，脚底也学会了别急。"
      ]), "fade");
      applySanity(+1, []);
      META[K("netHere")] = false;
      save(); main();
    }, "sub");

    btn("递：旧网片 / 线头", ()=>{
      clearActions();
      const hasNet = invCount("旧网片")>0;
      const hasLine = invCount("线头")>0;
      if (!hasNet && !hasLine){
        log("你翻了翻口袋：没有合适的东西。", "fade");
        btn("回去", openNetMender, "sub");
        return;
      }
      const gave = hasNet ? "旧网片" : "线头";
      invDec(gave, 1);

      const giftPool = (gave==="旧网片")
        ? ["细线轴","铁皮火柴盒","干净布片","小钩针"]
        : ["细线轴","干净布片","磨平的石子","旧别针"];
      const gift = pickNonRepeat("net_gift_"+gave, giftPool);
      invAdd(gift, 1);

      log(pickNonRepeat("net_take_"+gave, [
        "它接过去，没有多说。",
        "它用指甲把线头压平，把毛刺藏起来。",
        "它点了点头：会记得。"
      ]), "fade");
      log(`你手里多了一样：${gift}。`, "fade");
      META[K("netHere")] = false;
      save(); main();
    }, "sub");

    // 背包加固（不改原逻辑）
    btn("让它帮我把背带打个结", ()=>{
      clearActions();
      state.meta = state.meta || {};
      META[K("journey")] = META[K("journey")] || { km:0, steps:0, shoe:0, packBoost:0, milestones:{}, weatherKey:"clear", weatherUntil:0, weatherChangedAt:-1, weatherAnnouncedAt:-1 };
      const j = META[K("journey")];
      j.packBoost = Number(j.packBoost||0);

      if (j.packBoost >= 6){
        log("【鹭】“够稳了。”", "fade");
        META[K("netHere")] = false;
        save(); main();
        return;
      }
      const hasLine = invCount("线头")>0;
      const hasNet = invCount("旧网片")>0;
      if (!hasLine && !hasNet){
        log("【鹭】“先拿点线。”", "fade");
        btn("回去", openNetMender, "sub");
        return;
      }
      const used = hasLine ? "线头" : "旧网片";
      invDec(used, 1);
      j.packBoost = Math.min(8, j.packBoost + 2);

      log(pickNonRepeat("net_pack2", [
        "它把线绕了一圈，又绕一圈，最后收紧。",
        "它在背带上打了一个小结。结不大，却很稳。",
        "它把结压平。多余的线头被藏起来。"
      ]), "fade");
      log("背包的重量好像被分走了一点。", "fade");
      META[K("netHere")] = false;
      save(); main();
    }, "sub");

    btn("让它帮我系一个结", ()=>{
      clearActions();
      giveKnotTicket(false);
      META[K("netHere")] = false;
      save(); main();
    }, "sub");

    btn("问一句", ()=>{
      clearActions();
      log("【鹭】“说。”", "fade");

      const backToTopics = ()=>{
        clearActions();
        log("你想问一句。", "fade");
        btn("你在修什么", ()=>askTopic("fix"), "sub");
        btn("为什么这里的路会变", ()=>askTopic("change"), "sub");
        btn("你认识水边摊那只猫吗", ()=>askTopic("cat"), "sub");
        btn("算了", renderMenu, "sub");
      };

      const finish = ()=>{
        META[K("netHere")] = false;
        save(); main();
      };

      const askTopic = (id)=>{
        clearActions();

        const topic = {
          fix:{
            head:"修网。修漏。修你。",
            soft:{ line:"我哪儿漏了？", reply:"你脚底下。"},
            tease:{ line:"你修修我脑子行吗？", reply:"脑子不归我管，归风管。"},
            silent:{ line:"……", action:()=>{ giveKnotTicket(true); } }
          },
          change:{
            head:"结不一样，网就不一样。路也是。",
            soft:{ line:"那我怎么走才不会走偏？", reply:"走慢点。"},
            tease:{ line:"走慢点我就能赶上飞机吗？", reply:"你赶不上。你在飞机里。"},
            silent:{ line:"……", action:()=>{
              log("它轻轻拉了一下线。", "fade");
              state.flags = state.flags || {};
              state.flags.waterKnotDoorOnce = true;
              state.dirs = state.dirs || {};
              state.dirs.market = true;
            } }
          },
          cat:{
            head:"认识。它不爱说。",
            soft:{ line:"它为什么不说？", reply:"说了也像风。"},
            tease:{ line:"它是不是装酷？", reply:"它没装。你在装。"},
            silent:{ line:"……", action:()=>{
              log("它没接话。", "fade");
            } }
          }
        }[id];

        if (!topic){ backToTopics(); return; }

        log(`【鹭】“${topic.head}”`, "fade");

        addToneChoices({
          soft:{ line: topic.soft.line, run:()=>{
            logPlayerTone("soft", topic.soft.line);
            log(`【鹭】“${topic.soft.reply}”`, "fade");
            finish();
          }},
          tease:{ line: topic.tease.line, run:()=>{
            logPlayerTone("tease", topic.tease.line);
            log(`【鹭】“${topic.tease.reply}”`, "fade");
            finish();
          }},
          silent:{ line: topic.silent.line, run:()=>{
            logPlayerTone("silent", topic.silent.line);
            if (topic.silent.action) topic.silent.action();
            finish();
          }}
        }, backToTopics, "换个问题");
      };

      backToTopics();
    }, "sub");

    btn("炫耀鱼", ()=>{
      fishBoastTo("net", ()=>{
        META[K("netHere")] = false;
        save(); main();
      });
    }, "ghost");

    btn("走开", ()=>{
      META[K("netHere")] = false;
      save(); main();
    }, "sub");
  };

  // 初见：插入一次
  if (first && !introDone){
    clearActions();
    log("鹭坐在堤边。线从它喙边过去。", "fade");
    log("它不抬头，先说一句。", "fade");
    log("【鹭】“别碰结。”", "fade");

    addToneChoices({
      soft:{ line:"我不碰，我就看。", run:()=>{
        logPlayerTone("soft", "我不碰，我就看。");
        log("【鹭】“看久了会变慢。”", "fade");
        META[K("netIntroDone")] = true;
        save();
        renderMenu();
      }},
      tease:{ line:"你这网修得像我人生，越修越偏。", run:()=>{
        logPlayerTone("tease", "你这网修得像我人生，越修越偏。");
        log("【鹭】“你人生不是偏，是结太多。”", "fade");
        META[K("netIntroDone")] = true;
        save();
        renderMenu();
      }},
      silent:{ line:"……", run:()=>{
        logPlayerTone("silent", "……");
        giveKnotTicket(true);
        META[K("netIntroDone")] = true;
        save();
        renderMenu();
      }}
    });
    return;
  }

  // 进场旁白（短）
  log(pickNonRepeat("net_enter2", [
    "堤边湿。线头也湿。",
    "水声没停。网孔在收紧。",
    "它把破口一点点收回去。"
  ]), "fade");

  renderMenu();
}



function deerLine(){
  return pickNonRepeat("deer_idle2", [
    "别回头。",
    "你今天更轻。",
    "风像廊桥。",
    "路标在跳。",
    "你听见了吗？",
    "叮声会把人带走。",
    "你嘴里有盐味。",
    "你走得像在找座位。",
    "停一下。",
    "你不是迷路，是改航。",
    "海不一定出现。",
    "你看见自己了吗？",
    "你说话太满了。",
    "你沉默的时候更像真的。",
    "再走两步就变了。"
  ]);
}


function greetDeer(){
  clearActions();
  markMetDeer();
  state.meta = state.meta || {};
  const first = !state.meta.deerIntroDone;

  if (first){
    log("鹿站在路边。", "fade");
    log("风从它身边绕过去。", "fade");
    log("【鹿】“你走得太急了。”", "fade");

    addToneChoices({
      soft:{ line:"我怕错过什么。", run:()=>{
        logPlayerTone("soft", "我怕错过什么。");
        log("【鹿】“路不会跑掉。”", "fade");
        state.meta.deerIntroDone = true;
        state.meta.deerSeen = (state.meta.deerSeen||0)+1;
        state.meta.deerLastSeen = new Date().toLocaleString();
        state.meta.deerHere = false;
        applyStateEvent(0, +1);
        save(); main();
      }},
      tease:{ line:"你站这儿干嘛？当导航？还是当装饰？", run:()=>{
        logPlayerTone("tease", "你站这儿干嘛？当导航？还是当装饰？");
        log("【鹿】“你更像装饰。”", "fade");
        state.meta.deerIntroDone = true;
        state.meta.deerSeen = (state.meta.deerSeen||0)+1;
        state.meta.deerLastSeen = new Date().toLocaleString();
        state.meta.deerHere = false;
        applyStateEvent(0, +1);
        save(); main();
      }},
      silent:{ line:"……", run:()=>{
        logPlayerTone("silent", "……");
        log("鹿看你一下，像确认你还在不在。", "fade");
        log("【鹿】“你不太在这儿。”", "fade");
        state.meta.deerIntroDone = true;
        state.meta.deerSeen = (state.meta.deerSeen||0)+1;
        state.meta.deerLastSeen = new Date().toLocaleString();
        state.meta.deerHere = false;
        applyStateEvent(0, +1);
        save(); main();
      }}
    });
    return;
  }

  log("【鹿】“"+deerLine()+"”", "fade");
  log("[note]鹿已经不在原地了。[/note]", "fade");

  state.meta.deerSeen = (state.meta.deerSeen||0)+1;
  state.meta.deerLastSeen = new Date().toLocaleString();
  state.meta.deerHere = false;
  applyStateEvent(0, +1);
  save();
  main();
}




function applyStateEvent(dH=0, dE=0){
  state.hunger = Math.max(0, Math.min(10, state.hunger + dH));
  state.energy = Math.max(0, Math.min(10, state.energy + dE));
}

function approachWaterside(){
  clearActions();
  // low probability trigger
  if (!state.flags) state.flags = {};
  if (!state.flags.unknownWaterside && chance(0.07)){
    state.flags.unknownWaterside = true;

    log("那里好像有什么。","fade");
    log("[weird]你看不清。[/weird]","fade");
    log("[meta]你靠得**太近**了。[/meta]","fade");
    log("视野突然低了一点。","fade");
    log("你没站稳。","fade");
    log("有什么东西拉了你一下。","fade");

    log("……","fade");

    log("你醒来的时候，坐在水边。","fade");
    log("猫站在旁边。","fade");
    log("他在抽烟。","fade");
    log("“坐好。”","fade");

    // force cat smoking state
    state.meta = state.meta || {};
    state.meta.catSmokingUntil = Date.now() + 1000*60*10;

    // achievement
    unlockAchievement("你坐了一会儿");

    save();
    btn("站一会儿", ()=>{ applyStateEvent(0,+1); main(); });
    btn("走开", main, "sub");
    return;
  }

  // normal approach
  log("水面晃了一下。","fade");
  btn("返回", main, "sub");
}

// ====== 开头前情提要（只在本次刷新显示一次，不写入存档） ======
function maybeShowRecapOnce(){
  try{
    if (sessionStorage.getItem("v15_recap_seen")==="1") return;
    sessionStorage.setItem("v15_recap_seen","1");
  }catch(e){}
  const ch = _ch();
  const hereName = (window.PLACE_DISPLAY_NAME && PLACE_DISPLAY_NAME[state.here]) ? PLACE_DISPLAY_NAME[state.here] : (state.here||"");
  const inDream = !!(state.flags && state.flags.inDream);
  const lines = [];
  lines.push("【前情提要】");
  if (inDream){
    lines.push("你醒着，却又像还在梦里。");
  }else{
    lines.push("你一路走到这里，没把答案带在身上。");
  }
  if (hereName) lines.push(`当前位置：${hereName}`);
  lines.push(`进度：第 ${ch} 章`);
  lines.push("你可以继续走，也可以先停一下。");
  log(lines.join("\n"), "meta");
}



// ====== 章节过门（进入新章时弹一次，不写教程，给一点收束） ======

// 章末回收句：进入新章时，先把上一章“收一下口气”（更像完整作品的章节感）
const CHAPTER_END_PIN = {
  0: ["你把第一口气留在路上。"],
  1: ["冷意爬上来。你没有回头。"],
  2: ["灯火沉下去，像被谁轻轻按住。"],
  3: ["水声绕了一圈，又回到你背后。"],
  4: ["有些话变得锋利。你把它们吞回去。"],
  5: ["疼痛确认你还在。然后它放开一点。"],
  6: ["你听见重复。你学会不去解释。"],
};

const CHAPTER_GATE = {
  1: { title:"第一章", lines:[
    "你顺着风走了一段。",
    "身后的声音被吹薄了。",
  ]},
  2: { title:"第二章", lines:[
    "雾把灯火推远了。",
    "你听见自己慢半拍。",
  ]},
  3: { title:"第三章", lines:[
    "水声绕回你的背后。",
    "熟悉的节拍，总差一格。",
  ]},
  4: { title:"第四章", lines:[
    "灯光变得锋利。",
    "铁声在墙里敲你的名字。",
  ]},
  5: { title:"第五章", lines:[
    "冷得发痛——痛让你确定。",
    "人群有了重量，把你往前推。",
  ]},
  6: { title:"第六章", lines:[
    "一切像旧录音在重播。",
    "你以为要醒，却只是换了个梦。",
  ]},
  7: { title:"第七章", lines:[
    "声音被收好，只留给你一口气。",
    "节拍终于对上了——你可以走出去。",
  ]},
};

function maybeShowChapterGate(){
  try{
    if (!state) return false;
    if (state.flags && state.flags.inDream) return false; // 梦里不打断
    state.meta = state.meta || {};
    const ch = _chNum();
    // 首次启动：只登记，不弹
    if (typeof state.meta._chapterGateSeen !== "number"){
      state.meta._chapterGateSeen = ch;
      recapMarkChapter(ch);
      return false;
    }
    if (state.meta._chapterGateSeen === ch) return false;
    const prev = state.meta._chapterGateSeen;
    state.meta._chapterGateSeen = ch;

    // 记录回顾
    recapMarkChapter(ch);
    recapPush(`进入第${ch}章`);
    try{ save(); }catch(e){}

    const def = CHAPTER_GATE[ch];
    if (!def) return false;

    const pins = (typeof CHAPTER_END_PIN==="object" && CHAPTER_END_PIN) ? CHAPTER_END_PIN[prev] : null;
    const pinHtml = (Array.isArray(pins) && pins.length)
      ? `<div class="small" style="margin:6px 0 10px; opacity:.85;">${pins.map(p=>escapeHtml(p)).join("<br>")}</div>`
      : "";

    const lines = (def.lines || []).map(s=>`<p class="small" style="margin:8px 0 0; opacity:.92;">${escapeHtml(s)}</p>`).join("");
    const html = `
      <div class="drawerTitle">${escapeHtml(def.title)}</div>
      ${pinHtml}
      ${lines}
      <div class="row" style="margin-top:16px; gap:10px; flex-wrap:wrap;">
        <button class="btn primary" onclick="closeDrawer();main();">继续</button>
      </div>
    `;
    openDrawer(html);
    return true;
  }catch(e){
    console.warn(e);
    return false;
  }
}

function main() {

  clearActions();
  maybeShowRecapOnce();
  // 兼容旧存档：旧版本把 inn 当“梦中中心”。新版本 inn 也可能是清醒的安全屋。
  // 规则：如果你在 inn，且从未触发过安全屋到达提示(safehouseVisited)，就按旧逻辑当作梦。
  ensureDreamState();
  if (state.here === "inn" && !(state.flags && state.flags.inDream) && !(state.flags && state.flags.safehouseVisited)) {
    state.flags.inDream = true;
    state.flags.beforeDreamHere = state.flags.beforeDreamHere || "road";
  }
  if (maybeShowChapterGate()) return;
  maybeShowPrologueArrivalIntro();
  maybeShowChapter1ArrivalIntro();
  maybeShowChapter2ArrivalIntro();
  maybeShowChapter3ArrivalIntro();
  maybeShowChapter4ArrivalIntro();
  maybeShowChapter5ArrivalIntro();
  maybeShowChapter6ArrivalIntro();
  maybeShowChapter7ArrivalIntro();
  maybeShowPrologueReadyHint();
  if (locationActions[state.here]) locationActions[state.here]();

  // 隐藏出口（解锁后出现不同的“走法”）
  if (typeof renderHiddenExitButtons === "function") renderHiddenExitButtons();

  // 观察：看 / 听（梦里可“摸”）
  if (typeof observe === "function") {
    btn("看看", () => observe("look"), "sub");
    btn("听听", () => observe("listen"), "sub");
    if (state.flags && state.flags.inDream) btn("摸摸", () => observe("touch"), "sub");
  }

  // NPC：一句话
  if (typeof hearPasserby === "function") btn("听路人一句", hearPasserby, "sub");
  if (state.here === "road") {
    btn("找地方扎营", campRestMenu, "sub");
    if (state.meta && state.meta.deerHere) {
      btn("打个招呼", greetDeer, "sub");
      btn("停一下", deerPause, "sub");
      btn("同走一段", deerWalkTogether, "sub");
      btn("问一句", deerAskMenu, "sub");
      btn("炫耀鱼", deerBoastFish, "ghost");
      btn("递点吃的", deerOfferFood, "sub");
    }
  }
  if (state.here === "water") {
    btn("去水边摊", openCat, "sub");
    btn("坐在水边", watersideRest, "sub");
    btn("靠近水边", approachWaterside);
    if (inCh1() && state.meta && state.meta.netHere) btn("看一眼修网鹭", openNetMender, "sub");
  }
  btn("站一会儿", standStill, "sub");
  btn("翻随身", useItemMenu, "sub");
  if (state.meta && state.meta.chapter===1) btn("传送回序章", breathBackToPrologue, "sub");
  if (state.here !== "road") btn("回到路上", () => go("road"), "sub");
  updateStatus();
  updateLocations();
  
  btn("菜单", openMenuHub, "sub");
}


// boot
if(!startIntroIfNeeded()) main();


// === 联系终端：把一句话放出去（概念化互助；不显示列表/在线/已读） ===
const TERMINAL_SMALL_POOL = ["干净布片","铁扣","空白明信片","线头","湿木屑","旧瓶盖","小风铃"];

const TERMINAL_BORROW_TPL = [
  "我想借一件能握住的东西。",
  "有没有一件小东西，让我走稳一点。",
  "我想借一点重量，不要太重。",
  "我想借一件不吵的东西。",
  "我现在需要一个很小的提醒。",
  "借我一件能放进口袋的。"
];

const TERMINAL_SWAP_TPL = [
  "我想把手里的东西换掉。",
  "我愿意放出去一件，换回一件别的。",
  "换一件更轻的。",
  "换一件更硬一点的。",
  "换一件让我不那么急的。"
];

// 地点回声：把一句话“贴”在当前地点，之后会在同一处被你/别人拾到。
const TERMINAL_STICKER_TPL = [
  "别太急。",
  "把手放回口袋里。",
  "你可以慢一点。",
  "别回头。",
  "今天先到这里。",
  "路很长，但不需要跑。"
];

function terminalResetUI(){
  state.meta = state.meta || {};
  state.meta.terminal = state.meta.terminal || { cd:0, pending:null, inbox:[], stickers:[], ui:{} };
  const t = state.meta.terminal;
  t.ui = { mode:"pick", intent:null, note:"", offer:null };
  save();
}

function terminalBegin(intent){
  state.meta = state.meta || {};
  state.meta.terminal = state.meta.terminal || { cd:0, pending:null, inbox:[], stickers:[], ui:{} };
  const t = state.meta.terminal;
  t.ui = t.ui || {};
  t.ui.intent = intent;
  t.ui.note = "";
  t.ui.offer = null;
  t.ui.mode = (intent==="swap") ? "swap_pick" : "compose";
  save();
  openTerminal();
}

function terminalPickOffer(name){
  state.meta = state.meta || {};
  const t = state.meta.terminal;
  if (!t || !t.ui) return;
  t.ui.offer = name;
  t.ui.mode = "compose";
  save();
  openTerminal();
}

function terminalBack(){
  state.meta = state.meta || {};
  if (!state.meta.terminal) return closeDrawer();
  state.meta.terminal.ui = { mode:"pick", intent:null, note:"", offer:null };
  save();
  openTerminal();
}

function terminalSwappables(){
  const out = [];
  const entries = npcInvEntries();
  entries.forEach(e=>{
    if (e.type !== "misc") return;
    if (!TERMINAL_SMALL_POOL.includes(e.name)) return;
    if ((e.count||0) <= 0) return;
    out.push({name:e.name, count:e.count||1});
  });
  return out;
}

function openTerminal(){
  state.meta = state.meta || {};
  META[K("terminal")] = META[K("terminal")] || { cd:0, pending:null, inbox:[], stickers:[], ui:{} };
  const t = META[K("terminal")];
  t.stickers = t.stickers || [];
  t.ui = t.ui || { mode:"pick", intent:null, note:"", offer:null };

  let html = `<div class="drawerTitle">把一句话写出去</div>`;
  html += `<p class="small">写一句就好，也可以不写。回不回都算数。</p>`;

  if (t.cd > 0){
    html += `<p class="small" style="color:#666;">今天先到这里。</p>`;
    // 冷却时不让玩家进入写作/发送（避免“写了但发不出去”的困惑）
    t.ui.mode = "cooldown";
  }

  if (t.inbox && t.inbox.length){
    html += `<div class="small" style="margin-top:10px;color:#666;">回声</div>`;
    html += `<div class="noteBox">` + t.inbox.slice(0,8).map(x=>`<div style="margin:6px 0;">${escapeHtml(x)}</div>`).join("") + `</div>`;
  }

  // === UI ===
  if (t.ui.mode === "cooldown"){
    html += `<div class="menuRow" style="margin-top:12px;">`;
    html += `<button class="btn sub" onclick="closeDrawer();">合上</button>`;
    html += `</div>`;
  } else if (t.ui.mode === "pick"){
    html += `<div style="margin-top:12px;">`;
    html += `<div class="menuRow"><button class="btn primary" onclick="terminalBegin('borrow')">借一点小物</button></div>`;
    html += `<div class="menuRow"><button class="btn sub" onclick="terminalBegin('swap')">换掉手里的东西</button></div>`;
    html += `</div>`;
  } else if (t.ui.mode === "swap_pick"){
    const items = terminalSwappables();
    html += `<div class="small" style="margin-top:12px;color:#666;">挑一件你愿意放出去的。</div>`;
    if (!items.length){
      html += `<p class="small" style="color:#666;">你现在没有合适的小物可以换。</p>`;
      html += `<div class="menuRow"><button class="btn sub" onclick="terminalBack()">返回</button></div>`;
      openDrawer(html); 
      return;
    }
    html += `<div class="menuGrid" style="margin-top:8px;">`;
    items.forEach(it=>{
      html += `<button class="btn sub" onclick="terminalPickOffer('${escapeAttr(it.name)}')">${escapeHtml(it.name)} ×${it.count}</button>`;
    });
    html += `</div>`;
    html += `<div class="menuRow" style="margin-top:10px;"><button class="btn sub" onclick="terminalBack()">返回</button></div>`;
    openDrawer(html);
    return;
  } else if (t.ui.mode === "compose"){
    const intent = t.ui.intent || "borrow";
    const head = (intent==="swap") ? "你把它交给路。" : "你把它交给路。";
    html += `<div class="small" style="margin-top:12px;color:#666;">${head}</div>`;
    if (intent==="swap" && t.ui.offer){
      html += `<div class="noteBox" style="margin-top:8px;">你准备放出去：${escapeHtml(t.ui.offer)}</div>`;
    }
    html += `<textarea id="terminalNote" style="width:100%;min-height:72px;margin-top:10px;" placeholder="写一句就好，也可以不写。">${escapeHtml(t.ui.note||"")}</textarea>`;
    html += `<div class="menuRow" style="margin-top:10px;">`;
    html += `<button class="btn primary" onclick="terminalSubmit()">放出去</button>`;
    html += `<button class="btn sub" onclick="terminalStickHere()">贴在这儿</button>`;
    html += `<button class="btn sub" onclick="terminalBack()">返回</button>`;
    html += `</div>`;
  }

  html += `<div class="menuRow" style="margin-top:12px;">`;
  html += `<button class="btn sub" onclick="closeDrawer();">不写了</button>`;
  html += `</div>`;

  openDrawer(html);
}

function terminalSubmit(){
  state.meta = state.meta || {};
  state.meta.terminal = state.meta.terminal || { cd:0, pending:null, inbox:[], stickers:[], ui:{} };
  const t = state.meta.terminal;
  if (t.cd > 0){
    log(rand(["今天先到这里。","还没到能写第二句的时候。","你把这句话先留在口袋里。"]), "fade");
    return;
  }

  const noteEl = document.getElementById("terminalNote");
  const note = noteEl ? (noteEl.value||"").trim() : "";
  const intent = (t.ui && t.ui.intent) ? t.ui.intent : "borrow";

  if (intent === "swap"){
    const offer = t.ui ? t.ui.offer : null;
    if (!offer){ log("你没选要放出去的东西。", "fade"); closeDrawer(); main(); return; }
    // 放出去一件小物
    invDec(offer, 1);
    t.pending = { kind:"swap", offer: offer, text: (note || rand(TERMINAL_SWAP_TPL)), at: Date.now() };
    t.cd = 30;
  } else {
    t.pending = { kind:"borrow", text: (note || rand(TERMINAL_BORROW_TPL)), at: Date.now() };
    t.cd = 25;
  }

  // reset ui after submit
  t.ui = { mode:"pick", intent:null, note:"", offer:null };

  save();
  log("你把它放出去了。", "fade");
  closeDrawer();
  main();
}

// 把一句话贴在当前地点：不会立刻回信，但会在同一处被拾到。
function terminalStickHere(){
  state.meta = state.meta || {};
  state.meta.terminal = state.meta.terminal || { cd:0, pending:null, inbox:[], stickers:[], ui:{} };
  const t = state.meta.terminal;
  if (t.cd > 0){
    log(rand(["还没到能再动一次的时候。","你把手收了回来。","终端的壳很冷，你先别急。"]), "fade");
    return;
  }

  const noteEl = document.getElementById("terminalNote");
  const note = noteEl ? (noteEl.value||"").trim() : "";
  const text = (note || rand(TERMINAL_STICKER_TPL));
  const place = state.here || "";

  // pending sticker: delivered when you are at the same place again.
  t.pending = { kind:"sticker", place, text, at: Date.now() };
  t.cd = 12;

  // reset ui
  t.ui = { mode:"pick", intent:null, note:"", offer:null };

  save();
  log("你把它贴进了缝里。", "fade");
  closeDrawer();
  main();
}

// 在走路时让终端冷却，并以很低概率投递“回声”（不弹窗）
function terminalTick(){
  try{
    state.meta = state.meta || {};
    const t = state.meta.terminal;
    if (!t) return;
    if (t.cd > 0) t.cd--;

    // 地点回声：只有回到同一处才会被“拾到”。
    if (t.pending && t.pending.kind === "sticker"){
      const inbox = (t.inbox = t.inbox || []);
      const here = state.here || "";
      if (here && t.pending.place && here === t.pending.place && chance(0.35)){
        inbox.unshift(`你在不起眼的地方看见一行字：${t.pending.text}`);
        (t.stickers = t.stickers || []).unshift({ place: t.pending.place, text: t.pending.text, t: Date.now() });
        t.pending = null;
      }
      return;
    }

    if (t.pending && chance(0.07)){
      const kind = t.pending.kind || "borrow";
      const inbox = (t.inbox = t.inbox || []);

      // 主回应：小物 / 回声（都以“发现”呈现）
      if (kind === "swap"){
        // 换：更偏向给到一件小物
        if (chance(0.80)){
          const pool = TERMINAL_SMALL_POOL.filter(x=>x!==t.pending.offer);
          const it = rand(pool.length ? pool : TERMINAL_SMALL_POOL);
          invAdd(it, 1);
          inbox.unshift("你翻随身时，摸到一件陌生的小东西。你想起自己好像放出去过什么。");
        } else {
          const msgPool = ["别急。","慢一点也行。","拿着就好。","你可以先站一会儿。","路不急。"];
          inbox.unshift(rand(msgPool));
        }
      } else {
        // 借：有时给小物，有时只回一行
        if (chance(0.65)){
          const it = rand(TERMINAL_SMALL_POOL);
          invAdd(it, 1);
          inbox.unshift("你翻随身时，摸到一件你不记得放进去过的东西。");
        } else {
          const msgPool = ["别急。","慢一点也行。","拿着就好。","你可以先站一会儿。","路不急。"];
          inbox.unshift(rand(msgPool));
        }
      }

      // 稀有：世界微改（只给一条很轻的提示，不做奖励）
      if (chance(0.05)){
        inbox.unshift("你后来路过任务板，发现有一张纸的角被折了一下。");
      }

      t.pending = null;
      save();
    }
  }catch(e){}
}