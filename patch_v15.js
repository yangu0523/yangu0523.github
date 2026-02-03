// patch_v15.js
// 扩展：存档位 / 更完整的黑匣子 / 更认真一点的多结局
(function(){
  if (window.__PATCH_V15__) return;
  window.__PATCH_V15__ = true;

  const CH_TITLES = {
    0: "你记住的路",
    1: "雾玻璃城",
    2: "反向图书馆",
    3: "回声矿井",
    4: "无重力水族馆",
    5: "面具集市",
    6: "裂缝车站",
    7: "白噪海岸"
  };

  function safeFn(name){
    try{ return (typeof window[name] === "function") ? window[name] : null; }catch(e){ return null; }
  }

  function esc(s){
    try{ return (typeof escapeHTML === "function") ? escapeHTML(s) : String(s); }catch(e){ return String(s); }
  }

  function nowTs(){ return Date.now(); }

  function fmt(ts){
    try{
      const d = new Date(ts);
      const pad = (n)=>String(n).padStart(2,"0");
      return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }catch(e){ return String(ts||""); }
  }

  function getHereName(s){
    try{
      const h = (s && s.here) ? s.here : "road";
      if (typeof placeName === "object" && placeName && placeName[h]) return placeName[h];
      return h;
    }catch(e){ return "road"; }
  }

  function snapLine(s){
    try{
      const ch = (s && s.meta && typeof s.meta.chapter === "number") ? s.meta.chapter : 0;
      const title = CH_TITLES[ch] || ("第"+ch+"章");
      const here = getHereName(s);
      const coin = (s && typeof s.coin === "number") ? s.coin : 0;
      const e = (s && typeof s.energy === "number") ? s.energy : 0;
      const h = (s && typeof s.hunger === "number") ? s.hunger : 0;
      return `${title} · ${here} · 零钱${coin} · 体力${e} · 饥饿${h}`;
    }catch(e){
      return "（看不清的存档）";
    }
  }

  // ====== 存档位 ======
  const SLOT_COUNT = 3;
  const BASE_KEY = (typeof SAVE_KEY !== "undefined") ? SAVE_KEY : "soft_pain_save";
  const SLOT_PREFIX = BASE_KEY + "_slot_";

  function slotKey(i){ return SLOT_PREFIX + String(i); }

  function readSlot(i){
    try{
      const raw = localStorage.getItem(slotKey(i));
      if (!raw) return null;
      const payload = JSON.parse(raw);
      if (payload && payload.state) return payload;
      // 兼容：旧格式直接就是 state
      return { savedAt: 0, note:"", state: payload };
    }catch(e){
      return null;
    }
  }

  function writeSlot(i, payload){
    localStorage.setItem(slotKey(i), JSON.stringify(payload));
  }

  function deleteSlot(i){
    localStorage.removeItem(slotKey(i));
  }

  window.saveToSlot = function(i){
    try{
      if (typeof state === "undefined") return;
      const s = state;
      const payload = {
        v: 15,
        savedAt: nowTs(),
        note: "",
        state: s
      };
      writeSlot(i, payload);
      try{ if (typeof toast === "function") toast("已存到存档位 " + i); }catch(e){}
      try{
        state.meta = state.meta || {};
        state.meta.metaSaves = (state.meta.metaSaves||0) + 1;
        save();
      }catch(e){}
      openSaveDrawer();
    }catch(e){
      try{ if (typeof toast === "function") toast("存档失败。"); }catch(_){}
    }
  };

  window.loadFromSlot = function(i){
    try{
      const payload = readSlot(i);
      if (!payload || !payload.state){
        try{ if (typeof toast === "function") toast("这个存档位是空的。"); }catch(_){}
        return;
      }
      // 替换全局 state（游戏原生就是一个对象）
      state = payload.state;

      try{ if (window.Migrate && typeof window.Migrate.run === "function") window.Migrate.run(state); }catch(e){}
      try{ if (typeof applyUISettings === "function") applyUISettings(); }catch(e){}
      try{
        state.meta = state.meta || {};
        state.meta.metaLoads = (state.meta.metaLoads||0) + 1;
      }catch(e){}
      try{ if (typeof save === "function") save(); }catch(e){}
      try{ if (typeof toast === "function") toast("已读档：存档位 " + i); }catch(_){}

      // 读档的瞬间，给一点很轻的提示，不刷屏
      try{
        if (typeof log === "function"){
          log("[meta]你把这一刻从编号里取出来。", "fade");
        }
      }catch(e){}
      try{ if (typeof closeDrawer === "function") closeDrawer(); }catch(e){}
      try{ if (typeof main === "function") main(); }catch(e){}
    }catch(e){
      try{ if (typeof toast === "function") toast("读档失败。"); }catch(_){}
    }
  };

  window.deleteSlot = function(i){
    try{
      deleteSlot(i);
      try{ if (typeof toast === "function") toast("已删除存档位 " + i); }catch(_){}
      openSaveDrawer();
    }catch(e){}
  };

  function exportText(){
    try{
      return JSON.stringify({ v:15, exportedAt: nowTs(), state: state }, null, 2);
    }catch(e){
      return "";
    }
  }

  window.openExportDrawer = function(){
    const txt = exportText();
    const html = `
      <div class="drawerTitle">导出存档</div>
      <p class="small">把它当作一段可携带的梦。复制走，或者留在这里。</p>
      <textarea id="saveExportBox" style="width:100%;min-height:220px;box-sizing:border-box;border:1px solid rgba(0,0,0,.12);border-radius:12px;padding:10px;font-family:ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;font-size:12px;line-height:1.55;">${esc(txt)}</textarea>
      <div class="menuRow">
        <button class="btn primary" onclick="(function(){try{const el=document.getElementById('saveExportBox');el.focus();el.select();document.execCommand('copy');toast('已复制（如果浏览器允许）');}catch(e){toast('复制失败：请手动复制');}})();">复制</button>
        <button class="btn sub" onclick="openSaveDrawer();">返回</button>
        <button class="btn sub" onclick="closeDrawer();">关闭</button>
      </div>
    `;
    openDrawer(html);
    try{ const el = document.getElementById("saveExportBox"); if (el) { el.focus(); el.select(); } }catch(e){}
  };

  window.openImportDrawer = function(targetSlot){
    const slot = (typeof targetSlot === "number") ? targetSlot : null;
    const title = slot ? `导入到存档位 ${slot}` : "导入为当前存档";
    const html = `
      <div class="drawerTitle">${title}</div>
      <p class="small">粘贴一段存档文本。它会很冷，但会完整。</p>
      <textarea id="saveImportBox" style="width:100%;min-height:220px;box-sizing:border-box;border:1px solid rgba(0,0,0,.12);border-radius:12px;padding:10px;font-family:ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;font-size:12px;line-height:1.55;" placeholder="在这里粘贴..."></textarea>
      <div class="menuRow">
        <button class="btn primary" onclick="(function(){
          try{
            const raw = (document.getElementById('saveImportBox')||{}).value || '';
            const obj = JSON.parse(raw);
            const st = obj && obj.state ? obj.state : obj;
            if (!st){ toast('没读到存档。'); return; }
            if (${slot===null ? "true" : "false"}){ /* to current */ }
          }catch(e){ toast('解析失败：请确认你粘贴的是完整JSON'); return; }

          try{
            const raw = (document.getElementById('saveImportBox')||{}).value || '';
            const obj = JSON.parse(raw);
            const st = obj && obj.state ? obj.state : obj;
            if (!st){ toast('没读到存档。'); return; }

            if (${slot===null ? "true" : "false"}){
              state = st;
              try{ if (window.Migrate && typeof window.Migrate.run === 'function') window.Migrate.run(state); }catch(e){}
              try{ if (typeof applyUISettings === 'function') applyUISettings(); }catch(e){}
              try{ if (typeof save === 'function') save(); }catch(e){}
              toast('已导入为当前存档。');
              closeDrawer(); main();
              return;
            }

            const payload = { v:15, savedAt: Date.now(), note:'import', state: st };
            localStorage.setItem('${slot===null ? "" : slotKey(slot)}', JSON.stringify(payload));
            toast('已导入到存档位 ${slot}。');
            openSaveDrawer();
          }catch(e){
            toast('导入失败。');
          }
        })();">导入</button>
        <button class="btn sub" onclick="openSaveDrawer();">返回</button>
        <button class="btn sub" onclick="closeDrawer();">关闭</button>
      </div>
    `;
    openDrawer(html);
    try{ const el = document.getElementById("saveImportBox"); if (el) el.focus(); }catch(e){}
  };

  window.openSaveDrawer = function openSaveDrawer(){
    let html = `<div class="drawerTitle">存档</div>`;
    html += `<p class="small">存档保存在你的浏览器里。你可以把一段路折进编号里，或者把它导出来。</p>`;
    html += `<div class="card" style="padding:12px;margin:10px 0;">`;
    html += `<div class="small" style="color:#666;">当前：${esc(snapLine(state))}</div>`;
    html += `</div>`;

    for (let i=1;i<=SLOT_COUNT;i++){
      const p = readSlot(i);
      const has = !!(p && p.state);
      const when = has ? fmt(p.savedAt) : "（空）";
      const line = has ? snapLine(p.state) : "这格还没装东西。";
      html += `<div class="card" style="padding:12px;margin:10px 0;">`;
      html += `<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">`;
      html += `<div><b>存档位 ${i}</b><div class="small" style="color:#666;margin-top:4px;">${esc(when)}</div></div>`;
      html += `<div class="small" style="color:#999;">${has ? "已保存" : "空"}</div>`;
      html += `</div>`;
      html += `<div class="small" style="color:#666;margin-top:8px;white-space:pre-wrap;">${esc(line)}</div>`;
      html += `<div class="menuRow" style="margin-top:10px;">`;
      html += `<button class="btn primary" onclick="saveToSlot(${i});">保存到这里</button>`;
      html += `<button class="btn sub" onclick="loadFromSlot(${i});" ${has?"":"disabled"}>读档</button>`;
      html += `<button class="btn ghost" onclick="deleteSlot(${i});" ${has?"":"disabled"}>删除</button>`;
      html += `</div>`;
      html += `</div>`;
    }

    html += `<div class="card" style="padding:12px;margin:10px 0;">`;
    html += `<div><b>导入 / 导出</b></div>`;
    html += `<div class="menuRow" style="margin-top:10px;">`;
    html += `<button class="btn sub" onclick="openExportDrawer();">导出当前</button>`;
    html += `<button class="btn sub" onclick="openImportDrawer();">导入为当前</button>`;
    html += `<button class="btn ghost" onclick="openImportDrawer(1);">导入到1</button>`;
    html += `<button class="btn ghost" onclick="openImportDrawer(2);">导入到2</button>`;
    html += `<button class="btn ghost" onclick="openImportDrawer(3);">导入到3</button>`;
    html += `</div>`;
    html += `</div>`;

    html += `<div class="menuRow">`;
    html += `<button class="btn sub" onclick="openMenuHub();">返回菜单</button>`;
    html += `<button class="btn sub" onclick="closeDrawer();">关闭</button>`;
    html += `</div>`;

    openDrawer(html);
  };

  // ====== 更舒服一点的菜单（并塞进存档入口） ======
  const _oldOpenMenu = safeFn("openMenuHub");

  window.openMenuHub = function(){
    // 如果原菜单不存在，直接回退
    if (!_oldOpenMenu && typeof openDrawer !== "function") return;
    // 轻量：我们用更紧凑的分组，减少“无用按钮”的占位
    const has = (n)=>typeof window[n]==="function";
    const b = (label, fn, cls="sub", close=true)=>{
      if (!has(fn)) return "";
      const call = close ? `closeDrawer();${fn}();` : `${fn}();`;
      return `<button class="btn ${cls}" onclick="${call}">${esc(label)}</button>`;
    };

    let html = `<div class="drawerTitle">菜单</div>`;
    html += `<p class="small">你可以慢一点。所有东西都在这里。</p>`;

    // 记录
    html += `<div class="card" style="padding:12px;margin:10px 0;">`;
    html += `<div><b>记录</b></div>`;
    html += `<div class="menuRow" style="margin-top:10px;">`;
    html += b("日记", "showDiary", "sub", true);
    html += b("留言板", "showBulletinBoard", "sub", true);
    html += b("笔记本", "showNotebook", "sub", true);
    html += b("旅程", "showJourney", "ghost", true);
    html += b("任务板", "showTaskBoard", "ghost", true);
    html += `</div></div>`;

    // 随身 / 图鉴
    html += `<div class="card" style="padding:12px;margin:10px 0;">`;
    html += `<div><b>随身</b></div>`;
    html += `<div class="menuRow" style="margin-top:10px;">`;
    html += b("翻随身", "useItemMenu", "primary", true);
    html += b("状态", "showStatus", "sub", true);
    html += b("NPC图鉴", "showNPCCodex", "sub", true);
    html += b("梦的图鉴", "showDreamBook", "sub", true);
    html += b("成就", "showAchievements", "ghost", true);
    html += b("黑匣子", "showBlackBox", "ghost", true);
    html += `</div></div>`;

    // 行动
    html += `<div class="card" style="padding:12px;margin:10px 0;">`;
    html += `<div><b>行动</b></div>`;
    html += `<div class="menuRow" style="margin-top:10px;">`;
    html += b("闭眼 / 睡过去", "openSleepDrawer", "primary", true);
    html += b("醒来", "wakeUp", "sub", true);
    html += b("方位", "openDirectionDrawer", "sub", true);
    html += b("呼吸传送", "openBreathDrawer", "sub", true);
    html += b("联系终端", "openTerminal", "ghost", true);
    // 改签：更像 meta 功能，放到更轻的位置
    html += b("改签", "openRerouteDrawer", "ghost", true);
    html += `</div></div>`;

    // 系统
    html += `<div class="card" style="padding:12px;margin:10px 0;">`;
    html += `<div><b>系统</b></div>`;
    html += `<div class="menuRow" style="margin-top:10px;">`;
    html += `<button class="btn primary" onclick="openSaveDrawer();">存档</button>`;
    html += b("设置", "showSettings", "sub", true);
    html += b("帮助", "showHelp", "ghost", true);
    html += b("归档", "archiveMenu", "ghost", true);
    html += `</div></div>`;

    html += `<div class="menuRow">`;
    html += `<button class="btn sub" onclick="closeDrawer();">关闭</button>`;
    html += `</div>`;

    openDrawer(html);
  };

  // ====== 黑匣子：把结局写全 ======
  window.showBlackBox = function(){
    try{ if (typeof ensureCompletionTrack === "function") ensureCompletionTrack(); }catch(e){}
    let p = {npcSeen:0,npcTotal:0,mapSeen:0,mapTotal:0};
    try{ if (typeof getTrueEndingProgress === "function") p = getTrueEndingProgress(); }catch(e){}

    const NAME = {
      board: "证据还在",
      stay: "留在梦里",
      loop: "二次醒来",
      rip: "你把它放下了",
      archive: "封存",
      arrive: "抵达",
      dial: "拨号",
      handover: "交给站务员",
      message: "把话留给下一位"
    };

    const seen = (state && state.meta && state.meta.endingsSeen) ? state.meta.endingsSeen : {};
    const keys = Object.keys(NAME);

    let html = `<div class="drawerTitle">黑匣子</div>`;
    html += `<p class="small">它不解释发生了什么。它只记录你走过了什么。</p>`;

    html += `<div class="card" style="margin:10px 0; padding:12px;">`;
    html += `<div><b>完成度</b></div>`;
    html += `<div class="small" style="color:#666; margin-top:6px;">NPC：${p.npcSeen}/${p.npcTotal} · 地图：${p.mapSeen}/${p.mapTotal}</div>`;
    html += `</div>`;

    html += `<div class="card" style="margin:10px 0; padding:12px;">`;
    const got = keys.filter(k=>seen && seen[k]).length;
    html += `<div><b>结局记录</b> <span class="small" style="color:#666;">(${got}/${keys.length})</span></div>`;
    html += `<div style="margin-top:10px;">`;
    keys.forEach(k=>{
      const ok = !!(seen && seen[k]);
      html += `<div style="display:flex;justify-content:space-between;gap:10px;margin:6px 0;">`+
        `<div>${esc(NAME[k])}</div>`+
        `<div class="small" style="color:${ok?'#3a7':'#999'};">${ok?'已写入':'未写入'}</div>`+
      `</div>`;
    });
    html += `</div>`;
    html += `</div>`;

    html += `<div class="menuRow">`+
      `<button class="btn sub" onclick="openMenuHub();">返回</button>`+
      `<button class="btn sub" onclick="closeDrawer();">关闭</button>`+
    `</div>`;

    openDrawer(html);
  };

  
  // ====== NPC 图鉴：补细节（更软一点的记忆） ======
  const NPC_PROFILE = {
    "雾邮差": { tag:"雾玻璃城", where:"雾玻璃城·路口/水边", 
      desc:"他背着邮袋，邮袋里不是信，是潮湿的纸。\n你问他把信送给谁，他说：送给还没醒的那个人。",
      quote:"“雾不是遮挡，是邮戳。”"
    },
    "归档员": { tag:"反向图书馆", where:"反向图书馆·值班室/书墙", 
      desc:"他把每一段经历都折得很整齐。\n折得太整齐的东西看起来像没发生过，但他知道它发生过。",
      quote:"“归档不是忘记，是把痛放进抽屉里。”"
    },
    "借词人": { tag:"反向图书馆", where:"反向图书馆·书架间", 
      desc:"他借走你的词，也把词还给你。\n借与还之间，他只收取一口呼吸。",
      quote:"“你可以先借我一个‘允许’。”"
    },
    "敲钟工": { tag:"雾玻璃城", where:"雾玻璃城·路口", 
      desc:"他敲钟不是报时，是把你从一段空白里敲出来。\n钟声薄，像玻璃擦过。",
      quote:"“别急。钟会替你走一半。”"
    },
    "听矿者": { tag:"回声矿井", where:"回声矿井·矿壁旁", 
      desc:"他把耳朵贴在石头上，听回声有没有被人领走。\n他听见你也在回声里，就不再逼你说话。",
      quote:"“回声不是重复，是迟到的回答。”"
    },
    "漂浮管理员": { tag:"无重力水族馆", where:"无重力水族馆·缸室", 
      desc:"他在失重里登记重量。\n他问你：你今天带了多少？你答不出，他也不追问。",
      quote:"“重量不需要解释，只需要被看见。”"
    },
    "缸室技师": { tag:"无重力水族馆", where:"无重力水族馆·控制台", 
      desc:"他修的是玻璃，不是鱼。\n他把裂缝抚平的时候，很像把一段话说到一半又收回去。",
      quote:"“别怕裂。裂缝也是通风口。”"
    },
    "面具匠": { tag:"面具集市", where:"面具集市·摊位深处", 
      desc:"他做面具的时候不看你脸，只看你沉默的部分。\n他把沉默做成形状，让你可以戴着走。",
      quote:"“你可以不解释。戴上就行。”"
    },
    "茶摊阿姨": { tag:"面具集市", where:"面具集市·茶摊", 
      desc:"她把茶递给你时，手很稳。\n稳得像她早就见过你很多次。",
      quote:"“喝一点。苦是正常的。”"
    },
    "检票人": { tag:"裂缝车站", where:"裂缝车站·闸口", 
      desc:"他看你的票，也看你的眼神。\n他不拆穿你——他只把‘通过’轻轻放在你肩上。",
      quote:"“票是真的，你也是真的。”"
    },
    "修表人": { tag:"裂缝车站", where:"裂缝车站·钟面下", 
      desc:"他修的不只是表。\n他把断掉的秒针接回去，好让你有地方存放那十秒。",
      quote:"“时间不是用来追的，是用来抱一下的。”"
    },
    "站务员": { tag:"裂缝车站", where:"裂缝车站·候车区", 
      desc:"他把人送走，也把人留住。\n他知道你站在中间，所以他只说：慢点。",
      quote:"“你可以晚一点再决定。”"
    },
    "冰棍老板": { tag:"白噪海岸", where:"白噪海岸·海边摊", 
      desc:"他卖的是冷。\n冷能把某些热的东西按住一下，让你不至于当场碎掉。",
      quote:"“甜不一定救你，但冷可以先让你活着。”"
    },
    "灯塔看守": { tag:"白噪海岸", where:"白噪海岸·灯塔下", 
      desc:"他不问你要去哪。\n他只把灯照在你脚边，像说：路在这。",
      quote:"“看不清没关系。你先走一步。”"
    }
  };

  const _oldShowNPC = safeFn("showNPCCodex");
  window.showNPCCodex = function(){
    try{
      const met = (state && state.meta && state.meta.metNPC) ? state.meta.metNPC : {};
      let required = [];
      try{ required = (typeof TRUE_ENDING_REQUIRED_NPCS !== "undefined") ? TRUE_ENDING_REQUIRED_NPCS.slice() : []; }catch(e){ required = []; }

      const all = new Set([ ...required, ...Object.keys(met||{}) ]);
      const list = Array.from(all);

      // zh sort, met first, required next
      const zhCmp = (a,b)=>{
        try{ return a.localeCompare(b, "zh"); }catch(e){ return String(a).localeCompare(String(b)); }
      };
      list.sort((a,b)=>{
        const am = !!(met && met[a]);
        const bm = !!(met && met[b]);
        if (am !== bm) return am ? -1 : 1;
        const ar = required.indexOf(a) >= 0;
        const br = required.indexOf(b) >= 0;
        if (ar !== br) return ar ? -1 : 1;
        return zhCmp(a,b);
      });

      const metCount = Object.keys(met||{}).filter(k=>met[k]).length;
      const totalNeed = required.length || list.length;

      let html = `<div class="drawerTitle">NPC图鉴</div>`;
      html += `<p class="small">你不一定记得他们的脸，但你记得他们把你从哪里扶了一把。</p>`;
      html += `<div class="card" style="margin:10px 0; padding:12px;">`+
        `<div class="small" style="color:#666;">已确认：${metCount} · 关键NPC：${Math.min(metCount,totalNeed)}/${totalNeed}</div>`+
      `</div>`;

      list.forEach(name=>{
        const ok = !!(met && met[name]);
        const p = NPC_PROFILE[name] || null;
        const title = ok ? name : "？？？";
        const tag = p ? (p.tag || "") : "";
        const where = p ? (p.where || "") : "";
        const desc = p ? (p.desc || "") : "";
        const quote = p ? (p.quote || "") : "";

        html += `<div class="card" style="margin:10px 0; padding:12px;">`;
        html += `<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">`+
          `<div><b>${esc(title)}</b>${ok?``:` <span class="small" style="color:#999;">（未确认）</span>`}</div>`+
          `<div class="small" style="color:#999;">${esc(tag)}</div>`+
        `</div>`;

        if (ok){
          if (desc){
            html += `<div style="margin-top:8px;white-space:pre-wrap;">${esc(desc)}</div>`;
          } else {
            html += `<div class="small" style="margin-top:8px;color:#666;">你记得他从人群里把你捞出来了一下。</div>`;
          }
          if (quote){
            html += `<div class="small" style="margin-top:10px;color:#666;">${esc(quote)}</div>`;
          }
        } else {
          const hint = where ? ("可能在：" + where) : "你还没在路上确认过他。";
          html += `<div class="small" style="margin-top:8px;color:#666;">${esc(hint)}</div>`;
        }

        html += `</div>`;
      });

      html += `<div class="menuRow">`+
        `<button class="btn sub" onclick="openMenuHub();">返回</button>`+
        `<button class="btn sub" onclick="closeDrawer();">关闭</button>`+
      `</div>`;

      openDrawer(html);
    }catch(e){
      // 回退到原版
      try{ if (_oldShowNPC) return _oldShowNPC(); }catch(_){}
    }
  };


// ====== 结局：更认真一点 + 更多 ======
  function endCommonMark(type, ach){
    try{ if (typeof ensureDreamState === "function") ensureDreamState(); }catch(e){}
    try{ if (typeof ensureFlightState === "function") ensureFlightState(); }catch(e){}
    state.flags = state.flags || {};
    state.flags.endingSeen = true;
    state.flags.endingType = type;
    try{ if (typeof markEndingSeen === "function") markEndingSeen(type); }catch(e){}
    try{ if (ach && typeof unlockAchievement === "function") unlockAchievement(ach); }catch(e){}
  }

  function endBackToWake(){
    const back = (state.flags && state.flags.beforeDreamHere) ? state.flags.beforeDreamHere : "road";
    state.flags.inDream = false;
    state.flags.beforeDreamHere = null;
    state.here = back;
  }

  function playLines(lines, opts){
    if (window.TextPlayer && typeof TextPlayer.playLines === "function"){
      try{ if (typeof setUILocked === "function") setUILocked(true); }catch(e){}
      return TextPlayer.playLines(lines, Object.assign({
        allowEscClose:false,
        allowClickAdvance:true,
        allowClickToClose:false,
        holdLastLineRangeMs:[1200, 1600]
      }, opts||{})).then(()=>{
        try{ if (typeof setUILocked === "function") setUILocked(false); }catch(e){}
      }).catch(()=>{
        try{ if (typeof setUILocked === "function") setUILocked(false); }catch(e){}
      });
    }
    // fallback：写进日志
    lines.forEach(l=>{ if (l===null || l===undefined) return; if (String(l).trim()==="") return; try{ log(l, "fade"); }catch(e){} });
    return Promise.resolve();
  }

  // 重写：门口菜单（增加多结局入口）
  window.gateBoardMenu = function(){
    try{ clearActions(); }catch(e){}
    try{
      log("门口只剩最后一段灯。", "fade");
      log("灯像被风吹薄。", "fade");
      log("你把票根夹在指间。纸纤维摩擦着指腹。", "fade");
      log("你想起海边那十秒：不是证明，只是允许。", "fade");
      try{
        const sm = (state && state.meta && state.meta.secret) ? state.meta.secret : null;
        if (sm && sm.borrowedWord) log("你想起那个借来的词：『" + sm.borrowedWord + "』。", "fade");
        if (sm && sm.breakwaterTouched) log("你的指腹还有一点盐。", "fade");
      }catch(e){}
    }catch(e){}

    // 主三选
    btn("离开", gateEndingBoard, "primary");
    btn("不离开", gateEndingStay, "sub");
    btn("醒了仍在梦里", gateEndingLoop, "primary");

    // 新：可选结局（更像选择而不是惩罚）
    const sm2 = (state && state.meta && state.meta.secret) ? state.meta.secret : null;
    const msgCls = (sm2 && sm2.breakwaterTouched) ? "primary" : "sub";
    btn("把话留给下一位", gateEndingMessage, msgCls);
    btn("交给站务员", gateEndingHandOver, "sub");

    // 新：拨号（需要你曾经在某处拨过一次）
    const dialOk = !!(state && state.meta && state.meta.secret && state.meta.secret.dialedOnce);
    btn(dialOk ? "拨出号码" : "拨出号码（未解锁）", ()=>{
      if (!dialOk){
        try{ toast("你还没在路上拨出过一次号码。"); }catch(e){}
        return;
      }
      gateEndingDial();
    }, dialOk ? "sub" : "ghost");

    // 原有
    btn("撕掉票根", gateEndingRip, "ghost");
    btn("封存记录", gateEndingArchive, "ghost");

    // 真结局
    if (typeof isTrueEndingUnlocked === "function" && isTrueEndingUnlocked()){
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
  };

  // 结局：证据还在（更长一点）
  window.gateEndingBoard = function(){
    endCommonMark("board", "证据还在");
    // 留一点证据：梦不只是梦
    try{ if (typeof invCount === "function" && typeof invAdd === "function" && invCount("通行证残角") <= 0) invAdd("通行证残角", 1); }catch(e){}
    const lines = [
      "你往前走。",
      "鞋底很轻，像踩在一段被擦掉的广播里。",
      "",
      "你在座位上睁眼。",
      "机舱灯很暗。安全带提示灯刚好熄灭。",
      "有人把行李箱推回架子里，声音像远处的浪。",
      "",
      "你摸到口袋里的纸角。",
      "纸角是潮的——不是水，是你刚才一直忍着的那口气。",
      "你把它捏平。你听见纤维回弹。",
      "",
      "盐味很淡，但足够让你确定：它跟出来了。",
      "你把纸角夹进日记本。",
      "你不写日期。你只写：我还在。",
      "",
      "前排没有人回头。",
      "你把手放回口袋。你坐好。你不动。"
    ];
    playLines(lines).then(()=>{
      endBackToWake();
      try{ save(); }catch(e){}
      openDrawer(`
        <div class="drawerTitle">证据还在</div>
        <p class="small">你知道那股盐味会跟你一起下机。</p>
        <p class="small">你也知道：你不会向任何人解释。</p>
        <div class="menuRow">
          <button class="btn primary" onclick="closeDrawer();main();">继续走</button>
          <button class="btn sub" onclick="archiveMenu();">封存记录</button>
        </div>
      `);
    });
  };

  // 结局：留在梦里（更认真）
  window.gateEndingStay = function(){
    endCommonMark("stay", "留在梦里");
    const lines = [
      "你停住。",
      "走廊的光往后退。箭头像意识到自己太用力，慢慢淡下去。",
      "",
      "你听见自己的呼吸。",
      "你把呼吸放慢。",
      "广播断了一截。",
      "你没去接那句话。你让它悬在空里，像一盏不关的灯。",
      "",
      "你转身。",
      "你回到梦里的路上。",
      "你看见一块熟悉的门牌槽。",
      "你决定先把今天写下来。",
      "写下来的东西，不一定要交给别人。"
    ];
    playLines(lines).then(()=>{
      try{ save(); }catch(e){}
      openDrawer(`
        <div class="drawerTitle">留在梦里</div>
        <p class="small">你没有走。</p>
        <p class="small">你把自己留给了自己。</p>
        <div class="menuRow">
          <button class="btn primary" onclick="closeDrawer();main();">继续在梦里</button>
          <button class="btn sub" onclick="closeDrawer();wakeUp();">醒来</button>
          <button class="btn sub" onclick="archiveMenu();">封存记录</button>
        </div>
      `);
    });
  };

  // 结局：二次醒来（更软更痛）
  window.gateEndingLoop = function(){
    // 原逻辑：必须解锁 endingsUnlocked
    state.meta = state.meta || {};
    if (!state.meta.endingsUnlocked){
      try{
        clearActions();
        log("你按下去。", "fade");
        log("门没开。", "fade");
        log("你还没走到最后。", "fade");
        btn("退回去", ()=>{ main(); }, "primary");
      }catch(e){}
      return;
    }

    endCommonMark("loop", "二次醒来");
    const lines = [
      "你说要醒来。",
      "你睁眼。",
      "",
      "你听见脚步声。",
      "你坐起来。",
      "你看见一段走廊。",
      "走廊很亮。墙上没有广告。只有箭头。",
      "",
      "你走过：雾。",
      "你走过：空白页。",
      "你走过：回声。",
      "你走过：失重。",
      "你走过：人群。",
      "你走过：裂缝。",
      "",
      "你呼过气。你塞过词。你敲过墙。你拨过阀门。",
      "你换过面具。你剪过十秒。你坐过十秒。",
      "",
      "你以为这些都结束了。",
      "你往前看。",
      "尽头写着：门口。",
      "",
      "你把手伸进口袋。",
      "纸角还在。",
      "你闭眼。",
      "你没有醒。"
    ];
    playLines(lines).then(()=>{
      try{ save(); }catch(e){}
      openDrawer(`
        <div class="drawerTitle">二次醒来</div>
        <p class="small">你醒来的那一刻，梦把你也一起醒了。</p>
        <div class="menuRow">
          <button class="btn primary" onclick="closeDrawer();archiveMenu();">封存记录</button>
          <button class="btn sub" onclick="closeDrawer();replayOpening();">回到开头</button>
        </div>
      `);
    });
  };

  // 结局：撕票（避免惩罚感：写成放下）
  window.gateEndingRip = function(){
    endCommonMark("rip", "结局：撕票");
    const lines = [
      "你把那张票根撕掉。",
      "纸屑像雪一样落下去。",
      "走廊没有说话。",
      "",
      "你忽然很清楚：你不需要再证明它发生过。",
      "发生过的东西，会在你身体里留着。",
      "不靠纸。"
    ];
    playLines(lines).then(()=>{
      // 放弃证据：清掉广播碎片与门口
      try{
        const f = ensureFlightState();
        f.frags = {};
        f.flags.gateUnlocked = false;
      }catch(e){}
      try{
        if (typeof invCount === "function" && typeof loseItem === "function" && invCount("通行证残角") > 0){
          loseItem("通行证残角", invCount("通行证残角"));
        }
      }catch(e){}
      endBackToWake();
      try{ save(); }catch(e){}
      openDrawer(`
        <div class="drawerTitle">你把它放下了</div>
        <p class="small">你说服自己：梦就到这里。</p>
        <p class="small">你把手空出来，去抓别的现实。</p>
        <div class="menuRow">
          <button class="btn primary" onclick="closeDrawer();main();">继续走</button>
          <button class="btn sub" onclick="archiveMenu();">归档</button>
        </div>
      `);
    });
  };

  // 结局：封存（更完整）
  window.gateEndingArchive = function(){
    endCommonMark("archive", "结局：封存");
    const lines = [
      "你把那张票根折好。",
      "你没有离开。你也没有停留。",
      "你只是把它收起来。",
      "",
      "折进去的不是纸。",
      "是你不想立刻解释的那一段自己。",
      "",
      "你会在某个夜里想起它。",
      "你会说：那是一个梦。",
      "然后你会沉默两秒。",
      "两秒够了。"
    ];
    playLines(lines).then(()=>{
      endBackToWake();
      try{ save(); }catch(e){}
      openDrawer(`
        <div class="drawerTitle">封存</div>
        <p class="small">你把它塞进一个更深的口袋里。</p>
        <div class="menuRow">
          <button class="btn primary" onclick="archiveMenu();">打开归档</button>
          <button class="btn sub" onclick="closeDrawer();main();">回到路上</button>
        </div>
      `);
    });
  };

  // 新结局：把话留给下一位（meta：写进留言板）
  window.gateEndingMessage = function(){
    endCommonMark("message", "结局：把话留给下一位");
    const lines = [
      "你把票根翻到背面。",
      "背面空着。像一段没人敢占用的白。",
      "",
      "你写下一句话。",
      "写得很短，短到不怕被误会。",
      "",
      "你把它塞进门口旁的黑色缝隙。",
      "缝隙很冷。",
      "冷得像有人替你把手按住。"
    ];
    playLines(lines).then(()=>{
      // 记录到留言板（走廊里那个真正的“留言板”）
      try{
        const msgPool = [
          "如果你也听见盐味，那就别急着解释。",
          "路不会跑掉。你可以慢一点。",
          "别把路走得太用力。",
          "十秒也算抵达。",
          "你不需要证明你曾经在这里。"
        ];
        const line = msgPool[Math.floor(Math.random()*msgPool.length)];
        if (typeof ensureSafeHouseCore === "function") ensureSafeHouseCore();
        state.meta = state.meta || {};
        state.meta.safeHouse = state.meta.safeHouse || {};
        const sh = state.meta.safeHouse;
        sh.board = sh.board || {};
        sh.board.user = sh.board.user || [];
        const when = (typeof dayKey === "function") ? dayKey() : (new Date()).toLocaleDateString();
        sh.board.user.push({ when, text: line });
        if (sh.board.user.length > 40) sh.board.user.shift();
      }catch(e){}
      endBackToWake();
      try{ save(); }catch(e){}
      openDrawer(`
        <div class="drawerTitle">把话留给下一位</div>
        <p class="small">你没有离开。</p>
        <p class="small">你把一段路放在这里，给后来的人踩一下。</p>
        <div class="menuRow">
          <button class="btn primary" onclick="closeDrawer();main();">回到路上</button>
          <button class="btn sub" onclick="closeDrawer();openMenuHub();">去菜单</button>
        </div>
      `);
    });
  };

  // 新结局：交给站务员（更轻一点的放下）
  window.gateEndingHandOver = function(){
    endCommonMark("handover", "结局：交给站务员");
    const lines = [
      "你抬手。",
      "站务员从阴影里走出来。",
      "他的制服没有编号，像一张不会被盖章的表格。",
      "",
      "你把票根递过去。",
      "他没有问你从哪来。",
      "他只是把纸角夹进一本很厚的册子里。",
      "",
      "册子合上时，声音很轻。",
      "轻得像一声：好。",
      "",
      "你忽然觉得手心空了。",
      "空也可以。",
      "你把空带走。"
    ];
    playLines(lines).then(()=>{
      // 放下一点证据，但不清空一切（比撕票温柔）
      try{
        if (typeof invCount === "function" && typeof loseItem === "function" && invCount("通行证残角") > 0){
          loseItem("通行证残角", 1);
        }
      }catch(e){}
      endBackToWake();
      try{ save(); }catch(e){}
      openDrawer(`
        <div class="drawerTitle">交给站务员</div>
        <p class="small">你没有证明，也没有否认。</p>
        <p class="small">你只是把它交出去，让它不再只属于你。</p>
        <div class="menuRow">
          <button class="btn primary" onclick="closeDrawer();main();">继续走</button>
          <button class="btn sub" onclick="archiveMenu();">封存记录</button>
        </div>
      `);
    });
  };

  // 新结局：拨号（需要解锁）
  window.gateEndingDial = function(){
    endCommonMark("dial", "结局：拨号");
    const sm = (state && state.meta && state.meta.secret) ? state.meta.secret : null;
    const dc = (sm && sm.dialChoice) ? sm.dialChoice : "self";
    const dialTag = (dc === "stranger") ? "你拨给陌生人。" : (dc === "blank") ? "你拨给空白。" : "你拨给自己。";
    const lines = [
      "你把手伸进衣袋。",
      "你摸到那枚旧硬币。",
      "硬币有一点凉。",
      "",
      "你走到门口旁的电话旁。",
      "电话像一块被忘在梦里的现实。",
      "",
      "你拨出那个号码。",
      dialTag,
      "每一声按键都像在敲自己。",
      "",
      "对面没有人说话。",
      "只有很轻的呼吸声。",
      "你听着，忽然知道：那是你。",
      "",
      "你说：我到了。",
      "你听见对面也说：嗯。",
      "",
      "你把听筒放回去。",
      "灯变暗。",
      "梦的边缘开始松。"
    ];
    playLines(lines).then(()=>{
      // 留下一枚“拨号证明”
      try{
        if (typeof invCount === "function" && typeof invAdd === "function" && invCount("号码纸条") <= 0){
          invAdd("号码纸条", 1);
        }
      }catch(e){}
      endBackToWake();
      try{ save(); }catch(e){}
      openDrawer(`
        <div class="drawerTitle">拨号</div>
        <p class="small">你没把号码交给别人。</p>
        <p class="small">你把它交给了自己。</p>
        <div class="menuRow">
          <button class="btn primary" onclick="closeDrawer();main();">继续走</button>
          <button class="btn sub" onclick="archiveMenu();">封存记录</button>
        </div>
      `);
    });
  };

  // 真结局：抵达（保留原版，但补一段更软的尾声）
  const _oldArrive = safeFn("gateEndingArrive");
  window.gateEndingArrive = function(){
    // 如果原版存在，就先跑原版；否则用简版
    if (_oldArrive){
      _oldArrive();
      // 原版结束后会 openDrawer，我们不硬改，避免冲突
      return;
    }
    endCommonMark("arrive", "结局：抵达");
    const lines = [
      "你推开那道门。",
      "你在座位上醒来。",
      "广播说：我们即将抵达。"
    ];
    playLines(lines).then(()=>{
      endBackToWake();
      try{ save(); }catch(e){}
      openDrawer(`
        <div class="drawerTitle">抵达</div>
        <p class="small">你看起来很正常。</p>
        <p class="small">只有你自己知道：那串数字还在你掌心里发热。</p>
        <div class="menuRow">
          <button class="btn primary" onclick="archiveMenu();">封存记录</button>
          <button class="btn sub" onclick="closeDrawer();main();">回到路上</button>
        </div>
      `);
    });
  };

  // ====== 一点小补丁：留言板兼容 ======
  // 如果原系统的留言板没存结构，我们在这里兜底展示 meta.bulletinPosts
  const _oldBulletin = safeFn("showBulletinBoard");
  window.showBulletinBoard = function(){
    try{
      if (typeof state !== "undefined"){
        state.meta = state.meta || {};
        state.meta.bulletinPosts = state.meta.bulletinPosts || [];
      }
    }catch(e){}
    if (_oldBulletin){ _oldBulletin(); return; }
    // fallback
    const posts = (state && state.meta && state.meta.bulletinPosts) ? state.meta.bulletinPosts : [];
    let html = `<div class="drawerTitle">留言板</div>`;
    if (!posts.length){
      html += `<p class="small">这里还很干净。</p>`;
    } else {
      html += `<div class="card" style="padding:12px;margin:10px 0;">`;
      posts.slice(0,20).forEach(p=>{
        html += `<div style="margin:10px 0;">`+
          `<div class="small" style="color:#999;">${esc(fmt(p.t))}${p.from?(" · "+esc(p.from)):""}</div>`+
          `<div style="white-space:pre-wrap;">${esc(p.text||"")}</div>`+
        `</div>`;
      });
      html += `</div>`;
    }
    html += `<div class="menuRow"><button class="btn sub" onclick="openMenuHub();">返回</button><button class="btn sub" onclick="closeDrawer();">关闭</button></div>`;
    openDrawer(html);
  };

  // ====== 补丁：如果页面已在运行，刷新一次 UI（让 scaffold/patch 生效） ======
  try{
    if (typeof state !== "undefined" && state && state.flags && state.flags.introDone){
      if (typeof main === "function") main();
    }
  }catch(e){}
})();
