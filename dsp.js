(function(g){
const db=v=>10*Math.log10(v+1e-12),Y=()=>new Promise(r=>setTimeout(r));
function coef(t,fs,f,q,gd){const A=Math.pow(10,(gd||0)/40),w=2*Math.PI*f/fs,c=Math.cos(w),s=Math.sin(w),al=s/(2*q),T=2*Math.sqrt(A)*al;let b0,b1,b2,a0,a1,a2;
if(t=='hp'){b0=(1+c)/2;b1=-(1+c);b2=b0;a0=1+al;a1=-2*c;a2=1-al}
else if(t=='notch'){b0=1;b1=-2*c;b2=1;a0=1+al;a1=-2*c;a2=1-al}
else if(t=='peak'){b0=1+al*A;b1=-2*c;b2=1-al*A;a0=1+al/A;a1=-2*c;a2=1-al/A}
else if(t=='ls'){b0=A*((A+1)-(A-1)*c+T);b1=2*A*((A-1)-(A+1)*c);b2=A*((A+1)-(A-1)*c-T);a0=(A+1)+(A-1)*c+T;a1=-2*((A-1)+(A+1)*c);a2=(A+1)+(A-1)*c-T}
else{b0=A*((A+1)+(A-1)*c+T);b1=-2*A*((A-1)+(A+1)*c);b2=A*((A+1)+(A-1)*c-T);a0=(A+1)-(A-1)*c+T;a1=2*((A-1)-(A+1)*c);a2=(A+1)-(A-1)*c-T}
return[b0/a0,b1/a0,b2/a0,a1/a0,a2/a0]}
function bq(x,k){const[b0,b1,b2,a1,a2]=k;let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=x[i],y=b0*v+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=y;x[i]=y}}
function step(k){const[b0,b1,b2,a1,a2]=k;let x1=0,x2=0,y1=0,y2=0;return v=>{const y=b0*v+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=y;return y}}

function lufs(x,sr){const f1=step(coef('hs',sr,1681.9744509555319,.7071752369554196,3.999843853973347)),f2=step(coef('hp',sr,38.13547087613982,.5003270373253953));
const sub=Math.round(sr*.1),nb=Math.floor(x.length/sub),e=new Float64Array(nb);
for(let j=0;j<nb;j++){let s=0;for(let i=j*sub,E=i+sub;i<E;i++){const y=f2(f1(x[i]));s+=y*y}e[j]=s/sub}
const bl=[];for(let j=0;j+4<=nb;j++)bl.push((e[j]+e[j+1]+e[j+2]+e[j+3])/4);
const L=m=>-.691+10*Math.log10(m),a=bl.filter(m=>L(m)>-70);if(!a.length)return -Infinity;
const t=L(a.reduce((p,c)=>p+c,0)/a.length)-10,r=a.filter(m=>L(m)>t);if(!r.length)return -Infinity;
return L(r.reduce((p,c)=>p+c,0)/r.length)}
function peak(x){let m=0;for(let i=0;i<x.length;i++){const a=Math.abs(x[i]);if(a>m)m=a}return m}
function truePeak(x){let m=peak(x);const th=m*.5;
for(let i=1;i<x.length-2;i++){const p0=x[i-1],p1=x[i],p2=x[i+1],p3=x[i+2];if(Math.abs(p1)<th&&Math.abs(p2)<th)continue;
for(let t=.25;t<1;t+=.25){const q=.5*(2*p1+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t);if(Math.abs(q)>m)m=Math.abs(q)}}
return m}
function limit(x,sr,c){const la=Math.round(sr*.004);for(let p=0;p<x.length;p++){const a=Math.abs(x[p]);if(a<=c)continue;const G=c/a;
for(let d=-la;d<=la;d++){const i=p+d;if(i<0||i>=x.length)continue;x[i]*=1-(1-G)*.5*(1+Math.cos(Math.PI*d/la))}}}

function comp(x,sr,T,R,K,atk,rel){const ac=Math.exp(-1/(sr*atk)),rc=Math.exp(-1/(sr*rel)),B=32;let env=0,gp=1;
for(let i=0;i<x.length;i+=B){const E=Math.min(i+B,x.length);for(let j=i;j<E;j++){const a=Math.abs(x[j]);env=a>env?ac*env+(1-ac)*a:rc*env+(1-rc)*a}
const o=20*Math.log10(env+1e-9)-T;let gd=0;if(2*o>K)gd=(1/R-1)*o;else if(2*o>-K)gd=(1/R-1)*(o+K/2)*(o+K/2)/(2*K);
const gn=Math.pow(10,gd/20);for(let j=i;j<E;j++)x[j]*=gp+(gn-gp)*(j-i+1)/(E-i);gp=gn}}
function expand(x,sr,T){const ac=Math.exp(-1/(sr*.003)),rc=Math.exp(-1/(sr*.25)),B=32;let env=0,gp=1;
for(let i=0;i<x.length;i+=B){const E=Math.min(i+B,x.length);for(let j=i;j<E;j++){const a=Math.abs(x[j]);env=a>env?ac*env+(1-ac)*a:rc*env+(1-rc)*a}
const d=20*Math.log10(env+1e-9),gd=d<T?-Math.min(9,(T-d)*.6):0,gn=Math.pow(10,gd/20);
for(let j=i;j<E;j++)x[j]*=gp+(gn-gp)*(j-i+1)/(E-i);gp=gn}}
function deess(x,sr,amt){const hp=step(coef('hp',sr,5500,.7)),ac=Math.exp(-1/(sr*.001)),rc=Math.exp(-1/(sr*.04)),B=32;let env=0,gp=1,h=new Float32Array(B);
const thr=Math.pow(10,-36/20);
for(let i=0;i<x.length;i+=B){const E=Math.min(i+B,x.length);for(let j=i;j<E;j++){const v=hp(x[j]);h[j-i]=v;const a=Math.abs(v);env=a>env?ac*env+(1-ac)*a:rc*env+(1-rc)*a}
const gn=env>thr?Math.pow(thr/env,amt):1;for(let j=i;j<E;j++){const gg=gp+(gn-gp)*(j-i+1)/(E-i);x[j]-=h[j-i]*(1-gg)}gp=gn}}

async function process(x,sr,mode,floorDb,prog){const clean=mode!='narrator',narr=mode!='clean';
if(clean){prog('إزالة الهمهمة والضوضاء');bq(x,coef('hp',sr,70,.7));for(const f of[50,100,150])bq(x,coef('notch',sr,f,30));await Y();expand(x,sr,Math.max(floorDb+8,-60));await Y();prog('تقليل الحدّة');deess(x,sr,narr?.7:.45);await Y()}
if(narr){prog('صوت الراوي: دفء ووضوح');if(!clean)bq(x,coef('hp',sr,75,.7));bq(x,coef('ls',sr,140,.8,2.5));bq(x,coef('peak',sr,380,1,-2));bq(x,coef('peak',sr,3200,.9,2));await Y();
prog('ضغط الديناميكا');comp(x,sr,-24,3,10,.012,.18);await Y()}
prog('ضبط الجهارة -16 LUFS');let l=lufs(x,sr);if(isFinite(l)){const k=Math.pow(10,(-16-l)/20);for(let i=0;i<x.length;i++)x[i]*=k}
await Y();prog('تحديد الذروات');let c=Math.pow(10,-1.5/20);for(let n=0;n<4;n++){limit(x,sr,c);const tp=20*Math.log10(truePeak(x)+1e-9);if(tp<=-1)break;c*=Math.pow(10,-(tp+1.05)/20);await Y()}
return{lufs:lufs(x,sr),tp:20*Math.log10(truePeak(x)+1e-9)}}

function analyze(x,sr){const hop=Math.round(sr*.005),fps=sr/hop,n=Math.floor(x.length/hop),fr=s=>Math.round(s*fps),out={cuts:[],starts:[],claps:0,sils:0,floor:-60};if(n<fr(1))return out;
const e=new Float32Array(n),z=new Float32Array(n);
for(let f=0;f<n;f++){let s=0,zc=0,p=x[f*hop];for(let i=f*hop,j=0;j<hop;j++,i++){const v=x[i];s+=v*v;if((v>=0)!==(p>=0))zc++;p=v}e[f]=db(s/hop);z[f]=zc/hop}
const so=Float32Array.from(e).sort(),pc=q=>so[Math.floor(q*(n-1))],floor=pc(.1);let thr=Math.min(Math.max(floor+12,-60),pc(.9)-18);out.floor=floor;
const v=new Uint8Array(n);for(let f=0;f<n;f++)v[f]=e[f]>thr?1:0;
const runs=val=>{const r=[];let a=-1;for(let f=0;f<=n;f++){const t=f<n&&v[f]==val;if(t&&a<0)a=f;if(!t&&a>=0){r.push([a,f]);a=-1}}return r};
for(const[a,b]of runs(0))if(a>0&&b<n&&b-a<fr(.12))v.fill(1,a,b);
const P=runs(0).filter(r=>r[1]-r[0]>=fr(.35)),V=runs(1);
P.forEach(p=>{if(p[1]<n)out.starts.push(p[1]/fps)});
const pre=new Float64Array(n+1);for(let f=0;f<n;f++)pre[f+1]=pre[f]+e[f];
const t=f=>f/fps,cuts=out.cuts;let id=0,last=-1e9;
for(let i=fr(.35);i<n-fr(.2);i++){if(i-last<fr(.4)||e[i]<thr+20)continue;let mx=1;for(let k=-4;k<=4;k++)if(e[i+k]>e[i])mx=0;if(!mx)continue;
const ref=(pre[i-fr(.06)]-pre[i-fr(.3)])/(fr(.3)-fr(.06)),rise=e[i]-ref,rs=e[i]-e[i-3];
const dec=e[i]-(pre[i+fr(.15)]-pre[i+fr(.06)])/(fr(.15)-fr(.06)),zc=Math.max(z[i],z[i+1]);
if(rise<12||rs<10||dec<14||zc<.1)continue;last=i;
const conf=rise>=18&&dec>=20;let run=V.find(r=>i>=r[0]&&i<r[1])||[i,i+1];const iso=run[1]-run[0]<fr(.4);
const prior=P.filter(p=>p[1]<=run[0]);let sp=iso?prior[prior.length-2]:prior[prior.length-1];if(!sp)sp=prior[prior.length-1];
const cs=sp?Math.max(sp[1]-fr(.12),sp[0]+fr(.15)):Math.max(0,run[0]-fr(1.5));
const np=P.find(p=>p[0]>=run[1]-fr(.05));const ce=np?Math.max(run[1]+fr(.05),np[1]-fr(.4)):n;
cuts.push({id:id++,type:'clap',s:t(cs),e:t(ce),on:conf,conf,clap:t(i),label:'جملة خاطئة + سقفة'});out.claps++}
const hit=(a,b)=>cuts.some(c=>a<c.e&&b>c.s);
for(const[a,b]of P){if(a>0&&b<n&&b-a>=fr(1.3)){const s=t(a+fr(.4)),e2=t(b-fr(.4));if(!hit(s,e2)){cuts.push({id:id++,type:'sil',s,e:e2,on:true,conf:true,label:'سكتة طويلة'});out.sils++}}}
if(V.length){const a=V[0][0],b=V[V.length-1][1];if(a>fr(.8)){cuts.push({id:id++,type:'trim',s:0,e:t(a-fr(.4)),on:true,conf:true,label:'قصّ البداية'});out.sils++}
if(n-b>fr(1)){cuts.push({id:id++,type:'trim',s:t(b+fr(.6)),e:n/fps,on:true,conf:true,label:'قصّ النهاية'});out.sils++}}
cuts.sort((p,q)=>p.s-q.s);return out}

function merged(cuts,sr,len){const a=cuts.filter(c=>c.on).map(c=>[Math.max(0,Math.round(c.s*sr)),Math.min(len,Math.round(c.e*sr))]).filter(r=>r[1]>r[0]).sort((p,q)=>p[0]-q[0]),m=[];
for(const r of a){const l=m[m.length-1];if(l&&r[0]<=l[1])l[1]=Math.max(l[1],r[1]);else m.push(r.slice())}return m}
function applyCuts(x,sr,cuts){const m=merged(cuts,sr,x.length),seg=[];let p=0;for(const r of m){if(r[0]>p)seg.push([p,r[0]]);p=r[1]}if(p<x.length)seg.push([p,x.length]);
let n=0;seg.forEach(s=>n+=s[1]-s[0]);const o=new Float32Array(n),F=Math.round(sr*.004);let q=0;
seg.forEach((s,k)=>{o.set(x.subarray(s[0],s[1]),q);const L=s[1]-s[0];if(k>0)for(let i=0;i<Math.min(F,L);i++)o[q+i]*=i/F;if(k<seg.length-1||s[1]<x.length)for(let i=0;i<Math.min(F,L);i++)o[q+L-1-i]*=i/F;q+=L});return o}
function peaks(x,sr,rate){const h=sr/rate,n=Math.ceil(x.length/h),mn=new Float32Array(n),mx=new Float32Array(n);
for(let b=0;b<n;b++){let lo=0,hi=0;for(let i=Math.floor(b*h),E=Math.min(x.length,Math.floor((b+1)*h));i<E;i++){const v=x[i];if(v<lo)lo=v;if(v>hi)hi=v}mn[b]=lo;mx[b]=hi}return{mn,mx,rate}}

function wav(x,sr,bits){const B=bits/8,n=x.length,buf=new ArrayBuffer(44+n*B),d=new DataView(buf),w=(o,s)=>{for(let i=0;i<s.length;i++)d.setUint8(o+i,s.charCodeAt(i))};
w(0,'RIFF');d.setUint32(4,36+n*B,true);w(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,sr,true);d.setUint32(28,sr*B,true);d.setUint16(32,B,true);d.setUint16(34,bits,true);w(36,'data');d.setUint32(40,n*B,true);
const mx=Math.pow(2,bits-1);let o=44;for(let i=0;i<n;i++){let k=Math.round(Math.max(-1,Math.min(1,x[i]))*mx);if(k>=mx)k=mx-1;if(bits==16){d.setInt16(o,k,true);o+=2}else{d.setUint8(o,k&255);d.setUint8(o+1,(k>>8)&255);d.setUint8(o+2,(k>>16)&255);o+=3}}
return new Blob([buf],{type:'audio/wav'})}
async function mp3(x,sr,prog){const enc=new lamejs.Mp3Encoder(1,sr,320),N=1152,out=[],t=new Int16Array(N);
for(let i=0;i<x.length;i+=N){const L=Math.min(N,x.length-i);for(let j=0;j<N;j++){const v=j<L?x[i+j]:0;t[j]=Math.max(-32768,Math.min(32767,Math.round(v*32767)))}
const b=enc.encodeBuffer(t);if(b.length)out.push(new Uint8Array(b));if((i/N)%400==0){prog&&prog(i/x.length);await Y()}}
const f=enc.flush();if(f.length)out.push(new Uint8Array(f));return new Blob(out,{type:'audio/mpeg'})}
g.DSP={analyze,applyCuts,process,lufs,truePeak,peaks,wav,mp3,db};if(typeof module!='undefined')module.exports=g.DSP})(typeof self!='undefined'?self:globalThis);
