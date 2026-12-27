/* AI 辅助：课堂状态、逐点抽样和连乘展示。统计计算沿用 math.js。 */
"use strict";

const math = window.NurseryMath;
const $ = id => document.getElementById(id);
const abnormal = $("abnormal");
const budget = $("budget");
const guessInputs = [...document.querySelectorAll('input[name="guess"]')];
const steps = [...document.querySelectorAll(".route li")];
const board = $("bed");
const cells = [];
let sampleOrder;
let picks = [];
const countFormat = new Intl.NumberFormat("zh-CN");
let phase = "guess";
let firstRoundComplete = false;

const manual = new Set();
let target = 90;
const buttons = [...document.querySelectorAll(".targets button")];
const experiment = document.querySelector(".experiment");
const fmt = x => countFormat.format(x);

for (const index of math.cells) {
  const tile = document.createElement("button");
  tile.className = "cell";
  tile.disabled = true;
  tile.innerHTML = '<span class="pin" aria-hidden="true" hidden></span>';
  tile.onclick = () => phase==="guess" ? selectPlot(index) : pick(index);
  board.append(tile);
  cells.push({tile, coordinate: math.coord(index), pin: tile.firstElementChild});
}

// AI 辅助 · Codex。将温室照片的 5 × 5 个交点投射到真实按钮上。
const corners = [
  [[826,261],[971,239],[1108,217],[1246,193],[1375,174]],
  [[867,371],[1012,349],[1154,327],[1294,305],[1430,283]],
  [[908,486],[1055,463],[1201,440],[1347,415],[1487,393]],
  [[953,607],[1104,582],[1254,556],[1402,531],[1546,508]],
  [[995,736],[1153,710],[1306,684],[1462,658],[1610,634]]
];
const percentX = x=>100*x/1672+"%";
const percentY = y=>100*y/941+"%";
for(const [i,{tile}] of cells.entries()){
  const row=i>>2,col=i%4;
  const quad=[corners[row][col], corners[row][col+1], corners[row+1][col+1],corners[row+1][col]];
  const xs=quad.map(([x])=>x),ys=quad.map(([,y])=>y);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  Object.assign(tile.style,{left:percentX(x),top:percentY(y),width:percentX(w),height:percentY(h)});
  tile.style.setProperty("--shape","polygon("+quad.map(([a,b])=>
    100*(a-x)/w+"% "+100*(b-y)/h+"%").join(",")+")");
  const face=document.createElement("i");
  face.className="surface";
  tile.append(face);
}
for(let i=0;i<4;i++){
  const column=document.querySelector(".columns").children[i];
  const row=document.querySelector(".rows").children[i];
  const [x,y]=corners[0][i], [a,b]=corners[i][0];
  Object.assign(column.style,{left:percentX(x+58),top:percentY(y-28)});
  Object.assign(row.style,{left:percentX(a-8),top:percentY(b+58)});
}
function selectPlot(i){
  if(picks.includes(i))picks=picks.filter(x=>x!==i);
  else if(picks.length<4)picks.push(i);
  else picks[3]=i;
  renderPicks();
}
function renderPicks(){
  cells.forEach(({tile,coordinate},i)=>{
    const j=picks.indexOf(i);
    tile.disabled=false;
    tile.setAttribute("aria-pressed",j>=0);
    tile.setAttribute("aria-label",coordinate + (j<0?"，点选巡检":"，第 "+(j+1)+" 格，再点取消"));
    if(j>=0)tile.dataset.pick=j+1;
    else delete tile.dataset.pick;
  });
  $("slots").replaceChildren(...Array.from({length:4},(_,i)=>{
    const b=document.createElement("button");
    b.type="button";
    b.disabled=i>=picks.length;
    b.textContent=b.disabled ? "＋" : math.coord(picks[i]);
    b.setAttribute("aria-label",b.disabled?"第 "+(i+1)+" 格待选":"取消 "+b.textContent);
    b.onclick=()=>selectPlot(picks[i]);
    return b;
  }));
  $("erase").disabled=!picks.length;
  $("how-pick").textContent=picks.length===4?"已选四格。再点可取消，选新格会替换最后一格。":picks.length?"再选 "+(4-picks.length)+" 格，点已选格可取消。":"点选四格，再预测。也可以让系统随机抽。";
  updatePrediction();
}
$("reroll").onclick=()=>{picks=math.sample(4);renderPicks()};
$("erase").onclick=()=>{picks=[];renderPicks()};

