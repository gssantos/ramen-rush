(() => {
'use strict';
const $ = id => document.getElementById(id);
const canvas=$('field'), ctx=canvas.getContext('2d'), food=$('drops'), hero=$('runner');
const pips=[...$('pips').children], reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const rand=(a,b)=>a+(b-a)*Math.random(), pick=arr=>arr[Math.floor(rand(0,arr.length))];
const read=(key,fallback)=>{try{return localStorage.getItem('ramenRush.'+key)??fallback}catch{return fallback}};
const save=(key,v)=>{try{localStorage.setItem('ramenRush.'+key,v)}catch{}};
let best=Number(read('best',0))||0, sound=read('sound','on')==='on';
let ac,master;
function audio(){
 if(!sound)return;
 try{
  if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.connect(ac.destination)}
  if(ac.state==='suspended')ac.resume().catch(()=>{});
  master.gain.value=.65;
 }catch{}
}
function tone(f,end,duration=.13,vol=.09,type='sine',delay=0){
 if(!ac||!sound||!master)return;
 const osc=ac.createOscillator(), env=ac.createGain(), t=ac.currentTime+delay;
 osc.type=type;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(end,t+duration);
 env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(vol,t+.009);
 env.gain.exponentialRampToValueAtTime(.0001,t+duration+.015);
 osc.connect(env);env.connect(master);osc.start(t);osc.stop(t+duration+.03);
}
function riff(seq,delay=.074){seq.forEach((n,i)=>tone(n,n*1.02,.26,.135,'triangle',delay*i))}
function slurp(n){
 const note=[392,440,523,587,659,784,880,1046][n];
 tone(note*.56,note,.105,.15);tone(note,note*1.5,.18,.12,'triangle',.055);
}
function raspberry(){
 for(let i=0;i<6;i++)tone(150-i*12,62-i*5,.115,.085,'sawtooth',i*.047);
 tone(430,90,.37,.08,'triangle');
}
function music(){
 const melody=[523,0,659,784,0,880,0,784,659,0,587,0,392,440,0,0,523,0,659,784,880,0,1046,0,988,880,784,0,659,0,0,0];
 const n=melody[g.beat%melody.length];
 if(n)tone(n,n,.14,.038,'triangle');
 if(!(g.beat%2)){const low=[131,165,196,165,110,131,147,196][Math.floor(g.beat/2)%8];tone(low,low*.98,.16,.066)}
 if(g.beat%4===0)tone(132,47,.15,.065);
 g.beat++;g.nextBeat+=g.elapsed>=50?.113:g.power>0?.124:.151;
}
const toggleIcon=(id,icon,title)=>{
 const b=$(id);b.querySelector('use').setAttribute('href','#'+icon);
 b.setAttribute('aria-label',title);b.title=title;
};
function audioIcon(){toggleIcon('sound',sound?'audio':'quiet',sound?'Mute sound':'Turn on sound')}
$('sound').onclick=()=>{sound=!sound;save('sound',sound?'on':'off');audioIcon();if(sound){audio();slurp(1)}else if(master)master.gain.value=0};
audioIcon();
const full=()=>document.fullscreenElement||document.webkitFullscreenElement;
if(!document.documentElement.requestFullscreen&&!document.documentElement.webkitRequestFullscreen)$('expand').disabled=true;
$('expand').onclick=async()=>{
 try{
  if(full())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
  else await (document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen).call(document.documentElement);
 }catch{$('expand').disabled=true;$('expand').hidden=true}
};
function fullIcon(){toggleIcon('expand',full()?'reduce':'full',full()?'Exit full screen':'Full screen')}
document.addEventListener('fullscreenchange',fullIcon);document.addEventListener('webkitfullscreenchange',fullIcon);
let mode='menu',g=null,keys=new Set(),pointer=null,last=0,frame=0,W,H,B,HH,F,ground,rim;
function resize(){
 W=innerWidth;H=innerHeight;
 const scale=Math.min(devicePixelRatio||1,2,2600/Math.max(W,H));
 canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
 ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
 B=Math.min(W*.268,Math.max(H*.18,Math.min(W*.138,H*.218)));
 HH=B*625/448;
 F=clamp(Math.min(H*.109,W*.148),30,137);
 ground=H*.96;rim=ground-HH*.94;
 if(g&&mode!=='menu')render();
}
resize();addEventListener('resize',resize);
function screen(next){
 mode=next;
 const menu=mode==='menu'||mode==='instructions', overlay=['instructions','paused','results'].includes(mode);
 $('menu').hidden=!menu;$('arena').hidden=menu;$('veil').hidden=!overlay;
 $('tools').hidden=overlay;$('expand').hidden=!menu||$('expand').disabled;$('pause').hidden=menu;
 $('menu').inert=overlay;$('arena').inert=overlay;
 for(const id of ['instructions','paused','results'])$(id).hidden=id!==mode;
 $('record').textContent=best;
 keys.clear();pointer=null;
 if(overlay)$({paused:'resume',instructions:'start',results:'again'}[mode]).focus({preventScroll:true});
 else if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
}
function home(){
 cancelAnimationFrame(frame);g=null;screen('menu');
}
function start(){
 audio();riff([440,554,659,880]);
 cancelAnimationFrame(frame);
 g={elapsed:-1.55,score:0,counts:[0,0,0,0],x:.5,target:null,dir:1,velocity:0,steps:0,
  charge:0,power:0,stink:0,hit:0,items:[],effects:[],message:null,next:0,beat:0,nextBeat:0,
  lastLane:3,lastKind:0,sequence:0,wave:0,tornados:0,lastSecond:60};
 screen('play');updateHud();
 $('guide').hidden=false;
 $('control-tip').textContent=matchMedia('(pointer:coarse)').matches?'Slide anywhere to move':'Move with ← → or your mouse';
 resize();loop();
}
function loop(){last=performance.now();frame=requestAnimationFrame(tick)}
function pause(){
 if(mode!=='play')return;
 cancelAnimationFrame(frame);screen('paused');g.target=null;
}
function resume(){if(mode!=='paused')return;audio();screen('play');loop()}
function finish(){
 updateHud();screen('results');
 const high=g.score>best;
 if(high){best=g.score;save('best',best);riff([523,659,784,1046,784,1046,1318],.096)}
 else riff([659,523,440,392,523],.12);
 $('total').textContent=g.score;
 $('best-final').textContent=high?'New personal best!':'Best score  '+best;
 const names=['eggs','fish cakes','prawns','socks'];
 document.querySelector('.tally').innerHTML=g.counts.map((n,i)=>'<span aria-label="'+n+' '+names[i]+'"><i class="item item'+i+'"></i><b>'+n+'</b></span>').join('');
 const [eggs,cakes,prawns,socks]=g.counts;
 $('joke').textContent=eggs+cakes+prawns===0?'Invisible ramen. Very low in noodles.':
 socks>=5?'You made a laundry basket with extra broth.':
 socks>=2?'Two socks make a pair. Yours make a soup.':
 socks===1?'One sock. Somewhere, a washing machine is laughing.':
 g.score>=1500?'A perfect bowl! The noodles are asking for your autograph.':
 prawns>eggs&&prawns>cakes?'The prawns have elected you mayor!':
 eggs>cakes?'Eggs everywhere. The chickens want a meeting.':'You put the magic in miso. And zero feet in the soup!';
 $('announcement').textContent='Time up! You scored '+g.score+(high?'. New best!':'');
}
for(const id of ['play','start','again','restart'])$(id).onclick=start;
for(const id of ['home','quit','close'])$(id).onclick=home;
$('help').onclick=()=>{audio();slurp(0);screen('instructions')};
$('pause').onclick=pause;$('resume').onclick=resume;
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
addEventListener('blur',pause);
addEventListener('keydown',e=>{
 const k=e.code;
 if(e.altKey||e.metaKey||e.ctrlKey)return;
 if(k==='Tab'&&!$('veil').hidden){
  const buttons=[...$(mode).querySelectorAll('button')];
  if((e.shiftKey&&document.activeElement===buttons[0])||(!e.shiftKey&&document.activeElement===buttons.at(-1))){
   e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();
  }
 }
 if(k==='Escape'||k==='KeyP'){
  if(e.repeat)return;
  if(mode==='play')pause();else if(mode==='paused')resume();else if(k==='Escape')home();
  return;
 }
 if(k==='Enter'||k==='Space'){
  if(e.repeat){e.preventDefault();return}
  if(document.activeElement.tagName==='BUTTON')return;
  e.preventDefault();
  if(mode==='menu'||mode==='results'||mode==='instructions')start();else if(mode==='paused')resume();else pause();
 }
 if(mode==='play'&&['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(k)){
  e.preventDefault();keys.add(k);g.target=null;
 }
});
addEventListener('keyup',e=>keys.delete(e.code));
function aim(e){
 if(mode==='play'&&(pointer===e.pointerId||e.pointerType==='mouse')){
  g.target=e.clientX/W;
 }
}
canvas.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||mode!=='play')return;
 pointer=e.pointerId;canvas.setPointerCapture(pointer);aim(e);
});
canvas.addEventListener('pointermove',aim);
for(const event of ['pointercancel','pointerup','lostpointercapture'])canvas.addEventListener(event,e=>{if(e.pointerId===pointer)pointer=null});
function updateHud(){
 $('score').textContent=g.score;
 const time=clamp(Math.ceil(60-g.elapsed),0,60);
 $('time').textContent=time;
 $('time').parentElement.classList.toggle('low',time<=10);
 if(time<=5&&time!==g.lastSecond&&time>0)tone(620,590,.12,.09);
 g.lastSecond=time;
 $('boost').classList.toggle('active',g.power>0);
 const lit=g.power>0?Math.ceil(g.power/4.5*6):g.charge;
 pips.forEach((p,i)=>p.classList.toggle('on',i<lit));
}
function announce(text,color='#ffdf34',seconds=1.1){
 g.message={text,color,duration:seconds,left:seconds};
 $('announcement').textContent=text;
}
function move(dt){
 const dir=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
 const margin=B/W*.5, start=g.x;
 if(dir)g.x+=dir*dt*.96;
 else if(g.target!==null){
  const dist=g.target-g.x;
  g.x+=clamp(dist*(1-Math.exp(-33*dt)),-dt*1.72,dt*1.72);
 }
 g.x=clamp(g.x,margin,1-margin);
 g.velocity=(g.x-start)/dt;
 if(Math.abs(g.velocity)>.028){g.dir=Math.sign(g.velocity);g.steps+=dt*20}
}
// Items travel in fractions of the play area, so rotating a phone can't change a catch.
function drop(){
 const t=g.elapsed, rush=t>=50, lanes=7;
 let lane=Math.floor(rand(0,lanes)), kind=pick([0,0,1,1,2]);
 if(g.sequence===0){lane=3;kind=0}
 else{
  if(Math.abs(g.lastLane-lane)>4)lane=g.lastLane+Math.sign(lane-g.lastLane)*pick([2,3,4]);
  if(lane===g.lastLane)lane=lane===0?1:lane===6?5:lane+pick([-1,1]);
  if(g.sequence===1){kind=1;lane=5}
  if(g.sequence===2){kind=2;lane=2}
  if((g.sequence>=4&&g.lastKind!==3&&Math.random()<(rush?.22:t>=20?.32:.23))||g.sequence===4)kind=3;
  else if(rush||g.power>0)kind=pick([1,2,2,2]);
 }
 let travel=(2.46-.018*t)*rand(.95,1.05);
 if(g.power>0)travel*=.79;
 const at=t+travel;
 if(at<60){
  g.items.push({kind,x:(lane+.5)/lanes,progress:0,travel,spin:rand(-1.3,1.3),seed:rand(0,6.28),miss:false});
 }
 g.lastLane=lane;g.lastKind=kind;g.sequence++;
 const period=g.power>0?.275:rush?.305:t<20?.77-t*.009:.564-(t-20)*.006;
 g.next+=period*rand(.91,1.09);
}
const stinkLines=['TOE-FU!','WHO ORDERED FEET?!','SOCK SOUP!','EAU DE TOE!','GYM CLASS BROTH!','LAUNDRY DAY!','STINKY!'];
const goodLines=[['EGG-CELLENT!','YOLK’S ON YOU!'],['WHEEEE!','FISHY!'],['PRAWN TO BE WILD!','CRUNCH!']];
function burst(x,y,bad=false,amount=12){
 for(let i=0;i<(reduce?3:amount);i++){
  const a=rand(0,Math.PI*2),v=rand(1.4,4.7);
  g.effects.push({type:bad?'puff':'star',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-1.8,
   life:rand(.32,.62),age:0,color:pick(bad?['#7db628','#c4ff39','#ae60e5']:['#fff7aa','#ffb100','#ffe63a','#fff'])});
 }
}
function collect(item){
 const bad=item.kind===3, boost=g.power>0, x=item.x*W, y=rim-F*.18;
 if(bad&&boost){
  g.effects.push({type:'bounce',x,y,age:0,life:.68,vx:(item.x>g.x?1:-1)*5,vy:-7});
  tone(145,810,.235,.085,'triangle');return;
 }
 const add=bad?-Math.min(g.score,40):(item.kind+1)*10*(boost?2:1);
 g.score+=add;g.counts[item.kind]++;g.hit=.21;
 burst(x,y,bad);
 if(bad){
  g.stink=.95;g.charge=0;
  announce(pick(stinkLines),'#c4ff39',1.05);raspberry();
 }else{
  slurp(boost?pick([5,6,7]):g.charge);
  if(!boost&&++g.charge===6){
   g.charge=0;g.power=4.5;g.tornados++;g.stink=0;riff([523,659,784,1046,1318]);
   burst(g.x*W,rim,false,25);announce('NOODLE TORNADO!','#ffde22',1.25);
  }else if(!g.message&&!boost&&Math.random()<.18)announce(pick(goodLines[item.kind]),'#fff2a6',.78);
 }
 g.effects.push({type:'score',x,y:y-F*.6,age:0,life:.67,vx:0,vy:-1.9,color:bad?'#fc526e':boost?'#ffdc00':'#fff',text:bad?(add?String(add):'YUCK!'):'+'+add});
 updateHud();
}
function update(dt){
 move(dt);
 const before=g.elapsed;g.elapsed+=dt;
 if(g.elapsed<0)return;
 if(before<0)$('guide').hidden=true;
 if(g.elapsed>=g.nextBeat)music();
 if(g.elapsed>=g.next)drop();
 if(g.message&&(g.message.left-=dt)<=0)g.message=null;
 if(before<20&&g.elapsed>=20)announce('PICK UP THE PACE!','#ffdf26');
 if(before<50&&g.elapsed>=50){announce('PRAWN STORM!','#ffaf4c',1.35);riff([392,523,659,784])}
 g.hit=Math.max(0,g.hit-dt);g.stink=Math.max(0,g.stink-dt);
 if(g.power>0){const p=g.power;g.power=Math.max(0,p-dt);if(Math.ceil(p/.75)!==Math.ceil(g.power/.75))updateHud()}
 for(const item of g.items){
  item.progress+=dt/item.travel;
  if(g.power>0&&item.kind!==3&&!item.miss){
   const d=g.x-item.x;
   if(Math.abs(d)<.37||item.progress>.70){
    item.x+=d*(1-Math.exp(-dt*(3+item.progress*14)));
    item.progress+=dt*.20;
   }
  }
  if(!item.miss&&item.progress>=1){
   const dx=Math.abs(item.x-g.x)*W;
   // Adjacent lanes are 1/7 of the screen apart. One stationary
   // bowl should cover a single lane, including on a portrait phone.
   const radius=item.kind===3?B*.415:Math.min(W*.13,B*.50+F*.18);
   if(dx<radius){collect(item);item.gone=true}else item.miss=true;
  }
 }
 g.items=g.items.filter(i=>!i.gone&&i.progress<1.75);
 for(const e of g.effects){
  e.age+=dt;e.x+=e.vx*dt*F;e.y+=e.vy*dt*F;
  if(e.type!=='score')e.vy+=dt*10;
 }
 g.effects=g.effects.filter(e=>e.age<e.life);
 if(Math.ceil(60-g.elapsed)!==g.lastSecond)updateHud();
}
function tick(now){
 if(mode!=='play')return;
 let gap=Math.min(.12,(now-last)/1000);last=now;
 while(gap>0){const step=Math.min(1/100,gap);update(step);gap-=step}
 render();
 if(g.elapsed>=60)finish();
 else frame=requestAnimationFrame(tick);
}

