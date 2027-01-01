import * as T from 'three'
export const PI=Math.PI,V=T.Vector3
let seed=12532
export function rnd(a=0,b=1){seed=Math.imul(seed,1664525)+1013904223|0;return a+(b-a)*(seed>>>0)/4294967296}
export const pick=arr=>arr[Math.floor(rnd(0,arr.length))]
export function paint(w,h,fn,repeat=true){
 const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d')
 fn(ctx,w,h)
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace
 if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.anisotropy=4
 return tex
}
export function grain(ctx,w,h,amount){
 const p=ctx.getImageData(0,0,w,h),d=p.data
 for(let i=0;i<d.length;i+=4){
  const f=rnd(-amount,amount)
  for(let j=0;j<3;j++)d[i+j]+=f
 }
 ctx.putImageData(p,0,0)
}
export function noise(ctx,w,h,steps){
 for(const [size,amount] of steps){
  const c=document.createElement('canvas');c.width=w/size;c.height=h/size
  const x=c.getContext('2d')
  x.fillStyle='#808080';x.fillRect(0,0,w,h);grain(x,c.width,c.height,128)
  ctx.globalAlpha=amount;ctx.drawImage(c,0,0,w,h)
 }
 ctx.globalAlpha=1
}
export function lines(ctx,pts,c,sz=1){
 ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);ctx.strokeStyle=c;ctx.lineWidth=sz;ctx.stroke()
}
export const wood=paint(256,512,(c,w,h)=>{
 c.fillStyle='#eee1d2';c.fillRect(0,0,w,h)
 for(let i=0;i<640;i++){
  const x=rnd(w),y=rnd(-300,h)
  c.fillStyle=pick(['#431f1022','#31181818','#ffffff28']);c.fillRect(x,y,rnd(1,4),rnd(30,500))
 }
 grain(c,w,h,16)
})
export const rock=paint(256,256,(c,w,h)=>{c.fillStyle='#dddddf';c.fillRect(0,0,w,h);noise(c,w,h,[[32,.3],[8,.16],[2,.1]]);grain(c,w,h,16)})
export const glow=paint(128,128,c=>{
 const g=c.createRadialGradient(64,64,0,64,64,64)
 for(const [t,a] of [[0,1],[.17,.58],[.38,.21],[.7,.06],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')')
 c.fillStyle=g;c.fillRect(0,0,128,128)
},false)
export function flower(c,x,y,r,color){
 c.save();c.translate(x,y);c.fillStyle=color
 for(let i=0;i<5;i++){
  c.rotate(PI*.4);c.beginPath();c.moveTo(0,-.17*r);c.bezierCurveTo(-r*.65,-r*.52,-r*.29,-r*1.02,-r*.098,-r);c.lineTo(0,-r*.86);c.lineTo(r*.098,-r);c.bezierCurveTo(r*.29,-r*1.02,r*.65,-r*.52,0,-r*.17);c.fill()
 }
 c.beginPath();c.arc(0,0,r*.11,0,PI*2);c.fill();c.restore()
}
export const blossom=paint(256,256,c=>{
 for(let i=0;i<190;i++){
  const a=rnd(0,PI*2),r=rnd(0,110),x=128+Math.sin(a)*r,y=128+Math.cos(a)*r*.77
  flower(c,x,y,rnd(5,20),pick(['#ffefdc','#ffacaf','#ffbbc1','#ffdbcb','#ef8299']))
 }
},false)
export function lettering(s,bg,ink,w=160,h=640,frame=true){
 return paint(w,h,(c,w,h)=>{
  c.fillStyle=bg;c.fillRect(0,0,w,h)
  c.fillStyle=c.strokeStyle=ink
  if(frame){c.lineWidth=3;c.strokeRect(8,8,w-16,h-16);c.lineWidth=1;c.strokeRect(13,13,w-26,h-26)}
  c.font='bold '+Math.min(w*.75,h*.77/s.length)+'px "Kaiti SC","STKaiti","Hiragino Mincho ProN",serif';c.textAlign='center';c.textBaseline='middle'
  Array.from(s).forEach((l,i)=>c.fillText(l,w*.5,h*(.12+.76*(i+.5)/s.length)))
  grain(c,w,h,11)
 },false)
}
export const paving=paint(1024,1024,(c,w,h)=>{
 c.fillStyle='#332e3b';c.fillRect(0,0,w,h)
 for(let y=0;y<12;y++)for(let x=-1;x<6;x++){
  const l=(x+(y%2)*.5)*w/6,t=y*h/12,b=w/6,d=h/12,v=rnd(87,128)
  c.beginPath();c.roundRect(l+1.2,t+1.2,b-2.4,d-2.4,rnd(3,9))
  c.fillStyle='rgb('+v+','+(v*.98)+','+(v*1.08)+')';c.fill()
  c.strokeStyle='#282939';c.lineWidth=1.7;c.stroke()
  lines(c,[[l+3,t+d-8],[l+3,t+6],[l+7,t+3],[l+b-7,t+3]],'#fff1ce66',1.6)
  for(let j=0;j<60;j++){
   c.fillStyle=pick(['#1c111a4d','#ffeed322']);c.fillRect(l+rnd(0,b),t+rnd(0,d),rnd(1,6),rnd(1,3))
  }
 }
 noise(c,w,h,[[64,.16],[24,.14],[8,.16],[3,.15]]);grain(c,w,h,13)
})
export const straw=paint(512,800,(c,w,h)=>{
 c.fillStyle='#d8a261';c.fillRect(0,0,w,h)
 for(let i=0;i<520;i++){
  let x=rnd(w);c.fillStyle=pick(['#4a250f55','#eed189','#b98145','#fff2b455','#57311688'])
  c.fillRect(x,0,rnd(1,3),h)
 }
 for(let y=0;y<h;y+=7){
  for(let x=0;x<w;x+=4){c.fillStyle=(x/4+y/7)%2?'#4e260d18':'#ffdfa726';c.fillRect(x,y,3,6)}
  c.fillStyle='#4a200d44';c.fillRect(0,y,w,1)
 }
 grain(c,w,h,20)
})
export const tatami=paint(256,256,c=>{
 c.fillStyle='#ffdb97';c.fillRect(0,0,256,256)
 for(let i=0;i<130;i+=4){c.beginPath();c.arc(128,128,i,0,2*PI);c.strokeStyle='#91502588';c.lineWidth=1.8;c.stroke()}
 grain(c,256,256,24)
})
