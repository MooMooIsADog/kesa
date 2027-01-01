import {simulatePointerLock} from './tests/headless-pointer.mjs'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=metal']})
try{
 const page=await browser.newPage({viewport:{width:1120,height:700}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
 await page.addInitScript(simulatePointerLock)
 await page.addInitScript(()=>{
  let cb,time=0
  window.requestAnimationFrame=f=>{cb=f;return 1}
  window.advance=ms=>{while(ms>0){const dt=Math.min(ms,50);cb(time+=dt);ms-=dt}}
 })
 await page.goto(pathToFileURL(process.cwd()+'/index.html').href)
 const step=ms=>page.evaluate(ms=>window.advance(ms),ms)
 const shot=name=>page.screenshot({path:'/tmp/kesa-'+name+'.jpg',quality:93})
 const get=id=>page.evaluate(id=>document.getElementById(id).textContent,id)
 const key=async(k,t)=>{await page.keyboard.down(k);await step(t);await page.keyboard.up(k)}
 const wheel=(dx,dy)=>page.evaluate(([dx,dy])=>document.querySelector('canvas').dispatchEvent(new WheelEvent('wheel',{deltaX:dx,deltaY:dy})),[dx,dy])
 await step(50)

 async function report(tag){
  console.log(tag,await get('result'),await get('power'))
  await shot(tag)
 }
 async function hold(){
  await page.mouse.down();await step(1150)
  assert.equal(await get('multiplier'),'气合  ×2')
 }
 await page.mouse.move(560,310)

 let n=0
 async function slash(charged=false,dt=630){
  if(charged)await hold()
  await wheel(63,++n%2?70:-70)
  if(charged)await page.mouse.up()
  await step(dt)
  console.log(await get('bodyName'),await get('hp'),await get('hitValue'),await get('result'))
 }
 async function pool(name,hp){
  assert.equal(await get('bodyName'),name)
  assert.equal(await get('hp'),hp)
 }
 await key('a',919)
 for(let i=1;i<=7;i++){
  await slash(false,i===7?335:620)
  await pool('木造町屋',(175-25*i)+' / 175')
  if(i===5)await shot('wood-hurt')
 }
 await shot('wood-zero')
 await step(625);await shot('wood-fall')
 await step(510);await shot('wood-fall2')
 await step(2900);await shot('wood-ruin')
 await key('r',60);await key('d',919)
 for(let i=0;i<3;i++){
  await slash();await pool('石砌町屋','200 / 200')
 }
 await shot('stone-block')
 for(let i=1;i<=4;i++){
  await slash(true)
  await pool('石砌町屋',(200-i*50)+' / 200')
 }
 await step(435);await shot('stone-fall')
 await key('r',60);await key('a',460)
 await slash(true,460);await pool('古樱木','0 / 50')
 assert.equal(await get('hitValue'),'一刀两断')
 assert.match(await get('result'),/一刀两断/)
 await shot('tree-sever')
 await step(1720);await shot('tree-stump')
 await key('r',60);await key('a',460)
 for(let i=1;i<=2;i++){
  await slash()
  await pool('古樱木',(50-i*25)+' / 50')
  if(i===1)await shot('tree-hurt')
 }
 assert.equal(await get('hitValue'),'崩碎')
 await step(385);await shot('tree-fall')
 await step(3300);await shot('tree-ruin')
 await key('r',60);await key('a',919)
 await slash();await pool('木造町屋','150 / 175')
 await key('r',50);await key('w',11900);await key('d',202);await key('ArrowUp',795)
 for(let i=1;i<=5;i++){
  await slash(true)
  if(i===1)await shot('tower-hurt')
  await pool('五重塔',(250-i*50)+' / 250')
 }
 await step(810);await shot('tower-fall')
 await key('r',80)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
