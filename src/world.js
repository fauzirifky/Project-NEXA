import * as THREE from 'three';

const C = { bg:0x10172b, dark:0x18263d, steel:0x354968, cyan:0x63e5da,
  blue:0x779dff, gold:0xffc47b, white:0xeaf3ff, violet:0x9589ed };
const vec = (x,y,z) => new THREE.Vector3(x,y,z);
const mat = (color, opts={}) => new THREE.MeshStandardMaterial({color,roughness:.55,metalness:.2,...opts});
const glow = color => new THREE.MeshBasicMaterial({color});
function mesh(parent, geo, material, x=0,y=0,z=0) {
  const o = new THREE.Mesh(geo,material); o.position.set(x,y,z); parent.add(o); return o;
}
function box(parent, material, x,y,z, w,h,d) { return mesh(parent,new THREE.BoxGeometry(w,h,d),material,x,y,z); }
function line(parent, points, color, opacity=1) {
  if (points.length<2) return;
  const o = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({color,transparent:opacity<1,opacity}));
  parent.add(o); return o;
}
function texture(w,h,draw) {
  const canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(canvas); t.colorSpace=THREE.SRGBColorSpace; return t;
}
function label(parent, text, x,y,z, width,height, color='#eaf3ff', bg=null) {
  const map=texture(Math.min(2048,Math.max(256,Math.round(192*width/height))),192,(ctx,w,h)=>{
    if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);}
    ctx.fillStyle=color;ctx.font='600 64px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(text,w/2,h/2,w-28);
  });
  return mesh(parent,new THREE.PlaneGeometry(width,height),
    new THREE.MeshBasicMaterial({map,transparent:true,side:THREE.DoubleSide,depthWrite:false}),x,y,z);
}
function ring(parent,r,t,y,material) {
  const o=mesh(parent,new THREE.TorusGeometry(r,t,8,128),material,0,y,0);
  o.rotation.x=Math.PI/2; return o;
}
function disposeGroup(group) {
  group.traverse(o=>{
    o.geometry?.dispose();
    if(o.material) for(const m of (Array.isArray(o.material)?o.material:[o.material])) {
      m.map?.dispose(); m.dispose();
    }
  });
  group.clear();
}
// Clip a segment to the graph rectangle before mapping it into room coordinates.
function clip(x0,y0,x1,y1,xmin,xmax,ymin,ymax) {
  const dx=x1-x0,dy=y1-y0,p=[-dx,dx,-dy,dy],q=[x0-xmin,xmax-x0,y0-ymin,ymax-y0];
  let a=0,b=1;
  for(let i=0;i<4;i++){
    if(p[i]===0){if(q[i]<0)return null;continue;}
    const r=q[i]/p[i];
    if(p[i]<0)a=Math.max(a,r);else b=Math.min(b,r);
    if(a>b)return null;
  }
  return [x0+a*dx,y0+a*dy,x0+b*dx,y0+b*dy];
}
const fmt = n => Number.isFinite(n) ? (Math.abs(n)>0 && (Math.abs(n)<1e-3||Math.abs(n)>1e5)
  ? n.toExponential(2) : String(Number(n.toPrecision(5)))) : '—';

