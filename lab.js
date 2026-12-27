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
  $("how-pick").textContent=picks.length===4?"已选四格。再点可取消，选新格会替换最后一格。":picks.length?"再选 "+(4-picks.length)+" 格，点已选格可取消。":"位置已随机隐藏。请点选四格或随机抽。";
  updatePrediction();
}
$("reroll").onclick=()=>{picks=math.sample(4);renderPicks()};
$("erase").onclick=()=>{picks=[];renderPicks()};

// 两种布局对照。交换实验只操作副本，原样本、位置与模拟均不变。
let twinPoints=[],original=new Set(), replica=new Set(),pending=-1,initialHits=0;
function hideTwins(){
  $("nav-twin").hidden=$("twins").hidden=$("twin-link").hidden=true;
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
  $("nav-twin").hidden=$("twin-link").hidden=$("twins").hidden=false;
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
  $("learn").hidden = next !== "result";
  $("qr-toggle").hidden = next !== "guess";
  document.body.dataset.scene=next;
  $("guess-start").disabled = next === "draw";
  $("restart").disabled = next === "draw";
  experiment.dataset.phase = next;
  $("learn").hidden = next !== "result";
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
  window.updateDecision?.(k,n,target);
  inquiry.recap();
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
  // 改参数时上方的反例、模拟等可能收起。记录图表位置，避免拖动时脱离指针。
  const chartY=$("curve").getBoundingClientRect().top;
  const stayOnGraph=chartY<innerHeight && $("curve").getBoundingClientRect().bottom>0 && !$("original-count").matches(":focus");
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
  if(stayOnGraph)window.scrollBy(0,$("curve").getBoundingClientRect().top-chartY);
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
    inquiry.remember(sampled,found,prediction);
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
  $("track").textContent = !firstRoundComplete && picks.length===4 ? "按你选定的顺序巡检……" : "从 16 格中随机选取……";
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
  $("try-proof").hidden = active || +budget.value===0;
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
  inquiry.reset();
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

// AI 辅助 · Codex。首轮记录只用于回顾，参数探索和反例构造不会覆盖它。
const inquiry = (() => {
  const nav = [...$("chapters").querySelectorAll("button[data-jump]")].filter(b=>b.dataset.jump!=="home");
  const stepButtons = [], leaves=[];
  const reasons=[...$("why-choices").children];
  const parts=[...$("parts").children];
  let first=null, previousChoice=-1, exitChoice=-1;
  const select=(list,index)=>list.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===index)));
  function jump(id) {
    if(phase!=="result")return;
    if(id==="home"){toTop();return;}
    const section=$(id);
    section.tabIndex=-1;
    section.focus({preventScroll:true});
    section.scrollIntoView({block:"start"});
  }
  for (const btn of document.querySelectorAll("[data-jump]"))
    btn.onclick=()=>jump(btn.dataset.jump);
  $("redo").onclick=restartExperiment;
  $("original-count").onclick=()=>{
    if(+budget.value!==4||+abnormal.value!==4){
      abnormal.value=budget.value=4;
      handleParameterChange();
    }
    atlas.showAll();
    jump("atlas");
  };
  function chapter(id){
    for(const b of nav) {
      if(b.dataset.jump===id)b.setAttribute("aria-current","step");
      else b.removeAttribute("aria-current");
    }
  }
  // 跟随当前阅读位置，保持章节导航与实际进度一致。
  function follow(){
    if(phase!=="result")return;
    const top=$("chapters").getBoundingClientRect().bottom+18;
    let id=nav.find(b=>!b.hidden).dataset.jump;
    for(const b of nav)if(!b.hidden && $(b.dataset.jump).getBoundingClientRect().top<=top)id=b.dataset.jump;
    chapter(id);
  }
  window.addEventListener("scroll",follow,{passive:true});
  const leaf='<svg viewBox="0 0 60 60" aria-hidden="true"><path fill="currentColor" d="M31 32C28 14 15 12 5 13c0 14 7 23 26 19Zm0-6C34 9 46 7 56 8c-1 13-8 22-25 18Z"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3.6" d="M31 47Q33 31 27 25m4 7 5-10M20 49q10-5 21 0"/><path fill="none" stroke="#fff" opacity=".65" stroke-width="1.6" d="M13 19q10 4 15 12m19-16-13 10"/></svg>';
  for(let i=0;i<16;i++){
    const span=document.createElement("span");
    if(i>=12)span.className="unwell";
    span.innerHTML=leaf+(i>=12?"<small>病</small>":"");
    leaves.push(span);$("stock").append(span);
  }
  for(let j=0;j<4;j++){
    const b=document.createElement("button");
    b.innerHTML="第 "+(j+1)+" 格<b>"+(12-j)+"/"+(16-j)+"</b>";
    b.onclick=()=>step(j);
    stepButtons.push(b);$("factors").append(b);
  }
  function step(j){
    select(stepButtons,j);
    stepButtons.forEach((btn,i)=>{
      btn.lastElementChild.textContent=(i<=j || previousChoice===2) ? (12-i)+"/"+(16-i) : "？";
    });
    leaves.forEach((s,i)=>s.classList.toggle("removed",i<j));
    $("before-step").textContent="查第 "+(j+1)+" 格前";
    $("stock-desc").textContent=j?"已移出 "+j+" 格正常苗，4 格病株都还在。":"还没有抽取，4 格病株都在。";
    $("stock").setAttribute("aria-label","移出 "+j+" 格，剩 "+(12-j)+" 格正常苗和 4 格病株");
    $("numerator").textContent=12-j;
    $("denominator").textContent=16-j;
    const p=math.probability(4,j+1);
    $("running-title").textContent="前 "+(j+1)+" 格全漏的概率";
    $("running-value").textContent=asPercent(p.missed/p.total);
    $("running-bar").style.width=(100*p.missed/p.total)+"%";
    $("running-product").textContent=missFactors(4,j+1).join(" × ")+(j===0?"":" = "+fmt(p.missed)+"/"+fmt(p.total));
  }
  reasons.forEach((b,i)=>b.onclick=()=>{
    previousChoice=i;
    select(reasons,i);
    $("why-note").dataset.right=i===2;
    $("why-note").textContent=[
      "这相当于把第一格放回了。看看图里空出的那一格，还能再选它吗？",
      "总数少了 1，但移出的也是正常苗。正常格数也要减 1，再试一次。",
      "答对了。移走一格正常苗，正常格从 12 变 11，总格数从 16 变 15。"
    ][i];
    step(1); recap();
  });
  function partition(i){
    select(parts,i);
    $("part-explain").textContent=i?
      "1,820 − 495 = 1,325 组。查中一格或多格，都只记这一组一次。":
      "从 12 格正常苗中选 4 格，共 C(12,4) = 495 组。这些抽法都查不到病株。";
  }
  parts.forEach((b,i)=>b.onclick=()=>partition(i));
  answers.forEach((b,i)=>b.addEventListener("click",()=>{exitChoice=i;recap()}));
  function recap(){
    if(!first)return;
    const {sickCount:k,checks:n}=getCase();
    const {total,missed,chance}=math.probability(k,n);
    const current=k===4&&n===4;
    $("original-count").textContent=current?"查看原题的 1,820 种抽法 ↓":"恢复原题参数并查看抽法 ↓";
    $("universe-note").textContent=current?"追问：一组里查中两株，应算一组还是两组？":"下方正在探索 "+k+" 格病株、查 "+n+" 格。恢复原题会清空当前抽样和模拟。";
    $("recall").textContent="你猜“"+first.prediction+"”，首轮查中 "+first.hits+" 格。一次结果无法保证每次都查中。原题有 495 组会全漏。";
    $("reason").textContent=(previousChoice===2?"你选对了 11/15。":previousChoice<0?"想想第二格为什么是 11/15。":"再想想为什么第二格是 11/15。")+"若前一格正常且不放回，正常格和总格数都减 1。";
    $("chosen-plan").textContent="有 "+k+" 格病株，查 "+n+" 格，命中率 "+asPercent(chance)+"。"+(k===0?"没有病株，无法达标。":100*(total-missed)<target*total?"尚未达到 "+target+"% 的目标。":math.probability(k,n-1).chance>=target/100?"已达 "+target+"%，还能少查。":"恰好是达到 "+target+"% 的最少格数。");
    $("reflection").textContent=exitChoice===2?"种子题答对了。把“全漏”换成“两袋都干燥”，同一方法仍然成立。":exitChoice<0?"试着完成上方种子题，解释第二个分数为什么会变。":"回到种子题，再试一次。先考虑两袋都干燥的情况。";
  }
  function remember(sample,hits,prediction){
    first={hits,prediction:prediction==="certain"?"一定":"不一定"};
    $("first-record").textContent="首轮巡检 "+sample.map(math.coord).join(" → ")+"，实际查中 "+hits+" 格。现在固定病株，看所有等可能的四格抽法。";
    recap();chapter("twins");
  }
  function reset(){
    first=null;previousChoice=exitChoice=-1;
    for(const id of ["first-record","recall","reason","chosen-plan","reflection","universe-note"])$(id).textContent="";
    $("why-note").textContent="先选一个分数，再用下方的四步推导检验。";
    delete $("why-note").dataset.right;
    reasons.forEach(b=>b.removeAttribute("aria-pressed"));
    step(0);partition(0);
    nav.forEach(b=>b.removeAttribute("aria-current"));
  }
  return {remember,reset,recap};
})();