// The painted mouth of the bowl is centred at y=38 in the 625px sprite.
// Each falling object's lower edge reaches that line at progress 1.
const ink='#101127', turn=2*Math.PI;
function oval(x,y,rx,ry,fill){
 ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,turn);ctx.fill();
}
function spark(x,y,r,fill,angle=0){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.beginPath();
 for(let i=0;i<8;i++){
  const a=i*turn/8,rad=i%2?r*.32:r;
  ctx.lineTo(Math.cos(a)*rad,Math.sin(a)*rad);
 }
 ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.restore();
}
function sprite(kind,x,y,size,tilt){
 if(!food.complete||!food.naturalWidth)return;
 ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
 ctx.drawImage(food,(kind%2)*256,(kind>>1)*256,256,256,-size/2,-size/2,size,size);
 ctx.restore();
}
function caption(text,x,y,sz,fill,tilt=0,maxWidth=W*.9){
 ctx.save();ctx.font='italic 1000 '+sz+'px "Arial Black", "Trebuchet MS", sans-serif';
 ctx.textBaseline='middle';ctx.textAlign='center';ctx.lineJoin='round';
 const width=Math.min(maxWidth,ctx.measureText(text).width)+sz*.28;
 ctx.translate(clamp(x,width/2,W-width/2),y);ctx.rotate(tilt);
 ctx.strokeStyle=ink;ctx.lineWidth=sz*.2;
 ctx.strokeText(text,0,sz*.065,maxWidth);ctx.strokeText(text,0,0,maxWidth);
 ctx.fillStyle=fill;ctx.fillText(text,0,0,maxWidth);ctx.restore();
}
function steam(x,t){
 const bad=g.stink>0;
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 for(let i=-1;i<=1;i++){
  const f=(t*.86+(i+1)/3+3)%1;
  const u=x+B*(.245*i+.035*Math.sin(8*f)), v=rim-B*(.08+f*.36);
  ctx.globalAlpha=Math.sin(f*Math.PI)*(bad?.97:.77);
  ctx.beginPath();ctx.moveTo(u,v);
  ctx.bezierCurveTo(u+B*.1,v-B*.067,u-B*.1,v-B*.089,u,v-B*.17);
  if(bad){ctx.lineWidth=B*.049;ctx.strokeStyle=ink;ctx.stroke()}
  ctx.lineWidth=B*.026;ctx.strokeStyle=bad?'#c5ff1b':'white';ctx.stroke();
 }
 ctx.restore();
}
function tornado(x,t){
 // A widening helix, coloured like the noodles in the bowl.
 const h=Math.min(H*.52,B*2.2), w=Math.min(W*.44,B*1.25);
 const ramp=Math.min(1,(4.5-g.power)*5,g.power*4);
 ctx.save();ctx.globalAlpha=ramp;
 const shine=ctx.createRadialGradient(x,rim,0,x,rim,h);
 shine.addColorStop(0,'#ffeb22bd');shine.addColorStop(.65,'#ffff6238');shine.addColorStop(1,'#fff40000');
 ctx.fillStyle=shine;ctx.fillRect(x-h,rim-h,h*2,h*1.35);
 ctx.lineCap='round';
 for(let i=0;i<6;i++){
  const f=(i/6+t*(reduce?.13:.57)+3)%1, y=rim-h*f, r=B*.24+w*f*.76;
  const a=i*2.1+t*(reduce?1:8);
  ctx.globalAlpha=ramp*(1-f*f);
  ctx.beginPath();ctx.ellipse(x+Math.sin(4*f+t*3)*B*.06,y,r,r*.23,-.1,a,a+4.95);
  ctx.lineWidth=B*.066;ctx.strokeStyle='#9d4400';ctx.stroke();
  ctx.lineWidth=B*.05;ctx.strokeStyle='#ffcf00';ctx.stroke();
  ctx.lineWidth=B*.018;ctx.strokeStyle='#fff7bc';ctx.stroke();
  spark(x+r*Math.cos(a),y+.2*r*Math.sin(a),B*.08,'#fff',a);
 }
 ctx.restore();
}
function drawRunner(x,t){
 if(!hero.complete||!hero.naturalWidth)return;
 const moving=Math.min(1,Math.abs(g.velocity)*2.5);
 const step=reduce?0:Math.sin(g.steps)*moving;
 const hit=reduce?0:Math.sin(g.hit/.21*Math.PI);
 const stink=g.stink>0;
 const bounce=reduce?0:B*(Math.abs(step)*.029+.009*Math.sin(5*t));
 const shake=stink&&!reduce?B*.027*Math.sin(47*t)*g.stink:0;
 oval(x,ground+B*.008,B*.395,B*.059,'#52243c4d');
 oval(x,ground+B*.008,B*.258,B*.038,'#3115324d');
 ctx.save();ctx.translate(x+shake,rim-bounce+B*hit*.049);
 ctx.rotate(step*.033);ctx.scale(g.dir*(1+.043*hit),1-.038*hit);
 ctx.drawImage(hero,-B/2,-HH*.06,B,HH);
 if(stink){
  // Sick-green swirls inside both lenses.
  ctx.scale(B/448,HH/625);ctx.translate(224,-37.5);
  for(const cx of [184,276]){
   oval(cx,265,31,22,'#d8ff56');ctx.beginPath();
   for(let i=0;i<44;i++){
    const a=i*.33+t*5;ctx.lineTo(cx+Math.cos(a)*i*.6,265+Math.sin(a)*i*.42);
   }
   ctx.lineWidth=5;ctx.strokeStyle=ink;ctx.stroke();
  }
  oval(230,316,36,25,'#ffa68d');
  ctx.beginPath();ctx.moveTo(201,321);ctx.quadraticCurveTo(230,292,259,323);ctx.lineWidth=7;ctx.stroke();
 }
 ctx.restore();
 if(g.power>0)caption('×2',x,rim-B*.43,B*.28,'#ffe02a',-.1);
}
function render(){
 if(!g)return;
 const t=g.elapsed, x=g.x*W;
 ctx.clearRect(0,0,W,H);
 if(g.stink>0){
  const odor=ctx.createRadialGradient(x,rim,0,x,rim,B*1.25);
  odor.addColorStop(0,'#98da18d9');odor.addColorStop(1,'#93c02200');
  ctx.fillStyle=odor;ctx.fillRect(x-1.25*B,rim-1.25*B,B*2.5,B*2.5);
 }
 if(g.power>0)tornado(x,t);else steam(x,t);
 for(const d of g.items){
  const y=-F*.52+(rim+F*.17)*d.progress, xx=d.x*W;
  if(y>H+F)continue;
  const angle=reduce?0:Math.sin(t*4+d.seed)*.18+d.spin*(d.progress-.5)*.47;
  if(!reduce&&d.progress<.96){
   ctx.save();ctx.globalAlpha=.63;ctx.lineCap='round';ctx.lineWidth=F*.043;
   ctx.strokeStyle=d.kind===3?'#c1ff56':'white';ctx.beginPath();
   ctx.moveTo(xx-F*.14,y-F*.46);ctx.lineTo(xx-F*.14,y-F*.78);
   ctx.moveTo(xx+F*.065,y-F*.51);ctx.lineTo(xx+F*.065,y-F*.68);ctx.stroke();ctx.restore();
  }
  sprite(d.kind,xx,y,F,angle);
 }
 drawRunner(x,t);
 for(const e of g.effects){
  const p=e.age/e.life;
  ctx.save();ctx.globalAlpha=Math.min(1,(1-p)*3);
  if(e.type==='score')caption(e.text,e.x,e.y,F*.42*(1+.16*Math.sin(5*p)),e.color,-.105);
  else if(e.type==='bounce')sprite(3,e.x,e.y,F*(1-.38*p),p*8);
  else if(e.type==='puff')oval(e.x,e.y,F*.135*(1-p),F*.125*(1-p),e.color);
  else spark(e.x,e.y,F*.13*(1-p),e.color,p*6);
  ctx.restore();
 }
 if(g.message){
  const m=g.message,f=reduce?1:Math.min(1,(m.duration-m.left)*9);
  ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,m.left*5,f*2));
  caption(m.text,W*.5,H*.275,Math.min(H*.071,W*.081)*(.9+.1*f),m.color,-.045);
  ctx.restore();
 }
}
screen('menu');
})();
