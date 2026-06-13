/* ============================================================= DATA + HELPERS */
const DATA = window.F1_DATA;
const SEASONS = DATA.seasons.sort((a,b)=>a.year-b.year);
const ERAS = DATA.eras;
const byYear = Object.fromEntries(SEASONS.map(s=>[s.year,s]));

const TEAM_COLORS = {
 'Ferrari':'#DC0000','Mercedes':'#00D2BE','McLaren':'#FF8000','Red Bull':'#3671C6',
 'Williams':'#1f6fe5','Lotus':'#E7C14B','Brabham':'#2e8b57','Renault':'#FFE400',
 'Benetton':'#2bb673','Brawn':'#B6FF3B','BRM':'#2e7d4f','Cooper':'#4caf72',
 'Tyrrell':'#2f6fd0','Matra':'#2b5fc7','Maserati':'#2f6fd0','Alfa Romeo':'#a31212',
 'Vanwall':'#1f8a4c'
};
function teamColor(name){
  if(!name) return '#888';
  for(const k in TEAM_COLORS){ if(name.indexOf(k)>-1) return TEAM_COLORS[k]; }
  return '#7a7a8c';
}
const NAT_COLOR={'United Kingdom':'#1f6fe5','Germany':'#c8a200','Brazil':'#27d07a','Argentina':'#4aa6e0',
 'France':'#3b6fd6','Finland':'#19a0d8','Austria':'#e10600','Australia':'#d39a00','Italy':'#2bb673',
 'United States':'#3b54d6','Netherlands':'#ff8000','Spain':'#d3b000','Canada':'#d12a2a',
 'New Zealand':'#888','South Africa':'#27a85a'};
function natColor(n){return NAT_COLOR[n]||'#7a7a8c';}

/* aggregations */
function tally(arr){const m={};arr.forEach(k=>{if(k)m[k]=(m[k]||0)+1});return m;}
const driverTitles = tally(SEASONS.map(s=>s.champion));
const teamDriverTitles = tally(SEASONS.map(s=>s.constructor));
const constructorCup = tally(SEASONS.map(s=>s.constructorsChampion));
const natTitles = tally(SEASONS.map(s=>s.nationality));
const totalRaces = SEASONS.reduce((a,s)=>a+s.races,0);
function sortObj(o){return Object.entries(o).sort((a,b)=>b[1]-a[1]);}

/* ---- derived records ---- */
function titleStreaks(){
  const out=[]; let cur=null;
  SEASONS.forEach(s=>{
    if(cur&&cur.driver===s.champion){cur.end=s.year;cur.len++;}
    else{cur={driver:s.champion,start:s.year,end:s.year,len:1};out.push(cur);}
  });
  return out.sort((a,b)=>b.len-a.len||a.start-b.start);
}
function firstByNation(){
  const seen={},rows=[];
  SEASONS.forEach(s=>{if(!seen[s.nationality]){seen[s.nationality]=1;rows.push({year:s.year,nat:s.nationality,who:s.champion});}});
  return rows;
}
/* Verified milestone facts (researched): youngest & oldest champions */
const MILESTONES={youngest:{who:'Sebastian Vettel',year:2010,age:'23y 134d'},oldest:{who:'Juan Manuel Fangio',year:1957,age:'46y 41d'}};

