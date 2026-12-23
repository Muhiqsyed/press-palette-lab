(function(){
  "use strict";
  const $=id=>document.getElementById(id);
  const presets={coastal:["#223f52","#527f88","#e8ac6d","#f3dfb0"],earth:["#344c39","#789070","#bda86e","#d87549","#f4dfb8"],mono:["#282c31","#90969a","#f5f4ee"]};
  const extras=["#b45c47","#8b778e","#465644","#d8b14b","#141a1e","#f6f7ee"];
  let palette=presets.coastal.slice(), data=null;
  function swatches(){
    $("swatches").replaceChildren();
    palette.forEach((value,i)=>{
      const row=document.createElement("div");row.className="swatch";
      const picker=document.createElement("input");picker.type="color";picker.value=/^#[\da-f]{6}$/i.test(value)?value:"#000000";picker.setAttribute("aria-label","Choose color "+(i+1));
      const input=document.createElement("input");input.type="text";input.value=value;input.maxLength=7;input.spellcheck=false;input.setAttribute("aria-label","Hex color "+(i+1));
      function edit(v){palette[i]=v;$("preset").value="custom";render();}
      picker.addEventListener("input",()=>{input.value=picker.value;edit(picker.value);});
      input.addEventListener("input",()=>{if(/^#[\da-f]{6}$/i.test(input.value))picker.value=input.value;edit(input.value);});
      row.append(picker,input);$("swatches").append(row);
    });
    $("add").disabled=palette.length>=6;$("remove").disabled=palette.length<=3;
  }
  function draw(id,image){
    const c=$(id),ctx=c.getContext("2d"); c.width=image.width;c.height=image.height;
    const d=ctx.createImageData(image.width,image.height);
    for(let i=0,j=0;i<image.pixels.length;i+=3,j+=4){d.data[j]=image.pixels[i];d.data[j+1]=image.pixels[i+1];d.data[j+2]=image.pixels[i+2];d.data[j+3]=255;}
    ctx.putImageData(d,0,0);
  }
  function blank(){
    for(const k of ["nearest","diffusion"]){const c=$(k); c.getContext("2d").clearRect(0,0,c.width,c.height);$(k+"Pixel").textContent="—";$(k+"Local").textContent="—";$(k+"Bands").replaceChildren();}
    $("counts").replaceChildren();$("verdict").textContent="Choose a valid palette to produce both proofs."; data=null;
    $("png").disabled=$("json").disabled=true;
  }
  function render(){
    $("downloadStatus").textContent="";
    const source=makeIllustration($("scene").value);draw("source",source);
    try{
      const normalized=PaletteLab.validatePalette(palette);
      const nearest=PaletteLab.mapImage(source,normalized,"nearest"), diffusion=PaletteLab.mapImage(source,normalized,"diffusion");
      const ms={nearest:PaletteLab.metrics(source,nearest),diffusion:PaletteLab.metrics(source,diffusion)};
      data={nearest,diffusion,metrics:ms,scene:$("scene").value};
      $("error").textContent="";$("png").disabled=$("json").disabled=false;
      for(const [name,mapped] of Object.entries({nearest,diffusion})){
        draw(name,mapped);$(name+"Pixel").textContent=ms[name].pixelLabRmse.toFixed(2);$(name+"Local").textContent=ms[name].localLinearRmse.toFixed(2);
        $(name+"Bands").replaceChildren();
        mapped.palette.forEach((c,i)=>{const segment=document.createElement("span");segment.style.backgroundColor=c;segment.style.width=(100*mapped.counts[i]/(source.width*source.height))+"%";segment.title=c+" · "+mapped.counts[i]+" pixels";$(name+"Bands").append(segment);});
      }
      $("counts").replaceChildren();
      normalized.forEach((c,i)=>{const row=document.createElement("tr"),color=document.createElement("td"),chip=document.createElement("span");chip.className="chip";chip.style.backgroundColor=c;color.append(chip,c);row.append(color);for(const p of [nearest,diffusion]){const td=document.createElement("td");td.textContent=p.counts[i].toLocaleString("en-US");row.append(td);}$("counts").append(row);});
      const n=ms.nearest.localLinearRmse,d=ms.diffusion.localLinearRmse;
      if(n-d>.005)$("verdict").textContent="Diffusion reduces local tone error by "+(100*(n-d)/n).toFixed(1)+"%. Compare its grain with the flatter proof; the best choice depends on the intended style.";
      else if(d-n>.005)$("verdict").textContent="This palette produces lower local tone error with flat color. Diffusion is not always an improvement.";
      else $("verdict").textContent="The proofs have nearly equal local tone error. Choose the texture that suits the artwork.";
    }catch(e){$("error").textContent=e.message;blank();}
  }
  function download(blob,name){const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);$("downloadStatus").textContent="Download prepared: "+name;}
  $("png").addEventListener("click",()=>{if(!data)return;const m=$("method").value,scene=data.scene;
    $(m).toBlob(blob=>{if(blob)download(blob,scene+"-"+m+".png");else $("downloadStatus").textContent="PNG creation failed.";}, "image/png");});
  $("json").addEventListener("click",()=>{if(!data)return;const m=$("method").value,p=data[m];const report={format:"press-palette-lab/v1",source:data.scene,width:p.width,height:p.height,exportProof:m,palette:p.palette.map((color,i)=>({color,nearestPixels:data.nearest.counts[i],diffusionPixels:data.diffusion.counts[i]})),metrics:data.metrics,model:"sRGB → linear RGB → OKLab nearest; optional Floyd–Steinberg linear residual, clipped sample, no edge renormalization",limitations:"Synthetic RGB digital approximation only; no ICC/CMYK or physical printing guarantees."};download(new Blob([JSON.stringify(report,null,2)+"\n"],{type:"application/json"}),data.scene+"-palette.json");});
  $("scene").addEventListener("change",render);
  $("preset").addEventListener("change",()=>{if(presets[$("preset").value])palette=presets[$("preset").value].slice();swatches();render();});
  $("add").addEventListener("click",()=>{if(palette.length<6){palette.push(extras.find(c=>!palette.some(p=>p.toLowerCase()===c)));$("preset").value="custom";swatches();render();}});
  $("remove").addEventListener("click",()=>{if(palette.length>3){palette.pop();$("preset").value="custom";swatches();render();}});
  swatches();render();
})();
