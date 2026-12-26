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
const sampleOrder = [2, 3, 6, 7, 8, 9, 12, 13, 0, 1, 4, 5, 10, 11, 14, 15];
const countFormat = new Intl.NumberFormat("zh-CN");
let phase = "guess";
let firstRoundComplete = false;

function addAxis(value) {
  const axis = document.createElement("span");
  axis.className = "axis";
  axis.textContent = value;
  axis.setAttribute("aria-hidden", "true");
  board.append(axis);
}

addAxis("");
for (let column = 1; column <= 4; column++) addAxis(column);
for (const index of math.cells) {
  if (index % 4 === 0) addAxis("ABCD"[index / 4]);
  const tile = document.createElement("div");
  tile.className = "cell";
  tile.setAttribute("role", "img");
  const coordinate = math.coord(index);
  tile.innerHTML = '<span class="coord" aria-hidden="true">' + coordinate +
    '</span><span class="leaf" aria-hidden="true"></span><span class="pin" aria-hidden="true" hidden></span>';
  board.append(tile);
  cells.push({ tile, coordinate, pin: tile.querySelector(".pin") });
}

function labelTile(cell, status) {
  const pinLabel = cell.pin.hidden ? "" : "，第 " + cell.pin.textContent + " 格";
  cell.tile.setAttribute("aria-label", cell.coordinate + "，" + status + pinLabel);
}

function setPhase(next) {
  phase = next;
  $("guess-start").disabled = next === "draw";
  $("restart").disabled = next === "draw";
  document.querySelector(".experiment").dataset.phase = next;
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
  }
}

function getCase() {
  const sickCount = Number(abnormal.value);
  const checks = Number(budget.value);
  return { sickCount, checks, diseased: new Set(sampleOrder.slice(0, sickCount)) };
}

function updatePrediction() {
  $("draw").disabled = !selectedPrediction();
  $("message").textContent = "已记录你的判断。开始后会逐格显示查找顺序。";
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
  factor.textContent = text;
  expression.append(factor);
}

function showCurve(abnormalCount, inspections, value) {
  const chart = $("chart");
  const bars = [];
  for (let n = 0; n <= math.size; n++) {
    const bar = document.createElement("div");
    bar.className = "bar";
    bar.classList.toggle("current", n === inspections);
    bar.style.height = (math.probability(abnormalCount, n).chance * 100) + "%";
    bars.push(bar);
  }
  chart.replaceChildren(...bars);
  chart.setAttribute("aria-label", "病株固定为 " + abnormalCount + " 格，查 0 至 16 格的理论命中率。当前查 " + inspections + " 格，命中率 " + value + "。");
  $("curve-context").textContent = "固定 " + abnormalCount + " 格病株 · 深色柱为当前查的格数";
  $("curve").hidden = false;
}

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
  $("message").textContent = "理论命中率 = 1 − 全漏概率";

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
  $("combination").textContent = "1 − C(" + normal + "," + checks + ") / C(" + math.size + "," + checks + ") = 1 − " + countFormat.format(exact.missed) + "/" + countFormat.format(exact.total);
  $("calculation").hidden = false;
  $("formula").hidden = false;
  showCurve(sickCount, checks, value);
}

function handleParameterChange() {
  if (!firstRoundComplete || phase === "draw") return;
  const { sickCount, checks, diseased } = getCase();
  clearMarkers();
  $("simulation-result").textContent = "";
  $("simulation-result").hidden = true;
  $("first-explanation").hidden = true;
  showBed(diseased);
  $("bed-status").textContent = "探索模式 · 深红格为病株";
  updateInputs(false);
  renderTheory(sickCount, checks);
}

