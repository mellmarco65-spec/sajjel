const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],Y=()=>new Promise(r=>setTimeout(r));
const S={id:null,sr:48000,x:null,pk:null,cuts:[],hist:[],a:null,mode:'full',cur:0,t0:0,pps:40,mA:null,edited:null,pre:null,fin:null,exp:{}};
const fmt=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
/* ---------- تخزين محلي (IndexedDB) ---------- */
const DB=new Promise((ok,no)=>{const r=indexedDB.open('sajjel',1);r.onupgradeneeded=()=>{r.result.createObjectStore('meta',{keyPath:'id'});r.result.createObjectStore('blob')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(st,m,fn)=>{const d=await DB;return new Promise((ok,no)=>{const t=d.transaction(st,m),q=fn(t.objectStore(st));t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>no(t.error)})};
const put=(st,v,k)=>tx(st,'readwrite',s=>s.put(v,k)),get=(st,k)=>tx(st,'readonly',s=>s.get(k)),all=st=>tx(st,'readonly',s=>s.getAll()),del=(st,k)=>tx(st,'readwrite',s=>s.delete(k));
/* ---------- تنقل ---------- */
function go(t){$$('section').forEach(s=>s.classList.toggle('on',s.id=='s-'+t));$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t==t));if(t=='ed')draw();if(t=='lib')lib()}
$$('nav button').forEach(b=>b.onclick=()=>go(b.dataset.t));
/* ---------- تسجيل ---------- */
let R=null,stream=null,wl=null;
async function mics(){try{const d=(await navigator.mediaDevices.enumerateDevices()).filter(x=>x.kind=='audioinput'),sel=$('#mic'),v=sel.value;sel.innerHTML=d.map((x,i)=>`<option value="${x.deviceId}">${x.label||'ميكروفون '+(i+1)}</option>`).join('')||'<option>الميكروفون الافتراضي</option>';if(v)sel.value=v}catch(e){}}
async function stor(){try{const e=await navigator.storage.estimate();$('#stor').textContent='المساحة المتاحة: '+((e.quota-e.usage)/1e9).toFixed(1)+' جيجابايت تقريباً'}catch(e){$('#stor').textContent=''}}
mics();stor();
$('#bRec').onclick=async()=>{
 try{
  const ctx=new(window.AudioContext||webkitAudioContext)();await ctx.resume();
  stream=await navigator.mediaDevices.getUserMedia({audio:{deviceId:$('#mic').value?{exact:$('#mic').value}:undefined,echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1}});
  await mics();
  const code=`registerProcessor('cap',class extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true}})`;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
  const src=ctx.createMediaStreamSource(stream),node=new AudioWorkletNode(ctx,'cap',{channelCount:1,channelCountMode:'explicit'}),z=ctx.createGain();z.gain.value=0;src.connect(node);node.connect(z);z.connect(ctx.destination);
  const sr=ctx.sampleRate,id='r'+Date.now(),chunks=[];
  R={ctx,sr,id,chunks,buf:new Int16Array(sr*5),pos:0,n:0,total:0,paused:false,peak:0,hold:0,name:'تسجيل '+new Date().toLocaleString('sv').slice(0,16).replace(':','-')};
  await put('meta',{id,name:R.name,date:Date.now(),sr,n:0,partial:true});
  node.port.onmessage=m=>{if(R.paused)return;const a=m.data;let pk=0;for(let i=0;i<a.length;i++){const v=a[i],av=Math.abs(v);if(av>pk)pk=av;R.buf[R.pos++]=Math.max(-32768,Math.min(32767,Math.round(v*32768)));
   if(R.pos==R.buf.length){const b=R.buf;chunks.push(b);put('blob',b,id+':'+R.n++);R.buf=new Int16Array(sr*5);R.pos=0}}R.total+=a.length;R.peak=Math.max(pk,R.peak*.9);if(pk>=.97)R.hold=Date.now()+2500};
  R.tick=setInterval(()=>{$('#tm').textContent=fmt(R.total/sr);const p=R.peak,d=20*Math.log10(p+1e-5);$('#mb').style.width=Math.max(0,Math.min(100,(d+60)/60*100))+'%';$('#mb').style.background=p>=.97?'var(--rd)':p>.7?'var(--br)':'var(--gn)';
   $('#warn').textContent=Date.now()<R.hold?'⚠ الصوت مرتفع جداً ويتشوّه — ابتعد قليلاً عن الميكروفون':''},100);
  try{wl=await navigator.wakeLock.request('screen')}catch(e){}
  $('#bRec').hidden=true;$('#bPause').hidden=false;$('#bStop').hidden=false;$('#mic').disabled=true;
 }catch(e){alert('تعذّر فتح الميكروفون. اسمح لـ Safari/التطبيق باستخدام الميكروفون من الإعدادات، ثم أعد المحاولة.\n'+e.message)}};
$('#bPause').onclick=()=>{R.paused=!R.paused;$('#bPause').textContent=R.paused?'استكمال':'إيقاف مؤقت'};
$('#bStop').onclick=async()=>{
 clearInterval(R.tick);stream.getTracks().forEach(t=>t.stop());R.ctx.close();try{wl&&wl.release()}catch(e){}
 const last=R.buf.slice(0,R.pos);if(last.length){R.chunks.push(last);await put('blob',last,R.id+':'+R.n++)}
 const total=R.chunks.reduce((a,c)=>a+c.length,0);await put('meta',{id:R.id,name:R.name,date:Date.now(),sr:R.sr,n:R.n,dur:total/R.sr});
 const x=new Float32Array(total);let o=0;for(const c of R.chunks){for(let i=0;i<c.length;i++)x[o+i]=c[i]/32768;o+=c.length}
 const id=R.id,sr=R.sr,nm=R.name;R=null;$('#bRec').hidden=false;$('#bPause').hidden=true;$('#bStop').hidden=true;$('#mic').disabled=false;$('#tm').textContent='00:00';$('#mb').style.width=0;$('#warn').textContent='';$('#bPause').textContent='إيقاف مؤقت';
 await open(id,sr,x,nm);stor()};
/* ---------- فتح تسجيل وتحليله ---------- */
async function open(id,sr,x,name,saved){
 stopP();Object.assign(S,{id,sr,x,cuts:[],hist:[],cur:0,t0:0,mA:null,fin:null,exp:{},edited:null,pre:null});$('#nm').value=name;go('ed');
 $('#hint').textContent='جارٍ تحليل التسجيل…';await Y();S.pk=DSP.peaks(x,sr,200);
 S.a=DSP.analyze(x,sr);S.cuts=saved&&saved.cuts?saved.cuts:S.a.cuts;
 S.pps=Math.min(60,Math.max(8,($('#wv').clientWidth||600)/Math.max(10,x.length/sr)));$('#hint').textContent='المس الموجة لتحديد المؤشر، واسحب للتنقل. الأصلي لا يُمسّ أبداً: كل حذف هنا قابل للإلغاء.';
 $('#res').hidden=true;refresh()}
const dur=()=>S.x?S.x.length/S.sr:0;
function persist(){if(!S.id)return;get('meta',S.id).then(m=>m&&put('meta',{...m,name:$('#nm').value,cuts:S.cuts}))}
function snap(){S.hist.push(JSON.stringify(S.cuts));if(S.hist.length>60)S.hist.shift()}
function refresh(){S.edited=null;S.fin=null;S.exp={};const act=S.cuts.filter(c=>c.on),rem=DSP.applyCuts?0:0;
 const m=S.cuts.filter(c=>c.on);let sum=0;{const a=m.map(c=>[c.s,c.e]).sort((p,q)=>p[0]-q[0]);let e=-1;for(const r of a){const s=Math.max(r[0],e);if(r[1]>s)sum+=r[1]-s;e=Math.max(e,r[1])}}
 $('#n1').textContent=S.cuts.filter(c=>c.type=='clap').length;$('#n2').textContent=S.cuts.filter(c=>c.type!='clap'&&c.type!='man').length;$('#n3').textContent=fmt(dur());$('#n4').textContent=fmt(dur()-sum);
 const T={clap:'جملة خاطئة + سقفة',sil:'سكتة طويلة',trim:'قصّ طرف',man:'حذف يدوي'};
 $('#cl').innerHTML=S.cuts.map((c,i)=>`<div class="card cut ${c.conf?'':'low'} ${c.on?'':'off'}"><div class="row" style="margin:0"><b style="flex:1">${T[c.type]||c.label} <small>${fmt(c.s)} ← ${fmt(c.e)} (${(c.e-c.s).toFixed(1)} ث)</small></b><button class="btn sm ${c.on?'p':''}" data-a="tg" data-i="${i}">${c.on?'مُفعَّل':'غير مُفعَّل'}</button></div>
 ${c.conf?'':'<small>غير متأكد — استمع ثم فعّل الحذف إن كان صحيحاً.</small>'}
 <div class="row" style="margin:6px 0 0"><button class="btn sm" data-a="pl" data-i="${i}">▶ استمع للوصلة</button><button class="btn sm" data-a="sh" data-i="${i}">عرض</button><button class="btn sm" data-a="s-" data-i="${i}">بداية −</button><button class="btn sm" data-a="s+" data-i="${i}">بداية +</button><button class="btn sm" data-a="e-" data-i="${i}">نهاية −</button><button class="btn sm" data-a="e+" data-i="${i}">نهاية +</button>${c.type=='clap'?`<button class="btn sm" data-a="fa" data-i="${i}">جملة أبعد</button><button class="btn sm" data-a="ne" data-i="${i}">جملة أقرب</button>`:''}<button class="btn sm d" data-a="rm" data-i="${i}">إزالة</button></div></div>`).join('')||'<div class="card mu">لا توجد اقتراحات. يمكنك الحذف يدوياً من الموجة.</div>';
 draw();persist()}
$('#cl').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.i,c=S.cuts[i],a=b.dataset.a;if(a=='pl'){return prev(c)}if(a=='sh'){S.t0=Math.max(0,c.s-2);S.cur=c.s;draw();$('#wv').scrollIntoView({behavior:'smooth',block:'center'});return}
 snap();const d=.1,st=S.a.starts;
 if(a=='tg')c.on=!c.on;else if(a=='s-')c.s=Math.max(0,c.s-d);else if(a=='s+')c.s=Math.min(c.e-.05,c.s+d);else if(a=='e-')c.e=Math.max(c.s+.05,c.e-d);else if(a=='e+')c.e=Math.min(dur(),c.e+d);
 else if(a=='fa'){const p=st.filter(v=>v<c.s-.3);if(p.length)c.s=p[p.length-1]-.12}else if(a=='ne'){const p=st.find(v=>v>c.s+.3&&v<c.e-.3);if(p)c.s=p-.12}else if(a=='rm')S.cuts.splice(i,1);
 refresh()};
