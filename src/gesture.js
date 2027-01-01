export function motion(speed,dir,tilt){
 // A fast flick reaches a real 100%, so a fully charged hit can reach exactly 200%.
 const power=Math.min(1,Math.max(.04,(1-Math.exp(-speed/1290))/(1-Math.exp(-2300/1290))))
 return {power,dir,tilt:Math.min(.86,Math.max(.44,tilt)),elapsed:0,windup:.136-power*.074,stroke:.314-.195*power,rest:.34-.105*power}
}
export class Gesture{
 constructor(wheel=false){this.wheel=wheel;this.clear()}
 clear(){this.x=0;this.y=0;this.first=0;this.last=-10000;this.fired=null;this.peak=0;this.lastSize=0}
 push(x,y,now){
  const gap=now-this.last,size=Math.hypot(x,y)
  if(!size)return
  const opposite=this.y*y<0&&Math.abs(y)>2
  if(gap>(this.wheel?155:92)||opposite||(!this.wheel&&y<0)||
    (this.fired&&now-this.first>238&&size>Math.max(7,this.lastSize*2.1)&&this.lastSize<this.peak*.4))this.clear()
  if(!this.wheel&&y<0)return
  if(this.last<0)this.first=now
  this.last=now;this.peak=Math.max(this.peak,size);this.lastSize=size
  // Keep measuring the same gesture through windup, until contact.
  // Ordinary cuts keep their original timing, force and tilt.
  if(this.fired){
   if(this.fired.ultimate&&!this.fired.hit&&(!this.wheel||now-this.trigger<110)){
    this.x+=x;this.y+=y
    this.measure()
   }
   return
  }
  if(now-this.first>168){this.x*=.42;this.y*=.42;this.first=now-66}
  this.x+=x;this.y+=y
  const len=Math.hypot(this.x,this.y),tilt=Math.abs(this.x)/len
  if(len<(this.wheel?28:45)||tilt<.225||tilt>.955)return
  const speed=len*1000/Math.max(17,now-this.first+13)*(this.wheel?1.18:1)
  this.trigger=now
  this.fired=motion(speed,Math.sign(this.x*this.y),tilt)
  this.measure()
  return this.fired
 }
 measure(){
  const move=this.fired
  move.pixels=Math.hypot(this.x,this.y)
  move.slope=Math.abs(this.x)/move.pixels
  if(move.ultimate){
   move.tilt=move.slope
   move.dir=Math.sign(this.x*this.y)||move.dir
  }
 }
}

// Releasing banks one stroke. Only accepting a fully powered stroke spends the cooldown.
export const COOLDOWN=12
const first=1.05,second=1.25
export class Charge {
 constructor(){this.reset()}
 reset(){this.cooldown=0;this.clear()}
 clear(){this.held=false;this.elapsed=0;this.grace=0}
 press(){
  if(!this.grace||this.ratio<1||this.cooldown)this.clear()
  this.grace=0;this.held=true
 }
 get ratio(){return this.elapsed>=first?1:Math.max(0,(this.elapsed-.15)/.9)}
 get boost(){return this.elapsed>=first+second?1:Math.max(0,(this.elapsed-first)/second)}
 tick(dt){
  const blocked=Math.min(dt,this.cooldown)
  this.cooldown=Math.max(0,this.cooldown-dt)
  if(this.held){
   // Time spent holding during cooldown only counts towards the first stage.
   if(blocked)this.elapsed=Math.min(first,this.elapsed+blocked)
   this.elapsed=Math.min(first+second,this.elapsed+(dt-blocked))
  }else if(this.grace>0){
   this.grace-=dt
   if(this.grace<=0)this.clear()
  }
 }
 release(){
  if(!this.held)return false
  this.held=false
  if(this.ratio===0){this.clear();return true}
  this.grace=1.25;return false
 }
 apply(move){
  move.charge=this.ratio
  move.ultimate=this.boost===1
  move.basePower=move.power
  move.power*=1+move.charge
  if(move.ultimate){
   move.tilt=move.slope??move.tilt
   this.cooldown=COOLDOWN
   move.windup=.12;move.stroke=.19;move.rest=.42
  }
  this.clear()
  return move
 }
}
