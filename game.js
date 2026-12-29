(() => {
  const TOTAL = 10;          // จำนวนข้อต่อรอบ
  const POINTS = 10;         // คะแนนต่อข้อ
  const KEY_NAME = "rajasap_name";
  const KEY_BEST = "rajasap_best";
  const MARKS = ["ก", "ข", "ค", "ง"];

  const RANKS = [
    { min: 90, title: "ราชบัณฑิต",   icon: "👑", msg: "ใช้ราชาศัพท์ได้แม่นยำเยี่ยม" },
    { min: 70, title: "เสนาบดี",     icon: "🏅", msg: "รู้ลึกและใช้ได้ถูกต้องเป็นส่วนใหญ่" },
    { min: 50, title: "ข้าราชบริพาร", icon: "📜", msg: "พื้นฐานดีแล้ว ทบทวนอีกนิดจะแม่นขึ้น" },
    { min: 0,  title: "สามัญชน",     icon: "🌱", msg: "เริ่มต้นได้ดี ลองทบทวนข้อที่ผิดแล้วเล่นใหม่" }
  ];

  const $ = (id) => document.getElementById(id);
  const screens = { start: $("screen-start"), game: $("screen-game"), result: $("screen-result") };
  const card = document.querySelector(".question");
  let state = null;

  // ---------- ตัวช่วย ----------
  function show(name) {
    Object.values(screens).forEach((s) => s.classList.remove("active"));
    screens[name].classList.add("active");
    window.scrollTo(0, 0);
  }

  function shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function store(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, value);
    } catch (e) { /* บางเบราว์เซอร์ปิดการเก็บข้อมูล ไม่เป็นไร */ }
    return null;
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m} นาที ${s} วินาที` : `${s} วินาที`;
  }

  function getRank(percent) {
    return RANKS.find((r) => percent >= r.min);
  }

  // เล่นแอนิเมชันซ้ำได้ทุกครั้ง
  function play(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    const done = (e) => {
      if (e.target !== el) return;
      el.classList.remove(cls);
      el.removeEventListener("animationend", done);
    };
    el.addEventListener("animationend", done);
  }

  function scorePop() {
    const pop = document.createElement("span");
    pop.className = "score-pop";
    pop.textContent = `+${POINTS}`;
    $("hud-badge").appendChild(pop);
    setTimeout(() => pop.remove(), 900);
  }

  function renderPips() {
    const box = $("pips");
    box.innerHTML = "";
    state.questions.forEach((_, i) => {
      const s = document.createElement("span");
      s.className = "pip";
      if (i < state.answers.length) s.classList.add(state.answers[i].ok ? "ok" : "bad");
      else if (i === state.index) s.classList.add("now");
      box.appendChild(s);
    });
  }

  function updateStreak() {
    const el = $("hud-streak");
    if (state.streak >= 2) {
      el.textContent = `ถูกติดกัน ${state.streak} ข้อ`;
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }

  function confetti() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = $("confetti");
    box.innerHTML = "";
    const colors = ["#d9ad3c", "#f0d98a", "#ffffff", "#c24a3d", "#4a6fd8"];
    for (let i = 0; i < 40; i++) {
      const p = document.createElement("i");
      p.style.left = Math.random() * 100 + "%";
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = Math.random() * 0.6 + "s";
      p.style.animationDuration = 2 + Math.random() * 1.5 + "s";
      box.appendChild(p);
    }
    setTimeout(() => { box.innerHTML = ""; }, 4500);
  }

  // ---------- เริ่มเกม ----------
  function startGame(name) {
    const questions = shuffle(QUESTIONS).slice(0, TOTAL).map((q) => ({
      ...q,
      choices: shuffle([
        { text: q.answer, correct: true },
        ...q.wrong.map((text) => ({ text, correct: false }))
      ])
    }));

    state = {
      name, questions,
      index: 0, score: 0, correct: 0,
      streak: 0, bestStreak: 0,
      answers: [], startedAt: Date.now(), locked: false
    };
    show("game");
    renderQuestion();
  }

  function renderQuestion() {
    const q = state.questions[state.index];
    const total = state.questions.length;
    state.locked = false;

    $("hud-name").textContent = state.name;
    $("hud-progress").textContent = `ข้อ ${state.index + 1} จาก ${total}`;
    $("hud-score").textContent = state.score;
    $("q-no").textContent = state.index + 1;
    $("q-category").textContent = q.category;
    $("q-level").textContent = q.level;
    $("q-text").textContent = q.q;
    renderPips();
    updateStreak();

    const box = $("choices");
    box.innerHTML = "";
    q.choices.forEach((c, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "choice";

      const mark = document.createElement("span");
      mark.className = "mark";
      mark.textContent = MARKS[i] || String(i + 1);

      const txt = document.createElement("span");
      txt.className = "txt";
      txt.textContent = c.text;

      b.append(mark, txt);
      b.addEventListener("click", () => answer(i));
      box.appendChild(b);
    });

    $("feedback").hidden = true;
    $("btn-next").hidden = true;
    play(card, "enter");
  }

  function answer(i) {
    if (state.locked) return;
    state.locked = true;

    const q = state.questions[state.index];
    const ok = q.choices[i].correct;
    const buttons = [...$("choices").children];

    buttons.forEach((b, idx) => {
      b.disabled = true;
      if (q.choices[idx].correct) b.classList.add("correct");
    });
    if (!ok) buttons[i].classList.add("wrong");

    if (ok) {
      state.score += POINTS;
      state.correct++;
      state.streak++;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      scorePop();
      play($("hud-badge"), "bump");
    } else {
      state.streak = 0;
      play(card, "shake");
    }

    state.answers.push({
      q: q.q, ok, picked: q.choices[i].text, right: q.answer, explain: q.explain
    });

    $("hud-score").textContent = state.score;
    renderPips();
    updateStreak();

    const fb = $("feedback");
    fb.className = "feedback " + (ok ? "ok" : "bad");
    $("fb-icon").textContent = ok ? "✓" : "✗";
    $("feedback-title").textContent = ok ? "ถูกต้อง" : "ยังไม่ถูก";
    $("feedback-text").textContent = q.explain;
    fb.hidden = false;

    const last = state.index === state.questions.length - 1;
    const next = $("btn-next");
    next.textContent = last ? "ดูผลคะแนน" : "ข้อต่อไป";
    next.hidden = false;
    next.focus();
  }

  function next() {
    if (state.index < state.questions.length - 1) {
      state.index++;
      renderQuestion();
    } else {
      finish();
    }
  }

  // ---------- สรุปผล ----------
  function finish() {
    const total = state.questions.length;
    const seconds = Math.max(1, Math.round((Date.now() - state.startedAt) / 1000));
    const percent = Math.round((state.correct / total) * 100);
    const rank = getRank(percent);
    const maxScore = total * POINTS;

    const prevBest = parseInt(store(KEY_BEST) || "0", 10);
    const best = Math.max(prevBest, state.score);
    if (state.score > prevBest) store(KEY_BEST, String(state.score));

    $("res-seal").textContent = rank.icon;
    $("res-name").textContent = state.name;
    $("res-rank").textContent = rank.title;
    $("res-msg").textContent = rank.msg;
    $("res-score").textContent = `${state.score} / ${maxScore} คะแนน`;
    $("res-correct").textContent = `${state.correct} ข้อ`;
    $("res-wrong").textContent = `${total - state.correct} ข้อ`;
    $("res-percent").textContent = `${percent}%`;
    $("res-streak").textContent = `${state.bestStreak} ข้อ`;
    $("res-time").textContent = formatTime(seconds);
    $("res-best").textContent = `${best} คะแนน`;

    const list = $("res-review");
    list.innerHTML = "";
    const wrong = state.answers.filter((a) => !a.ok);

    if (wrong.length === 0) {
      const li = document.createElement("li");
      li.textContent = "ตอบถูกครบทุกข้อ ไม่มีข้อที่ต้องทบทวน";
      list.appendChild(li);
    } else {
      wrong.forEach((a) => {
        const li = document.createElement("li");
        li.appendChild(line("rq", a.q));
        li.appendChild(line("yours", `คุณตอบ: ${a.picked}`));
        li.appendChild(line("right", `คำตอบที่ถูก: ${a.right}`));
        li.appendChild(line("why", a.explain));
        list.appendChild(li);
      });
    }

    show("result");
    if (percent >= 70) confetti();
  }

  function line(cls, text) {
    const p = document.createElement("div");
    p.className = cls;
    p.textContent = text;
    return p;
  }

  // ---------- เหตุการณ์ ----------
  const nameInput = $("player-name");
  nameInput.value = store(KEY_NAME) || "";

  $("start-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      $("name-error").hidden = false;
      nameInput.focus();
      return;
    }
    $("name-error").hidden = true;
    store(KEY_NAME, name);
    startGame(name);
  });

  nameInput.addEventListener("input", () => { $("name-error").hidden = true; });
  $("btn-next").addEventListener("click", next);
  $("btn-again").addEventListener("click", () => startGame(state.name));
  $("btn-rename").addEventListener("click", () => {
    show("start");
    nameInput.focus();
    nameInput.select();
  });
  $("btn-print").addEventListener("click", () => window.print());
})();