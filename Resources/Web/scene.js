// Original Peak District, Silk and Contour scenes from the approved preview.
const systemDark=matchMedia('(prefers-color-scheme:dark)'), scenes=new Map()
const W=1024,H=576
let mode='sun'
const pick=(a,b,c)=>mode==='night'?c:mode==='rain'?b:a
const view={node:document.querySelector('.nd'),canvas:document.querySelector('.nd-art')}
  function paint(view){
    const el=view.canvas,ctx=el.getContext("2d"),dark=systemDark.matches||mode==="night";
    ctx.setTransform(2,0,0,2,0,0);
    let seed=495;
    function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    function gradient(x,y,x1,y1,stops){
      const g=ctx.createLinearGradient(x,y,x1,y1);stops.forEach((col,i)=>g.addColorStop(i/(stops.length-1),col));return g
    }
    function box(col,x=0,y=0,w=W,h=H){ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}
    function orb(x,y,r,col){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=col;ctx.fill()}
    function light(x,y,r,col){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.substring(0,7)+"00");box(g)}
    function stroke(path,col,w){ctx.lineWidth=w;ctx.strokeStyle=col;ctx.stroke(path)}
    function fill(path,col){ctx.fillStyle=col;ctx.fill(path)}
    function stars(){
      if(mode!=="night")return;
      for(let i=0;i<230;i++)orb(rnd()*W,rnd()*340,.22+rnd()*.77,"rgba(238,246,255,"+(.24+rnd()*.66)+")")
    }
    if(view.id==="peak"){
      const sky=pick(["#6aa5c1","#a6d6da","#ffe3b8","#ffc09b"],["#557187","#93aab6","#cad7d4","#d8d1c3"],["#0a1733","#20366b","#76578b","#df9694"]);
      box(gradient(0,0,0,315,sky));stars();
      const sx=185,sy=82;
      if(mode!=="rain"){
        light(sx,sy,200,pick("#ffdfa6ef","","#a3cafa65"));light(sx,sy,66,pick("#fff8ccff","","#d3e0ff91"));
        orb(sx,sy,mode==="sun"?23:17,pick("#fffde9","","#fcf7df"));
      }
      for(let i=0;i<70;i++){
        const x=rnd()*W,y=42+rnd()*172-20*Math.cos(x/220),d=25+rnd()*155;
        ctx.save();ctx.translate(x,y);ctx.scale(1,.035+rnd()*.07);
        light(0,0,d,pick("#fff9ed36","#d3e1e331","#ffcee517"));ctx.restore()
      }
      if(mode==="sun"){
        for(let i=0;i<8;i++){
          const x=793+i*12+rnd()*7,y=60+Math.sin(i/2)*11+rnd()*11;
          const wing=2.1+rnd()*2.7,p=new Path2D();
          p.moveTo(x-wing,y-1);p.quadraticCurveTo(x-.8,y-1.6,x,y+1);p.quadraticCurveTo(x+.8,y-1.5,x+wing,y-2);
          stroke(p,"#214652a6",.95)
        }
      }
      function pine(x,y,size,col){
        const shape=new Path2D();
        shape.moveTo(x,y-size);
        for(let j=1;j<=7;j++){
          const u=j/7;shape.lineTo(x+u*size*(.12+rnd()*.13),y-size*(1-u));shape.lineTo(x+u*size*.075,y-size*(1-u)-size*.05)
        }
        shape.lineTo(x,y+size*.1);
        for(let j=7;j>=1;j--){
          const u=j/7;shape.lineTo(x-u*size*(.11+rnd()*.12),y-size*(1-u));shape.lineTo(x-u*size*.065,y-size*(1-u)-size*.14)
        }
        shape.closePath();fill(shape,col)
      }
      const hills=pick(["#b4988b","#8c8893","#627d88","#36616b","#214957","#143941","#082b34"],["#a2a8ad","#8297a1","#587783","#395c6c","#244554","#19343e","#0b212c"],["#655276","#454773","#2b3d63","#1b3154","#112247","#091735","#070f23"]);
      function ridge(i,base,noise,trees=0){
        const pts=[];let n=0;
        for(let x=0;x<=W;x++){
          n=.91*n+(rnd()-.5)*noise;
          pts.push(base(x)+n+noise*(1.7*Math.sin(x*.11+i)+.9*Math.cos(x*.29)))
        }
        const p=new Path2D();p.moveTo(0,H);pts.forEach((v,x)=>p.lineTo(x,v));p.lineTo(W,H);p.closePath();
        const col=hills[i],a=Math.min(...pts);
        fill(p,gradient(0,a,0,a+160,[col,hills[Math.min(i+1,6)]]));
        if(trees)for(let x=0;x<W;x+=.75+rnd()*trees*.16)pine(x,pts[Math.floor(x)]+1,(.17+rnd()*.9)*trees,col);
      }
      ridge(0,x=>203+22*Math.sin(x*.017)+16*Math.cos(x*.038)+7*Math.sin(x*.061),1.35);
      ridge(1,x=>227-35*Math.cos(x*.013)-28*Math.cos(x*.006)+8*Math.sin(x*.031),.8);
      ridge(2,x=>237-95*Math.cos((x+87)*.006)+10*Math.sin(x*.029),.76,4);
      ridge(3,x=>286+68*Math.cos((x-430)*.006)+17*Math.sin(x*.012),.6,12);
      ridge(4,x=>316+76*Math.sin(x*.006-1.3)+19*Math.cos(x*.014+1),.61,20);
      const lake=pick(["#f2c397","#f7ddb2","#9cc4c3","#588d9c"],["#c2cbc9","#99b5c0","#7e9ba5","#406579"],["#c48788","#936485","#505990","#253661"]);
      box(gradient(0,365,0,H,lake),0,365,W,H-365);
      for(let i=0;i<780;i++){
        const x=rnd()*W,y=365+rnd()*218;
        box(i%2?"#f8fcff2b":"#16395d1a",x,y,rnd()*38+3,.3+rnd()*.7)
      }
      const bank=new Path2D("M0 335 Q185 424 369 440 Q198 457 0 449Z M1024 319Q826 410 666 420Q877 431 1024 421Z");
      fill(bank,hills[4]);
      ridge(5,x=>416+174*Math.sin(x*.004-.38)+22*Math.sin(x*.009)+57*(x/W),.8,28);
      ridge(6,x=>489+162*Math.sin(x*.0035-.2)+23*Math.sin(x*.009),.55,54);
      for(let i=0;i<32;i++){
        const x=rnd()*105,side=i%2?x:W-x;
        pine(side,H+6,rnd()*100+117-x*.69,hills[6])
      }
      for(let j=0;j<140;j++){
        const x=260+rnd()*465,y=518+rnd()*58;
        if(y<540&&x>390&&x<660)continue;
        box(mode==="night"?"#edd0f74d":"#fff5cb80",x,y,2+rnd()*14,.5+rnd()*.75)
      }
      light(190,138,345,pick("#fec8895b","#94b7c81a","#1a467d1a"));
    }else if(view.id==="silk"){
      const bright=pick(["#c3cafa","#e4d6ff","#a1dcd9"],["#94b5d4","#b9d6ef","#c4c4de"],["#131532","#382856","#23405a"]);
      box(gradient(0,0,W,H,bright));
      light(180,70,440,pick("#ffddbfef","#cbfff6da","#d4b1ff70"));
      light(700,480,515,pick("#f8a6e5ef","#66a7fedb","#349affb0"));
      const ribbons=pick([
        ["#ffeabd","#ff96ab","#b75bcc","#9876ff","#fbe6ff"],
        ["#f8f6ff","#8d7aff","#5644da","#f4b4e5","#ffddc8"],
        ["#f7fffc","#2fc0ec","#2d69da","#637dff","#ccf3ff"],
        ["#ffedff","#eabaff","#ce89fa","#6257db","#fbe9ff"]
      ],[
        ["#d8fffb","#77b3d3","#7291da","#a2bcf5","#e1f9ff"],
        ["#f1fcff","#6c83bc","#304c9c","#bcade0","#d8f1fa"],
        ["#e1ffff","#70d0d7","#2676a9","#57a5e1","#d1f1fb"],
        ["#ddebfd","#aff5fa","#6d89fc","#4361a8","#d3faff"]
      ],[
        ["#febed9","#b23b78","#3e2362","#2b397c","#7696ff"],
        ["#9283ff","#33296e","#22174c","#552254","#d29dfe"],
        ["#acfdff","#2377d0","#12396e","#273db0","#83fcfc"],
        ["#b4d5ff","#6059de","#3f1a75","#28185b","#d68aea"]
      ]);
      function silkBand(index,path,gradientCoords,edge){
        const p=new Path2D(path),g=gradient(...gradientCoords,ribbons[index]);fill(p,g);
        stroke(p,edge,1.7);ctx.save();ctx.clip(p);
        for(let i=1;i<55;i++){
          ctx.save();ctx.translate(0,i*.55);stroke(p,"rgba(255,255,255,"+(.23/(i+1))+")",1.8);ctx.restore()
        }
        ctx.restore();
      }
      silkBand(0,"M-20 15 C152 237 298 -155 572 93 S919 232 1070 -135 L1070 450 Q749 614 445 334 T-40 251Z",[138,-5,451,400],"#ffffffb0");
      silkBand(1,"M-22 152 C196 -53 233 -5 412 239 S838 566 1081 149 L1092 607 L-22 662Z",[104,0,626,656],"#f9fcffaa");
      silkBand(2,"M-54 554 C191 621 312 577 518 323 S920 -93 1087 157 L1042 699 L-40 678Z",[685,41,963,534],"#f2ffffdc");
      silkBand(3,"M-12 410 C292 334 407 681 736 525 Q910 454 1098 186 L1124 610 L-13 665Z",[239,643,921,305],"#f7edffe6");
      light(822,21,265,mode==="night"?"#7dedea5d":"#eaffffd9");
      light(273,502,200,mode==="night"?"#ea41ff42":"#ffd4ee8c");
      stars();
    }else{
      const paper=dark?pick(["#202d2e","#414943","#172420"],["#102832","#3c4d55","#142426"],["#111822","#2e3344","#131c23"]):pick(["#e7e7d9","#d2c8b7","#a5b6af"],["#bcc6ca","#d1dad5","#90a6af"],[]);
      box(gradient(0,0,W,H,paper));
      light(205,98,424,dark?pick("#cd894b90","#779db19b","#676a9b9f"):pick("#ffdaa4db","#edeeddc9",""));
      light(903,387,335,dark?"#1e6a6540":"#a9c8bc94");
      for(let i=0;i<124;i++){
        const path=new Path2D(),u=i/124;
        for(let x=-15;x<W+28;x+=4){
          const y=-450+1490*u+Math.sin(x*.007+5.9*u)*135+Math.sin(x*.012+1.2-4.1*u)*59+Math.sin(x*.023+4*u)*13+7*Math.sin(x*.041+8*u);
          if(x===-15)path.moveTo(x,y);else path.lineTo(x,y)
        }
        stroke(path,dark?(i%6?"#f5e4ce36":"#ffecd658"):(i%6?"#273c343b":"#273c3456"),i%6?.6:1)
      }
    }
    const noise=ctx.getImageData(0,0,el.width,el.height),pixels=noise.data;
    for(let i=0;i<pixels.length;i+=4){const n=(rnd()-.5)*(view.id==="contour"?13:7);pixels[i]+=n;pixels[i+1]+=n;pixels[i+2]+=n}
    ctx.putImageData(noise,0,0)
  }

