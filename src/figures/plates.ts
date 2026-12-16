// Geometry shared by the article and its catalog entry. Keep all drawing calls
// pure: the same plate can be rendered more than once, without document IDs.
import { arrow, box, C, dot, grid, line, path, text } from './kit';
import { traces } from './traces';
import type { PlateId } from '../i18n/plates';

type Draw = (labels: readonly string[]) => string;
const accent = 'var(--accent)';
const tint = 'var(--accent-wash)';
const row = (n: number, render: (i: number) => string) => Array.from({length: n}, (_, i) => render(i)).join('');
const label = (x: number, y: number, s: string, fill = C.ink) => text(x, y, s, { fill, size: 12, weight: 500 });
const link = (x: number, y: number, to: number, end = y) => arrow(x, y, to, end, { stroke: C.flow, sw: 1.2 });
const neutral = { fill: C.fill, stroke: 'var(--fig-edge)', ink: C.ink };
const highlight = { fill: tint, stroke: accent, ink: accent };
const gate = { fill: 'var(--c-norm-fill)', stroke: 'var(--c-norm-edge)', ink: C.ink };
const aggregate = { fill: 'var(--c-attention-fill)', stroke: C.attention, ink: C.ink };
const node = (x: number, y: number, w: number, s: string, mark: boolean | typeof neutral = false) => {
  const paint = typeof mark === 'boolean' ? (mark ? highlight : neutral) : mark;
  return box(x, y, w, 25, paint) + label(x+w/2, y+17, s, paint.ink);
};
const mat = (x: number, y: number, h: number, w: number, ink: string, size = 9) =>
  grid(x,y,h,w,size,2,(i,j) => ({fill: ink, op: .36+((i*3+j*7)%5)*.15}));

// Both examples select one complete group, then append the unfinished tail.
// Their pooling rules differ, but the selection states have the same meaning.
const selection = {
  skipped: { ...neutral, input: C.fill },
  selected: { input: 'var(--c-block-input)', fill: 'var(--c-block-fill)', stroke: 'var(--c-block-edge)', ink: 'var(--c-block-ink)' },
  appended: { input: 'var(--c-tail-input)', fill: 'var(--c-tail-fill)', stroke: 'var(--c-tail-edge)', ink: 'var(--c-tail-ink)' },
};
const grouped: Draw = ([pool, tail, score, selected, whole, extra]) => {
  const candidates = [{ x: 9, score: 2 }, { x: 95, score: 5 }];
  const winner = Math.max(...candidates.map(c => c.score));
  const strip = (x: number, count: number, phase: 'input' | 'output', state: keyof typeof selection) => {
    const paint = selection[state];
    const cells = row(count, i => box(x + i*19, phase === 'input' ? 24 : 106, 16, 15, {
      fill: phase === 'input' ? paint.input : paint.fill, stroke: paint.stroke, r: 2,
    }));
    return `<g data-selection="${state}" data-phase="${phase}">${cells}</g>`;
  };
  return label(89, 16, pool) + label(43,117,selected,C.soft)
    + candidates.map(({ x, score: value }) => {
      const state = value === winner ? 'selected' : 'skipped';
      const paint = selection[state];
      const center = x + 36;
      return strip(x, 4, 'input', state)
        + path(`M${x} 43 l23 14 h27 l23 -14`, {stroke:C.flow, sw:1.2})
        + node(x+5, 62, 63, `${score} ${value}`, paint)
        + (state === 'selected' ? link(center,90,center,102) + strip(x,4,'output',state)
          + label(center,140,whole,paint.ink) : '');
    }).join('')
    + label(199,16,tail,selection.appended.ink) + strip(181,2,'input','appended')
    + link(199,44,199,102) + strip(181,2,'output','appended')
    + label(199,140,extra,selection.appended.ink);
};

