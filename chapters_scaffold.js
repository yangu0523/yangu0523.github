// chapters_scaffold.js

// ====== CH_ACTIONS predeclare (avoid TDZ on early references) ======
var CH_ACTIONS = window.CH_ACTIONS || {1:{},2:{},3:{},4:{},5:{},6:{},7:{}};
window.CH_ACTIONS = CH_ACTIONS;

// 基于你现有的序章代码：增加“章节皮肤 + 跨章呼吸 + 章节独占机制”的最小脚手架（示例版）
// 目的：让你可以在不大改 game.js 的前提下，把后续章节一章章填充进去。

(function(){
  if (window.__CHAPTER_SCAFFOLD_V1__) return;
  window.__CHAPTER_SCAFFOLD_V1__ = true;

  const BASE_MAIN = window.main;
  const BASE_GO_IMMEDIATE = window.goImmediate;

  // 复制一份“序章”的地点名，方便回到序章时恢复
  const BASE_PLACE_NAMES = {};
  try {
    for (const k in placeName) BASE_PLACE_NAMES[k] = placeName[k];
  } catch (e) {
    console.warn("placeName not found, scaffold disabled.");
    // user-facing boot hint (usually means game.js failed to load / syntax error)
    try{
      const el = document.createElement("div");
      el.style.cssText = "position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.25);z-index:99999;";
      el.innerHTML = `
        <div style="max-width:520px;background:#fff;border:1px solid #c0c0c0;border-radius:12px;padding:16px 14px;font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial;">
          <div style="font-weight:700;font-size:16px;">启动失败：核心脚本未加载</div>
          <div style="margin-top:10px;line-height:1.5;color:#222;">
            我找不到 <b>placeName</b>，通常是 <b>game.js</b> 没有成功解析（例如出现了 <i>Invalid or unexpected token</i> 这种语法错误）。
          </div>
          <div style="margin-top:10px;color:#555;font-size:12px;">
            解决思路：打开浏览器控制台，查看最上面那条报错的 <b>行号</b>，把那一行的内容发出来即可定位。
          </div>
        </div>`;
      document.body && document.body.appendChild(el);
    }catch(_){}
    return;
  }

  function curChapter(){
    return (state && state.meta && typeof state.meta.chapter === "number") ? state.meta.chapter : 0;
  }

  // ====== 章末一句回收台词（进入下一章前） ======
  const CHAPTER_END_LINE = {
    0: "票根压好。你把手从口袋里抽出来。你呼出一口气。",
    1: "雾退开一瞬。『2』落进掌心。你不再回头看镜面。",
    2: "门吞下那句话。纸边擦过指腹。『3』留在手里。",
    3: "回声停住一拍。你听见自己的脚步。『4』不再发热。",
    4: "线头缠住指尖。重力回到身体里。你把『5』握紧。",
    5: "闸机放行。你摘下面具一口气。残票写着『6』。",
    6: "碎秒合拢三枚。车票成形。『7』印得很清楚。",
    7: "你坐十秒。你没变轻，但你还在。你站起来。"
  };


  // ====== 章节元数据（你可以把这部分当作数据表） ======
  const CHAPTER_META = {
    0: { title: "你记住的路" },
    1: { title: "雾玻璃城", phase: "现实→虚幻（过渡）" },
    2: { title: "反向图书馆", phase: "虚幻" },
    3: { title: "回声矿井", phase: "虚幻" },
    4: { title: "无重力水族馆", phase: "虚幻（极致）" },
    5: { title: "面具集市", phase: "回到现实（人群出现）" },
    6: { title: "裂缝车站", phase: "回到现实（场所落地）" },
    7: { title: "白噪海岸", phase: "现实（抵达）" }
  };

  // ====== 入章介绍（第一次进入自动播放） ======
  // 说明：这些是“呈现层”的开场句，不影响你原有文本；你可以随时替换/扩写。
  const CHAPTER_INTRO = {
    1: [
      "雾贴在玻璃上。",
      "你呼气，玻璃才肯让出一点。",
      "冷光落在指尖，指尖发麻。",
      "",
      "反光里的人抬眼。",
      "你也抬眼。",
      "你先移开。",
      "你不想被自己抓到。",
      "",
      "数字落在门牌上。",
      "你没问它是什么意思。",
      "你只把它收进袖口更深的地方。"
    ],
    2: [
      "图书馆很安静。",
      "安静得让你听见自己吞咽。",
      "你突然怕说错一句话。",
      "",
      "书脊朝里。",
      "它们不让你读到完整。",
      "你也不太想读到完整。",
      "",
      "你摘下一两个词。",
      "词很轻。",
      "轻得让你觉得自己更重。",
      "你握着它们，手心出汗。",
      "",
      "你把词塞进门缝。",
      "门不看你。",
      "你却还是把肩膀缩了一下。"
    ],
    3: [
      "黑暗贴近耳朵。",
      "你走一步，回声走第二步。",
      "回声比你更肯回答。",
      "",
      "你敲一下。",
      "声音回来得太快。",
      "你心里一紧，像被人点了名。",
      "",
      "你开始学着轻一点。",
      "轻一点就不会被盯住。",
      "轻一点也不会被留住。"
    ],
    4: [
      "玻璃很干净。",
      "干净得让你不敢靠近。",
      "你怕自己把什么弄脏。",
      "",
      "鱼从上面游过。",
      "你抬头太久，脖子酸。",
      "",
      "脚跟开始松。",
      "你突然很想要一个可以抓的东西。",
      "你摸到栏杆。",
      "栏杆很冷。",
      "",
      "你翻了一次方向。",
      "身体里有一瞬空。",
      "空得让你发慌，但你没叫。",
      "",
      "你抓到一根线头。",
      "线头不重。",
      "它却让你想起你曾经被谁拽住过。"
    ],
    5: [
      "人群回来了。",
      "笑声很快，脚步也快。",
      "你站在边上，像被挤掉的那一小块空。",
      "",
      "面具摆得整齐。",
      "每一张都干净。",
      "干净得让你觉得自己不配试。",
      "",
      "你伸手。",
      "手指停在半空。",
      "你忽然想起：你已经很久没好好看过自己。",
      "",
      "检票口很窄。",
      "它不催你，它只等。",
      "等你把某些东西交出来。",
      "",
      "你把面具贴近一瞬。",
      "鼻尖闻到一点陌生的热。",
      "你眼眶发涩，但你没眨。"
    ],
    6: [
      "这里更亮。",
      "亮得冷。",
      "冷得让你想把手藏起来。",
      "",
      "电子屏滚动着字。",
      "你读不进去。",
      "你只觉得胃里空。",
      "",
      "广播反复清嗓子。",
      "每次要说出什么，又收回去。",
      "你突然很理解它。",
      "",
      "地上有一条白线。",
      "你站在白线前，脚尖发僵。",
      "你不敢越过去，也不敢后退。",
      "",
      "你想起回执、结、叮声、热。",
      "它们都在你身上。",
      "",
      "你忽然想哭。",
      "不是因为找不到路。",
      "是因为你一路都太乖。"
    ],
    7: [
      "你闻到海了。",
      "不是想象。",
      "盐味贴上来，贴得很近。",
      "",
      "海很普通。",
      "浪声也不为你调整。",
      "你站着，委屈上来得很慢，很稳。",
      "",
      "你想说一句“我到了”。",
      "你发现没有人接。",
      "你还是把那句话放回嘴里。",
      "",
      "白噪从远处过来。",
      "里面夹着两个字。",
      "“离开。”"
    ]
  };

  // ====== 传送过场：BREATH_TO_PROLOGUE_CUTSCENE（完整版A） ======
  // 注意：最后一行会在运行时替换为目的地地点名，并强制停留 1.2–1.6 秒
  const BREATH_CUTSCENE_A_LINES = [
    "你把注意力放在呼吸上。",
    "吸气。",
    "呼气。",
    "胸口起伏很轻。",
    "你听见自己吞咽。",
    "你不敢用力。",
    "你只是继续呼吸。",
    "直到某个瞬间，周围的声音换了一层。",
    "你睁开眼。",
    "你又回到了那个熟悉的地方。",
    "{地点名}"
  ];

  function placeNameForChapter(ch, place){
    const skin = SKINS[ch] || SKINS[0];
    const names = skin.placeNames || BASE_PLACE_NAMES;
    return (names && names[place]) ? names[place] : (BASE_PLACE_NAMES[place] || place);
  }

  function playIntroIfNeeded(ch){
    state.flags = state.flags || {};
    const key = "ch" + ch + "_introShown";
    if (state.flags[key]) return false;

    const lines = CHAPTER_INTRO[ch];
    // 标记为已展示，避免重复触发
    state.flags[key] = true;
    save();

    if (!lines || !lines.length) return false;

    // 有 TextPlayer 就用遮罩逐句；否则退化为逐句 log
    if (window.TextPlayer && typeof TextPlayer.playLines === "function"){
      setUILocked(true);
      TextPlayer.playLines(lines, {
        allowEscClose: false,
        allowClickAdvance: true,
        allowClickToClose: false
      }).then(()=>{
        // 把介绍写入日志，保留可回看
        for (const ln of lines){
          if (ln && String(ln).trim()) log(ln, "fade");
        }
        main();
      });
      return true;
    }

    for (const ln of lines){
      if (ln && String(ln).trim()) log(ln, "fade");
    }
    return false;
  }



  // 每章地点“皮肤”：复用 road/water/market/diner/arcade/inn 这 6 个内部ID，但显示为不同地点
  const SKINS = {
    0: { // 序章用原始显示名
      placeNames: BASE_PLACE_NAMES
    },
    1: {
      placeNames: {
        road:"镜桥", water:"镜湖边", market:"雾邮局", diner:"重影街", arcade:"镜塔", inn:"临时客房"
      }
    },
    2: {
      placeNames: {
        road:"倒挂书廊", water:"空白页", market:"摘词台", diner:"抄写室", arcade:"标牌门", inn:"借阅处"
      }
    },
    3: {
      placeNames: {
        road:"矿道", water:"滴水洞", market:"废弃竖井", diner:"回声岔路", arcade:"深处回响", inn:"静默点"
      }
    },
    4: {
      placeNames: {
        road:"浮廊", water:"气泡厅", market:"翻转阀门", diner:"漂浮鱼群", arcade:"观景穹顶", inn:"减压室"
      }
    },
    5: {
      placeNames: {
        road:"夜市入口", water:"试戴镜", market:"面具摊", diner:"摊后小巷", arcade:"检票口", inn:"换气屋"
      }
    },
    6: {
      placeNames: {
        road:"站厅", water:"检票闸机", market:"时刻表墙", diner:"站台", arcade:"末班车", inn:"白线修复点"
      }
    },
    7: {
      placeNames: {
        road:"海边路", water:"沙滩", market:"售货亭", diner:"防波堤", arcade:"灯塔旁", inn:"长椅"
      }
    }
  };

  // 到达文案（最小示例：每处一条；你后续可以扩成 dawn/day/dusk/night 四段）
  const ARRIVE = {
    1: {
      road:"你走上镜桥。脚步声回了两次。",
      water:"你走近镜湖。水面像一面没来得及擦干的镜子。",
      market:"雾邮局的门牌写得很轻，像怕惊动谁。",
      diner:"重影街很长，招牌总是重影一层。",
      arcade:"镜塔在雾里立着，像一根迟到的指针。",
      inn:"你推开临时客房。床单干净得像没发生过事。"
    },
    2: {
      road:"你走进倒挂书廊。每一步都像翻页。",
      water:"你站在空白页上。风把纸吹得起伏。",
      market:"摘词台上摆着一排句子，像水果一样等你挑。",
      diner:"抄写室里没有人，只有笔尖声不断重复。",
      arcade:"标牌门写着一句话：『把词塞回去，门就会同意。』",
      inn:"借阅处的灯很低，像怕照亮你。"
    },
    3: {
      road:"矿道黑得发亮。你走一步，远处就替你走第二步。",
      water:"滴水洞里每一滴水都像在练习回声。",
      market:"废弃竖井的边缘很冷，冷得像金属记忆。",
      diner:"你来到回声岔路。路口像一只耳朵张开。",
      arcade:"深处回响贴着墙，像某种生物在呼吸。",
      inn:"你靠在静默点。安静不是空白，是压力。"
    },
    4: {
      road:"浮廊没有重心。你像被轻轻推着前进。",
      water:"气泡厅里漂着鱼影，像一段段没说完的话。",
      market:"翻转阀门等你伸手。方向看起来不再可靠。",
      diner:"漂浮鱼群从你身边经过，像不需要水也能活。",
      arcade:"观景穹顶里，海被关在很远的地方。",
      inn:"减压室里有一口可用的空气。"
    },
    5: {
      road:"夜市入口人很多，但每个人都像在演一个角色。",
      water:"试戴镜把你的脸还给你，又轻轻拿走一点。",
      market:"面具摊亮着灯。面具像一堆语气。",
      diner:"摊后小巷很窄。你听见有人在换名字。",
      arcade:"检票口没有车，但每个人都在排队。",
      inn:"换气屋里，你可以把面具摘下来喘一口。"
    },
    6: {
      road:"站厅的电子屏停在同一分钟，像不肯走。",
      water:"检票闸机响了一声，像在提醒你：别后悔太多。",
      market:"时刻表墙上有很多站名，但你记不住自己要去哪。",
      diner:"站台风很大。人群却像被剪辑过一样重复。",
      arcade:"末班车还没来，或者它已经走了。",
      inn:"白线修复点很普通，但站在上面你会好一点。"
    },
    7: {
      road:"你终于走到海边路。风很大，盐味贴上来。",
      water:"你踩到沙滩。贝壳、碎塑料、脚印混在一起。",
      market:"售货亭卖水和烤肠。价格写得很清楚。",
      diner:"你站上防波堤。浪声很普通，普通到像一直都在。",
      arcade:"灯塔只是灯塔：白墙、锈迹、海鸟粪。",
      inn:"你看到长椅。它没有任何寓意，只是能坐。"
    }
  };

  // 每章第一次到某处的“更重的一句”（最小示例）
  const FIRST_VISIT = {
    1: { road:"你以为自己只是继续走，结果路先把你变慢了。" },
    2: { road:"你发现这里的规则是：字比人更先抵达。" },
    3: { road:"你开始怀疑：回声到底是不是你的。" },
    4: { road:"你漂起来的时候，才知道自己一直很重。" },
    5: { road:"人群回来了，但你不知道该用哪张脸。" },
    6: { road:"后悔在这里很便宜，所以更吵。" },
    7: { road:"你原本要去海边。现在你到了。" }
  };

  // ====== 章内状态隔离：背包/数值按章存放 ======
  function ensureStore(){
    state.meta = state.meta || {};
    state.meta.__chapterStore = state.meta.__chapterStore || {};
  }

  function clone(obj){
    return JSON.parse(JSON.stringify(obj || {}));
  }

  function stashChapter(ch){
    ensureStore();
    state.meta.__chapterStore[ch] = state.meta.__chapterStore[ch] || {};
    const slot = state.meta.__chapterStore[ch];
    slot.inv = clone(state.inv);
    slot.coins = state.coins || 0;
    slot.energy = state.energy || 5;
    slot.hunger = state.hunger || 0;
  }

  function restoreChapter(ch){
    ensureStore();
    const slot = state.meta.__chapterStore[ch];
    if (slot){
      state.inv = clone(slot.inv);
      state.coins = slot.coins || 0;
      state.energy = (typeof slot.energy === "number") ? slot.energy : 5;
      state.hunger = (typeof slot.hunger === "number") ? slot.hunger : 0;
      return;
    }
    // 新章初始（你可按章调整）
    state.inv = {};
    state.coins = 0;
    state.energy = 5;
    state.hunger = 0;
  }

  function switchChapter(newCh){
    const oldCh = curChapter();
    if (oldCh === newCh) return;
    stashChapter(oldCh);
    state.meta = state.meta || {};
    state.meta.chapter = newCh;
    restoreChapter(newCh);
  }

  // ====== 皮肤应用 ======
  function applySkin(ch){
    const skin = SKINS[ch] || SKINS[0];
    const names = skin.placeNames || BASE_PLACE_NAMES;
    for (const k in BASE_PLACE_NAMES){
      // inn 也跟随章节换皮：它是每章的“休息点/安全屋”
      if (names && names[k]) placeName[k] = names[k];
      else placeName[k] = BASE_PLACE_NAMES[k];
    }
  }

  // ====== 章节进度（解锁） ======
  function unlockedMax(){
    state.flags = state.flags || {};
    if (typeof state.flags.unlockedMaxChapter !== "number") state.flags.unlockedMaxChapter = 0;
    return state.flags.unlockedMaxChapter;
  }
  function unlockTo(n){
    state.flags = state.flags || {};
    state.flags.unlockedMaxChapter = Math.max(unlockedMax(), n);
    save();
  }

  // ====== 覆盖：goImmediate（用于多章到达文案 + 每章 firstVisit） ======
  window.goImmediate = function(place, opts){
    opts = opts || {};

    // 若本次移动来自「呼吸锚点」，在到达前应用章节信息 + 做章内存取
    if (state.meta && state.meta.pendingAnchor){
      const a = state.meta.pendingAnchor;
      const targetCh = (typeof a.chapter === "number") ? a.chapter : 0;
      switchChapter(targetCh);
      // 解锁记录
      unlockTo(targetCh);
      state.flags = state.flags || {};
      state.flags["ch"+targetCh+"Visited"] = true;
      delete state.meta.pendingAnchor;
    }

    const ch = curChapter();
    applySkin(ch);

    // 序章：完全走原来的逻辑（保证你现有内容不被破坏）
    if (ch === 0){
      return BASE_GO_IMMEDIATE(place, opts);
    }

    state.flags = state.flags || {};
    state.flags.firstVisitByChapter = state.flags.firstVisitByChapter || {};
    state.flags.firstVisitByChapter[ch] = state.flags.firstVisitByChapter[ch] || {};

    if (!opts.skipPre){
      const pre = rand(["你闭眼。","你吸气。","你呼气。","你把注意力收拢，又放出去。"]);
      log(pre, "fade");
    }

    // 离开隐藏房间：清掉返回点，避免“回去”跳错
    try{
      if (typeof isSecretHere === "function" && isSecretHere() && String(place).indexOf("secret_") !== 0){
        if (state.flags){ state.flags.secretReturn = null; state.flags.justEnteredSecret = null; }
      }
    }catch(e){}

    state.here = place;
    if (state.flags) state.flags.atWaterEdge = false;

    const seg = (nowTimeInfo && nowTimeInfo().seg) ? nowTimeInfo().seg : "day";
    const a = (ARRIVE[ch] && ARRIVE[ch][place]) ? ARRIVE[ch][place] : "你走了一段。";
    log(a, "fade");

    if (!state.flags.firstVisitByChapter[ch][place]){
      const fv = (FIRST_VISIT[ch] && FIRST_VISIT[ch][place]) ? FIRST_VISIT[ch][place] : null;
      if (fv) log(fv, "fade");
      state.flags.firstVisitByChapter[ch][place] = true;
    }

    if (place === "inn" && !(state.flags && state.flags.inDream) && typeof safeHouseOnArriveLog === "function"){
      safeHouseOnArriveLog();
    }

    // 章节单次怪事：极低概率，只出现一次
    try{ maybeWeirdOnceOnArrive(ch, place); }catch(e){}

    save();
    main();
  };


  // ====== 隐藏房间：具体内容（每章一处） ======
  function setChapterSubtitle(sub){
    try{
      const el = document.getElementById("chapterName");
      if (!el) return;
      el.textContent = chTitleLine() + (sub ? (" · " + sub) : "");
    }catch(e){}
  }
  function addNoteOnce(key, text){
    try{
      state.meta = state.meta || {};
      state.meta.secretNotes = state.meta.secretNotes || {};
      if (state.meta.secretNotes[key]) return;
      state.meta.secretNotes[key] = true;
      state.notes = state.notes || [];
      state.notes.push(text);
      save();
    }catch(e){}
  }

  // CH1：玻璃背面
  CH_ACTIONS[1]["secret_glassBack"] = function(){
    setChapterSubtitle("玻璃背面");
    const key = "c1_glassBack";
    const just = (state.flags && state.flags.justEnteredSecret === state.here);
    if (state.flags && just) state.flags.justEnteredSecret = null;

    if (just){
      const first = !secretVisited(key);
      if (first){
        markSecretVisited(key);
        log("你顺着那道缝潜进去。", "fade");
        log("雾在身后合拢。", "fade");
        log("这里的光从玻璃的背面长出来。", "fade");
        log("你的掌纹在另一侧，像一群没说完的字。", "fade");
        addNoteOnce("glassBack", "玻璃的背面也有光。你把手贴上去，听见自己的指纹。");
        try{ unlockAchievement("发现：玻璃背面"); }catch(e){}
      } else {
        log("你又回到玻璃背面。", "fade");
      }
    }

    btn("把手贴上去", ()=>{
      log("你把手贴上去。", "fade");
      log("冷从指骨里慢慢冒出来。", "fade");
      log("另一侧的水轻轻敲你一下，像提醒。", "fade");
      save(); main();
    }, "primary");

    btn("听一听", ()=>{
      log("你把耳朵贴在玻璃上。", "fade");
      log("雾在远处呼吸。", "fade");
      log("你听见自己的呼吸被放大，像有人替你保管。", "fade");
      save(); main();
    }, "sub");

    btn("回去", exitSecretRoom, "sub");
  };

  // CH2：书页夹层
  CH_ACTIONS[2]["secret_backpage"] = function(){
    setChapterSubtitle("书页夹层");
    const key = "c2_backpage";
    const just = (state.flags && state.flags.justEnteredSecret === state.here);
    if (state.flags && just) state.flags.justEnteredSecret = null;

    const sm = ensureSecretMeta();

    if (just){
      const first = !secretVisited(key);
      if (first){
        markSecretVisited(key);
        log("你把书脊掰开一点。", "fade");
        log("纸页像被按住的鸟，悄悄抖。", "fade");
        log("这一页不肯正面朝上。", "fade");
        log("你看见字是从背面长出来的。", "fade");
        addNoteOnce("backpage", "有一页书只肯给你背面。你借走一个词，它会在别的地方发芽。");
        try{ unlockAchievement("发现：书页夹层"); }catch(e){}
      } else {
        log("你又摸到这页背面。", "fade");
      }
    }

    btn(sm.borrowedWord ? ("你借过的词：" + sm.borrowedWord) : "借一个词", ()=>{
      if (sm.borrowedWord){
        log("你已经借过一个词了。", "fade");
        log("它在你口袋里发热，又不烫。", "fade");
        save(); main();
        return;
      }
      const pool = ["抵达", "停留", "呼吸", "空白", "回声", "裂缝", "允许"];
      const w = pool[Math.floor(Math.random()*pool.length)];
      sm.borrowedWord = w;
      log("你把一个词从纸里轻轻抽出来。", "fade");
      log("它很轻，但你听见它落在你心口。", "fade");
      log("你借走了：『" + w + "』。", "fade");
      save(); main();
    }, "primary");

    btn("把词放回去", ()=>{
      if (!sm.borrowedWord){
        log("你摸了摸空白。", "fade");
        log("空白没有责怪你。", "fade");
        save(); main();
        return;
      }
      log("你把『" + sm.borrowedWord + "』放回纸页里。", "fade");
      log("纸纤维把它抱住。", "fade");
      sm.borrowedWord = null;
      save(); main();
    }, "sub");

    btn("回去", exitSecretRoom, "sub");
  };

  // CH3：侧井
  CH_ACTIONS[3]["secret_sideShaft"] = function(){
    setChapterSubtitle("侧井");
    const key = "c3_sideShaft";
    const just = (state.flags && state.flags.justEnteredSecret === state.here);
    if (state.flags && just) state.flags.justEnteredSecret = null;

    const sm = ensureSecretMeta();

    if (just){
      const first = !secretVisited(key);
      if (first){
        markSecretVisited(key);
        log("你顺着那条回声没有回来的路下去。", "fade");
        log("这里更黑，但更安静。", "fade");
        log("石壁像把耳朵贴在你身上。", "fade");
        addNoteOnce("sideShaft", "侧井更安静。你屏息一下，噪声像被折起。");
        try{ unlockAchievement("发现：侧井"); }catch(e){}
      } else {
        log("你回到侧井。", "fade");
      }
    }

    btn("屏息", ()=>{
      const before = state.noise || 0;
      state.noise = Math.max(0, before - 3);
      log("你屏住呼吸。", "fade");
      log("噪声往下掉了几格。", "fade");
      save(); main();
    }, "primary");

    btn(sm.echoStone ? "回声石（已握过）" : "握一下回声石", ()=>{
      if (!sm.echoStone){
        sm.echoStone = true;
        log("你从碎石里挑出一块更冷的。", "fade");
        log("它在你掌心里回了一下：像有人敲了你一声。", "fade");
        addNoteOnce("echoStone", "回声石：握着时像握住一个没说出口的回答。");
        try{ unlockAchievement("握过回声石"); }catch(e){}
      } else {
        log("你握了一下那块回声石。", "fade");
        log("它仍然很冷。你仍然没有更勇敢。", "fade");
      }
      save(); main();
    }, "sub");

    btn("回去", exitSecretRoom, "sub");
  };

  // CH4：泵房
  CH_ACTIONS[4]["secret_pumpRoom"] = function(){
    setChapterSubtitle("泵房");
    const key = "c4_pumpRoom";
    const just = (state.flags && state.flags.justEnteredSecret === state.here);
    if (state.flags && just) state.flags.justEnteredSecret = null;

    const sm = ensureSecretMeta();

    if (just){
      const first = !secretVisited(key);
      if (first){
        markSecretVisited(key);
        log("你摸到阀门背后的门牌。", "fade");
        log("门牌不漂走，像一段故意留下的现实。", "fade");
        log("你推开门。水的重量忽然回来了。", "fade");
        addNoteOnce("pumpRoom", "泵房里有重量。你听见水被重新安排。");
        try{ unlockAchievement("发现：泵房"); }catch(e){}
      } else {
        log("泵房里仍然有重量。", "fade");
      }
    }

    btn(sm.pumpTurned ? "阀门（已转过）" : "转一下阀门", ()=>{
      log("你转阀门。", "fade");
      log("水在管道里换了一次方向。", "fade");
      if (!sm.pumpTurned){
        sm.pumpTurned = true;
        log("你忽然明白：方向不是为了抵达，只是为了不原地碎掉。", "fade");
      }
      save(); main();
    }, "primary");

    btn("把手指放进水里", ()=>{
      log("水很冷。", "fade");
      log("冷得像一条干净的线，穿过你。", "fade");
      save(); main();
    }, "sub");

    btn("回去", exitSecretRoom, "sub");
  };

  // CH5：后台
  CH_ACTIONS[5]["secret_backstage"] = function(){
    setChapterSubtitle("后台");
    const key = "c5_backstage";
    const just = (state.flags && state.flags.justEnteredSecret === state.here);
    if (state.flags && just) state.flags.justEnteredSecret = null;

    const sm = ensureSecretMeta();

    if (just){
      const first = !secretVisited(key);
      if (first){
        markSecretVisited(key);
        log("你掀开帘子。", "fade");
        log("帘子后面没有人。只有一排面具，像一排停在半空的呼吸。", "fade");
        log("有一张面具是空的。空得很认真。", "fade");
        addNoteOnce("backstage", "后台：面具挂成一排。空的那张最像你。");
        try{ unlockAchievement("发现：后台"); }catch(e){}
      } else {
        log("帘子后面仍然没有人。", "fade");
      }
    }

    btn(sm.emptyMask ? "空面具（你试过了）" : "试戴空面具", ()=>{
      if (!sm.emptyMask){
        sm.emptyMask = true;
        log("你把空面具戴上。", "fade");
        log("它没有形状，但它知道你的脸。", "fade");
        log("你忽然觉得，自己可以不解释。", "fade");
        addNoteOnce("emptyMask", "空面具：戴上时，你允许自己不解释。");
      } else {
        log("你又把空面具戴上。", "fade");
        log("它还是空的。你还是会痛。", "fade");
      }
      save(); main();
    }, "primary");

    btn("把帘子放下来", ()=>{
      log("你把帘子放下来。", "fade");
      log("帘子落下时，灰尘像一阵很小的掌声。", "fade");
      save(); main();
    }, "sub");

    btn("回去", exitSecretRoom, "sub");
  };

  // CH6：休息室（拨号解锁结局）
  CH_ACTIONS[6]["secret_staffRoom"] = function(){
    setChapterSubtitle("休息室");
    const key = "c6_staffRoom";
    const just = (state.flags && state.flags.justEnteredSecret === state.here);
    if (state.flags && just) state.flags.justEnteredSecret = null;

    const sm = ensureSecretMeta();

    if (just){
      const first = !secretVisited(key);
      if (first){
        markSecretVisited(key);
        log("你推开那扇休息室门。", "fade");
        log("空气里有旧纸和冷茶的味道。", "fade");
        log("桌上有一部电话。电话像一块被忘在梦里的现实。", "fade");
        addNoteOnce("staffRoom", "休息室里有电话。你可以拨一次。拨出去的不会回来，但会留下回声。");
        try{ unlockAchievement("发现：休息室"); }catch(e){}
      } else {
        log("电话还在桌上。", "fade");
      }
    }

    btn(sm.dialedOnce ? "你已经拨过一次" : "拨一次号码", ()=>{
      if (sm.dialedOnce){
        log("你已经拨过一次了。", "fade");
        log("那声“嘟”还在你的骨头里。", "fade");
        save(); main();
        return;
      }
      log("你把听筒拿起来。", "fade");
      log("拨号音很轻，像有人不敢打扰你。", "fade");
      save(); main();
    }, "primary");

    if (!sm.dialedOnce){
      btn("拨给自己", ()=>{
        sm.dialedOnce = true;
        sm.dialChoice = "self";
        log("你拨给自己。", "fade");
        log("对面响了一声，然后安静。", "fade");
        log("你听见自己的呼吸被放大，像有人替你保管。", "fade");
        try{ unlockAchievement("你拨过一次号码"); }catch(e){}
        save(); main();
      }, "sub");

      btn("拨给陌生人", ()=>{
        sm.dialedOnce = true;
        sm.dialChoice = "stranger";
        log("你拨给一个你不认识的人。", "fade");
        log("对面没有接。", "fade");
        log("但你忽然不那么怕自己说错话了。", "fade");
        try{ unlockAchievement("你拨过一次号码"); }catch(e){}
        save(); main();
      }, "sub");

      btn("拨给空白", ()=>{
        sm.dialedOnce = true;
        sm.dialChoice = "blank";
        log("你拨给空白。", "fade");
        log("空白没有挂断你。", "fade");
        log("它只是一直等。", "fade");
        try{ unlockAchievement("你拨过一次号码"); }catch(e){}
        save(); main();
      }, "sub");
    }

    btn("回去", exitSecretRoom, "sub");
  };

  // CH7：堤下
  CH_ACTIONS[7]["secret_breakwater"] = function(){
    setChapterSubtitle("堤下");
    const key = "c7_breakwater";
    const just = (state.flags && state.flags.justEnteredSecret === state.here);
    if (state.flags && just) state.flags.justEnteredSecret = null;

    const sm = ensureSecretMeta();

    if (just){
      const first = !secretVisited(key);
      if (first){
        markSecretVisited(key);
        log("你沿着海堤下去。", "fade");
        log("潮声更近。石头的冷贴在你衣服上。", "fade");
        log("这里没有路标。这里也不需要。", "fade");
        addNoteOnce("breakwater", "堤下：潮声更近。你把手伸进石缝，摸到一点盐。盐像一句很短的安慰。");
        try{ unlockAchievement("发现：堤下"); }catch(e){}
      } else {
        log("潮声还在。", "fade");
      }
    }

    btn(sm.breakwaterTouched ? "石缝（你摸过了）" : "把手伸进石缝", ()=>{
      if (!sm.breakwaterTouched){
        sm.breakwaterTouched = true;
        log("你把手伸进石缝。", "fade");
        log("盐粘在指腹上。", "fade");
        log("你忽然觉得：十秒也算抵达。", "fade");
      } else {
        log("你又摸到那一点盐。", "fade");
        log("它仍然冷。", "fade");
      }
      save(); main();
    }, "primary");

    btn("把耳朵贴在石头上", ()=>{
      log("你把耳朵贴在石头上。", "fade");
      log("你听见海，也听见更小的声音。", "fade");
      log("那更小的声音像你自己。", "fade");
      save(); main();
    }, "sub");

    btn("回去", exitSecretRoom, "sub");
  };
  // ====== 覆盖：main（序章走原版；其他章走独立分发） ======
  function chTitleLine(){
    const ch = curChapter();
    const meta = CHAPTER_META[ch] || {title:""};
    const phase = meta.phase ? (" · " + meta.phase) : "";
    return `${meta.title}${phase}`;
  }

    // ====== 章内机制：扩写版（每章独占规则 + 不卡关提示） ======
  function ensureChMeta(key, def){
    state.meta = state.meta || {};
    if (!state.meta[key]) state.meta[key] = def;
    return state.meta[key];
  }

  // ====== 轻量 NPC 记录（用于“图鉴”展示） ======
  function markMetNPC(name){
    try{
      state.meta = state.meta || {};
      state.meta.metNPC = state.meta.metNPC || {};
      state.meta.metNPC[name] = true;
    }catch(e){}
  }

  // ====== 隐藏房间（不在地图上：靠“环顾/触摸/机制”露出） ======
  function ensureSecretMeta(){
    state.meta = state.meta || {};
    state.meta.secret = state.meta.secret || { unlocked:{}, visited:{}, dialedOnce:false };
    return state.meta.secret;
  }
  function secretUnlocked(key){
    const s = ensureSecretMeta();
    return !!(s.unlocked && s.unlocked[key]);
  }
  function secretVisited(key){
    const s = ensureSecretMeta();
    return !!(s.visited && s.visited[key]);
  }
  function unlockSecret(key, hintLine){
    const s = ensureSecretMeta();
    if (s.unlocked[key]) return false;
    s.unlocked[key] = true;
    if (hintLine) log(hintLine, "fade");
    save();
    return true;
  }
  function markSecretVisited(key){
    const s = ensureSecretMeta();
    s.visited[key] = true;
  }
  function isSecretHere(){
    return typeof state.here === "string" && state.here.indexOf("secret_") === 0;
  }
  function enterSecretRoom(secretHere){
    state.flags = state.flags || {};
    state.flags.secretReturn = state.flags.secretReturn || {};
    state.flags.secretReturn.here = state.here;
    state.flags.secretReturn.chapter = curChapter();
    state.here = secretHere;
    state.flags.justEnteredSecret = secretHere;
    save(); main();
  }
  function exitSecretRoom(){
    const ret = (state.flags && state.flags.secretReturn && state.flags.secretReturn.here) ? state.flags.secretReturn.here : "road";
    state.here = ret;
    if (state.flags) {
      state.flags.secretReturn = null;
      state.flags.justEnteredSecret = null;
    }
    save(); main();
  }

  const SECRET_DEF = [
    {
      key:"c1_glassBack",
      ch:1,
      secretHere:"secret_glassBack",
      entrances:["water"],
      button:"顺着那道缝潜进去",
      req: ()=>{ const m = ensureChMeta("ch1",{breaths:0}); return (m.breaths||0) >= 3; },
      chance:0.18,
      hint:"你在水面下看到一道比雾更薄的缝。"
    },
    {
      key:"c2_backpage",
      ch:2,
      secretHere:"secret_backpage",
      entrances:["diner","inn"],
      button:"把书脊掰开一点",
      req: ()=>{ const m = ensureChMeta("ch2",{words:[]}); return (m.words||[]).length >= 2; },
      chance:0.16,
      hint:"你发现那本书有一页不肯正面朝上。"
    },
    {
      key:"c3_sideShaft",
      ch:3,
      secretHere:"secret_sideShaft",
      entrances:["arcade"],
      button:"顺着回声下去",
      req: ()=>{ const m = ensureChMeta("ch3",{scans:0}); return (m.scans||0) >= 2 && (state.noise||0) <= 6; },
      chance:0.16,
      hint:"你听见一条回声没有回来的路。"
    },
    {
      key:"c4_pumpRoom",
      ch:4,
      secretHere:"secret_pumpRoom",
      entrances:["market"],
      button:"摸到泵房的门",
      req: ()=>{ const m = ensureChMeta("ch4",{flips:0}); return (m.flips||0) >= 1; },
      chance:0.14,
      hint:"你在阀门背后摸到一块不会漂走的门牌。"
    },
    {
      key:"c5_backstage",
      ch:5,
      secretHere:"secret_backstage",
      entrances:["market"],
      button:"掀开帘子",
      req: ()=>{ const m = ensureChMeta("ch5",{distinct:0}); return (m.distinct||0) >= 2; },
      chance:0.14,
      hint:"你看见摊位后面有一块帘子，帘子不属于任何摊主。"
    },
    {
      key:"c6_staffRoom",
      ch:6,
      secretHere:"secret_staffRoom",
      entrances:["market"],
      button:"推开休息室门",
      req: ()=>{ const m = ensureChMeta("ch6",{clips:0}); return (m.clips||0) >= 2; },
      chance:0.14,
      hint:"你在时刻表的背面听见一声很轻的电话铃。"
    },
    {
      key:"c7_breakwater",
      ch:7,
      secretHere:"secret_breakwater",
      entrances:["water","road"],
      button:"沿堤下去",
      req: ()=>{ const m = ensureChMeta("ch7",{tunedCount:0}); return (m.tunedCount||0) >= 2; },
      chance:0.12,
      hint:"你在海堤边缘看见一条往下的台阶，像给谁留的。"
    }
  ];

  function maybeRevealSecret(ch, here){
    if (isSecretHere()) return;
    for (const d of SECRET_DEF){
      if (d.ch !== ch) continue;
      if (d.entrances && d.entrances.indexOf(here) < 0) continue;
      if (secretUnlocked(d.key)) continue;
      let ok = true;
      try{ ok = d.req ? !!d.req() : true; }catch(e){ ok = false; }
      if (!ok) continue;
      if (Math.random() < (d.chance || 0.12)){
        unlockSecret(d.key, d.hint);
        break;
      }
    }
  }

  function renderSecretEntranceButton(){
    const ch = curChapter();
    const here = state.here;
    if (isSecretHere()) return;
    for (const d of SECRET_DEF){
      if (d.ch !== ch) continue;
      if (!secretUnlocked(d.key)) continue;
      if (d.entrances && d.entrances.indexOf(here) < 0) continue;
      const cls = secretVisited(d.key) ? "ghost" : "sub";
      btn(d.button || "顺着那道缝走", ()=>enterSecretRoom(d.secretHere), cls);
      break;
    }
  }
  // ====== 章节单次怪事（更意识流，且不会刷屏） ======
const CH_WEIRD_ONCE = {
  1: [
    { id:"c1_glass_person", place:null, lines:[
      "你走过一面玻璃。",
      "玻璃里的人没跟上你。",
      "你没回头。"
    ]},
    { id:"c1_tower_cold", place:"arcade", lines:[
      "镜塔门口的风很轻。",
      "你袖口里忽然有个数字在发冷。"
    ]}
  ],
  2: [
    { id:"c2_word_fall", place:null, lines:[
      "有个词从你衣角掉下来。",
      "你捡起，它写着：继续。"
    ]},
    { id:"c2_staple_name", place:"inn", lines:[
      "装订机咬合一下。",
      "像有人把你的名字订回页边。"
    ]}
  ],
  3: [
    { id:"c3_echo_first", place:null, lines:[
      "你还没说话，回声先替你说了。",
      "它说：嗯。"
    ]},
    { id:"c3_drip_count", place:"water", lines:[
      "滴水像在数你。",
      "数到一半，又停了。"
    ]}
  ],
  4: [
    { id:"c4_direction_slip", place:null, lines:[
      "方向掉在地上，滚了两圈。",
      "你没捡。你让它自己回去。"
    ]},
    { id:"c4_fish_above", place:"arcade", lines:[
      "你抬头，一条鱼从上面游过。",
      "它的腹部朝着你的脚。"
    ]}
  ],
  5: [
    { id:"c5_mask_smell", place:null, lines:[
      "你闻到一张面具的味道。",
      "像你以前用过的那种。",
      "你皱了下鼻子，继续走。"
    ]},
    { id:"c5_gate_eyes", place:"arcade", lines:[
      "检票口的眼神落在你手背上。",
      "像在找一张不存在的票。"
    ]}
  ],
  6: [
    { id:"c6_screen_repeat", place:null, lines:[
      "电子屏闪了一下。",
      "时间跳了一秒，又假装没跳。"
    ]},
    { id:"c6_white_line_breath", place:"inn", lines:[
      "白线轻轻起伏。",
      "像在呼吸。"
    ]}
  ],
  7: [
    { id:"c7_shell_broadcast", place:"water", lines:[
      "你把贝壳贴到耳边。",
      "里面不是海声，是很轻的广播噪音。"
    ]},
    { id:"c7_lighthouse_sweep", place:"arcade", lines:[
      "灯塔的光扫过海面。",
      "你忽然想起：广播也会扫过你。"
    ]}
  ]
};

function maybeWeirdOnceOnArrive(ch, place){
  try{
    if (!ch || ch === 0) return;
    const list = CH_WEIRD_ONCE[ch];
    if (!list || !list.length) return;

    state.flags = state.flags || {};
    state.flags.weirdOnceSeen = state.flags.weirdOnceSeen || {};
    const seen = state.flags.weirdOnceSeen;

    const candidates = list.filter(ev => ev && !seen[ev.id] && (!ev.place || ev.place === place));
    if (!candidates.length) return;

    // 极低概率：到达时偶尔才触发
    if (!chance(0.12)) return;

    const ev = rand(candidates);
    seen[ev.id] = true;
    (ev.lines || []).forEach(ln => ln && log(ln, "fade"));
  }catch(e){}
}

if (!window.markMetNPC) window.markMetNPC = markMetNPC;

  // ====== 内容扩展：鱼价表 / 物品定义（不改你原文本，只加数据） ======
  function addFishPrices(map){
    try{
      if (typeof FISH_PRICE !== "undefined" && FISH_PRICE && typeof FISH_PRICE === "object"){
        Object.keys(map).forEach(k=>{ if (FISH_PRICE[k]==null) FISH_PRICE[k] = map[k]; });
      }
    }catch(e){}
  }
  function addItemDefs(list){
    try{
      if (typeof ITEM_DB === "undefined" || !ITEM_DB || !Array.isArray(ITEM_DB)) return;
      list.forEach(d=>{
        try{
          if (!d || !d.name) return;
          if (typeof itemDef === "function" && itemDef(d.name)) return; // avoid duplicates
          ITEM_DB.push(d);
        }catch(e){}
      });
    }catch(e){}
  }

  // 额外鱼价（后续章用；不影响序章/第一章）
  addFishPrices({
    // CH2 反向图书馆
    "目录鱼":4, "书脊鳗":6, "页角鲫":3, "倒标鱼":5, "墨鳗":7, "空白鲤":6,
    // CH3 回声矿井
    "回声鳗":7, "盲矿鱼":5, "石纹鲤":4, "灰鳍鱼":6, "滴水鲫":3, "铁声鲶":8,
    // CH4 无重力水族馆
    "玻璃鱼":6, "倒游鱼":9, "漂浮鳅":5, "轻鳞鲈":7, "泡影鱼":4, "缸室鲤":6,
    // CH5 面具集市
    "笑面鲫":4, "冷面鲤":5, "假笑鲈":6, "面纹鳗":7, "茶色鳞鱼":4,
    // CH6 裂缝车站（更多是杂物，但也有鱼）
    "铁轨鱼":6, "站台鲫":4, "秒针鳗":8,
    // CH7 白噪海岸（现实的鱼）
    "小黄鱼":4, "沙丁鱼":3, "海鳗":6
  });

  // 常见杂物补全（让背包里显示得更清楚；可卖与否由 sell 决定）
  addItemDefs([
    {name:"线头", type:"misc", buy:0, sell:0, note:"一小段。够系住一个念头。", tags:["杂物"]},
    {name:"旧瓶盖", type:"misc", buy:0, sell:1, note:"边缘有牙印。", tags:["杂物"]},
    {name:"湿纸片", type:"misc", buy:0, sell:0, note:"字迹被水揉过。", tags:["杂物"]},
    {name:"旧硬币", type:"misc", buy:0, sell:1, note:"上面的年份看不清。", tags:["杂物"]},
    {name:"旧网片", type:"misc", buy:0, sell:1, note:"还记得水的形状。", tags:["杂物"]},
    {name:"树叶", type:"misc", buy:0, sell:0, note:"轻得像借来的。", tags:["杂物"]},
    {name:"空罐", type:"misc", buy:0, sell:0, note:"摇一摇，里面是风。", tags:["杂物"]},
    {name:"生锈的鱼钩", type:"misc", buy:0, sell:0, note:"你不想握太久。", tags:["杂物"]},
    {name:"塑料袋", type:"misc", buy:0, sell:0, note:"会在风里模仿一条鱼。", tags:["杂物"]},
    // CH2
    {name:"订书钉", type:"misc", buy:0, sell:0, note:"把两页纸扎在一起。", tags:["杂物"]},
    {name:"撕下的页角", type:"misc", buy:0, sell:0, note:"缺口像一个小小的原因。", tags:["杂物"]},
    {name:"空白标签", type:"misc", buy:0, sell:0, note:"贴在哪里都算数。", tags:["杂物"]},
    // CH3
    {name:"矿渣", type:"misc", buy:0, sell:0, note:"黑得很安静。", tags:["杂物"]},
    {name:"铁屑", type:"misc", buy:0, sell:0, note:"闪一下就不闪了。", tags:["杂物"]},
    {name:"小风铃", type:"misc", buy:0, sell:0, note:"一动就响。", tags:["杂物"]},
    // CH5
    {name:"面具碎片", type:"misc", buy:0, sell:0, note:"摸上去还像一张脸。", tags:["杂物"]},
    // CH6
    {name:"打孔纸屑", type:"misc", buy:0, sell:0, note:"圆圆的，像被打掉的秒。", tags:["杂物"]},
    {name:"旧票根", type:"misc", buy:0, sell:1, note:"边缘还留着车站的热。", tags:["杂物"]},
    // 章门牌/票（不卖）
    {name:"镜塔门牌", type:"meta", buy:0, sell:0, note:"写着『2』。", tags:["偏移"]},
    {name:"矿井碎票", type:"meta", buy:0, sell:0, note:"写着『3』。潮湿。", tags:["偏移"]},
    {name:"无重力门牌", type:"meta", buy:0, sell:0, note:"写着『4』。轻。", tags:["偏移"]},
    {name:"面具线头", type:"meta", buy:0, sell:0, note:"写着『5』。像一截绷紧的笑。", tags:["偏移"]},
    {name:"车站残票", type:"meta", buy:0, sell:0, note:"写着『6』。边缘发白。", tags:["偏移"]},
    {name:"海边车票", type:"meta", buy:0, sell:0, note:"写着『7』。", tags:["偏移"]},
    // CH6 机制用
    {name:"秒针碎片", type:"meta", buy:0, sell:0, note:"你剪掉的十秒留下来的。", tags:["偏移"]}
  ]);

  // ====== 每章“走路”文案池（让路的质感逐章变化） ======
  const WALK_POOLS = {
    2: {
      base:{
        dawn:["你走进一条倒着亮的走廊。","清晨像一页被翻到背面。","你听见纸摩擦纸的声音。"],
        day:["白天很安静，安静得像书页自己在呼吸。","你走着，像在读一段没有句号的句子。","你踩到地上的页码，它往后退了一格。"],
        dusk:["黄昏把字迹揉开。你不去抹。","你走过一排空书架，像走过一排沉默。","光线在纸上变软，像要睡。"],
        night:["夜里每一步都像翻页。","你听见远处有人合上一本书，声音很轻。","你走着，影子像一条书脊。"]
      },
      add:{
        any:["你在口袋里摸到一点纸屑。","空气里有墨味，但不脏。","你想起一个词，没想起它的意思。","你把呼吸放轻，像怕惊动句子。"],
        weird:["你看见一行字从墙上掉下来。\n你没去捡。","你听见自己的名字被念了一遍。\n但音节不对。"]
      }
    },
    3: {
      base:{
        dawn:["矿道的清晨没有光，只有更冷的湿。","你走着，鞋底磨出一点回声。","你把手贴在墙上，墙比你更稳。"],
        day:["你走过一段黑。黑里有水声。","白天在这里等于不那么冷。","你走着，像把自己借给矿道。"],
        dusk:["黄昏像一层灰。灰落在你肩上。","你听见滴水变慢，像有人在数。","你走过弯，回声跟着转。"],
        night:["夜把矿道拉得更长。","你停一下，回声也停一下。","你走着，像在把一段旧话走完。"]
      },
      add:{
        any:["铁味贴在舌尖。","你捡起一粒小石子，又放回去。","风从缝里钻出来，像一口气。","你听见远处有人敲了一下。"],
        weird:["回声晚了半拍才回来。\n像有人替你犹豫。","你听见自己在很远的地方走路。\n但你明明在这里。"]
      }
    },
    4: {
      base:{
        dawn:["清晨的水族馆像一只没关好的玻璃盒。","你往前走，脚下像没有承诺。","你听见气泡声，很干净。"],
        day:["白天亮得太均匀。你找不到阴影。","你走着，像在学一套新的方向。","玻璃后面有鱼影，像在看你。"],
        dusk:["黄昏把玻璃变成镜子。","你走过一排缸室，像走过一排梦。","你忽然觉得自己很轻。"],
        night:["夜里，灯比鱼更安静。","你听见过滤器的声音，像一段规矩的呼吸。","你走着，像怕自己飘起来。"]
      },
      add:{
        any:["你把重心放低，又觉得可笑。","空气里没有潮气，只有冷。","你看见一条鱼倒着游，像在反驳世界。","你抬头确认天花板还在。"],
        weird:["你刚想转身，方向先转了。\n你只好跟着。","你看见自己在玻璃里漂了一瞬。\n然后又落回鞋里。"]
      }
    },
    5: {
      base:{
        dawn:["清晨的人群很少，但面具已经在。","你走进一条挂满脸的街。","摊位还没热，眼神已经热了。"],
        day:["白天把每张脸都照得很清楚。","你走着，像在挑一种说话方式。","笑声和叫卖声挤在一起。"],
        dusk:["黄昏把面具的影子拉长。","你走过一排灯笼，像走过一排借来的心情。","风里有茶香。"],
        night:["夜市亮起来，人也亮起来。","你听见打孔的声音，像在给时间盖章。","你走着，像怕被认出。"]
      },
      add:{
        any:["你闻到糖和汗混在一起。","有只手把面具递到你面前，又收回去。","你忽然很想安静。","你把视线放低，路就容易一些。"],
        weird:["你看见一张面具眨了眨眼。\n你假装没看见。","你听见有人叫你。\n你回头，却没人。"]
      }
    },
    6: {
      base:{
        dawn:["车站的清晨像没刷新完的屏幕。","你走着，广播声在天花板里回旋。","铁轨很冷，冷得像一句拒绝。"],
        day:["白天的时刻表还是那一分钟。","你走过人群的缝隙，像走过一条裂痕。","你听见检票声，很规矩。"],
        dusk:["黄昏让站台更空。","你看见远处的车灯，又像幻觉。","你走着，像在把后悔叠好。"],
        night:["夜里每个出口都像另一个出口。","你走着，鞋跟敲出一段短短的节拍。","风从隧道里吹出来，带着旧票的味道。"]
      },
      add:{
        any:["你摸到口袋里有一截打孔的纸屑。","屏幕闪一下，又停回原处。","有人从你身边掠过，像剪掉的一秒。","你把呼吸放慢，怕把裂缝吹大。"],
        weird:["你看见自己的影子提前走了一步。\n你追不上。","你听见广播念出一个你没去过的站名。\n却像在等你。"]
      }
    },
    7: {
      base:{
        dawn:["清晨的海边很空，空得像刚被擦过。","你走在潮线上，脚印很快被抹平。","风把盐味贴到你脸上。"],
        day:["白天的海很亮，亮得不解释。","你走着，浪声像背景，背景像事实。","你看见远处的小孩堆沙，又推倒。"],
        dusk:["黄昏把海收进一层灰蓝。","你走过一段湿沙，鞋底发出很轻的响。","灯塔开始亮，像只是例行。"],
        night:["夜里海更像声音。","你走着，白噪把所有想法磨平。","你停一下，浪也停不了。"]
      },
      add:{
        any:["你捡起一片贝壳，又放下。","塑料碎片在沙里闪一下。","你觉得自己一直想来的海，其实一直都在。","你把肩放松，风还是很大。"],
        weird:["你听见浪声里夹着一声很小的笑。\n你分不清是不是你。","你看见远处的海像一张白纸。\n你眨眼，它就恢复。"]
      }
    }
  };

  // ====== 每章水域 profile（钓鱼/杂物/印象池） ======
  const CH_WATER_PROFILES = {
    2: [
      {key:"page", name:"空白页水槽", catchRate:0.68,
        fish:[["目录鱼",10],["页角鲫",12],["倒标鱼",8],["空白鲤",6],["书脊鳗",4],["墨鳗",3]],
        junk:[["撕下的页角",10],["订书钉",6],["空白标签",6],["湿纸片",5],["旧硬币",2]],
        feel:["水面很平，像等你写。","有一点墨味浮上来，又散了。","你觉得手指被页码轻轻碰了一下。"],
        fail:["你收得太急了，字迹散掉了。","空白把你推开一点。"]
      },
      {key:"index", name:"字库倒印池", catchRate:0.62,
        fish:[["倒标鱼",12],["目录鱼",9],["书脊鳗",6],["墨鳗",5],["空白鲤",4]],
        junk:[["旧票根",2],["湿纸片",9],["旧网片",2],["线头",6]],
        feel:["水里像有一段目录在翻。","你听见很轻的翻页声。"],
        fail:["你看见一行字刚浮出就沉下去。"]
      },
      {key:"spine", name:"书脊边的浅水", catchRate:0.70,
        fish:[["页角鲫",14],["目录鱼",10],["空白鲤",5]],
        junk:[["撕下的页角",12],["线头",6],["旧瓶盖",3]],
        feel:["边缘的水更冷。","你觉得自己站得有点太靠近句子了。"],
        fail:["你收回线，只带上来一点纸屑。"]
      }
    ],
    3: [
      {key:"drip", name:"滴水洞", catchRate:0.58,
        fish:[["滴水鲫",14],["石纹鲤",10],["灰鳍鱼",8],["回声鳗",4]],
        junk:[["矿渣",12],["铁屑",6],["旧网片",1],["旧硬币",1],["线头",4]],
        feel:["水滴一声一声，把你也敲空一点。","你闻到很淡的铁味。"],
        fail:["你收得太快，回声没跟上来。"]
      },
      {key:"shaft", name:"竖井回水", catchRate:0.55,
        fish:[["盲矿鱼",12],["回声鳗",8],["铁声鲶",3],["灰鳍鱼",6]],
        junk:[["铁屑",10],["小风铃",2],["湿纸片",3],["旧瓶盖",2]],
        feel:["水面像在听你。","你觉得有东西在水下停住了一瞬。"],
        fail:["水把线轻轻吐回来。"]
      },
      {key:"rail", name:"沿轨积水", catchRate:0.60,
        fish:[["石纹鲤",12],["滴水鲫",10],["灰鳍鱼",6]],
        junk:[["矿渣",10],["线头",6],["旧票根",2],["旧硬币",1]],
        feel:["积水不深，但很冷。","你看见自己的影子被轨道切开。"],
        fail:["你只钓上来一段湿冷的风。"]
      }
    ],
    4: [
      {key:"tank", name:"缸室边", catchRate:0.66,
        fish:[["玻璃鱼",12],["漂浮鳅",10],["泡影鱼",10],["轻鳞鲈",6]],
        junk:[["旧瓶盖",3],["空罐",2],["湿纸片",4],["线头",6]],
        feel:["水很清。清得像不想留痕。","你看见气泡升起，又被灯吞掉。"],
        fail:["你收得太急，气泡先破了。"]
      },
      {key:"up", name:"上浮缸室（倒游）", catchRate:0.62,
        fish:[["倒游鱼",9],["玻璃鱼",10],["轻鳞鲈",7],["缸室鲤",6],["泡影鱼",6]],
        junk:[["面具碎片",1],["旧硬币",1],["湿纸片",3],["线头",6]],
        feel:["鱼倒着游，像在说：也可以这样。","你觉得自己也被水扶了一下。"],
        fail:["你看见倒影往上跑。你没抓住。"]
      },
      {key:"pipe", name:"过滤回流口", catchRate:0.60,
        fish:[["漂浮鳅",10],["缸室鲤",9],["泡影鱼",8],["玻璃鱼",6]],
        junk:[["生锈的鱼钩",2],["旧瓶盖",4],["线头",6],["湿纸片",4]],
        feel:["过滤器的声音把水分成很细的段。","你听见很规矩的呼吸。"],
        fail:["水声太规矩了，你找不到那个点。"]
      }
    ],
    5: [
      {key:"mirror", name:"试戴镜旁的水盆", catchRate:0.64,
        fish:[["笑面鲫",12],["冷面鲤",10],["假笑鲈",7],["面纹鳗",4]],
        junk:[["面具碎片",8],["线头",6],["湿纸片",4],["旧瓶盖",3]],
        feel:["水面像一面小镜子。","你在里面看见一张脸，又不是你。"],
        fail:["你收回线，只有一声很轻的笑。"]
      },
      {key:"tea", name:"茶摊边的小桶", catchRate:0.62,
        fish:[["茶色鳞鱼",12],["笑面鲫",8],["冷面鲤",6]],
        junk:[["旧硬币",2],["湿纸片",5],["线头",7]],
        feel:["茶香混在水汽里。","你觉得胃里也跟着热了一点。"],
        fail:["你只钓到一口热气。"]
      },
      {key:"crowd", name:"人群旁的浅水沟", catchRate:0.58,
        fish:[["假笑鲈",8],["面纹鳗",6],["冷面鲤",10]],
        junk:[["面具碎片",6],["旧票根",3],["打孔纸屑",8],["旧瓶盖",2]],
        feel:["水沟很浅，但很吵。","你听见打孔声比水声更清楚。"],
        fail:["你被人挤了一下，线歪了。"]
      }
    ],
    6: [
      {key:"gate", name:"闸机旁的积水", catchRate:0.56,
        fish:[["站台鲫",10],["铁轨鱼",6],["秒针鳗",3]],
        junk:[["旧票根",10],["打孔纸屑",10],["旧硬币",3],["线头",4]],
        feel:["积水里反着电子屏的光。","你觉得时间在这里会打滑。"],
        fail:["闸机响了一声，把你吓了一下。"]
      },
      {key:"track", name:"轨道缝里的水", catchRate:0.52,
        fish:[["铁轨鱼",9],["秒针鳗",4],["站台鲫",8]],
        junk:[["铁屑",8],["旧票根",6],["旧硬币",2],["湿纸片",3]],
        feel:["水很黑。黑得像没加载完。","你听见一声很短的广播。"],
        fail:["你收回线，只带上来一段冷风。"]
      },
      {key:"bench", name:"长椅下的小水洼", catchRate:0.60,
        fish:[["站台鲫",12],["铁轨鱼",5]],
        junk:[["旧票根",8],["打孔纸屑",10],["旧瓶盖",2]],
        feel:["小水洼很浅，但一直在。","你觉得有人刚坐过。"],
        fail:["你碰到了长椅，水晃了一下。"]
      }
    ],
    7: [
      {key:"shore", name:"潮线边", catchRate:0.70,
        fish:[["沙丁鱼",14],["小黄鱼",10],["海鳗",6],["鲻鱼",4]],
        junk:[["塑料袋",6],["旧瓶盖",4],["湿纸片",4],["贝壳",8]],
        feel:["浪声很普通。普通到像一直都在。","盐味贴上来。"],
        fail:["浪把线轻轻推回你手里。"]
      },
      {key:"break", name:"防波堤下", catchRate:0.64,
        fish:[["海鳗",10],["小黄鱼",9],["沙丁鱼",8],["海鲈",3]],
        junk:[["旧网片",3],["旧硬币",2],["塑料袋",5],["湿纸片",3]],
        feel:["浪拍在石头上，很响，又很快散。","你看见远处的灯塔。"],
        fail:["浪太用力了。你没抓住那个点。"]
      },
      {key:"quiet", name:"远一点的浅湾", catchRate:0.68,
        fish:[["小黄鱼",12],["沙丁鱼",10],["鲻鱼",6]],
        junk:[["贝壳",10],["塑料袋",3],["旧瓶盖",3],["湿纸片",2]],
        feel:["这里的风更大，浪更懒。","你站着，觉得自己被磨平一点。"],
        fail:["你把线收回来，今天先这样。"]
      }
    ]
  };

  // 让“贝壳”在背包里也有注释（只做展示，不影响卖价）
  addItemDefs([{name:"贝壳", type:"misc", buy:0, sell:0, note:"听不到海，但听得到你。", tags:["杂物"]}]);

  // 覆盖水域 profile：序章/第一章走原版；其他章走扩展表
  const BASE_CURRENT_WATER_PROFILE = window.currentWaterProfile;
  window.currentWaterProfile = function(){
    const ch = curChapter();
    if (ch >= 2 && CH_WATER_PROFILES[ch]){
      const list = CH_WATER_PROFILES[ch];
      // CH4：如果重力是 up，更倾向“倒游”缸室
      if (ch === 4){
        const m = (state.meta && state.meta.ch4) ? state.meta.ch4 : null;
        if (m && m.g === "up"){
          // 让倒游 profile 更常见
          const up = list.find(x=>x.key==="up");
          if (up && chance(0.55)) return up;
        }
      }
      const w = (state.stats && state.stats.walk) ? state.stats.walk : 0;
      const f = (state.stats && state.stats.fish) ? state.stats.fish : 0;
      const idx = (w + f + randInt(0, 3)) % list.length;
      return list[idx];
    }
    return (typeof BASE_CURRENT_WATER_PROFILE === "function") ? BASE_CURRENT_WATER_PROFILE() : null;
  };

  // 覆盖旅行文案：序章/第一章走原版；其他章使用对应文案池
  const BASE_START_TRAVEL = window.startTravel;
  window.startTravel = function(place){
    const ch = curChapter();
    if (ch === 0 || ch === 1 || !WALK_POOLS[ch]){
      return BASE_START_TRAVEL(place);
    }
    state.meta = state.meta || {};
    if (state.meta.travel && state.meta.travel.to === place) return;

    ensurePlaceMoods();

    const t = nowTimeInfo();
    const WB = WALK_POOLS[ch].base;
    const WA = WALK_POOLS[ch].add;

    const lines = [];
    lines.push(rand((WB && WB[t.seg]) || (WB && WB.day) || ["你走了一段。"]));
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
  };

  // 章节专用：走一段（避免其他章沿用序章路感）
  function chapterWalk(){
    const ch = curChapter();
    if (ch === 0 || ch === 1 || !WALK_POOLS[ch]){
      return (typeof window.walk === "function") ? window.walk() : null;
    }

    decayStats();
    state.stats = state.stats || {};
    state.stats.walk = (state.stats.walk||0) + 1;

    // 徒步推进游戏时间（让“走路”像走路）
    const urge = Number(state.urgeStacks||0);
    const fast = (urge > 0) && chance(0.55 + 0.10*urge);
    if (fast) state.urgeStacks = Math.max(0, urge - 1);
    try{ if (typeof advanceGameMinutes === "function") advanceGameMinutes(fast ? randInt(14,20) : randInt(18,28)); }catch(e){}

    // 旅程系统（里程/天气/负重）
    let jinfo = null;
    try{
      if (window.Journey && typeof window.Journey.stride === "function"){
        jinfo = window.Journey.stride({ fast, silent:false });
      }
    }catch(e){}

    const t = nowTimeInfo();
    const WB = WALK_POOLS[ch].base;
    const WA = WALK_POOLS[ch].add;

    const basePool = (WB && WB[t.seg]) || (WB && WB.day) || ["你走了一段。"];
    try{
      log((typeof pickNonRepeat==='function') ? pickNonRepeat(`chwalk_${ch}_${t.seg||'day'}`, basePool) : rand(basePool));
    } catch (e){
      log(rand(basePool));
    }

    if (WA && WA.any && chance(0.45)){
      const p = WA.any;
      try{
        log((typeof pickNonRepeat==='function') ? pickNonRepeat(`chwalk_${ch}_any`, p) : rand(p), "fade");
      } catch (e){
        log(rand(p), "fade");
      }
    }
    if (t.weird && WA && WA.weird && chance(0.07)){
      const p = WA.weird;
      try{
        log((typeof pickNonRepeat==='function') ? pickNonRepeat(`chwalk_${ch}_weird`, p) : rand(p), "fade");
      } catch (e){
        log(rand(p), "fade");
      }
    }

    // 天气/路标/负重的轻提示（不打断）
    if (jinfo){
      if (jinfo.weatherLine) log(jinfo.weatherLine, "fade");
      if (jinfo.markerLine) log(jinfo.markerLine, "fade");
      if (jinfo.heavyLine) log(jinfo.heavyLine, "fade");
      if (jinfo.shoeLine) log(jinfo.shoeLine, "fade");
      if (fast && chance(0.45)) log("你今天走得快一点。", "fade");
    }

    // 剧情路标：每章只给一次，起到“为什么要继续走”的支撑
    try{
      state.meta = state.meta || {};
      state.meta._chWalkCount = state.meta._chWalkCount || {};
      state.meta._nudgeSeen = state.meta._nudgeSeen || {};
      state.meta._chWalkCount[ch] = (state.meta._chWalkCount[ch]||0) + 1;
      const seenKey = `ch${ch}`;
      if (!state.meta._nudgeSeen[seenKey] && state.meta._chWalkCount[ch] >= 2 && chance(0.18)){
        const np = WALK_NUDGE[ch] || WALK_NUDGE[0];
        if (np && np.length){
          log((typeof pickNonRepeat==='function') ? pickNonRepeat(`nudge_${ch}`, np) : rand(np), "fade");
          state.meta._nudgeSeen[seenKey] = true;
        }
      }
    } catch (e){ /* ignore */ }

    // 卡关时的一点软提示（不直接给答案）
    try{ maybeChapterStuckNudge(ch); }catch(e){}

    if (chance(0.02)) { state.coins = (state.coins||0) + 1; log("你在路边捡到一枚硬币。", "fade"); }

    // 补齐解锁，防止玩家因为太早进后续章而看不到地点列表
    state.dirs = state.dirs || { road:true };
    const w = state.stats.walk||0;
    if (w>=2) state.dirs.water = true;
    if (w>=4) state.dirs.market = true;
    if (w>=6) state.dirs.diner = true;
    if (w>=8) state.dirs.arcade = true;
    state.dirs.inn = true; // 安全屋永远可回

    save(); main();
  }

// ====== 软提示：每章“卡住”时给一点点方向（不直接给答案） ======
function maybeChapterStuckNudge(ch){
  if (!ch || ch <= 1) return;

  state.meta = state.meta || {};
  state.meta._stuckSeen = state.meta._stuckSeen || {};
  const seen = state.meta._stuckSeen;

  const w = (state.meta._chWalkCount && state.meta._chWalkCount[ch]) ? state.meta._chWalkCount[ch] : 0;

  // CH2：需要先拿词，再塞回标牌门
  if (ch === 2){
    const m = ensureChMeta("ch2", { words: [], doorProgress:0, tries:0, opened:false });
    if (!m.opened && invCount("矿井碎票")<=0){
      if (!seen.ch2_need_word && w >= 4 && (!m.words || m.words.length===0)){
        seen.ch2_need_word = true;
        log("你想说点什么。这里却只让你拿着一个词。", "fade");
      } else if (!seen.ch2_need_insert && w >= 6 && (m.words||[]).length>0 && (m.tries||0)===0){
        seen.ch2_need_insert = true;
        log("词在手心出汗。你想起标牌门那条狭窄的槽。", "fade");
      }
    } else if (!seen.ch2_door_wind && w >= 6){
      seen.ch2_door_wind = true;
      log("门后有风。你站久了，风会先走。", "fade");
    }
    return;
  }

  // CH3：敲墙/降噪
  if (ch === 3){
    const m = ensureChMeta("ch3", { noise:0, scans:0, got:false });
    if (!m.got && invCount("无重力门牌")<=0){
      if (!seen.ch3_ping && w >= 4 && (m.scans||0)===0){
        seen.ch3_ping = true;
        log("你可以敲一下墙。让回声先替你说。", "fade");
      } else if (!seen.ch3_silence && w >= 6 && (m.noise||0) >= 4){
        seen.ch3_silence = true;
        log("噪声太近了。去静默点把呼吸放慢。", "fade");
      }
    }
    return;
  }

  // CH4：翻转到 up 再去穹顶
  if (ch === 4){
    const m = ensureChMeta("ch4", { g:"down", flips:0, done:false });
    if (!m.done && invCount("面具线头")<=0){
      if (!seen.ch4_flip && w >= 4 && (m.flips||0)===0){
        seen.ch4_flip = true;
        log("阀门还在。你可以把方向换一下。", "fade");
      } else if (!seen.ch4_up && w >= 6 && m.g !== "up"){
        seen.ch4_up = true;
        log("你需要一次朝上的重力，才能摸到穹顶边缘。", "fade");
      }
    }
    return;
  }

  // CH5：换两张面具更有效
  if (ch === 5){
    const m = ensureChMeta("ch5", { mask:null, dur:0, passed:0, distinct:0, got:false, seen:{} });
    if (!m.got && invCount("车站残票")<=0){
      if (!seen.ch5_mask && w >= 3 && !m.mask){
        seen.ch5_mask = true;
        log("检票口不认你。它只认你戴的那张脸。", "fade");
      } else if (!seen.ch5_swap && w >= 6 && m.mask && (m.distinct||0) < 2){
        seen.ch5_swap = true;
        log("换一张面具，再过一次。你会更快听见闸机放行。", "fade");
      }
    }
    return;
  }

  // CH6：先做选择存快照，再剪十秒；裂痕高就修复
  if (ch === 6){
    const m = ensureChMeta("ch6", { timeline:[], cracks:0, shards:0, ticket:false, local:{} });
    if (!m.ticket && invCount("海边车票")<=0){
      if (!seen.ch6_snapshot && w >= 3 && (!m.timeline || m.timeline.length===0)){
        seen.ch6_snapshot = true;
        log("先做一个选择。把最近十秒存下来。", "fade");
      } else if (!seen.ch6_clip && w >= 5 && (m.timeline||[]).length>0 && (m.shards||0)===0){
        seen.ch6_clip = true;
        log("剪掉十秒。碎片会掉下来。", "fade");
      } else if (!seen.ch6_repair && w >= 6 && (m.cracks||0) >= 3){
        seen.ch6_repair = true;
        log("裂痕太多了。去白线修复点站一会儿。", "fade");
      }
    }
    return;
  }

  // CH7：调谐三层，再坐十秒
  if (ch === 7){
    const m = ensureChMeta("ch7", { layer:"现实", tuned:{}, sat:false });
    const tunedCount = Object.keys(m.tuned||{}).length;
    if (!m.sat){
      if (!seen.ch7_tune && w >= 3 && tunedCount === 0){
        seen.ch7_tune = true;
        log("你还可以调一调注意力。别急着问海。", "fade");
      } else if (!seen.ch7_sit && w >= 5 && tunedCount >= 3){
        seen.ch7_sit = true;
        log("长椅在那边。你可以坐十秒。", "fade");
      }
    }
    return;
  }
}

  // ====== 通用：轻量“环顾/听一听”池（增加每章文本量） ======
  const LOOK_POOL = {
    1:{
      road:["雾在路边起起伏伏，像有人刚擦过又停手。","你听见远处有铁桶轻轻碰了一下。","城的边缘很薄，像一层水汽。"],
      water:["水面像一块被揉过的镜子。","你看见倒影慢半拍才跟上你。","湿气贴在鼻尖，像一句很短的提醒。"],
      market:["摊位上没有名字，只有呼吸。","有人把玻璃擦得很用力，像在擦掉一个决定。","雾邮戳的红色很淡。"],
      diner:["碗碰到桌面时发出很轻的声音。","热气把你拉回一点。","有人咳了一声，又马上收回去。"],
      arcade:["镜塔里很安静，安静得像还没决定要不要亮灯。","门牌的冷意一直在。","你看见自己的影子被玻璃切开。"],
      inn:["床单很干。干得像不想留痕。","你把手放在枕头上，觉得自己也能被放好。","窗外的雾把灯吃掉一半。"]
    },
    2:{
      road:["你看见一行字从墙上滑过去。","空气里有墨味，但不脏。","这里的安静像被装订过。"],
      water:["空白不是没有内容，只是还没轮到你。","你想写一句话，又把它吞回去。","水面很平，像在等。"],
      market:["有人在卖空白标签。你想买一张贴在自己额头上。","你听见订书钉落下的声音，很轻。","这里的叫卖像把词借出去。"],
      diner:["你抄一行字，手指变得更安静。","热气把纸屑粘在碗边。","有人把书页当餐巾。"],
      arcade:["标牌门站得很直，像不肯弯。","它的槽位是空的。空得很认真。","你觉得它在等一个常用的词。"],
      inn:["借阅处的灯很旧，但还亮。","你把词放在桌上，它们就安静一些。","有人在归档你没说出口的那句。"]
    },
    3:{
      road:["矿道的风像一口气，从缝里钻出来。","你听见滴水把时间打孔。","黑暗没有敌意，只是很慢。"],
      water:["滴水一滴一滴，把你也敲空一点。","你觉得回声先你一步抵达水面。","你听见铁味在水里融开。"],
      market:["竖井里有风，像有人替你叹气。","你看见一盏灯摇了一下，又稳住。","这里的杂物都带着回声。"],
      diner:["你坐下，回声也坐下。","碗里盛着热气，热气盛着一点安静。","你听见远处有人敲了一下。"],
      arcade:["你贴墙听回响，回响贴着你。","你觉得墙在记你的形状。","你敲一下，黑里就亮一点点。"],
      inn:["静默点很窄，但够用。","你屏住呼吸，回声就少一点。","你觉得自己能把噪声放下。"]
    },
    4:{
      road:["你抬头确认天花板还在。","方向像被洗过一次。","你看见鱼影从玻璃后面穿过去。"],
      water:["气泡轻轻爆开，像一句没说出口的话。","水很清。清得像不想留痕。","你看见一条鱼倒着游。"],
      market:["阀门很小，却管方向。","有人把一串扣子摆得很直。","你听见过滤器的声音，很规矩。"],
      diner:["你端起杯子，杯子却像要往上漂。","热气往上冒，方向也跟着上去。","你把重心放低，又觉得可笑。"],
      arcade:["穹顶像一只倒扣的碗。","你往上漂，像在学一种新走法。","玻璃后面的海是假的，但风是真的。"],
      inn:["你靠着墙，确认自己还有重量。","你闭眼一下，方向就少一点。","你把手贴在栏杆上，抓到一点真实。"]
    },
    5:{
      road:["人群的脚步很具体。具体到让你想逃。","叫卖声像把脸递给你。","你闻到茶香和汗混在一起。"],
      water:["试戴镜把你还给你，又拿走一点。","水面里有一张脸，你不确定是不是你。","你看见一枚面具碎片漂一下又沉。"],
      market:["面具挂成一排，像一排借来的性格。","面具匠的手很快，像在缝合空气。","你听见打孔声很规矩。"],
      diner:["茶摊阿姨把杯子放下，声音很轻。","你喝一口热的，胃里安静一下。","有人笑得很响，像在遮掩。"],
      arcade:["检票口的眼神很稳。","你觉得它只认面具，不认你。","你把票根捏紧，纸在发热。"],
      inn:["你摘下面具喘口气。","没有面具的时候，你反而更像一个人。","你听见自己的呼吸，突然很清楚。"]
    },
    6:{
      road:["电子屏停在同一分钟，像不肯走。","广播念了一遍站名，又忘了。","你看见裂缝像一条细细的路。"],
      water:["闸机旁的积水反着光。","你觉得时间在这里会打滑。","打孔纸屑像被打掉的秒。"],
      market:["时刻表的字像没刷新完。","修表人的手很稳，稳得像不怕后悔。","你看见旧票根的边缘发白。"],
      diner:["长椅很冷，但能坐。","你把后悔叠好，放在腿上。","有人从你身边掠过，像剪掉的一秒。"],
      arcade:["出口很多，但都像出口。","你走到门口，又回头看一眼屏幕。","你觉得自己被一段十秒追着跑。"],
      inn:["白线很细，但很可靠。","你站上去，裂痕就不扩。","你觉得可以把碎秒放下。"]
    },
    7:{
      road:["风把盐味贴到你脸上。","浪声很普通。普通到像一直都在。","你看见远处的人影很小。"],
      water:["你踩沙，鞋里进了点水。","你捡起一片贝壳，又放下。","塑料碎片在沙里闪一下。"],
      market:["冰棍柜很小，但很亮。","你听见零钱碰撞，很清脆。","卖水的人不催你。"],
      diner:["你听浪。浪声不解释任何事。","你觉得自己一直想来的海，其实一直都在。","你喝一口温的水，没什么变化。"],
      arcade:["灯塔不解释任何事。它只是灯塔。","你看见光扫过海面，像例行。","你站着，觉得自己被磨平一点。"],
      inn:["长椅很硬，但够用。","你坐下，风还是很大。","你把手放在膝盖上，像把自己放好。"]
    }
  }
  // —— 章节化“传言/听说”池（短句碎语版）——
  // 约束：不使用比喻句式；尽量让句子更接近便签、广播残句、擦写痕迹。
  // 结构：CHAPTER_RUMOR_POOL[chapter][place] -> string[]
  const RUMOR_POOL = {
    0:{
      road:[
        "路灯在闪，别急着追答案。",
        "口袋里的零钱别换手，别把今天弄丢。",
        "往海的方向走，先确认鞋带系紧。",
        "猫在路边坐着，别打扰它守潮。",
        "鹿会在你停下的那一刻出现。",
        "别问路要带你去哪，先把脚步找回。",
        "集市有人在出一张潮湿票根。",
        "回灯塔值班室写一句，再出发。"
      ],
      water:[
        "潮气贴在鼻尖，盐味很真。",
        "第一条鱼先别卖，先记名字。",
        "水面反光很亮，别盯太久。",
        "浪退之后，石头才敢露出。",
        "把手洗一洗，噪声会低一点。",
        "别追浪，追久了会忘了已经到边上。",
        "今晚若没来过，梦里会补一段潮声。",
        "水边站久了，广播更容易飘进来。"
      ],
      market:[
        "棚布拍打，吆喝声一层层堆起。",
        "找零的叮当能把走神拉回。",
        "油烟最浓的摊位，消息最实。",
        "别买太多，能带走的最重要。",
        "有人用鱼鳞换故事，鳞越亮越贵。",
        "票根压在书里，明天更干。",
        "潮湿票根握久了会变轻。",
        "今晚走远路，先回值班室热水。"
      ],
      diner:[
        "热汤先下肚，心跳会稳。",
        "最普通的一碗面，最能镇住今天。",
        "靠窗坐一会儿，风声会慢下来。",
        "夜里别赶路，路会转弯。",
        "把今天写下来，明天更有明天的样子。",
        "筷子总少一根，别急着找。",
        "喝完茶再去集市，手会更稳。",
        "海别写得太神，海只是海。"
      ],
      arcade:[
        "叮声一响，脚底会多出一条路。",
        "旧机台吐出的奖券，别随手丢。",
        "最角落那台坏机子会播广播残句。",
        "别在这里待太久，时间会薄。",
        "霓虹灯太亮，影子反而清楚。",
        "听见“请系好安全带”，就该回去睡。",
        "把潮湿票根贴在玻璃上，会出淡数字。",
        "连赢三局的人，梦里更近门口。"
      ],
      inn:[
        "灯是给走路的人看的。",
        "热水壶一直响，别嫌它吵。",
        "票根压在杯垫下，干得刚好。",
        "留言板只记来过，不评对错。",
        "睡前写一句，梦会收敛。",
        "广播最清晰的时刻在闭眼那一下。",
        "先把背包整理成自己认得出的样子。",
        "楼梯数不清，时间就别数了。"
      ]
    },

    1:{
      road:[
        "镜桥中段的裂纹会挪动半寸。",
        "别追重影，重影会把你带回起点。",
        "雾厚的时候，脚步放慢。",
        "栏杆很冷，摸一下会清醒。",
        "桥面有一块干净玻璃，留给呼气。",
        "别抬头太久，雾会把字擦掉。",
        "桥下偶尔有叮声，别乱跑。",
        "想看见门牌槽，先把气呼出来。"
      ],
      water:[
        "镜湖反光太亮，眨眼会丢一段画面。",
        "雾带鱼只咬停住的那一秒。",
        "纸鳞鱼的鳞有邮票纹路，别撕太快。",
        "水面会改写你的名字一遍。",
        "呼气贴近水面，字会浮出来。",
        "石子扔得轻，回音会回来。",
        "别在湖边问时间，表针会薄。",
        "湖最深的地方不在眼前。"
      ],
      market:[
        "邮戳落下，夜色被盖进去一点。",
        "寄信不写地址，只写一口气。",
        "写得太具体，雾邮差不送。",
        "信封角落留个数字，明天会多一笔。",
        "抽屉里有一块干玻璃，专门用来呵气。",
        "叮当声会把雾撕开一道缝。",
        "别问收件人，问要不要寄。",
        "有人寄过空票根，回信只有“2”。"
      ],
      diner:[
        "重影街开两次门，你只选一次。",
        "热汤端上来，雾会薄一点。",
        "灯慢半拍，别催它。",
        "不要追影子，影子不讲理。",
        "杯沿很烫，手会回到现在。",
        "重复点单会欠回声，别重复。",
        "杯子贴耳边，能听见镜塔风声。",
        "吃完再走，桥会更诚实。"
      ],
      arcade:[
        "镜塔门口的槽位一开始是空的。",
        "呼气越轻，字越清。",
        "塔不爱大声，大声会起雾。",
        "上楼越高，重影越少。",
        "看到“2”就收好，别犹豫。",
        "推门前先停一拍呼吸。",
        "门口玻璃会数你的气息。",
        "叮声出现时，方向最可靠。"
      ],
      inn:[
        "雾把路折起来，别硬拽。",
        "镜面擦得太干净，心会发冷。",
        "门牌空位先画下来。",
        "热水能把喉咙里的雾洗掉一点。",
        "写下今天的重影，明天少一份。",
        "睡前别关灯，灯替你守方向。",
        "邮戳落下时，心会轻一下。",
        "雾里走太快，脚步会散。"
      ]
    },

    2:{
      road:[
        "书脊朝下，句子更易掉出来。",
        "别抬头太久，标点会落进眼里。",
        "脚步声很轻，翻页声更轻。",
        "倒着数步伐，会更快到门前。",
        "地上掉的词先别捡。",
        "想离开书廊，先承认读不完。",
        "订书机藏在抽屉底，别乱翻。",
        "标牌门不吃钥匙，只吃一句话。"
      ],
      water:[
        "空白页不逼你写，但一直等。",
        "盯久了，名字会变成空格。",
        "指尖划过纸面，会起细小波纹声。",
        "纸鳞鱼在空白处游，留下划痕。",
        "对着空白呼气，字会浮一瞬。",
        "倒游鲤的鳍纹有批注。",
        "先别填满，空白也算允许。",
        "边缘的折痕能带你回书廊。"
      ],
      market:[
        "摘词要连根拔，别留半截。",
        "今天最贵的词是“别回头”。",
        "词放口袋会沉，放嘴里会轻。",
        "摘到就算你的，买不到也行。",
        "别问意义，意义另收。",
        "词先别急用，拿去标牌门试。",
        "把“对不起”塞进去，门会笑。",
        "旧订书钉能把句子钉回去。"
      ],
      diner:[
        "热墨的味道更醒。",
        "椅子会把字压得更工整。",
        "写错也行，错字会回到空白。",
        "别写太长，管理员会收走。",
        "把“继续”写在餐巾纸上。",
        "门开得快，常用词更好用。",
        "越想写对，越写不出。",
        "夜里梦到“3”，别惊。"
      ],
      arcade:[
        "标牌门前别犹豫太久。",
        "塞进去的词要够常用。",
        "门偏爱“继续”，不爱“解释”。",
        "词塞错了别拔，拔会丢一段。",
        "门里有翻页声时，快了。",
        "门开那刻会掉碎票，别让它飘走。",
        "门牌槽当书签用。",
        "站定不动，门会先学你的呼吸。"
      ],
      inn:[
        "空白不是缺，是顺序未到。",
        "借出去的词会自己回来。",
        "摘来的词压枕下，梦会排好序。",
        "订书钉落下，时间会停一秒。",
        "留言板别写满，留空给明天。",
        "翻页声会在夜里继续。",
        "今日传闻写在最上面那张纸上。",
        "休息不是停，是把自己借回。"
      ]
    },

    3:{
      road:[
        "脚步声会被回声复制。",
        "岔口别大声说话。",
        "敲三下墙，空路会答。",
        "轨道尽头有断续长音。",
        "灯暗时，回声更近。",
        "石子别带走，会在口袋响。",
        "名字越往里越陌生。",
        "噪声太高就去静默点。"
      ],
      water:[
        "滴水一滴一记，别数。",
        "回声鳗只在安静时咬钩。",
        "耳朵贴近水面，能听见墙里路。",
        "水珠把话打孔，漏到更深处。",
        "冷能冻住后悔。",
        "玻璃针鱼别用力握。",
        "节奏对上心跳时，先别怕。",
        "想找出口，先让脚步不再回响。"
      ],
      market:[
        "往井里丢硬币，回声会回一段路。",
        "这里卖碎片，不卖答案。",
        "噪声越高，价越贵。",
        "鱼骨能换一小时安静。",
        "绳子会自己晃动，别去拉。",
        "别问井底，问了就会听见。",
        "要门牌“4”，先学会静。",
        "找零别叮当，路会偏。"
      ],
      diner:[
        "热食能压低回声。",
        "点餐别重复，重复会欠债。",
        "杯子扣在桌上，回响会小。",
        "岔口都留着一句没说完。",
        "别把耳朵借给噪声。",
        "走向深处，别回头听。",
        "静默点在等你放下音量。",
        "把心跳放慢，路会清。"
      ],
      arcade:[
        "敲墙不是找路，是让路承认你。",
        "回响停一秒，门牌会亮一下。",
        "门不会开得很响。",
        "把噪声压到最低再试。",
        "别带别人的回声进去。",
        "听见长音就往前。",
        "门开会掉碎票，接住。",
        "推门前停住呼吸一拍。"
      ],
      inn:[
        "静默点的门很薄。",
        "把噪声放下后，你也很响。",
        "滴水把时间打孔，夜会轻。",
        "黑暗不咬人，回声会缠。",
        "睡一觉，敲墙会更准。",
        "留言板别写太多字。",
        "把耳朵还给自己。",
        "最深处不在前方。"
      ]
    },

    4:{
      road:[
        "走快会离地，走慢会稳。",
        "别急着选上或下。",
        "硬币抛一下，会告诉你重力。",
        "灯在摆，方向也在摆。",
        "口袋别装太满，身体要轻。",
        "浮廊尽头有盐味。",
        "扶手抓紧也无用，先放松肩。",
        "要去穹顶，先让自己上去。"
      ],
      water:[
        "气泡越大，心越轻。",
        "玻璃针鱼会跟着你漂。",
        "回声鳗在这里更安静。",
        "手伸进气泡，会摸到一点方向。",
        "不动十秒，鱼群会经过头顶。",
        "别认真听水声，听久会乱。",
        "纸鳞鱼的鳞可当临时票。",
        "站久了，呼吸会变慢。"
      ],
      market:[
        "阀门别拧太急，方向会跑。",
        "刻度不是上下，是胆量。",
        "拨到up，鞋底会轻。",
        "拨回down，脚会更想坐。",
        "阀门一响，穹顶会回声。",
        "别在这里谈过去。",
        "线头别乱丢，会绕回来。",
        "拿到“5”后就回减压室。"
      ],
      diner:[
        "鱼群不游，它们在练习停。",
        "倒游鲤在这里更慢。",
        "别追鱼，追久会忘来意。",
        "鱼群散开时，叮声会露一瞬。",
        "鳍纹里有路标。",
        "面包屑撒出去，会排成一行。",
        "累了就漂一会儿。",
        "从缝里往上看，穹顶更亮。"
      ],
      arcade:[
        "穹顶只认up的重力。",
        "反光里藏着线头。",
        "别在穹顶转圈，结会更紧。",
        "站不稳也行，先抓住栏杆。",
        "气泡会带走多余的话。",
        "摸到线头就收好。",
        "光太亮时，别眨眼。",
        "出门前先把呼吸调慢。"
      ],
      inn:[
        "上与下只是习惯。",
        "减压室能把喘息调慢。",
        "气泡爆开后，心会松一格。",
        "睡一觉，身体更适应漂。",
        "穹顶的亮会留到夜里。",
        "鱼鳞贴在留言板上会闪。",
        "别硬撑，回到这里再走。",
        "放轻一点，世界会让路。"
      ]
    },

    5:{
      road:[
        "入口太亮，别急着看清。",
        "人潮推着走，先护住呼吸。",
        "别在入口戴面具。",
        "笑声太响时，退半步。",
        "线头缠指尖，路会更直。",
        "气球里装着别人的话。",
        "要过闸机，准备两张脸。",
        "今夜别只买一张。"
      ],
      water:[
        "试戴镜不会回答你是谁。",
        "镜面呵气会露出缝线。",
        "眼睛别盯太久。",
        "摘下面具那一下最轻。",
        "亮片掉在地上，捡了也算零钱。",
        "镜子慢半拍时，先别慌。",
        "适合过门的脸不一定适合回家。",
        "先把呼吸稳住再试。"
      ],
      market:[
        "这张脸耐用，过门更顺。",
        "线头比面具更稀。",
        "面具戴久了，脸会信。",
        "闸机不认重复。",
        "别问这脸从哪来。",
        "零钱放进面具里，会更沉。",
        "换一张再试，别硬闯。",
        "过了门会掉残票“6”。"
      ],
      diner:[
        "小巷风更凉。",
        "热茶能把借来的脸烫软。",
        "别在巷口摘面具。",
        "犹豫时先来这里站定。",
        "巷子尽头有一道门。",
        "水烧开的咕嘟声很安心。",
        "过闸机前先回换气屋。",
        "把心跳放慢再走。"
      ],
      arcade:[
        "闸机卡住的不是票，是你。",
        "同一张脸反复用，会被记住。",
        "换两张不同的脸再通过。",
        "通过时别回头看摊位。",
        "票根捏热一点更好。",
        "喘得太急会卡。",
        "掉下来的残票要接住。",
        "过门后别再试。"
      ],
      inn:[
        "换气屋会收走笑声。",
        "摘下面具后，呼吸更真。",
        "睡前把两张面具并排放好。",
        "别在留言板写“我是谁”。",
        "写“我今天做了什么”。",
        "线头放下那一下最稳。",
        "人潮散去后，耳朵会痛。",
        "在这里先把自己捡回来。"
      ]
    },

    6:{
      road:[
        "广播念错站名，路会改。",
        "别盯钟，秒会刺。",
        "金属味会提醒你剪过时间。",
        "剪过就去白线修复。",
        "旧票根发白，别怪它。",
        "脚步叠在一起，听久会晕。",
        "快照别塞太深，会沉。",
        "末班车不等催促。"
      ],
      water:[
        "闸机卡住的常是犹豫。",
        "同一张票别反复刷。",
        "剪十秒时，闸机会抖一下。",
        "摸白线边缘，心跳会归位。",
        "别在闸机前回忆。",
        "闸机里会掉碎秒，别踩。",
        "安静时就往前走。",
        "通过后别盯裂缝。"
      ],
      market:[
        "晚点不是错，是安排。",
        "表格里有一行会消失。",
        "被涂掉的那班更诱人。",
        "眨眼后内容会换一次。",
        "数到第十秒，裂会开一下。",
        "秒针碎片贴墙会响一声。",
        "别问几点，问还剩几次。",
        "三枚碎秒能拼票。"
      ],
      diner:[
        "站台风会吹来别人的告别。",
        "白线不是装饰，站上去。",
        "别在站台剪时间。",
        "累了就坐下数十秒。",
        "灯一直亮着，别怀疑。",
        "广播停顿时，路会清。",
        "等到脚麻也算前进。",
        "末班车来时先握热票。"
      ],
      arcade:[
        "末班车只载敢承认晚了的人。",
        "车门会查你口袋的碎秒。",
        "碎秒够三枚，票会自己合上。",
        "快照别带上车。",
        "车厢里有一点海味。",
        "剪掉的十秒不会消失。",
        "上车前先去白线修复。",
        "拿到“7”后别再回时刻表。"
      ],
      inn:[
        "白线很细，但能站稳。",
        "裂缝怕热水，也怕注视。",
        "把碎秒放在白线上，裂会安静。",
        "修完再走，路不吵。",
        "睡一觉，裂会收紧一点。",
        "别急着出发，先修好自己。",
        "广播错读时别跟着跑。",
        "把后悔放下再上车。"
      ]
    },

    7:{
      road:[
        "风很大，别被它催。",
        "盐味很真，不需要证明。",
        "白噪稳定后，心也会稳。",
        "怀疑还在，就去灯塔旁站定。",
        "贝壳捡一枚就够。",
        "海边路最难的是停。",
        "票撕掉也能走。",
        "别急着找意义。"
      ],
      water:[
        "浪会擦掉字，但写过就够。",
        "月光鲫只在白噪最稳时出现。",
        "脚埋进沙里，心跳会慢。",
        "浅水里有玻璃针鱼。",
        "贝壳留一枚，当今天证据。",
        "坐十秒，浪声会变普通。",
        "沙里有细白线，顺着能回灯塔。",
        "别追浪，追久会累。"
      ],
      market:[
        "售货亭什么都卖，答案不卖。",
        "买一瓶水，瓶盖会响一声。",
        "找零放慢一点，别催。",
        "贴纸在柜台下，别忘登记。",
        "鱼拓纸能换一句“今天还行”。",
        "灯泡一直嗡，别理它。",
        "别买太多，轻一点更好。",
        "不知道做什么就买颗糖坐下。"
      ],
      diner:[
        "防波堤挡风，别硬扛。",
        "坐下听十秒，先别说话。",
        "手贴石面，能感到海在震。",
        "把眼泪吹干也算结束。",
        "想结束一段路，就承认它。",
        "堤尽头能看见灯光。",
        "海不解释任何事。",
        "海只是海。"
      ],
      arcade:[
        "灯光扫过来，算一次确认。",
        "频道调到听得懂那格。",
        "错一格，噪声会多。",
        "站在光里数十秒。",
        "灯塔会收回一路的重。",
        "看到“7”就够了。",
        "广播最后一次念站名，别错过。",
        "要做梦就回长椅，要醒就看海。"
      ],
      inn:[
        "长椅很硬，但够用。",
        "坐十秒，把手放膝盖上。",
        "浪声很普通。",
        "普通也没关系。",
        "把今天写进日记里。",
        "风大到一定程度会安静。",
        "零钱碰一下，白天更真。",
        "承认到了，就到了。"
      ]
    }
  };
  window.CHAPTER_RUMOR_POOL = RUMOR_POOL;

  // 导出：给通用 standStill() 复用（章节换皮时避免地点文本不符）
  window.CHAPTER_LOOK_POOL = LOOK_POOL;

  // 走路时偶尔给一点“剧情向的路标”，让玩家知道自己不是“为了来而来”
    const WALK_NUDGE = {
  0:[
    "口袋里的湿纸越来越软。你还在走。",
    "你没回头。回头会把你叫回去。"
  ],
  1:[
    "雾贴在玻璃上。你呼气，才看见那道缝。",
    "反光里的人抬眼。你先移开。"
  ],
  2:[
    "你摘下一两个词握在掌心。掌心出汗。",
    "门缝很窄。你把话咽回去再塞进去。"
  ],
  3:[
    "回声比你更肯回答。你却不敢信它。",
    "你把脚步放轻，怕惊动自己。"
  ],
  4:[
    "鱼从上面游过。方向开始松。",
    "你想抓住什么。栏杆很冷。"
  ],
  5:[
    "人群太快。你站在边上，像被挤掉的空。",
    "面具很干净。你伸手又缩回去。"
  ],
  6:[
    "白线在脚尖前。你不敢越过去，也不敢退。",
    "广播清嗓子。你也一样。"
  ],
  7:[
    "海很普通。你却想哭。",
    "你想说“我到了”。话又被你放回去。"
  ]
};


  function chLook(){
    const ch = curChapter();
    const here = state.here || "road";

    // 今日目标：环顾一下（章节按钮）
    try{ if (typeof window.dailyMark === "function") window.dailyMark("action", { key:"look", place: here }); }catch(e){}

    const pool = (LOOK_POOL[ch] && LOOK_POOL[ch][here]) ? LOOK_POOL[ch][here] : null;
    if (!pool || !pool.length){ log("你看了一眼。", "fade"); save(); main(); return; }
    // 避免“环顾一下”反复刷同一句
    try{
      log((typeof pickNonRepeat==='function') ? pickNonRepeat(`look_${ch}_${here}`, pool) : rand(pool), "fade");
    } catch (e){
      log(rand(pool), "fade");
    }
    try{ maybeRevealSecret(ch, here); }catch(e){}
    save(); main();
  }

  // ====== 提示系统：给“下一步”而不是谜语 ======
  function hintText(){
    const ch = curChapter();
    // 序章：引导买票根 + 往更远处走
    if (ch === 0){
      const ready = (state.flags && state.flags.prologueReady);
      const hasTicket = (typeof invCount==="function") ? (invCount("潮湿票根")>0) : false;
      if (!ready){
        return "序章：多走几次路。去水边见猫，在路上见鹿。\n走累了就停一下（灯塔/小馆/生火都算）。\n等你走得够远，集市会把『潮湿票根』翻出来。";
      }
      if (ready && !hasTicket){
        return "序章：去集市把『潮湿票根』（6）买下来。\n然后回到路上：你可以再走远一点。";
      }
      if (ready && hasTicket){
        return "序章：回到路上，选择“往更远处走”。";
      }
      return "";
    }

    // CH1
    if (ch === 1){
      const m = ensureChMeta("ch1", { breaths:0, key:false });
      if (!m.key && invCount("镜塔门牌")<=0){
        return `雾玻璃城：对镜面呼气显影（${m.breaths||0}/5）。\n拿到『2』门牌后去镜塔推门。`;
      }
      return "雾玻璃城：去镜塔推开写着『2』的门，进入下一章。";
    }

    // CH2
    if (ch === 2){
      const m = ensureChMeta("ch2", { words:[], doorProgress:0, opened:false, tries:0 });
      if (!m.opened && invCount("矿井碎票")<=0){
        return `反向图书馆：先“摘词”，再去标牌门“塞词”。\n门更喜欢能往前走的词（如『继续』『门』『开始』）。\n进度：${m.doorProgress||0}/2（尝试：${m.tries||0}）`;
      }
      return "反向图书馆：门已松口。去标牌门后面的路，进入下一章。";
    }

    // CH3
    if (ch === 3){
      const m = ensureChMeta("ch3", { noise:0, scans:0, got:false });
      if (!m.got && invCount("无重力门牌")<=0){
        return `回声矿井：敲墙扫描（${m.scans||0}/6）。\n噪声高了就去静默点屏息（噪声：${m.noise||0}/5）。`;
      }
      return "回声矿井：带着『4』门牌，去下一处。";
    }

    // CH4
    if (ch === 4){
      const m = ensureChMeta("ch4", { g:"down", flips:0, done:false });
      if (!m.done && invCount("面具线头")<=0){
        return `无重力水族馆：翻转重力到“up”，再去穹顶漂向边缘。\n当前重力：${m.g}（翻转次数：${m.flips||0}）。`;
      }
      return "无重力水族馆：沿着『5』去夜市。";
    }

    // CH5
    if (ch === 5){
      const m = ensureChMeta("ch5", { mask:null, dur:0, passed:0, distinct:0, got:false, seen:{} });
      if (!m.got && invCount("车站残票")<=0){
        const cur = m.mask ? `${m.mask}（耐久${m.dur||0}/3）` : "未戴";
        return `面具集市：挑两种不同面具，通过检票口。\n当前：${cur}；不同面具已用：${m.distinct||0}/2`;
      }
      return "面具集市：去检票口，进入车站。";
    }

    // CH6
    if (ch === 6){
      const m = ensureChMeta("ch6", { timeline:[], cracks:0, local:{}, shards:0, ticket:false });
      if (!m.ticket && invCount("海边车票")<=0){
        return `裂缝车站：先做选择生成快照，再“剪掉十秒”拿『秒针碎片』。\n碎片：${m.shards||0}/3；裂痕：${m.cracks||0}/3（裂痕高了去白线修复点）。`;
      }
      return "裂缝车站：带着『7』车票，上车去海边。";
    }

    // CH7
    if (ch === 7){
      const m = ensureChMeta("ch7", { layer:"现实", tuned:{}, sat:false });
      const tunedCount = Object.keys(m.tuned||{}).length;
      if (!m.sat){
        return `白噪海岸：把注意力调到『期待/现实/回声』各一次（已调：${tunedCount}/3），然后去长椅坐十秒。`;
      }
      return "白噪海岸：你已经到了。";
    }

    return "";
  }

// ====== 摸摸掌心：比“提示”更软的下一步 ======
function chTouch(){
  const ch = curChapter();

  // 序章也允许摸一下：只给情绪，不给指令
  if (ch === 0){
    log("你摸了摸掌心。掌心有一点潮。", "fade");
    save(); main(); return;
  }

  state.flags = state.flags || {};
  state.flags.touchCountByChapter = state.flags.touchCountByChapter || {};
  state.flags.touchCountByChapter[ch] = (state.flags.touchCountByChapter[ch]||0) + 1;
  const n = state.flags.touchCountByChapter[ch];

  // 频繁触摸：给更短的回应，避免刷屏
  if (n >= 4 && chance(0.55)){
    log(rand(["你摸了摸掌心。","掌心很冷。","你确认自己还在。","你把手收回袖子里。"]), "fade");
    save(); main(); return;
  }

  if (ch === 1){
    const m = ensureChMeta("ch1", { breaths:0, key:false });
    if (invCount("镜塔门牌")<=0){
      log("你摸了摸掌心。雾的冷还在。", "fade");
      if ((m.breaths||0) === 0) log("你想起呼气这件小事。", "fade");
      else if ((m.breaths||0) < 5) log("还差几口气。雾会给你一块冷硬的东西。", "fade");
      else log("雾里应该已经掉过东西。你只是没捡。", "fade");
    } else {
      log("袖口里那块冷硬还在。", "fade");
      log("数字贴着皮肤，提醒你去镜塔。", "fade");
    }
    save(); main(); return;
  }

  if (ch === 2){
    const m = ensureChMeta("ch2", { words:[], doorProgress:0, opened:false, tries:0 });
    if (!m.opened && invCount("矿井碎票")<=0){
      if (!m.words || m.words.length===0){
        log("你摸到空空的掌心。", "fade");
        log("这地方的门不吃解释，只吃一个词。", "fade");
      } else {
        log("你摸到几枚词，像碎玻璃。", "fade");
        log("你想起标牌门那条狭窄的槽。", "fade");
      }
    } else {
      log("你摸到一张潮湿的碎票。", "fade");
      log("门后有风。你站久了，风会先走。", "fade");
    }
    save(); main(); return;
  }

  if (ch === 3){
    const m = ensureChMeta("ch3", { noise:0, scans:0, got:false });
    if (!m.got && invCount("无重力门牌")<=0){
      log("你摸到耳后的跳动。", "fade");
      if ((m.noise||0) >= 4) log("噪声太近了。你需要一个静默点。", "fade");
      else log("敲墙。让回声先替你说。", "fade");
    } else {
      log("你摸到一块湿冷的门牌。", "fade");
      log("回声往更轻的方向走。", "fade");
    }
    save(); main(); return;
  }

  if (ch === 4){
    const m = ensureChMeta("ch4", { g:"down", flips:0, done:false });
    if (!m.done && invCount("面具线头")<=0){
      log("你摸到自己被哪股力拉着。", "fade");
      if (m.g !== "up") log("把方向翻到『up』。再去穹顶。", "fade");
      else log("穹顶边缘有一截线头，等你漂过去。", "fade");
    } else {
      log("线头像一根很短的路，缠在指尖。", "fade");
      log("你可以沿着『5』去夜市。", "fade");
    }
    save(); main(); return;
  }

  if (ch === 5){
    const m = ensureChMeta("ch5", { mask:null, dur:0, distinct:0, got:false, seen:{} });
    if (!m.got && invCount("车站残票")<=0){
      if (!m.mask){
        log("你摸到自己的脸。", "fade");
        log("检票口只认面具，不认你。", "fade");
      } else if ((m.distinct||0) < 2){
        log("面具在你呼吸上磨出细小的刺。", "fade");
        log("换一张脸，再过一次。", "fade");
      } else {
        log("你摸到一张还没掉出来的残票。", "fade");
        log("它就在闸机的缝里。", "fade");
      }
    } else {
      log("残票发白。", "fade");
      log("穿过检票口的门。别回头。", "fade");
    }
    save(); main(); return;
  }

  if (ch === 6){
    const m = ensureChMeta("ch6", { timeline:[], cracks:0, shards:0, ticket:false, local:{} });
    if (!m.ticket && invCount("海边车票")<=0){
      if (!m.timeline || m.timeline.length===0){
        log("你摸到一截还没被剪掉的十秒。", "fade");
        log("先做一个选择，把它存下来。", "fade");
      } else if ((m.cracks||0) >= 3){
        log("你摸到裂痕。它很细，却很疼。", "fade");
        log("站到白线上，让它收回一点。", "fade");
      } else {
        log("你摸到手腕上的秒针。", "fade");
        log("剪掉十秒，碎片就会掉下来。", "fade");
      }
    } else {
      log("车票贴着掌心。", "fade");
      log("上车。海边不会等你太久。", "fade");
    }
    save(); main(); return;
  }

  if (ch === 7){
    const m = ensureChMeta("ch7", { layer:"现实", tuned:{}, sat:false });
    const tunedCount = Object.keys(m.tuned||{}).length;
    if (state.flags && state.flags.endingDone){
      log("你摸到一点已经说完的东西。", "fade");
      log("海还在。你也还在。", "fade");
    } else if (!m.sat){
      log("你摸到风。风不回答。", "fade");
      if (tunedCount < 3) log("你还可以再调调注意力。", "fade");
      else log("去长椅坐十秒。", "fade");
    } else {
      log("你摸到一张干了的湿纸。", "fade");
      log("你没展开。你只是把它压回去。", "fade");
    }
    save(); main(); return;
  }

  log("你摸了摸掌心。", "fade");
  save(); main();
}

  // ====== 方向（短目标链） ======
  // 目标用于“引导/支撑”，不是硬任务：它只告诉你下一步大概往哪儿走。
  function objectiveData(){
    const ch = curChapter();
    const title = CHAPTER_META[ch] ? CHAPTER_META[ch].title : ("第"+ch+"章");
    const steps = [];
    const whyLines = [];

    const add = (id, text, done)=>{ steps.push({id, text, done:!!done}); };
    const firstUndone = ()=> steps.find(s=>!s.done);
    const summarize = ()=>{
      const u = firstUndone();
      if (!u) return "这一章已经走完。";
      // 摘掉进度括号，保留主谓
      return String(u.text).replace(/\s*\([^\)]*\)\s*$/g, "").replace(/^\s*[\[\]✓✔✕× ]+/g, "").trim();
    };

    // 序章
    if (ch === 0){
      whyLines.push("你原本要去海边。现在你只是先把脚步找回来。");
      const w = (state.stats && state.stats.walk) ? state.stats.walk : 0;
      const metCat = !!(state.flags && state.flags.metCat) || ((state.meta||{}).catRel||0) > 0;
      const metDeer = !!(state.flags && state.flags.metDeer) || ((state.meta||{}).deerMeet||0) > 0 || ((state.meta||{}).deerRel||0) > 0;
      const rested = !!(state.flags && state.flags.restedOnce);
      const cooked = (state.stats && state.stats.cook) ? state.stats.cook > 0 : false;
      const hasTicket = (typeof invCount==="function") ? (invCount("潮湿票根")>0) : false;
      const ready = !!(state.flags && state.flags.prologueReady);

      add("ch0_walk", `在路上走一会儿（${Math.min(w,12)}/12）`, w>=12);
      add("ch0_meet", "和路上的人说一句话（猫/鹿）", metCat||metDeer);
      add("ch0_pause", "停下来一次（休息或做饭）", rested||cooked);
      const visitedSafe = (state.flags && state.flags.safehouseVisited) || (state.meta && state.meta.safeHouse && (state.meta.safeHouse.visits||0)>0);
      const wroteDiary = (state.meta && state.meta.diary && Array.isArray(state.meta.diary.entries) && state.meta.diary.entries.length>0);
      add("ch0_safehouse", "去安全屋坐一会儿（可选）", visitedSafe);
      add("ch0_diary", "写下一段日记（可选）", wroteDiary);
      add("ch0_ticket", "去集市买『潮湿票根』", hasTicket);
      add("ch0_far", "回到路上：往更远处走", ready && hasTicket);

      return { ch, title, why: whyLines.join("\n"), steps, summary: summarize() };
    }

    // CH1 雾玻璃城
    if (ch === 1){
      whyLines.push("雾里写着一些话。你要把它们带到镜塔门前。");
      const m = ensureChMeta("ch1", { breaths:0, key:false, fog:0, wipes:0 });
      const breaths = m.breaths||0;
      const gotPlate = (typeof invCount==="function") ? invCount("镜塔门牌")>0 : !!m.key;
      add("ch1_breathe", `对玻璃呼气显影（${Math.min(breaths,5)}/5）`, breaths>=5||m.key);
      add("ch1_plate", "拿到镜塔门牌『2』", gotPlate);
      add("ch1_push", "去镜塔推门", curChapter()>=2);
      return { ch, title, why: whyLines.join("\n"), steps, summary: summarize() };
    }

    // CH2 借词图书馆
    if (ch === 2){
      whyLines.push("这里不吃人，只吃顺序。你得学会把词放回正确的位置。");
      const m = ensureChMeta("ch2", { words: [], doorProgress:0, tries:0, opened:false });
      const hasWord = (m.words && m.words.length>0);
      const opened = !!m.opened || ((typeof invCount==="function") ? invCount("矿井碎票")>0 : false);
      const gotTicket = (typeof invCount==="function") ? invCount("矿井碎票")>0 : false;
      add("ch2_word", `拿到一个词（当前：${m.words?m.words.length:0}）`, hasWord || (m.tries||0)>0);
      add("ch2_door", `让标牌门松口（进度：${m.doorProgress||0}/2）`, opened || (m.doorProgress||0)>=2);
      add("ch2_ticket", "捡到『3』碎票", gotTicket);
      add("ch2_enter", "穿过门后的走廊", curChapter()>=3);
      return { ch, title, why: whyLines.join("\n"), steps, summary: summarize() };
    }

    // CH3 回声矿井
    if (ch === 3){
      whyLines.push("你敲墙，墙就回话。回声会把你带去更轻的地方。");
      const m = ensureChMeta("ch3", { noise:0, scans:0, got:false, overload:0 });
      const scans = m.scans||0;
      const gotPlate = (typeof invCount==="function") ? invCount("无重力门牌")>0 : !!m.got;
      add("ch3_scan", `敲墙扫描（${Math.min(scans,6)}/6）`, scans>=6||m.got);
      add("ch3_plate", "拿到『4』门牌", gotPlate);
      add("ch3_enter", "沿着回声的方向走", curChapter()>=4);
      return { ch, title, why: whyLines.join("\n"), steps, summary: summarize() };
    }

    // CH4 无重力水族馆
    if (ch === 4){
      whyLines.push("你得先学会方向，才能把自己送到穹顶边缘。");
      const m = ensureChMeta("ch4", { g:"down", flips:0, done:false });
      const flips = m.flips||0;
      const done = !!m.done || ((typeof invCount==="function") ? invCount("面具线头")>0 : false);
      add("ch4_flip", `翻转重力（已翻：${flips}）`, flips>=1);
      add("ch4_up", "让重力朝向 up", m.g === "up");
      add("ch4_dome", "去穹顶取『5』线头", done);
      add("ch4_enter", "沿着『5』走向夜市", curChapter()>=5);
      return { ch, title, why: whyLines.join("\n"), steps, summary: summarize() };
    }

    // CH5 面具集市
    if (ch === 5){
      whyLines.push("检票口不认你的脸。你要让它认识你的“形式”。");
      const m = ensureChMeta("ch5", { mask:null, dur:0, passed:0, distinct:0, got:false, seen:{} });
      const gotTicket = (typeof invCount==="function") ? invCount("车站残票")>0 : !!m.got;
      add("ch5_masks", `用两种不同面具通过检票口（${Math.min(m.distinct||0,2)}/2）`, (m.distinct||0) >= 2);
      add("ch5_ticket", "拿到『6』残票", gotTicket);
      add("ch5_enter", "穿过检票口的门", curChapter()>=6);
      return { ch, title, why: whyLines.join("\n"), steps, summary: summarize() };
    }

    // CH6 裂缝车站
    if (ch === 6){
      whyLines.push("这里的时间不是线。你可以从里面剪下一小段。");
      const m = ensureChMeta("ch6", { timeline:[], cracks:0, local:{}, shards:0, ticket:false });
      const hasSnapshot = Array.isArray(m.timeline) && m.timeline.length > 0;
      const shards = m.shards||0;
      const gotTicket = (typeof invCount==="function") ? invCount("海边车票")>0 : !!m.ticket;
      add("ch6_snap", "做一次选择，生成快照", hasSnapshot);
      add("ch6_shards", `剪掉十秒，收集秒针碎片（${Math.min(shards,3)}/3）`, shards>=3);
      add("ch6_ticket", "拿到海边车票『7』", gotTicket);
      add("ch6_enter", "刷卡上车（去海边）", curChapter()>=7);
      return { ch, title, why: whyLines.join("\n"), steps, summary: summarize() };
    }

    // CH7 白噪海岸
    if (ch === 7){
      whyLines.push("你把注意力调到几个频道，才能听见海真正说什么。");
      const m = ensureChMeta("ch7", { layer:"现实", tuned:{}, sat:false });
      const tunedCount = Object.keys(m.tuned||{}).length;
      add("ch7_tune", `把注意力调到『期待/现实/回声』各一次（${Math.min(tunedCount,3)}/3）`, tunedCount>=3);
      add("ch7_sit", "去长椅坐十秒", !!m.sat);
      return { ch, title, why: whyLines.join("\n"), steps, summary: summarize() };
    }

    // fallback
    whyLines.push("先往前走。别急。");
    add(`ch${ch}_walk`, "走一段", false);
    return { ch, title, why: whyLines.join("\n"), steps, summary: summarize() };
  }

  window.getGameObjectiveSummary = function(){
    try{ return (objectiveData().summary)||""; }catch(e){ return ""; }
  };
  window.showObjectiveDrawer = function(){
    const d = objectiveData();
    if (!d || !d.steps || !d.steps.length){
      openDrawer("<p class='small'>现在没有要显示的目标。</p>");
      return;
    }
    let html = `<div class='drawerTitle'>方向</div>`;
    html += `<div class='small' style='color:#666; margin-bottom:8px;'>${escapeHTML(d.title||"")}</div>`;
    if (d.why){
      html += `<div class='card' style='margin:8px 0; padding:10px;'><div class='small' style='white-space:pre-wrap;'>${escapeHTML(d.why)}</div></div>`;
    }
    html += `<div class='card' style='margin:8px 0; padding:10px;'>`;
    d.steps.forEach(s=>{
      const mark = s.done ? "✓" : "·";
      const cls = s.done ? "style='opacity:.6'" : "";
      html += `<div ${cls} style='margin:6px 0;'><b>${mark}</b> ${escapeHTML(s.text)}</div>`;
    });
    html += `</div>`;
    html += `<div class='menuRow'>`;
    html += `<button class='btn ghost' onclick='closeDrawer();showHintDrawer();'>提示</button>`;
    html += `<button class='btn sub' onclick='closeDrawer();showJourney && showJourney();'>旅程</button>`;
    html += `<button class='btn sub' onclick='closeDrawer();'>关闭</button>`;
    html += `</div>`;
    openDrawer(html);
  };

  window.getGameHint = function(){ return hintText(); };
  window.showHintDrawer = function(){
    const h = hintText();
    if (!h) { openDrawer("<p class='small'>现在没有特别需要的提示。</p>"); return; }
    openDrawer(`<div class="drawerTitle">提示</div><p class="small" style="white-space:pre-wrap;">${escapeHTML(h)}</p>`);
  };

  // ====== 章机制：扩写版（保证可玩、可回环、不卡死） ======

  // 1：雾玻璃城：呼吸成像（5次必出『2』）
  function ch1_breatheImaging(){
    const m = ensureChMeta("ch1", { breaths: 0, key:false, fog:0, wipes:0 });
    m.breaths++;
    m.fog = Math.min(5, (m.fog||0) + 1);

    log("你对着玻璃呼气。", "fade");
    log(rand([
      "雾里显出一行字：『别把路走得太用力。』",
      "雾里显出一个箭头，指向镜塔。",
      "雾里显出一句：『你原本要去海边。』",
      "雾里显出你的名字，但少了一个字。",
      "雾里显出一句：『先把这一口气留住。』"
    ]), "fade");

    if (m.fog >= 4 && chance(0.35)){
      log("雾太厚了，你只看见自己的影子被擦掉一半。", "fade");
      if (chance(0.20)) log("你下意识想把雾擦掉一点。", "fade");
    }

    if (!m.key && (m.breaths >= 5)){
      m.key = true;
      gainItem("镜塔门牌", 1);
      log("你在雾里摸到一块冷硬的门牌：『2』。", "fade");
    } else if (!m.key && m.breaths === 3){
      log("你隐约觉得：再呼几次，雾里会给你一块门牌。", "fade");
    }

    save(); main();
  }
  function ch1_wipeFog(){
    const m = ensureChMeta("ch1", { breaths:0, key:false, fog:0, wipes:0 });
    m.wipes = (m.wipes||0) + 1;
    m.fog = Math.max(0, (m.fog||0) - 2);
    log("你把雾擦掉一点。雾又慢慢回来。", "fade");
    save(); main();
  }
  function ch1_fogPostman(){
    markMetNPC("雾邮差");
    clearActions();
    log("雾邮差把一张潮湿的明信片夹在指缝里。","fade");
    log(rand([
      "『寄出去也不一定到。』他补了一句：『不寄也算寄。』",
      "『你在找门牌？』他眯了一下眼：『雾里会掉出来的。』",
      "他把邮戳轻轻敲在桌上。红色很淡。"
    ]), "fade");
    btn("把明信片翻过来", ()=>{
  log("他没抬头：『雾写的东西都很短。短到不怕被误会。』","fade");
  save(); main();
}, "sub");
btn("提一嘴门牌", ()=>{
  log("他把邮戳轻轻敲了一下：『雾里会掉出来。』","fade");
  log("『捡到就带去镜塔。门会认得它。』","fade");
  save(); main();
}, "primary");
btn("沉默", ()=>{
  log("你没问。", "fade");
  log("他也没再解释，只把明信片夹回指缝里。", "fade");
  save(); main();
}, "ghost");
btn("回去", main, "sub");
  }

  // 2：反向图书馆：摘词 / 塞词（门要“能往前走”的词；失败也不会卡死）
  function ch2_pickWord(source){
    const m = ensureChMeta("ch2", { words: [], doorProgress:0, tries:0, opened:false });
    m.words = m.words || [];
    if (m.words.length >= 5){
      log("你手里的词太多了，像握着一把碎玻璃。", "fade");
      log("也许你该先把一些词塞回去，或者放下。", "fade");
      save(); main(); return;
    }

    // 不同地点稍微偏向不同词
    const good = ["继续","门","开始","向前","名字"];
    const neutral = ["回去","忘记","安静","海","空白","页码","目录","末尾","借","放下","重来"];
    const pool = (source==="market")
      ? good.concat(neutral, neutral)
      : (source==="inn" ? neutral.concat(good) : good.concat(neutral));

    const w = rand(pool);
    m.words.push(w);

    log(`你从一句话里摘下一个词：『${w}』。`, "fade");
    if (m.words.length === 1 && chance(0.65)) log("词很轻，但握久了会疼。", "fade");

    save(); main();
  }

  function ch2_insertWordMenu(){
    const m = ensureChMeta("ch2", { words: [], doorProgress:0, tries:0, opened:false });
    if (m.opened || invCount("矿井碎票")>0){
      log("门已经同意了。", "fade");
      save(); main(); return;
    }
    if (!m.words || m.words.length === 0){
      log("你没有词可以塞回去。先去摘一个词。", "fade");
      save(); main(); return;
    }

    clearActions();
    log("标牌门的槽位是空的。你要塞哪个词？", "fade");
    m.words.forEach((w, idx)=>{
      btn(`塞『${w}』`, ()=>ch2_insertWord(idx), "sub");
    });
    btn("算了", main, "sub");
  }

  function ch2_insertWord(idx){
    const m = ensureChMeta("ch2", { words: [], doorProgress:0, tries:0, opened:false });
    if (!m.words || m.words.length === 0) { save(); main(); return; }
    const w = m.words.splice(idx, 1)[0];
    m.tries = (m.tries||0) + 1;

    const ok = ["继续","门","开始","向前","名字"];
    log(`你把『${w}』塞回标牌。`, "fade");

    if (ok.includes(w)){
      m.doorProgress = (m.doorProgress||0) + 1;
      log("标牌像是松了一口气。", "fade");
    } else {
      m.doorProgress = Math.max(0, (m.doorProgress||0) - 1);
      log("标牌抖了一下，把词吐出来。你没捡到。", "fade");
    }

    // 防卡关：尝试太多直接同意
    if (!m.opened && (m.doorProgress >= 2 || m.tries >= 6)){
      m.opened = true;
      gainItem("矿井碎票", 1);
      log("标牌门终于同意。\n你捡到一张潮湿的碎票，上面写着『3』。", "fade");
    } else {
      if (m.tries === 3 && m.doorProgress === 0){
        log("你隐约明白：这扇门喜欢『继续』这样的词。", "fade");
      } else if (m.tries === 4 && m.doorProgress === 1){
        log("还差一点。再塞一个『能往前走』的词。", "fade");
      }
    }

    save(); main();
  }

  function ch2_openArchivist(){
    markMetNPC("归档员");
    const m = ensureChMeta("ch2", { words: [], doorProgress:0, tries:0, opened:false });
    clearActions();
    log("归档员把手指按在一张空白卡上。","fade");
    log(rand([
      "『你摘下的词，记得要塞回去。』",
      "『这地方不吃人，只吃顺序。』",
      "『门最讨厌犹豫，但也不讨厌你。』"
    ]),"fade");
    btn("把词摊开给他看", ()=>{
  log("他想了一下：『门喜欢能往前走的词。』","fade");
  log("『比如：继续。比如：开始。』","fade");
  save(); main();
}, "primary");
btn("沉默", ()=>{
  log("你没追问。", "fade");
  log("他把空白卡按回抽屉里。", "fade");
  save(); main();
}, "ghost");
btn("请他帮你整理一下词", ()=>{
      m.words = [];
      log("他把你手里的词放回抽屉里。你的手轻了一点。","fade");
      save(); main();
    }, "sub");
    if (!m.opened && m.tries >= 4){
      btn("请他帮你塞一次", ()=>{
        m.doorProgress = Math.max(m.doorProgress||0, 1);
        log("他替你把一个词塞回标牌。标牌轻轻响了一声。","fade");
        if ((m.doorProgress||0) >= 1 && (m.tries||0) >= 5){
          m.opened = true;
          gainItem("矿井碎票", 1);
          log("门终于同意。\n你捡到『3』碎票。","fade");
        }
        save(); main();
      }, "sub");
    }
    btn("回去", main, "sub");
  }

  function ch2_openBorrower(){
    markMetNPC("借词人");
    clearActions();
    log("借词人把一只小盒子推到你面前。","fade");
    log(rand([
      "『拿一个。别贪。』",
      "『借来的词用久了会疼。』",
      "『你要去门那边？那就拿点常用的。』"
    ]),"fade");
    btn("借一个词", ()=>{ ch2_pickWord("market"); }, "primary");
    btn("还回一个词（放下）", ()=>{
      const m = ensureChMeta("ch2", { words: [] });
      if (!m.words || !m.words.length){ log("你手里现在没有词。","fade"); save(); main(); return; }
      const w = m.words.pop();
      log(`你把『${w}』还回盒子里。`, "fade");
      save(); main();
    }, "sub");
    btn("回去", main, "sub");
  }

  // 3：回声矿井：敲墙扫描 / 噪声过载（6次必出『4』，噪声可用静默降）
  function ch3_ping(){
    const m = ensureChMeta("ch3", { noise: 0, scans: 0, got:false, overload:0 });
    m.scans = (m.scans||0) + 1;
    m.noise = (m.noise||0) + 1;

    log("你敲了一下墙。", "fade");
    log("波纹在黑里扩开。", "fade");
    log("回声告诉你：" + rand(["左边更空。","右边有水声。","前方墙薄。","后方有脚步。","你自己在很远的地方走路。"]), "fade");

    if (m.noise >= 5){
      m.overload = (m.overload||0) + 1;
      log("噪声过载。你耳朵发疼。", "fade");
      // 温柔惩罚：不锁死，只让你更想去静默点
      if (chance(0.55)) state.energy = Math.max(0, state.energy - 1);
      m.noise = 3;
      if (m.overload === 1) log("也许你该去静默点屏息一下。", "fade");
    }

    if (!m.got && m.scans >= 6){
      m.got = true;
      gainItem("无重力门牌", 1);
      log("你摸到一块湿冷的牌子：『4』。", "fade");
    } else if (!m.got && m.scans === 3){
      log("你感觉再敲几次，黑里会掉出一块门牌。", "fade");
    }

    save(); main();
  }
  function ch3_silence(){
    const m = ensureChMeta("ch3", { noise: 0, scans: 0, got:false });
    m.noise = Math.max(0, (m.noise||0) - 3);
    log("你屏住呼吸，听自己的心跳慢下来。", "fade");
    if (m.noise <= 1 && chance(0.35)) log("回声也跟着安静一点。", "fade");
    save(); main();
  }

  function ch3_openBellWorker(){
    markMetNPC("敲钟工");
    const m = ensureChMeta("ch3", { noise: 0, scans: 0, got:false });
    clearActions();
    log("敲钟工的手指很粗，但敲得很轻。","fade");
    log(rand([
      "『敲也行。别敲急。』",
      "『回声是矿道的礼貌。』",
      "『你要找门牌？那就让墙多说几句。』"
    ]),"fade");
    btn("把耳朵按住一会儿", ()=>{
  log("『去静默点。屏息。』他点了点头。","fade");
  log("『别和回声抢话。』","fade");
  save(); main();
}, "primary");
btn("请他替你敲一次（+1 扫描）", ()=>{
      m.scans = (m.scans||0)+1;
      m.noise = (m.noise||0)+1;
      log("他敲了一下。回声很干净。","fade");
      if (!m.got && m.scans >= 6){
        m.got = true;
        gainItem("无重力门牌", 1);
        log("你摸到『4』门牌。","fade");
      }
      save(); main();
    }, "sub");
    btn("回去", main, "sub");
  }

  function ch3_openListener(){
    markMetNPC("听矿者");
    clearActions();
    log("听矿者坐在静默点，像把耳朵交给黑暗。","fade");
    log(rand([
      "『你听见了什么？』",
      "『别怕。回声只是在重复。』",
      "『噪声多的时候，你就把呼吸放慢。』"
    ]),"fade");
    btn("屏息一下（降噪）", ch3_silence, "primary");
    btn("回去", main, "sub");
  }

  // 4：无重力水族馆：翻转重力 + 穹顶取『5』
  function ch4_flip(){
    const m = ensureChMeta("ch4", { g: "down", flips:0, done:false });
    const order = ["down","left","up","right"];
    const idx = order.indexOf(m.g);
    m.g = order[(idx+1)%order.length];
    m.flips = (m.flips||0) + 1;
    log("你拧动阀门。方向被换了一下。", "fade");
    log("现在重力朝：" + m.g, "fade");
    if (m.flips === 2) log("你开始学会不那么惊讶。", "fade");
    save(); main();
  }
  function ch4_tryDome(){
    const m = ensureChMeta("ch4", { g: "down" , flips:0, done:false});
    if (m.g !== "up"){
      log("你试着漂向穹顶，但你总被别的方向拉回去。", "fade");
      log("也许先把重力翻到『up』。", "fade");
      save(); main(); return;
    }
    if (!m.done){
      m.done = true;
      gainItem("面具线头", 1);
      log("你在穹顶边缘摸到一截线头：『5』。", "fade");
    } else {
      log("你又看了一眼远处的海，被玻璃隔着。", "fade");
    }
    save(); main();
  }

  function ch4_openAdmin(){
    markMetNPC("漂浮管理员");
    const m = ensureChMeta("ch4", { g:"down", flips:0, done:false });
    clearActions();
    log("漂浮管理员把一张告示贴得很平。","fade");
    log(rand([
      "『方向会换。不要急着反抗。』",
      "『翻到『up』再去穹顶，东西就在那里。』",
      "『倒着游的鱼不是坏事。只是另一种规矩。』"
    ]),"fade");
    btn("抬头确认一下方向", ()=>{
      log("他看了一眼：『"+m.g+"。』","fade");
      save(); main();
    }, "sub");
    btn("回去", main, "sub");
  }

  function ch4_openTech(){
    markMetNPC("缸室技师");
    clearActions();
    log("缸室技师的袖口很干净。","fade");
    log(rand([
      "『别把手伸太深。』",
      "『过滤回流口那边会出点体面的鱼。』",
      "『你要找线头？穹顶边缘。』"
    ]),"fade");
    btn("回去", main, "sub");
  }

  // 5：面具集市：面具耐久 + 不同面具通行（2种面具即可拿『6』）
  function ch5_pickMask(kind){
    const m = ensureChMeta("ch5", { mask: null, dur: 0, passed:0, distinct:0, got:false, seen:{} });
    m.mask = kind;
    m.dur = 3;
    m.seen = m.seen || {};
    if (!m.seen[kind]){
      m.seen[kind] = true;
      m.distinct = Object.keys(m.seen).length;
    }
    log(`你戴上面具：${kind}。`, "fade");
    save(); main();
  }

  function ch5_passGate(){
    const m = ensureChMeta("ch5", { mask: null, dur: 0, passed:0, distinct:0, got:false, seen:{} });
    if (!m.mask){
      log("检票口看了你一眼：『你没带脸。』", "fade");
      log("去挑一张面具。随便哪张都行。", "fade");
      save(); main(); return;
    }

    m.passed = (m.passed||0) + 1;
    m.dur = (m.dur||0) - 1;

    log(`你用${m.mask}通过了一次。面具磨损：${Math.max(0,m.dur)}/3`, "fade");

    if (m.dur <= 0){
      log("面具裂开。你没法再假装了。", "fade");
      // 掉一片碎片当纪念
      if (chance(0.55)) { gainItem("面具碎片", 1); log("你捡起一片面具碎片。", "fade"); }
      m.mask = null;
      m.dur = 0;
    }

    if (!m.got && (m.distinct >= 2 || m.passed >= 4)){
      m.got = true;
      gainItem("车站残票", 1);
      log("检票口放你过去时，一张残票从缝里掉出来：『6』。", "fade");
    } else if (!m.got && m.passed === 2 && m.distinct < 2){
      log("你隐约觉得：换一张面具再过一次，会更有效。", "fade");
    }

    save(); main();
  }

  function ch5_openMaskMaker(){
    markMetNPC("面具匠");
    clearActions();
    log("面具匠把一张张脸挂起来，像挂衣服。","fade");
    log(rand([
      "『随便挑。挑了就戴。』",
      "『别怕丢脸。这里人人都丢过。』",
      "『你要过检票口？那就换两张脸。』"
    ]),"fade");
    btn("挑『礼貌』", ()=>ch5_pickMask("礼貌"), "sub");
    btn("挑『冷淡』", ()=>ch5_pickMask("冷淡"), "sub");
    btn("挑『勇敢』", ()=>ch5_pickMask("勇敢"), "sub");
    btn("挑『沉默』", ()=>ch5_pickMask("沉默"), "sub");
    btn("回去", main, "sub");
  }

  function ch5_openTeaAunt(){
    markMetNPC("茶摊阿姨");
    clearActions();
    log("茶摊阿姨把杯子放下，声音很轻。","fade");
    log(rand([
      "『喝点热的。脸会软一点。』",
      "『检票口不认你，只认你戴的那张。』",
      "『换两张面具过一次，比硬扛好。』"
    ]),"fade");
    if ((state.coins||0) >= 2){
      btn("买一杯热茶（2）", ()=>{
        state.coins -= 2;
        state.energy = Math.min(MAX_ENERGY, state.energy + 1);
        log("你喝到一点热气。胃里安静一下。","fade");
        save(); main();
      }, "primary");
    } else {
      btn("摸摸杯沿", ()=>{ log("杯沿很热。你没买，也能暖到指尖。","fade"); save(); main(); }, "sub");
    }
    btn("回去", main, "sub");
  }

  function ch5_openInspector(){
    markMetNPC("检票人");
    clearActions();
    log("检票人站在检票口后面，眼神很稳。","fade");
    log(rand([
      "『有面具就过。没面具就回去。』",
      "『别急。面具碎了就换一张。』",
      "『你要票？票会掉出来的。』"
    ]),"fade");
    btn("通过检票口", ch5_passGate, "primary");
    btn("回去", main, "sub");
  }

  // 6：裂缝车站：十秒剪辑（剪一次给一枚『秒针碎片』；3枚换『7』）
  function ch6_snapshot(){
    state.meta = state.meta || {};
    state.meta.ch6 = state.meta.ch6 || { timeline: [], cracks: 0, shards:0, ticket:false };
    const m = state.meta.ch6;
    m.local = m.local || {};
    const snap = {
      here: state.here,
      inv: clone(state.inv),
      coins: state.coins,
      energy: state.energy,
      hunger: state.hunger,
      local: clone(m.local || {})
    };
    m.timeline.push(snap);
    if (m.timeline.length > 8) m.timeline.shift();
  }

  function ch6_clipBack(){
    const m = ensureChMeta("ch6", { timeline: [], cracks: 0, shards:0, ticket:false, local:{} });
    m.timeline = m.timeline || [];
    if (m.timeline.length === 0){
      log("你没有可以回退的十秒。先做一个选择。", "fade");
      save(); main(); return;
    }
    if (m.cracks >= 3){
      log("裂痕太多了。你不敢再剪。", "fade");
      log("去白线修复点站一会儿，裂痕会收回一点。", "fade");
      save(); main(); return;
    }
    const snap = m.timeline.pop();
    m.cracks = (m.cracks||0) + 1;

    state.here = snap.here || state.here;
    state.inv = clone(snap.inv);
    state.coins = snap.coins || 0;
    state.energy = (typeof snap.energy === "number") ? snap.energy : state.energy;
    state.hunger = (typeof snap.hunger === "number") ? snap.hunger : state.hunger;
    m.local = clone(snap.local);

    // 奖励：一枚碎片
    m.shards = (m.shards||0) + 1;
    gainItem("秒针碎片", 1);

    log("你剪掉最近十秒。现实被划出一道细痕。", "fade");
    log(`裂痕：${m.cracks}/3 · 碎片：${m.shards}/3`, "fade");

    if (!m.ticket && m.shards >= 3){
      m.ticket = true;
      gainItem("海边车票", 1);
      log("你把三枚碎片按在一起，像把秒针接回去。", "fade");
      log("一张车票出现在你掌心：『7』。", "fade");
    }

    save(); main();
  }

  function ch6_doChoice(tag){
    const m = ensureChMeta("ch6", { timeline: [], cracks: 0, shards:0, ticket:false, local:{} });
    ch6_snapshot();
    m.local = m.local || {};
    m.local.last = tag;
    m.local.choices = (m.local.choices||0) + 1;

    log("你做了一个选择：" + tag, "fade");

    // 轻提示：告诉玩家“剪辑”才推进
    if ((m.local.choices||0) === 2 && (m.shards||0) === 0){
      log("你隐约觉得：剪掉十秒，才会留下能用的碎片。", "fade");
    }

    save(); main();
  }

  function ch6_repair(){
    const m = ensureChMeta("ch6", { timeline: [], cracks: 0, shards:0, ticket:false, local:{} });
    const before = m.cracks||0;
    m.cracks = Math.max(0, (m.cracks||0) - 2);
    log("你站在白线上，裂痕慢慢收回一点。", "fade");
    log(`裂痕：${before} → ${m.cracks}`, "fade");
    save(); main();
  }

  function ch6_openWatchFixer(){
    markMetNPC("修表人");
    clearActions();
    log("修表人把一枚小螺丝放在掌心滚了一下。","fade");
    log(rand([
      "『你剪掉的十秒，会在你身上留下痕。』",
      "『裂痕多了就站白线。别硬扛。』",
      "『你要去海边？那就凑够三枚碎片。』"
    ]),"fade");
    btn("把十秒的事说出来", ()=>{
  log("『先做选择。』","fade");
  log("『再剪。剪一次，碎片就掉一次。』","fade");
  save(); main();
}, "primary");
btn("沉默", ()=>{
  log("你不问。", "fade");
  log("他把螺丝收起来，像把时间拧回去。", "fade");
  save(); main();
}, "ghost");
if ((ensureChMeta("ch6", {shards:0}).shards||0) < 3){
      btn("现在就剪一次（回退10秒）", ch6_clipBack, "sub");
    }
    btn("回去", main, "sub");
  }

  function ch6_openStationStaff(){
    markMetNPC("站务员");
    clearActions();
    log("站务员站得很直，像一条时间线。","fade");
    log(rand([
      "『别卡在同一分钟。』",
      "『要么上车，要么站一会儿。』",
      "『你能回退，但不要回退太多。』"
    ]),"fade");
    btn("回去", main, "sub");
  }

  // 7：白噪海岸：注意力调谐（调三层，再坐十秒，给结尾）
  function ch7_tune(layer){
    const m = ensureChMeta("ch7", { layer: "现实", tuned:{}, sat:false });
    m.layer = layer;
    m.tuned = m.tuned || {};
    m.tuned[layer] = true;

    if (layer === "期待"){
      log("你把自己调到『期待』。海变得更像你想象的海。", "fade");
      log("但风还是一样冷。", "fade");
    } else if (layer === "回声"){
      log("你把自己调到『回声』。浪声里夹着一句旧话。", "fade");
      log("你听见：『到了。』", "fade");
    } else {
      log("你把自己调到『现实』。你看见沙里的碎塑料和脚印。", "fade");
    }

    save(); main();
  }

  function ch7_openIcePop(){
    markMetNPC("冰棍老板");
    clearActions();
    log("冰棍老板把冰柜盖子掀开又合上。","fade");
    log(rand([
      "『想吃就吃。不想就算。』",
      "『海一直这样。你别太指望它。』",
      "『坐那边长椅吹会儿风，比吃甜的更管用。』"
    ]),"fade");
    if ((state.coins||0) >= 2){
      btn("买一根冰棍（2）", ()=>{
        state.coins -= 2;
        state.energy = Math.min(MAX_ENERGY, state.energy + 1);
        log("甜味很短。\n风把它吹散得更快。","fade");
        save(); main();
      }, "primary");
    }
    btn("轻声：我可以停一下吗", ()=>{
  log("他耸耸肩：『不用结束。坐十秒。风会替你收尾。』","fade");
  save(); main();
}, "sub");
btn("沉默", ()=>{
  log("你看着海。", "fade");
  log("他也不催你。", "fade");
  save(); main();
}, "ghost");
btn("回去", main, "sub");
  }

  function ch7_openLighthouse(){
    markMetNPC("灯塔看守");
    clearActions();
    log("灯塔看守没有解释任何事。","fade");
    log(rand([
      "他只是把灯调到合适的位置。",
      "他看了一眼海，又把视线收回去。",
      "他像是在听风，风像是在听他。"
    ]),"fade");
    btn("回去", main, "sub");
  }
function ch7_sit10s(){
  const m = ensureChMeta("ch7", { layer:"现实", tuned:{}, sat:false });
  const tunedCount = Object.keys(m.tuned||{}).length;

  log("你坐下。", "fade");
  setUILocked(true);
  let t = 10;

  const tick = () => {
    if (t <= 0){
      log("十秒之后，你还在。海也还在。", "fade");

      m.sat = true;
      setUILocked(false);

      // 还没调满：回到海边继续
      if (tunedCount < 3){
        log("你忽然想到：你还可以再调调注意力。", "fade");
        save(); main();
        return;
      }

      // 已调满：触发结尾（只播一次，可在长椅重看）
      save();
      triggerEnding();
      return;
    }
    log("……", "fade");
    t -= 2;
    setTimeout(tick, 900);
  };
  setTimeout(tick, 700);
}

function triggerEnding(force){
  try{
    state.flags = state.flags || {};
    if (!force && state.flags.endingDone) return;

    const m = ensureChMeta("ch7", { layer:"现实", tuned:{}, sat:false });
    const tunedCount = Object.keys(m.tuned||{}).length;
    if (tunedCount < 3){
      log("你摸到一截没接上的秒针。", "fade");
      log("你还可以再调调注意力。", "fade");
      save(); main();
      return;
    }

    state.flags.endingDone = true;
    try{ state.meta = state.meta || {}; state.meta.endingsUnlocked = true; state.meta.endingsUnlockedAt = Date.now(); }catch(_){}
    save();

    const endLine = (typeof CHAPTER_END_LINE === "object" && CHAPTER_END_LINE[7]) ? CHAPTER_END_LINE[7] : "你站起来。";
    const m7 = ensureChMeta("ch7",{tunedCount:0,sat:false});
    const tuned = m7.tunedCount || 0;
    const lines = [
      "海风把盐贴在你眼角。",
      "你坐着的十秒里，身体没有变轻。",
      "你只是更清楚地听见：你还在。",
      "",
      "你调过" + tuned + "层白噪。",
      "每一层都像把一句话放回原处。",
      "广播里那声“离开”又响了一次。",
      "这一次它不像命令，更像一个可能。",
      endLine
    ];

    const openEndDrawer = ()=>{
      try{ if (typeof unlockAchievement === "function") unlockAchievement("你到了"); }catch(e){}
      let html = `<div class="drawerTitle">你到了</div>`;
      html += `<p class="small">海风把盐贴在你眼角。你没变轻，但你还在。</p>`;
      html += `<div class="card" style="margin:10px 0; padding:12px;">`+
        `<div class="small" style="white-space:pre-wrap; color:#333;">${escapeHTML(endLine)}</div>`+
      `</div>`;
      try{
        if (window.Journey && typeof window.Journey.summary === "function"){
          html += `<div class="small" style="color:#666; margin:8px 0;">${escapeHTML(window.Journey.summary())}</div>`;
        }
      }catch(e){}

      html += `<div class="card" style="margin:10px 0; padding:12px;">`+
        `<div><b>下一步</b></div>`+
        `<p class="small">门口只会在梦里出现。</p>`+
        `<p class="small">去值班室，闭眼，做最后一次选择。</p>`+
        `<div class="menuRow" style="margin-top:10px;">`+
          `<button class="btn primary" onclick="(function(){closeDrawer();go('inn');})();">去值班室</button>`+
          `<button class="btn primary" onclick="(function(){closeDrawer();go('inn');setTimeout(function(){try{openSleepDrawer();}catch(e){}}, 140);})();">去值班室并睡过去</button>`+
        `</div>`+
      `</div>`;

      html += `<div class="menuRow">`+
        `<button class="btn sub" onclick="closeDrawer();main();">回到海边</button>`+
        `<button class="btn sub" onclick="closeDrawer();openMenuHub();">菜单</button>`+
        `<button class="btn ghost" onclick="archiveAndReset();">归档并重新开始</button>`+
      `</div>`;

      openDrawer(html);
    };

    if (window.TextPlayer && typeof TextPlayer.playLines === "function"){
      setUILocked(true);
      TextPlayer.playLines(lines, {
        allowEscClose:false,
        allowClickAdvance:true,
        allowClickToClose:false,
        holdLastLineRangeMs:[1100, 1500]
      }).then(()=>{
        setUILocked(false);
        openEndDrawer();
      });
    } else {
      lines.forEach(ln=>ln && log(ln, "fade"));
      openEndDrawer();
    }
  }catch(e){
    console.warn("ending failed", e);
    try{ setUILocked(false);}catch(_) {}
    save(); main();
  }
}

  // ====== 章节 UI：每章各地点的按钮（扩写版） ======
  Object.assign(CH_ACTIONS, {
    1: { // 雾玻璃城
      road: () => {
        btn("沿着路走", walk, "primary");
        btn("呼气显影", ch1_breatheImaging, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("去镜湖", ()=>go("water"), "sub");
        btn("去雾邮局", ()=>go("market"), "sub");
        btn("去镜塔", ()=>go("arcade"), "sub");
      },
      water: () => {
        btn("钓鱼", fish, "primary");
        btn("对水面呼气", ch1_breatheImaging, "sub");
        if (typeof openNetMender === "function") btn("看一眼修网人", openNetMender, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      market: () => {
        btn("逛摊位", marketMenu, "primary");
        if (typeof openSaltMaker === "function") btn("看一眼盐匠", openSaltMaker, "sub");
        btn("找雾邮差", ch1_fogPostman, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      diner: () => {
        btn("进小馆", dinerMenu, "primary");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      arcade: () => {
        if (invCount("镜塔门牌")>0){
          btn("推开写着『2』的门", ()=>enterChapter(2), "primary");
        } else {
          btn("摸摸门牌栏", ()=>{
            log("门牌栏是空的。你能闻到一点雾的冷。", "fade");
            save(); main();
          }, "sub");
        }
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      inn: () => {
        btn("休息", innMenu, "primary");
        btn("擦雾", ch1_wipeFog, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      }
    },

    2: { // 反向图书馆
      road: () => {
        btn("走一段", chapterWalk, "primary");
        btn("摘一个词", ()=>ch2_pickWord("road"), "sub");
        btn("环顾一下", chLook, "ghost");
        btn("去摘词台", ()=>go("market"), "sub");
        btn("去标牌门", ()=>go("arcade"), "sub");
      },
      water: () => {
        btn("钓鱼", fish, "primary");
        btn("从空白里摘词", ()=>ch2_pickWord("water"), "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      market: () => {
        btn("找借词人", ch2_openBorrower, "primary");
        btn("摘一个词", ()=>ch2_pickWord("market"), "sub");
        btn("逛摊位", marketMenu, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      diner: () => {
        btn("吃点东西", dinerMenu, "primary");
        btn("抄一行字（摘词）", ()=>ch2_pickWord("diner"), "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      arcade: () => {
        btn("塞词进标牌门", ch2_insertWordMenu, "primary");
        if (invCount("矿井碎票")>0){
          btn("穿过门后的走廊", ()=>enterChapter(3), "primary");
        }
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      inn: () => {
        btn("找归档员", ch2_openArchivist, "primary");
        btn("把手里的词放下", ()=>{
          const m = ensureChMeta("ch2", {words:[]});
          m.words = [];
          log("你把词放下。手指轻了一点。", "fade");
          save(); main();
        }, "sub");
        btn("休息", innMenu, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      }
    },

    3: { // 回声矿井
      road: () => {
        btn("走一段", chapterWalk, "primary");
        btn("环顾一下", chLook, "ghost");
        btn("去矿壁", ()=>go("arcade"), "sub");
        btn("去静默点", ()=>go("inn"), "sub");
        btn("去滴水洞", ()=>go("water"), "sub");
      },
      water: () => {
        btn("钓鱼", fish, "primary");
        btn("听水声", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      market: () => {
        btn("找敲钟工", ch3_openBellWorker, "primary");
        btn("逛摊位", marketMenu, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      diner: () => {
        btn("喝点热的", dinerMenu, "primary");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      arcade: () => {
        btn("敲墙扫描", ch3_ping, "primary");
        btn("环顾一下", chLook, "ghost");
        if (invCount("无重力门牌")>0){
          btn("沿着回声的方向走", ()=>enterChapter(4), "primary");
        }
        btn("回到路上", ()=>go("road"), "sub");
      },
      inn: () => {
        btn("静默点屏息", ch3_silence, "primary");
        btn("找听矿者", ch3_openListener, "sub");
        btn("休息", innMenu, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      }
    },

    4: { // 无重力水族馆
      road: () => {
        btn("走一段", chapterWalk, "primary");
        btn("问问管理员", ch4_openAdmin, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("去阀门间", ()=>go("market"), "sub");
        btn("去穹顶", ()=>go("arcade"), "sub");
        btn("去缸室边", ()=>go("water"), "sub");
      },
      water: () => {
        btn("钓鱼", fish, "primary");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      market: () => {
        btn("翻转阀门（换重力）", ch4_flip, "primary");
        btn("找技师", ch4_openTech, "sub");
        btn("逛摊位", marketMenu, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      diner: () => {
        btn("坐一会儿", dinerMenu, "primary");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      arcade: () => {
        btn("漂向穹顶边缘", ch4_tryDome, "primary");
        btn("环顾一下", chLook, "ghost");
        if (invCount("面具线头")>0){
          btn("沿着『5』走向夜市", ()=>enterChapter(5), "primary");
        }
        btn("回到路上", ()=>go("road"), "sub");
      },
      inn: () => {
        btn("休息", innMenu, "primary");
        btn("靠墙稳一下（+1 精力）", ()=>{
          state.energy = Math.min(MAX_ENERGY, state.energy + 1);
          log("你靠着墙，觉得自己更有重量。", "fade");
          save(); main();
        }, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      }
    },

    5: { // 面具集市
      road: () => {
        btn("走一段", chapterWalk, "primary");
        btn("环顾一下", chLook, "ghost");
        btn("去面具摊", ()=>go("market"), "sub");
        btn("去茶摊", ()=>go("diner"), "sub");
        btn("去检票口", ()=>go("arcade"), "sub");
        btn("去试戴镜", ()=>go("water"), "sub");
      },
      water: () => {
        btn("钓鱼", fish, "primary");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      market: () => {
        btn("找面具匠", ch5_openMaskMaker, "primary");
        btn("逛摊位", marketMenu, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      diner: () => {
        btn("找茶摊阿姨", ch5_openTeaAunt, "primary");
        btn("吃点东西", dinerMenu, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      arcade: () => {
        btn("找检票人", ch5_openInspector, "primary");
        if (invCount("车站残票")>0){
          btn("穿过检票口的门", ()=>enterChapter(6), "primary");
        }
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      inn: () => {
        btn("休息", innMenu, "primary");
        btn("摘下面具喘口气", ()=>{
          const m = ensureChMeta("ch5", {mask:null, dur:0, seen:{}, distinct:0, passed:0, got:false});
          m.mask = null;
          m.dur = 0;
          log("你把脸还给自己一会儿。", "fade");
          save(); main();
        }, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      }
    },

    6: { // 裂缝车站
      road: () => {
        btn("走一段", chapterWalk, "primary");
        btn("找站务员", ch6_openStationStaff, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("去时刻表墙", ()=>go("market"), "sub");
        btn("去长椅", ()=>go("diner"), "sub");
        btn("去闸机积水", ()=>go("water"), "sub");
        btn("去出口", ()=>go("arcade"), "sub");
        btn("去白线修复点", ()=>go("inn"), "sub");
      },
      water: () => {
        btn("捞一捞（钓鱼）", fish, "primary");
        btn("剪掉十秒", ch6_clipBack, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      market: () => {
        btn("找修表人", ch6_openWatchFixer, "primary");
        btn("逛摊位", marketMenu, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      diner: () => {
        btn("坐长椅等一下（选择：等待）", ()=>ch6_doChoice("等待"), "primary");
        btn("做选择：冲刺", ()=>ch6_doChoice("冲刺"), "sub");
        btn("做选择：回头", ()=>ch6_doChoice("回头"), "sub");
        btn("剪掉十秒", ch6_clipBack, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("吃点东西", dinerMenu, "sub");
        btn("回到路上", ()=>go("road"), "sub");
      },
      arcade: () => {
        btn("剪掉十秒", ch6_clipBack, "primary");
        btn("做选择：上车/不上车", ()=>ch6_doChoice("上车/不上车"), "sub");
        if (invCount("海边车票")>0){
          btn("刷卡上车（去海边）", ()=>enterChapter(7), "primary");
        }
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      inn: () => {
        btn("白线修复（降裂痕）", ch6_repair, "primary");
        btn("休息", innMenu, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      }
    },

    7: { // 白噪海岸
      road: () => {
        btn("走一段", chapterWalk, "primary");
        btn("调到『现实』", ()=>ch7_tune("现实"), "sub");
        btn("调到『期待』", ()=>ch7_tune("期待"), "sub");
        btn("调到『回声』", ()=>ch7_tune("回声"), "sub");
        btn("环顾一下", chLook, "ghost");
        btn("去海边", ()=>go("water"), "sub");
        btn("去冰棍柜", ()=>go("market"), "sub");
        btn("去灯塔", ()=>go("arcade"), "sub");
        btn("去长椅", ()=>go("inn"), "sub");
      },
      water: () => {
        btn("钓鱼", fish, "primary");
        btn("调到『现实』", ()=>ch7_tune("现实"), "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      market: () => {
        btn("找冰棍老板", ch7_openIcePop, "primary");
        btn("逛摊位", marketMenu, "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      diner: () => {
        btn("喝点东西", dinerMenu, "primary");
        btn("听浪（调到回声）", ()=>ch7_tune("回声"), "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      arcade: () => {
        btn("找灯塔看守", ch7_openLighthouse, "primary");
        btn("调到『期待』", ()=>ch7_tune("期待"), "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      },
      inn: () => {
        const m = ensureChMeta("ch7", { layer:"现实", tuned:{}, sat:false });
        const tunedCount = Object.keys(m.tuned||{}).length;
        if (state.flags && state.flags.endingDone){
          btn("重看结尾", ()=>triggerEnding(true), "sub");
        } else if (m.sat && tunedCount >= 3){
          btn("把今天写进今天", triggerEnding, "sub");
        }
        btn("坐十秒", ch7_sit10s, "primary");
        btn("调到『现实』", ()=>ch7_tune("现实"), "sub");
        btn("环顾一下", chLook, "ghost");
        btn("回到路上", ()=>go("road"), "sub");
      }
    }
  });

window.main = function(){
    const ch = curChapter();
    applySkin(ch);

    // 章节标题写到页面顶部
    try { const el = document.getElementById("chapterName"); if (el) el.textContent = chTitleLine(); } catch(e) {}

    // 序章仍走原版 main
    if (ch === 0){
      return BASE_MAIN();
    }



    // 梦里：使用通用 dreamActions（跨章节一致）
    ensureDreamState();
    if (state.flags && state.flags.inDream){
      try{ const el = document.getElementById("chapterName"); if (el) el.textContent = "梦中"; }catch(e){}
      clearActions();
      if (typeof window.dreamActions === "function") window.dreamActions();
      updateStatus();
      updateLocations();
      btn("提示", showHintDrawer, "ghost");
      btn("菜单", openMenuHub, "sub");
      return;
    }

    // 入章介绍（首次进入自动播放）
    if (playIntroIfNeeded(ch)) return;

    clearActions();

    // 标题提示：写到页面顶部，不写进日志（避免刷屏）
    try { const el = document.getElementById("chapterName"); if (el) el.textContent = chTitleLine(); } catch(e) {}

    const here = state.here || "road";
    const handler = (CH_ACTIONS[ch] && CH_ACTIONS[ch][here]) ? CH_ACTIONS[ch][here] : null;
    if (handler) handler();
    else log("这里暂时还没写完。", "fade");

    // 安全屋（休息点）常驻功能：OC 企划的“打卡/留言/日记”入口
    // 章节动作里保留“休息/章机制”，这里补齐“记录与打卡”。
    if (here === "inn"){
      try{
        if (typeof window.showBulletinBoard === "function") btn("看看留言板", showBulletinBoard, "ghost");
        if (typeof window.showDiary === "function") btn("写在日记里", showDiary, "ghost");
        if (typeof window.claimDailySticker === "function") btn("登记一次打卡", claimDailySticker, "ghost");
        if (typeof window.showDreamBook === "function") btn("梦的图鉴", showDreamBook, "ghost");
      }catch(e){}
    }

    const _inSecret = (typeof isSecretHere === "function") ? isSecretHere() : (String(here||"").indexOf("secret_")===0);

    // 如果已经发现入口，在这里露出（不占地图）
    try{ if (!_inSecret) renderSecretEntranceButton(); }catch(e){}

    // 通用按钮（可按你喜好删减）
    btn("站一会儿", standStill, "sub");
    btn("翻随身", useItemMenu, "sub");
    if (!_inSecret && here !== "road") btn("回到" + (placeName.road || "路上"), ()=>go("road"), "sub");

    updateStatus();
    updateLocations();

    btn("摸摸掌心", chTouch, "ghost");
    btn("提示", showHintDrawer, "ghost");
    btn("菜单", openMenuHub, "sub");
  };

  // ====== 进入章节（供按钮调用） ======
    // ====== 进入章节（供按钮调用） ======
  // 统一走“呼吸传送”入口：保证播片一致、不可一键跳过整段。
  window.enterChapter = function(n){
    const target = Number(n);
    if (Number.isNaN(target)) return;

    const from = curChapter();
    if (target !== from){
      const line = (typeof CHAPTER_END_LINE === "object" && CHAPTER_END_LINE[from]) ? CHAPTER_END_LINE[from] : "";
      if (line) log(line, "fade");
    }

    // 章间隔离：离开当前章前先“用掉”关键票根（示例：如果存在）
    // 你可以把这里改成：每章只保留“痕迹”，不保留“物”
    if (curChapter() === 0 && invCount("潮湿票根") > 0){
      loseItem("潮湿票根", 1);
    }

    // 统一用呼吸传送进入目标章（默认落点：road）
    breathTravelTo(target, "road");
  };


  // 兼容：如果原代码里调用 enterChapter1，就重定向到 enterChapter(1)
  if (typeof window.enterChapter1 === "function"){
    window.enterChapter1 = function(){ window.enterChapter(1); };
  }

  // ====== 覆盖：呼吸菜单（跨章统一入口） ======
    function breathTravelTo(targetCh, place){
    place = place || "road";
    try{ closeDrawer(); }catch(e){}

    state.meta = state.meta || {};
    state.meta.pendingAnchor = { chapter: targetCh };

    // 传送播片（完整版A）：最后一行替换为目的地地点名
    const destName = placeNameForChapter(targetCh, place);
    const lines = BREATH_CUTSCENE_A_LINES.slice(0, BREATH_CUTSCENE_A_LINES.length - 1).concat(destName);

    // 优先使用 TextPlayer：点击推进下一句；禁止 ESC 一键跳过整段；最后地点名强制停留 1.2–1.6s
    if (window.TextPlayer && typeof TextPlayer.playLines === "function"){
      setUILocked(true);
      TextPlayer.playLines(lines, {
        allowEscClose: false,
        allowClickAdvance: true,
        allowClickToClose: false,
        holdLastLineRangeMs: [1200, 1600]
      }).then(()=>{
        // 播片结束后落地
        if (typeof goImmediate === "function"){
          goImmediate(place, { skipPre:true });
        } else if (typeof go === "function"){
          go(place);
        } else {
          state.here = place;
          save();
          main();
        }
      });
      return;
    }

    // 退化：逐句写入日志（依旧不提供“一键跳过整段”）
    setUILocked(true);
    let i = 0;
    const step = () => {
      if (i >= lines.length){
        if (typeof goImmediate === "function") goImmediate(place, { skipPre:true });
        else if (typeof go === "function") go(place);
        else { state.here = place; save(); main(); }
        return;
      }
      const ln = lines[i];
      if (ln && String(ln).trim()) log(ln, "fade");
      i++;
      const isLast = (i >= lines.length);
      const ms = isLast ? (1200 + Math.floor(Math.random()*401)) : 650;
      setTimeout(step, ms);
    };
    step();
  }

window.openBreathDrawer = function(){
    const ch = curChapter();
    applySkin(ch);

    const max = unlockedMax();
    let html = `<div class="drawerTitle">传送</div>`;
    html += `<div class="small" style="color:#666;margin:6px 0 10px;">跨章只能通过“呼吸”。你现在在：${escapeHTML(chTitleLine())}</div>`;

    html += `<div class="small" style="color:#666;margin:10px 0 6px;">可去的方向</div>`;

    for (let i=0;i<=max;i++){
      const meta = CHAPTER_META[i] || {title:"第"+i+"章"};
      html += `<div class="menuRow"><button class="btn sub" onclick="breathTravelTo(${i},'road')">${escapeHTML(meta.title)}</button></div>`;
    }

    // 允许“跳转回已解锁的上一章”（快捷）
    if (ch > 0){
      html += `<div class="small" style="color:#666;margin:10px 0 6px;">快捷</div>`;
      html += `<div class="menuRow"><button class="btn ghost" onclick="breathTravelTo(${ch-1},'road')">回到上一章</button></div>`;
      html += `<div class="menuRow"><button class="btn ghost" onclick="breathTravelTo(${ch},'road')">回到本章起点</button></div>`;
    }

    html += `<div class="menuRow"><button class="btn sub" onclick="closeDrawer();">关闭</button></div>`;

    // 暴露给 onclick
    window.breathTravelTo = breathTravelTo;

    openDrawer(html);
  };

  // ====== 初始化一次解锁字段 ======
  unlockedMax();

  console.log("[chapters_scaffold] loaded.");
})();