$('#un').onclick=()=>{if(S.hist.length){S.cuts=JSON.parse(S.hist.pop());refresh()}};
/* ---------- تشغيل ---------- */
let P=null,pc=null;const ac=()=>pc||(pc=new(window.AudioContext||webkitAudioContext)());
function stopP(){if(P){try{P.src.onended=null;P.src.stop()}catch(e){}P=null}cancelAnimationFrame(P&&P.raf)}
async function play(x,sr,off,cb){stopP();const c=ac();await c.resume();const b=c.createBuffer(1,x.length,sr);b.copyToChannel(x,0);const s=c.createBufferSource();s.buffer=b;s.connect(c.destination);
 const p={src:s,t:c.currentTime,off:off||0,x,sr};P=p;s.onended=()=>{if(P===p){P=null;cb&&cb(-1)}};s.start(0,p.off);const tick=()=>{if(P!==p)return;cb&&cb(p.off+c.currentTime-p.t);p.raf=requestAnimationFrame(tick)};tick();return p}
const pos=()=>P?P.off+ac().currentTime-P.t:0;
function prev(c){const sr=S.sr,a=Math.max(0,c.s-1.5),b=Math.min(dur(),c.e+1.5),n=[{s:c.s,e:c.e,on:true}],A=S.x.subarray(Math.round(a*sr),Math.round(c.s*sr)),B=S.x.subarray(Math.round(c.e*sr),Math.round(b*sr)),o=new Float32Array(A.length+B.length);o.set(A);o.set(B,A.length);
 const F=Math.round(sr*.004);for(let i=0;i<F&&i<A.length;i++)o[A.length-1-i]*=i/F;for(let i=0;i<F&&i<B.length;i++)o[A.length+i]*=i/F;play(o,sr,0)}