// 两种布局对照。交换实验只操作副本，原样本、位置与模拟均不变。
let twinPoints=[],original=new Set(), replica=new Set(),pending=-1,initialHits=0;
function hideTwins(){
  $("twins").hidden=$("twin-link").hidden=true;
  pending=-1;
  twinPoints=[];original.clear();replica.clear();
  $("actual").replaceChildren();$("other").replaceChildren();
}
function makeTwins(points, layout){
  twinPoints=points.slice();
  original=new Set(layout);
  replica=new Set(layout);
  initialHits=twinPoints.filter(p=>layout.has(p)).length;
  pending=-1;
  $("twin-link").hidden=$("twins").hidden=false;
  $("twin-intro").textContent="锁定 "+points.map(math.coord).join("、")+"，黄框不动，只交换病株和正常苗。";
  $("swap-task").textContent=initialHits?"能让这四格全部漏掉吗？":"能让这四格至少中一格吗？";
  $("actual-count").textContent="中 "+initialHits+" 格";
  $("actual").replaceChildren();
  $("other").replaceChildren();
  for(const i of math.cells){
    for(const id of ["actual","other"]){
      const node=document.createElement(id==="actual"?"span":"button");
      node.classList.toggle("checked",twinPoints.includes(i));
      node.classList.toggle("ill",layout.has(i));
      if(id==="other")node.onclick=()=>swapTile(i);
      $(id).append(node);
    }
  }
  $("actual").setAttribute("aria-label","本轮病株 "+[...layout].map(math.coord).join("、"));
  showReplica();
}
function swapTile(i){
  if(pending===i)pending=-1;
  else if(pending<0 || replica.has(i)===replica.has(pending))pending=i;
  else{
    const sick=replica.has(i)?i:pending;
    replica.delete(sick);
    replica.add(sick===i?pending:i);
    pending=-1;
  }
  showReplica();
}
function showReplica(){
  const hits=twinPoints.filter(p=>replica.has(p)).length;
  const solved=Boolean(hits)!==Boolean(initialHits);
  $("other-count").textContent="中 "+hits+" 格";
  [...$("other").children].forEach((b,i)=>{
    b.classList.toggle("ill",replica.has(i));
    b.setAttribute("aria-pressed",pending===i);
    b.setAttribute("aria-label",math.coord(i)+(replica.has(i)?" 病株":" 正常")+(twinPoints.includes(i)?" 巡检格":""));
  });
  $("swap-note").dataset.solved=solved && pending<0;
  $("swap-note").textContent=pending>=0 ? "选了 "+math.coord(pending)+"，再点一格"+(replica.has(pending)?"正常苗":"病株")+"。"
    :solved?"同样的四格，既能查中，也能全漏。一个反例就足以推翻“一定”。"
    :initialHits?"还需把黄框里的 "+hits+" 格病株移到框外。":"把一格病株移进黄框试试。";
}
$("solve").onclick=()=>{
  replica=new Set(original);
  pending=-1;
  if(initialHits){
    const available=math.cells.filter(i=>!original.has(i)&&!twinPoints.includes(i));
    for(const i of twinPoints)if(original.has(i)){replica.delete(i);replica.add(available.shift())}
  }else{
    replica.delete([...original][0]);
    replica.add(twinPoints[0]);
  }
  showReplica();
};
$("restore").onclick=()=>{replica=new Set(original);pending=-1;showReplica()};
$("twin-link").onclick=()=>$("twins").scrollIntoView();
$("to-bed").onclick=()=>toTop();
$("see-counts").onclick=()=>{atlas.showAll();$("atlas").scrollIntoView()};

function labelTile(cell, status) {
  const pinLabel = cell.pin.hidden ? "" : "，第 " + cell.pin.textContent + " 格";
  cell.tile.setAttribute("aria-label", cell.coordinate + "，" + status + pinLabel);
}

