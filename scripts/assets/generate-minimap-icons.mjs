// Original 16px miniatures designed at their actual display size, not resized props.
import { Canvas, save } from './lib/garden-concept.mjs';

const ROOT = 'assets/pixel/interactions/minimap';
const colors = { k:'#3e5440', w:'#795e44', g:'#a8b99a', d:'#526b50', i:'#fff4db',
  r:'#d6a2ad', p:'#956a6e', b:'#e8d49b', s:'#8eb8be', t:'#476d76' };
const patterns = {
  portal: [
    '................','.....kkkkkk.....','...kkggggggkk...',
    '..kdgggrgggddk..','.kdgrggggggrgdk.','.kgggkkkkkkgggk.',
    '.kggk......kggk.','.kddk......kddk.','.kigk......kgik.',
    '.kiwk......kwik.','.kiwk......kwik.','.kiwk......kwik.',
    '.kiwk......kwik.','.kwwk......kwwk.','................','................',
  ],
  album: [
    '................','...kkkkkkkkkk...','..kggggggggggk..',
    '..kdiikkkkiigk..','..kdiissssiigk..','..kdiissbsiigk..',
    '..kdiidgddiigk..','..kdiiidiiiigk..','..kdiiiiiiiigk..',
    '..kggggggggggk..','..kggbbgbbgggk..','..kggggggggggk..',
    '..kiiiiiiiiiik..','...kkkkkkkkkk...','................','................',
  ],
  letter: [
    '................','................','....kkkkkkkk....',
    '...krrrrrrrrk...','..kriiiiiiiirk..','..kriwiiiiwirk..',
    '..kriiwiiwiirk..','..kriiwwwwiirk..','..kriiiiiiiirk..',
    '..krrrrprrrrrk..','...kkkkkkkkkk...','......kwwk......',
    '......kwwk......','......kwwk......','................','................',
  ],
  fountain: [
    '................','.......tt.......','.....tsttst.....',
    '...ts..ss..st...','...t...ss...t...','......kiik......',
    '.....kbiibk.....','......kssk......','....kkkiikkk....',
    '..kksssssssskk..','.ksssssttsssssk.','.kibssssssssbik.',
    '..kibbbbbbbik...','...kkkkkkkkk....','................','................',
  ],
  photo: [
    '................','................','.....kkkk.......',
    '....kiiiik......','..kkkiiiikkkkk..','.kggggggggggggk.',
    '.kgkkkkkkkgbbgk.','.kgksssstkggggk.',
    '.kgksttstkggggk.','.kgksttstkggggk.',
    '.kgktttttkggggk.','.kgkkkkkkkggggk.',
    '.kggggggggggggk.','..kkkkkkkkkkkk..','................','................',
  ],
};
for (const [name, rows] of Object.entries(patterns)) {
  if (rows.length !== 16 || rows.some(row => row.length !== 16)) throw Error('Invalid icon '+name);
  const canvas = new Canvas(16, 16);
  rows.forEach((row,y) => [...row].forEach((value,x) => {
    if (value !== '.') {
      if (!colors[value]) throw Error('Unknown color '+value);
      canvas.set(x,y,colors[value]);
    }
  }));
  save(`${ROOT}/${name}.png`, canvas);
}
