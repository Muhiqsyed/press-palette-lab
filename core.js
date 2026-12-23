/* Pure, dependency-free RGB palette mapping. */
(function(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.PaletteLab = api;
})(typeof globalThis === "undefined" ? this : globalThis, function() {
  "use strict";
  const clip = x => Math.max(0, Math.min(1, x));
  const lin = n => { const x = n / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; };
  const rgbToLinear = rgb => rgb.map(lin);
  function linearToLab([r,g,b]) {
    const l = Math.cbrt(.4122214708*r + .5363325363*g + .0514459929*b);
    const m = Math.cbrt(.2119034982*r + .6806995451*g + .1073969566*b);
    const s = Math.cbrt(.0883024619*r + .2817188376*g + .6299787005*b);
    return [.2104542553*l + .793617785*m - .0040720468*s,
            1.9779984951*l - 2.428592205*m + .4505937099*s,
            .0259040371*l + .7827717662*m - .808675766*s];
  }
  const d2 = (a,b) => (a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
  function validatePalette(colors) {
    if (!Array.isArray(colors) || colors.length < 3 || colors.length > 6) throw new Error("Choose 3–6 distinct colors.");
    if (!colors.every(c => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c))) throw new Error("Use six-digit RGB hex colors, e.g. #426d78.");
    const normalized = colors.map(c=>c.toLowerCase());
    if (new Set(normalized).size !== colors.length) throw new Error("Palette contains duplicate colors. Choose distinct colors.");
    return normalized;
  }
  function parse(c) { return [1,3,5].map(i=>parseInt(c.slice(i,i+2),16)); }
  function validate(image) {
    if (!image || !Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width < 1 || image.height < 1 || image.width*image.height > 262144) throw new Error("Image dimensions must describe 1–262,144 pixels.");
    if (!image.pixels || image.pixels.length !== image.width*image.height*3 || !Array.from(image.pixels).every(x => Number.isInteger(x) && x >=0 && x <=255)) throw new Error("Image must contain one RGB byte triplet per pixel.");
  }
  // Flat RGB triplets, no alpha.
  function mapImage(image, colors, method) {
    validate(image);
    const palette = validatePalette(colors);
    if (method !== "nearest" && method !== "diffusion") throw new Error("Unknown mapping method.");
    const {width:w,height:h,pixels} = image;
    const rgb = palette.map(parse), linear = rgb.map(rgbToLinear), labs = linear.map(linearToLab);
    const work = Float64Array.from(pixels, lin);
    const out = new Uint8Array(pixels.length), counts = new Array(colors.length).fill(0);
    const diffuse = (x,y,error,k) => {
      if (x<0 || x>=w || y<0 || y>=h) return;
      const i=3*(y*w+x);
      for(let c=0;c<3;c++) work[i+c] += error[c]*k;
    };
    for (let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const i=3*(y*w+x);
      const sample = [clip(work[i]),clip(work[i+1]),clip(work[i+2])];
      const lab = linearToLab(sample);
      let best=0, distance=d2(lab,labs[0]);
      for(let p=1;p<labs.length;p++) {
        const candidate=d2(lab,labs[p]);
        if(candidate<distance) { best=p; distance=candidate; }
      }
      out.set(rgb[best],i); counts[best]++;
      if (method==="diffusion") {
        const err=sample.map((v,c)=>v-linear[best][c]);
        diffuse(x+1,y,err,7/16);
        diffuse(x-1,y+1,err,3/16);
        diffuse(x,y+1,err,5/16);
        diffuse(x+1,y+1,err,1/16);
      }
    }
    return {width:w,height:h,pixels:out,method,palette,counts};
  }
  // Pixel metric: root mean square Euclidean OKLab error (scaled by 100).
  // Block metric: RMSE of linear RGB mean in nonoverlapping 4x4 blocks; edge blocks weighted by pixel count.
  function metrics(original, mapped, block=4) {
    validate(original); validate(mapped);
    if (original.width!==mapped.width || original.height!==mapped.height) throw new Error("Image dimensions must match.");
    if (!Number.isInteger(block) || block<1 || block>64) throw new Error("Block side must be an integer from 1 to 64.");
    const {width:w,height:h,pixels:a}=original, b=mapped.pixels;
    const aLin=Float64Array.from(a,lin), bLin=Float64Array.from(b,lin);
    let pixelSum=0,blockSum=0;
    for(let i=0;i<a.length;i+=3) pixelSum+=d2(linearToLab(aLin.slice(i,i+3)),linearToLab(bLin.slice(i,i+3)));
    for(let y=0;y<h;y+=block) for(let x=0;x<w;x+=block) {
      let n=0, sum=[0,0,0];
      for(let yy=y;yy<Math.min(y+block,h);yy++) for(let xx=x;xx<Math.min(x+block,w);xx++) {
        const i=3*(yy*w+xx);n++;
        for(let c=0;c<3;c++) sum[c]+=aLin[i+c]-bLin[i+c];
      }
      blockSum+=sum.reduce((s,t)=>s+(t/n)**2,0)*n;
    }
    return {pixelLabRmse:100*Math.sqrt(pixelSum/(w*h)),localLinearRmse:100*Math.sqrt(blockSum/(3*w*h)),blockSide:block};
  }
  return {lin,linearToLab,validatePalette,mapImage,metrics};
});
