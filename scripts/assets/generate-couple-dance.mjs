// OUR DAY original art: coupled three-count dance and camera-only poses.
// Existing approved bride/groom sheets provide the character identity.
import { Canvas, loadPNG, save } from './lib/garden-concept.mjs';
const base = 'assets/pixel/characters/couple';
const bride = loadPNG(`${base}/bride.png`), groom = loadPNG(`${base}/groom.png`);
const clear = [0, 0, 0, 0];
const b = { outline: '#8A5F4A', skin: '#F2CDB0', shade: '#DDAE8E' };
const g = { outline: '#76503A', skin: '#DDAE85', shade: '#C28E66' };
function frame(sheet, col = 0, row = 0, mirror = false) {
  const original = sheet.crop(col * 32, row * 48, 32, 48);
  if (!mirror) return original;
  const c = new Canvas(32, 48);
  for (let y=0;y<48;y++) for (let x=0;x<32;x++) c.set(x,y,original.get(31-x,y));
  return c;
}
function line(c, points, radius, color) {
  for (let n=1;n<points.length;n++) {
    const [x0,y0]=points[n-1], [x1,y1]=points[n], steps=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);
    for (let i=0;i<=steps;i++) {
      const x=Math.round(x0+(x1-x0)*i/steps), y=Math.round(y0+(y1-y0)*i/steps);
      for (let dy=-radius;dy<=radius;dy++) for(let dx=-radius;dx<=radius;dx++)
        if (Math.abs(dx)+Math.abs(dy)<=radius+1) c.set(x+dx,y+dy,color);
    }
  }
}
function heart(c,x,y) {
  const rows=['.oo.oo.','ooooooo','opppppo','.opppo.','..opo..','...o...'];
  const pal={o:'#A45E72',p:'#E4A3B2'};
  rows.forEach((r,dy)=>[...r].forEach((ch,dx)=>{if(pal[ch])c.set(x+dx,y+dy,pal[ch]);}));
  c.set(x+1,y+1,'#FCE5D8');
}
// Group drawing: every frame has the same 48px bottom anchor, and the physical
// joined hands move with both dancers. Slight step lift is integer pixels.
function dancePose({shift=0,close=0,bc=0,gc=0,brow=2,flip=false,lift=0,rest=false}) {
  const c=new Canvas(96,56);
  const bx=rest?8:16+shift+close, gx=rest?56:48+shift-close;
  c.blit(frame(bride,bc,rest?0:brow,flip),bx,8-lift);
  c.blit(frame(groom,gc,rest?0:2,!rest),gx,8-lift);
  if(!rest) {
    const cx=48+shift, cy=35-lift;
    const armB=[[bx+20,32-lift],[bx+24,34-lift],[cx-2,cy]];
    const armG=[[gx+11,32-lift],[gx+7,34-lift],[cx+2,cy]];
    line(c,armG,2,'#1D2233');line(c,armG,1,'#3B4560');
    line(c,armB,2,b.outline);line(c,armB,1,b.skin);
    // Small white shirt cuff and clasp: one connecting gesture, not two waves.
    c.rect(cx+3,cy-2,cx+4,cy+2,'#F5F0E6');
    c.rect(cx-2,cy-2,cx+2,cy+1,g.outline);
    c.rect(cx-2,cy-1,cx,cy,b.skin); c.rect(cx+1,cy-1,cx+2,cy,g.skin);
  }
  return c;
}
const poses=[
  {rest:true},
  {close:0},
  {shift:-3,close:1,bc:2,gc:3,lift:0},
  {shift:-5,close:1,bc:3,gc:4,lift:1},
  {shift:-2,close:1,bc:4,gc:5},
  {shift:3,close:1,bc:5,gc:2},
  {shift:5,close:1,bc:3,gc:3,lift:1},
  {shift:2,close:1,bc:2,gc:4},
  {shift:0,close:1,brow:0,bc:1,gc:1,lift:1},
  {shift:0,close:1,brow:1,bc:1,gc:1,lift:1},
];
const dance=new Canvas(96*poses.length,56);
poses.forEach((p,i)=>dance.blit(dancePose(p),i*96,0));
save(`${base}/dance/couple-dance.png`,dance);

// Camera poses use the original front view, not idle or dancing frames.
function eraseArm(c,person) {
  if(person==='bride') { c.rect(7,25,9,30,'#F4F1EA'); c.rect(7,31,8,32,'#F4F1EA'); }
  else { c.rect(22,23,24,32,clear); c.rect(22,33,23,33,clear); }
}
function photoPose(sheet,person,v) {
  const c=frame(sheet), isBride=person==='bride', colors=isBride?b:g;
  eraseArm(c,person);
  const shoulder=isBride?[8,24]:[23,23];
  const elbow=isBride?[7,29]:[24,29];
  const wrist=v?(isBride?[4,18]:[27,18]):(isBride?[13,28]:[18,28]);
  const pts=v?[shoulder,isBride?[5,25]:[27,25],wrist]:[shoulder,elbow,wrist];
  if(!isBride) { line(c,pts,2,'#1D2233');line(c,pts,1,'#3B4560'); }
  else {line(c,pts,2,colors.outline);line(c,pts,1,colors.skin);}
  if(v) {
    const [x,y]=wrist;
    // Two separated fingers and palm, sized to read clearly at 2x / 4x.
    c.rect(x-2,y-1,x+2,y+2,colors.outline);
    c.rect(x-1,y,x+1,y+1,colors.skin);
    c.rect(x-2,y-5,x-1,y-1,colors.outline);
    c.rect(x+1,y-5,x+2,y-1,colors.outline);
    c.set(x-1,y-4,colors.skin);c.set(x+1,y-4,colors.skin);
    c.set(x-1,y-3,colors.skin);c.set(x+1,y-3,colors.skin);
  } else {
    c.rect(wrist[0]-1,wrist[1]-1,wrist[0]+1,wrist[1]+1,colors.skin);
    heart(c,isBride?10:15,24);
  }
  return c;
}
for(const [sheet,person] of [[bride,'bride'],[groom,'groom']]) {
  const c=new Canvas(64,48);
  c.blit(photoPose(sheet,person,false),0,0);c.blit(photoPose(sheet,person,true),32,0);
  save(`${base}/dance/${person}-photo.png`,c);
}
