// 文本一句一句播放（点击推进）
// 目标：不能“一键跳过整段”，但允许玩家快速点击到下一句。
// - 用于呼吸传送过场、章节介绍、以及任何多句叙事文本。

(function(){
  const overlay = document.getElementById('overlay');
  const overlayText = document.getElementById('overlayText');
  const overlayHint = document.getElementById('overlayHint');

  /** 把一个长文本拆成“句”。不改变原文本，只决定播放方式。 */
  function splitToLines(input){
    if (input == null) return [];
    if (Array.isArray(input)) return input.map(x => String(x));

    let text = String(input);
    // 保留原换行结构：先按空行分段，再按句号等切句。
    text = text.replace(/\r\n/g, '\n');

    // 按空行切段（保留“停一下”的感觉）
    const blocks = text.split(/\n\s*\n+/).map(b => b.trim()).filter(Boolean);
    const lines = [];

    for (const block of blocks){
      // 如果本段本身是多行，先按单行拆，再逐行切句
      const rawLines = block.split(/\n+/).map(l => l.trim()).filter(Boolean);

      for (const raw of rawLines){
        const sents = [];
        let buf = '';
        for (let i=0;i<raw.length;i++){
          const ch = raw[i];
          buf += ch;

          const next = raw[i+1] || '';
          const isEnd =
            ch === '。' || ch === '！' || ch === '？' ||
            // 处理中文省略号：……（两个以上连续“…”）
            (ch === '…' && next !== '…');

          if (isEnd){
            // 把紧随其后的右引号/右括号吃进去
            let j = i+1;
            while (j < raw.length){
              const c2 = raw[j];
              if (c2 === '”' || c2 === '』' || c2 === '」' || c2 === '》' || c2 === '）' || c2 === ')' ){
                buf += c2;
                j++;
                i++;
              } else {
                break;
              }
            }
            const out = buf.trim();
            if (out) sents.push(out);
            buf = '';
          }
        }
        const tail = buf.trim();
        if (tail) sents.push(tail);

        if (sents.length <= 1){
          lines.push(raw);
        } else {
          for (const s of sents) lines.push(s);
        }
      }

      // 段落之间插入一个“空句”当作呼吸停顿
      lines.push('');
    }

    // 移除最后一个多余的空句
    while (lines.length && lines[lines.length-1] === '') lines.pop();

    return lines;
  }

  function randInt(min, max){
    return Math.floor(min + Math.random() * (max - min + 1));
  }

  /** 播放一组句子。点击推进；可配置最后一句强制停留。 */
  function playLines(lines, opts){
    const options = Object.assign({
      onLine: null,          // (line)=>void
      onDone: null,          // ()=>void
      allowClickAdvance: true,
      // 最后一行额外停留：例如地点名 1200-1600ms
      holdLastLineRangeMs: null, // [min,max] or null
      // 是否允许 ESC 关闭（默认不允许，防止一键跳过）
      allowEscClose: false,
      // 是否允许点空白区域直接结束（默认不允许）
      allowClickToClose: false
    }, opts || {});

    const seq = Array.isArray(lines) ? lines.slice() : splitToLines(lines);
    let i = 0;
    let locked = false;

    overlay.classList.remove('hidden');
    overlayHint.textContent = options.allowClickAdvance ? '点击继续' : '';

    function showLine(){
      const line = seq[i] ?? '';
      // 与日志一致：支持 [meta]/[weird]/[note] 标记
      try{
        if (typeof renderMarkup === 'function'){
          overlayText.innerHTML = renderMarkup(String(line||'')).replace(/\n/g, '<br>');
        } else {
          overlayText.textContent = line;
        }
      } catch (e) {
        overlayText.textContent = line;
      }

      if (typeof options.onLine === 'function'){
        options.onLine(line);
      }
    }

    function finish(){
      overlay.classList.add('hidden');
      overlayText.textContent = '';
      overlayHint.textContent = '';
      cleanup();
      if (typeof options.onDone === 'function') options.onDone();
      resolve();
    }

    function next(){
      if (locked) return;

      // 允许最后一行留白停一下：依然需要“走到最后一句”，但不能秒关
      const isLast = i >= seq.length - 1;
      if (isLast){
        if (options.holdLastLineRangeMs && !locked){
          locked = true;
          const ms = randInt(options.holdLastLineRangeMs[0], options.holdLastLineRangeMs[1]);
          setTimeout(() => {
            locked = false;
            finish();
          }, ms);
          return;
        }
        finish();
        return;
      }

      i++;
      showLine();
    }

    function onOverlayClick(){
      if (!options.allowClickAdvance) return;
      next();
    }

    function onKeydown(ev){
      if (ev.key === 'Escape'){
        if (options.allowEscClose){
          finish();
        } else {
          // 明确：不允许一键跳过整段
          ev.preventDefault();
          ev.stopPropagation();
        }
      }
      if (ev.key === ' ' || ev.key === 'Enter'){
        if (options.allowClickAdvance){
          ev.preventDefault();
          next();
        }
      }
    }

    function cleanup(){
      overlay.removeEventListener('click', onOverlayClick);
      document.removeEventListener('keydown', onKeydown, true);
    }

    let resolve;
    const p = new Promise(r => resolve = r);

    overlay.addEventListener('click', onOverlayClick);
    document.addEventListener('keydown', onKeydown, true);

    // 开始
    showLine();

    return p;
  }

  // 暴露到全局
  window.TextPlayer = {
    splitToLines,
    playLines
  };
})();
