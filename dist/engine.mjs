// Deterministic, deliberately limited research fixture.
// No AI API, no photographs, and no camera-pose estimation.
export const AXES = ['x','y','z'];
export const VIEWS = {front:['x','z'],side:['y','z'],top:['x','y']};
export const MODES = {
  clean:'Independent agreement',
  sparse:'Sparse evidence',
  conflict:'Conflicting observations',
  duplicate:'Duplicate provenance',
  noisy:'Corrupted evidence',
  bias:'Correlated bias',
  unchanged:'No physical change'
};
const round = n=>Math.round(n*1000)/1000;
const median = xs=>{const s=[...xs].sort((a,b)=>a-b), i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2};
export function fixture(seed=17, mode='clean') {
  if(!Number.isInteger(seed)||!(mode in MODES)) throw new Error('Invalid fixture');
  let state=seed>>>0; const rng=()=>{state=(1664525*state+1013904223)>>>0;return state/4294967296};
  const base={x:round(4+rng()*3),y:round(2+rng()*2),z:round(2+rng()*3)};
  const axis=AXES[Math.floor(rng()*3)];
  const delta=(rng()<0.5?-1:1)*(0.7+rng()*0.9);
  const truth={...base,[axis]:mode==='unchanged'?base[axis]:round(base[axis]+delta)};
  let obs=Object.entries(VIEWS).map(([view,axes])=>({
    id:view, source:'capture-'+view, view,
    dimensions:Object.fromEntries(axes.map(a=>[a,round(truth[a]+(rng()-.5)*.10)]))
  }));
  const supporting=obs.filter(o=>axis in o.dimensions);
  if(mode==='sparse') obs=[supporting[0]];
  if(mode==='duplicate') {
    const a=supporting[0]; obs=[a,{...a,id:a.id+'-copy',dimensions:{...a.dimensions}}];
  }
  if(mode==='conflict') supporting[0].dimensions[axis]=round(truth[axis]+2.2);
  if(mode==='noisy') {
    const a=AXES[(AXES.indexOf(axis)+1)%3];
    const o=obs.find(v=>a in v.dimensions); o.dimensions[a]=round(truth[a]+1.4);
  }
  // Correlated bias is deliberately NOT detectable by source agreement alone.
  if(mode==='bias') for(const o of supporting) o.dimensions[axis]=round(truth[axis]+1.3);
  return {seed,mode,base,truth,changedAxis:mode==='unchanged'?null:axis,observations:obs};
}
export function infer(base,obs, {tolerance=.16, minimumSources=2, minimumChange=.20}={}) {
  if(!Array.isArray(obs)||!AXES.every(a=>Number.isFinite(base[a])&&base[a]>0)) throw new Error('Invalid geometry or evidence');
  if(minimumSources<1||!Number.isFinite(tolerance)||tolerance<0)throw new Error('Invalid policy');
  const candidate={...base},decisions={};
  for(const axis of AXES){
    const groups=new Map();
    for(const o of obs){
      const n=o.dimensions?.[axis]; if(!Number.isFinite(n)||n<=0||typeof o.source!=='string'||!o.source)continue;
      const list=groups.get(o.source)||[];groups.set(o.source,[...list,n]);
    }
    const sourceValues=[...groups.values()];
    const all=sourceValues.flat(), representatives=sourceValues.map(median), sources=groups.size;
    const estimate=representatives.length?round(median(representatives)):null;
    const spread=all.length?round(Math.max(...all)-Math.min(...all)):null;
    let action='abstain',reason='Insufficient independent evidence';
    if(sources>=minimumSources){
      if(spread>tolerance)reason='Observations disagree';
      else if(Math.abs(estimate-base[axis])<minimumChange){action='retain';reason='No material change supported'}
      else{action='revise';reason='Independent measurements agree';candidate[axis]=estimate}
    }
    decisions[axis]={action,reason,sources,estimate,spread,sourceIds:[...groups.keys()]};
  }
  return {candidate,decisions,policy:{tolerance,minimumSources,minimumChange}};
}
export function naive(base,obs,{minimumChange=.20}={}){
  const candidate={...base},decisions={};
  for(const a of AXES){
    const o=obs.find(v=>Number.isFinite(v.dimensions?.[a])&&v.dimensions[a]>0);
    const estimate=o?.dimensions[a]??null;
    const action=estimate===null?'abstain':Math.abs(estimate-base[a])<minimumChange?'retain':'revise';
    if(action==='revise')candidate[a]=estimate;
    decisions[a]={action,reason:'First available measurement',sources:o?1:0,estimate};
  }
  return {candidate,decisions};
}
export function score(cases,method){
  let total=0, decided=0, correct=0, revisions=0, trueRevisions=0, wrongRevisions=0, changed=0, missingChanged=0, absError=0;
  for(const c of cases){
    const result=method(c.base,c.observations);
    for(const axis of AXES){
      total++; const actualChange=Math.abs(c.truth[axis]-c.base[axis])>=.20;
      const {action}=result.decisions[axis],err=Math.abs(c.truth[axis]-result.candidate[axis]);
      absError+=err; if(actualChange)changed++;
      if(action!=='abstain'){decided++; if(err<=.20)correct++;}
      if(action==='revise'){revisions++; if(actualChange&&err<=.20)trueRevisions++;else wrongRevisions++;}
      if(actualChange&&(action!=='revise'||err>.20))missingChanged++;
    }
  }
  const rate=(n,d)=>d?round(n/d):null;
  return {cases:cases.length,axes:total,decided,correct,revisions,trueRevisions,wrongRevisions,changed,missingChanged,
    decisionCoverage:rate(decided,total),decisionAccuracy:rate(correct,decided),revisionPrecision:rate(trueRevisions,revisions),changeRecall:rate(trueRevisions,changed),falseRevisionRate:rate(wrongRevisions,revisions),meanAbsoluteError:round(absError/total)};
}
export function runBenchmark(startSeed=101,n=12) {
  const cases=Object.keys(MODES).flatMap(mode=>Array.from({length:n},(_,i)=>fixture(startSeed+i,mode)));
  const results={naive:score(cases,naive),conservative:score(cases,infer)};
  const byMode=Object.fromEntries(Object.keys(MODES).map(mode=>{
    const group=cases.filter(c=>c.mode===mode);
    return [mode,{naive:score(group,naive),conservative:score(group,infer)}];
  }));
  return {label:'Synthetic orthographic extent measurements, not AI model or real-world reconstruction results',startSeed,n,results,byMode};
}
