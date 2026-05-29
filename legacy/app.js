// ============================================================
// סימולציית תמרורי ישראל - אפליקציה ראשית (גרסת תמונות)
// ============================================================

let currentCat = 'all';
let currentMode = 'learn';
let searchText = '';

const QUIZ = {
  pool: [], current: null, index: 0,
  correct: 0, wrong: 0, answered: false,
  category: 'all', hardMode: false,
};

// ============= UTILITIES =============
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickRandom(arr, n) { return shuffle(arr).slice(0, n); }

function filterByCategory(cat) {
  if (cat === 'all') return SIGNS;
  return SIGNS.filter(s => s.cat === cat);
}

function filterBySearch(list, text) {
  if (!text.trim()) return list;
  const t = text.trim().toLowerCase();
  return list.filter(s =>
    s.code.includes(t) || s.name.toLowerCase().includes(t) || s.desc.toLowerCase().includes(t)
  );
}

function countByCat(catId) {
  if (catId === 'all') return SIGNS.length;
  return SIGNS.filter(s => s.cat === catId).length;
}

// יוצר אלמנט img עם fallback
function createSignImg(sign) {
  const img = document.createElement('img');
  img.src = getSignImagePath(sign);
  img.alt = `תמרור ${sign.code} - ${sign.name}`;
  img.loading = 'lazy';
  // אם התמונה לא קיימת - מציגים את הקוד כ-fallback
  img.onerror = function() {
    const parent = this.parentElement;
    parent.innerHTML = `<div class="img-fallback">${sign.code}<small>${sign.name}</small></div>`;
  };
  return img;
}

// ============= MODE SWITCHING =============
document.querySelectorAll('.modes button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.modes button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentMode = btn.dataset.mode;
    document.getElementById('learnMode').style.display = currentMode === 'learn' ? 'block' : 'none';
    document.getElementById('quizMode').classList.toggle('show', currentMode === 'quiz');
    if (currentMode === 'quiz') startQuiz();
  });
});

// ============= CATEGORY FILTER =============
function renderCategories() {
  const wrap = document.getElementById('cats');
  wrap.innerHTML = '';
  CAT_LIST.forEach(c => {
    const btn = document.createElement('button');
    btn.innerHTML = `${c.name} <span class="cnt">(${countByCat(c.id)})</span>`;
    if (c.id === currentCat) btn.classList.add('active');
    btn.addEventListener('click', () => {
      currentCat = c.id;
      renderCategories();
      renderGrid();
    });
    wrap.appendChild(btn);
  });
}

function renderQuizCatSelect() {
  const sel = document.getElementById('quizCatSelect');
  sel.innerHTML = '';
  CAT_LIST.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = `${c.name} (${countByCat(c.id)})`;
    sel.appendChild(opt);
  });
  sel.value = QUIZ.category;
  sel.addEventListener('change', () => {
    QUIZ.category = sel.value;
    startQuiz();
  });
}

document.getElementById('hardMode').addEventListener('change', (e) => {
  QUIZ.hardMode = e.target.checked;
});

document.getElementById('searchInput').addEventListener('input', (e) => {
  searchText = e.target.value;
  renderGrid();
});

// ============= LEARN MODE GRID =============
function renderGrid() {
  const grid = document.getElementById('grid');
  grid.innerHTML = '';
  let list = filterByCategory(currentCat);
  list = filterBySearch(list, searchText);

  if (!list.length) {
    grid.innerHTML = '<div class="empty">לא נמצאו תמרורים התואמים לחיפוש.</div>';
    return;
  }

  list.forEach(sign => {
    const card = document.createElement('div');
    card.className = 'card';

    const imgBox = document.createElement('div');
    imgBox.className = 'img-box';
    imgBox.appendChild(createSignImg(sign));

    const codeEl = document.createElement('div');
    codeEl.className = 'code';
    codeEl.textContent = sign.code;

    const nameEl = document.createElement('div');
    nameEl.className = 'name';
    nameEl.textContent = sign.name;

    card.appendChild(imgBox);
    card.appendChild(codeEl);
    card.appendChild(nameEl);
    card.addEventListener('click', () => openDetail(sign));
    grid.appendChild(card);
  });
}

// ============= DETAIL MODAL =============
function openDetail(sign) {
  const mImg = document.getElementById('mImg');
  mImg.innerHTML = '';
  mImg.appendChild(createSignImg(sign));

  document.getElementById('mCode').textContent = 'תמרור ' + sign.code;
  document.getElementById('mName').textContent = sign.name;
  document.getElementById('mCat').textContent = CATEGORIES[sign.cat]?.name || '';
  document.getElementById('mDesc').textContent = sign.desc;
  document.getElementById('modalBg').classList.add('show');
}

