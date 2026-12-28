// Original pixel props drawn for OUR DAY using its established garden palette.
import { Canvas, P, ellipse, save } from './lib/garden-concept.mjs';
const root = 'assets/pixel/garden/memory-walk';
const C = { ...P, water: '#8EB8BE', waterLight: '#C2DBD8', waterDark: '#537B83', stone: '#D6D0BD', stoneDark: '#A59F8B', warmGold: '#D9B879', stoneLight: '#F1E6CC', stoneEdge: '#807967' };
function flower(c, x, y, color) {
  c.rect(x-1,y-3,x+1,y+3,C.petalLine);
  c.rect(x-3,y-1,x+3,y+1,C.petalLine);
  c.rect(x-1,y-2,x+1,y+2,color);
  c.rect(x-2,y-1,x+2,y+1,color); c.set(x,y,C.butterLight);
}
function vine(c, x, y, n=3) {
  for(let i=0;i<n;i++) { ellipse(c,x+i*4,y-(i%2)*3,3,3,C.leafLine); ellipse(c,x+i*4,y-(i%2)*3,2,2,C.leafLight); }
}
function heart(c,x,y,color) {
  c.rect(x-4,y-2,x-1,y+1,color);c.rect(x+1,y-2,x+4,y+1,color);
  c.rect(x-3,y+1,x+3,y+2,color);c.rect(x-2,y+3,x+2,y+3,color);
  c.rect(x-1,y+4,x+1,y+4,color);
}
function post(c,x,y,bottom) {
  c.rect(x,y,x+6,bottom,C.woodLine);c.rect(x+1,y+1,x+5,bottom-1,C.wood);
  c.rect(x+1,y+1,x+2,bottom-3,C.woodLight);
  c.rect(x+5,y+3,x+5,bottom-1,C.woodShade);
  c.rect(x,y+2,x+6,y+3,C.warmGold);
}
// Album board with framed miniature landscapes, bunting and flower box.
{
 const c=new Canvas(80,64);
 ellipse(c,40,60,34,3,C.groundShadow);
 post(c,10,27,60);post(c,63,27,60);
 c.rect(4,12,75,47,C.woodLine);c.rect(6,14,73,45,C.wood);
 c.rect(8,16,71,43,C.woodLight);c.rect(11,19,68,40,C.ivory);
 c.rect(9,17,70,17,C.warmGold);c.rect(9,42,70,42,C.woodShade);
 c.rect(10,20,10,39,C.stoneLight);c.rect(69,20,69,39,C.woodShade);
 for(let i=0;i<3;i++){
  const x=14+i*17;
  c.rect(x,21,x+14,37,C.woodShade);c.rect(x+1,22,x+13,36,C.paper);
  c.rect(x+3,24,x+11,32,C.waterLight);c.rect(x+2,23,x+12,23,C.warmGold);c.rect(x+3,30,x+11,32,C.leafLight);
  c.rect(x+4,28,x+6,31,C.leafDark);c.rect(x+10,25,x+11,26,C.butter);
 }
 c.rect(3,9,76,12,C.woodLine);c.rect(6,7,73,9,C.woodLight);
 vine(c,9,8,4);vine(c,58,8,4);flower(c,14,7,C.petal);flower(c,65,7,C.petalLight);
 c.rect(20,48,59,56,C.woodLine);c.rect(21,49,58,54,C.wood);
 c.rect(22,49,57,49,C.warmGold);c.rect(22,54,57,54,C.woodShade);
 for(let i=0;i<6;i++)c.rect(25+i*6,51,25+i*6,53,C.woodLight);
 for(let i=0;i<6;i++){c.rect(24+i*6,43,25+i*6,50,C.leafDark);flower(c,25+i*6,43,i%2?C.butter:C.petal);}
 // Ribbon bows beside the actual interactive gallery stand.
 for(const x of [10,69]) {c.rect(x-3,14,x-1,17,C.petalShade);c.rect(x+1,14,x+3,17,C.petal);c.set(x,16,C.butterLight);c.rect(x-2,18,x-1,20,C.petalLight);c.rect(x+1,18,x+2,20,C.petalShade);}
 save(root+'/album-stand.png',c);
}
// A rose mailbox and little hanging envelope.
{
 const c=new Canvas(48,56);
 ellipse(c,24,52,21,3,C.groundShadow);
 post(c,20,25,51);
 c.rect(9,15,39,30,C.petalLine);ellipse(c,24,15,15,11,C.petalLine);
 ellipse(c,24,15,13,9,C.petal);c.rect(11,15,37,28,C.petal);c.rect(12,15,15,27,C.petalLight);
 c.rect(12,28,35,30,C.petalShade);c.rect(16,17,31,19,C.petalLine);
 c.rect(17,20,30,20,C.petalLight);c.rect(33,15,36,25,C.petalShade);
 c.rect(14,9,31,9,C.stoneLight);c.rect(15,31,33,31,C.warmGold);
 c.rect(15,11,32,15,C.ivory);c.rect(15,11,32,11,C.woodShade);
 heart(c,24,22,C.petalLine);c.set(22,21,C.petalLight);
 c.rect(35,10,37,23,C.woodLine);c.rect(37,10,44,13,C.butter);
 vine(c,8,46,4);flower(c,8,44,C.petal);flower(c,36,47,C.butter);
 save(root+'/letter-box.png',c);
}
// Stone wishing fountain with tiled basin and gleaming water.
{
 const c=new Canvas(80,60);
 ellipse(c,40,55,36,4,C.groundShadow);
 ellipse(c,40,46,32,12,C.woodLine);ellipse(c,40,44,30,11,C.stoneDark);
 ellipse(c,40,39,31,12,C.ivoryLine);ellipse(c,40,38,29,10,C.stone);
 ellipse(c,39,37,27,9,C.stoneLight);
 ellipse(c,40,38,24,7,C.waterDark);ellipse(c,40,37,22,6,C.water);
 c.rect(35,18,44,39,C.ivoryLine);c.rect(37,18,42,38,C.stone);c.rect(37,24,38,35,C.stoneLight);c.rect(42,25,43,35,C.stoneDark);
 ellipse(c,40,21,15,7,C.ivoryLine);ellipse(c,40,19,13,5,C.stone);ellipse(c,39,18,12,4,C.stoneLight);
 ellipse(c,40,19,10,3,C.water);
 c.rect(38,7,41,19,C.waterDark);c.rect(39,6,40,18,C.waterLight);
 for(const [x,y] of [[32,8],[48,8],[26,14],[54,14],[30,25],[50,25],[32,31],[48,31],[23,37],[56,37]]){c.rect(x,y,x+1,y+3,C.waterLight);}
 c.rect(39,3,40,5,C.butterLight);
 for(let i=0;i<5;i++){ c.rect(20+i*9,48,22+i*9,50,C.stone);c.rect(20+i*9,48,22+i*9,48,C.stoneLight); }
 c.rect(33,52,46,52,C.stoneEdge);
 save(root+'/wishing-fountain.png',c);
}
// Ivory wedding pergola; symmetrical, clean stepped roof, with contained garlands.
// The 96x84 frame and transparent opening match the existing collision footprint.
{
 const c=new Canvas(96,84);
 ellipse(c,48,80,43,3,C.groundShadow);
 for(const x of [10,78]) {
   c.rect(x-3,73,x+10,78,C.stoneEdge);
   c.rect(x-2,73,x+9,76,C.stoneLight);
   c.rect(x,24,x+7,73,C.stoneEdge);
   c.rect(x+1,25,x+6,72,C.stone);
   c.rect(x+1,25,x+2,71,C.stoneLight);
   c.rect(x+6,26,x+6,71,C.stoneDark);
   c.rect(x-2,25,x+9,29,C.stoneEdge);
   c.rect(x-1,26,x+8,27,C.stoneLight);
 }
 // Intentional architectural steps, with matching left/right shoulders.
 c.rect(6,18,89,26,C.stoneEdge);
 c.rect(8,14,87,23,C.stoneEdge);
 c.rect(17,9,78,18,C.stoneEdge);
 c.rect(8,19,87,24,C.stoneLight);
 c.rect(10,15,85,20,C.stone);
 c.rect(19,10,76,16,C.stoneLight);
 c.rect(10,23,85,23,C.warmGold);
 c.rect(21,12,74,12,C.ivory);
 // Foliage stays inside two neat garlands instead of covering the roof.
 for(const [x,y] of [[17,17],[24,12],[31,10],[38,12],[45,11],[50,11],[57,12],[64,10],[71,12],[78,17]]) {
   ellipse(c,x,y,4,3,C.leafLine);
   ellipse(c,x,y,3,2,C.leafLight);
   c.set(x-1,y-1,C.leafHi);
 }
 for(const x of [15,80]) {
   for(const y of [29,39,49]) {
     ellipse(c,x+(x<48?-2:2),y,3,4,C.leafLine);
     ellipse(c,x+(x<48?-2:2),y,2,3,C.leafLight);
   }
   flower(c,x,30,C.petalLight);
   flower(c,x,48,C.petal);
 }
 for(const [x,y,color] of [[23,13,C.petal],[36,11,C.butter],[48,10,C.petalLight],[59,11,C.butter],[72,13,C.petal]]) flower(c,x,y,color);
 // A fine and evenly spaced light strand below the beam.
 for(let i=0;i<13;i++){
   const x=18+i*5,y=26+Math.round(5*Math.sin(i*Math.PI/12));
   c.set(x,y,C.stoneEdge);c.set(x+1,y,C.stoneEdge);
   if(i%2===0){c.rect(x,y+1,x+1,y+3,C.warmGold);c.set(x,y+1,C.butterLight);}
 }
 save(root+'/walk-gate.png',c);
}
// Two-tile memory bench. Its original blocked B footprint is retained.
{
 const c=new Canvas(64,48);
 ellipse(c,32,43,29,4,C.groundShadow);
 for(const x of [8,50])post(c,x,15,43);
 c.rect(5,11,58,27,C.woodLine);c.rect(7,13,56,25,C.woodLight);
 c.rect(8,15,55,17,C.wood);c.rect(8,22,55,23,C.woodShade);
 c.rect(4,27,59,35,C.woodLine);c.rect(6,28,57,32,C.woodLight);c.rect(6,33,57,34,C.woodShade);
 for(const x of [7,53]) {c.rect(x,22,x+4,35,C.woodLine);c.rect(x+1,23,x+3,28,C.stoneLight);}
 // Rose and ivory seat cushions, tiny embroidered centers.
 for(const [x,color,sh,hi] of [[17,C.petal,C.petalShade,C.petalLight],[39,C.ivory,C.ivoryShade,C.paper]]){
  c.rect(x,19,x+10,26,C.woodLine);c.rect(x+1,20,x+9,25,color);
  c.rect(x+1,20,x+8,20,hi);c.rect(x+2,25,x+9,25,sh);
  c.set(x+5,22,C.warmGold);c.set(x+4,23,C.warmGold);c.set(x+6,23,C.warmGold);
 }
 vine(c,6,10,3);vine(c,48,10,3);flower(c,10,8,C.petal);flower(c,54,8,C.butter);
 save(root+'/memory-bench.png',c);
}