function finishRound(sickCount, checks, sampled, diseased, prediction) {
  setPhase("result");
  showBed(diseased);
  $("bed-status").textContent = "已揭晓 · 深红格为病株，黄标为查找顺序";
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
    $("message").textContent = feedback.textContent + "。查 4 格，也可能一格都没查中。";
    $("first-explanation").hidden = false;
    $("simulate").hidden = false;
    $("restart").hidden = false;
    $("setting-title").textContent = "探索设置";
  }
  updateInputs(false);
  $("simulate").disabled = false;
  $("draw").disabled = false;
  $("draw").textContent = "再查一轮";
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function runRound() {
  const prediction = selectedPrediction()?.value;
  if (phase === "draw" || (!firstRoundComplete && !prediction)) return;
  const { sickCount, checks, diseased } = getCase();
  const normal = math.size - sickCount;
  const sampled = math.sample(checks);
  const factors = firstRoundComplete ? [] : missFactors(sickCount, checks);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const interval = reducedMotion ? 130 : checks <= 6 ? 690 : 340;

  setPhase("draw");
  clearMarkers();
  showBed(firstRoundComplete ? diseased : null);
  updateInputs(true);
  $("draw").disabled = true;
  $("simulate").disabled = true;
  $("draw").textContent = "正在逐格查";
  $("bed-status").textContent = firstRoundComplete ? "逐格落标，黄标为查找顺序" : "逐格落标，查完再揭晓病株";
  if (!firstRoundComplete) {
    $("prediction").hidden = true;
    $("calculation").hidden = false;
    $("path-expression").replaceChildren();
    $("message").textContent = "每一格都从尚未查过的位置中等可能选出。";
    $("path-explanation").textContent = "假如前面都没查中，正常格和未查格各减 1。";
  }
  if (matchMedia("(max-width: 740px)").matches) board.scrollIntoView({ block: "start" });

  if (!firstRoundComplete && checks === 0) pushFactor("1");
  for (const [turn, point] of sampled.entries()) {
    await pause(interval);
    markPoint(point, turn + 1, firstRoundComplete ? diseased : null);
    if (turn < factors.length) {
      pushFactor(factors[turn], true);
      $("path-explanation").textContent = turn === normal
        ? "正常格已用尽，出现零因子，全部没查中已不可能。"
        : "查第 " + (turn + 1) + " 格前，若前面都未查中，还剩 " + (normal - turn) +
          " 格正常、" + (math.size - turn) + " 格未查。";
    }
  }
  await pause(reducedMotion ? 30 : 490);
  finishRound(sickCount, checks, sampled, diseased, prediction);
}

function simulateRounds() {
  if (!firstRoundComplete || phase === "draw") return;
  const { sickCount, checks, diseased } = getCase();
  const rounds = 200;
  let hits = 0;
  for (let round = 0; round < rounds; round++) {
    const sample = math.sample(checks);
    if (sample.some(index => diseased.has(index))) hits++;
  }
  const theoretical = asPercent(math.probability(sickCount, checks).chance);
  const result = $("simulation-result");
  result.textContent = "模拟频率 " + asPercent(hits / rounds) + "（" + hits + "/" + rounds + " 轮） · 理论 " + theoretical;
  result.hidden = false;
}

function resetExperiment() {
  firstRoundComplete = false;
  setPhase("guess");
  abnormal.value = "4";
  budget.value = "4";
  updateInputs(true);
  for (const input of guessInputs) input.checked = false;
  clearMarkers();
  showBed(null);
  for (const id of ["calculation", "curve", "first-explanation", "formula", "restart", "simulate", "simulation-result", "value"]) {
    $(id).hidden = true;
  }
  for (const id of ["chart", "combination", "curve-context", "guess-result", "path-explanation", "path-expression", "round-feedback", "simulation-result", "value"]) {
    $(id).replaceChildren();
  }
  $("chart").removeAttribute("aria-label");
  $("guess-result").removeAttribute("data-correct");
  $("formula").open = false;
  $("prediction").hidden = false;
  $("bed-status").textContent = "病株位置已盖住";
  $("setting-title").textContent = "本轮巡检";
  $("message").textContent = "首轮固定 4 格病株，查 4 格。先在苗床下方作答。";
  $("draw").textContent = "开始查";
  $("draw").disabled = true;
  $("simulate").disabled = true;
}

function restartExperiment() {
  if (phase === "draw") return;
  resetExperiment();
  guessInputs[0].focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

for (const input of guessInputs) input.addEventListener("change", updatePrediction);
abnormal.addEventListener("input", handleParameterChange);
budget.addEventListener("input", handleParameterChange);
$("draw").addEventListener("click", runRound);
$("simulate").addEventListener("click", simulateRounds);
$("restart").addEventListener("click", restartExperiment);
$("guess-start").addEventListener("click", restartExperiment);
resetExperiment();
