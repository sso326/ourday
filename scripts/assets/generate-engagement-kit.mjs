// OUR DAY — Batch 06, garden engagement visual drafts.
// Original pixel assets use the established canvas, garden sprites and palette.
import { Canvas, P, ellipse, loadPNG, save, rng } from './lib/garden-concept.mjs';

const ROOT = 'assets/pixel/interactions/engagement';
const REVIEW = 'docs/asset-review/batch-06';
const C = { ...P, sage: '#A8B99A', sky: '#DFE9EE', blue: '#688B97', blueDark: '#3F6378' };
const assets = {};
function put(name, canvas) { assets[name] = canvas; save(`${ROOT}/${name}.png`, canvas); }
function poly(c, points, color) {
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    let inside = false;
    for (let i=0,j=points.length-1;i<points.length;j=i++) {
      const [xi,yi]=points[i], [xj,yj]=points[j];
      if ((yi>y+.5)!==(yj>y+.5) && x+.5<(xj-xi)*(y+.5-yi)/(yj-yi)+xi) inside=!inside;
    }
    if (inside) c.set(x,y,color);
  }
}
function line(c,x1,y1,x2,y2,color,w=1) {
  let dx=Math.abs(x2-x1),sx=x1<x2?1:-1,dy=-Math.abs(y2-y1),sy=y1<y2?1:-1,e=dx+dy;
  while(true) { c.rect(x1,y1,x1+w-1,y1+w-1,color); if(x1===x2&&y1===y2) break;
    const e2=2*e;if(e2>=dy){e+=dy;x1+=sx;}if(e2<=dx){e+=dx;y1+=sy;}
  }
}
function disk(c,x,y,r,edge,fill){ellipse(c,x,y,r,r,edge);ellipse(c,x,y,r-1,r-1,fill)}
function roundRect(c,x,y,w,h,edge,fill,r=3) {
  const shape=[[x+r,y],[x+w-r,y],[x+w,y+r],[x+w,y+h-r],[x+w-r,y+h],[x+r,y+h],[x,y+h-r],[x,y+r]];
  poly(c,shape,edge);
  const t=1;
  poly(c,[[x+r,y+t],[x+w-r,y+t],[x+w-t,y+r],[x+w-t,y+h-r],[x+w-r,y+h-t],[x+r,y+h-t],[x+t,y+h-r],[x+t,y+r]],fill);
}
function star(c,x,y,color) { c.rect(x,y-2,x,y+2,color);c.rect(x-2,y,x+2,y,color); }
function heart(c,x,y,s=1){
  const outline=[[0,3],[3,0],[7,0],[10,3],[13,0],[17,0],[20,3],[20,8],[10,18],[0,8]];
  const inner=[[1,4],[4,1],[7,1],[10,5],[13,1],[16,1],[19,4],[19,8],[10,16],[1,8]];
  const map=p=>p.map(([a,b])=>[x+a*s,y+b*s]);
  poly(c,map(outline),C.petalLine);poly(c,map(inner),C.petal);
  poly(c,map([[2,4],[4,2],[7,2],[7,4],[4,4],[3,7],[2,7]]),C.petalLight);
  poly(c,map([[2,8],[10,16],[18,8],[10,13]]),C.petalShade);
}
function blossom(c,x,y,col=C.petal,edge=C.petalLine){
  for(const [dx,dy] of [[0,-3],[-3,-1],[-2,3],[2,3],[3,-1]])disk(c,x+dx,y+dy,3,edge,col);
  disk(c,x,y,2,C.butterLine,C.butterLight);
}
function tulip(c,x,y){
  line(c,x,y+6,x,y+18,C.leafLine,2);
  poly(c,[[x,y+15],[x-7,y+9],[x-6,y+15],[x,y+18]],C.leafLine);
  poly(c,[[x,y+14],[x-5,y+11],[x-4,y+15],[x,y+17]],C.leafLight);
  poly(c,[[x+1,y+14],[x+7,y+9],[x+6,y+15],[x+1,y+17]],C.leafLine);
  poly(c,[[x+1,y+14],[x+5,y+11],[x+4,y+15],[x+1,y+16]],C.leafHi);
  poly(c,[[x-7,y-4],[x-2,y-1],[x,y-5],[x+3,y-1],[x+7,y-4],[x+7,y+4],[x+3,y+8],[x-3,y+8],[x-7,y+4]],C.petalLine);
  poly(c,[[x-6,y-2],[x-2,y+1],[x,y-3],[x+3,y+1],[x+6,y-2],[x+6,y+4],[x+2,y+7],[x-2,y+7],[x-6,y+4]],C.petal);
  c.rect(x-4,y+1,x-3,y+4,C.petalLight);
}
function photo(c,x,y,w,h) {
  roundRect(c,x,y,w,h,C.ivoryLine,C.paper,2);
  c.rect(x+3,y+3,x+w-4,y+h-7,C.blueDark);
  c.rect(x+4,y+4,x+w-5,y+h-8,C.sky);
  const bx=x+4,by=y+h-8;
  poly(c,[[bx,by],[bx+5,by-6],[bx+10,by-1],[bx+15,by-7],[x+w-4,by-2],[x+w-4,by+1],[bx,by+1]],C.leafDark);
  ellipse(c,x+w-8,y+7,2,2,C.butter);
  c.rect(x+5,y+h-4,x+w-6,y+h-4,C.ivoryShade);
}

