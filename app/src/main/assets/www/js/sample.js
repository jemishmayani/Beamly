// A drawn forest, so people can try the app without giving it a photo.
export function samplePhoto() {
  const c=document.createElement('canvas');c.width=2400;c.height=3000;const g=c.getContext('2d',{willReadFrequently:true});g.scale(2,2);let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  let f=g.createLinearGradient(0,0,0,1500);f.addColorStop(0,'#dfe6cf');f.addColorStop(.6,'#a9b795');f.addColorStop(1,'#4d5a3f');g.fillStyle=f;g.fillRect(0,0,1200,1500);
  const tree=(x,w,col,n)=>{g.fillStyle=g.strokeStyle=col;g.beginPath();g.moveTo(x-w,1500);g.quadraticCurveTo(x-w*.45,900,x-w*.4,-20);g.lineTo(x+w*.4,-20);g.quadraticCurveTo(x+w*.5,900,x+w*1.1,1500);g.fill();
    for(let i=0;i<n;i++){const y=40+r()*620,d=r()<.5?-1:1,l=w*(3+r()*5);g.lineWidth=w*.16;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+d*l*.5,y-10,x+d*l,y-l*.45);g.stroke();
      for(let j=0;j<26;j++){const t=.35+r()*.7;g.beginPath();g.ellipse(x+d*l*t+(r()-.5)*w*2,y-l*.45*t*t+(r()-.5)*w*2,w*(.12+r()*.22),w*.1,r()*3,0,7);g.fill()}}};
  for(let i=0;i<13;i++)tree(r()*1200,16+r()*8,'#93a283',2);
  for(let i=0;i<7;i++)tree(r()*1200,28+r()*12,'#66755a',3);
  g.fillStyle='#46543a';g.beginPath();g.moveTo(0,1190);g.quadraticCurveTo(420,1120,700,1190);g.quadraticCurveTo(980,1240,1200,1160);g.lineTo(1200,1500);g.lineTo(0,1500);g.fill();
  g.fillStyle='#8c9370';g.beginPath();g.moveTo(560,1180);g.quadraticCurveTo(640,1300,380,1500);g.lineTo(860,1500);g.quadraticCurveTo(740,1300,610,1180);g.fill();
  tree(120,62,'#28301f',5);tree(1075,76,'#28301f',5);tree(830,44,'#333d29',3);
  g.fillStyle='#1d2218';g.beginPath();g.arc(585,1068,24,0,7);g.fill();g.beginPath();g.moveTo(556,1106);g.quadraticCurveTo(585,1086,614,1106);g.lineTo(626,1204);g.lineTo(606,1206);g.lineTo(602,1300);g.lineTo(588,1300);g.lineTo(585,1226);g.lineTo(580,1300);g.lineTo(566,1300);g.lineTo(564,1206);g.lineTo(544,1204);g.fill();
  return c;
}