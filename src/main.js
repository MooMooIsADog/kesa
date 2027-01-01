import {RANGE,strokeSpan} from './cut-plane.js'
import {percent} from './health.js'
import * as T from 'three'
import {scene,sky,createStreet,solids,wind} from './world.js'
import {view,eye,pose} from './sword.js'
import {targets,createTargets,resetTargets,debris,aim,cut,cutTargets} from './targets.js'
import {Gesture,Charge,COOLDOWN} from './gesture.js'
import {sweep,clearDamage,animateDamage,burst} from './damage.js'
import {discharge,updateQi} from './qi.js'

const $=id=>document.getElementById(id)
const canvas=$('scene'),camera=new T.PerspectiveCamera(66,1,.035,152)
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
renderer.autoClear=false;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7,Math.sqrt(3200000/(innerWidth*innerHeight))))
 renderer.setSize(innerWidth,innerHeight,false)
 camera.aspect=eye.aspect=innerWidth/innerHeight
 camera.updateProjectionMatrix();eye.updateProjectionMatrix()
}
addEventListener('resize',resize);resize()
createStreet();createTargets()
const charge=new Charge(),keys=new Set(),wheel=new Gesture(true),finger=new Gesture()
let pitch=-.079,sound=true,ctx,noise,score=0,yaw=0,time=0,stride=0,roll=0,knock=0,swing,queued,flash=0,feedback=0,hint=0
function unlock(){
 if(!sound)return
 if(!ctx){
  ctx=new AudioContext()
  noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
  const array=noise.getChannelData(0)
  for(let i=0;i<array.length;i++)array[i]=Math.random()*2-1
 }
 if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
function effect(hit,p,broken=false,kind){
 if(!ctx||!sound)return
 const t=ctx.currentTime
 function tone(freq,end,level,duration,attack,type){
  const g=ctx.createGain(),o=type?ctx.createOscillator():ctx.createBufferSource()
  let f
  if(type){o.type=type;f=o.frequency;o.connect(g)}
  else{const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.Q.value=.84;o.buffer=noise;o.connect(filter).connect(g);f=filter.frequency}
  f.setValueAtTime(freq,t);f.exponentialRampToValueAtTime(end,t+duration*.78)
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(level,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
  g.connect(ctx.destination);o.start(t);o.stop(t+duration)
 }
 if(kind==='burst'){
  tone(78,210,.23,.59,.055,'sine');tone(3140,490,.63,.74,.01)
  tone(158,39,.34,1.4,.08,'sine')
 }else if(kind==='sever'){
  tone(6200,460,.68,.57,.004);tone(139,31,.4,1.7,.03,'sine')
  tone(2280,2120,.06,1.37,.005,'sine');tone(870,79,.67,1.1,.1)
 }else if(kind==='collapse'){
  tone(172,35,.31,.98,.03,'sine')
  tone(560,79,.94,1.7,.13)
  tone(3900,260,.55,1.14,.07)
 }else if(kind==='qi'){
  tone(280,92,.32,.79,.05);tone(97,46,.18,.85,.08,'sine')
  tone(1450,1720,.033,.73,.026,'sine')
 }else if(hit&&['stone','metal','wall','tile'].includes(kind)){
  tone(4800,360,.64,.29,.004);tone(787,614,.07,.36,.002,'sine')
  tone(2711,2707,.04,.62,.005,'sine')
  if(broken)tone(115,42,.24,.38,.009,'sine')
 }else if(hit&&['paper','cloth','petal'].includes(kind)){
  tone(6700,1750,.42,.22,.01)
 }else if(hit){
  tone(210,57,.26,.23,.004,'sine');tone(broken?5600:1400,430,.68,.25,.007)
  if(broken)tone(2020,1990,.045,.57,.002,'sine')
 }else{
  if(p>1)tone(140,37,.2,.52,.02,"sine")
  p=Math.min(1,p)
  tone(2100+p*3200,240,.22+.36*p,.43-p*.13,.097-.054*p)
  tone(790,65,.32+.42*p,.46-p*.11,.12-.06*p)
 }
}
function notify(msg,seconds=2.3){$('hint').textContent=msg;hint=time+seconds}
function toggleSound(){sound=!sound;$('audio').classList.toggle('off',!sound);if(sound)unlock()}
function fullscreen(){
 if(document.fullscreenElement)document.exitFullscreen()
 else if(document.body.requestFullscreen)document.body.requestFullscreen().catch(()=>notify('请用浏览器的全屏快捷键'))
 else notify('按 Control + ⌘ + F 进入全屏')
}
$('audio').onclick=toggleSound;$('screen').onclick=fullscreen
let cleavedAt=-10,healthUntil=0,tracked=null,rumble=0,hitTime=0,previousHP=0
function showHealth({body,damage,remaining,lethal,severed}){
 hitTime=time;previousHP=remaining+damage
 tracked=body;healthUntil=time+(lethal?2.2:3.45)
 $('bodyName').textContent=body.name
 $('hp').textContent=remaining+' / '+body.max
 $('required').textContent=severed?'无视防御':'破防力度 '+body.required+'%'
 $('hitValue').textContent=severed||damage===body.max?'一刀两断':lethal?'崩碎':damage?'−'+damage:'未破防'
 $('health').classList.toggle('blocked',!damage)
 $('life').style.transform='scaleX('+remaining/body.max+')'
}
function onBreak(body){
 renderer.shadowMap.needsUpdate=true
 effect(true,1,true,'collapse')
 rumble=body.type==='tree'?.025:.047;flash=.2
}
function reset(){
 camera.position.set(0,1.61,8);yaw=score=stride=roll=knock=flash=feedback=0;swing=queued=null
 renderer.shadowMap.needsUpdate=true
 pitch=-.079;charge.reset();clearDamage();updateQi(time,1,0);hint=0
 cleavedAt=-10;tracked=null;healthUntil=rumble=0
 resetTargets();$('score').textContent='00';wheel.clear();finger.clear();keys.clear()
}
reset()
let drag=false,paused=false,locking=false,hadLock=false
const locked=()=>document.pointerLockElement===canvas
const pauseMenu=$('pauseMenu'),resume=$('resume')
function pause(){
 if(!paused){
  paused=true
  keys.clear();wheel.clear();finger.clear();charge.clear()
  drag=false;queued=null
  ctx?.suspend().catch(()=>{})
  $('hud').inert=true
  pauseMenu.hidden=false
  $('pauseHint').textContent='继续时将重新锁定鼠标'
  resume.focus({preventScroll:true})
 }
 // A pending request may still succeed after focus has moved away.
 locking=false
 if(locked())document.exitPointerLock()
}
function lockError(){
 if(!locking||locked())return
 pause()
 $('pauseHint').textContent=canvas.requestPointerLock?'鼠标未锁定，请稍后重试并允许浏览器锁定鼠标':'当前浏览器不支持鼠标锁定，请用桌面版 Chrome 打开'
}
function requestLock(){
 if(locking||locked())return
 locking=true
 if(paused)$('pauseHint').textContent='正在锁定鼠标…'
 if(!canvas.requestPointerLock){lockError();return}
 try{canvas.requestPointerLock()?.catch(lockError)}catch{lockError()}
}
resume.onclick=requestLock
document.addEventListener('pointerlockerror',lockError)
document.addEventListener('pointerlockchange',()=>{
 if(locked()){
  // Never resume on a late grant after Esc, a tab switch or window blur.
  if(!locking||document.hidden||!document.hasFocus()){pause();return}
  locking=false;hadLock=true
  paused=false;pauseMenu.hidden=true;$('hud').inert=false
  unlock();finger.clear()
  $('control').textContent='单指斜划 · Esc 暂停'
  notify('鼠标已锁定 · 按 Esc 暂停并释放鼠标',1.8)
 }else if(hadLock){
  // Browsers may consume Escape without dispatching a keydown to the page.
  hadLock=false
  pause()
 }
})
addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return
 if(e.code==='Escape'){if(!e.repeat)pause();return}
 if(paused){
  if(e.code==='Space'||e.code==='Enter'){
   e.preventDefault()
   if(!e.repeat)requestLock()
  }
  return
 }
 unlock();keys.add(e.code)
 if(e.repeat)return
 if(e.code==='KeyC')pitch=-.079
 if(e.code==='KeyR'){drag=false;reset();notify('街区已复原')}
 if(e.code==='KeyH')$('hud').hidden=!$('hud').hidden
 if(e.code==='KeyM')toggleSound()
 if(e.code==='KeyF')fullscreen()
})
addEventListener('keyup',e=>keys.delete(e.code))
canvas.addEventListener('pointerdown',e=>{
 if(paused||e.button!==0)return
 unlock();drag=true;finger.clear();wheel.clear();charge.press()
 if(e.pointerType==='mouse')requestLock()
 else if(e.isTrusted)canvas.setPointerCapture?.(e.pointerId)
})
addEventListener('pointerup',e=>{
 if(e.button!==0||!drag)return
 drag=false;charge.release()
})
canvas.addEventListener('pointercancel',()=>{drag=false;charge.clear()})
function attack(action){
 if(paused||!action)return
 if(!ctx&&sound&&time>hint)notify('点击画面锁定鼠标并开启音效',2.2)
 if(swing){
  if(!queued&&swing.elapsed>=swing.windup+swing.stroke*.68)queued=charge.apply(action)
 }else swing=charge.apply(action)
}
addEventListener('mousemove',e=>{
 if(!paused&&(locked()||drag||charge.grace>0))attack(finger.push(e.movementX,e.movementY,e.timeStamp))
})
canvas.addEventListener('wheel',e=>{
 e.preventDefault()
 if(paused||e.ctrlKey)return
 if(!ctx&&navigator.userActivation?.hasBeenActive)unlock()
 const k=e.deltaMode?15:1
 attack(wheel.push(e.deltaX*k,e.deltaY*k,e.timeStamp))
},{passive:false})
function tally(n){
 score+=n;$('score').textContent=String(score).padStart(2,'0')
 if(score===targets.length-1){
  const last=targets.find(t=>!t.cut)
  const dx=last.x-camera.position.x,dz=last.z-camera.position.z
  notify('最后一靶在'+(-dx*Math.sin(yaw)-dz*Math.cos(yaw)<0?'身后':'前方')+'约 '+Math.round(Math.hypot(dx,dz))+' 米',4)
 }
 if(score===targets.length)notify('试斩完成 · 按 R 重新开始',4)
}
function unleash(hits,planeCut){
 cleavedAt=time
 const count=cutTargets(planeCut,burst)
 if(count)tally(count)
 renderer.shadowMap.needsUpdate=true
 rumble=.042;flash=.47;knock=.068;roll=swing.dir*.071
 effect(true,2,true,'sever')
 $('result').textContent=pitch>.67?'双重爆气 · 云开':hits.length||count?'双重爆气 · 一刀两断':'双重爆气 · 破空'
 $('power').textContent=[count?'斩断 '+count+' 靶':'',hits.length?'斩开 '+hits.length+' 处':'',swing.span.toFixed(1)+' 米刀幅',RANGE+' 米贯穿'].filter(Boolean).join('   ·   ')
 $('fill').style.width='100%';$('fill').style.background='#ffda91'
 feedback=time+2.65
}
function strike(){
 const {power,dir,charge:level}=swing
 const {target,distance}=aim(camera.position,yaw)
 if(swing.ultimate){
  swing.screenSpan=Math.min(1,swing.pixels/innerHeight)
  swing.span=strokeSpan(swing.pixels,innerHeight)
 }
 const {hits,cut:planeCut}=sweep(camera.position,yaw,pitch,swing)
 const main=hits[0]
 const structural=hits.find(h=>h.status)
 if(structural)showHealth(structural.status)
 else healthUntil=0
 discharge(swing)
 if(swing.ultimate)return unleash(hits,planeCut)
 const reach=level===1?5.5:2.32
 let msg='袈裟斩',need=0
 knock=power*.021;roll=dir*power*.039
 if(hits.length)renderer.shadowMap.needsUpdate=true
 const base=aim(camera.position,yaw,true)
 if(distance<=reach&&Math.abs(pitch+.12)<.42){
  const broken=cut(target,yaw,swing)
  effect(true,power,broken)
  if(broken){
   tally(1)
   renderer.shadowMap.needsUpdate=true
   flash=.26;knock+=.034
   msg=score===targets.length?'全数斩断':power>.85?'一刀两断':'斩断'
  }else{msg='草靶 · 再划快些';need=.26}
 }else if(base.distance<=2.32&&pitch<.06&&pitch> -1.15){
  const t=base.target
  const broken=power>=.72
  if(broken){t.stand.visible=t.parts[0].visible=t.shadow.visible=false;renderer.shadowMap.needsUpdate=true}
  else need=.72
  burst(new T.Vector3(t.x,.5,t.z),'plank',broken?44:12,new T.Vector3(Math.cos(yaw)*dir,0,-Math.sin(yaw)*dir),power)
  msg=broken?'木架 · 斩断':'木架 · 未断';effect(true,power,broken)
 }else if(main){
  effect(true,power,main.broken,main.kind)
  msg=main.name+' · '+main.result
  need=main.broken?0:main.threshold
  knock+=main.broken?.022:.011
  flash=main.broken?.14:.05
 }else if(pitch>.18)msg='破风'
 else if(target&&Math.abs(pitch+.1)<.25)msg='靠近草靶'
 $('result').textContent=msg
 const displayPower=percent(power)
 $('power').textContent=(level===1?'气合 ×2  ·  ':'')+'力度 '+displayPower+'%'+(need?'   /   需要 '+Math.round(need*100)+'%':'')
 $('fill').style.width=Math.min(100,power*100/(need||1+level))+'%'
 $('fill').style.background=level===1?'#a2fbff':''
 feedback=time+1.43
}
function frame(dt){
 time+=dt
 const before=charge.ratio,previous=charge.boost
 charge.tick(dt)
 const amount=charge.ratio,boost=charge.boost
 const ready=!charge.cooldown
 if(previous<1&&boost===1){effect(false,1,false,'burst');flash=.29;rumble=.029}
 $('burst').classList.toggle('cooling',!ready)
 $('state').textContent=ready?(boost===1?'出刀':amount===1?'继续按住':'可用'):Math.ceil(charge.cooldown)+' s'
 $('timer').style.transform='scaleX('+(1-charge.cooldown/COOLDOWN)+')'
 if(before<1&&amount===1)effect(false,1,false,'qi')
 if(amount>0){
  $('multiplier').textContent=boost===1?'双重爆气':amount===1?'气合  ×2':'蓄力  ×'+(1+amount).toFixed(2)
  $('loaded').style.width=(amount*100)+'%'
  $('charge').classList.toggle('full',amount===1)
  $('charge').classList.toggle('second',amount===1&&ready)
  $('charge').classList.toggle('unleashed',boost===1)
  $('boost').style.width=boost*100+'%'
 }
 $('charge').style.opacity=amount>0?1:0
 pitch=T.MathUtils.clamp(pitch+(Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown')))*dt*1.18,-1.33,1.26)
 const speed=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))
 yaw+=(Number(keys.has('KeyA'))-Number(keys.has('KeyD')))*dt*1.71
 const pos=camera.position
 pos.x-=Math.sin(yaw)*speed*dt*3.25;pos.z-=Math.cos(yaw)*speed*dt*3.25
 for(const [x,z,r,stand] of solids){
  if(stand&&!stand.visible)continue
  let dx=pos.x-x,dz=pos.z-z,d=Math.hypot(dx,dz)
  if(d<r+.29&&d>0){pos.x+=dx*((r+.29)/d-1);pos.z+=dz*((r+.29)/d-1)}
 }
 pos.x=T.MathUtils.clamp(pos.x,-2.8,2.8);pos.z=T.MathUtils.clamp(pos.z,-35.23,25.24)
 stride+=dt*speed*9.4
 if(swing){
  swing.elapsed+=dt
  if(!swing.sounded&&swing.elapsed>=swing.windup){swing.sounded=true;effect(false,swing.power)}
  if(!swing.hit&&swing.elapsed>=swing.windup+swing.stroke*.485){swing.hit=true;strike()}
  if(queued&&swing.hit&&swing.elapsed>swing.windup+swing.stroke+.045){swing=queued;queued=null}
  else if(swing.elapsed>swing.windup+swing.stroke+swing.rest)swing=null
 }
 roll*=Math.exp(-12*dt);knock*=Math.exp(-16*dt);flash*=Math.exp(-23*dt)
 pos.y=1.61+Math.sin(stride*2)*.018+Math.sin(time*1.73)*.004
 rumble*=Math.exp(-4.35*dt)
 camera.rotation.set(pitch-knock+rumble*Math.sin(time*87),yaw,roll+rumble*Math.cos(time*66),'YXZ')
 sky.position.copy(pos)
 animateDamage(dt,onBreak);debris(dt);wind(time,dt,pos,amount+boost*boost*1.4)
 const aura=Math.max(amount,(swing?.charge||0)*Math.max(0,1-(swing?.elapsed||0)*3))
 const surge=Math.max(boost,swing?.ultimate&&!swing.hit?1:0)
 const since=time-cleavedAt
 const lower=T.MathUtils.smoothstep(since,.14,.56)*(1-T.MathUtils.smoothstep(since,2.72,3.35))
 pose(time,Math.sin(stride),swing,aura,surge,lower*(1-amount))
 updateQi(time,dt,aura,surge)
 $('aim').classList.toggle('ready',Math.abs(pitch+.12)<.42&&aim(pos,yaw).distance<=(amount===1?5.5:2.32))
 if(tracked&&time<healthUntil){
  const fade=T.MathUtils.smoothstep(time-hitTime,.13,.55)
  $('loss').style.transform='scaleX('+T.MathUtils.lerp(previousHP,tracked.hp,fade)/tracked.max+')'
 }
 $('health').style.opacity=time<healthUntil?1:0
 $('veil').style.opacity=flash;$('readout').style.opacity=feedback>time&&!amount?1:0;$('hint').style.opacity=time<hint&&time>=healthUntil?1:0
 renderer.clear();renderer.render(scene,camera);renderer.clearDepth();renderer.render(view,eye)
}
let then=0
function draw(now){const dt=Math.min(.066,Math.max(.001,(now-then)/1000));then=now;if(!paused)frame(dt);requestAnimationFrame(draw)}
requestAnimationFrame(draw)
