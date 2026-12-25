// 在 remotion 下执行 node scripts/test-data-readouts.cjs。只替换帧号与画布，直接调用三个零件。
const fs = require('node:fs');
const path = require('node:path');
const {openBrowser} = require('@remotion/renderer');
const ts = require('typescript');
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');

const gauges = [
  {label:'本次请求', value:0.4, max:0.5, redZone:0.45, unit:'秒'},
  {label:'对照请求', value:4, max:5, redZone:4.5, unit:'秒'},
];
const fraction = {points:[0.1,0.2,0.8], oldMax:0.3, newMax:0.9, title:'吞吐量', unit:'GB/s'};
const smallWave = {baselineValue:0.25, spikeValue:0.8, unit:'秒', title:'请求耗时'};
const cases = [
  ['half','GaugeSelftestReadout',110,{gauges,title:'响应时间'}],
  ['fraction70','AxisShockGrowth',70,fraction],
  ['fraction','AxisShockGrowth',140,fraction],
  ['axis','AxisShockGrowth',145,{points:[130750,227531,1289123], oldMax:300000, newMax:1500000, title:'项目关注量', unit:'次'}],
  ['wave-large','LiveOscilloscopeSpike',130,{baselineValue:800, spikeValue:12876, title:'突发延迟',summary:'峰值已记录'}],
  ['wave-frac','LiveOscilloscopeSpike',35,smallWave],
  ['wave-peak','LiveOscilloscopeSpike',130,smallWave],
];
module.exports = cases;

