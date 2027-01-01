import { tasks, exercises } from '@/data/exercises';
const el = (id) => document.getElementById(id);
const done = [...document.querySelectorAll('.done')];
function save(key, value) {
  try {
    localStorage.setItem('naict-' + key, JSON.stringify(value));
  } catch {}
}
function read(key) {
  try {
    return JSON.parse(localStorage.getItem('naict-' + key));
  } catch {
    return null;
  }
}
function progress() {
  el('progress').textContent = '已完成 ' + done.filter((x) => x.checked).length + ' / 4 个阶段';
  save(
    'steps',
    done.map((x) => x.checked),
  );
}
done.forEach((x, i) => {
  x.checked = !!read('steps')?.[i];
  x.onchange = progress;
});
progress();
function loss() {
  const x = +el('pred').value,
    errors = [20, 30, 70].map((y) => y - x);
  el('mm').textContent = x + ' mm';
  el('bars').innerHTML = errors
    .map(
      (d, i) =>
        '<div style="display:flex;align-items:center;gap:14px">' +
        [20, 30, 70][i] +
        ' mm <span style="background:var(--line);flex:1"><span style="display:block;height:6px;background:var(--blue);width:' +
        Math.abs(d) / 0.9 +
        '%"></span></span>差 ' +
        Math.abs(d) +
        '</div>',
    )
    .join('');
  el('loss').textContent =
    'MSE ' +
    (errors.reduce((a, d) => a + d * d, 0) / 3).toFixed(1) +
    ' mm²　 MAE ' +
    (errors.reduce((a, d) => a + Math.abs(d), 0) / 3).toFixed(1) +
    ' mm';
}
el('pred').oninput = loss;
loss();
function chart() {
  const t = +el('time').value,
    k = +el('chunk').value,
    n = Math.min(k, 48 - t);
  el('tv').textContent = t;
  el('kv').textContent = k;
  const pts = Array.from({ length: 48 }, (_, i) => [
    18 + i * 12,
    65 + 34 * Math.sin(i / 6) + 13 * Math.cos(i / 2.4),
  ]);
  el('curve').innerHTML =
    '<rect x="' +
    (12 + t * 12) +
    '" width="' +
    n * 12 +
    '" height="135" fill="var(--soft)"/><polyline fill="none" stroke="var(--border)" stroke-width="2" points="' +
    pts.join(' ') +
    '"/>' +
    pts
      .map(
        ([x, y], i) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          (i === t ? 6 : 3) +
          '" fill="var(--' +
          (i >= t && i < t + k ? 'accent' : 'muted') +
          ')"/>',
      )
      .join('');
  el('window').textContent =
    '第 ' +
    t +
    '–' +
    (t + n - 1) +
    ' 帧　·　' +
    n +
    ' 个有效动作　·　30 Hz 下覆盖 ' +
    (n / 30).toFixed(2) +
    ' s' +
    (n < k ? '　·　缺 ' + (k - n) + ' 帧' : '');
}
el('time').oninput = el('chunk').oninput = chart;
chart();
const quizzes = [...document.querySelectorAll('.quiz')];
function score() {
  el('score').textContent =
    '答对 ' + quizzes.filter((q) => q.dataset.ok === 'true').length + ' / ' + quizzes.length + ' 题';
}
quizzes.forEach((q) => {
  const buttons = [...q.querySelectorAll('button')],
    p = q.querySelector('p'),
    why = p.textContent;
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        buttons.forEach((x) => x.setAttribute('aria-pressed', String(b === x)));
        q.dataset.ok = String(i === +q.dataset.correct);
        p.hidden = false;
        p.textContent = (i === +q.dataset.correct ? '正确。' : '再想想。') + why;
        score();
      }),
  );
});
score();
const task = el('task'),
  ed = el('editor'),
  run = el('run'),
  hl = el('highlight'),
  hlc = el('highlight-code');