document.getElementById('mClose').addEventListener('click', closeModal);
document.getElementById('modalBg').addEventListener('click', (e) => {
  if (e.target.id === 'modalBg') closeModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});
function closeModal() {
  document.getElementById('modalBg').classList.remove('show');
}

// ============= QUIZ MODE =============
function startQuiz() {
  const sourceSigns = filterByCategory(QUIZ.category);
  QUIZ.pool = shuffle(sourceSigns);
  QUIZ.index = 0;
  QUIZ.correct = 0;
  QUIZ.wrong = 0;
  nextQuestion();
}

function nextQuestion() {
  QUIZ.answered = false;

  if (QUIZ.index >= QUIZ.pool.length) {
    QUIZ.pool = shuffle(filterByCategory(QUIZ.category));
    QUIZ.index = 0;
  }

  QUIZ.current = QUIZ.pool[QUIZ.index];
  QUIZ.index++;

  document.getElementById('qNum').textContent = QUIZ.index;
  document.getElementById('qCorrect').textContent = QUIZ.correct;
  document.getElementById('qWrong').textContent = QUIZ.wrong;
  updateAccuracy();

  const qImg = document.getElementById('qImg');
  qImg.innerHTML = '';
  qImg.appendChild(createSignImg(QUIZ.current));

  let distractorPool;
  if (QUIZ.hardMode) {
    distractorPool = SIGNS.filter(s => s.cat === QUIZ.current.cat && s.code !== QUIZ.current.code);
  } else {
    distractorPool = SIGNS.filter(s => s.code !== QUIZ.current.code);
  }
  let distractors = pickRandom(distractorPool, 3);
  if (distractors.length < 3) {
    const others = SIGNS.filter(s => s.code !== QUIZ.current.code && !distractors.includes(s));
    distractors = distractors.concat(pickRandom(others, 3 - distractors.length));
  }

  const allOptions = shuffle([QUIZ.current, ...distractors]);

  const answersDiv = document.getElementById('qAnswers');
  answersDiv.innerHTML = '';
  allOptions.forEach(opt => {
    const btn = document.createElement('button');
    btn.textContent = opt.name;
    btn.addEventListener('click', () => answerQuestion(btn, opt));
    answersDiv.appendChild(btn);
  });

  document.getElementById('qExplain').classList.remove('show');
  document.getElementById('nextBtn').classList.remove('show');
}

function answerQuestion(btn, chosen) {
  if (QUIZ.answered) return;
  QUIZ.answered = true;

  const isCorrect = chosen.code === QUIZ.current.code;

  document.querySelectorAll('#qAnswers button').forEach(b => {
    b.disabled = true;
    if (b.textContent === QUIZ.current.name) b.classList.add('correct');
  });

  if (isCorrect) {
    QUIZ.correct++;
  } else {
    QUIZ.wrong++;
    btn.classList.add('wrong');
  }

  document.getElementById('qCorrect').textContent = QUIZ.correct;
  document.getElementById('qWrong').textContent = QUIZ.wrong;
  updateAccuracy();

  const explainDiv = document.getElementById('qExplain');
  explainDiv.innerHTML = `
    <b>תמרור ${QUIZ.current.code} – ${QUIZ.current.name}</b><br>
    ${QUIZ.current.desc}
  `;
  explainDiv.classList.add('show');
  document.getElementById('nextBtn').classList.add('show');
}

function updateAccuracy() {
  const total = QUIZ.correct + QUIZ.wrong;
  const acc = total > 0 ? Math.round((QUIZ.correct / total) * 100) + '%' : '—';
  document.getElementById('qAccuracy').textContent = acc;
}

document.getElementById('nextBtn').addEventListener('click', nextQuestion);
document.getElementById('restartBtn').addEventListener('click', startQuiz);

document.addEventListener('keydown', (e) => {
  if (currentMode !== 'quiz') return;
  if (e.key === 'ArrowLeft' || e.key === 'Enter') {
    if (document.getElementById('nextBtn').classList.contains('show')) {
      nextQuestion();
    }
  }
});

// ============= INIT =============
document.getElementById('totalSigns').textContent = SIGNS.length;
renderCategories();
renderQuizCatSelect();
renderGrid();
