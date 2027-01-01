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
 await page.keyboard.press('w')
 await wheel(-62,65)
 await step(133)
 await shot('mid')
 await step(180)
 await shot('cut')
 await step(1100)
 await shot('after')
 assert.equal(await get('score'),'01')
 await key('r',40)
 await key('w',1200)
 await shot('walk')
 await key('s',1200)
 await key('a',920)
 await shot('left')
 await key('d',920)
 await wheel(40,60)
 await step(500)
 assert.equal(await get('score'),'01')
 await key('r',40)
 await page.mouse.click(550,300)
 await step(30)
 assert.ok(await page.evaluate(()=>!!document.pointerLockElement))
 await page.mouse.move(750,480,{steps:3})
 await step(670)
 console.log('Single finger',await get('score'),await get('power'))
 await shot('finger')
 assert.equal(await get('score'),'01')
 await page.keyboard.press('Escape')
 assert.ok(await page.isVisible('#pauseMenu'))
 assert.equal(await page.evaluate(()=>document.pointerLockElement),null)
 await key('r',100);await wheel(50,48);await step(600)
 assert.equal(await get('score'),'01','pause must ignore gameplay inputs')
 await page.keyboard.press('Space')
 assert.ok(await page.isHidden('#pauseMenu'))
 assert.ok(await page.evaluate(()=>!!document.pointerLockElement))
 await key('r',40)
 let x=0,z=8,yaw=0,n=0
 async function turn(angle){
  let delta=Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw))
  if(Math.abs(delta)>.00001)await key(delta>0?'a':'d',Math.abs(delta)*1000/1.71)
  yaw=angle
 }
 async function go(tx,tz){
  await turn(Math.atan2(x-tx,z-tz))
  await key('w',Math.hypot(tx-x,tz-z)*1000/3.25)
  x=tx;z=tz
 }
 async function strike(tx,tz){
  await turn(Math.atan2(x-tx,z-tz))
  await wheel(45,n%2===0?-46:46)
  await step(610)
  n++
  assert.equal(await get('score'),'0'+n,'Target '+n)
 }
 await go(0,14);await strike(.42,15.85)
 await go(0,8);await strike(-.31,6.09)
 await go(.56,5.95);await go(.4,2.84);await strike(1.45,1.25)
 await go(-.19,-2.53);await strike(-1.32,-4)
 await go(-.19,-9.14);await strike(.52,-10.8)
 await go(-.19,-16.99);await strike(-1.53,-18.4)
 await go(0,-22.47);await strike(1.19,-24.1)
 await go(0,-28.27);await strike(-.6,-30)
 await shot('complete')
 await key('r',30)
 assert.equal(await get('score'),'00')
 assert.deepEqual(errors,[])
 console.log('Verified')
}finally{await browser.close()}
