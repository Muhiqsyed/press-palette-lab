"use strict";
const fs=require("node:fs"),path=require("node:path");
const read=name=>fs.readFileSync(path.join(__dirname,name),"utf8");
let html=read("template.html");
for(const [marker,name] of [["CSS","style.css"],["CORE","core.js"],["ILLUSTRATION","illustration.js"],["APP","app.js"]]){
  const content=read(name);
  if(/<\/script/i.test(content) && name.endsWith(".js")) throw new Error("Unexpected script terminator in "+name);
  html=html.replace("/* "+marker+" */",()=>content);
}
fs.writeFileSync(path.join(__dirname,"index.html"),html);
console.log("Built standalone index.html");