const tip = document.getElementById('tooltip');
function showTip(html,x,y){tip.innerHTML=html;tip.style.opacity=1;tip.style.left=Math.min(x+14,innerWidth-250)+'px';tip.style.top=Math.max(10,Math.min(y-10,innerHeight-80))+'px';}
function hideTip(){tip.style.opacity=0;}
function esc(s){return (s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

/* ============================================================= CHART BUILDERS */
function hBar(rows,opts){
  opts=opts||{};
  const max = opts.max || Math.max.apply(null,rows.map(r=>r.value));
  let h='<div class="bars">';
  rows.forEach(r=>{
    const w=(r.value/max*100).toFixed(1);
    const lbl = r.href? '<a href="'+r.href+'">'+esc(r.label)+'</a>':esc(r.label);
    h+='<div class="bar-row"><div class="bl" title="'+esc(r.label)+'">'+lbl+(r.sub?' <small>'+esc(r.sub)+'</small>':'')+'</div>'
      +'<div class="bar-track"><div class="bar-fill" data-w="'+w+'" style="background:linear-gradient(90deg,'+(r.color||'var(--red)')+','+(r.color||'var(--red-2)')+')"></div></div>'
      +'<div class="bar-val">'+r.value+'</div></div>';
  });
  return h+'</div>';
}
function animateBars(scope){
  scope.querySelectorAll('.bar-fill').forEach((el,i)=>{
    setTimeout(()=>{el.style.width=el.dataset.w+'%';}, 60+i*40);
  });
}
function lineChart(series,opts){
  opts=opts||{};
  const W=opts.w||720,H=opts.h||280, pad={l:40,r:16,t:18,b:30};
  const xs=series.map(d=>d.x), ys=series.map(d=>d.y);
  const xmin=Math.min.apply(null,xs),xmax=Math.max.apply(null,xs);
  const ymax=opts.ymax||Math.max.apply(null,ys)*1.08, ymin=opts.ymin||0;
  const xrange=xmax-xmin||1, yrange=ymax-ymin||1;
  const px=x=>pad.l+(x-xmin)/xrange*(W-pad.l-pad.r);
  const py=y=>H-pad.b-(y-ymin)/yrange*(H-pad.t-pad.b);
  let grid='',ax='';
  const ticks=opts.yticks||4;
  for(let i=0;i<=ticks;i++){const v=ymin+(ymax-ymin)*i/ticks;const yy=py(v);
    grid+='<line class="grid-l" x1="'+pad.l+'" y1="'+yy+'" x2="'+(W-pad.r)+'" y2="'+yy+'"/>';
    ax+='<text class="axis-t" x="'+(pad.l-6)+'" y="'+(yy+3)+'" text-anchor="end">'+(opts.fmt?opts.fmt(v):Math.round(v))+'</text>';}
  const xt=opts.xticks||[1950,1965,1980,1995,2010,2025];
  xt.forEach(x=>{ax+='<text class="axis-t" x="'+px(x)+'" y="'+(H-8)+'" text-anchor="middle">'+x+'</text>';});
  const ptsArr=series.map(d=>px(d.x).toFixed(1)+','+py(d.y).toFixed(1));
  const line=ptsArr.join(' ');
  const area=pad.l+','+(H-pad.b)+' '+line+' '+px(xmax)+','+(H-pad.b);
  let len=0;for(let i=1;i<series.length;i++){len+=Math.hypot(px(series[i].x)-px(series[i-1].x),py(series[i].y)-py(series[i-1].y));}
  const col=opts.color||'var(--red)';
  let dots=series.map((d,i)=>'<circle class="dot" cx="'+px(d.x)+'" cy="'+py(d.y)+'" r="3" data-i="'+i+'"/>').join('');
  const id='lc'+Math.random().toString(36).slice(2,7);
  return '<svg class="chart-svg" id="'+id+'" viewBox="0 0 '+W+' '+H+'" style="--len:'+len.toFixed(0)+'">'
    +'<defs><linearGradient id="g'+id+'" x1="0" x2="0" y1="0" y2="1">'
    +'<stop offset="0" stop-color="'+col+'"/><stop offset="1" stop-color="'+col+'" stop-opacity="0"/></linearGradient></defs>'
    +grid+ax
    +'<polygon class="area" points="'+area+'" fill="url(#g'+id+')"/>'
    +'<polyline class="ln" points="'+line+'" style="stroke:'+col+'"/>'
    +dots
    +'<circle class="hov-dot" r="4.5" cx="-99" cy="-99" style="opacity:0"/>'
    +'</svg>';
}
function wireLine(svg,series,opts){
  const dots=[].slice.call(svg.querySelectorAll('.dot'));
  const hov=svg.querySelector('.hov-dot');
  svg.addEventListener('mousemove',e=>{
    const vb=svg.viewBox.baseVal;const r=svg.getBoundingClientRect();
    const mx=(e.clientX-r.left)/r.width*vb.width;
    let best=null,bd=1e9;
    dots.forEach(d=>{const cx=+d.getAttribute('cx');const dd=Math.abs(cx-mx);if(dd<bd){bd=dd;best=d;}});
    if(best){const i=+best.dataset.i;const d=series[i];
      hov.setAttribute('cx',best.getAttribute('cx'));hov.setAttribute('cy',best.getAttribute('cy'));hov.style.opacity=1;
      showTip(opts.tip(d),e.clientX,e.clientY);}
  });
  svg.addEventListener('mouseleave',()=>{hov.style.opacity=0;hideTip();});
}

/* IntersectionObserver to trigger animations */
const io=new IntersectionObserver(es=>{
  es.forEach(en=>{ if(en.isIntersecting){
    const el=en.target;
    if(el.classList.contains('chart-svg'))el.classList.add('draw');
    if(el.dataset.bars!==undefined)animateBars(el);
    if(el.dataset.count!==undefined)countUp(el);
    io.unobserve(el);
  }});
},{threshold:.2});
function observe(scope){scope.querySelectorAll('.chart-svg,[data-bars],[data-count]').forEach(e=>io.observe(e));}
function countUp(el){const t=+el.dataset.count;let c=0;const step=Math.max(1,Math.ceil(t/45));
  const iv=setInterval(()=>{c+=step;if(c>=t){c=t;clearInterval(iv);}el.textContent=c.toLocaleString();},22);}

/* ============================================================= PAGES */
const app=document.getElementById('app');
function setActive(r){document.querySelectorAll('.nav-links a').forEach(a=>a.classList.toggle('active',a.dataset.r===r));}
function render(html,active){
  const old=app.querySelector('.page');
  const go=()=>{
    hideTip();
    app.innerHTML='<div class="page">'+html+'</div>';
    const pg=app.querySelector('.page');
    requestAnimationFrame(()=>requestAnimationFrame(()=>pg.classList.add('in')));
    setActive(active);
    afterRender(pg);
    wirePage();
    window.scrollTo(0,0);
  };
  if(old){old.classList.remove('in');setTimeout(go,140);}else go();
}
function afterRender(pg){
  observe(pg);
  pg.querySelectorAll('[data-line]').forEach(el=>{
    const cfg=lineRegistry[el.dataset.line]; if(cfg){const svg=el.querySelector('.chart-svg'); if(svg) wireLine(svg,cfg.series,cfg.opts);}
  });
}
let lineRegistry={};

/* ---------- HUB ---------- */
function pageHub(){
  lineRegistry={};
  const rseries=SEASONS.map(s=>({x:s.year,y:s.races}));
  lineRegistry.races={series:rseries,opts:{tip:d=>'<span class="tt-y">'+d.x+'</span><br>'+d.y+' championship races'}};
  const racesSvg=lineChart(rseries,{w:760,h:260,color:'#3671C6',ymax:26,yticks:4});
  const dseries=SEASONS.map(s=>({x:s.year,y:+(s.championWins/s.races*100).toFixed(1),wins:s.championWins,races:s.races,who:s.champion}));
  lineRegistry.dom={series:dseries,opts:{tip:d=>'<span class="tt-y">'+d.x+'</span> · '+esc(d.who)+'<br><b>'+d.wins+'/'+d.races+'</b> wins · '+d.y+'% of season'}};
  const domSvg=lineChart(dseries,{w:760,h:260,color:'#e10600',ymax:90,yticks:3,fmt:v=>Math.round(v)+'%'});

  const dtRows=sortObj(driverTitles).slice(0,12).map(([k,v])=>({label:k,value:v,href:'#/season/'+SEASONS.filter(s=>s.champion===k).slice(-1)[0].year,color: v>=5?'#e7c14b': v>=3?'#e10600':'#b0142d'}));
  const cupRows=sortObj(constructorCup).slice(0,12).map(([k,v])=>({label:k,value:v,color:teamColor(k)}));
  const drvTeamRows=sortObj(teamDriverTitles).slice(0,12).map(([k,v])=>({label:k,value:v,color:teamColor(k)}));
  const natRows=sortObj(natTitles).map(([k,v])=>({label:k,value:v,color:natColor(k)}));

  let tl='';
  SEASONS.forEach((s,i)=>{tl+='<a class="tl-cell" href="#/season/'+s.year+'" style="background:'+teamColor(s.constructor)+';animation-delay:'+(i*8)+'ms" data-yr="'+s.year+'" data-ch="'+esc(s.champion)+'" data-te="'+esc(s.constructor)+'"></a>';});

  return ''
  +'<div class="hero wrap">'
  +'<div class="eyebrow">Championship History · Volumes 01–76</div>'
  +'<h1>Seventy-Six Seasons<br>of <span class="o">Formula One</span></h1>'
  +'<p class="lead">Every World Championship from the inaugural 1950 grid at Silverstone to the V6-hybrid finale in 2025 — champions, constructors, race-by-race drama and the data behind the dominance.</p>'
  +'<div class="flag-strip"></div>'
  +'<div class="stat-row">'
    +'<div class="stat"><div class="num" data-count="76">0</div><div class="lab">Seasons archived</div></div>'
    +'<div class="stat"><div class="num" data-count="'+Object.keys(driverTitles).length+'">0</div><div class="lab">World Champions</div></div>'
    +'<div class="stat"><div class="num" data-count="'+totalRaces+'">0</div><div class="lab">Championship races</div></div>'
    +'<div class="stat"><div class="num" data-count="'+Object.keys(constructorCup).length+'">0</div><div class="lab">Constructors\' Cup winners</div></div>'
  +'</div></div>'
  +'<section class="wrap">'
  +'<div class="sec-head"><h2>The <span class="ac">Champions\'</span> Wall</h2><span class="hint">Click any year · coloured by champion\'s constructor</span></div>'
  +'<div class="timeline" id="tl">'+tl+'</div>'
  +'<div class="legend" id="tl-legend"></div></section>'
  +'<section class="wrap">'
  +'<div class="sec-head"><h2>Title <span class="ac">Leaderboards</span></h2><span class="hint">Most successful drivers, teams & nations</span></div>'
  +'<div class="grid cards-2">'
    +'<div class="card"><h3>Drivers\' Titles</h3><div class="sub">Most World Drivers\' Championships</div><div data-bars>'+hBar(dtRows)+'</div></div>'
    +'<div class="card"><h3>Constructors\' Cup</h3><div class="sub">Most Constructors\' Championships (since 1958)</div><div data-bars>'+hBar(cupRows)+'</div></div>'
  +'</div>'
  +'<div class="grid cards-2" style="margin-top:18px">'
    +'<div class="card"><h3>Drivers\' Titles by Marque</h3><div class="sub">Which car carried the champion</div><div data-bars>'+hBar(drvTeamRows)+'</div></div>'
    +'<div class="card"><h3>Titles by Nationality</h3><div class="sub">Champion\'s home nation</div><div data-bars>'+hBar(natRows)+'</div></div>'
  +'</div></section>'
  +'<section class="wrap">'
  +'<div class="sec-head"><h2>Calendar <span class="ac">Growth</span></h2><span class="hint">Hover the line</span></div>'
  +'<div class="grid cards-2">'
    +'<div class="card"><h3>Races per Season</h3><div class="sub">7 rounds in 1950 → 24 in 2025</div><div data-line="races">'+racesSvg+'</div></div>'
    +'<div class="card"><h3>Champion Dominance</h3><div class="sub">Champion\'s wins as % of the season</div><div data-line="dom">'+domSvg+'</div></div>'
  +'</div></section>'
  +'<section class="wrap">'
  +'<div class="sec-head"><h2>Browse by <span class="ac">Era</span></h2><span class="hint">11 technical epochs</span></div>'
  +'<div class="grid cards-3">'+ERAS.map((e,i)=>eraCardHTML(e,i)).join('')+'</div></section>';
}
function eraCardHTML(e,i){
  const ss=SEASONS.filter(s=>s.year>=e.start&&s.year<=e.end);
  const champs=[...new Set(ss.map(s=>s.champion))];
  return '<a class="card era-card" href="#/era/'+i+'">'
    +'<div class="yr">'+e.label+'</div><h3>'+esc(e.name)+'</h3>'
    +'<p>'+esc(e.desc)+'</p>'
    +'<div class="champs">'+champs.slice(0,5).map(c=>'<span class="chip">'+esc(c.split(' ').slice(-1)[0])+'</span>').join('')+(champs.length>5?'<span class="chip">+'+(champs.length-5)+'</span>':'')+'</div></a>';
}

/* ---------- ERAS LIST ---------- */
function pageEras(){
  return '<section class="wrap"><div class="eyebrow">The Long View</div>'
    +'<div class="sec-head"><h2>Eleven <span class="ac">Eras</span> of Formula One</h2><span class="hint">1950 → 2025</span></div>'
    +'<div class="grid cards-2">'+ERAS.map((e,i)=>{
      const ss=SEASONS.filter(s=>s.year>=e.start&&s.year<=e.end);
      const champs=[...new Set(ss.map(s=>s.champion))];
      return '<a class="card era-card" href="#/era/'+i+'">'
        +'<div class="yr">'+e.label+' · '+ss.length+' seasons</div><h3>'+esc(e.name)+'</h3>'
        +'<p>'+esc(e.desc)+'</p>'
        +'<div class="champs">'+champs.map(c=>'<span class="chip">'+esc(c)+'</span>').join('')+'</div></a>';}).join('')+'</div></section>';
}

/* ---------- ERA DETAIL ---------- */
function pageEra(i){
  const e=ERAS[i]; if(!e) return pageEras();
  const ss=SEASONS.filter(s=>s.year>=e.start&&s.year<=e.end);
  if(!ss.length) return pageEras();
  const champs=sortObj(tally(ss.map(s=>s.champion))).map(([k,v])=>({label:k,value:v,color:v>=3?'#e7c14b':'#e10600',href:'#/season/'+ss.filter(s=>s.champion===k).slice(-1)[0].year}));
  const teams=sortObj(tally(ss.map(s=>s.constructor))).map(([k,v])=>({label:k,value:v,color:teamColor(k)}));
  lineRegistry={};
  const dseries=ss.map(s=>({x:s.year,y:+(s.championWins/s.races*100).toFixed(1),wins:s.championWins,races:s.races,who:s.champion}));
  lineRegistry.edom={series:dseries,opts:{tip:d=>'<span class="tt-y">'+d.x+'</span> · '+esc(d.who)+'<br><b>'+d.wins+'/'+d.races+'</b> · '+d.y+'%'}};
  const xticks=[ss[0].year, ss[Math.floor(ss.length/2)].year, ss[ss.length-1].year];
  const domSvg=lineChart(dseries,{w:760,h:240,color:'#e10600',ymax:100,yticks:4,fmt:v=>Math.round(v)+'%',xticks});
  return '<section class="wrap">'
    +'<div class="crumb"><a href="#/eras">Eras</a> › '+esc(e.name)+'</div>'
    +'<div class="season-hero">'
      +'<div class="ssub">'+e.label+'</div>'
      +'<h1>'+esc(e.name)+'</h1>'
      +'<p class="lead" style="margin-top:14px">'+esc(e.desc)+'</p>'
      +'<div class="meta">'
        +'<div class="badge"><span class="k">Seasons</span><span class="v">'+ss.length+'</span></div>'
        +'<div class="badge"><span class="k">Champions</span><span class="v">'+champs.length+'</span></div>'
        +'<div class="badge"><span class="k">Total races</span><span class="v">'+ss.reduce((a,s)=>a+s.races,0)+'</span></div>'
        +'<div class="badge"><span class="k">Most titles</span><span class="v red">'+(champs[0]?champs[0].label.split(' ').slice(-1)[0]:'—')+'</span></div>'
      +'</div></div>'
    +'<div class="grid cards-2" style="margin-top:24px">'
      +'<div class="card"><h3>Titles in this Era</h3><div class="sub">Drivers\' championships won</div><div data-bars>'+hBar(champs)+'</div></div>'
      +'<div class="card"><h3>Dominant Constructors</h3><div class="sub">Champion-carrying marques</div><div data-bars>'+hBar(teams)+'</div></div>'
    +'</div>'
    +'<div class="card" style="margin-top:18px"><h3>Champion Dominance Through the Era</h3><div class="sub">Win share, season by season</div><div data-line="edom">'+domSvg+'</div></div>'
    +'<div class="sec-head" style="margin-top:34px"><h2>Every <span class="ac">Season</span></h2><span class="hint">'+e.label+'</span></div>'
    +'<div class="season-grid">'+ss.map(seasonCardHTML).join('')+'</div></section>';
}

/* ---------- SEASONS GRID ---------- */
function pageSeasons(){
  const decades=[...new Set(SEASONS.map(s=>Math.floor(s.year/10)*10))];
  return '<section class="wrap"><div class="eyebrow">The Full Archive</div>'
    +'<div class="sec-head"><h2>All <span class="ac">76 Seasons</span></h2><span class="hint">Filter & explore</span></div>'
    +'<div class="filterbar">'
      +'<input id="fq" type="text" placeholder="Search champion, team or year…">'
      +'<select id="fdec"><option value="">All decades</option>'+decades.map(d=>'<option value="'+d+'">'+d+'s</option>').join('')+'</select>'
      +'<select id="fera"><option value="">All eras</option>'+ERAS.map((e,i)=>'<option value="'+i+'">'+esc(e.name)+'</option>').join('')+'</select>'
    +'</div>'
    +'<div class="season-grid" id="sgrid">'+SEASONS.slice().reverse().map(seasonCardHTML).join('')+'</div></section>';
}
function seasonCardHTML(s){
  return '<a class="s-card" href="#/season/'+s.year+'" style="--c:'+teamColor(s.constructor)+'" data-q="'+esc((s.year+' '+s.champion+' '+s.constructor+' '+s.nationality).toLowerCase())+'" data-y="'+s.year+'">'
    +'<div class="yr">'+s.year+'</div>'
    +'<div class="ch">'+esc(s.champion)+'</div>'
    +'<div class="te">'+esc(s.constructor)+' · '+esc(s.nationality)+'</div>'
    +'<div class="mini"><span>WINS <b>'+s.championWins+'</b></span><span>RACES <b>'+s.races+'</b></span><span>C\'CUP <b>'+(s.constructorsChampion?esc(s.constructorsChampion.split(' ')[0]):'—')+'</b></span></div></a>';
}

/* ---------- SEASON DETAIL ---------- */
function pageSeason(year){
  const s=byYear[year]; if(!s) return pageSeasons();
  const idx=SEASONS.findIndex(x=>x.year===year);
  const prev=SEASONS[idx-1], next=SEASONS[idx+1];
  const margin = (s.standings[0]&&s.standings[1]&&s.standings[0].points!=null&&s.standings[1].points!=null)
     ? +(s.standings[0].points-s.standings[1].points).toFixed(1):null;
  const tbl = s.standings.map(r=>{
    const cls=r.pos===1?'champ':'';
    const pc=r.pos<=3?'pos-'+r.pos:'';
    return '<tr class="'+cls+'" data-row=\''+esc(JSON.stringify([r.pos,r.driver,r.constructor,r.wins,r.points]))+'\'>'
      +'<td><span class="pos-badge '+pc+'">'+r.pos+'</span></td>'
      +'<td class="drv"><span class="cons-dot" style="background:'+teamColor(r.constructor)+'"></span>'+esc(r.driver)+'</td>'
      +'<td>'+esc(r.constructor)+'</td>'
      +'<td>'+(r.wins==null?'—':r.wins)+'</td>'
      +'<td style="font-family:Rajdhani;font-weight:700">'+(r.points==null?'—':r.points)+'</td>'
      +'<td class="tnote">'+esc(r.note||'')+'</td></tr>';}).join('');
  const ptRows=s.standings.filter(r=>r.points!=null).map(r=>({label:r.driver,value:r.points,color:teamColor(r.constructor)}));
  const cal=s.calendar.map(c=>'<div class="cal-item"><div class="cr">'+esc(c.round)+'</div>'+(c.winner?'<div class="cw">🏆 '+esc(c.winner)+'</div>':'')+'<div class="ct">'+esc(c.text)+'</div></div>').join('');
  const story=s.narrative.slice(0,14).map(p=>'<p>'+esc(p)+'</p>').join('');
  const winPct=(s.championWins/s.races*100).toFixed(0);
  const calTitled=s.calendar.some(c=>c.winner);
  return '<section class="wrap">'
    +'<div class="crumb"><a href="#/seasons">Seasons</a> › '+s.year+'</div>'
    +'<div class="season-hero">'
      +'<div class="ssub">'+esc(s.subtitle||'World Championship')+'</div>'
      +'<h1>'+s.year+'</h1>'
      +'<div class="meta">'
        +'<div class="badge"><span class="k">World Champion</span><span class="v red">'+esc(s.champion)+'</span></div>'
        +'<div class="badge"><span class="k">Car</span><span class="v">'+esc(s.car)+'</span></div>'
        +'<div class="badge"><span class="k">Nation</span><span class="v">'+esc(s.nationality)+'</span></div>'
        +'<div class="badge"><span class="k">Runner-up</span><span class="v">'+(s.standings[1]?esc(s.standings[1].driver):'—')+'</span></div>'
        +'<div class="badge"><span class="k">Constructors\' Cup</span><span class="v">'+(s.constructorsChampion?esc(s.constructorsChampion):'— (none)')+'</span></div>'
      +'</div></div>'
    +'<div class="tiles">'
      +'<div class="tile"><div class="tn">'+s.championWins+'</div><div class="tl">Champion wins</div></div>'
      +'<div class="tile"><div class="tn">'+s.races+'</div><div class="tl">Rounds held</div></div>'
      +'<div class="tile"><div class="tn">'+winPct+'%</div><div class="tl">Season win share</div></div>'
      +'<div class="tile"><div class="tn">'+(margin==null?'—':margin)+'</div><div class="tl">Margin over P2 (pts)</div></div>'
    +'</div>'
    +'<div class="sec-head"><h2>Final <span class="ac">Standings</span></h2><span class="hint">Click a header to sort</span></div>'
    +'<div class="tbl-wrap"><table id="stbl"><thead><tr>'
      +'<th data-k="0">Pos</th><th data-k="1">Driver</th><th data-k="2">Constructor</th><th data-k="3">Wins</th><th data-k="4">Points</th><th>Notes</th>'
    +'</tr></thead><tbody>'+tbl+'</tbody></table></div>'
    +(ptRows.length>2?'<div class="card" style="margin-top:18px"><h3>Points Spread</h3><div class="sub">Top finishers — points scored</div><div data-bars>'+hBar(ptRows)+'</div></div>':'')
    +(cal?'<div class="sec-head" style="margin-top:34px"><h2>'+(calTitled?'Race Calendar':'Season')+' <span class="ac">'+(calTitled?'& Winners':'Highlights')+'</span></h2><span class="hint">'+s.calendar.length+' entries</span></div><div class="cal">'+cal+'</div>':'')
    +'<div class="sec-head" style="margin-top:34px"><h2>The <span class="ac">Chronicle</span></h2><span class="hint">From the season dossier</span></div>'
    +'<div class="story">'+story+'</div>'
    +'<div class="pager">'
      +(prev?'<a href="#/season/'+prev.year+'"><span class="pl">‹ Previous</span><span class="pv">'+prev.year+' · '+esc(prev.champion.split(' ').slice(-1)[0])+'</span></a>':'<span></span>')
      +(next?'<a class="nx" href="#/season/'+next.year+'"><span class="pl">Next ›</span><span class="pv">'+next.year+' · '+esc(next.champion.split(' ').slice(-1)[0])+'</span></a>':'<span></span>')
    +'</div></section>';
}

/* ---------- RECORDS ---------- */
function pageRecords(){
  lineRegistry={};
  const streaksAll=titleStreaks();
  const longest=streaksAll[0];
  const streaks=streaksAll.filter(s=>s.len>=2).slice(0,12).map(s=>({
    label:s.driver.split(' ').slice(-1)[0]+' ’'+String(s.start).slice(2)+'–’'+String(s.end).slice(2),
    value:s.len,color:byYear[s.end]?teamColor(byYear[s.end].constructor):'#e10600',href:'#/season/'+s.end}));
  const winsSeason=SEASONS.slice().sort((a,b)=>b.championWins-a.championWins).slice(0,12).map(s=>({
    label:s.year+' '+s.champion.split(' ').slice(-1)[0],value:s.championWins,color:teamColor(s.constructor),sub:'of '+s.races,href:'#/season/'+s.year}));
  const dom=SEASONS.map(s=>({s,share:s.championWins/s.races})).sort((a,b)=>b.share-a.share).slice(0,12).map(o=>({
    label:o.s.year+' '+o.s.champion.split(' ').slice(-1)[0],value:+(o.share*100).toFixed(0),color:teamColor(o.s.constructor),href:'#/season/'+o.s.year}));
  const mostWins=SEASONS.slice().sort((a,b)=>b.championWins-a.championWins)[0];
  const firsts=firstByNation();
  const fhtml=firsts.map(f=>'<a class="ms-chip" href="#/season/'+f.year+'"><span class="msy">'+f.year+'</span><b>'+esc(f.nat)+'</b><span class="msw">'+esc(f.who)+'</span></a>').join('');
  return '<section class="wrap"><div class="eyebrow">Hall of Records</div>'
    +'<div class="sec-head"><h2>Records <span class="ac">& Milestones</span></h2><span class="hint">Derived from 76 seasons · key facts verified</span></div>'
    +'<div class="rec-cards">'
      +'<a class="rec" href="#/season/2004"><div class="rn">7</div><div class="rl">Most titles</div><div class="rd">Schumacher &amp; Hamilton</div></a>'
      +'<a class="rec" href="#/season/'+longest.end+'"><div class="rn">'+longest.len+'</div><div class="rl">Longest title reign</div><div class="rd">'+esc(longest.driver)+' · '+longest.start+'–'+longest.end+'</div></a>'
      +'<a class="rec" href="#/season/'+mostWins.year+'"><div class="rn">'+mostWins.championWins+'</div><div class="rl">Most wins in a season</div><div class="rd">'+esc(mostWins.champion)+' · '+mostWins.year+'</div></a>'
      +'<a class="rec" href="#/season/'+MILESTONES.youngest.year+'"><div class="rn">'+MILESTONES.youngest.age.split(' ')[0]+'</div><div class="rl">Youngest champion</div><div class="rd">'+esc(MILESTONES.youngest.who)+' · '+MILESTONES.youngest.year+'</div></a>'
      +'<a class="rec" href="#/season/'+MILESTONES.oldest.year+'"><div class="rn">'+MILESTONES.oldest.age.split(' ')[0]+'</div><div class="rl">Oldest champion</div><div class="rd">'+esc(MILESTONES.oldest.who)+' · '+MILESTONES.oldest.year+'</div></a>'
      +'<a class="rec" href="#/seasons"><div class="rn">'+Object.keys(driverTitles).length+'</div><div class="rl">Distinct champions</div><div class="rd">across 76 seasons</div></a>'
    +'</div>'
    +'<div class="grid cards-2" style="margin-top:26px">'
      +'<div class="card"><h3>Longest Title Reigns</h3><div class="sub">Consecutive Drivers\' Championships</div><div data-bars>'+hBar(streaks)+'</div></div>'
      +'<div class="card"><h3>Most Wins in a Single Season</h3><div class="sub">By the champion</div><div data-bars>'+hBar(winsSeason)+'</div></div>'
    +'</div>'
    +'<div class="card" style="margin-top:18px"><h3>Most Dominant Seasons</h3><div class="sub">Champion\'s share of race wins — Verstappen ’23 tops the list</div><div data-bars>'+hBar(dom)+'</div></div>'
    +'<div class="sec-head" style="margin-top:34px"><h2>National <span class="ac">Firsts</span></h2><span class="hint">First champion from each nation</span></div>'
    +'<div class="ms-grid">'+fhtml+'</div></section>';
}

/* ---------- ANALYTICS ---------- */
function pageAnalytics(){
  lineRegistry={};
  const dom=SEASONS.map(s=>({s,share:s.championWins/s.races})).sort((a,b)=>b.share-a.share).slice(0,12)
    .map(o=>({label:o.s.year+' '+o.s.champion.split(' ').slice(-1)[0],value:+(o.share*100).toFixed(0),color:teamColor(o.s.constructor),sub:o.s.championWins+'/'+o.s.races,href:'#/season/'+o.s.year}));
  const fights=SEASONS.filter(s=>s.standings[0]&&s.standings[1]&&s.standings[0].points!=null&&s.standings[1].points!=null)
    .map(s=>({s,m:s.standings[0].points-s.standings[1].points})).sort((a,b)=>a.m-b.m).slice(0,12)
    .map(o=>({label:o.s.year+' '+o.s.champion.split(' ').slice(-1)[0],value:+o.m.toFixed(1),color:teamColor(o.s.constructor),href:'#/season/'+o.s.year,sub:'pts'}));
  const decs={};SEASONS.forEach(s=>{const d=Math.floor(s.year/10)*10;(decs[d]=decs[d]||new Set()).add(s.champion);});
  const decRows=Object.entries(decs).map(([d,set])=>({label:d+'s',value:set.size,color:'#3671C6'}));
  const rseries=SEASONS.map(s=>({x:s.year,y:s.races}));
  lineRegistry.ra={series:rseries,opts:{tip:d=>'<span class="tt-y">'+d.x+'</span><br>'+d.y+' races'}};
  const raSvg=lineChart(rseries,{w:760,h:250,color:'#3671C6',ymax:26,yticks:4});
  const dseries=SEASONS.map(s=>({x:s.year,y:+(s.championWins/s.races*100).toFixed(1),wins:s.championWins,races:s.races,who:s.champion}));
  lineRegistry.ws={series:dseries,opts:{tip:d=>'<span class="tt-y">'+d.x+'</span> · '+esc(d.who)+'<br><b>'+d.wins+'/'+d.races+'</b> · '+d.y+'%'}};
  const wsSvg=lineChart(dseries,{w:760,h:250,color:'#e10600',ymax:90,yticks:3,fmt:v=>Math.round(v)+'%'});
  const rows=SEASONS.slice().reverse();
  const trs=rows.map(s=>'<tr data-y="'+s.year+'" data-q="'+esc((s.year+' '+s.champion+' '+s.constructor+' '+s.nationality).toLowerCase())+'" data-sort=\''+esc(JSON.stringify([s.year,s.champion,s.nationality,s.constructor,s.races,s.championWins,+(s.championWins/s.races*100).toFixed(1),s.constructorsChampion||'']))+'\'>'
     +'<td style="font-family:Rajdhani;font-weight:700;color:var(--gold)"><a href="#/season/'+s.year+'">'+s.year+'</a></td>'
     +'<td class="drv"><span class="cons-dot" style="background:'+teamColor(s.constructor)+'"></span>'+esc(s.champion)+'</td>'
     +'<td>'+esc(s.nationality)+'</td><td>'+esc(s.constructor)+'</td>'
     +'<td>'+s.races+'</td><td>'+s.championWins+'</td><td>'+(s.championWins/s.races*100).toFixed(0)+'%</td>'
     +'<td>'+(s.constructorsChampion?esc(s.constructorsChampion):'—')+'</td></tr>').join('');
  return '<section class="wrap"><div class="eyebrow">The Numbers</div>'
    +'<div class="sec-head"><h2>Analytics <span class="ac">& Records</span></h2><span class="hint">Derived across all 76 seasons</span></div>'
    +'<div class="grid cards-2">'
      +'<div class="card"><h3>Most Dominant Seasons</h3><div class="sub">Champion\'s win share — Verstappen \'23 leads</div><div data-bars>'+hBar(dom)+'</div></div>'
      +'<div class="card"><h3>Closest Title Margins</h3><div class="sub">P1−P2 points gap (note: scoring varies by era)</div><div data-bars>'+hBar(fights)+'</div></div>'
    +'</div>'
    +'<div class="grid cards-2" style="margin-top:18px">'
      +'<div class="card"><h3>Distinct Champions per Decade</h3><div class="sub">Competitive churn over time</div><div data-bars>'+hBar(decRows)+'</div></div>'
      +'<div class="card"><h3>Calendar Expansion</h3><div class="sub">Races per season</div><div data-line="ra">'+raSvg+'</div></div>'
    +'</div>'
    +'<div class="card" style="margin-top:18px"><h3>Era of Dominance</h3><div class="sub">Champion win share, 1950–2025 — spot the Schumacher, Mercedes & Red Bull peaks</div><div data-line="ws">'+wsSvg+'</div></div>'
    +'<div class="sec-head" style="margin-top:34px"><h2>Season <span class="ac">Database</span></h2><span class="hint">Sortable · searchable</span></div>'
    +'<div class="filterbar"><input id="aq" type="text" placeholder="Filter the table…"></div>'
    +'<div class="tbl-wrap"><table id="atbl"><thead><tr>'
      +'<th data-k="0" data-num>Year</th><th data-k="1">Champion</th><th data-k="2">Nation</th><th data-k="3">Constructor</th>'
      +'<th data-k="4" data-num>Races</th><th data-k="5" data-num>Wins</th><th data-k="6" data-num>Win%</th><th data-k="7">Constructors\' Cup</th>'
    +'</tr></thead><tbody>'+trs+'</tbody></table></div></section>';
}

/* ============================================================= INTERACTIVITY HOOKS */
function wirePage(){
  const leg=document.getElementById('tl-legend');
  if(leg){
    const teams=sortObj(teamDriverTitles).slice(0,8);
    leg.innerHTML=teams.map(([k])=>'<span><i style="background:'+teamColor(k)+'"></i>'+esc(k)+'</span>').join('');
    document.querySelectorAll('.tl-cell').forEach(c=>{
      const t=()=>'<span class="tt-y">'+c.dataset.yr+'</span><br><b>'+esc(c.dataset.ch)+'</b><br>'+esc(c.dataset.te);
      c.addEventListener('mouseenter',e=>showTip(t(),e.clientX,e.clientY));
      c.addEventListener('mousemove',e=>showTip(t(),e.clientX,e.clientY));
      c.addEventListener('mouseleave',hideTip);
    });
  }
  const fq=document.getElementById('fq');
  if(fq){
    const apply=()=>{
      const q=fq.value.toLowerCase().trim();
      const dec=document.getElementById('fdec').value;
      const eraI=document.getElementById('fera').value;
      const era=eraI!==''?ERAS[+eraI]:null;
      document.querySelectorAll('#sgrid .s-card').forEach(c=>{
        const y=+c.dataset.y;
        let ok=c.dataset.q.indexOf(q)>-1;
        if(ok&&dec) ok=Math.floor(y/10)*10==+dec;
        if(ok&&era) ok=y>=era.start&&y<=era.end;
        c.style.display=ok?'':'none';
      });
    };
    fq.addEventListener('input',apply);
    document.getElementById('fdec').addEventListener('change',apply);
    document.getElementById('fera').addEventListener('change',apply);
  }
  initTableSort('stbl');
  initTableSort('atbl');
  const aq=document.getElementById('aq');
  if(aq) aq.addEventListener('input',()=>{const q=aq.value.toLowerCase().trim();
    document.querySelectorAll('#atbl tbody tr').forEach(tr=>tr.style.display=tr.dataset.q.indexOf(q)>-1?'':'none');});
}
function initTableSort(id){
  const tbl=document.getElementById(id); if(!tbl) return;
  tbl.querySelectorAll('th[data-k]').forEach(th=>{
    th.addEventListener('click',()=>{
      const k=+th.dataset.k, num=th.hasAttribute('data-num')||(id==='stbl'&&(k===0||k===3||k===4));
      const tb=tbl.querySelector('tbody');
      const rows=[].slice.call(tb.querySelectorAll('tr'));
      const asc=th.dataset.asc!=='1'; th.dataset.asc=asc?'1':'0';
      const key=id==='atbl'?'sort':'row';
      rows.sort((a,b)=>{
        let va=JSON.parse(a.dataset[key])[k], vb=JSON.parse(b.dataset[key])[k];
        if(num){va=parseFloat(va)||0;vb=parseFloat(vb)||0;return asc?va-vb:vb-va;}
        return asc?String(va).localeCompare(String(vb)):String(vb).localeCompare(String(va));
      });
      rows.forEach(r=>tb.appendChild(r));
    });
  });
}

/* ============================================================= ROUTER */
function route(){
  const h=location.hash.replace(/^#\/?/,'');
  const parts=h.split('/');
  if(h===''||parts[0]===''){render(pageHub(),'home');}
  else if(parts[0]==='analytics'){render(pageAnalytics(),'analytics');}
  else if(parts[0]==='records'){render(pageRecords(),'records');}
  else if(parts[0]==='eras'){render(pageEras(),'eras');}
  else if(parts[0]==='era'){render(pageEra(+parts[1]),'eras');}
  else if(parts[0]==='seasons'){render(pageSeasons(),'seasons');}
  else if(parts[0]==='season'){render(pageSeason(+parts[1]),'seasons');}
  else render(pageHub(),'home');
}
window.addEventListener('hashchange',route);

/* search */
const search=document.getElementById('search'), pop=document.getElementById('searchpop');
search.addEventListener('input',()=>{
  const q=search.value.toLowerCase().trim();
  if(!q){pop.classList.remove('show');return;}
  const hits=SEASONS.filter(s=>(s.year+' '+s.champion+' '+s.constructor+' '+s.nationality).toLowerCase().indexOf(q)>-1).slice(0,10);
  pop.innerHTML=hits.map(s=>'<a href="#/season/'+s.year+'"><span>'+esc(s.champion)+' · '+esc(s.constructor)+'</span><span class="yr">'+s.year+'</span></a>').join('')||'<div style="color:var(--dim);padding:10px 13px;font-size:.92rem">No matches</div>';
  pop.classList.add('show');
});
search.addEventListener('focus',()=>{if(search.value)pop.classList.add('show');});
document.addEventListener('click',e=>{if(!e.target.closest('.nav-search'))pop.classList.remove('show');});
pop.addEventListener('click',()=>{pop.classList.remove('show');search.value='';});
document.getElementById('menubtn').addEventListener('click',()=>document.getElementById('navlinks').classList.toggle('open'));
document.querySelectorAll('#navlinks a').forEach(a=>a.addEventListener('click',()=>document.getElementById('navlinks').classList.remove('open')));

/* boot */
route();

