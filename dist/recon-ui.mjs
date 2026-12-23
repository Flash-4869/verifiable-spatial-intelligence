import {GRID,REGIMES,idx,makeScene,project,assess,meshFaces,exportObj,benchmark} from './reconstruction.mjs';
const $=id=>document.getElementById(id);
const notes={
 separated:'Two separated solid assets. Known silhouettes from all three views are sufficient for these boxes.',
 aligned:'Two assets overlap in the side projection. The missing depth or top view permits ghost volume.',
 concave:'The geometry includes an internal or partially hidden notch; a visual hull cannot reliably recover every concavity.',
 cavity:'The solid-looking shell contains an invisible cavity. All silhouettes, including the withheld diagonal view, may agree even with the wrong 3D shape.',
 occluded:'An occluding stripe is marked unknown in the front image. The rule preserves unconstrained voxels rather than treating these pixels as negative evidence.',
 corrupted:'A false-negative stripe is presented as known background, so the geometric rule carves away true volume.',
 temporal:'A stale side silhouette omits a physical extension that appears at the current time in other views. Inconsistent timestamps create misleading geometric constraints.'
};
const colors=[['#76b9a7','#438b79','#b2dfd0'],['#87adc5','#537f9d','#c1dfeb'],['#d2ae7f','#a67c4c','#e7d2af'],['#b39aca','#8467a3','#dac9e6']];
const pct=x=>x==null?'—':(100*x).toFixed(1)+'%';
const escaped=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let scene,enabled,result;
function svgMask(m){
 // Pixels are rendered directly from the binary capture, with an explicit
 // unknown channel. Keep image origin consistent across all displays.
 let svg='<svg viewBox="0 0 '+(m.w+2)+' '+(m.h+2)+'" role="img" aria-label="'+escaped(m.camera)+' binary silhouette" shape-rendering="crispEdges"><rect x="1" y="1" width="'+m.w+'" height="'+m.h+'" fill="#e8f0ed" stroke="#adc5bd" stroke-width=".12"/>';
 for(let v=0;v<m.h;v++)for(let u=0;u<m.w;u++){
  const i=v*m.w+u,p=m.pixels[i],valid=m.valid[i];if(!valid||p)svg+='<rect x="'+(u+1)+'" y="'+(m.h-v)+'" width="1" height="1" fill="'+(!valid?'#dfb45b':'#2f7769')+'"/>';
 }
 return svg+'</svg>';
}
function svgGeometry(grid){
 const p=([x,y,z])=>[220+(x-y-(GRID.x-GRID.y)/2)*10.4,200+(x+y-(GRID.x+GRID.y)/2)*5.2-z*10.4];
 const pointString=vs=>vs.map(v=>p(v).map(n=>n.toFixed(2)).join(',')).join(' ');
 let out='<g stroke="#d1e3dc" stroke-width=".8" fill="none">';
 for(let x=0;x<=GRID.x;x+=2)out+='<path d="M'+p([x,0,0]).join(' ')+'L'+p([x,GRID.y,0]).join(' ')+'"/>';
 for(let y=0;y<=GRID.y;y+=2)out+='<path d="M'+p([0,y,0]).join(' ')+'L'+p([GRID.x,y,0]).join(' ')+'"/>';
 out+='</g>';
 const ms=meshFaces(grid,true).sort((a,b)=>a.depth-b.depth||(a.normal[2]-b.normal[2]));
 for(const f of ms){
  const palette=colors[(f.component-1)%colors.length],fill=f.normal[2]?palette[2]:f.normal[0]?palette[1]:palette[0];
  out+='<polygon points="'+pointString(f.vertices)+'" fill="'+fill+'" stroke="#346255" stroke-opacity=".5" stroke-width=".5" stroke-linejoin="round"/>';
 }
 if(!ms.length)out+='<text x="220" y="156" text-anchor="middle" fill="#637c73" font-size="15">No inferred occupancy</text>';
 return out;
}
function seed(){
 let n=Number($('recon-seed').value);n=Number.isInteger(n)&&n>=1&&n<=99999?n:17;$('recon-seed').value=n;return n;
}
function load(){
 scene=makeScene(seed(),$('recon-regime').value);enabled=new Set(['front','side','top']);$('recon-note').textContent=notes[scene.regime];render();
}
function render(){
 const views=scene.views.filter(m=>enabled.has(m.camera));result=assess(scene,views);
 $('recon-views').innerHTML=scene.views.map(m=>'<div class="ob-card '+(enabled.has(m.camera)?'':'disabled')+'"><div class="ob-head"><label><input type="checkbox" data-camera="'+m.camera+'" '+(enabled.has(m.camera)?'checked':'')+'> '+m.camera+'</label></div>'+svgMask(m)+'<span class="obs-dim">'+m.w+' × '+m.h+' pixels</span></div>').join('');
 $('recon-views').querySelectorAll('[data-camera]').forEach(i=>i.addEventListener('change',()=>{if(i.checked)enabled.add(i.dataset.camera);else enabled.delete(i.dataset.camera);render()}));
 $('recon-geometry').innerHTML=svgGeometry(result.candidate);
 $('recon-geometry-info').textContent=result.occupied+' occupied voxels · '+result.components+' connected component(s) · '+views.length+'/3 image inputs';
 const predicted=project(result.candidate,'diagonal');
 $('recon-held').innerHTML=svgMask(scene.holdout);$('recon-pred').innerHTML=svgMask(predicted);
 const desc={insufficient:'Insufficient views for review',mismatch:'Held-out view mismatch',consistent:'Held-out view consistent (not certified)'};
 $('recon-diagnostic').className='recon-diagnostic '+result.status;
 $('recon-diagnostic').innerHTML='<strong>'+desc[result.status]+'</strong>Silhouette IoU: '+pct(result.holdout.iou)+' · proposed occupancy is not a uniquely verified 3D model.';
 const reveal=$('recon-truth').checked;$('recon-truth-panel').hidden=!reveal;
 if(reveal){$('recon-truth-geometry').innerHTML=svgGeometry(scene.truth);$('recon-truth-metrics').textContent='Voxel IoU '+pct(result.voxelMetric.iou)+' · precision '+pct(result.voxelMetric.precision)+' · recall '+pct(result.voxelMetric.recall)+' · true connected components '+result.truthComponents+'. '+(result.status==='consistent'&&(result.voxelMetric.iou??0)<.90?'The withheld view agrees, yet 3D geometry is incomplete or wrong.':'The hidden truth is not an input to inference.');renderSlice()}
 $('recon-obj').disabled=result.occupied===0;
}
function renderSlice(){
 const z=Number($('recon-slice').value),colors={good:'#6b9e8b',extra:'#eab35a',missed:'#bd6385'};
 $('recon-slice-readout').textContent=z;
 let extra=0,missed=0,match=0;
 let svg='<svg viewBox="0 0 '+(GRID.x+2)+' '+(GRID.y+2)+'" role="img" aria-label="Cross-section occupancy differences" shape-rendering="crispEdges"><rect x="1" y="1" width="'+GRID.x+'" height="'+GRID.y+'" fill="#e8f0ed" stroke="#adc5bd" stroke-width=".12"/>';
 for(let y=0;y<GRID.y;y++)for(let x=0;x<GRID.x;x++){
  const i=idx(x,y,z),a=result.candidate[i],b=scene.truth[i],kind=a&&b?'good':a?'extra':b?'missed':null;
  if(kind){if(kind==='good')match++;else if(kind==='extra')extra++;else missed++;svg+='<rect x="'+(x+1)+'" y="'+(GRID.y-y)+'" width="1" height="1" fill="'+colors[kind]+'"/>'}
 }
 $('recon-slice-image').innerHTML=svg+'</svg>';
 $('recon-slice-note').textContent='At z = '+z+': '+match+' correctly occupied cells, '+extra+' extra cells, '+missed+' missed cells. This cross-section uses hidden truth only for evaluation.';
}
$('recon-slice').addEventListener('input',renderSlice);
function download(name,body,type){
 const url=URL.createObjectURL(new Blob([body],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
$('recon-regime').addEventListener('change',load);$('recon-seed').addEventListener('change',load);$('recon-next').addEventListener('click',()=>{$('recon-seed').value=seed()%99999+1;load()});$('recon-truth').addEventListener('change',render);
$('recon-obj').addEventListener('click',()=>download('vsi-'+scene.regime+'-'+scene.seed+'.obj',exportObj(result.candidate),'text/plain'));
$('recon-json').addEventListener('click',()=>{
 const encode=o=>({camera:o.camera,width:o.w,height:o.h,pixels:[...o.pixels],valid:[...o.valid]});
 download('vsi-3d-'+scene.regime+'-'+scene.seed+'.json',JSON.stringify({label:'Synthetic orthographic visual-hull experiment; no AI model',grid:GRID,seed:scene.seed,regime:scene.regime,observations:scene.views.map(encode),activeViews:[...enabled],holdout:encode(scene.holdout),candidate:[...result.candidate],evaluation:{voxelMetrics:result.voxelMetric,holdoutMetric:result.holdout,status:result.status,components:result.components,truthComponents:result.truthComponents},groundTruth:[...scene.truth]},null,2),'application/json')
});
const b=benchmark(),a=b.results.singleView,c=b.results.threeViews;
$('recon-metrics').innerHTML=[['Mean voxel IoU','macroIoU','Intersection over union with hidden voxel truth'],['Mean voxel precision','macroPrecision','Correct occupancy / inferred occupancy'],['Mean voxel recall','macroRecall','Recovered occupancy / true occupancy']].map(([title,key,caption])=>'<article class="metric"><h3>'+title+'</h3><div class="pair"><strong>'+pct(c[key])+'</strong><span>vs '+pct(a[key])+' single view</span></div><div class="bar"><i style="width:'+100*c[key]+'%"></i></div><p>'+caption+'</p></article>').join('');
$('recon-bias').textContent=c.consistent+' of '+c.cases+' three-view cases passed the 2D held-out threshold (IoU ≥90%); '+c.consistentButIoUBelow90+' of those still had 3D voxel IoU below 90%. This is a concrete demonstration that held-out silhouette agreement is not sufficient to guarantee 3D truth.';
$('recon-results').innerHTML=Object.entries(b.byRegime).map(([key,v])=>'<tr><td>'+REGIMES[key]+'</td><td>'+pct(v.singleView.macroIoU)+'</td><td>'+pct(v.threeViews.macroIoU)+'</td><td>'+v.threeViews.consistentButIoUBelow90+' / '+v.threeViews.consistent+'</td></tr>').join('');
load();