function setPhase(next) {
  phase = next;
  $("qr-toggle").hidden = next !== "guess";
  document.body.dataset.scene=next;
  $("guess-start").disabled = next === "draw";
  $("restart").disabled = next === "draw";
  experiment.dataset.phase = next;
  const route = document.querySelector(".route");
  const inHeader = next === "proof" || firstRoundComplete || next === "result";
  const host = inHeader ? document.querySelector(".heading") : document.querySelector(".control");
  if (route.parentElement !== host) host.insertBefore(route, inHeader ? host.querySelector("nav") : host.firstElementChild);
  $("guide").disabled = next === "draw";
  const active = ["guess", "draw", "result"].indexOf(next);
  steps.forEach((step, i) => {
    if (i === active) step.setAttribute("aria-current", "step");
    else step.removeAttribute("aria-current");
  });
}

function asPercent(p) {
  if (p === 0) return "0%";
  if (p === 1) return "100%";
  if (p < 0.001) return "<0.1%";
  if (p > 0.999) return ">99.9%";
  return (p * 100).toFixed(1) + "%";
}

function selectedPrediction() {
  return guessInputs.find(input => input.checked);
}

function showBed(diseased) {
  for (const [index, cell] of cells.entries()) {
    let status = "状态未揭晓";
    cell.tile.dataset.state = "covered";
    if (diseased) {
      const sick = diseased.has(index);
      cell.tile.dataset.state = sick ? "sick" : "healthy";
      status = sick ? "病株" : "正常";
    }
    labelTile(cell, status);
  }
}

function clearMarkers() {
  for (const cell of cells) {
    cell.pin.hidden = true;
    cell.pin.textContent = "";
    cell.pin.classList.remove("landing");
  }
  $("round-feedback").hidden = true;
}

function updateInputs(locked) {
  $("abnormal-value").value = abnormal.value;
  $("budget-value").value = budget.value;
  for (const slider of [abnormal, budget]) {
    slider.setAttribute("aria-valuetext", slider.value + " 格");
    slider.disabled = locked;
    slider.style.setProperty("--pct", (slider.value / 16 * 100) + "%");
  }
}

function getCase() {
  const sickCount = Number(abnormal.value);
  const checks = Number(budget.value);
  return { sickCount, checks, diseased: new Set(sampleOrder.slice(0, sickCount)) };
}

function updatePrediction() {
  $("draw").disabled = !selectedPrediction() || (picks.length>0 && picks.length<4);
  $("draw").textContent = picks.length===4 ? "按我的顺序巡检" : picks.length ? "再选 "+(4-picks.length)+" 格" : "随机巡检";

}

function markPoint(index, turn, diseased) {
  const cell = cells[index];
  cell.pin.textContent = turn;
  cell.pin.hidden = false;
  cell.pin.classList.add("landing");
  const status = diseased ? (diseased.has(index) ? "病株" : "正常") : "状态未揭晓";
  labelTile(cell, status);
}

function pushFactor(text, animate = false) {
  const expression = $("path-expression");
  expression.querySelector(".new")?.classList.remove("new");
  if (expression.childElementCount) {
    const multiply = document.createElement("span");
    multiply.textContent = "×";
    expression.append(multiply);
  }
  const factor = document.createElement("b");
  factor.className = animate ? "factor new" : "factor";
  factor.setAttribute("aria-label",text);
  for (const part of text.split("/")) {
    const digit = document.createElement("span");
    digit.textContent = part;
    factor.append(digit);
  }
  expression.append(factor);
}