const PY_KEYWORDS = new Set(
  (
    'False None True and as assert async await break class continue def del elif else except ' +
    'finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'
  ).split(' '),
);
const PY_BUILTINS = new Set(
  (
    'abs all any bool dict enumerate filter float int isinstance len list map max min open print range ' +
    'reversed round set sorted str sum tuple type zip Exception ValueError TypeError KeyError IndexError ' +
    'AssertionError ZeroDivisionError'
  ).split(' '),
);
const OPS3 = ['**=', '//=', '<<=', '>>=', '...'];
const OPS2 = ['**', '//', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', '->', ':='];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ESC[c]);
}
function isIdentStart(c) {
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_';
}
function isIdent(c) {
  return isIdentStart(c) || (c >= '0' && c <= '9');
}
function isDigit(c) {
  return c >= '0' && c <= '9';
}
function highlightPython(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  let afterDef = false;
  while (i < n) {
    const c = src[i];
    if (/\s/.test(c)) {
      let j = i + 1;
      while (j < n && /\s/.test(src[j])) j++;
      out += escapeHtml(src.slice(i, j));
      i = j;
      continue;
    }
    if (c === '#') {
      let j = i;
      while (j < n && src[j] !== '\n') j++;
      out += '<span class="tok-comment">' + escapeHtml(src.slice(i, j)) + '</span>';
      i = j;
      afterDef = false;
      continue;
    }
    let prefix = 0;
    if (isIdentStart(c)) {
      let j = i;
      while (j < n && isIdent(src[j])) j++;
      if (
        j < n &&
        (src[j] === '"' || src[j] === "'") &&
        /^(?:[rRbBuUfF]|[rR][bBfF]|[bBfF][rR])$/.test(src.slice(i, j))
      ) {
        prefix = j - i;
      }
    }
    const qp = i + prefix;
    if (src[qp] === '"' || src[qp] === "'") {
      const q = src[qp];
      const triple = src.startsWith(q + q + q, qp);
      const delim = triple ? q + q + q : q;
      let j = qp + delim.length;
      while (j < n) {
        if (src[j] === '\\') {
          j += 2;
          continue;
        }
        if (src.startsWith(delim, j)) {
          j += delim.length;
          break;
        }
        if (!triple && src[j] === '\n') break;
        j++;
      }
      out += '<span class="tok-string">' + escapeHtml(src.slice(i, j)) + '</span>';
      i = j;
      afterDef = false;
      continue;
    }
    if (isDigit(c) || (c === '.' && isDigit(src[i + 1] || ''))) {
      let j = i;
      if (c === '0' && /[xXbBoO]/.test(src[i + 1] || '')) {
        const kind = src[i + 1].toLowerCase();
        j += 2;
        const re = kind === 'x' ? /[0-9a-fA-F_]/ : kind === 'b' ? /[01_]/ : /[0-7_]/;
        while (j < n && re.test(src[j])) j++;
      } else {
        while (j < n && (isDigit(src[j]) || src[j] === '_')) j++;
        if (src[j] === '.') {
          j++;
          while (j < n && (isDigit(src[j]) || src[j] === '_')) j++;
        }
        if (src[j] === 'e' || src[j] === 'E') {
          let k = j + 1;
          if (src[k] === '+' || src[k] === '-') k++;
          if (isDigit(src[k] || '')) {
            j = k;
            while (j < n && (isDigit(src[j]) || src[j] === '_')) j++;
          }
        }
        if (src[j] === 'j' || src[j] === 'J') j++;
      }
      out += '<span class="tok-number">' + escapeHtml(src.slice(i, j)) + '</span>';
      i = j;
      afterDef = false;
      continue;
    }
    if (isIdentStart(c)) {
      let j = i + 1;
      while (j < n && isIdent(src[j])) j++;
      const word = src.slice(i, j);
      let k = j;
      while (k < n && /\s/.test(src[k])) k++;
      let cls = 'tok-name';
      if (PY_KEYWORDS.has(word)) {
        cls = 'tok-keyword';
        afterDef = word === 'def' || word === 'class';
      } else if (afterDef) {
        cls = 'tok-def';
        afterDef = false;
      } else if (src[k] === '(') {
        cls = PY_BUILTINS.has(word) ? 'tok-builtin' : 'tok-func';
      } else if (PY_BUILTINS.has(word)) {
        cls = 'tok-builtin';
      }
      out += '<span class="' + cls + '">' + escapeHtml(word) + '</span>';
      i = j;
      continue;
    }
    const three = src.slice(i, i + 3);
    if (OPS3.includes(three)) {
      out += '<span class="tok-op">' + escapeHtml(three) + '</span>';
      i += 3;
      afterDef = false;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (OPS2.includes(two)) {
      out += '<span class="tok-op">' + escapeHtml(two) + '</span>';
      i += 2;
      afterDef = false;
      continue;
    }
    if ('+-*/%=<>!&|^~@'.includes(c)) {
      out += '<span class="tok-op">' + escapeHtml(c) + '</span>';
      i++;
      afterDef = false;
      continue;
    }
    if ('()[]{}'.includes(c) || ',:;.'.includes(c)) {
      out += '<span class="tok-punct">' + escapeHtml(c) + '</span>';
      i++;
      afterDef = false;
      continue;
    }
    out += escapeHtml(c);
    i++;
    afterDef = false;
  }
  return out;
}
function syncScroll() {
  hl.scrollTop = ed.scrollTop;
  hl.scrollLeft = ed.scrollLeft;
}
function paint() {
  hlc.innerHTML = highlightPython(ed.value);
  syncScroll();
}
tasks.forEach(([name], i) => task.add(new Option(i + 1 + ' / ' + tasks.length + '　' + exercises[i].level + ' · ' + name, i)));
function count() {
  el('passed').textContent =
    '已通过 ' + tasks.filter((_, i) => read('ok' + i)).length + ' / ' + tasks.length;
}
function show(reset = false) {
  const [, sig, desc, answer, tests, hint] = tasks[task.value],
    head = 'def ' + sig + ':\n    ';
  el('prompt').textContent = desc;
  el('hint').hidden = !hint;
  el('hint').open = false;
  el('hint').querySelector('p').textContent = hint || '';
  ed.rows = hint ? 14 : 8;
  el('example').textContent =
    sig.split('(')[0] + '(' + tests[0][0] + ') ' + (tests[0][2] ? '≈ ' : '→ ') + tests[0][1];
  ed.value = (!reset && read('code' + task.value)) || head + '# 在这里完成函数\n    pass';
  ed.scrollTop = 0;
  ed.scrollLeft = 0;
  el('solution').textContent = head + answer;
  el('answer').open = false;
  el('result').textContent = '';
  paint();
  count();
}
task.onchange = () => {
  show();
  if (new URLSearchParams(location.search).get('from') === 'study') {
    history.replaceState(history.state, '', '#' + exercises[task.selectedIndex].id);
    window.dispatchEvent(new Event('study-task'));
  }
};
function openExercise() {
  const index = exercises.findIndex(item => '#' + item.id === location.hash);
  if (index >= 0 && !run.disabled) {
    task.selectedIndex = index;
    show();
  }
}
window.addEventListener('hashchange', openExercise);
el('reset').onclick = () => {
  show(true);
  save('code' + task.value, null);
};
ed.oninput = () => {
  save('code' + task.value, ed.value);
  paint();
};
ed.onscroll = () => syncScroll();
show();
openExercise();
run.onclick = () => {
  const [, sig, , , cases] = tasks[task.value],
    name = sig.split('(')[0];
  const tests = cases
    .map(([args, want, tol], i) => {
      const label = '"case ' + (i + 1) + ': expected ' + want + '"';
      return tol
        ? 'assert abs(' + name + '(' + args + ') - (' + want + ')) < ' + tol + ', ' + label
        : 'assert ' + name + '(' + args + ') == ' + want + ', ' + label;
    })
    .join('\n');
  const worker = new Worker(el('lab').dataset.worker);
  run.disabled = task.disabled = ed.disabled = el('reset').disabled = true;
  el('result').textContent = '测试中…';
  function finish(msg) {
    worker.terminate();
    clearTimeout(timer);
    run.disabled = task.disabled = ed.disabled = el('reset').disabled = false;
    el('result').textContent = msg;
  }
  const timer = setTimeout(() => finish('运行超时，请检查循环或重新运行。'), 8000);
  worker.onerror = () => finish('解释器加载失败，请刷新重试。');
  worker.onmessage = ({ data }) => {
    if (data.ok) save('ok' + task.value, true);
    count();
    finish(
      data.log + (data.ok ? '✓ 已通过全部 ' + cases.length + ' 组测试' : '\n请检查返回值和边界条件。'),
    );
  };
  worker.postMessage({ source: ed.value, tests });
};
