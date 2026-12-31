import { POSES } from './poses.generated.mjs';

export const ACTIONS = Object.freeze(['idle', 'blink', 'wave', 'talk', 'think', 'celebrate', 'sleep', 'sad', 'hop']);
export const EXPRESSIONS = Object.freeze(Object.keys(POSES));
const PI = Math.PI;
const clamp = (v, a=0, b=1) => Math.min(b, Math.max(a,v));
const DEG = PI / 180;
const cycle = (t,p)=>((t % p)+p)%p;
const pulse = (t,center,width)=>Math.max(0,1-Math.abs(t-center)/width);
const smooth = x => {x=clamp(x); return x*x*(3-2*x);};
const pathCache = new Map();

// A time-only motion sampler. Values are in the source SVG's 256-unit coordinates.
export function sampleBu(t=0, action='idle'){
  if (!Number.isFinite(t)) throw new TypeError('time must be finite');
  if (!ACTIONS.includes(action)) throw new RangeError('Unknown action: '+action);
  const local=Math.max(0,t);
  const idle=Math.sin(local*PI*1.25);
  const f={pose:'hello', y:idle*1.4, earL:1.2*idle, earR:-1.5*idle, blink:smooth(pulse(cycle(local,3.4),2.8,.12)), paw:0, hidePaw:true, mouth:0};
  switch(action){
    case 'blink': f.blink=smooth(pulse(cycle(local,1.5),.7,.18));break;
    case 'wave': f.hidePaw=false; f.paw=Math.sin(local*PI*3.6)*17;f.earL+=Math.sin(local*PI*2)*2; break;
    case 'talk': f.mouth=.15+.85*Math.pow(Math.abs(Math.sin(local*PI*4.2)),1.3);break;
    case 'think': f.pose='thinking';f.earL=-3+2*idle;f.earR=2*idle;break;
    case 'celebrate': f.pose='celebrate'; f.y=-12*Math.pow(Math.sin(cycle(local,1.25)/1.25*PI),2);f.earL=-3+3*idle;f.earR=3-3*idle;break;
    case 'sleep': f.pose='sleepy';f.y=2+2*idle; f.earL=-2-2*idle;f.earR=2+2*idle;break;
    case 'sad': f.pose='sad'; f.y=2+idle;f.earL=-1.5*idle;f.earR=1.5*idle;break;
    case 'hop': {const p=cycle(local,1.4)/1.4;f.y=-42*Math.pow(Math.sin(PI*p),2);f.earL=3*Math.sin(2*PI*p);f.earR=-3*Math.sin(2*PI*p);break;}
  }
  return f;
}