export function backdrop(id,sky,reduce=false) {
  const {node,canvas}=view
  mode=sky
  const key=id+"/"+sky+"/"+systemDark.matches
  if (reduce) { view.fade?.cancel(); node.querySelector('.nd-rain').getAnimations().forEach(a=>a.cancel()) }
  if(view.scene===key)return
  const motion=!reduce&&!!view.scene&&node.offsetWidth>0
  view.scene=key
  node.dataset.sky=sky
  const q=selector=>node.querySelector(selector)
    const drops=q(".nd-rain");
    drops.replaceChildren();
    drops.getAnimations().forEach(a=>a.cancel());
    if(mode==="rain"&&id==="peak"){
      const rain=document.createDocumentFragment();
      for(let i=0;i<78;i++){
        const drop=document.createElement("i");
        drop.style.cssText="top:"+((i*41.537)%103-3)+"%;left:"+((i*7.97)%104)+"%;opacity:"+(i%8+1)/10+";height:"+(10+i%12)+"px";
        rain.append(drop);
      }
      drops.append(rain);
      if(motion)drops.animate([{opacity:0,transform:"translate(13px,-65px)"},{opacity:.9,offset:.37},{opacity:1,transform:"none"}],{duration:820,easing:"ease-out"});
    }
    if(view.fade){view.fade.cancel();view.fade=null}
    if(view.before){view.before.remove();view.before=null}
    if(motion){
      const old=canvas.cloneNode(false);
      old.getContext("2d").drawImage(canvas,0,0);canvas.after(old);
      view.before=old;
      const fade=old.animate([{opacity:1},{opacity:0}],{duration:440,easing:"ease-in-out"});
      view.fade=fade;
      const cleanup=()=>{old.remove();if(view.fade===fade){view.fade=null;view.before=null}};
      fade.finished.then(cleanup,cleanup);

    }
    let artwork=scenes.get(key);
    if(!artwork){
      artwork=canvas.cloneNode(false);
      paint({id,canvas:artwork});
      if(scenes.size>=3)scenes.delete(scenes.keys().next().value);
    }
    scenes.delete(key);scenes.set(key,artwork);
    canvas.getContext("2d").drawImage(artwork,0,0);
  }
export function thumbnail(id,thumb) {
  const key=id+"/"+mode+"/"+systemDark.matches
  if(!scenes.has(key)){
    const canvas=view.canvas.cloneNode(false)
    paint({id,canvas})
    if(scenes.size>=3)scenes.delete(scenes.keys().next().value)
    scenes.set(key,canvas)
  }
  thumb.getContext('2d').drawImage(scenes.get(key),0,0,thumb.width,thumb.height)
}
