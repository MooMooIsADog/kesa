import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const native=process.env.KESA_WINDOW==='1'
const browser=await chromium.launch({channel:'chrome',headless:!native,args:['--enable-gpu','--use-angle=metal']})
try{
 const page=await browser.newPage({viewport:{width:1120,height:700}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 if(native){
  const session=await page.context().newCDPSession(page)
  await session.send('Emulation.setFocusEmulationEnabled',{enabled:false})
  await page.bringToFront()
 }
 if(!native)await page.addInitScript(()=>{
  Element.prototype.requestPointerLock=()=>Promise.reject(new DOMException('Permission denied','NotAllowedError'))
 })
 await page.goto(pathToFileURL(process.cwd()+'/index.html').href)
 const wait=async (wanted)=>{
  try{
   await page.waitForFunction(wanted=>{
    const locked=document.pointerLockElement===document.querySelector('canvas')
    return locked===wanted&&document.getElementById('pauseMenu').hidden===wanted
   },wanted,{polling:25,timeout:2200})
  }catch(err){
   console.log('lock?',await page.evaluate(()=>[!!document.pointerLockElement,document.hasFocus(),document.querySelector('#pauseHint').innerText]))
   throw err
  }
 }
 await page.waitForFunction(()=>document.hasFocus(),null,{timeout:3000})
 await page.mouse.move(555,300)
 await page.mouse.down()
 if(!native){
  await page.mouse.up()
  await wait(false)
  assert.match(await page.locator('#pauseHint').innerText(),/未锁定/)
  await page.locator('#resume').click()
  await wait(false)
  assert.match(await page.locator('#pauseHint').innerText(),/未锁定/)
  assert.deepEqual(errors,[])
  console.log('Lock rejection verified. Use KESA_WINDOW=1 to test native locking.')
 }else{
  await wait(true)
  await page.waitForFunction(()=>document.getElementById('multiplier').textContent.includes('×2'),null,{timeout:4000})
  await page.mouse.up()
  await page.keyboard.press('Escape')
  await wait(false)
  await page.screenshot({path:'/tmp/kesa-pause.jpg'})
  await page.waitForTimeout(1300)
  await page.locator('#resume').click({timeout:1800})
  await wait(true)
  await page.evaluate(()=>document.exitPointerLock())
  await wait(false)
  await page.waitForTimeout(1200)
  await page.keyboard.press('Space')
  await wait(true)
  await page.keyboard.press('Escape')
  await wait(false)
  assert.deepEqual(errors,[])
  console.log('Pointer lock, charge, Esc, resume and external unlock verified.')
 }
}finally{await browser.close()}