export const plates: Record<PlateId, Draw> = {
  qsa: (labels) => grouped(labels),
  kpool: (labels) => grouped(labels),
  'shared-kv': ([heads,entry,score,read]) =>
    label(120, 17, heads)
    + row(6,i => box(24+i*34,26,20,13,{stroke:C.q,fill:C.fill}) + line(34+i*34,41,120,57,{stroke:C.flow,sw:1}))
    + node(42,58,156,entry,true)
    + link(84,86,54,104)+link(156,86,186,104)
    + node(9,109,90,score)+node(141,109,90,read),
  'interleaved-rope': ([pairs,time,height,width,unchanged]) => {
    const colors = [C.o1, C.o2, C.o3];
    // Frequency pair index modulo three; the last two lanes belong to time and height.
    return label(120,20,pairs) + row(32, i => box(9+7*i,36,5,23,{fill:colors[i%3],r:1}))
      + [time,height,width].map((s,i) => box(9+i*76,75,9,9,{fill:colors[i],r:2})
        + label(47+i*76,84,`${s} ${[11,11,10][i]}`)).join('')
      + node(26,106,188,unchanged);
  },
  csa2: ([enc,dec,unit,scope]) => {
    const lanes = (n:number, y:number, grouped:boolean) => row(n,i =>
      box(9+i*(grouped?18:9), y, grouped?15:6, 10, {fill:grouped?tint:C.fill,stroke:grouped?accent:C.flow,r:1}));
    return label(84,15,enc)+lanes(16,22,false)
      +row(8,i=>path(`M${9+18*i} 35 l7.5 8 l7.5 -8`,{stroke:C.flow,sw:1}))
      +lanes(8,46,true)+node(163,29,68,`8 ${unit}`,true)
      +label(84,81,dec)+lanes(16,89,false)+lanes(16,111,false)
      +row(16,i=>line(12+9*i,101,12+9*i,108,{stroke:C.flow,sw:1}))
      +node(163,92,68,`16 ${unit}`)+label(120,142,scope,C.soft);
  },
  'block-sparse': ([perKey,max,local,priority,keep]) => {
    const blocks = [[9,1,3],[5,6,4],[2]];
    return label(120,15,perKey)+blocks.map((values,i) => {
      const x = 8+i*76, on = i!==1;
      return row(3,j=>box(x+22*j,23,20,22,{fill:C.fill,stroke:C.line,r:2})+
        (j<values.length ? label(x+10+22*j,39,String(values[j])) : line(x+22*j+4,40,x+22*j+16,28,{stroke:C.soft})))
        +link(x+32,49,x+32,61)+node(x,65,64,String(Math.max(...values)),on)
        +label(x+32,107,i===2?`${local} · ${priority}`:max,on?accent:C.soft);
    }).join('') + label(120,137,keep,accent);
  },
  'output-gate': ([input,weight,out,why]) =>
    [{ title: input, paint: neutral, values: ['4','−2'] },
     { title: weight, paint: gate, values: ['0.25','0.75'] },
     { title: out, paint: aggregate, values: ['1','−1.5'] }]
      .map(({ title, paint, values }, i) => label(40+80*i,30,title)
        + values.map((v,j) => node(12+80*i,43+36*j,56,v,paint)).join('')).join('')
      +label(80,77,'×')+label(160,77,'=')+label(120,133,why,C.soft),
  'gated-residual': ([input,read,op,write,note]) => {
    const xs = [24, 36, 48, 60];
    return label(42, 18, input)
      + xs.map((x,i)=>line(x,27,x,118,{stroke:C.r,sw:1.8})
        +line(x,33+i*4,91,33+i*4,{stroke:C.r,sw:1})+dot(x,33+i*4,2.4,{fill:C.r})
        +line(91,91+i*7,x,91+i*7,{stroke:C.r,sw:1})+dot(x,91+i*7,2.4,{fill:C.r})).join('')
      + node(91,26,48,read,true)+link(141,39,164)+node(167,26,54,op)
      + line(194,51,194,101,{stroke:C.flow})+link(194,101,141)+node(91,89,48,write,true)
      + label(120,140,note,C.soft);
  },
  'relative-bias': ([distance,bias,note]) =>
    label(120,17,distance)+row(3,i=>node(11+76*i,26,66,['0','1023','1024'][i])+link(44+76*i,55,44+76*i,70)
      +node(11+76*i,74,66,['b(0)','b(1023)','0'][i],i===2))
    +label(120,116,bias)+label(120,140,note,C.soft),
  // Read the same rows as the numerical trace, not a second set of example data.
  sft: (labels) => {
    const [inputs, targets, mask] = traces.sft.values;
    const x = (j: number) => 43 + j * 39;
    let s = labels.map((word, i) => label(19, 31 + 49*i, word, C.soft)).join('');
    inputs.forEach((token, j) => {
      s += node(x(j), 14, 34, String(token));
      if (j && mask[j-1]) s += link(x(j)+17, 41, x(j-1)+17, 60);
      const target = targets[j];
      s += node(x(j), 63, 34, String(target ?? '×'), !!mask[j]);
      s += label(x(j)+17, 129, String(mask[j] ?? '×'), mask[j] ? accent : C.soft);
    });
    return s + line(5, 101, 235, 101);
  },
  dpo: ([before, after, chosen, rejected, ratio]) => {
    const [, start, end] = traces.dpo.values;
    const y = (p: number) => 111 - 172*p;
    let s = label(78, 18, before) + label(193, 18, after);
    [chosen, rejected].forEach((name, j) => {
      const paint = j ? C.soft : accent;
      s += label(23, y(start[j])+4, name, paint);
      s += label(58, y(start[j])+4, String(start[j])) + label(215, y(end[j])+4, String(end[j]));
      s += line(78, y(start[j]), 193, y(end[j]), {stroke: paint, sw: 1.8});
      s += dot(78, y(start[j]), 3.5, {fill: paint}) + dot(193, y(end[j]), 3.5, {fill: paint});
    });
    const odds = (v: number[]) => String(Number((v[0]/v[1]).toFixed(2)));
    return s + line(4, 111, 236, 111) + label(26, 135, ratio)
      + label(78, 135, odds(start), accent) + link(92,131,179) + label(193,135,odds(end),accent);
  },
  grpo: ([reward, advantage]) => {
    const rows = traces.grpo.values;
    const zero = 113, scale = 58 / Math.max(...rows.map(r => Math.abs(r[1])));
    let s = label(21, 17, reward) + label(zero, 17, advantage) + line(zero, 25, zero, 142, {stroke: C.flow});
    rows.forEach(([r, a], i) => {
      const y = 31 + i*29;
      s += label(21, y+12, String(r));
      s += box(zero + Math.min(0, a*scale), y, Math.abs(a)*scale, 16, {fill: a < 0 ? C.negative : C.positive});
      s += label(207, y+12, a.toFixed(3).replace('-', '−'));
    });
    return s;
  },
  distillation: ([teacher, student]) => {
    const [p, q] = traces.distillation.values;
    let s = box(54, 7, 11, 11, {fill: C.soft}) + label(86, 17, teacher)
      + box(132, 7, 11, 11, {fill: accent}) + label(164, 17, student);
    p.forEach((v, i) => {
      const x = 32 + i*68;
      s += box(x, 117-v*144, 18, v*144, {fill: C.soft}) + box(x+21, 117-q[i]*144, 18, q[i]*144, {fill: accent});
      s += label(x+19.5, 136, String.fromCharCode(65+i));
    });
    return s + line(15, 117, 225, 117);
  },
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
        +box(67,y,w,13,{fill:i===1?accent:C.soft,op:i===1?1:.4})
        +label(86+w,y+11,`${p}%`);
    });
    return s+link(196,44,162)+label(215,48,words[5],accent)+label(120,142,words[6],C.soft);
  },
  vlm: ([input, merge, sequence]) => {
    let s = label(46,23,input) + label(144,23,merge) + label(120,144,sequence);
    s += mat(8,37,4,6,accent,11) + mat(120,44,2,3,accent,14) + link(91,62,112);
    s += row(6, i => box(6.5+26*(i%3),35.5+26*Math.floor(i/3),26,26,{stroke:C.ink,sw:.9}));
    s += path('M174 59H197V92H122',{stroke:C.soft}) + link(122,92,122,103);
    return s + row(9, i => box(13+i*24,106,20,16,{fill:i<2||i===8 ? C.soft : accent,op:.85}));
  },
  omni: ([video,audio,chunk,time]) => {
    const x = (n: number) => 47 + n*2.9;
    let s = label(23,53,video) + label(23,88,audio) + label(120,144,time);
    s += label(116,18,chunk+' 1') + label(211,18,chunk+' 2') + line(x(50),23,x(50),107,{dash:'3 2',stroke:C.soft});
    s += row(3,i => mat(x(i*25),37,2,2,accent,9));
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
      s += line(26,y,26+ts[0]*1.8,y,{stroke:accent,sw:2});
      s += ts.map((t,j)=>dot(26+t*1.8,y,3.4,{fill:j?C.ink:accent})).join('');
    });
    return s+label(108,134,'TTFT')+label(182,134,'TBT');
  },
  parallelism: ([split,partial,sum]) => {
    let s = label(40,20,split)+label(125,20,partial)+label(207,20,sum);
    for (const i of [0,1]) {
      const y=47+i*60;
      s += mat(10,y-5,1,2,C.ink,8)+label(34,y+5,'×')+mat(43,y-9,2,3,i?C.ink:accent,8);
      s += link(76,y,98)+mat(104,y-6,1,3,i?C.ink:accent,12)+link(150,y,181,77);
    }
    return s+label(185,81,'+')+mat(196,72,1,3,accent,10);
  },
  'training-memory': ([p,g,o,full,shard]) => {
    const colors = [C.o1, C.o2, C.o3];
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
    +box(80,39,79,64,{stroke:accent,fill:tint})+label(119,75,score,accent)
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
      s+=row(4,j=>box(8+j*20,y,18,19,{fill:i===j?accent:C.fill})+label(17+j*20,y+14,String([0,1,3,4][j]),i===j?'var(--on-accent)':C.ink));
      s+=label(128,y+14,`${8-r}/3`)+link(154,y+10,179)+label(209,y+14,['−8/3','−4/3','4/3','8/3'][i],accent);
    });
    return s;
  },
  'rlvr-prm': (columns) => {
    let s = columns.map((name,i)=>label(46+i*54,23,name)).join('');
    [[.9,.8,.6],[.8,.7,.7]].forEach((xs,i)=>{
      const y=33+i*57;
      s+= label(10,y+23,'AB'[i]);
      xs.forEach((p,j)=>{ s+=box(26+j*54,y,40,40,{fill:accent,op:p*.26})+label(46+j*54,y+24,String(p)); });
      s+=label(208,y+24,xs.reduce((a,b)=>a*b,1).toFixed(3),accent);
    });
    return s;
  },
  'agent-rl': ([action,obs,loss,keep,drop]) => {
    let s = label(120,86,loss);
    for (let i=0;i<5;i++) {
      const x=6+i*47;
      s+=node(x,25,40,i%2?obs:action,i%2===0)+label(x+20,119,i%2?drop:keep,i%2?C.soft:accent);
      if(i!==2) s+=line(x+20,54,x+20,100,{dash:i%2?'3 3':undefined,stroke:i%2?C.line:accent});
      if(i<4) s+=link(x+40,37,x+46);
    }
    return s;
  },
  'on-policy-distillation': ([prefix,teacher,student,right,wrong]) => {
    let s=label(44,23,prefix)+label(103,23,teacher)+label(191,23,student);
    [[.75,.25],[.25,.75]].forEach((xs,i)=>{
      const y=44+i*51;
      s+=label(33,y+17,i?wrong:right);
      xs.forEach((v,j)=>{s+=box(68+j*87,y,70,24,{fill:C.fill})+box(68+j*87,y,70*v,24,{fill:i?accent:C.ink,op:.23})+label(103+j*87,y+17,String(v));});
    });
    return s;
  },
  lora: ([frozen,learned,add]) =>
    label(105,17,frozen) + label(108,144,learned,accent) + label(214,101,add)
    +label(13,77,'x')+link(23,69,74,47)+mat(79,27,4,5,C.ink,9)+link(138,47,199,69)
    +link(23,79,43,110)+mat(47,99,2,5,accent,9)+link(102,108,128)+mat(131,86,4,2,accent,9)+link(156,106,199,79)
    +dot(212,74,11,{fill:tint,stroke:accent})+label(212,78,'+',accent),
  'kv-layout': ([old,append,dim]) => {
    let s = label(99,20,old)+label(197,20,append)+label(120,144,dim);
    row(2,i=>{
      const y=32+i*52;
      s+=label(18,y+14,'KV'[i]);
      for(let t=0;t<4;t++) s+=mat(31+t*47,y,2,4,i?C.v:C.k,9);
      return '';
    });
    return s+box(168,28,50,83,{stroke:accent,sw:1.4});
  },
};