/* AI 辅助 · Codex，联动巡检格数、达标概率与多查一格的增量。 */
;(() => {
  "use strict";
  const context = $("curve-context");
  const controls = document.createElement("div");
  controls.className = "decision-controls";
  function makeControl(source, name, letter) {
    const label = document.createElement("label");
    label.innerHTML = `<span>${name} <var>${letter}</var></span><output></output>`;
    const input = document.createElement("input");
    Object.assign(input, { type:"range", min:0, max:math.size, step:1, id:"decision-"+letter });
    input.setAttribute("aria-label", "巡检方案，"+name);
    label.querySelector("output").setAttribute("for", input.id);
    label.append(input);
    controls.append(label);
    input.oninput = () => {
      if (phase !== "result" || source.value === input.value) return;
      source.value = input.value;
      handleParameterChange();
    };
    return value => {
      input.value = value;
      input.setAttribute("aria-valuetext", value+" 格");
      label.querySelector("output").value = value;
    };
  }
  const setK = makeControl(abnormal, "病株格数", "K");
  const setN = makeControl(budget, "查几格", "n");
  context.before(controls);
  const observe = document.createElement("div");
  observe.className = "decision-extra";
  observe.innerHTML = `
    <div class="decision-head"><h3>多查一格，概率增加多少？</h3><strong id="gain-value"></strong></div>
    <div class="chart-frame">
      <div class="y-ticks" aria-hidden="true"><span id="gain-limit"></span><span>0</span></div>
      <div id="gains" role="group" aria-label="横轴为当前查几格，纵轴为再查一格增加的百分点"></div>
    </div>
    <div class="decision-result">
      <div aria-live="polite"><b id="gain-pair"></b><p id="gain-reason"></p></div>
      <button id="gain-next">多查一格 →</button>
    </div>`;
  $("challenge").after(observe);
  const chooseN = n => {
    if (phase !== "result" || n > math.size || +budget.value === n) return;
    budget.value = n;
    handleParameterChange();
  };
  $("gain-next").onclick = () => chooseN(+budget.value + 1);
  const marks = Array.from({length:math.size+1}, (_,m) => {
    const b = document.createElement("button");
    b.innerHTML = `<i></i><span>${m}</span>`;
    b.onclick = () => chooseN(m);
    $("gains").append(b);
    return b;
  });
  const points = d => d > 0 && d < .01 ? "不足 0.01" : String(+d.toFixed(2));
  window.updateDecision = (k, n, target) => {
    setK(k);
    setN(n);
    context.textContent = "命中概率 · 虚线为目标 " + target + "%。点柱子改格数。";
    // P(前 m 格全漏且下一格命中)，零概率的条件分支无需再计算。
    const gains = math.cells.map(m => {
      const {missed,total} = math.probability(k, m);
      return missed ? 100 * missed * k / (total * (math.size - m)) : 0;
    });
    const ceiling = [10,20,25,50,75,100].find(x => x >= gains[0]);
    $("gain-limit").textContent = ceiling;
    marks.forEach((b,m) => {
      const done = m === math.size;
      b.setAttribute("aria-pressed", m === n);
      b.firstElementChild.style.height = (done ? 0 : 100 * gains[m] / ceiling) + "%";
      b.title = `查 ${m} 格，` + (done ? "已查完" : `再查一格增加 ${points(gains[m])} 个百分点`);
      b.setAttribute("aria-label", b.title);
    });
    const now = math.probability(k,n);
    const done = n === math.size;
    const next = done ? null : math.probability(k,n+1);
    $("gain-next").disabled = done;
    $("gain-next").textContent = done ? "已查完" : "多查一格 →";
    $("gain-value").textContent = done ? "没有下一格" : points(gains[n]) + " 个百分点";
    $("gain-pair").textContent = `查 ${n} 格 · ${asPercent(now.chance)}` +
      (done ? "" : `　→　查 ${n+1} 格 · ${asPercent(next.chance)}`);
    $("gain-reason").textContent = done ? "16 格都已检查。向左拖动滑块，比较少查一格的结果。"
      : !k ? "苗床中没有病株，查再多格也无法命中。"
      : !now.missed ? "当前已必然命中，多查一格不会再提高命中概率。"
      : !n ? `第一格就查中的概率是 ${k}/16。`
      : `增量来自前 ${n} 格全漏、第 ${n+1} 格命中的情形。用全漏概率乘以 ${k}/${math.size-n}。`;
  };
  if (phase === "result") window.updateDecision(+abnormal.value,+budget.value,target);
})();

resetExperiment();
