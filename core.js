// แบบจำลอง ADC (หน่วย SI)
const Core=(()=>{
const E=1e-9;
// Dual slope: อินทิเกรเตอร์กลับเฟส อิ่มตัวที่ −Vs, นับ clock ระหว่าง T2 (gate='t2') หรือตลอด T1+T2 (gate='all')
const dual=({Vin,Vref,R,C,N1,f,Vs,gate})=>{const RC=R*C,T1=N1/f,ideal=Vin*T1/RC,P=[[0,0]];let T2=0,sat=ideal>Vs*(1+E),vp=Math.min(ideal,Vs);
 if(sat){const ts=Vs*RC/Vin,d=T1-ts,vn=Vin*(1-Math.exp(-d/RC)),tr=RC*Math.log((vn+Vref)/Vref);T2=tr+Vs*RC/Vref;P.push([ts,-Vs],[T1+tr,-Vs],[T1+T2,0])}else{T2=ideal*RC/Vref;P.push([T1,-ideal],[T1+T2,0])}
 const n=Math.floor(T2*f+1e-6),W=(T1+Math.max(T2,.25*T1))*1.12;P.push([W,0]);
 return{T1,T2,n,cnt:gate==='all'?N1+n:n,val:n/N1*Vref,true:Vin,lsb:Vref/N1,sat,need:ideal,vp,W,P,RC,Cmin:Vin*T1/(R*Vs),v:t=>{for(let i=1;i<P.length;i++)if(t<=P[i][0]){const[a,x]=P[i-1],[b,y]=P[i];return b===a?y:x+(y-x)*(t-a)/(b-a)}return 0},on:t=>gate==='all'?t<T1+T2:t>=T1&&t<T1+T2,g0:gate==='all'?0:T1}};
// Multi slope: หน่วยของ v คือ Vref·clock/RC, Rup = Rdn, ลาดลง 1, 1/10, 1/100
const multi=({Vin,Vref,N1,f})=>{const x=Vin/Vref*N1,n1=Math.ceil(x-1e-9),r1=n1-x,n2=Math.max(0,Math.ceil(r1*10-1e-8)),r2=n2/10-r1,n3=Math.max(0,Math.ceil(r2*100-1e-7)),r3=n3/100-r2,k=[0,N1,N1+n1,N1+n1+n2,N1+n1+n2+n3],y=[0,x,-r1,r2,-r3],Tc=1/f;return{x,n1,n2,n3,k,y,Tc,W:k[4]*Tc*1.06,P:[...k.map((q,i)=>[q*Tc,y[i]]),[k[4]*Tc*1.06,y[4]]],val:(n1-n2/10+n3/100)/N1*Vref,v1:Math.floor(x+1e-9)/N1*Vref,lsb1:Vref/N1,lsb:Vref/N1/100,clk:k[4],dual:N1*100+Math.floor(x*100),res:t=>{const c=t/Tc;let i=1;while(i<4&&c>k[i])i++;return c>=k[4]?y[4]:k[i]===k[i-1]?y[i]:y[i-1]+(y[i]-y[i-1])*(c-k[i-1])/(k[i]-k[i-1])},ph:t=>{const c=t/Tc;for(let i=1;i<5;i++)if(c<k[i])return i;return 5}}};
// Quantizer: den = 2^N หรือ 2^N−1, cp = ชดเชย ½ LSB
const quant=({Vin,Vref,N,cp,alt})=>{const m=2**N,lsb=Vref/(alt?m-1:m),r=Vin/lsb,n=Math.max(0,Math.min(m-1,Math.floor(r+(cp?.5:0)+1e-9)));return{m,lsb,r,n,q:r-n,back:n*lsb,th:k=>(k-(cp?.5:0))*lsb}};
const lm3914=({Vin,Vref})=>Math.max(0,Math.min(10,Math.floor(Vin/Vref*10+1e-9)));
// Flash 2 บิต: เอาต์พุต LM339 เป็น active LOW, decoder จาก 74HC04 + 74HC02
const flash2=({Vin,Vref})=>{const c=k=>Vin>=k*Vref/4-1e-9?0:1,g=c(1),y=c(2),r=c(3),yn=1-y,rn=1-r,nor=(a,b)=>a||b?0:1,b=nor(yn,rn),cc=nor(rn,b),d0=nor(g,cc),d1=nor(0,b);return{g,y,r,yn,rn,b,c:cc,d0,d1,n:d1*2+d0}};
// Sample and hold
const sh=({f,fs,duty,Ch,leak,N,Vref,Ron=100})=>{const W=Math.min(3/f,60/fs)>=6/fs?Math.min(3/f,60/fs):6/fs,Ts=1/fs,ta=duty*Ts,vin=t=>Vref/2+Vref/2*.95*Math.sin(2*Math.PI*f*t),tau=Ron*Ch,P=[],S=[];let v=vin(0);const K=Math.ceil(W/Ts-1e-9),n1=24;for(let k=0;k<K;k++){const t0=k*Ts;for(let i=1;i<=n1;i++){const t=t0+ta*i/n1,a=Math.exp(-ta/n1/tau);v=vin(t)+(v-vin(t))*a;if(t<=W)P.push([t,v])}const h=v,th=t0+ta;v=Math.max(0,h-leak/Ch*(Ts-ta));S.push({t:th,v:h,e:v,n:Math.min(2**N-1,Math.floor(h/Vref*2**N+1e-9))});if(t0+Ts<=W*1.0001)P.push([t0+Ts,v])}
 return{W,Ts,ta,vin,P,S,K,tau,droop:leak/Ch*(Ts-ta),lsb:Vref/2**N,alias:f>fs/2*(1+1e-9),fa:Math.abs(f-Math.round(f/fs)*fs)}};
// Ramp / servo
const ramp=({Vin,Vref,N,f,mode,src,fin})=>{const m=2**N,lsb=Vref/m,Tc=1/f,vin=t=>src==='sine'?Vin/2*(1+Math.sin(2*Math.PI*fin*t)):Vin;let n=0,k=0;const D=[],G=[],conv=[];
 if(mode==='servo'){const far=N>8;if(far)n=Math.max(0,Math.floor(vin(0)/lsb)-20);const K=src==='sine'?Math.min(900,Math.max(40,Math.ceil(2*f/fin))):Math.min(900,Math.ceil(Vin/lsb)-n+14);for(;k<K;k++){D.push([k*Tc,n]);const up=vin(k*Tc)>n*lsb;n=Math.max(0,Math.min(m-1,n+(up?1:-1)))}return{m,lsb,Tc,K,W:K*Tc,D,G:null,zoom:far&&src!=='sine'?24:0,conv,vin,track:2*Math.PI*fin*Vin/2>lsb*f}}
 const lim=src==='sine'?Math.max(m*2.4,Math.min(900,Math.ceil(2*f/fin))):1e9;let done=0;while(k<lim&&done<(src==='sine'?40:2)){const s=k;n=0;D.push([k*Tc,0]);while(vin(k*Tc)>n*lsb+1e-12&&n<m-1&&k<lim){k++;n++;D.push([k*Tc,n])}conv.push({s:s*Tc,e:k*Tc,n,v:vin(k*Tc)});const gap=Math.max(2,Math.round(m*.06));k+=gap;done++}
 return{m,lsb,Tc,K:k,W:k*Tc,D,conv,vin,n:conv[0].n,tc:conv[0].n*Tc,tmax:(m-1)*Tc,val:conv[0].n*lsb}};
// SAR
const sar=({Vin,Vref,N,f})=>{const m=2**N,lsb=Vref/m,Tc=1/f;let n=0;const st=[];for(let i=N-1;i>=0;i--){const t=n|1<<i,ok=Vin>=t*lsb-1e-12;st.push({t,v:t*lsb,ok,bit:i});if(ok)n=t;st.at(-1).n=n}return{m,lsb,Tc,st,n,val:n*lsb,W:(N+2)*Tc,tc:(N+1)*Tc}};
return{dual,multi,quant,lm3914,flash2,sh,ramp,sar}})();
if(typeof module!=='undefined')module.exports=Core;