$('#pO').onclick=()=>play(S.x,S.sr,S.cur,t=>{if(t>=0){S.cur=t;const w=$('#wv').clientWidth;if((t-S.t0)*S.pps>w*.9)S.t0=t-.1*w/S.pps;draw()}});
$('#pE').onclick=()=>{if(!S.edited)S.edited=DSP.applyCuts(S.x,S.sr,S.cuts);play(S.edited,S.sr,0)};$('#pS').onclick=stopP;$('#aS').onclick=stopP;
/* ---------- الموجة ---------- */
const cv=$('#wv');function draw(){if(!S.pk||!cv.clientWidth)return;const d=devicePixelRatio||1,W=cv.clientWidth,H=cv.clientHeight;if(cv.width!=W*d){cv.width=W*d;cv.height=H*d}
 const g=cv.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,H);const{mn,mx,rate}=S.pk,m=H/2;
 for(const c of S.cuts){g.fillStyle=c.on?'rgba(229,96,77,.30)':'rgba(147,166,156,.14)';g.fillRect((c.s-S.t0)*S.pps,0,(c.e-c.s)*S.pps,H);if(c.clap!=null){g.fillStyle='#d2a94b';const x=(c.clap-S.t0)*S.pps;g.fillRect(x-1,0,2,14)}}
 g.fillStyle='#8fd3b4';for(let x=0;x<W;x++){const a=Math.floor((S.t0+x/S.pps)*rate),b=Math.max(a+1,Math.floor((S.t0+(x+1)/S.pps)*rate));let lo=0,hi=0;for(let i=a;i<b&&i<mn.length;i++){if(i<0)continue;if(mn[i]<lo)lo=mn[i];if(mx[i]>hi)hi=mx[i]}g.fillRect(x,m-hi*m*.95,1,Math.max(1,(hi-lo)*m*.95))}
 g.fillStyle='#93a69c';g.font='11px system-ui';const st=S.pps>30?1:S.pps>10?5:30;for(let t=Math.ceil(S.t0/st)*st;(t-S.t0)*S.pps<W;t+=st){const x=(t-S.t0)*S.pps;g.fillRect(x,H-8,1,8);g.fillText(fmt(t),x+3,H-10)}
 if(S.mA!=null){g.fillStyle='#d2a94b';g.fillRect((S.mA-S.t0)*S.pps,0,2,H)}g.fillStyle='#fff';g.fillRect((S.cur-S.t0)*S.pps,0,2,H)}
