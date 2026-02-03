// patch_demo.js
// 试玩版：限制章节范围 + 提供简短玩法导览（用于企划预热）
(function(){
  if (window.__PATCH_DEMO__) return;
  window.__PATCH_DEMO__ = true;
  window.__DEMO_BUILD__ = true;

  function safeToast(msg){ try{ if (typeof toast === 'function') toast(msg); }catch(e){} }

  function openDemoInfo(){
    try{
      const html = `
        <div class="drawerTitle">试玩版说明</div>
        <p class="small">这是一个用于预热的短试玩：你可以体验<strong>阅读推进</strong>、<strong>地点移动</strong>、<strong>呼吸回锚点</strong>，以及（可选）游戏厅里的轻量玩法。</p>
        <div class="card" style="margin:10px 0; padding:12px;">
          <div><b>你可以做什么</b></div>
          <div class="small" style="color:#666; margin-top:6px; line-height:1.65;">
            · 点击/空格继续阅读，或开启自动播放。<br/>
            · 通过“方向/地图”在地点间移动。<br/>
            · 在菜单里使用“传送”体验呼吸回锚点。<br/>
            · 去游戏厅试试一局短跑（不影响主线）。
          </div>
        </div>
        <div class="card" style="margin:10px 0; padding:12px;">
          <div><b>试玩内容范围</b></div>
          <div class="small" style="color:#666; margin-top:6px; line-height:1.65;">
            本试玩仅开放<strong>序章</strong>与<strong>第一章</strong>的基础体验。
          </div>
        </div>
        <div class="menuRow" style="margin-top:10px;">
          <button class="btn primary" onclick="closeDrawer();">继续试玩</button>
          <button class="btn sub" onclick="closeDrawer();openMenuHub();">回菜单</button>
        </div>
      `;
      if (typeof openDrawer === 'function') openDrawer(html);
    }catch(e){}
  }
  window.openDemoInfo = openDemoInfo;

  // ---- 限制章节入口（chapters_scaffold.js 会提供 window.enterChapter） ----
  function patchEnterChapter(){
    try{
      if (typeof window.enterChapter !== 'function') return;
      if (window.__DEMO_ENTER_PATCHED__) return;
      window.__DEMO_ENTER_PATCHED__ = true;

      const _enter = window.enterChapter;
      window.enterChapter = function(ch){
        const n = Number(ch);
        if (Number.isFinite(n) && n > 1){
          safeToast('试玩版仅开放：序章 / 第一章');
          // 给一个不打断的“到此为止”提示
          try{
            const html = `
              <div class="drawerTitle">试玩到这里</div>
              <p class="small">更远处还在雾里。本试玩先让你摸到玩法的轮廓。</p>
              <p class="small">如果你喜欢这种节奏——欢迎来企划继续走。</p>
              <div class="menuRow" style="margin-top:10px;">
                <button class="btn primary" onclick="closeDrawer();openMenuHub();">返回菜单</button>
                <button class="btn sub" onclick="closeDrawer();">继续在这里</button>
              </div>
            `;
            if (typeof openDrawer === 'function') openDrawer(html);
          }catch(e){}
          return;
        }
        return _enter.apply(this, arguments);
      };
    }catch(e){}
  }

  // ---- 改签界面缩短为 0-1 ----
  function patchRerouteDrawer(){
    try{
      if (typeof openRerouteDrawer !== 'function') return;
      if (window.__DEMO_REROUTE_PATCHED__) return;
      window.__DEMO_REROUTE_PATCHED__ = true;
      const _open = openRerouteDrawer;
      window.openRerouteDrawer = function(){
        // 临时改写：先调用原逻辑，再把按钮裁剪
        _open();
        try{
          if (!window.drawerContent) return;
          // 保留第0/1章按钮，移除其余章节按钮
          const btns = drawerContent.querySelectorAll('button');
          btns.forEach(b=>{
            const t = (b.textContent||'').trim();
            if (t.startsWith('第') && t.includes('章') && !t.startsWith('第0章') && !t.startsWith('第1章')){
              b.remove();
            }
          });
          // 标题加个“试玩版”提示
          const title = drawerContent.querySelector('.drawerTitle');
          if (title && !title.textContent.includes('试玩')){
            title.innerHTML = title.innerHTML + ' <span class="small" style="color:#999;">· 试玩版</span>';
          }
        }catch(e){}
      };
    }catch(e){}
  }

  // ---- 菜单加“试玩说明”入口 + 标识 ----
  function patchMenuHub(){
    try{
      if (typeof openMenuHub !== 'function') return;
      if (window.__DEMO_MENU_PATCHED__) return;
      window.__DEMO_MENU_PATCHED__ = true;
      const _open = openMenuHub;
      window.openMenuHub = function(){
        _open();
        try{
          if (!window.drawerContent) return;
          // 标题
          drawerContent.innerHTML = drawerContent.innerHTML.replace(
            '<div class="drawerTitle">菜单</div>',
            '<div class="drawerTitle">菜单 <span class="small" style="color:#999;">· 试玩版</span></div>'
          );

          // 在“系统”行前插一个按钮
          const sysLabel = Array.from(drawerContent.querySelectorAll('.small')).find(el=> (el.textContent||'').trim()==='系统');
          if (sysLabel){
            const wrap = document.createElement('div');
            wrap.className = 'menuRow';
            wrap.style.margin = '8px 0 0';
            wrap.innerHTML = '<button class="btn sub" onclick="openDemoInfo();">试玩说明</button>';
            sysLabel.parentNode.insertBefore(wrap, sysLabel.nextSibling);
          }
        }catch(e){}
      };
    }catch(e){}
  }

  // ---- 首次进入时弹一次试玩导览（只弹一次） ----
  function maybeShowOnce(){
    try{
      const k = 'FARWAY_DEMO_HINT_SHOWN';
      if (localStorage.getItem(k)) return;
      localStorage.setItem(k, '1');
      // 等 UI 稳定
      setTimeout(()=>{
        try{ openDemoInfo(); }catch(e){}
      }, 350);
    }catch(e){}
  }

  // 等待后置脚本（chapters_scaffold.js）加载完成
  function boot(){
    patchEnterChapter();
    patchRerouteDrawer();
    patchMenuHub();
    maybeShowOnce();
  }

  // DOM ready 后再 patch，避免 drawerContent 未就绪
  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', ()=>setTimeout(boot, 0));
  } else {
    setTimeout(boot, 0);
  }
})();
