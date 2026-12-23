import {AXES,VIEWS,MODES,fixture,infer,naive,runBenchmark} from './engine.mjs';
const $=id=>document.getElementById(id);
const axisName={x:'Width (x)',y:'Depth (y)',z:'Height (z)'};
const notes={
 clean:'Three synthetic projected views independently support the same candidate. Disable some observations to see what becomes uncertain.',
 sparse:'Only one independent observation is available. A visible measurement is not enough for a two-source revision.',
 conflict:'Two observations disagree about one dimension. The conservative rule abstains rather than selecting a convenient value.',
 duplicate:'Two records share the same capture source. Duplication does not create independent corroboration.',
 noisy:'One measurement of an unchanged axis is corrupted. The two-source rule can reject some inconsistent evidence.',
 bias:'Two independent-looking captures share a systematic measurement error. Agreement alone cannot detect this; reveal ground truth to see the failure.',
 unchanged:'The synthetic physical asset has not changed. Small observation differences should not produce a revision.'
};
let current, enabled=new Set(), reviewed=false, result;
const fmt=x=>x==null?'—':x.toFixed(2);
const pct=x=>x==null?'—':(x*100).toFixed(1)+'%';
const htmlEscape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function projectionSvg(obs) {
 const axes=VIEWS[obs.view],a=obs.dimensions[axes[0]],b=obs.dimensions[axes[1]],scale=Math.min(132/a,58/b);
 const w=a*scale,h=b*scale,x=(160-w)/2,y=(92-h)/2;
 return '<svg viewBox="0 0 160 92" aria-hidden="true"><path d="M8 82H152 M8 10V82" stroke="#b4c7c4" stroke-width="1"/><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="#d4ebe3" stroke="#408c79" stroke-width="1.7"/><path d="M'+x+' '+(y+h+3)+'h'+w+'" stroke="#79a39a" stroke-dasharray="3 3"/><path d="M'+(x+w+3)+' '+y+'v'+h+'" stroke="#79a39a" stroke-dasharray="3 3"/></svg>';
}
function boxSvg(dims,reference,highlight,span) {
 const scale=16*5/span,project=(x,y,z)=>[150+scale*(x-y)*.82,147+scale*(x+y)*.41-scale*z];
 const points=d=>[
  project(-d.x/2,-d.y/2,0),project(d.x/2,-d.y/2,0),project(d.x/2,d.y/2,0),project(-d.x/2,d.y/2,0),
  project(-d.x/2,-d.y/2,d.z),project(d.x/2,-d.y/2,d.z),project(d.x/2,d.y/2,d.z),project(-d.x/2,d.y/2,d.z)
 ];
 const p=points(dims),r=points(reference);
 const poly=(pts,idx,fill,stroke,dash='')=>'<polygon points="'+idx.map(i=>pts[i].map(n=>n.toFixed(2)).join(',')).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.4" '+(dash?'stroke-dasharray="4 4"':'')+' stroke-linejoin="round"/>';
 const grid=[];
 for(let i=-4;i<=4;i++){
   let a=project(i*span/5,-span*.75,0),b=project(i*span/5,span*.75,0),c=project(-span*.75,i*span/5,0),d=project(span*.75,i*span/5,0);
   grid.push('<path d="M'+a.join(' ')+'L'+b.join(' ')+'M'+c.join(' ')+'L'+d.join(' ')+'"/>');
 }
 let out='<g stroke="#cbded9" stroke-width=".8" opacity=".75">'+grid.join('')+'</g>';
 if(highlight) out+=poly(r,[0,1,2,3],'none','#73998b','dash')+poly(r,[1,2,6,5],'none','#73998b','dash')+poly(r,[1,2,6,5],'none','#73998b','dash')+poly(r,[4,5,6,7],'none','#73998b','dash');
 const stroke=highlight?'#246858':'#4d7780';
 out+=poly(p,[1,2,6,5],highlight?'#79bca8':'#8eaeb3',stroke);
 out+=poly(p,[3,2,6,7],highlight?'#4d8e7e':'#648d95',stroke);
 out+=poly(p,[4,5,6,7],highlight?'#b9dfd0':'#c4d6d8',stroke);
 // Axis markers anchored on the ground, not an inferred coordinate system.
 const o=project(-span*.75,-span*.75,0),px=project(-span*.43,-span*.75,0),py=project(-span*.75,-span*.43,0),pz=project(-span*.75,-span*.75,span*.32);
 out+='<g stroke-width="1.2"><path d="M'+o.join(' ')+'L'+px.join(' ')+'" stroke="#a85d4f"/><path d="M'+o.join(' ')+'L'+py.join(' ')+'" stroke="#4f9084"/><path d="M'+o.join(' ')+'L'+pz.join(' ')+'" stroke="#607fab"/></g><g font-size="10" font-family="monospace" fill="#567172"><text x="'+(px[0]+4)+'" y="'+px[1]+'">x</text><text x="'+(py[0]-11)+'" y="'+py[1]+'">y</text><text x="'+pz[0]+'" y="'+(pz[1]-3)+'">z</text></g>';
 return out;
}
function readSeed(){
 const raw=Number($('seed').value);
 const n=Number.isInteger(raw)&&raw>=1&&raw<=99999?raw:17;
 $('seed').value=n;return n;
}
function load(){
 current=fixture(readSeed(),$('scenario').value);
 enabled=new Set(current.observations.map(o=>o.id));reviewed=false;
 $('scenario-note').textContent=notes[current.mode];render();
}
function renderObservations(){
 $('observations').innerHTML=current.observations.map(o=>{
  const checked=enabled.has(o.id);
  return '<div class="ob-card '+(checked?'':'disabled')+'"><div class="ob-head"><label><input type="checkbox" data-view="'+htmlEscape(o.id)+'" '+(checked?'checked':'')+'> '+htmlEscape(o.id)+'</label></div><span class="obs-source">'+htmlEscape(o.source)+'</span>'+projectionSvg(o)+'<span class="obs-dim">'+Object.entries(o.dimensions).map(([a,v])=>a+' '+fmt(v)).join(' · ')+'</span></div>';
 }).join('');
 $('observations').querySelectorAll('input[data-view]').forEach(el=>el.addEventListener('change',()=>{if(el.checked)enabled.add(el.dataset.view);else enabled.delete(el.dataset.view);reviewed=false;render()}));
}
function render(){
 const evidence=current.observations.filter(o=>enabled.has(o.id));
 result=infer(current.base,evidence);
 renderObservations();
 const updated=AXES.filter(a=>result.decisions[a].action==='revise');
 const span=Math.max(...AXES.map(a=>current.base[a]),...AXES.map(a=>result.candidate[a]),1);
 $('base-diagram').innerHTML=boxSvg(current.base,current.base,false,span);
 $('candidate-diagram').innerHTML=boxSvg(result.candidate,current.base,updated.length>0,span);
 $('base-dims').innerHTML=AXES.map(a=>a.toUpperCase()+' '+fmt(current.base[a])).join(' · ');
 $('candidate-dims').innerHTML=AXES.map(a=>'<span class="'+(updated.includes(a)?'dim-change':'')+'">'+a.toUpperCase()+' '+fmt(result.candidate[a])+'</span>').join(' · ');
 $('candidate-label').textContent=reviewed?'DEMO ACCEPTED':updated.length?'PROPOSED':'NO SUPPORTED EDIT';
 $('review-action').disabled=reviewed||updated.length===0;
 $('reset-action').disabled=!reviewed;
 $('review-note').textContent=reviewed?'Local demo approval recorded. No source files or production assets were modified.':updated.length?updated.length+' proposed dimension change(s). Human review required; unresolved axes retain the baseline.':'No supported edits. Baseline retained; unresolved axes may need additional independent views.';
 $('decisions').innerHTML=AXES.map(a=>{
  const d=result.decisions[a];return '<tr><td><strong>'+axisName[a]+'</strong></td><td>'+d.sources+'</td><td>'+fmt(d.estimate)+'</td><td><span class="pill '+d.action+'">'+d.action+'</span></td><td>'+htmlEscape(d.reason)+'</td></tr>';
 }).join('');
 const truth=$('truth').checked;$('truth-details').hidden=!truth;
 if(truth){
  const error=AXES.map(a=>Math.abs(result.candidate[a]-current.truth[a]));
  $('truth-details').innerHTML='<strong>Evaluation truth (not used by the decision rule)</strong><br>'+AXES.map(a=>a.toUpperCase()+' '+fmt(current.truth[a])).join(' · ')+'<br>Candidate absolute error: '+AXES.map((a,i)=>a+' '+fmt(error[i])).join(' · ')+(error.some(e=>e>.2)?'<br>At least one dimension is still wrong or unresolved.':'<br>All dimensions are within the fixture tolerance of 0.20 units.');
 }
}
$('scenario').addEventListener('change',load);$('seed').addEventListener('change',load);$('new-case').addEventListener('click',()=>{$('seed').value=readSeed()%99999+1;load()});
$('truth').addEventListener('change',render);$('review-action').addEventListener('click',()=>{reviewed=true;render()});$('reset-action').addEventListener('click',()=>{reviewed=false;render()});
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('download-case').addEventListener('click',()=>download('vsi-fixture-'+current.seed+'-'+current.mode+'.json',{label:'Synthetic fixture and evidence policy: not real-world or AI evaluation',fixture:current,enabled:[...enabled],result,reviewed,firstMeasurementBaseline:naive(current.base,current.observations.filter(o=>enabled.has(o.id)))}));
const b=runBenchmark(),a=b.results.naive,c=b.results.conservative;
const metrics=[['Revision precision','revisionPrecision','Correct proposed changes / all proposed changes'],['Change recall','changeRecall','Correct proposed changes / all actual changes'],['Decision coverage','decisionCoverage','Non-abstaining decisions / 252 axes']];
$('metrics').innerHTML=metrics.map(([title,k,caption])=>'<article class="metric"><h3>'+title+'</h3><div class="pair"><strong>'+pct(c[k])+'</strong><span>vs '+pct(a[k])+' first-view</span></div><div class="bar"><i style="width:'+100*c[k]+'%"></i></div><p>'+caption+'</p></article>').join('');
$('result-insight').textContent='On this designed set, requiring agreement reduced incorrect proposed revisions from '+a.wrongRevisions+' to '+c.wrongRevisions+', but correctly recovered changes fell from '+a.trueRevisions+' to '+c.trueRevisions+'. The conditional precision rises while recall and coverage fall, and correlated bias remains a failure mode.';
$('regimes').innerHTML=Object.entries(b.byMode).map(([mode,v])=>'<tr><td>'+MODES[mode]+'</td><td>'+v.naive.wrongRevisions+' / '+v.naive.revisions+'</td><td>'+v.conservative.wrongRevisions+' / '+v.conservative.revisions+'</td></tr>').join('');
load();
