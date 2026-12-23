"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const C=require("./core"),make=require("./illustration");
const palette=["#223f52","#527f88","#e8ac6d","#f3dfb0"];
const img=(w,h,px)=>({width:w,height:h,pixels:Uint8Array.from(px)});
const unpack=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
// Independent scalar reference: gathers prior error from four predecessor positions,
// unlike the implementation which scatters work into future positions.
function oracle(image,colors,diffusion) {
  const gamma=v=>v<=10 ? v/3294.6 : Math.pow((v/255+.055)/1.055,2.4);
  const mm=(r,v)=>r.map(row=>row.reduce((s,c,i)=>s+c*v[i],0));
  const A=[[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]];
  const B=[[.2104542553,.793617785,-.0040720468],[1.9779984951,-2.428592205,.4505937099],[.0259040371,.7827717662,-.808675766]];
  const ok=v=>mm(B,mm(A,v).map(Math.cbrt));
  const rgb=colors.map(unpack),linear=rgb.map(c=>c.map(gamma)),lab=linear.map(ok);
  const seen=new Map(),out=[],counts=colors.map(()=>0);
  for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
    const i=(y*image.width+x)*3;
    const sample=Array.from(image.pixels.slice(i,i+3),gamma);
    if(diffusion)for(const [xx,yy,q] of [[x-1,y,7],[x+1,y-1,3],[x,y-1,5],[x-1,y-1,1]]){
      const e=seen.get(xx+","+yy); if(e)e.forEach((v,c)=>sample[c]+=v*q/16);
    }
    const bounded=sample.map(v=>v<0?0:v>1?1:v),target=ok(bounded);
    const distances=lab.map(v=>Math.hypot(...v.map((n,k)=>n-target[k])));
    const pick=distances.indexOf(Math.min(...distances));
    out.push(...rgb[pick]);counts[pick]++;
    seen.set(x+","+y,bounded.map((v,k)=>v-linear[pick][k]));
  }
  return {out,counts};
}
test("sRGB endpoints and published OKLab reference primaries",()=>{
  assert.equal(C.lin(0),0);assert.equal(C.lin(255),1);
  assert.ok(Math.abs(C.lin(128)-.2158605)<1e-7);
  assert.ok(Math.abs(C.linearToLab([1,0,0])[0]-.6279554)<1e-7);
  assert.ok(Math.abs(C.linearToLab([1,1,1])[0]-1)<1e-7);
});
test("colors already in palette pass through both algorithms without loss",()=>{
  const a=img(4,1,palette.flatMap(unpack));
  for(const m of ["nearest","diffusion"]){const b=C.mapImage(a,palette,m);assert.deepEqual(b.pixels,a.pixels);assert.deepEqual(b.counts,[1,1,1,1]);assert.equal(C.metrics(a,b).pixelLabRmse,0);}
});
test("320 seed cases (both algorithms) agree with independent gather oracle",()=>{
  let seed=521033;const byte=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24;};
  for(let n=0;n<160;n++){
    const w=1+(byte()%9),h=1+(byte()%8),a=img(w,h,Array.from({length:w*h*3},byte));
    let colors=[];while(colors.length<3+n%4){const c="#"+Array.from({length:3},()=>byte().toString(16).padStart(2,"0")).join("");if(!colors.includes(c))colors.push(c);}
    for(const m of ["nearest","diffusion"]){const b=C.mapImage(a,colors,m),ref=oracle(a,colors,m==="diffusion");assert.deepEqual([...b.pixels],ref.out);assert.deepEqual(b.counts,ref.counts);}
  }
});
test("default estuary has smaller local tone error after diffusion",()=>{
  const a=make(),n=C.mapImage(a,palette,"nearest"),d=C.mapImage(a,palette,"diffusion");
  const mn=C.metrics(a,n),md=C.metrics(a,d);
  assert.deepEqual(n.counts,[3584,7712,2499,29]);assert.deepEqual(d.counts,[4017,7060,2252,495]);
  assert.ok(Math.abs(mn.localLinearRmse-8.843926641238536)<1e-9);
  assert.ok(md.localLinearRmse<mn.localLinearRmse*.5);
  assert.ok(mn.pixelLabRmse<md.pixelLabRmse);
});
test("counts match every actual output pixel; palette has no extra colors",()=>{
  for(const scene of ["orchard","estuary"])for(const m of ["nearest","diffusion"]){
    const a=make(scene),b=C.mapImage(a,palette,m),count=palette.map(()=>0);
    for(let p=0;p<b.pixels.length;p+=3){const hex="#"+[...b.pixels.slice(p,p+3)].map(n=>n.toString(16).padStart(2,"0")).join("");let i=palette.indexOf(hex);assert.ok(i>=0);count[i]++;}
    assert.deepEqual(count,b.counts);assert.equal(count.reduce((x,y)=>x+y),13824);
  }
});
test("block metric matches known black/white case, partial blocks weighted",()=>{
  const a=img(3,1,[0,0,0,255,255,255,255,255,255]),b=img(3,1,[255,255,255,0,0,0,0,0,0]);
  assert.ok(Math.abs(C.metrics(a,b,2).localLinearRmse-100/Math.sqrt(3))<1e-9);
  assert.ok(Math.abs(C.metrics(a,b,1).localLinearRmse-100)<1e-9);
});
test("deterministic synthetic scenes; diffusion doesn't mutate source or palette",()=>{
  const a=make("orchard"), before=a.pixels.slice(),colors=palette.slice();
  const b=C.mapImage(a,colors,"diffusion"),d=C.mapImage(make("orchard"),colors,"diffusion");
  assert.deepEqual(b.pixels,d.pixels);assert.deepEqual(a.pixels,before);assert.deepEqual(colors,palette);
});
test("invalid duplicate, malformed, short and oversized palettes rejected",()=>{
  for(const cs of [["#ABCDEF","#abcdef","#000000"],["bad","#9fa0a1","#121212"],palette.slice(0,2),[...palette,"#000000","#ffffff","#112233"]])assert.throws(()=>C.mapImage(img(1,1,[0,0,0]),cs,"nearest"));
});
test("unknown methods, bad shapes, dimensions, and metric block rejected",()=>{
  assert.throws(()=>C.mapImage(img(1,1,[0,0,0]),palette,"magic"));
  assert.throws(()=>C.mapImage({width:1,height:1,pixels:[300,0,0]},palette,"nearest"));
  assert.throws(()=>C.mapImage(img(2,1,[0,0,0]),palette,"nearest"));
  assert.throws(()=>C.mapImage({width:263000,height:1,pixels:[]},palette,"nearest"));
  assert.throws(()=>C.metrics(img(1,1,[0,0,0]),img(2,1,[0,0,0,0,0,0])));
  assert.throws(()=>C.metrics(img(1,1,[0,0,0]),img(1,1,[0,0,0]),0));
});