// Pixel speech surface. A 6px slice preserves all four corners; tail is separate.
let c = new Canvas(24,24);
roundRect(c,1,1,22,22,C.leafLine,C.paper,4);
c.rect(5,20,18,20,C.ivoryShade);
put('bubble-frame',c);
c = new Canvas(10,7);
poly(c,[[0,0],[10,0],[5,7]],C.leafLine);
poly(c,[[1,0],[9,0],[5,5]],C.paper);
put('bubble-tail',c);

// Six reactions, in the same order as BubbleComposer; no emoji glyph or font dependency.
c=new Canvas(32,32); heart(c,6,8);star(c,25,5,C.butterLine);put('reaction-heart',c);
c=new Canvas(32,32);
poly(c,[[5,24],[10,8],[24,23],[6,29]],C.butterLine);
poly(c,[[7,24],[11,10],[22,22],[7,27]],C.butter);
line(c,9,17,16,23,C.butterLine,1);line(c,8,22,12,25,C.butterLine);
line(c,16,8,20,4,C.petalLine,2);line(c,21,12,26,8,C.leafDark,2);star(c,25,19,C.petalLine);
c.rect(12,4,13,5,C.blue); c.rect(26,4,27,5,C.butterLine);put('reaction-party',c);
c=new Canvas(32,32);
const skin='#E8C49F', skinShade='#CAA17B', skinLine='#89664E';
// The raised rear palm makes this read as applause, not a wave.
poly(c,[[15,17],[15,13],[17,6],[20,3],[22,4],[21,11],[23,6],[25,7],[23,14],[26,11],[28,13],[26,20],[23,25],[19,25]],skinLine);
poly(c,[[16,17],[16,13],[18,7],[20,4],[21,5],[20,13],[23,8],[24,8],[22,15],[26,12],[27,13],[25,19],[22,24],[20,24]],skinShade);
poly(c,[[4,16],[5,13],[9,13],[9,6],[12,5],[15,11],[17,7],[19,8],[19,15],[23,11],[26,13],[24,19],[22,24],[17,28],[10,27],[6,23]],skinLine);
poly(c,[[5,17],[6,14],[10,15],[10,7],[12,7],[15,13],[18,9],[18,17],[23,13],[25,14],[23,19],[21,23],[17,26],[10,26],[7,22]],skin);
line(c,10,15,14,20,skinShade,2);line(c,15,13,19,19,skinLine);line(c,18,18,22,19,skinShade);line(c,6,22,11,25,skinShade);
star(c,29,4,C.butterLine);line(c,4,9,2,6,C.petalLine);put('reaction-clap',c);
c=new Canvas(32,32);tulip(c,16,9);put('reaction-tulip',c);
c=new Canvas(32,32);disk(c,16,16,12,C.butterLine,C.butter);ellipse(c,14,13,9,8,C.butterLight);
c.rect(10,12,11,14,C.ink);c.rect(20,12,21,14,C.ink);
line(c,12,19,14,21,C.ink);c.rect(14,21,17,21,C.ink);line(c,17,21,20,18,C.ink);
c.rect(7,17,10,18,C.petalShade);c.rect(22,17,25,18,C.petalShade);put('reaction-smile',c);
c=new Canvas(32,32);
for(const [x,y] of [[9,9],[16,6],[23,10]])line(c,x,y,16,24,C.leafLine,2);
blossom(c,9,9);blossom(c,16,6,C.paper,C.ivoryLine);blossom(c,23,10,C.butter,C.butterLine);
poly(c,[[5,15],[16,18],[27,15],[19,29],[13,29]],C.ivoryLine);
poly(c,[[7,16],[16,19],[25,16],[18,28],[14,28]],C.ivory);
line(c,16,20,17,27,C.ivoryShade);c.rect(12,23,20,24,C.petalLine);
poly(c,[[16,23],[10,20],[10,26],[16,24],[22,26],[22,20]],C.petal);put('reaction-bouquet',c);

