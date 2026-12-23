// Controlled synthetic visual hull experiment. The input is rendered binary
// silhouette images with known orthographic cameras, not scalar measurements.
// No RGB photo reconstruction, learned model, depth estimation or camera recovery.
export const GRID={x:22,y:16,z:12};
export const CAMERAS={front:{w:GRID.x,h:GRID.z},side:{w:GRID.y,h:GRID.z},top:{w:GRID.x,h:GRID.y},diagonal:{w:GRID.x+GRID.y-1,h:GRID.z}};
export const REGIMES={
 separated:'Separated objects',aligned:'Aligned objects / ghost volume',concave:'Concave geometry',
 cavity:'Invisible interior cavity',occluded:'Known occlusion / unknown pixels',corrupted:'Corrupted silhouette',temporal:'Stale time-version view'
};
const {x:NX,y:NY,z:NZ}=GRID,N=NX*NY*NZ;
export const idx=(x,y,z)=>(z*NY+y)*NX+x;
export const coordinates=i=>[i%NX,Math.floor(i/NX)%NY,Math.floor(i/(NX*NY))];
const round=n=>Math.round(n*10000)/10000;
const seeded=seed=>{let state=seed>>>0;return()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}};
function cube(a,x,y,z,w,d,h,value=1){
  for(let k=z;k<z+h;k++)for(let j=y;j<y+d;j++)for(let i=x;i<x+w;i++)if(i>=0&&j>=0&&k>=0&&i<NX&&j<NY&&k<NZ)a[idx(i,j,k)]=value;
}
function geometry(seed,regime){
  const rand=seeded(seed);const wobble=Math.floor(rand()*2),h1=4+Math.floor(rand()*3),h2=3+Math.floor(rand()*3);
  const v=new Uint8Array(N);
  if(regime==='aligned'){
    cube(v,3,3,0,6,5,h1);cube(v,12,3,0,5,5,h2); // same side footprint; top view separates both
  }else if(regime==='concave'){
    cube(v,2,2,0,8,7,h1);cube(v,5,4,2,5,5,h1,0); // notch / hidden overhang
    cube(v,14,10,0,4,4,h2);
  }else if(regime==='cavity'){
    cube(v,2,2,0,8,7,7);cube(v,3,3,1,6,5,5,0); // all silhouettes of the hollow shell equal solid box
    cube(v,14,10,0,5,4,h2);
  }else{
    cube(v,2+wobble,2,0,6,5,h1);cube(v,13,10-wobble,0,5,4,h2);
    if(regime==='temporal')cube(v,13,8-wobble,0,5,2,h2); // actual extension absent in stale side capture
  }
  return v;
}
function projectPixel(camera,x,y,z){
 switch(camera){case 'front':return [x,z];case 'side':return [y,z];case 'top':return [x,y];case 'diagonal':return [x-y+NY-1,z];default:throw Error('Unknown camera')}
}
export function project(voxels,camera){
 const {w,h}=CAMERAS[camera],pixels=new Uint8Array(w*h),valid=new Uint8Array(w*h).fill(1);
 for(let i=0;i<N;i++)if(voxels[i]){
  const [u,v]=projectPixel(camera,...coordinates(i));pixels[v*w+u]=1;
 }
 return {camera,w,h,pixels,valid};
}
export function makeScene(seed=17,regime='separated'){
 if(!Number.isInteger(seed)||!(regime in REGIMES))throw Error('Invalid fixture');
 const truth=geometry(seed,regime);
 const views=['front','side','top'].map(c=>project(truth,c));
 const front=views[0];
 if(regime==='occluded'){
  // Missing stripe is explicitly marked unknown; not treated as empty background.
  for(let v=0;v<front.h;v++)for(let u=4;u<=7;u++){const i=v*front.w+u;front.valid[i]=0;front.pixels[i]=0}
 }
 if(regime==='corrupted'){
  // A false-negative image segment is presented as known background.
  for(let v=0;v<front.h;v++)for(let u=4;u<=6;u++)front.pixels[v*front.w+u]=0;
 }
 if(regime==='temporal'){
  const stale=new Uint8Array(truth);
  cube(stale,13,8-(seeded(seed)()<0.5?0:1),0,5,2,NZ,0);
  views[1]=project(stale,'side');
 }
 return {seed,regime,truth,views,holdout:project(truth,'diagonal')};
}
export function reconstruct(views){
 const out=new Uint8Array(N);
 if(!views.length)return out;
 // Orthographic visual hull: intersect every known-negative constraint. Unknown
 // pixels impose no restriction. Positive pixels alone do not establish depth.
 for(let i=0;i<N;i++){
  const xyz=coordinates(i);
  if(views.every(m=>{const [u,v]=projectPixel(m.camera,...xyz),j=v*m.w+u;return m.valid[j]===0||m.pixels[j]===1}))out[i]=1;
 }
 return out;
}
export function compare(a,b,valid=null){
 if(a.length!==b.length)throw Error('Dimensions differ');
 let tp=0,fp=0,fn=0;
 for(let i=0;i<a.length;i++){if(valid&&!valid[i])continue;if(a[i]&&b[i])tp++;else if(a[i])fp++;else if(b[i])fn++}
 const ratio=(n,d)=>d?round(n/d):null;
 return {tp,fp,fn,iou:ratio(tp,tp+fp+fn),precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn)};
}
export function components(grid){
 const labels=new Uint16Array(N),sizes=[];let id=0;
 for(let i=0;i<N;i++)if(grid[i]&&!labels[i]){
  id++;let queue=[i],size=0;labels[i]=id;
  for(let q=0;q<queue.length;q++){
   const [x,y,z]=coordinates(queue[q]);size++;
   for(const [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
    const a=x+dx,b=y+dy,c=z+dz;if(a<0||b<0||c<0||a>=NX||b>=NY||c>=NZ)continue;
    const j=idx(a,b,c);if(grid[j]&&!labels[j]){labels[j]=id;queue.push(j)}
   }
  }
  sizes.push(size);
 }
 return {labels,sizes,count:id};
}
export function assess(scene,views){
 const candidate=reconstruct(views),voxelMetric=compare(candidate,scene.truth),holdout=compare(project(candidate,'diagonal').pixels,scene.holdout.pixels,scene.holdout.valid);
 const count=components(candidate),truthCount=components(scene.truth).count;
 const enough=new Set(views.map(v=>v.camera)).size>=3;const coverage=holdout.iou??0;
 // Separate diagnostic consistency from acceptance. No certified geometry.
 const status=!enough?'insufficient':coverage<.90?'mismatch':'consistent';
 return {candidate,voxelMetric,holdout,components:count.count,truthComponents:truthCount,status,occupied:count.sizes.reduce((a,b)=>a+b,0)};
}
function aggregate(rs){
 const sum=key=>rs.reduce((n,r)=>n+r.voxelMetric[key],0),tp=sum('tp'),fp=sum('fp'),fn=sum('fn');
 const mean=key=>round(rs.reduce((n,r)=>n+(r[key]??0),0)/rs.length);
 const metric=key=>round(rs.reduce((n,r)=>n+(r.voxelMetric[key]??0),0)/rs.length);
 const accepted=rs.filter(r=>r.status==='consistent');
 return {cases:rs.length,macroIoU:metric('iou'),macroPrecision:metric('precision'),macroRecall:metric('recall'),microIoU:round(tp/(tp+fp+fn)),meanComponents:mean('components'),consistent:accepted.length,
   consistentButIoUBelow90:accepted.filter(r=>(r.voxelMetric.iou??0)<.90).length,mismatch:rs.filter(r=>r.status==='mismatch').length,insufficient:rs.filter(r=>r.status==='insufficient').length};
}
export function benchmark(start=101,n=12){
 const groups=Object.keys(REGIMES).map(regime=>{
  const fixtures=Array.from({length:n},(_,i)=>makeScene(start+i,regime));
  return {regime,first:fixtures.map(s=>assess(s,[s.views[0]])),all:fixtures.map(s=>assess(s,s.views))};
 });
 return {label:'Synthetic rendered orthographic masks with known cameras and voxel truth; no AI model',startSeed:start,seedsPerRegime:n,grid:GRID,
 results:{singleView:aggregate(groups.flatMap(g=>g.first)),threeViews:aggregate(groups.flatMap(g=>g.all))},
 byRegime:Object.fromEntries(groups.map(g=>[g.regime,{singleView:aggregate(g.first),threeViews:aggregate(g.all)}]))};
}
const FACES=[
 {n:[1,0,0],v:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]},
 {n:[-1,0,0],v:[[0,0,0],[0,0,1],[0,1,1],[0,1,0]]},
 {n:[0,1,0],v:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]]},
 {n:[0,-1,0],v:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]},
 {n:[0,0,1],v:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]},
 {n:[0,0,-1],v:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]]}
];
export function meshFaces(grid,visibleOnly=false){
 const {labels}=components(grid),faces=[];
 for(let i=0;i<N;i++)if(grid[i]){
  const [x,y,z]=coordinates(i);
  for(const {n,v} of FACES){
   if(visibleOnly&&n.some(d=>d<0))continue;
   const a=x+n[0],b=y+n[1],c=z+n[2];
   if(a>=0&&b>=0&&c>=0&&a<NX&&b<NY&&c<NZ&&grid[idx(a,b,c)])continue;
   faces.push({normal:n,component:labels[i],depth:x+y+z,vertices:v.map(([dx,dy,dz])=>[x+dx,y+dy,z+dz])});
  }
 }
 return faces;
}
export function exportObj(grid){
 const faces=meshFaces(grid).sort((a,b)=>a.component-b.component);
 let last=-1,i=1,output=['# Synthetic visual hull boundary mesh; units: voxel cells','# Connected components, not semantic labels. Geometry may be ambiguous.'];
 for(const f of faces){
  if(f.component!==last){last=f.component;output.push('g component_'+last)}
  for(const p of f.vertices)output.push('v '+p.join(' '));
  output.push('f '+[i,i+1,i+2,i+3].join(' '));i+=4;
 }
 return output.join('\n')+'\n';
}