export class Observatory {
  constructor(host, onAction) {
    this.host=host; this.onAction=onAction; this.keys=new Set(); this.buttons=[];
    this.yaw=0; this.pitch=.12; this.position=vec(0,1.65,2.8);
    this.scene=new THREE.Scene(); this.scene.background=new THREE.Color(C.bg);
    this.scene.fog=new THREE.FogExp2(C.bg,.018);
    this.camera=new THREE.PerspectiveCamera(62,1,.06,100);
    this.rig=new THREE.Group();this.scene.add(this.rig);this.rig.add(this.camera);
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.xr.enabled=true;this.renderer.xr.setReferenceSpaceType('local-floor');
    host.append(this.renderer.domElement);
    this.ray=new THREE.Raycaster();this.pointer=new THREE.Vector2();
    this.curveTargets=[];this.handles=[];this.selectedHandle='a';this.dragging=null;this.graphState=null;this.hovered=false;
    this.buildRoom(); this.buildHolograms(); this.buildConsole(); this.bindInput();
    this.resizeObserver=new ResizeObserver(()=>this.resize()); this.resizeObserver.observe(host);
    this.resize();this.home();
    this.clock=new THREE.Clock();
    this.renderer.setAnimationLoop(()=>this.frame());
    this.renderer.xr.addEventListener('sessionstart',()=>{this.rig.position.set(0,0,2.8);this.camera.position.set(0,0,0);this.camera.rotation.set(0,0,0);});
    this.renderer.xr.addEventListener('sessionend',()=>this.home());
  }
  buildRoom() {
    const s=this.scene, wall=mat(0x24334d), ribs=mat(0x3e526e,{metalness:.55}),
      floor=mat(0x1e2b42,{roughness:.32,metalness:.5});
    s.add(new THREE.HemisphereLight(0xb8d9ff,0x8e729e,2.0));
    const key=new THREE.DirectionalLight(0xc3deff,2.0);key.position.set(3,8,5);s.add(key);
    const rim=new THREE.PointLight(C.cyan,34,18,2);rim.position.set(-4,4,-4);s.add(rim);
    const warm=new THREE.PointLight(C.gold,28,15,2);warm.position.set(5,4,1);s.add(warm);
    mesh(s,new THREE.CylinderGeometry(12,12,.2,64),floor,0,-.13,0);
    mesh(s,new THREE.CylinderGeometry(11.8,11.8,.18,64),wall,0,6.7,0);
    // Circular floor inlays and radial joints.
    for(const r of [1.4,2.7,5.5,8.5,11.65]) ring(s,r,.012,.005,glow(r===5.5?C.cyan:0x405372));
    for(let i=0;i<48;i++){
      const a=i*Math.PI*2/48;
      line(s,[vec(Math.cos(a)*2.8,.006,Math.sin(a)*2.8),vec(Math.cos(a)*11.7,.006,Math.sin(a)*11.7)],0x465675,.55);
    }
    mesh(s,new THREE.CylinderGeometry(1.25,1.45,.16,64),ribs,0,.03,0);
    ring(s,1.25,.018,.12,glow(C.gold));
    // Observatory windows, structural ribs and recessed lower wall.
    const n=12, radius=11.7, width=2*radius*Math.tan(Math.PI/n);
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n, part=new THREE.Group();
      part.position.set(Math.sin(a)*radius,0,Math.cos(a)*radius);part.rotation.y=a;s.add(part);
      box(part,wall,0,.57,0,width+.03,1.14,.22);
      box(part,ribs,0,5.95,0,width+.03,1.35,.27);
      box(part,ribs,-width/2,3.3,0,.18,6.6,.32);
      box(part,glow(0x6989af),-width/2+.1,3.3,-.18,.025,5.9,.025);
      box(part,glow(0x68c8cd),0,1.15,-.14,width-.12,.025,.035);
      box(part,ribs,0,3.45,.02,.055,4.55,.09);
    }
    for(const y of [1.12,5.3,6.48]) ring(s,11.65,.055,y,glow(y===5.3?C.gold:0x466582));
    for(const r of [2.2,5.2,9.3]) {
      ring(s,r,.065,6.53,ribs);ring(s,r,.025,6.45,glow(r===5.2?C.gold:C.cyan));
    }
    // A procedural star canopy beyond the glass.
    let seed=314159;const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
    const stars=[];
    for(let i=0;i<1700;i++){
      const a=rand()*Math.PI*2,r=19+rand()*28;
      stars.push(Math.cos(a)*r,1+rand()*20,Math.sin(a)*r);
    }
    const starGeo=new THREE.BufferGeometry();starGeo.setAttribute('position',new THREE.Float32BufferAttribute(stars,3));
    s.add(new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xc2d9ff,size:.055,sizeAttenuation:true})));
    for(let i=0;i<36;i++){
      const a=i*2*Math.PI/36, r=16+rand()*3, h=.4+rand()*2.1;
      mesh(s,new THREE.ConeGeometry(2.7+rand()*2,h,4),mat(0x29354e),Math.sin(a)*r,h/2-1,Math.cos(a)*r);
    }
    label(s,'N E X A   /   O B S E R V A T O R Y',0,5.9,-11.48,5.4,.55,'#9af3e8');
  }
  buildHolograms() {
    const s=this.scene;
    // No classroom board: freestanding transparent axes and spatial trajectories.
    this.graph=new THREE.Group();this.graph.position.set(0,2.78,-5.15);s.add(this.graph);
    this.detailCaption=new THREE.Group();this.detailCaption.position.set(0,1.06,-5.15);s.add(this.detailCaption);
    this.overviewGraph=new THREE.Group();this.overviewGraph.position.set(-4.0,2.67,-4.25);
    this.overviewGraph.rotation.y=.28;s.add(this.overviewGraph);
    this.errorGraph=new THREE.Group();this.errorGraph.position.set(4.1,2.55,-4.4);
    this.errorGraph.rotation.y=-.30;s.add(this.errorGraph);
    this.graphWidth=2.65;this.graphHeight=1.18;
    // Floating stations, not rectangular display boards.
    label(s,'P R O J E C T   N E X A',0,5.25,-7.4,3.7,.37,'#9af3e8');
    for (const [x,z,color] of [[0,-5.15,C.blue],[-4,-4.25,C.cyan],[4.1,-4.4,C.gold]]) {
      const halo=mesh(s,new THREE.TorusGeometry(.72,.015,8,96),glow(color),x,.24,z);
      halo.rotation.x=Math.PI/2;
      const pedestal=mesh(s,new THREE.CylinderGeometry(.65,.73,.13,32),mat(0x27415a,{metalness:.8}),x,.12,z);
      pedestal.material.transparent=true;pedestal.material.opacity=.68;
    }
    this.graphTimeline=new THREE.Group();this.graphTimeline.position.copy(this.graph.position);s.add(this.graphTimeline);
  }
  setSelectedHandle(kind) {
    this.selectedHandle=kind;
    this.handles.forEach(o=>{
      const selected=o.userData.kind===kind;
      o.scale.setScalar(selected?1.35:1);
      if(o.material?.color)o.material.color.setHex(selected?C.gold:C.cyan);
    });
  }
  previewHandle(kind,x) {
    // A dragging preview stays in world coordinates and doesn't yet invoke the solver.
    const state=this.graphState;
    if(!state)return;
    for(const h of this.handles.filter(o=>o.userData.kind===kind)){
      const st=h.userData.projection;if(!st)continue;
      const y=state.f(x);
      if(!Number.isFinite(y))continue;
      h.position.x=(x-st.center)/st.half*st.w;
      h.position.y=y/st.ymax*st.h;
    }
  }
  lookAtStation(which) {
    if(this.renderer.xr.isPresenting)return;
    const stations={
      overview:{eye:vec(-2.65,1.8,.65),target:vec(-4.0,2.65,-4.25)},
      detail:{eye:vec(0,1.65,.85),target:vec(0,2.75,-5.15)},
      error:{eye:vec(2.65,1.8,.65),target:vec(4.1,2.55,-4.4)}
    };
    const st=stations[which]||stations.detail;
    this.position.copy(st.eye);
    const delta=st.target.clone().sub(st.eye);
    this.yaw=Math.atan2(-delta.x,-delta.z);
    this.pitch=Math.atan2(delta.y,Math.hypot(delta.x,delta.z));
    this.updateCamera();
  }
  makeHandle(parent,kind,x,y,proj){
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<proj.lo||x>proj.hi||Math.abs(y)>proj.ymax)return;
    const xx=(x-proj.center)/proj.half*proj.w, yy=y/proj.ymax*proj.h;
    const dot=mesh(parent,new THREE.SphereGeometry(.112,16,12),glow(kind===this.selectedHandle?C.gold:C.cyan),xx,yy,.17);
    dot.userData.kind=kind;dot.userData.projection=proj;
    this.handles.push(dot);
    label(parent,kind==='x0'?'x₀':kind,xx,yy+.24,.15,.42,.2,'#fff3d8');
  }
  buildConsole() {
    const g=new THREE.Group();g.position.set(3.1,1.1,-1.7);g.rotation.x=-.35;this.scene.add(g);
    box(this.scene,mat(C.steel),3.1,.45,-1.7,.27,.9,.3);
    box(g,mat(C.steel),0,0,0,1.65,1.75,.12);
    box(g,mat(0x14263b),0,0,.07,1.55,1.65,.035);
    label(g,'NEXA  /  CONTROL',0,.68,.1,1.38,.22,'#9af3e8');
    const defs=[
      ['bisect','Biseksi',-.37,.38],['regula','Regula Falsi',.37,.38],
      ['newton','Newton',0,.08],['prev','◀  Back',-.37,-.22],['next','Next  ▶',.37,-.22],
      ['zoom-in','Zoom +',-.37,-.52],['zoom-out','Zoom −',.37,-.52],['play','Play / Pause',0,-.76]
    ];
    for(const [action,title,x,y] of defs){
      const b=box(g,mat(0x225765,{emissive:0x0a262a}),x,y,.12,.68,.22,.055);
      b.userData.action=action;this.buttons.push(b);
      label(g,title,x,y,.155,.64,.15,'#d9fff8');
    }
  }
  setGraph(f, method, row, range, zoom, history=[],step=0,opts={}) {
    disposeGroup(this.graph);disposeGroup(this.detailCaption);
    disposeGroup(this.overviewGraph);disposeGroup(this.errorGraph);disposeGroup(this.graphTimeline);
    this.curveTargets=[];this.handles=[];this.beacon=null;
    this.graphState={f,method,row,range,zoom,history,step,opts};
    const w=this.graphWidth,h=this.graphHeight;
    const base=range || [-2,2], span=Math.max(base[1]-base[0],1e-8);
    const center=zoom>1 && row ? row.x : (base[0]+base[1])/2;
    const half=span*.72/zoom, lo=center-half,hi=center+half;
    if(!Number.isFinite(lo+hi)||hi<=lo)return;
    const samples=Array.from({length:501},(_,i)=>{
      const x=lo+(hi-lo)*i/500;return [x,f(x)];
    });
    const abs=samples.map(p=>Math.abs(p[1])).filter(Number.isFinite).sort((a,b)=>a-b);
    let ymax=Math.max(abs[Math.floor(abs.length*.96)]||0,1e-13);
    if(row && Number.isFinite(row.fx) && Math.abs(row.fx)<ymax*3) ymax=Math.max(ymax,Math.abs(row.fx));
    ymax*=1.15;
    const X=x=>(x-center)/half*w, Y=y=>y/ymax*h;
    const lineAt=(x0,y0,x1,y1,color,depth=.012)=>{
      const c=clip(x0,y0,x1,y1,lo,hi,-ymax,ymax);
      if(c)line(this.graph,[vec(X(c[0]),Y(c[1]),depth),vec(X(c[2]),Y(c[3]),depth)],color);
    };
    for(let i=0;i<=10;i++){
      const x=lo+(hi-lo)*i/10;lineAt(x,-ymax,x,ymax,0x304660);
      if(i%2===0) label(this.graph,fmt(x),X(x),-h-.14,.01,.58,.14,'#91abc4');
    }
    for(let i=-4;i<=4;i++)lineAt(lo,ymax*i/4,hi,ymax*i/4,0x304660);
    lineAt(lo,0,hi,0,0xb7cee1,.025);
    if(lo<=0&&hi>=0)lineAt(0,-ymax,0,ymax,0xb7cee1,.025);
    let chain=[];
    const flush=()=>{
      if(chain.length>2){
        const curve=new THREE.CatmullRomCurve3(chain);
        const visible=mesh(this.graph,new THREE.TubeGeometry(curve,Math.min(350,chain.length*2),.022,7,false),glow(C.blue));
        // A thicker transparent picking volume makes the physical curve clickable.
        const target=mesh(this.graph,new THREE.TubeGeometry(curve,Math.min(350,chain.length*2),.09,5,false),
          new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
        target.userData.kind='curve';this.curveTargets.push(target);
      }else if(chain.length===2)line(this.graph,chain,C.blue);
      chain=[];
    };
    for(let i=0;i<samples.length;i++){
      const [x,y]=samples[i];
      if(!Number.isFinite(y)||Math.abs(y)>ymax){flush();continue;}
      const p=vec(X(x),Y(y),.055);
      if(chain.length && Math.abs(p.y-chain.at(-1).y)>h*.7)flush();
      chain.push(p);
    }
    flush();
    const dot=(x,y,color,r=.061)=>{
      if(Number.isFinite(x)&&Number.isFinite(y)&&x>=lo&&x<=hi&&Math.abs(y)<=ymax)
        mesh(this.graph,new THREE.SphereGeometry(r,12,10),glow(color),X(x),Y(y),.09);
    };
    if(row){
      if(method!=='newton' && row.a!=null){
        lineAt(row.a,0,row.a,row.fa,C.cyan,.07);lineAt(row.b,0,row.b,row.fb,C.cyan,.07);
        dot(row.a,row.fa,C.cyan);dot(row.b,row.fb,C.cyan);
        if(method==='regula')lineAt(row.a,row.fa,row.b,row.fb,C.cyan,.08);
        else lineAt(row.a,0,row.b,0,C.cyan,.07);
      }else if(method==='newton' && Number.isFinite(row.slope)){
        const y0=row.fold+row.slope*(lo-row.old),y1=row.fold+row.slope*(hi-row.old);
        if(Number.isFinite(y0)&&Number.isFinite(y1))lineAt(lo,y0,hi,y1,C.cyan,.08);
        dot(row.old,row.fold,C.cyan);
      }
      lineAt(row.x,0,row.x,row.fx,C.gold,.08);dot(row.x,0,C.gold,.08);dot(row.x,row.fx,C.gold,.065);
      if(Number.isFinite(row.x)&&row.x>=lo&&row.x<=hi){
        this.beacon=new THREE.Group();this.beacon.position.set(X(row.x),0,.11);this.graph.add(this.beacon);
        mesh(this.beacon,new THREE.TorusGeometry(.125,.012,6,32),glow(C.gold));
      }
    }
    const name={bisect:'BISEKSI',regula:'REGULA FALSI',newton:'NEWTON–RAPHSON'}[method];
    label(this.detailCaption,'D E T A I L  ·  '+name+'  ·  '+fmt(zoom)+'×',0,0,.1,4.35,.24,'#9af3e8');
    label(this.detailCaption,'Rentang x: '+fmt(lo)+' hingga '+fmt(hi),0,-.24,.1,3.6,.19,'#a7c4db');
    const proj={lo,hi,center,half,w,h,ymax};
    this.makeHandle(this.graph,method==='newton'?'x0':'a',method==='newton'?opts.x0:opts.a,f(method==='newton'?opts.x0:opts.a),proj);
    if(method!=='newton')this.makeHandle(this.graph,'b',opts.b,f(opts.b),proj);
    this.graphState={f,method,row,range,zoom,history,step,opts};
    this.renderOverview();this.renderError();this.renderTrail();
    this.setSelectedHandle(this.selectedHandle);
  }
  renderOverview(){
    const {f,range,row,zoom,opts,method}=this.graphState,g=this.overviewGraph;
    const center=(range[0]+range[1])/2,half=Math.max((range[1]-range[0])*.72,1e-8),
      lo=center-half,hi=center+half,w=1.35,h=.90;
    const pts=Array.from({length:250},(_,i)=>{const x=lo+(hi-lo)*i/249;return [x,f(x)];});
    const abs=pts.map(p=>Math.abs(p[1])).filter(Number.isFinite).sort((a,b)=>a-b);
    const ymax=Math.max(abs[Math.floor(abs.length*.96)]||0,1e-12)*1.2;
    const X=x=>(x-center)/half*w,Y=y=>y/ymax*h;
    const pline=(p1,p2,c)=>line(g,[vec(p1[0],p1[1],.05),vec(p2[0],p2[1],.05)],c,.5);
    pline([-w,0],[w,0],C.white);pline([0,-h],[0,h],C.white);
    for(const k of [-1,-.5,.5,1]){pline([k*w,-h],[k*w,h],0x30546b);pline([-w,k*h],[w,k*h],0x30546b);}
    let chain=[];
    const flush=()=>{if(chain.length>1){const curve=new THREE.CatmullRomCurve3(chain);mesh(g,new THREE.TubeGeometry(curve,Math.min(250,chain.length*2),.017,6,false),glow(C.blue));const target=mesh(g,new THREE.TubeGeometry(curve,Math.min(250,chain.length*2),.07,5,false),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));target.userData.kind='curve';target.userData.projection={lo,hi,center,half,w,h,ymax};this.curveTargets.push(target);}chain=[];};
    for(const [x,y] of pts){if(!Number.isFinite(y)||Math.abs(y)>ymax){flush();continue;}chain.push(vec(X(x),Y(y),.1));}flush();
    if(row){
      const span=Math.max(range[1]-range[0],1e-8), width=span*.72/zoom;
      const detailCenter=zoom>1?row.x:center;
      const l=Math.max(lo,detailCenter-width),r=Math.min(hi,detailCenter+width);
      if(l<r){
        const drawRect=(x0,x1)=>{for(const y of [-h,h])pline([x0,y],[x1,y],C.gold);for(const x of [x0,x1])pline([x,-h],[x,h],C.gold);};
        drawRect(X(l),X(r));
      }
      if(row.x>=lo&&row.x<=hi)mesh(g,new THREE.SphereGeometry(.065,12,10),glow(C.gold),X(row.x),0,.13);
    }
    const proj={lo,hi,center,half,w,h,ymax};
    this.makeHandle(g,method==='newton'?'x0':'a',method==='newton'?opts.x0:opts.a,f(method==='newton'?opts.x0:opts.a),proj);
    if(method!=='newton')this.makeHandle(g,'b',opts.b,f(opts.b),proj);
    label(g,'01  /  KURVA KESELURUHAN',0,1.23,0,2.65,.25,'#9af3e8');
    label(g,'Kotak oranye = jendela zoom',0,-1.21,0,2.6,.17,'#ffda9e');
  }
  renderError(){
    const {history,step}=this.graphState,g=this.errorGraph;
    const w=1.4,h=.9, ylo=-15,yhi=4;
    const X=k=>history.length<=1?0:-w+2*w*k/(history.length-1);
    const Y=v=>-h+2*h*(Math.max(ylo,Math.min(yhi,v))-ylo)/(yhi-ylo);
    const floor=v=>Math.log10(Math.max(1e-15,Math.abs(v)));
    for(let i=0;i<=4;i++){
      const y=-h+2*h*i/4;
      line(g,[vec(-w,y,0),vec(w,y,0)],0x37506a,.6);
      label(g,'10^'+fmt(ylo+(yhi-ylo)*i/4),-w-.32,y,0,.6,.15,'#9eb8ce');
    }
    line(g,[vec(-w,-h,0),vec(w,-h,0)],C.white);
    const plot=(get,color,depth)=>{
      let points=[];
      for(let k=0;k<=step;k++){
        const v=get(history[k]);
        if(v==null||!Number.isFinite(v)){if(points.length>1)line(g,points,color);points=[];continue;}
        points.push(vec(X(k),Y(floor(v)),depth));
        if(k===step)mesh(g,new THREE.SphereGeometry(.073,12,10),glow(color),X(k),Y(floor(v)),depth+.02);
      }
      if(points.length>1)line(g,points,color);
    };
    plot(r=>r.fx,C.gold,.09);plot(r=>r.delta,C.violet,.12);
    label(g,'03  /  KONVERGENSI',0,1.27,0,2.9,.27,'#9af3e8');
    label(g,'Oranye |f(x)|  ·  Ungu |Δx|',0,-1.24,0,2.85,.17,'#efc7b1');
    label(g,'log10 (nilai)  /  iterasi',0,1.03,0,2.65,.17,'#d1dfee');
  }
  renderTrail(){
    const {history,step,range,f}=this.graphState;
    if(!history||history.length<2)return;
    // The depth coordinate encodes iteration order, not an extra physical variable.
    const base=range,mid=(base[0]+base[1])/2,half=Math.max(base[1]-base[0],1e-8)*.72;
    const abs=history.slice(0,step+1).map(r=>Math.abs(r.fx)).filter(Number.isFinite);
    const ymax=Math.max(...abs,1e-8);
    const nodes=[];const start=Math.max(0,step-12);
    for(let i=start;i<=step;i++){
      const r=history[i];if(!Number.isFinite(r.x+r.fx))continue;
      const x=(r.x-mid)/half*this.graphWidth, y=r.fx/ymax*.8;
      const z=0.27+(i-start)*.13;
      if(Math.abs(x)>4)continue;
      const m=mesh(this.graphTimeline,new THREE.SphereGeometry(.055,10,8),glow(i===step?C.gold:C.violet),x,y,z);
      m.userData.step=i;nodes.push(vec(x,y,z));
    }
    if(nodes.length>1)line(this.graphTimeline,nodes,C.violet,.8);
    label(this.graphTimeline,'Jejak ruang: sumbu kedalaman = urutan iterasi',0,-1.55,.15,4.3,.18,'#b1a5ec');
  }
  home() { this.position.set(0,1.65,2.8);this.yaw=0;this.pitch=.12;this.updateCamera(); }
  updateCamera() {
    this.rig.position.copy(this.position);this.camera.position.set(0,0,0);
    this.camera.rotation.order='YXZ';this.camera.rotation.set(this.pitch,this.yaw,0);
  }
  resize() {
    const w=this.host.clientWidth,h=this.host.clientHeight;
    if(!w||!h)return;
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);
  }
  pointerRay(clientX,clientY){
    const r=this.renderer.domElement.getBoundingClientRect();
    this.pointer.set((clientX-r.left)/r.width*2-1,-(clientY-r.top)/r.height*2+1);
    this.ray.setFromCamera(this.pointer,this.camera);
  }
  pointToX(point,object){
    const projection=object.userData.projection || this.projectionFor(object);
    if(!projection)return NaN;
    const local=object.parent.worldToLocal(point.clone());
    return THREE.MathUtils.clamp(projection.center+local.x/projection.w*projection.half,projection.lo,projection.hi);
  }
  projectionFor(object){
    const state=this.graphState;if(!state)return null;
    const {range,row,zoom}=state,span=Math.max(range[1]-range[0],1e-8);
    const center=zoom>1&&row?row.x:(range[0]+range[1])/2,half=span*.72/zoom;
    return {lo:center-half,hi:center+half,center,half,w:this.graphWidth,h:this.graphHeight};
  }
  dragX(e,handle){
    const proj=handle.userData.projection;
    if(!proj)return NaN;
    this.pointerRay(e.clientX,e.clientY);
    const pos=handle.parent.getWorldPosition(new THREE.Vector3());
    const norm=new THREE.Vector3(0,0,1).applyQuaternion(handle.parent.getWorldQuaternion(new THREE.Quaternion()));
    const plane=new THREE.Plane().setFromNormalAndCoplanarPoint(norm,pos);
    const hit=this.ray.ray.intersectPlane(plane,new THREE.Vector3());
    if(!hit)return NaN;
    return this.pointToX(hit,handle);
  }
  pick(clientX,clientY){
    this.pointerRay(clientX,clientY);
    const hit=this.ray.intersectObjects([...this.buttons,...this.handles,...this.curveTargets],false)[0];
    if(!hit)return;
    const o=hit.object;
    if(o.userData.action){this.onAction(o.userData.action);return;}
    if(o.userData.kind && o.userData.kind!=='curve'){
      this.setSelectedHandle(o.userData.kind);
      this.onAction('probe','Titik '+o.userData.kind+' dipilih; seret untuk mengubah nilai.');return;
    }
    if(o.userData.kind==='curve'){
      const x=this.pointToX(hit.point,o);
      if(Number.isFinite(x))this.onAction('pick-curve',{kind:'curve',x,final:true});
    }
  }
  bindInput() {
    const canvas=this.renderer.domElement, pointers=new Map();let moved=false;
    canvas.addEventListener('pointerdown',e=>{
      pointers.set(e.pointerId,[e.clientX,e.clientY]);moved=false;canvas.setPointerCapture(e.pointerId);
      this.pointerRay(e.clientX,e.clientY);
      const handle=this.ray.intersectObjects(this.handles,false)[0];
      if(handle){this.dragging={id:e.pointerId,handle:handle.object,kind:handle.object.userData.kind};this.setSelectedHandle(this.dragging.kind);}
    });
    canvas.addEventListener('pointermove',e=>{
      if(!pointers.has(e.pointerId))return;
      const old=pointers.get(e.pointerId),dx=e.clientX-old[0],dy=e.clientY-old[1];
      if(this.dragging?.id===e.pointerId){
        const x=this.dragX(e,this.dragging.handle);
        if(Number.isFinite(x)){
          this.dragging.x=x;
          this.onAction('drag-anchor',{kind:this.dragging.kind,x,final:false});
          moved=true;
        }
        pointers.set(e.pointerId,[e.clientX,e.clientY]);return;
      }
      if(Math.abs(dx)+Math.abs(dy)>2)moved=true;
      if(pointers.size===1){
        this.yaw-=dx*.004;this.pitch=THREE.MathUtils.clamp(this.pitch-dy*.004,-1.45,1.45);
      }else if(pointers.size===2){
        const other=[...pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];
        if(other){
          const before=Math.hypot(old[0]-other[0],old[1]-other[1]);
          const after=Math.hypot(e.clientX-other[0],e.clientY-other[1]);
          if(before>5&&after>5)this.onAction('zoom-factor',after/before);
        }
      }
      pointers.set(e.pointerId,[e.clientX,e.clientY]);
    });
    const up=e=>{
      if(this.dragging?.id===e.pointerId){
        const d=this.dragging;this.dragging=null;
        if(Number.isFinite(d.x))this.onAction('drag-anchor',{kind:d.kind,x:d.x,final:true});
      }else if(pointers.has(e.pointerId)&&!moved&&e.type==='pointerup')this.pick(e.clientX,e.clientY);
      pointers.delete(e.pointerId);
    };
    canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
    canvas.addEventListener('pointermove',e=>{
      if(pointers.size>0)return;
      this.pointerRay(e.clientX,e.clientY);
      const hit=this.ray.intersectObjects([...this.handles,...this.curveTargets],false)[0];
      if(hit){
        canvas.style.cursor='crosshair';
        const kind=hit.object.userData.kind;
        const x=kind==='curve'?this.pointToX(hit.point,hit.object):this.pointToX(hit.object.getWorldPosition(new THREE.Vector3()),hit.object);
        if(Number.isFinite(x)&&this.graphState?.f){
          const y=this.graphState.f(x);
          this.onAction('probe',(kind==='curve'?'Kurva':'Titik '+kind)+'   x = '+fmt(x)+'   f(x) = '+fmt(y)+' · klik/seret untuk mengubah tebakan');
        }
      }else{canvas.style.cursor='grab';}
    });
    canvas.addEventListener('wheel',e=>{e.preventDefault();this.onAction('zoom-factor',Math.exp(-e.deltaY*.002));},{passive:false});
    window.addEventListener('keydown',e=>{
      if(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))return;
      if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase())){
        this.keys.add(e.key.toLowerCase());e.preventDefault();
      }
    });
    window.addEventListener('keyup',e=>this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur',()=>this.keys.clear());
    for(let i=0;i<2;i++){
      const controller=this.renderer.xr.getController(i);
      controller.addEventListener('select',()=>{
        const rotation=new THREE.Matrix4().extractRotation(controller.matrixWorld);
        this.ray.ray.origin.setFromMatrixPosition(controller.matrixWorld);
        this.ray.ray.direction.set(0,0,-1).applyMatrix4(rotation);
        const hit=this.ray.intersectObjects([...this.buttons,...this.handles,...this.curveTargets],false)[0];
        if(!hit)return;
        if(hit.object.userData.action)this.onAction(hit.object.userData.action);
        else if(hit.object.userData.kind==='curve'){
          const x=this.pointToX(hit.point,hit.object);
          if(Number.isFinite(x))this.onAction('pick-curve',{kind:'curve',x,final:true});
        }else if(hit.object.userData.kind){
          this.setSelectedHandle(hit.object.userData.kind);
          this.onAction('probe','Titik '+hit.object.userData.kind+' dipilih.');
        }
      });
      const beam=line(controller,[vec(0,0,0),vec(0,0,-5)],C.cyan);
      this.rig.add(controller);controller.addEventListener('connected',()=>{beam.visible=true;});
    }
  }
  frame() {
    const dt=Math.min(this.clock.getDelta(),.05);
    if(this.beacon){const pulse=1+0.12*Math.sin(this.clock.elapsedTime*4);this.beacon.scale.set(pulse,pulse,1);}
    if(!this.renderer.xr.isPresenting){
      const k=this.keys, forward=(k.has('w')||k.has('arrowup')?1:0)-(k.has('s')||k.has('arrowdown')?1:0);
      const side=(k.has('d')||k.has('arrowright')?1:0)-(k.has('a')||k.has('arrowleft')?1:0);
      const speed=3*dt;
      this.position.x+=(-Math.sin(this.yaw)*forward+Math.cos(this.yaw)*side)*speed;
      this.position.z+=(-Math.cos(this.yaw)*forward-Math.sin(this.yaw)*side)*speed;
      const r=Math.hypot(this.position.x,this.position.z);if(r>10.5){this.position.x*=10.5/r;this.position.z*=10.5/r;}
      this.updateCamera();
    }
    this.renderer.render(this.scene,this.camera);
  }
  async enterXR() {
    if(!navigator.xr)throw new Error('WebXR tidak tersedia pada browser ini.');
    const session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor'],optionalFeatures:['bounded-floor','hand-tracking']});
    try{await this.renderer.xr.setSession(session);}catch(e){await session.end();throw e;}
  }
}