// Everyday controls: silhouettes readable at 24px while assets are 32px.
c=new Canvas(32,32);
roundRect(c,4,10,24,17,C.leafLine,C.sage,3);c.rect(10,7,19,10,C.leafLine);c.rect(12,8,17,10,C.ivory);
disk(c,16,18,7,C.leafLine,C.paper);disk(c,16,18,5,C.blueDark,C.blue);c.rect(13,15,14,16,C.sky);
c.rect(23,12,25,13,C.butterLight);put('icon-photo',c);
c=new Canvas(32,32);
roundRect(c,5,5,23,22,C.leafLine,C.sage,3);c.rect(7,7,9,24,C.leafDark);c.rect(11,26,25,27,C.ivoryLine);
photo(c,12,8,13,15);c.rect(9,8,10,10,C.butterLight);c.rect(9,16,10,18,C.butterLight);c.rect(9,23,10,24,C.butterLight);put('icon-album',c);
c=new Canvas(32,32);
line(c,20,20,27,27,C.leafLine,4);line(c,20,20,27,27,C.leafDark,2);
disk(c,13,13,10,C.leafLine,C.paper);disk(c,13,13,8,C.ivoryLine,C.ivory);
blossom(c,13,12);line(c,13,17,13,20,C.leafDark,1);put('icon-flower-browse',c);

// Empty album: a small open keepsake album with an unfilled page and a budding sprig.
c=new Canvas(40,40);
ellipse(c,20,32,15,3,C.ivoryShade);
poly(c,[[4,13],[17,11],[20,14],[23,11],[36,13],[36,31],[23,30],[20,32],[17,30],[4,31]],C.leafLine);
poly(c,[[5,14],[17,12],[20,15],[23,12],[35,14],[35,29],[23,28],[20,30],[17,28],[5,29]],C.sage);
poly(c,[[7,12],[17,11],[20,14],[20,28],[17,26],[7,27]],C.paper);
poly(c,[[20,14],[23,11],[33,12],[33,27],[23,26],[20,28]],C.ivory);
photo(c,9,14,9,11);
line(c,26,24,26,15,C.leafLine,1);line(c,26,20,23,17,C.leafDark);line(c,26,21,29,18,C.leafDark);
disk(c,26,14,3,C.petalLine,C.petal);star(c,34,8,C.butterLine);
put('empty-album',c.scale(4));