// AI 辅助 · Codex。柱子的高度由精确概率决定，达标与否用整数比较。
const bars = Array.from({length:17}, (_,n) => {
  const button = document.createElement("button");
  button.className = "bar";
  button.innerHTML = "<i></i><span>" + n + "</span>";
  button.onclick = () => {
    if (phase !== "result") return;
    budget.value = n;
    handleParameterChange();
  };
  $("chart").append(button);
  return button;
});
function showCurve(k,n,value) {
  buttons.forEach(btn => btn.setAttribute("aria-pressed",parseInt(btn.textContent) === target));
  const reached = m => {
    const {total,missed} = math.probability(k,m);
    return 100*(total-missed) >= target*total;
  };
  bars.forEach((bar,m) => {
    const p = math.probability(k,m).chance;
    bar.firstElementChild.style.height = (100*p) + "%";
    bar.setAttribute("aria-pressed",n===m);
    bar.title = "查 " + m + " 格，" + asPercent(p);
    bar.setAttribute("aria-label",bar.title);
  });
  $("curve-context").textContent = "固定 " + k + " 格病株，点柱子调整查几格。找到刚好达到目标的最小格数。";
  $("chart").style.setProperty("--target",target+"%");
  const lead = "查 " + n + " 格，理论概率 " + value + "。";
  $("challenge").textContent = lead + (k===0 ? "没有病株，任何查法都无法达标。"
    : !reached(n) ? "还不到 " + target + "%，试试多查一格。"
    : reached(n-1) ? "已经达标，但还能少查。试试左边的柱子。"
    : "这是最少格数！少查一格只有 " + asPercent(math.probability(k,n-1).chance) + "。");
}
buttons.forEach(btn => btn.onclick = () => {
  target = parseInt(btn.textContent);
  const {sickCount,checks} = getCase();
  showCurve(sickCount,checks,$("value").textContent);
});

// 每一组无序样本与点阵中的一个点一一对应。
const atlas = createAtlas(math, asPercent);
$("jump-atlas").onclick = () => {
  atlas.showAll();
  $("atlas").scrollIntoView();
};
$("return-lab").onclick = toTop;
const answers = [...document.querySelectorAll(".answers button")];
const hints = [
  "若两袋都受潮，这一组就会被算两次。能先算两袋都没受潮的概率吗？",
  "第一袋若干燥，拿走后只剩 15 袋，其中 11 袋干燥。第二个分数应该怎么改？",
  "答对了！两袋都干燥的概率是 12/16 × 11/15 = 55%，所以至少一袋受潮的概率为 45%。"
];
answers.forEach((button,i) => button.onclick = () => {
  answers.forEach(b => b.setAttribute("aria-pressed", String(b===button)));
  $("diagnosis").hidden = false;
  $("diagnosis").textContent = hints[i];
  $("diagnosis").dataset.right = i===2;
});
function missFactors(sickCount, checks) {
  if (checks === 0) return ["1"];
  const normal = math.size - sickCount;
  return Array.from({ length: Math.min(checks, normal + 1) }, (_, turn) =>
    (normal - turn) + "/" + (math.size - turn)
  );
}

function renderTheory(sickCount, checks) {
  const exact = math.probability(sickCount, checks);
  const value = asPercent(exact.chance);
  $("value").textContent = value;
  $("value").hidden = false;
  $("message").textContent = "1 − 全漏概率（" + asPercent(exact.missed / exact.total) + "）";

  const factors = missFactors(sickCount, checks);
  $("path-expression").replaceChildren();
  for (const factor of factors) pushFactor(factor);
  const missResult = document.createElement("strong");
  missResult.className = "path-result";
  const miss = asPercent(exact.missed / exact.total);
  let relation = "≈ ";
  if (exact.missed === 0 || exact.missed === exact.total) relation = "= ";
  missResult.textContent = /^[<>]/.test(miss) ? "（" + miss + "）" : relation + miss;
  $("path-expression").append(missResult);

  const normal = math.size - sickCount;
  if (checks === 0) {
    $("path-explanation").textContent = "查 0 格，只有空样本。全漏概率是 1。";
  } else if (sickCount === 0) {
    $("path-explanation").textContent = "没有病株，每个因子都等于 1。";
  } else if (checks > normal) {
    $("path-explanation").textContent = "正常格只有 " + normal + " 格。连乘一遇到零因子就停止，因此一定查中。";
  } else {
    $("path-explanation").textContent = "前面每查掉一格正常苗，正常格数和未查格数各减 1。";
  }
  $("combination").textContent = "P(X ≥ 1) = 1 − C(" + normal + "," + checks + ") / C(" + math.size + "," + checks + ") = 1 − " + countFormat.format(exact.missed) + "/" + countFormat.format(exact.total);
  $("calculation").hidden = false;
  $("evidence").hidden = false;
  $("try-proof").hidden = checks===0;
  atlas.load(getCase());
  $("jump-atlas").hidden = false;
  showCurve(sickCount, checks, value);
}

