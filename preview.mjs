import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=metal','--disable-background-timer-throttling']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.on('console',msg=>console.log(msg.type(),msg.text()))
 page.on('pageerror',e=>console.error(e))
 await page.goto(pathToFileURL(process.cwd()+'/index.html').href)
 console.log('FPS',await page.evaluate(()=>new Promise(resolve=>{
  let n=0,start
  function sample(time){
   if(!start)start=time
   if(time-start>=2000)resolve(n*1000/(time-start))
   else{n++;requestAnimationFrame(sample)}
  }
  requestAnimationFrame(sample)
 })))
 await page.screenshot({path:'/tmp/kesa-preview.jpg',quality:93,timeout:60000})
}finally{await browser.close()}