function transform(ctx,x,y,degree,fn){
  ctx.save();try{ctx.translate(x,y);ctx.rotate(degree*DEG);ctx.translate(-x,-y);fn();}finally{ctx.restore();}
}
function pathFor(node){
  const a=node.a, key=JSON.stringify([node.tag,a]);
  if(pathCache.has(key)) return pathCache.get(key);
  const p=node.tag==='path'?new Path2D(a.d):new Path2D();
  if(node.tag==='ellipse') p.ellipse(+a.cx,+a.cy,+a.rx,+a.ry,0,0,2*PI);
  if(node.tag==='circle') p.arc(+a.cx,+a.cy,+a.r,0,2*PI);
  if(node.tag==='rect'){const x=+(a.x||0),y=+(a.y||0),w=+a.width,h=+a.height,r=+(a.rx||0);p.roundRect(x,y,w,h,r);}
  if(!['path','ellipse','circle','rect'].includes(node.tag)) throw new TypeError('Unsupported SVG shape: '+node.tag);
  pathCache.set(key,p);return p;
}
function shape(ctx,node){
  const a=node.a;
  ctx.save();try{
    if(a.transform){
      const m=/^rotate\(([-\d.]+)[ ,]+([-\d.]+)[ ,]+([-\d.]+)\)$/.exec(a.transform);
      if(!m) throw new Error('Unsupported SVG transform: '+a.transform);
      ctx.translate(+m[2],+m[3]);ctx.rotate(+m[1]*DEG);ctx.translate(-m[2],-m[3]);
    }
    if(node.tag==='g'){for(const child of node.children||[])shape(ctx,child);return;}
    const p=pathFor(node);
    if(a.fill!=='none'){ctx.fillStyle=a.fill||'#000';ctx.fill(p,a['fill-rule']||'nonzero');}
    if(a.stroke&&a.stroke!=='none'){
      ctx.strokeStyle=a.stroke;ctx.lineWidth=+(a['stroke-width']||1);
      ctx.lineCap=a['stroke-linecap']||'butt';ctx.lineJoin=a['stroke-linejoin']||'miter';ctx.stroke(p);
    }
  }finally{ctx.restore();}
}
const shapes=(ctx,nodes)=>nodes.forEach(n=>shape(ctx,n));
const eyeRanges={hello:[3,7],thinking:[3,7],wow:[3,7],sad:[3,7],writing:[3,7]};
// x/y refer to top-left of the 256-unit SVG; size is its width in pixels.
// expression selects the exact unanimated original (useful for brand regression).
export function drawBu(ctx,{x=0,y=0,size=256,t=0,action='idle',expression=null,opacity=1,controls=null}={}){
  if(!ctx||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(size)||size<=0||!Number.isFinite(opacity))throw new TypeError('Invalid drawing parameters');
  if(expression!==null && !Object.hasOwn(POSES,expression)) throw new RangeError('Unknown expression: '+expression);
  const f=expression===null?sampleBu(t,action):{pose:expression,y:0,earL:0,earR:0,blink:0,paw:0,hidePaw:false,mouth:0};
  if(controls!==null){
    const limits={y:[-70,15],earL:[-12,12],earR:[-12,12],blink:[0,1],paw:[-20,20],mouth:[0,1]};
    for(const [key,value] of Object.entries(controls)){
      if(key==='hidePaw'){if(typeof value!=='boolean')throw new TypeError('hidePaw must be boolean');f.hidePaw=value;continue;}
      if(!Object.hasOwn(limits,key)||!Number.isFinite(value))throw new TypeError('Invalid rig control: '+key);
      f[key]=clamp(value,...limits[key]);
    }
  }
  const data=POSES[f.pose];
  ctx.save();try{
    ctx.translate(x,y+f.y*size/256);ctx.scale(size/256,size/256);ctx.globalAlpha*=clamp(opacity);
    shapes(ctx,data.decorations);
    const [lx,ly,rx,ry]=({sad:[96,118,160,118],sleepy:[88,122,168,122],writing:[88,122,168,122]}[f.pose]||[84,124,172,124]);
    transform(ctx,lx,ly,f.earL,()=>shapes(ctx,data.earL));
    transform(ctx,rx,ry,f.earR,()=>shapes(ctx,data.earR));
    const face=data.face; const range=eyeRanges[f.pose];
    for(let i=0;i<face.length;i++){
      if(f.pose==='hello'&&i>=9){
        if(f.hidePaw)break;
        transform(ctx,201,156,f.paw,()=>shapes(ctx,face.slice(i)));break;
      }
      if(range&&f.blink>0&&i===range[0]){
        // Compress original eyes about their local centre, keeping the official artwork.
        const group=face.slice(range[0],range[1]);
        const cy=+(group[0].a.cy||166);
        ctx.save();ctx.translate(0,cy);ctx.scale(1,Math.max(.08,1-f.blink));ctx.translate(0,-cy);
        shapes(ctx,group);ctx.restore();i=range[1]-1;continue;
      }
      if(f.pose==='hello'&&i===8&&f.mouth>0){
        // Original open mouth from happy; vary opening, never use generated lips.
        ctx.save();ctx.translate(0,194);ctx.scale(1,Math.max(.12,f.mouth));ctx.translate(0,-194);
        shapes(ctx,POSES.happy.face.slice(6,8));ctx.restore();continue;
      }
      shape(ctx,face[i]);
    }
  }finally{ctx.restore();}
  return f;
}
// Used by the full-body SDK so both generations draw the exact same official shapes.
export { shape as drawOfficialShape };