function handleParameterChange() {
  if (!firstRoundComplete || phase === "draw") return;
  const { sickCount, checks, diseased } = getCase();
  hideTwins();
  clearMarkers();
  $("simulation-result").textContent = "";
  $("simulation-result").hidden = true;
  $("first-explanation").hidden = true;
  showBed(diseased);
  $("bed-status").textContent = "红色标记为病株 · 拖动滑块探索";
  updateInputs(false);
  renderTheory(sickCount, checks);
}

function finishRound(sickCount, checks, sampled, diseased, prediction) {
  for (const cell of cells) cell.pin.classList.remove("landing");
  setPhase("result");
  $("progress").hidden = true;
  $("pace").hidden = true;
  $("jump-atlas").hidden = false;
  $("settings").hidden = false;
  $("evidence").inert = false;
  $("calculation").hidden = false;
  $("try-proof").hidden = checks===0;
  showBed(diseased);
  $("bed-status").textContent = "红标为病株 · 橙标为顺序";
  const found = sampled.filter(index => diseased.has(index)).length;
  $("round-feedback").textContent = found ? "这轮实际查中 " + found + " 格。" : "这轮实际没查中。";
  $("round-feedback").hidden = false;
  if (!firstRoundComplete) {
    firstRoundComplete = true;
    renderTheory(sickCount, checks);
    const correct = prediction === "uncertain";
    const feedback = $("guess-result");
    feedback.dataset.correct = String(correct);
    feedback.textContent = correct ? "猜对了" : "猜错了";

    $("first-explanation").hidden = false;
    $("simulate").hidden = false;
    $("restart").hidden = false;

  }
  atlas.track(sampled);
  if (sickCount===4 && checks===4) makeTwins(sampled,diseased);
  updateInputs(false);
  $("simulate").disabled = false;
  $("draw").disabled = false;
  $("draw").textContent = "再查一轮";
}

// 讲解暂停只控制同一个抽样循环，不重抽、不启动第二个定时器。
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let stopClock = false;
let advance = null;
let timer;
function setPause(state) {
  stopClock = state;
  $("pause").textContent = state ? "继续播放" : "暂停讲解";
}
function nextBeat(ms) {
  return new Promise(resolve => {
    advance = () => {
      clearTimeout(timer);
      advance = null;
      resolve();
    };
    if (!stopClock) timer = setTimeout(advance,ms);
  });
}
$("pause").onclick = () => {
  clearTimeout(timer);
  setPause(!stopClock);
  if (!stopClock) advance?.();
};
$("one-more").onclick = () => {
  setPause(true);
  advance?.();
};

