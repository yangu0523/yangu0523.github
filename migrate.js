// migrate.js (存档版本化与自动迁移 · 只补字段，不删不改旧内容)
(function(){
  const VERSION = 2;

  function ensure(obj, key, def){
    if(obj[key] === undefined || obj[key] === null) obj[key] = def;
    return obj[key];
  }

  function ensureNum(obj, key, def){
    if(typeof obj[key] !== "number" || Number.isNaN(obj[key])) obj[key] = def;
    return obj[key];
  }

  function ensureBool(obj, key, def){
    if(typeof obj[key] !== "boolean") obj[key] = def;
    return obj[key];
  }

  // 兼容：字符串字段（旧存档可能是 undefined / null / 其他类型）
  function ensureStr(obj, key, def){
    if(obj[key] === undefined || obj[key] === null) obj[key] = def;
    if(typeof obj[key] !== "string") obj[key] = def;
    return obj[key];
  }

  function migrate(state){
    // 基础结构（兼容旧存档）
    ensure(state, "here", "road");
    ensureNum(state, "coins", 10);
    ensureNum(state, "energy", 7);
    ensureNum(state, "hunger", 4);


    // v2：玩家自定义（语气/性别/外貌）
    ensure(state, "profile", {});
    if(typeof state.profile !== "object" || !state.profile) state.profile = {};
    ensureStr(state.profile, "tone", "soft");   // soft / tease / silent
    ensureStr(state.profile, "gender", "unsaid"); // unsaid / female / male / other
    ensureStr(state.profile, "look", "");

    ensure(state, "notes", []);
    if(!Array.isArray(state.notes)) state.notes = [];
    ensure(state, "inv", {});
    if(typeof state.inv !== "object" || !state.inv) state.inv = {};

    ensure(state, "dirs", {});
    if(typeof state.dirs !== "object" || !state.dirs) state.dirs = {};
    ensureBool(state.dirs, "road", true);

    ensure(state, "stats", {});
    if(typeof state.stats !== "object" || !state.stats) state.stats = {};
    ensureNum(state.stats, "walk", 0);
    ensureNum(state.stats, "fish", 0);
    ensureNum(state.stats, "eat", 0);
    ensureNum(state.stats, "shop", 0);
    ensureNum(state.stats, "slot", 0);

    ensureNum(state, "lastTime", Date.now());

    ensure(state, "meta", {});
    if(typeof state.meta !== "object" || !state.meta) state.meta = {};
    ensureNum(state.meta, "lastWeird", 0);
    ensure(state.meta, "metNPC", {});
    if(typeof state.meta.metNPC !== "object" || !state.meta.metNPC) state.meta.metNPC = {};

    // v7.4+：游戏内时间 / 旅程（缺字段自动补齐，不影响旧存档）
    ensure(state.meta, "gameClock", { minutes: 8*60+10, t: Date.now() });
    if(typeof state.meta.gameClock !== "object" || !state.meta.gameClock){
      state.meta.gameClock = { minutes: 8*60+10, t: Date.now() };
    }
    ensureNum(state.meta.gameClock, "minutes", 8*60+10);
    ensureNum(state.meta.gameClock, "t", Date.now());
    ensure(state.meta, "timeCarry", { h:0, e:0 });
    if(typeof state.meta.timeCarry !== "object" || !state.meta.timeCarry){
      state.meta.timeCarry = { h:0, e:0 };
    }
    ensureNum(state.meta.timeCarry, "h", 0);
    ensureNum(state.meta.timeCarry, "e", 0);
    ensure(state.meta, "journey", {
      km:0, steps:0, shoe:0, packBoost:0,
      milestones:{}, weatherKey:"clear", weatherUntil:0,
      weatherChangedAt:-1, weatherAnnouncedAt:-1
    });
    if(typeof state.meta.journey !== "object" || !state.meta.journey){
      state.meta.journey = { km:0, steps:0, shoe:0, packBoost:0, milestones:{}, weatherKey:"clear", weatherUntil:0, weatherChangedAt:-1, weatherAnnouncedAt:-1 };
    }
    ensureNum(state.meta.journey, "km", 0);
    ensureNum(state.meta.journey, "steps", 0);
    ensureNum(state.meta.journey, "shoe", 0);
    ensureNum(state.meta.journey, "packBoost", 0);
    if(typeof state.meta.journey.milestones !== "object" || !state.meta.journey.milestones) state.meta.journey.milestones = {};
    if(typeof state.meta.journey.weatherKey !== "string") state.meta.journey.weatherKey = "clear";
    ensureNum(state.meta.journey, "weatherUntil", 0);
    ensureNum(state.meta.journey, "weatherChangedAt", -1);
    ensureNum(state.meta.journey, "weatherAnnouncedAt", -1);

    ensure(state, "achievements", []);
    if(!Array.isArray(state.achievements)) state.achievements = [];

    // v2：设置项（减少动效/柔和提示/meta频率）
    ensure(state, "settings", {});
    if(typeof state.settings !== "object" || !state.settings) state.settings = {};
    ensureNum(state.settings, "timeRate", 1);
    ensureBool(state.settings, "reduceFx", false);
    ensureBool(state.settings, "metaGentle", true);
    if(typeof state.settings.metaFreq !== "string") state.settings.metaFreq = "low";
    if(!["low","mid","high"].includes(state.settings.metaFreq)) state.settings.metaFreq = "low";

    // v2：安全屋 / 日记 / 贴纸 / NPC / 梦图鉴
    state.meta = state.meta || {};

    ensure(state.meta, "safeHouse", {});
    ensureNum(state.meta.safeHouse, "visits", 0);
    ensureNum(state.meta.safeHouse, "lastArriveAt", -1);
    ensureStr(state.meta.safeHouse, "lastHallDay", "");
    ensure(state.meta.safeHouse, "board", {});
    ensureStr(state.meta.safeHouse.board, "day", "");
    ensureStr(state.meta.safeHouse.board, "theme", "");
    ensureStr(state.meta.safeHouse.board, "rumor", "");
    ensureStr(state.meta.safeHouse.board, "task", "");
    if(!Array.isArray(state.meta.safeHouse.board.user)) state.meta.safeHouse.board.user = [];

    ensure(state.meta, "diary", {});
    ensureStr(state.meta.diary, "promptDay", "");
    ensureStr(state.meta.diary, "promptText", "");
    if(!Array.isArray(state.meta.diary.entries)) state.meta.diary.entries = [];

    ensure(state.meta, "stickers", {});
    ensureNum(state.meta.stickers, "nextId", 1);
    if(!Array.isArray(state.meta.stickers.owned)) state.meta.stickers.owned = [];
    ensureNum(state.meta.stickers, "frags", 0);
    ensureStr(state.meta.stickers, "lastClaimDay", "");
    if(!Array.isArray(state.meta.stickers.titles)) state.meta.stickers.titles = [];

    ensure(state.meta, "npc", {});
    state.meta.npc.met = state.meta.npc.met || {};
    state.meta.npc.aff = state.meta.npc.aff || {};
    state.meta.npc.lastTalkDay = state.meta.npc.lastTalkDay || {};
    state.meta.npc.unlock = state.meta.npc.unlock || {};

    ensure(state.meta, "dreamBook", {});
    if(!Array.isArray(state.meta.dreamBook.entries)) state.meta.dreamBook.entries = [];

    const __todayKey = (()=>{ 
      try{ 
        const d=new Date(); 
        const y=d.getFullYear(); 
        const m=String(d.getMonth()+1).padStart(2,"0"); 
        const dd=String(d.getDate()).padStart(2,"0"); 
        return `${y}-${m}-${dd}`; 
      }catch(e){ return ""; } 
    })();
    ensureStr(state.meta, "campaignStartDay", __todayKey);

    // 安全屋永远可回
    ensureBool(state.dirs, "inn", true);

    // 地点解锁（用 >=，防止错过阈值）
    const w = state.stats.walk || 0;
    if(w >= 1) ensureBool(state.dirs, "water", true);
    if(w >= 3) ensureBool(state.dirs, "market", true);
    if(w >= 5) ensureBool(state.dirs, "diner", true);
    if(w >= 7) ensureBool(state.dirs, "arcade", true);

    // 备注补齐（避免重复）
    if(w >= 1 && Array.isArray(state.notes) && !state.notes.includes("我听见了水声。")){
      state.notes.push("我听见了水声。");
    }

    // 版本号写回
    state._v = VERSION;
    return state;
  }

  window.Migrate = {
    VERSION,
    run(state){
      try{
        const from = (typeof state._v === "number") ? state._v : 0;
        // 目前只有 0 -> 1（未来可以在这里分段迁移）
        if(from < VERSION) migrate(state);
        else state._v = VERSION; // 保持一致
      }catch(e){
        console.warn("Migrate failed:", e);
      }
    }
  };
})();