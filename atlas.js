/* AI 辅助 · OpenAI Codex。点阵中的每一点都指向一组实际坐标。 */
"use strict";
function createAtlas(math, percent) {
  const el = id => document.getElementById(id);
  const canvas = el("mosaic");
  const ctx = canvas.getContext("2d");
  const number = value => value.toLocaleString("zh-CN");
  const colors = ["#809f91","#b7e59a","#ffbf68"];
  let census, trials, current, config, lastRound;
  let selected = 0, combined = false, animation = 0, cols, rows;

  // 样本用 16 位的选择掩码表示。只生成严格递增的格号，顺序不同不重复计数。
  function encode(points) {
    return points.reduce((mask,i) => mask | (1 << i),0);
  }
  function enumerate(n) {
    const groups = [];
    function visit(start, left, mask) {
      if (left===0) { groups.push(mask); return; }
      for (let i=start;i<=16-left;i++) visit(i+1,left-1,mask|(1<<i));
    }
    visit(0,n,0);
    return groups;
  }

  function indexGroups(masks, chronological) {
    const diseased = encode([...config.diseased]);
    const buckets = Array.from({length:Math.min(config.sickCount, config.checks)+1},()=>[]);
    let stamps = 0;
    const samples = masks.map((mask,i) => {
      let hit = mask & diseased, count = 0;
      while (hit) { count++; hit &= hit-1; }
      stamps += count;
      const sample = {mask, count, i};
      buckets[count].push(sample);
      return sample;
    });
    const list = chronological ? samples : buckets.flat();
    list.forEach((sample,j) => sample.index=j);
    const total = list.length;
    return {list,buckets,total,stamps,hit:total-buckets[0].length,chronological};
  }
  function clear() {
    cancelAnimationFrame(animation);
    census = current = config = trials = lastRound = null;
    selected = 0;
    combined = false;
    el("trials").hidden = el("find-round").hidden = true;
    el("buckets").replaceChildren();
    ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  function load(next) {
    clear();
    config=next;
    census=indexGroups(enumerate(config.checks),false);
    present(census);
  }
  function track(points) {
    lastRound = encode(points);
    el("find-round").hidden = current!==census;
  }
  function storeTrials(records) {
    trials=indexGroups(records.map(encode),true);
    el("trials").hidden=false;
    if (current!==census) present(trials);
  }
  function present(data) {
    if (!data || data===current) return;
    cancelAnimationFrame(animation);
    current=data;
    const {buckets,chronological,total,hit,stamps} = current;
    const multi = hit-(buckets[1]?.length || 0);
    combined = stamps===hit;
    el("universe").setAttribute("aria-pressed",!chronological);
    el("trials").setAttribute("aria-pressed",chronological);
    el("find-round").hidden=chronological || lastRound===null;
    el("scope").textContent="计数实验　 /　" + config.sickCount + " 格病株 · 查 " + config.checks + " 格";
    el("atlas-title").textContent = multi ? "一轮查中多株，算几次？" : "这一轮，会重复计数吗？";
    el("howmany").textContent = chronological ? "每点一轮，按模拟顺序排列" : number(total)+" 种抽法 · 每点一组，点击查看";
    el("miss-count").textContent="全漏 " + number(total-hit);
    el("hit-count").textContent="中一格 " + number(hit-multi);
    el("multi-count").textContent="中多格 " + number(multi);
    el("group-range").max=total;
    el("group-range").disabled=total===1;
    const buttons = [];
    buckets.forEach((bucket,count) => {
      if (!bucket.length) return;
      const button=document.createElement("button");
      button.dataset.hits=count;
      button.innerHTML="<span>"+(count ? "中 "+count+" 格" : "全漏")+"</span><b>"+number(bucket.length)+"</b>";
      button.title="查看其中一组";
      button.onclick = () => {
        const sample=current.list[selected];
        const next = sample.count===count ? (bucket.indexOf(sample)+1)%bucket.length : 0;
        select(bucket[next].index);
      };
      buttons.push(button);
    });
    el("buckets").replaceChildren(...buttons);
    // 默认呈现一组恰好两株的例子。真实模拟保留原编号，不按命中数排序。
    selected = chronological ? 0 : (buckets.find((b,r)=>r>1 && b.length)?.[0]?.index ?? 0);
    layout();
    updateLedger();
    select(selected);
  }
  function layout() {
    if (!current) return;
    const total=current.total;
    const narrow=innerWidth<=800;
    cols = Math.min(total,Math.ceil(Math.sqrt(total * (narrow ? 2.15 : 3.6))));
    rows = Math.ceil(total/cols);
    const stride=Math.min(90,Math.max(7,Math.ceil(1300/cols)));
    canvas.width=cols*stride;
    canvas.height=rows*stride;
    canvas.style.width="min(100%, "+(cols*32)+"px)";
    paint();
  }

  // 位置始终对应同一组。合并时，金色点逐列变绿，多余的计数向格心收拢。
  function paint(progress=combined?1:0) {
    if (!current) return;
    const d=canvas.width/cols;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const paths=colors.map(()=>new Path2D());
    const echoes=new Path2D();
    let remaining=0;
    for (let i=0;i<current.total;i++) {
      const {count}=current.list[i];
      const x=(i%cols+.5)*d, y=(Math.floor(i/cols)+.5)*d;
      const t=Math.min(1,Math.max(0,(progress*1.35-x/canvas.width)/.35));
      const multi=count>=2 && t<.99;
      const path=paths[count===0?0:multi?2:1];
      const r=d*(multi ? .38 : .32);
      path.moveTo(x+r,y);
      path.arc(x,y,r,0,Math.PI*2);
      if (multi) {
        remaining+=count-1;
        if (t>0) {
          const rise=1.2*(1-t)*d;
          echoes.moveTo(x+rise+.18*d,y-rise);
          echoes.arc(x+rise,y-rise,.18*d,0,Math.PI*2);
        }
      }
    }
    paths.forEach((path,i)=>{ctx.fillStyle=colors[i];ctx.fill(path);});
    ctx.fillStyle="#fff1ad";
    ctx.fill(echoes);
    const x=(selected%cols+.5)*d,y=(Math.floor(selected/cols)+.5)*d;
    const r=Math.max(d*.55,canvas.width*.012);
    ctx.strokeStyle="#143a31";
    ctx.lineWidth=r*.56;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle="#fff";
    ctx.lineWidth=r*.24;ctx.stroke();
    if (progress>0 && progress<1) el("changing-total").textContent=number(current.hit+remaining);
  }
  function updateLedger() {
    const {total,hit,stamps,chronological,buckets}=current;
    const repeated=stamps-hit;
    const unit=chronological?"轮":"组";
    const tag=chronological?"模拟频率":"理论概率";
    el("atlas").classList.toggle("merged",combined);
    el("merge").disabled=false;
    el("merge").hidden=!repeated;
    el("merge").textContent=combined?"还原按株计数":"合并重复计数";
    el("tally-label").textContent=combined?"按"+unit+"计 · 每"+unit+"最多记一次":"按株计 · 每查中一株记一次";
    const amount = combined ? hit : stamps;
    const ratio = hit/total;
    const mark = (1000*hit)%total===0 ? " = " : " ≈ ";
    const value = percent(ratio);
    const avg = stamps / total;
    const suffix = combined ? tag + (/[<>]/.test(value) ? " " : mark)+value : "平均每"+unit+"查中 "+(Number(avg.toFixed(4))===avg ? avg : "约 "+Number(avg.toFixed(4)))+" 格";
    el("tally-text").innerHTML='<strong id="changing-total">'+number(amount)+'</strong> / '+number(total)+'<span>'+suffix+'</span>';
    el("identity").textContent=!repeated ? "没有一"+unit+"查中多株，两种计法的结果相同。"
      : combined ? "去掉 "+number(repeated)+" 次重复计数。用补事件复核，"+number(total)+" − "+number(total-hit)+" = "+number(hit)+" "+unit+"。"
      : (chronological?"同一轮":"同一组")+"若查中两株，就记了两次。试着合并重复计数。";
    const detail=el("duplicate-math");
    detail.hidden = !combined || !repeated;
    detail.textContent = "";
    if (!detail.hidden) {
      const terms=buckets.slice(2).map((b,j)=>b.length ? number(b.length)+" × "+(j+1) : "").filter(Boolean);
      detail.textContent = "每"+unit+"多算的次数 = 命中格数 − 1（仅算命中"+unit+"）。共多算 "+
        terms.join(" + ")+" = "+number(repeated)+" 次。";
    }
    if (combined && repeated && !chronological && stamps===total) {
      el("identity").textContent += " 两个 "+number(repeated)+" 恰好相同，因为平均每组命中 1 格。";
    }
    const one=buckets[1]?.length||0;
    el("hit-count").textContent=combined?"至少中一格 "+number(hit):"中一格 "+number(one);
    el("multi-count").hidden=combined;
  }
  function select(i) {
    if (!current || i<0 || i>=current.total) return;
    selected=i;
    const {mask,count}=current.list[i];
    const {total,chronological}=current;
    const unit=chronological?"轮":"组";
    const points=math.cells.filter(p=>mask & (1<<p));
    const names=points.map(math.coord).join("、")||"未抽取";
    const found=points.filter(p=>config.diseased.has(p));
    el("group-id").textContent="第 "+number(i+1)+" "+unit+" / "+number(total);
    el("group-range").value=i+1;
    el("prev-group").disabled=i===0;
    el("next-group").disabled=i===total-1;
    el("mosaic").setAttribute("aria-label",el("howmany").textContent+"。"+el("group-id").textContent+"，"+names);
    el("mini").innerHTML=math.cells.map(p=>{
      const sick=config.diseased.has(p);
      const chosen=Boolean(mask & (1<<p));
      return '<span class="'+(chosen?"chosen ":"")+(sick?"sick":"")+'">'+math.coord(p)+'</span>';
    }).join("");
    el("mini").setAttribute("aria-label","选中 "+names+"。查中 "+count+" 格");
    el("picked").textContent="查中 "+count+" 格";
    el("picked-label").textContent=found.length ? found.map(math.coord).join("、") : "没有查中病株";
    el("round-tally").textContent=combined ? "按"+unit+"记 "+Math.min(count,1)+" 次" : "按株记 "+count+" 次";
    el("stamps").innerHTML=found.map((_,j)=>'<i style="--x:'+(-21*(j%4))+'px;--y:'+(-21*Math.floor(j/4))+'px"></i>').join("");
    for (const btn of el("buckets").children) btn.setAttribute("aria-pressed",Number(btn.dataset.hits)===count);
    paint();
  }
  el("merge").onclick = () => {
    if (!current) return;
    cancelAnimationFrame(animation);
    combined=!combined;
    updateLedger();

    const count=current.list[selected].count;
    el("round-tally").textContent=combined ? "按"+(current.chronological?"轮":"组")+"记 "+Math.min(count,1)+" 次" : "按株记 "+count+" 次";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {paint();return;}
    const start=performance.now();
    el("merge").disabled=true;
    el("tally-text").querySelector("span").textContent = combined ? "正在合并…" : "正在还原…";
    const step = time => {
      const t=Math.min(1,Math.max(0,(time-start)/880));
      paint(combined?t:1-t);
      if (t<1) animation=requestAnimationFrame(step);
      else {
        el("merge").disabled=false;
        updateLedger();
      }
    };
    animation=requestAnimationFrame(step);
  };
  el("prev-group").onclick=()=>select(selected-1);
  el("next-group").onclick=()=>select(selected+1);
  el("group-range").oninput=e=>select(Number(e.target.value)-1);
  el("find-round").onclick=()=>select(census.list.findIndex(group=>group.mask===lastRound));
  el("universe").onclick=()=>present(census);
  el("trials").onclick=()=>present(trials);
  canvas.onclick=e=>{
    const rect=canvas.getBoundingClientRect();
    const col=Math.floor((e.clientX-rect.left)*cols/rect.width);
    const row=Math.floor((e.clientY-rect.top)*rows/rect.height);
    if (col>=0 && col<cols) select(row*cols+col);
  };
  window.addEventListener("resize",()=>{if (current && canvas.clientWidth) layout();});
  return {load,track,storeTrials,clear,showAll:()=>present(census),showTrials:()=>present(trials)};
}