async function runRound() {
  const prediction = selectedPrediction()?.value;
  if (phase === "draw" || (!firstRoundComplete && !prediction)) return;
  const { sickCount, checks, diseased } = getCase();
  const normal = math.size - sickCount;
  const sampled = !firstRoundComplete && picks.length===4 ? picks.slice() : math.sample(checks);
  for (const {tile} of cells) {
    tile.disabled=true;
    tile.removeAttribute("aria-pressed");
    tile.removeAttribute("data-pick");
  }
  $("twin-link").hidden=true;
  const factors = firstRoundComplete ? [] : missFactors(sickCount, checks);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const interval = reducedMotion ? 130 : checks <= 6 ? 690 : 340;

  setPhase("draw");
  setPause(false);
  $("pace").hidden = firstRoundComplete;
  $("one-more").textContent = "下一格";
  $("jump-atlas").hidden = true;
  $("evidence").inert = true;
  $("try-proof").hidden = true;
  $("progress").hidden = firstRoundComplete;
  $("counter").textContent = "0 / " + checks;
  $("track").textContent = "从 16 格中随机选取……";
  hideTwins();
  clearMarkers();
  showBed(firstRoundComplete ? diseased : null);
  updateInputs(true);
  $("draw").disabled = true;
  $("simulate").disabled = true;
  $("draw").textContent = "正在逐格查";
  $("bed-status").textContent = firstRoundComplete ? "逐格落标，橙标为查找顺序" : "逐格落标，查完再揭晓病株";
  if (!firstRoundComplete) {
    $("prediction").hidden = true;
    $("calculation").hidden = false;
    $("path-expression").replaceChildren();

    $("path-explanation").textContent = "假如前面都没查中，正常格和未查格各减 1。";
  }
  if (innerWidth <= 800) experiment.scrollIntoView({block:"start"});

  if (!firstRoundComplete && checks === 0) pushFactor("1");
  for (const [turn, point] of sampled.entries()) {
    if (firstRoundComplete) await pause(interval);
    else await nextBeat(interval);
    markPoint(point, turn + 1, firstRoundComplete ? diseased : null);
    $("counter").textContent = (turn+1) + " / " + checks;
    $("track").textContent = sampled.slice(0,turn+1).map(math.coord).join(" → ");
    if (turn < factors.length) {
      pushFactor(factors[turn], true);
      $("path-explanation").textContent = turn === normal
        ? "正常格已用尽，出现零因子，全部没查中已不可能。"
        : "查第 " + (turn + 1) + " 格前，若前面都未查中，还剩 " + (normal - turn) +
          " 格正常、" + (math.size - turn) + " 格未查。";
    }
  }
  if (firstRoundComplete) await pause(reducedMotion ? 30 : 490);
  else {
    $("one-more").textContent = "揭晓";
    await nextBeat(reducedMotion ? 30 : 650);
  }
  finishRound(sickCount, checks, sampled, diseased, prediction);
}

function simulateRounds() {
  if (!firstRoundComplete || phase === "draw") return;
  const { sickCount, checks, diseased } = getCase();
  const rounds = 200;
  const trials = [];
  let hits = 0;
  for (let round = 0; round < rounds; round++) {
    const sample = math.sample(checks);
    trials.push(sample);
    if (sample.some(index => diseased.has(index))) hits++;
  }
  const theoretical = asPercent(math.probability(sickCount, checks).chance);
  const result = $("simulation-result");
  result.textContent = "模拟频率 " + asPercent(hits / rounds) + "（" + hits + "/" + rounds + " 轮） · 理论 " + theoretical;
  result.hidden = false;
  atlas.storeTrials(trials);
  const open = document.createElement("button");
  open.id = "review-trials";
  open.textContent = "逐轮查看 ↓";
  open.onclick = () => { atlas.showTrials(); $("atlas").scrollIntoView(); };
  result.append(open);
}

// AI 辅助 · Codex。手选与随机抽样完全隔离，不改动上轮数据。
function proofState(active) {
  manual.clear();
  setPhase(active ? "proof" : "result");
  $("proof").hidden = !active;
  $("twin-link").hidden = active || $("twins").hidden;
  $("simulation-result").hidden = active || !$("simulation-result").textContent;
  $("evidence").hidden = active;
  $("settings").hidden = active;
  $("calculation").hidden = active;
  $("try-proof").hidden = active;
  $("jump-atlas").hidden = active;
  $("simulate").parentElement.hidden = active;
  for (const cell of cells) {
    cell.tile.disabled = !active;
    cell.tile.removeAttribute("aria-pressed");
  }
  if (active) {
    $("proof-n").textContent = budget.value;
    renderProof();
  }
}
function pick(index) {
  if (phase !== "proof") return;
  if (manual.has(index)) manual.delete(index);
  else if (manual.size < Number(budget.value)) manual.add(index);
  renderProof();
}
function renderProof() {
  const {checks,diseased,sickCount} = getCase();
  const wrong = [...manual].filter(i => diseased.has(i)).length;
  const normal = 16-sickCount;
  const possible = checks<=normal;
  cells.forEach(({tile,coordinate},i) => {
    tile.setAttribute("aria-pressed",manual.has(i));
    tile.setAttribute("aria-label",coordinate + (diseased.has(i) ? "，病株" : "，正常"));
  });
  $("checks").innerHTML = Array.from({length:checks},(_,i)=>i<manual.size ? "<i>✓</i>" : "<i></i>").join("");
  $("clear-proof").disabled = manual.size===0;
  const note = $("proof-note");
  note.dataset.success = String(!wrong && manual.size===checks);
  note.textContent = wrong ? "选中了 " + wrong + " 格病株。点带“病”字的已选格取消，换一格试试。"
    : manual.size === checks ? "反例成立！" + [...manual].map(math.coord).join("、") + " 都是正常苗。只需这一组，就能否定“一定查到”。"
    : !possible && manual.size===normal ? "正常格只有 " + normal + " 格，已用尽。查 " + checks + " 格必然命中，找不到反例。"
    : "已经选中 " + manual.size + " 格正常苗，还需选 " + (checks-manual.size) + " 格。";
}
$("try-proof").onclick = () => {
  proofState(true);
  experiment.scrollIntoView();
  cells[0].tile.focus({preventScroll:true});
};
$("clear-proof").onclick = () => { manual.clear(); renderProof(); };
$("exit-proof").onclick = () => {
  proofState(false);
  showBed(getCase().diseased);
  $("try-proof").focus({preventScroll:true});
  toTop();
};
$("guide").onclick = () => {
  $("teaching").open = true;
  $("teaching").scrollIntoView();
  $("teaching").querySelector("summary").focus({preventScroll:true});
};
function toTop() {
  window.scrollTo(0,0);
  window.frameElement?.scrollIntoView({block:"start"});
}
$("back").onclick = () => { $("teaching").open = false; toTop(); $("guide").focus({preventScroll:true}); };

