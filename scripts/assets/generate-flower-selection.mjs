// Original additional guest flower variants. Existing INT-001 frames remain bit-identical.
import { Canvas, P, ellipse, loadPNG, save, stamp, recolor } from './lib/garden-concept.mjs';
const old=loadPNG('assets/pixel/interactions/flowers/guest-flowers.png');
const out=new Canvas(576,32);out.blit(old,0,0);
const variant=(i,frame,palette)=>out.blit(recolor(old.crop(frame*32,0,32,32),new Map(Object.entries(palette))),i*32,0);
const lavender={ [P.petal]:'#B6A6CE',[P.petalLight]:'#DED0EB',[P.petalShade]:'#9B86B5',[P.petalLine]:'#736187' };
variant(3,0,{[P.petal]:P.ivory,[P.petalLight]:P.paper,[P.petalShade]:P.ivoryShade,[P.petalLine]:P.ivoryLine});
variant(4,0,lavender);
variant(5,1,{[P.paper]:P.petalLight,[P.ivoryLine]:P.petalLine});
variant(6,1,{[P.paper]:P.butterLight,[P.ivoryLine]:P.butterLine});
variant(7,2,{[P.butter]: '#B6A6CE',[P.butterLight]:'#DED0EB',[P.butterLine]:'#736187'});
function base(){
 const c=old.crop(0,0,32,32);
 // Remove original flower head; retain stake, shadow, stem and the distinctive blue ribbon.
 for(let y=0;y<15;y++)for(let x=0;x<19;x++)c.set(x,y,[0,0,0,0]);
 return c;
}
const rose=`
...LLLL...
..LppppL..
.Lpphph pL.
.LphsshpL.
LphsLsphpL
LpsLppsppL
.LpsssppL.
..LppppL..
...LLLL...
`.replace(/ /g,'');
for(const [i,colors] of [[8,{L:P.petalLine,p:P.petal,h:P.petalLight,s:P.petalShade}],[9,{L:'#793E4E',p:'#BC6370',h:'#E6A1A8',s:'#A54E60'}]]){
 const c=base();stamp(c,rose,colors,7,7);out.blit(c,i*32,0);
}
{
 const c=base();
 for(let y=5;y<18;y+=3){
  ellipse(c,11,y,3.8,2.7,'#736187');ellipse(c,11,y,2.8,1.7,'#B6A6CE');c.set(10,y-1,'#DED0EB');
 }
 out.blit(c,10*32,0);
}
{
 const c=base();
 for(const [x,y] of [[8,9],[14,9],[11,5],[11,12]]){
  ellipse(c,x,y,4,4,'#557D91');ellipse(c,x,y,3,3,'#9CBED0');c.set(x-1,y-1,'#D7E6EE');
 }
 c.set(11,8,'#D7E6EE');out.blit(c,11*32,0);
}

// Additional colorways keep the approved anatomy and stake.
const peach={ [P.petal]:'#E6AA8B',[P.petalLight]:'#F8D7AE',[P.petalShade]:'#C98569',[P.petalLine]:'#945E4B' };
const red={ [P.petal]:'#BC6370',[P.petalLight]:'#E6A1A8',[P.petalShade]:'#A54E60',[P.petalLine]:'#793E4E' };
const cream={ [P.petal]:P.ivory,[P.petalLight]:P.paper,[P.petalShade]:P.ivoryShade,[P.petalLine]:P.ivoryLine };
variant(12,0,peach); variant(13,0,red);
variant(14,1,{[P.paper]:'#D7C7E8',[P.ivoryLine]:'#736187'});
variant(15,2,{[P.butter]:P.ivory,[P.butterLight]:P.paper,[P.butterLine]:P.ivoryLine});
out.blit(recolor(out.crop(8*32,0,32,32),new Map(Object.entries(cream))),16*32,0);
out.blit(recolor(out.crop(11*32,0,32,32),new Map(Object.entries({'#557D91':'#8A5A61','#9CBED0':'#DDAFAF','#D7E6EE':'#F4DFDB'}))),17*32,0);
// Three rows: original/rest, breeze left, breeze right. Only the upper plant
// bends by one pixel; the stake, ribbon, soil and bottom anchor never move.
const animated=new Canvas(out.w,96);
animated.blit(out,0,0);
for(const [row,direction] of [[1,-1],[2,1]]){
 for(let i=0;i<18;i++){
  const f=out.crop(i*32,0,32,32);
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
   // Flower portion (x<=18, y<=19), never move the stake at the right.
   const move=x<=18&&y<15?direction:0;
   const color=f.get(x,y);
   if(color[3]&&x+move>=0&&x+move<32) animated.set(i*32+x+move,row*32+y,color);
  }
 }
}
save('assets/pixel/interactions/flowers/guest-flower-selection.png',animated);
const board=new Canvas(480,240);board.fill(P.ivory);
for(let i=0;i<18;i++){const x=(i%6)*80,y=Math.floor(i/6)*80;board.rect(x+3,y+3,x+76,y+76,'#A8B99A');board.blit(out.crop(i*32,0,32,32).scale(2),x+8,y+8);}
save('docs/asset-review/batch-07/flower-selection.png',board);