// A miniature framed wedding garden landscape, scaled exactly 4x.
// This is not a photograph or likeness of the couple.
c=new Canvas(300,225);c.fill(C.ivory);
c.rect(8,8,291,216,C.ivoryLine);c.rect(9,9,290,215,C.butterLight);
c.rect(11,11,288,213,C.paper);c.rect(15,15,284,209,C.sky);
const scene=new Canvas(270,195);scene.fill('#DCE3CE');
scene.rect(0,0,269,48,'#E5EADB');
scene.rect(0,49,269,75,'#CAD5B7');
const grass=loadPNG('assets/pixel/garden/tiles/grass.png');
const trees=loadPNG('assets/pixel/garden/nature/trees-bushes.png');
const flowers=loadPNG('assets/pixel/garden/nature/flowers.png');
const r=rng(227);
for(let y=64;y<195;y+=32)for(let x=0;x<270;x+=32)scene.blit(grass.crop(Math.floor(r()*4)*32,0,32,32),x,y);
poly(scene,[[112,86],[158,86],[174,136],[213,195],[57,195],[96,137]],'#EBDAC0');
poly(scene,[[112,88],[158,88],[170,136],[205,195],[65,195],[100,137]],'#F0E1C9');
for(let i=0;i<75;i++){const y=92+Math.floor(r()*101);const half=23+(y-92)*.42;const x=Math.floor(135+(r()*2-1)*(half-5));scene.set(x,y,'#DED0B2')}
const arch=loadPNG('assets/pixel/garden/landmarks/wedding-arch.png');
const plum=loadPNG('assets/pixel/garden/landmarks/couple-plum-bloom.png').crop(192,0,96,96);
scene.blit(trees.crop(0,0,64,64),-8,25);
scene.blit(trees.crop(64,0,64,64),215,33);
scene.blit(plum,15,35);scene.blit(arch,87,37);scene.blit(plum,159,35);
for(const [x,y,i] of [[7,113,0],[38,132,1],[12,155,2],[54,166,0],[215,126,2],[238,151,0],[198,164,1],[5,177,1],[236,181,2]])scene.blit(flowers.crop(i*32,0,32,32),x,y);
for(const [x,y,i] of [[0,91,1],[240,92,2],[28,103,3],[213,102,0]])scene.blit(trees.crop(i*32,64,32,32),x,y);
const bench=loadPNG('assets/pixel/garden/decorations/bench.png');scene.blit(bench,2,137);scene.blit(bench,204,132);
for(let i=0;i<20;i++){let x=20+Math.floor(r()*230),y=35+Math.floor(r()*145);scene.set(x,y,C.petalLight);scene.set(x+1,y,C.petal)}
c.blit(scene,15,15);
// Decorative mini corner motifs, never text or dates baked into the image.
for(const [x,y] of [[8,8],[292,8],[8,217],[292,217]]){c.rect(x-1,y-1,x+1,y+1,C.butterLine);}
put('album-cover',c.scale(4));

// Review board — transparent assets on actual UI and garden colours, all other sizes native.
const board=new Canvas(800,720);board.fill(C.ivory);
board.rect(16,16,783,134,C.paper);
board.rect(16,148,783,292,C.paper);
board.rect(16,306,350,703,C.paper);
board.rect(364,306,783,703,C.paper);
for(let i=0;i<6;i++){const key=['heart','party','clap','tulip','smile','bouquet'][i];const x=25+i*128;board.rect(x,25,x+115,94,C.sage);board.blit(assets['reaction-'+key].scale(2),x+26,28);board.blit(assets['reaction-'+key],x+42,100);}
for(let i=0;i<3;i++){const x=24+i*116;board.blit(assets['icon-'+['photo','album','flower-browse'][i]].scale(3),x+8,160);board.blit(assets['icon-'+['photo','album','flower-browse'][i]],x+40,254);}
board.rect(390,160,770,280,C.sage);
const wide=new Canvas(128,38), frame=assets['bubble-frame'];
// CPU review of the implementation's border-image/NineSlice contract (6px edges).
for(let y=0;y<wide.h;y++)for(let x=0;x<wide.w;x++){
  const sx=x<6?x:x>=wide.w-6?24-(wide.w-x):6+Math.floor((x-6)*12/(wide.w-12));
  const sy=y<6?y:y>=wide.h-6?24-(wide.h-y):6+Math.floor((y-6)*12/(wide.h-12));
  wide.set(x,y,frame.get(sx,sy));
}
wide.blit(assets['reaction-heart'],48,2);
board.blit(wide.scale(2),452,174);
board.blit(assets['bubble-tail'].scale(2),570,248);
board.blit(assets['empty-album'],103,420);
board.blit(scene,438,400); // unframed 1x detail
save(REVIEW+'/review-board.png',board);