let dr=null;cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);dr={x:e.clientX,t0:S.t0,mv:false}};
cv.onpointermove=e=>{if(!dr)return;const dx=e.clientX-dr.x;if(Math.abs(dx)>6)dr.mv=true;if(dr.mv){S.t0=Math.max(0,Math.min(dur(),dr.t0-dx/S.pps));draw()}};
cv.onpointerup=e=>{if(dr&&!dr.mv){S.cur=Math.max(0,Math.min(dur(),S.t0+(e.clientX-cv.getBoundingClientRect().left)/S.pps));draw()}dr=null};
$('#zi').onclick=()=>{S.pps=Math.min(190,S.pps*1.6);draw()};$('#zo').onclick=()=>{S.pps=Math.max(2,S.pps/1.6);draw()};window.onresize=draw;
$('#mA').onclick=()=>{S.mA=S.cur;draw();$('#hint').textContent='حدّد الآن نهاية الحذف بلمس الموجة ثم «نهاية حذف هنا».'};
$('#mB').onclick=()=>{if(S.mA==null||S.cur==S.mA)return alert('اختر البداية أولاً ثم نقطة نهاية مختلفة.');snap();S.cuts.push({id:Date.now(),type:'man',s:Math.min(S.mA,S.cur),e:Math.max(S.mA,S.cur),on:true,conf:true,label:'حذف يدوي'});S.cuts.sort((p,q)=>p.s-q.s);S.mA=null;refresh()};
$('#tB').onclick=()=>{if(S.cur<.1)return;snap();S.cuts.push({id:Date.now(),type:'trim',s:0,e:S.cur,on:true,conf:true});S.cuts.sort((p,q)=>p.s-q.s);refresh()};
$('#tE').onclick=()=>{if(S.cur>dur()-.1)return;snap();S.cuts.push({id:Date.now(),type:'trim',s:S.cur,e:dur(),on:true,conf:true});S.cuts.sort((p,q)=>p.s-q.s);refresh()};
$('#nm').onchange=persist;
const share=async(blob,name)=>{const f=new File([blob],name,{type:blob.type});try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});return}}catch(e){if(e.name=='AbortError')return}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(a.href)},4000)};
const safe=()=>($('#nm').value||'تسجيل').replace(/[\/\\:*?"<>|]/g,'-').trim();
$('#bOrig').onclick=async()=>{const b=DSP.wav(S.x,S.sr,16);share(b,safe()+' - أصلي.wav')};
$('#go').onclick=()=>go('out');
/* ---------- المعالجة ---------- */
const MODES={clean:['تنظيف الصوت','إزالة الضوضاء والهمهمة وتخفيف الحدّة مع بقاء صوتك طبيعياً'],narrator:['صوت الراوي الديني','دفء ووضوح وضغط متوازن وحماية من الذروات'],full:['المعالجة الكاملة (موصى بها)','التنظيف + صوت الراوي معاً']};
$('#modes').innerHTML=Object.entries(MODES).map(([k,v])=>`<button class="mode ${k==S.mode?'on':''}" data-m="${k}" style="width:100%;text-align:right"><b>${v[0]}</b><small>${v[1]}</small></button>`).join('');
$('#modes').onclick=e=>{const b=e.target.closest('.mode');if(!b)return;S.mode=b.dataset.m;$$('.mode').forEach(m=>m.classList.toggle('on',m==b));S.fin=null;S.exp={};$('#res').hidden=true};
$('#bProc').onclick=async()=>{if(!S.x)return alert('سجّل أو افتح تسجيلاً من المكتبة أولاً.');stopP();const pg=$('#pg');pg.hidden=false;$('#res').hidden=true;$('#bProc').disabled=true;
 try{const set=t=>{$('#pgt').textContent=t;$('#pgb').style.width=Math.min(95,(parseFloat($('#pgb').style.width)||0)+14)+'%'};$('#pgb').style.width='0';set('تطبيق الحذف');await Y();
  S.pre=DSP.applyCuts(S.x,S.sr,S.cuts);S.edited=S.pre;const y=Float32Array.from(S.pre);const r=await DSP.process(y,S.sr,S.mode,S.a?S.a.floor:-60,set);
  S.fin=y;S.exp={};S.r=r;$('#r1').textContent=isFinite(r.lufs)?r.lufs.toFixed(1):'-';$('#r2').textContent=r.tp.toFixed(1);$('#r3').textContent=fmt(y.length/S.sr);$('#xo').innerHTML='';$('#res').hidden=false;pg.hidden=true;
  await put('blob',DSP.wav(y,S.sr,24),S.id+':final')}catch(e){$('#pgt').textContent='تعذّرت المعالجة (الذاكرة؟). جرّب تسجيلاً أقصر أو أغلق التطبيقات الأخرى. '+e.message}
 $('#bProc').disabled=false};
const ab=w=>{const x=w=='A'?S.fin:S.pre;if(!x)return;const p=pos();play(x,S.sr,P?p:0)};$('#aA').onclick=()=>ab('A');$('#aB').onclick=()=>ab('B');
$$('[data-x]').forEach(b=>b.onclick=async()=>{const k=b.dataset.x;if(!S.fin)return;b.disabled=true;const o=b.textContent;
 try{if(!S.exp[k]){b.textContent='جارٍ التجهيز…';S.exp[k]=k=='wav'?DSP.wav(S.fin,S.sr,24):await DSP.mp3(S.fin,S.sr,p=>b.textContent='ترميز MP3 '+Math.round(p*100)+'%')}
  const nm=safe()+' - نهائي.'+k,blob=S.exp[k],bt=document.createElement('button');bt.className='btn p';bt.textContent='حفظ في الملفات ('+k.toUpperCase()+' '+(blob.size/1e6).toFixed(1)+' MB)';bt.onclick=()=>share(blob,nm);$('#xo').appendChild(bt)}catch(e){alert('فشل التجهيز: '+e.message)}
 b.textContent=o;b.disabled=false});
/* ---------- المكتبة ---------- */
async function lib(){const m=(await all('meta')).sort((a,b)=>b.date-a.date);$('#lib').innerHTML=m.map(r=>`<div class="card"><b>${r.name}</b><div class="mu">${new Date(r.date).toLocaleString('ar')} — ${r.dur?fmt(r.dur):'غير مكتمل'}</div><div class="row"><button class="btn sm p" data-o="${r.id}">فتح</button><button class="btn sm d" data-d="${r.id}">حذف</button></div></div>`).join('')||'<div class="card mu">لا توجد تسجيلات بعد.</div>'}
$('#lib').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.d){if(!confirm('حذف هذا التسجيل نهائياً من الجهاز؟ (النسخة الأصلية أيضاً)'))return;const m=await get('meta',b.dataset.d);for(let i=0;i<=(m.n||0);i++)await del('blob',m.id+':'+i);await del('blob',m.id+':final');await del('meta',m.id);return lib()}
 if(b.dataset.o){const m=await get('meta',b.dataset.o),ch=[];for(let i=0;i<m.n;i++)ch.push(await get('blob',m.id+':'+i));const t=ch.reduce((a,c)=>a+c.length,0),x=new Float32Array(t);let o=0;for(const c of ch){for(let i=0;i<c.length;i++)x[o+i]=c[i]/32768;o+=c.length}open(m.id,m.sr,x,m.name,m)}};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
