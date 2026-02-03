// systems/npc_codex.js
window.NPCCodex = {
  render(state){
    state.meta = state.meta || {};
    state.meta.metNPC = state.meta.metNPC || {};

    const names = Object.keys(state.meta.metNPC);
    let html = "<p class='small'>你在路上见过这些人。</p>";

    if(!names.length){
      html += "<p class='small'>现在还没有。</p>";
      return html;
    }

    names.forEach(n=>{
      html += `<p>${n}</p>`;
    });

    return html;
  }
};
