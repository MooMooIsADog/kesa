import * as T from 'three'
import {view,eye} from './sword.js'

const uniforms={
 extent:{value:1},surge:{value:0},ultimate:{value:0},t:{value:0},charge:{value:0},shock:{value:0},aspect:{value:1},line:{value:new T.Vector2(1,1)}
}
// Flowing filaments and compression waves around the periphery of the player's view.
const aura=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,
 vertexShader:`varying vec2 xy;
 void main(){ xy=position.xy; gl_Position=vec4(position.xy,0.,1.); }`,
 fragmentShader:`varying vec2 xy;
 uniform float extent,charge,t,shock,aspect,surge,ultimate;
 uniform vec2 line;
 float band(float d,float w){return w*w/(w*w+d*d);}
 void main(){
  vec2 p=xy*vec2(1.,.9);float r=length(p),a=atan(p.y,p.x);
  float flow=0.,pulse=0.;
  for(int i=0;i<5;i++){
   float k=float(i),s=t*(.87+.19*k)+k*2.;
   float wave=.82+k*.067+.10*sin(3.*a+s)+.033*cos(7.*a-2.*s)+.025*sin(5.*a+s*3.);
   float d=r-wave;
   float mask=pow(.5+.5*cos(3.*a+s*1.8),2.);
   flow+=(band(d,.0035)+.34*band(d,.023)+.21*band(d+.035,.002))*mask;
  }
  for(int j=0;j<3;j++){
   float phase=fract(t*.78+float(j)/3.);
   float d=r-.41-phase*.99+.025*sin(4.*a-t*3.);
   pulse+=sin(phase*3.14159)*(band(d,.006)+.34*band(d,.034));
  }
  float sparks=pow(max(0.,sin(53.*a+sin(36.*a)*3.+t*.68)),36.)*smoothstep(.53,1.18,r)*(.5+.5*sin(a*9.+t*5.));
  float full=smoothstep(.91,1.,charge);
  vec3 c=vec3(.14,.8,1.)*charge*(.16+.84*full)*(flow*.69+sparks*.87+smoothstep(.52,1.47,r)*.42);
  c+=vec3(.62,1.,.97)*full*pulse*.36;
  if(surge>0.){
   float fire=surge*surge*(.42+.58*step(.9999,surge));
   float beat=.5+.5*sin(t*12.);
   float twist=a*5.-t*7.+sin(a*3.+t*4.);
   float wave=r+.06*sin(twist)+.036*sin(11.*a+t*12.)+.016*cos(26.*a-t*8.);
   float crest=.68+.12*beat;
   float ring=band(wave-crest,.006)+.52*band(wave-crest,.037)+.6*band(wave-crest-.045,.003);
   float jets=pow(.5+.5*cos(a*63.+sin(twist)*5.+t*4.),7.)*smoothstep(.43,1.3,r);
   float shockwave=fract(t*1.57);
   float blast=band(wave-.27-shockwave*1.15,.017)*sin(shockwave*3.14159);
   c+=fire*(vec3(1.,.48,.12)*(ring+jets*1.6+blast*.78)+vec3(1.,.83,.58)*pulse*.68);
  }
  vec2 q=xy*vec2(aspect,1.);
  float l=dot(q,line),dist=dot(q,vec2(-line.y,line.x))+.044*l*l*step(ultimate,0.);
  float trail=ultimate>0.?1.-smoothstep(.78*extent,extent,abs(l)):1.;
  c+=vec3(.41,.87,1.)*shock*trail*(.86*band(dist,.008)+.42*band(dist,.076)+.5*band(r-(1.-shock)*1.54,.043));
  if(ultimate>0.){
   float delta=abs(dot(q,vec2(-line.y,line.x)));
   c+=vec3(1.,.51,.17)*ultimate*trail*(1.6*band(delta,.004)+.48*band(delta,.033));
  }
  gl_FragColor=vec4(c,1.);
 }`
}))
aura.frustumCulled=false;aura.renderOrder=20;view.add(aura)
export function discharge(swing){
 if(swing.charge!==1)return
 uniforms.extent.value=swing.screenSpan??1
 uniforms.shock.value=1;uniforms.ultimate.value=swing.ultimate?1:0
 uniforms.line.value.set(swing.dir*swing.tilt,-Math.sqrt(1-swing.tilt**2))
}
export function updateQi(t,dt,amount,surge=0){
 uniforms.surge.value=surge
 uniforms.ultimate.value=Math.max(0,uniforms.ultimate.value-dt*1.68)
 uniforms.shock.value=Math.max(0,uniforms.shock.value-dt*2.8)
 uniforms.t.value=t;uniforms.charge.value=amount;uniforms.aspect.value=eye.aspect
 aura.visible=amount>.01||uniforms.shock.value>0||uniforms.ultimate.value>0
}
