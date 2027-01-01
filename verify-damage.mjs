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
 await hold();await shot('qi')
 await page.mouse.move(390,490);await step(153);await shot('fury')
 await page.mouse.up();await step(460);await report('full')
 assert.equal(await get('score'),'01')
 assert.match(await get('power'),/×2/)
 await key('r',40)
 await key('a',919)
 await wheel(-65,70);await step(340);await report('facade')
 assert.match(await get('result'),/格子窗/)
 await step(1550);await report('facade2')
 await hold();await page.mouse.up();await step(350);await wheel(65,70);await step(420);await report('facade3')
 assert.match(await get('power'),/×2/)
 await key('r',40);await key('ArrowDown',750)
 await wheel(-65,70);await step(720);await report('stone')
 assert.match(await get('result'),/浅痕/)
 await hold();await wheel(65,70);await page.mouse.up();await step(750);await report('stone2')
 assert.match(await get('result'),/劈裂/)
 await wheel(65,-70);await step(660)
 assert.doesNotMatch(await get('power'),/×2/)
 assert.match(await get('result'),/浅痕/)
 await key('r',40);await key('a',460)
 await hold();await wheel(65,-70);await page.mouse.up();await step(535);await report('tree')
 assert.match(await get('result'),/樱木/)
 await step(1550);await report('tree2')
 await key('r',40);await key('a',840);await key('ArrowUp',546)
 await hold();await wheel(65,70);await page.mouse.up();await step(340);await report('sign')
 assert.match(await get('result'),/招牌/)
 await key('r',40);await key('ArrowUp',710)
 await hold();await wheel(-80,62);await page.mouse.up();await step(540);await report('sky')
 await key('r',40);await key('s',2050);await key('a',Math.PI/1.71*1000);await key('ArrowUp',340)
 await hold();await wheel(-65,70);await page.mouse.up();await step(480);await report('gate')
 assert.match(await get('result'),/鸟居/)
 await step(1900);await shot('gate2')
 await key('r',40);await key('a',919);await step(1500);await shot('reset')
 await wheel(-65,70);await step(620)
 assert.match(await get('result'),/格子窗/)
 assert.doesNotMatch(await get('power'),/×2/)
 await key('r',40);await hold();await page.mouse.up();await step(1400)
 await wheel(42,43);await step(660)
 assert.doesNotMatch(await get('power'),/×2/)
 assert.equal(await get('score'),'01')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