async function test() {
  let time, config;
  const hooks = {...require('remotion'), useCurrentFrame:()=>time, useVideoConfig:()=>config};
  for (const ext of ['.tsx','.ts']) require.extensions[ext] = (mod,fileName) => {
    const load = mod.require.bind(mod);
    mod.require = id => id === 'remotion' ? hooks : load(id);
    mod._compile(ts.transpileModule(fs.readFileSync(fileName,'utf8'),{fileName, compilerOptions:{
      target:ts.ScriptTarget.ES2021, module:ts.ModuleKind.CommonJS, jsx:ts.JsxEmit.ReactJSX, esModuleInterop:true,
    }}).outputText,fileName);
  };
  const browser = await openBrowser('chrome',{chromiumOptions:{gl:'angle'},
    browserExecutable:process.env.REMOTION_BROWSER_EXECUTABLE || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    const page = await browser.newPage({pageIndex:0, logLevel:'error', indent:false, onLog:()=>{}, onBrowserLog:null, context:null});
    let failures = 0;
    for (const [width,height] of [[1080,1920],[1920,1080]]) {
      await page.setViewport({width,height,deviceScaleFactor:1});
      const draw = (id,frame,props,fps) => {
        config = {width,height,fps};
        time = frame * fps / 30;
        const component = require(path.join(__dirname,'../src/library/components/data-viz',id))[id];
        return renderToStaticMarkup(React.createElement(component,props));
      };
      for (const [name,id,frame,props] of cases) {
        const html = draw(id,frame,props,30);
        const result = await page.evaluate(inspect,html,name);
        if (html !== draw(id,frame,props,60)) result.errors.push('30/60');
        if (result.errors.length) failures++;
        console.log(width,name,frame,JSON.stringify(result));
      }
      for (const max of [0,-1,NaN,Infinity]) {
        const html = draw('GaugeSelftestReadout',110,{gauges:[{...gauges[0],max}]},30);
        if (/NaN|Infinity|undefinedpx/.test(html)) {console.error('invalid scale',max); failures++;}
      }
    }
    if (failures) throw Error(failures+' failed readout checks');
    console.log('PASS both sizes, values, geometry, visible text, 30/60, invalid gauge limits');
  } finally {
    await browser.close({silent:true});
  }
}

// 在真实排版后测字形、刻度与图框。折线读数还要完全落在自己的彩色底框内。
function inspect(html,name) {
  document.body.style.margin = '0';
  document.body.innerHTML = html;
  const errors = [], metrics = {};
  const check = (ok,label) => {if (!ok) errors.push(label);};
  const all = selector => [...document.querySelectorAll(selector)];
  const box = el => el.getBoundingClientRect();
  const inside = (a,b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
  const visible = el => {
    for (let node=el;node;node=node.parentElement) if (+getComputedStyle(node).opacity===0) return false;
    return box(el).width>0;
  };
  const stage = box(document.body.firstElementChild.firstElementChild);
  const texts = all('svg text').filter(visible);
  metrics.text = texts.map(el=>el.textContent);
  metrics.insets = texts.map((el,i)=>{
    const b = box(el), s = box(el.ownerSVGElement);
    const badge = el.previousElementSibling?.tagName==='rect' ? box(el.previousElementSibling) : s;
    check(inside(b,s) && inside(b,stage), 'clipping '+el.textContent);
    check(inside(b,badge),'outside label '+el.textContent);
    for (const other of texts.slice(0,i).map(box)) {
      check(b.left>=other.right || b.right<=other.left || b.top>=other.bottom || b.bottom<=other.top,'overlap '+el.textContent);
    }
    return [Math.floor(b.left-badge.left),Math.floor(badge.right-b.right)];
  });
  if (name==='half') {
    metrics.angles = all('svg g[transform^="rotate"]').map(g=>g.transform.baseVal[0].angle);
    metrics.sweeps = all('svg path[stroke-dashoffset]').map(p=>270-Number(p.getAttribute('stroke-dashoffset')));
    const red = all('svg').map(svg=>[...svg.querySelectorAll('path[transform]')].findIndex(p=>p.getAttribute('stroke')==='#DC2626'));
    check(metrics.angles.join()==='81,81' && metrics.sweeps.join()==='216,216','needles and arcs');
    check(red.join()==='44,44','red zone '+red);
  } else if (name.startsWith('wave')) {
    const max = name==='wave-large'?12876:0.8;
    const readout = document.querySelector('strong');
    const unit = readout.nextElementSibling;
    const value = Number(readout.textContent);
    metrics.value = value;
    const svg = document.querySelector('svg');
    const height = svg.height.baseVal.value;
    const dot = svg.querySelector(name==='wave-frac'?'circle':'circle:last-of-type[stroke]');
    const plotted = (height-32-dot.cy.baseVal.value)*max/(height-142);
    check(Math.abs(value-plotted)<0.005 && (name==='wave-frac'?Math.abs(value-0.21527)<0.005:value===max),'wave vs readout '+plotted);
    check(Number(texts[0].textContent)===max && texts[1].textContent==='0','wave axis');
    check(unit.textContent===(max===0.8?'秒':'毫秒') && box(unit).left>box(readout).right && inside(box(unit),stage) && inside(box(readout),stage),'unit and readout');
  } else {
    const old = name==='fraction70', big = name==='axis';
    const ticks = texts.filter(el=>el.getAttribute('text-anchor')==='end');
    const max = old?0.3:big?1500000:0.9, count = old?4:8;
    check(ticks.length===count+1 && ticks.every((el,i)=>Math.abs(Number(el.textContent)-i*max/count)<1e-9),'tick values');
    const peak = document.querySelector('svg rect+text');
    check(peak.textContent===(big?'1289123':'0.8') && visible(peak),'peak');
    const point = peak.parentNode.querySelector('circle');
    const y = el=>el.getBoundingClientRect().top+el.getBoundingClientRect().height/2;
    const ratio = (y(ticks[0])-y(point))/(y(ticks[0])-y(ticks.at(-1)));
    check(old ? ratio>1 && metrics.text.includes('突破旧上限') : Math.abs(ratio-Number(peak.textContent)/max)<0.01,'rescale '+ratio);
    check(old || document.querySelector('strong').textContent.includes(big?'5.67 倍':'4 倍'),'ratio');
  }
  return {errors,metrics};
}
if (require.main===module) test().catch(error=>{console.error(error);process.exitCode=1;});
