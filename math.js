/* 由 OpenAI Codex（ChatGPT）生成。纯计算函数，无运行依赖。 */
(function initialize(root) {
  "use strict";
  const size = 16;
  const cells = Object.freeze(Array.from({ length: size }, (_, i) => i));
  const fixed = Object.freeze([5, 7, 13, 15]);
  const coord = i => "ABCD"[Math.floor(i / 4)] + (i % 4 + 1);

  function choose(m, n) {
    if (n < 0 || n > m) return 0;
    const steps = Math.min(n, m - n);
    let value = 1;
    for (let i = 1; i <= steps; i++) value = (value * (m - i + 1)) / i;
    return value;
  }

  function probability(abnormal, budget) {
    const total = choose(size, budget);
    const missed = choose(size - abnormal, budget);
    return { total, missed, chance: (total - missed) / total };
  }

  function sample(budget, random = Math.random) {
    const pool = cells.slice();
    for (let i = 0; i < budget; i++) {
      const j = i + Math.floor(random() * (size - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, budget);
  }

  function coverage(maps, points) {
    const selected = new Set(points);
    return maps.filter(map => map.some(cell => selected.has(cell))).length;
  }

  function maps(shape) {
    if (shape === "square") {
      return Array.from({ length: 9 }, (_, i) => {
        const top = Math.floor(i / 3) * 4 + i % 3;
        return [top, top + 1, top + 4, top + 5];
      });
    }
    if (shape === "row") return [0, 4, 8, 12].map(i => cells.slice(i, i + 4));
    const result = [];
    for (let a = 0; a < size; a++) {
      for (let b = a + 1; b < size; b++) {
        for (let c = b + 1; c < size; c++) {
          for (let d = c + 1; d < size; d++) result.push([a, b, c, d]);
        }
      }
    }
    return result;
  }

  const api = { size, cells, fixed, coord, choose, probability, sample, coverage, maps };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NurseryMath = api;
})(globalThis);