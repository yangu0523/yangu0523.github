window.AchievementSystem = {
  init(s){
    s.achievements = s.achievements || []; // 已显现
    s.achHidden = s.achHidden || [];       // 已获得但未显现
    s.meta = s.meta || {};
  },
  _queue(s, n){
    if (s.achievements.includes(n)) return;
    if (s.achHidden.includes(n)) return;
    s.achHidden.push(n);
  },
  revealOne(s){
    if (!s.achHidden.length) return null;
    const n = s.achHidden.shift();
    s.achievements.push(n);
    return n;
  },
  check(s){
    const st = s.stats || {};
    const m  = s.meta  || {};

    // 基础痕迹
    if (st.walk >= 1) this._queue(s, "你站了一会儿");
    if (st.walk >= 10) this._queue(s, "知道路不会跑掉");
    if (st.fish >= 1) this._queue(s, "把线放进水里");
    if (m.lastWeird) this._queue(s, "时间慢半拍的人");

    // NPC：猫（固定在水边）
    if ((m.catMeet||0) >= 1) this._queue(s, "他一直在水边");
    if (m.catFed) this._queue(s, "他把东西推过来");
    if (m.catMeta) this._queue(s, "你在确认什么？");
    if ((m.catSold||0) >= 1) this._queue(s, "鱼被换成了零钱");

    // NPC：鹿（神出鬼没）
    if ((m.deerMeet||0) >= 1) this._queue(s, "你在路上见过她");
    if (m.deerFed) this._queue(s, "她把东西放在旁边");
    if (m.deerMeta) this._queue(s, "你现在不太在这儿");
    if ((m.deerMeet||0) >= 4) this._queue(s, "你走路变慢了");
  }
};
