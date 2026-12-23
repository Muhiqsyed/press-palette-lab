/* Deterministic fields; no photos or external assets. */
(function(root,factory){
  if(typeof module==="object" && module.exports) module.exports=factory();
  else root.makeIllustration=factory();
})(typeof globalThis==="undefined"?this:globalThis,function(){
  return function(scene="estuary") {
    const width=144,height=96,pixels=new Uint8Array(width*height*3);
    const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*Math.max(0,Math.min(1,t)));
    for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
      const X=x/width,Y=y/height;
      let c;
      if(scene==="orchard") {
        c=mix([235,209,156],[97,126,108],Y);
        const hill=.51+.045*Math.sin(X*13);
        if(Y>hill) c=mix([160,165,105],[42,84,65],(Y-hill)/.49);
        for(const [cx,cy,r] of [[.18,.34,.142],[.47,.31,.18],[.77,.38,.13]]) {
          if(Math.abs(X-cx)<.014 && Y>cy && Y<.79) c=mix([118,73,45],[64,54,44],Y);
          const dx=(X-cx)*1.35,dy=Y-cy;
          if(dx*dx+dy*dy < r*r) {
            const f=(dx*dx+dy*dy)/(r*r),glow=(1-Y)*.4+(1-f)*.35;
            c=mix([37,77,61],[202,174,90],glow);
            if((x*17+y*23)%67<3)c=[211,100,62];
          }
        }
      } else {
        c=mix([36,73,104],[245,190,131],Y/.58);
        const sun=(X-.71)**2*2.25+(Y-.28)**2;
        if(sun<.12**2)c=mix([238,118,66],[255,226,143],1-Math.sqrt(sun)/.12);
        const ridge1=.48+.07*Math.sin(12*X)+.028*Math.cos(34*X);
        const ridge2=.60+.075*Math.sin(7*X+1)+.025*Math.cos(23*X);
        if(Y>ridge1)c=mix([139,155,149],[72,112,122],(Y-ridge1)/.52);
        if(Y>ridge2)c=mix([75,112,113],[27,66,77],(Y-ridge2)/.4);
        const riverCenter=.52+.20*Math.sin((Y-.61)*9),riverHalf=.012+Math.max(0,Y-.60)*.54;
        if(Y>.60 && Math.abs(X-riverCenter)<riverHalf)
          c=mix([205,184,150],[88,146,157],.46+.30*Math.sin(Y*49)+.24*(Y-.6)/.4);
        if(Y>.84+.05*Math.cos(X*17) && Math.abs(X-riverCenter)>riverHalf*.9)c=mix([35,71,63],[52,89,61],X);
        if(Y>.83 && (x*19+y*11)%59<2 && Math.abs(X-riverCenter)>riverHalf)c=[130,158,99];
      }
      const i=(y*width+x)*3;
      // Gentle deterministic texture; every channel stays an RGB byte.
      const grain=((x*31+y*53)%9)-4;
      for(let k=0;k<3;k++)pixels[i+k]=Math.round(Math.max(0,Math.min(255,c[k]+grain)));
    }
    return {width,height,pixels};
  };
});