// AI 辅助 · Codex。二维码在生成展示包时编码，页面不请求外部接口。
function showCode(open) {
  $("scan").hidden=!open;
  $("qr-toggle").setAttribute("aria-expanded",open);
  experiment.classList.toggle("scanning",open);
  board.inert=open;
  $("prediction").hidden=open;
  $("draw").parentElement.hidden=open;
}
$("qr-toggle").onclick=()=>{
  showCode($("scan").hidden);
  if (!$("scan").hidden) $("resume").focus({preventScroll:true});
};
$("resume").onclick=()=>{showCode(false); $("qr-toggle").focus({preventScroll:true})};
document.addEventListener("keydown",e=>{
  if (e.key==="Escape" && !$("scan").hidden) $("resume").click();
});
function resetExperiment() {
  showCode(false);
  sampleOrder = math.sample(16);
  picks = [];
  firstRoundComplete = false;
  atlas.clear();
  answers.forEach(b => b.removeAttribute("aria-pressed"));
  $("diagnosis").hidden = true;
  $("diagnosis").textContent = "";
  proofState(false);
  setPhase("guess");
  target = 90;
  abnormal.value = "4";
  budget.value = "4";
  updateInputs(true);
  for (const input of guessInputs) input.checked = false;
  hideTwins();
  clearMarkers();
  showBed(null);
  for (const id of ["jump-atlas","pace","settings","progress","calculation","evidence","first-explanation","restart","simulate","simulation-result","value","try-proof"]) $(id).hidden = true;
  for (const id of ["proof-note","checks","combination","curve-context","guess-result","path-explanation","path-expression","round-feedback","simulation-result","value","track","message"]) $(id).replaceChildren();
  $("guess-result").removeAttribute("data-correct");
  for (const detail of document.querySelectorAll("details")) detail.open = false;
  $("prediction").hidden = false;
  $("bed-status").textContent = "4 × 4 苗床　·　病株位置已隐藏";
  renderPicks();
  $("draw").disabled = true;
  $("simulate").disabled = true;
}

function restartExperiment() {
  if (phase === "draw") return;
  resetExperiment();
  guessInputs[0].focus({ preventScroll: true });
  toTop();
}

for (const input of guessInputs) input.addEventListener("change", updatePrediction);
abnormal.addEventListener("input", handleParameterChange);
budget.addEventListener("input", handleParameterChange);
$("draw").addEventListener("click", runRound);
$("simulate").addEventListener("click", simulateRounds);
$("restart").addEventListener("click", restartExperiment);
$("guess-start").addEventListener("click", restartExperiment);
resetExperiment();
