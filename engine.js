const N8=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]],K8=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const isW=x=>x===x.toUpperCase();
function init(){const b=Array(64).fill('');'rnbqkbnr'.split('').forEach((c,i)=>{b[i]=c;b[56+i]=c.toUpperCase()});for(let i=0;i<8;i++){b[8+i]='p';b[48+i]='P'}return{b,t:1,cr:{K:1,Q:1,k:1,q:1},ep:-1}}
function att(b,sq,w){const r=sq>>3,c=sq&7,pr=w?r+1:r-1;
if(pr>=0&&pr<8)for(const dc of[-1,1])if(c+dc>=0&&c+dc<8&&b[pr*8+c+dc]===(w?'P':'p'))return 1;
for(const[dr,dc]of N8){const rr=r+dr,cc=c+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===(w?'N':'n'))return 1}
for(const[dr,dc]of K8){let rr=r+dr,cc=c+dc,f=1;while(rr>=0&&rr<8&&cc>=0&&cc<8){const x=b[rr*8+cc];if(x){const u=x.toUpperCase();if(isW(x)===!!w&&((f&&u==='K')||u==='Q'||(dr&&dc?u==='B':u==='R')))return 1;break}rr+=dr;cc+=dc;f=0}}return 0}
function gen(s){const b=s.b,w=!!s.t,L=[];
for(let i=0;i<64;i++){const x=b[i];if(!x||isW(x)!==w)continue;const u=x.toUpperCase(),r=i>>3,c=i&7,add=(t,e)=>L.push(Object.assign({f:i,t},e));
if(u==='P'){const d=w?-1:1,st=w?6:1,pr=w?0:7,r1=r+d;
if(r1>=0&&r1<8){if(!b[r1*8+c]){add(r1*8+c,r1===pr?{pm:1}:{});if(r===st&&!b[(r+2*d)*8+c])add((r+2*d)*8+c,{dp:1})}
for(const dc of[-1,1]){const cc=c+dc;if(cc<0||cc>7)continue;const t=r1*8+cc;if(b[t]&&isW(b[t])!==w)add(t,r1===pr?{pm:1}:{});else if(t===s.ep)add(t,{ep:1})}}}
else if(u==='N'||u==='K'){for(const[dr,dc]of u==='N'?N8:K8){const rr=r+dr,cc=c+dc;if(rr<0||rr>7||cc<0||cc>7)continue;const t=rr*8+cc;if(!b[t]||isW(b[t])!==w)add(t,{})}
if(u==='K'){const row=w?56:0,R=w?'R':'r';if(i===row+4&&!att(b,i,!w)){if(s.cr[w?'K':'k']&&!b[row+5]&&!b[row+6]&&b[row+7]===R&&!att(b,row+5,!w))add(row+6,{cs:1});if(s.cr[w?'Q':'q']&&!b[row+1]&&!b[row+2]&&!b[row+3]&&b[row]===R&&!att(b,row+3,!w))add(row+2,{cs:2})}}}
else for(const[dr,dc]of K8){if(u==='B'&&!(dr&&dc))continue;if(u==='R'&&dr&&dc)continue;let rr=r+dr,cc=c+dc;while(rr>=0&&rr<8&&cc>=0&&cc<8){const t=rr*8+cc;if(!b[t])add(t,{});else{if(isW(b[t])!==w)add(t,{});break}rr+=dr;cc+=dc}}}
return L}
function ap(s,m){const b=s.b.slice(),x=b[m.f],cr=Object.assign({},s.cr);let ep=-1;b[m.t]=x;b[m.f]='';
if(m.ep)b[m.t+(s.t?8:-8)]='';if(m.pm)b[m.t]=s.t?'Q':'q';
if(m.cs===1){b[m.t-1]=b[m.t+1];b[m.t+1]=''}if(m.cs===2){b[m.t+1]=b[m.t-2];b[m.t-2]=''}
if(m.dp)ep=(m.f+m.t)/2;if(x==='K'){cr.K=cr.Q=0}if(x==='k'){cr.k=cr.q=0}
for(const q of[m.f,m.t]){if(q===63)cr.K=0;if(q===56)cr.Q=0;if(q===7)cr.k=0;if(q===0)cr.q=0}
return{b,t:s.t?0:1,cr,ep}}
const inChk=s=>att(s.b,s.b.indexOf(s.t?'K':'k'),!s.t)?1:0;
const legal=s=>gen(s).filter(m=>{const n=ap(s,m);return !att(n.b,n.b.indexOf(s.t?'K':'k'),!s.t)});

if(typeof module!=='undefined')module.exports={init,gen,ap,inChk,legal,isW};
