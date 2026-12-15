// Geometry shared by the article and its catalog entry. Keep all drawing calls
// pure: the same plate can be rendered more than once, without document IDs.
import { arrow, box, C, dot, grid, line, path, text } from './kit';
import type { PlateId } from '../i18n/plates';

type Draw = (labels: readonly string[]) => string;
const brand = 'var(--brand)';
const tint = 'var(--brand-wash)';
const row = (n: number, render: (i: number) => string) => Array.from({length: n}, (_, i) => render(i)).join('');
const label = (x: number, y: number, s: string, fill = C.ink) => text(x, y, s, { fill, size: 12, weight: 500 });
const link = (x: number, y: number, to: number, end = y) => arrow(x, y, to, end, { stroke: C.soft, sw: 1.2 });
const node = (x: number, y: number, w: number, s: string, mark = false) =>
  box(x, y, w, 25, { fill: mark ? tint : C.fill, stroke: mark ? brand : C.line }) + label(x+w/2, y+17, s, mark ? brand : C.ink);
const mat = (x: number, y: number, h: number, w: number, ink: string, size = 9) =>
  grid(x,y,h,w,size,2,(i,j) => ({fill: ink, op: .36+((i*3+j*7)%5)*.15}));

export const plates: Record<PlateId, Draw> = {
  projections: ([input,q,k,v,out]) => {
    // Three separate projections of X, never a Q → K → V cascade.
    let s=label(120,16,`${input} 1024`) + path('M82 12H5V98',{stroke:C.soft});
    [q,k,v].forEach((word,i)=>{
      const n=i?8:16, y=36+27*i, step=136/n;
      s+=link(5,y+8,17)+label(33,y+12,word)+row(n,j=>box(51+j*step,y,step-1.6,16,{r:1,fill:[C.q,C.k,C.v][i],op:.58+.36*(Math.floor(j/(i?1:2))%2)}));
      s+=label(202,y+12,String(n)) + line(214,y+8,227,y+8,{stroke:C.soft});
    });
    return s+path('M227 44V118H120',{stroke:C.soft})+link(120,117,120,126)+label(120,141,`${out} 2048 → 1024`);
  },
  sampling: (words) => {
    let s = line(66,12,66,119,{stroke:C.soft});
    [38,21,12,8,21].forEach((p,i)=>{
      const y=16+21*i, w=p*2.7;
      s+=text(56,y+11,words[i],{size:12,anchor:'end'})
        +box(67,y,w,13,{fill:i===1?brand:C.soft,op:i===1?1:.4})
        +label(86+w,y+11,`${p}%`);
    });
    return s+link(196,44,162)+label(215,48,words[5],brand)+label(120,142,words[6],C.soft);
  },
  vlm: ([input, merge, sequence]) => {
    let s = label(46,23,input) + label(144,23,merge) + label(120,144,sequence);
    s += mat(8,37,4,6,brand,11) + mat(120,44,2,3,brand,14) + link(91,62,112);
    s += row(6, i => box(6.5+26*(i%3),35.5+26*Math.floor(i/3),26,26,{stroke:C.ink,sw:.9}));
    s += path('M174 59H197V92H122',{stroke:C.soft}) + link(122,92,122,103);
    return s + row(9, i => box(13+i*24,106,20,16,{fill:i<2||i===8 ? C.soft : brand,op:.85}));
  },
  omni: ([video,audio,chunk,time]) => {
    const x = (n: number) => 47 + n*2.9;
    let s = label(23,53,video) + label(23,88,audio) + label(120,144,time);
    s += label(116,18,chunk+' 1') + label(211,18,chunk+' 2') + line(x(50),23,x(50),107,{dash:'3 2',stroke:C.soft});
    s += row(3,i => mat(x(i*25),37,2,2,brand,9));
    s += row(60,i => box(x(i),73,2.1,20,{fill:C.ink,op:i%5===0?1:.65,r:.3}));
    return s + link(44,106,231) + [0,25,50,60].map(i=>label(x(i),124,String(i))).join('');
  },
  'omni-output': ([input,words,codes,wave]) =>
    node(6,10,92,input) + link(100,22,134) + node(137,10,89,'Thinker',true)
    + link(181,36,181,58) + node(137,61,89,'Talker') + link(135,73,102) + node(6,61,92,codes)
    + path('M223 22h11v104h-8',{stroke:C.soft}) + link(226,126,216) + node(144,113,68,words,true)
    + link(52,88,52,111) + node(6,113,92,wave),
  'serving-metrics': ([arrive,first,interval]) => {
    let s = label(26,21,arrive) + label(93,21,first) + label(184,21,interval);
    [[40,60,80,100],[50,55,60,110]].forEach((ts,i)=>{
      const y=52+42*i;
      s += label(10,y+4,'AB'[i])+link(24,y,233)+dot(26,y,3,{fill:C.ink});
      s += line(26,y,26+ts[0]*1.8,y,{stroke:brand,sw:2});
      s += ts.map((t,j)=>dot(26+t*1.8,y,3.4,{fill:j?C.ink:brand})).join('');
    });
    return s+label(108,134,'TTFT')+label(182,134,'TBT');
  },
  parallelism: ([split,partial,sum]) => {
    let s = label(40,20,split)+label(125,20,partial)+label(207,20,sum);
    for (const i of [0,1]) {
      const y=47+i*60;
      s += mat(10,y-5,1,2,C.ink,8)+label(34,y+5,'×')+mat(43,y-9,2,3,i?C.ink:brand,8);
      s += link(76,y,98)+mat(104,y-6,1,3,i?C.ink:brand,12)+link(150,y,181,77);
    }
    return s+label(185,81,'+')+mat(196,72,1,3,brand,10);
  },
  'training-memory': ([p,g,o,full,shard]) => {
    const colors = [brand, C.soft, C.ink];
    let s = [p,g,o].map((name,i)=>box(8+75*i,9,10,10,{fill:colors[i]})+label(43+75*i,19,name)).join('');
    const sizes = [[24,24,144],[24,24,36],[24,6,36],[6,6,36]];
    sizes.forEach((widths,i)=>{
      let x=42;
      s += label(21,47+i*25,['DP','Z1','Z2','Z3'][i]);
      widths.forEach((w,j)=>{ s+=box(x,35+i*25,w-1,15,{fill:colors[j],r:1});x+=w; });
    });
    return s+label(64,144,shard)+link(152,140,89)+label(184,144,full);
  },
  'reward-model': ([good,bad,score,diff]) =>
    node(5,19,48,good,true)+node(5,98,48,bad)+link(56,31,78,55)+link(56,110,78,86)
    +box(80,39,79,64,{stroke:brand,fill:tint})+label(119,75,score,brand)
    +link(161,52,182,32)+link(161,90,182,110)+label(203,36,'r₊')+label(203,114,'r₋')
    +link(203,41,203,54)+link(203,100,203,88)+label(203,75,diff),
  'ppo-gae': ([delta,reverse,adv]) => {
    let s = label(120,16,delta)+label(120,83,reverse)+label(120,146,adv);
    [1,-3,3].forEach((d,i)=>{
      const x=9+i*84;
      s+=node(x,25,54,String(d).replace('-','−'))+(i===1?link(120,52,120,66):link(x+27,53,x+27,96))+node(x,99,54,['0.25','−1.5','3'][i],true);
      if(i) s+=link(x-3,111,x-27);
    });
    return s;
  },
  rloo: ([chosen,others,diff]) => {
    let s = label(47,23,chosen)+label(129,23,others)+label(207,23,diff);
    [0,1,3,4].forEach((r,i)=>{
      const y=32+i*28;
      s+=row(4,j=>box(8+j*20,y,18,19,{fill:i===j?brand:C.fill})+label(17+j*20,y+14,String([0,1,3,4][j]),i===j?'var(--bg)':C.ink));
      s+=label(128,y+14,`${8-r}/3`)+link(154,y+10,179)+label(209,y+14,['−8/3','−4/3','4/3','8/3'][i],brand);
    });
    return s;
  },
  'rlvr-prm': (columns) => {
    let s = columns.map((name,i)=>label(46+i*54,23,name)).join('');
    [[.9,.8,.6],[.8,.7,.7]].forEach((xs,i)=>{
      const y=33+i*57;
      s+= label(10,y+23,'AB'[i]);
      xs.forEach((p,j)=>{ s+=box(26+j*54,y,40,40,{fill:brand,op:p*.26})+label(46+j*54,y+24,String(p)); });
      s+=label(208,y+24,xs.reduce((a,b)=>a*b,1).toFixed(3),brand);
    });
    return s;
  },
  'agent-rl': ([action,obs,loss,keep,drop]) => {
    let s = label(120,86,loss);
    for (let i=0;i<5;i++) {
      const x=6+i*47;
      s+=node(x,25,40,i%2?obs:action,i%2===0)+label(x+20,119,i%2?drop:keep,i%2?C.soft:brand);
      if(i!==2) s+=line(x+20,54,x+20,100,{dash:i%2?'3 3':undefined,stroke:i%2?C.line:brand});
      if(i<4) s+=link(x+40,37,x+46);
    }
    return s;
  },
  'on-policy-distillation': ([prefix,teacher,student,right,wrong]) => {
    let s=label(44,23,prefix)+label(103,23,teacher)+label(191,23,student);
    [[.75,.25],[.25,.75]].forEach((xs,i)=>{
      const y=44+i*51;
      s+=label(33,y+17,i?wrong:right);
      xs.forEach((v,j)=>{s+=box(68+j*87,y,70,24,{fill:C.fill})+box(68+j*87,y,70*v,24,{fill:i?brand:C.ink,op:.23})+label(103+j*87,y+17,String(v));});
    });
    return s;
  },
  lora: ([frozen,learned,add]) =>
    label(105,17,frozen) + label(108,144,learned,brand) + label(214,101,add)
    +label(13,77,'x')+link(23,69,74,47)+mat(79,27,4,5,C.ink,9)+link(138,47,199,69)
    +link(23,79,43,110)+mat(47,99,2,5,brand,9)+link(102,108,128)+mat(131,86,4,2,brand,9)+link(156,106,199,79)
    +dot(212,74,11,{fill:tint,stroke:brand})+label(212,78,'+',brand),
  'kv-layout': ([old,append,dim]) => {
    let s = label(99,20,old)+label(197,20,append)+label(120,144,dim);
    row(2,i=>{
      const y=32+i*52;
      s+=label(18,y+14,'KV'[i]);
      for(let t=0;t<4;t++) s+=mat(31+t*47,y,2,4,i?C.v:C.k,9);
      return '';
    });
    return s+box(168,28,50,83,{stroke:brand,sw:1.4});
  },
};
