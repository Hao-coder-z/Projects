// Offline orthographic 3D renderer. Indexed faces share vertices. Depth is
// interpolated across each triangle, including the directional shadow pass.
function createViewport(canvas,id,onPick){
  const ctx=canvas.getContext('2d',{alpha:false});
  const PI=Math.PI, TAU=2*PI, {cos,sin,hypot}=Math;
  const add=(a,b)=>a.map((n,k)=>n+b[k]), sub=(a,b)=>a.map((n,k)=>n-b[k]);
  const mul=(a,s)=>a.map(n=>n*s), unit=a=>mul(a,1/(hypot(...a)||1));
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  function ease(t,a=0,b=1){const v=clamp((t-a)/(b-a),0,1);return v*v*(3-2*v)}
  function path(t,keys){
    for(let j=1;j<keys.length;j++){
      const [a,x]=keys[j-1],[b,y]=keys[j];if(t<=b)return x+(y-x)*ease(t,a,b);
    }
    return keys.at(-1)[1];
  }
  const light=unit([-.52,1,.48]),lr=unit(cross([0,1,0],light)),lu=cross(light,lr);
  const vertices=[],faces=[], shadowSize=512,shadowMap=new Float32Array(shadowSize**2);
  let follow=false,detail=[0,1,0],background=false;
  let yaw=.46,tilt=.40,zoom=1,panX=0,panY=0,focus=[0,1,0],span=8;
  let buffer,depth,pixels,dirty=true,view3d=true,frame,stamp='',disposed=false;
  const white=0xf6faff,ice=0xbacbdd,gray=0x667990,dark=0x27334b,black=0x11192a,
    blue=0x336cea,teal=0x169e9e,lime=0x6afad3,orange=0xff9939,red=0xff5348,gold=0xffcb52;
  const parts=partCatalog[id].parts, keys=['',...Object.keys(parts)];
  let part='',pickMap,chosen='',selectionCenter=null,selectionSpan=4,saved=null,tap=null;
  function face(indices,c){
    const a=vertices[indices[0]],b=vertices[indices[1]],d=vertices[indices[2]];
    const n=unit(cross(sub(b,a),sub(d,a)));
    const l=dot(light,n), shade=.69+.37*Math.max(0,l)+.09*n[1];
    const tint=(factor)=>0xff000000|Math.min(255,(c>>16)*factor)|Math.min(255,(c>>8&255)*factor)<<8|Math.min(255,(c&255)*factor+5)<<16;
    faces.push({indices,n,part:keys.indexOf(part),background,bias:.025+.032/Math.max(.05,l),lit:tint(shade),dim:tint(shade*.76)});
  }
  function solid(center,dx,dy,dz,c){
    const k=vertices.length;
    for(let j=0;j<8;j++)vertices.push(center.map((v,a)=>v+((j&1?1:-1)*dx[a]+(j&2?1:-1)*dy[a]+(j&4?1:-1)*dz[a])*.5));
    for(const f of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]])face(f.map(j=>j+k),c);
  }
  function box(x,y,z,w,h,d,c,turn=0){
    solid([x,y,z],[w*cos(turn),0,-w*sin(turn)],[0,h,0],[d*sin(turn),0,d*cos(turn)],c);
  }
  function rod(a,b,r,c,n=12,end=r){
    const axis=unit(sub(b,a)),right=unit(cross(Math.abs(axis[1])>.9?[0,0,1]:[0,1,0],axis)),up=cross(axis,right);
    const k=vertices.length,cap=[],base=[];
    for(let j=0;j<n;j++){
      const v=add(mul(right,cos(TAU*j/n)),mul(up,sin(TAU*j/n)));
      vertices.push(add(a,mul(v,r)),add(b,mul(v,end)));base.unshift(k+2*j);cap.push(k+2*j+1);
    }
    for(let j=0;j<n;j++){const m=k+2*j,o=k+2*((j+1)%n);face([m,o,o+1,m+1],c)}
    face(base,c);face(cap,c);
  }
  function cyl(x,y,z,r,h,c,n=16,end=r){rod([x,y-h/2,z],[x,y+h/2,z],r,c,n,end)}
  function disc(x,y,z,r,d,c,n=16){rod([x,y,z-d/2],[x,y,z+d/2],r,c,n)}
  function ball(x,y,z,r,c){
    for(let j=0;j<5;j++){
      const a=PI*(j/5-.5),b=a+PI/5;
      rod([x,y+r*sin(a),z],[x,y+r*sin(b),z],r*cos(a),c,10,r*cos(b));
    }
  }
  function project(right,up,forward,scale,center,x,y){
    return vertices.map(p=>{
      const a=sub(p,center);return [x+scale*dot(a,right),y-scale*dot(a,up),dot(a,forward)];
    });
  }
  function triangle(a,b,c,zbuf,w,h,mat,basis){
    if(a[1]>b[1])[a,b]=[b,a];if(b[1]>c[1])[b,c]=[c,b];if(a[1]>b[1])[a,b]=[b,a];
    const dy=c[1]-a[1];if(dy<.001)return;
    const x1=(c[0]-a[0])/dy,z1=(c[2]-a[2])/dy;
    for(let y=Math.max(0,Math.ceil(a[1]));y<Math.min(h,c[1]);y++){
      const p=y<b[1]?a:b,q=y<b[1]?b:c;
      const k=(y-p[1])/(q[1]-p[1]);
      let left=a[0]+(y-a[1])*x1,right=p[0]+k*(q[0]-p[0]);
      let z=a[2]+(y-a[1])*z1,end=p[2]+k*(q[2]-p[2]);
      if(left>right){[left,right]=[right,left];[z,end]=[end,z]}
      const dz=(end-z)/(right-left||1),start=Math.max(0,Math.ceil(left));
      z+=dz*(start-left);
      for(let x=start;x<Math.min(w,right);x++,z+=dz){
        const idx=y*w+x;
        if(z<=zbuf[idx])continue;
        zbuf[idx]=z;
        if(!mat)continue;
        pickMap[idx]=mat.part;
        const sx=(basis[0]+x*basis[1]+y*basis[2]+z*basis[3])|0;
        const sy=(basis[4]+x*basis[5]+y*basis[6]+z*basis[7])|0;
        const sd=basis[8]+x*basis[9]+y*basis[10]+z*basis[11];
        pixels[idx]=sx>=0&&sx<shadowSize&&sy>=0&&sy<shadowSize&&shadowMap[sy*shadowSize+sx]>sd+mat.bias?mat.dim:mat.lit;
      }
    }
  }
  // Communication and camera share the same depth-tested component IDs.
  let message=null,showFlow=true;
  const wireColors={D:'#46c6ff',C:'#bf95ff',F:'#44efbc',X:'#ff645d'};
  function highlightEndpoints(w,h,pv){
    const src=keys.indexOf(message.source),dst=keys.indexOf(message.target);
    const same=src===dst,blocked=message.type==='X';
    const bounds=[[w,h,0,0],[w,h,0,0]];
    const edge=Math.max(1,Math.round(w/canvas.clientWidth));
    for(let j=0;j<pixels.length;j++){
      const tag=pickMap[j];
      if(tag!==src&&tag!==dst)continue;
      const x=j%w,y=j/w|0;
      const box=bounds[Number(tag!==src)];
      if(x<box[0])box[0]=x;if(y<box[1])box[1]=y;
      if(x>box[2])box[2]=x;if(y>box[3])box[3]=y;
      const receiver=same?message.ratio>.5:tag===dst;
      const shade=receiver?(blocked?0x544bff:0x70f4be):0xff94b9;
      const rim=pickMap[j-edge]!==tag||pickMap[j+edge]!==tag||pickMap[j-edge*w]!==tag||pickMap[j+edge*w]!==tag;
      const rgb=pixels[j];
      pixels[j]=rim?0xff000000|shade:0xff000000|(((rgb&0xfefefe)>>>1)+((shade&0xfefefe)>>>1));
    }
    function anchor(tag,b){
      let hidden=b[0]>b[2];
      if(hidden){
        // A hidden sensor still has a position, but cannot be clicked through its housing.
        b=[Infinity,Infinity,-Infinity,-Infinity];
        for(const m of faces)if(m.part===tag)for(const k of m.indices){
          const [x,y]=pv[k];
          b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);
          b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);
        }
      }
      let x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;
      if(!hidden){
        // Snap the attachment point to the nearest visible surface.
        let best=Infinity,ax=x,ay=y;
        for(let v=b[1];v<=b[3];v+=2)for(let u=b[0];u<=b[2];u+=2){
          if(pickMap[v*w+u]!==tag)continue;
          const d=(v-y)**2+(u-x)**2;
          if(d<best){best=d;ax=u;ay=v}
        }
        x=ax;y=ay;
      }
      return {x,y,hidden};
    }
    const start=anchor(src,bounds[0]);
    return [start,same?start:anchor(dst,bounds[1])];
  }
  function drawTransmission(w,h,anchors){
    const scale=w/canvas.clientWidth,W=w/scale,H=h/scale;
    const color=wireColors[message.type],blocked=message.type==='X',same=message.external<0&&message.source===message.target;
    const small=W<380,r=small?4:5;
    const [a,b]=anchors.map(p=>{
      const x=clamp(p.x/scale,11,W-11),y=clamp(p.y/scale,10,H-10);
      return {x,y,hidden:p.hidden||x!==p.x/scale||y!==p.y/scale};
    });
    const remote=message.external===0?a:message.external===1?b:null;
    const peer=remote===a?b:a;
    if(remote){
      remote.x=peer.x>W*.48?W*.15:W*.84;
      remote.y=small?H*.38:H*.31;
      remote.hidden=false;
    }
    const d=hypot(b.x-a.x,b.y-a.y),loop=d<34;
    const mid=(a.x+b.x)/2,dir=mid>W/2?-1:1;
    const dy=(a.y+b.y)/2<H*.35?1:-1;
    const lift=dy*clamp(d*.45,38,H*.37);
    const c1=loop?[a.x+dir*62,a.y-52]:[a.x+(b.x-a.x)*.26,clamp(a.y+lift,12,H-17)];
    const c2=loop?[b.x+dir*62,b.y+52]:[a.x+(b.x-a.x)*.74,clamp(b.y+lift,12,H-17)];
    function at(t){
      const u=1-t;
      return [u**3*a.x+3*u*u*t*c1[0]+3*u*t*t*c2[0]+t**3*b.x,
        u**3*a.y+3*u*u*t*c1[1]+3*u*t*t*c2[1]+t**3*b.y];
    }
    ctx.save();ctx.scale(scale,scale);ctx.lineCap='round';ctx.lineJoin='round';
    function segment(from,to,width,stroke,dash=[]){
      ctx.beginPath();ctx.moveTo(...at(from));
      for(let j=1;j<=32;j++)ctx.lineTo(...at(from+(to-from)*j/32));
      ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
    }
    function circle(x,y,size,fill,border){
      ctx.beginPath();ctx.arc(x,y,size,0,TAU);ctx.fillStyle=fill;ctx.fill();
      ctx.strokeStyle=border;ctx.lineWidth=1.6;ctx.stroke();
    }
    segment(0,1,4,'#172139bb');
    segment(0,1,1.8,color,blocked?[3,5]:message.type==='F'?[6,4]:[]);
    const end=message.phase;
    segment(Math.max(0,end-.26),end,3.3,color);
    const ring=(p,c)=>circle(p.x,p.y,r+1,p.hidden?'#182538':c,'#182538');
    ring(a,'#c6adff');
    if(!same)ring(b,blocked?'#ff867d':'#d5fa87');
    if(remote){
      const text=message.external===0?message.from:message.to;
      ctx.font='600 '+(small?10:12)+'px "Microsoft YaHei",sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      const tw=ctx.measureText(text).width+14;
      ctx.fillStyle='#16233bf0';ctx.beginPath();ctx.roundRect(remote.x-tw/2,remote.y-29,tw,19,5);ctx.fill();
      ctx.fillStyle='#ffffff';ctx.fillText(text,remote.x,remote.y-19);
    }
    const q=blocked?.31:.79,pt=at(q),tail=at(q-.03);
    ctx.save();ctx.translate(...pt);ctx.rotate(Math.atan2(pt[1]-tail[1],pt[0]-tail[0]));
    ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(-4,-4);ctx.lineTo(-4,4);ctx.closePath();
    ctx.fillStyle=color;ctx.strokeStyle='#16233b';ctx.lineWidth=1;ctx.stroke();ctx.fill();ctx.restore();
    const [x,y]=at(end);
    if(!blocked||end<.49){
      ctx.shadowBlur=10;ctx.shadowColor=color;circle(x,y,r+1,color,'#12223c');ctx.shadowBlur=0;
      circle(x,y,r*.46,'white','white');
    }
    if(blocked){
      const [mx,my]=at(.49);circle(mx,my,9,'#ca2e36','#fff');
      ctx.strokeStyle='white';ctx.lineWidth=2.2;
      ctx.beginPath();ctx.moveTo(mx-3,my-3);ctx.lineTo(mx+3,my+3);ctx.moveTo(mx+3,my-3);ctx.lineTo(mx-3,my+3);ctx.stroke();
    }
    ctx.restore();
    const route=message.from+(blocked?' × ':' → ')+message.to;
    if(caption.dataset.route!==route||caption.dataset.payload!==message.payload){
      caption.dataset.route=route;caption.dataset.payload=message.payload;
      caption.style.setProperty('--flow',color);
      caption.firstElementChild.textContent=message.label+' · '+message.payload;
      caption.lastElementChild.textContent=route+(same?' · 同一关联部件':'');
      caption.title=route+' · '+message.payload;
    }
  }

  // Camera cues are indexed by the same fractional step as the mechanism.
  // A cue blends in, tracks its target, then blends back to the wide view.
  const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
  let autoCamera=!motionPreference.matches,manualCenter=null,manualSpan=null;
  let displayed=null,transition=null,cameraRequest=0;
  const blend=(a,b,t)=>a+(b-a)*t;
  function interpolatePose(a,b,t){
    const delta=b.angle-a.angle;
    return {
      center:a.center.map((n,j)=>blend(n,b.center[j],t)),
      width:Math.exp(blend(Math.log(a.width),Math.log(b.width),t)),
      angle:a.angle+Math.atan2(sin(delta),cos(delta))*t,
      pitch:blend(a.pitch,b.pitch,t),x:blend(a.x,b.x,t),y:blend(a.y,b.y,t)
    };
  }
  function directedPose(){
    const [step,,fraction]=frame;
    const at=step+fraction;
    const wide={center:focus,width:span,angle:.46,pitch:.40,x:0,y:0};
    function shot(start,arrive,leave,end,center,width,angle,pitch){
      if(at<=start||at>=end)return wide;
      const weight=ease(at,start,arrive)*(1-ease(at,leave,end));
      return interpolatePose(wide,{center,width,angle,pitch,x:0,y:0},weight);
    }
    const [x,y,z]=detail;
    switch(id){
      case 'arm':
        if(at<1)return shot(.04,.29,.66,.95,[-2.18,1.98,.13],5.45,.18,.24);
        if(at<2)return shot(1.12,1.45,1.89,2,[x-.23,y+.12,z],3.9,.27,.31);
        if(at<3)return shot(2.05,2.34,2.62,2.96,[-1.74,1.73,.36],5.1,-.18,.27);
        return shot(3.08,3.34,3.59,3.94,[-1.26,.92,.77],4.25,.22,.62);
      case 'guide':
        if(at<1)return shot(.05,.31,.65,.94,[x,1.87,.34],3.65,1.05,.31);
        if(at<3)return shot(1.32,1.91,2.6,2.98,[x-.82,1.41,.38],5.55,-.42,.32);
        if(at<4)return shot(3.18,3.53,3.81,4,[x+.55,1.8,-.61],6.2,.26,.26);
        return shot(4.06,4.33,4.66,4.98,[x,1.82,.4],4.1,1.04,.29);
      case 'hospital':
        if(at<1)return shot(.01,.19,.49,.81,[x,1.46,.7],4,.24,.26);
        if(at<2)return shot(1.03,1.3,1.67,1.98,[x,1.32,.25],5.95,.1,.33);
        if(at<4){
          const handoff=ease(at,3.01,3.3)*(1-ease(at,3.33,3.7));
          return shot(2.18,2.48,3.64,3.98,[x+.38+.32*handoff,1.51,.95],4.3,.16,.28);
        }
        return shot(4.02,4.29,4.59,4.94,[x,.93,.89],4,.26,.34);
      case 'stock':
        if(at<1)return shot(.03,.32,.57,.94,[-2.94,1.49,0],5.95,.19,.29);
        if(step===3)return wide;
        // Keep the wrist, tray and shelf in frame during fast lateral moves.
        return step===1?shot(1.29,1.59,1.86,2,[x*.76,y,z],5.75,.23,.36):
          step===2?shot(2.04,2.27,2.62,2.87,[x*.78,y,z],5.75,.29,.37):
          shot(4.06,4.31,4.65,4.94,[x*.69,y,z],6.38,.23,.43);
      case 'inspect':
        if(at<1)return shot(.06,.33,.6,.93,[-1.37,.84,.55],4.64,.44,.34);
        if(at<3){
          const retract=ease(at,2.03,2.42);
          return shot(1.01,1.34,2.56,2.94,[blend(x*.55+1.08,-1.3,retract),1.67,.32],4.95,.22,.27);
        }
        return shot(3.04,3.31,3.55,3.95,[-1.42,1.67,.72],3.66,.33,.4);
      case 'patrol':
        if(at<1)return shot(.28,.5,.78,1,[x,1.14,z],5.82,.62,.45);
        if(at<2)return shot(1.01,1.3,1.64,1.97,[x,1.73,z],3.68,.64,.35);
        if(at<3)return shot(2.04,2.34,2.63,2.96,[x+.69,1.03,z],5.62,.48,.43);
        return shot(3.04,3.31,3.58,3.96,[x,1.16,.64],3.64,.21,.28);
    }
    return wide;
  }
  function currentPose(){
    if(chosen||!autoCamera){
      return {center:selectionCenter||(follow?detail:manualCenter||focus),
        width:(selectionCenter?selectionSpan:follow?4.05:manualSpan||span)/zoom,
        angle:yaw,pitch:tilt,x:panX,y:panY};
    }
    const goal=directedPose();
    if(!transition)return goal;
    const progress=ease(performance.now()-transition.start,0,680);
    if(progress===1){transition=null;return goal}
    if(!cameraRequest)cameraRequest=requestAnimationFrame(()=>{cameraRequest=0;draw()});
    return interpolatePose(transition.from,goal,progress);
  }
  function cameraUI(){
    const button=host.querySelector('[data-camera=auto]');
    button.setAttribute('aria-pressed',autoCamera);
    button.title=autoCamera?'关闭自动运镜，保持当前视角':'恢复自动运镜';
    host.querySelector('[data-camera=follow]').setAttribute('aria-pressed',follow);
  }
  function stopTransition(){
    transition=null;cancelAnimationFrame(cameraRequest);cameraRequest=0;
  }
  function takeControl(){
    if(chosen||!autoCamera)return;
    stopTransition();
    autoCamera=false;
    if(displayed){
      manualCenter=displayed.center.slice();manualSpan=displayed.width;
      yaw=displayed.angle;tilt=displayed.pitch;panX=displayed.x;panY=displayed.y;
      zoom=1;follow=false;
    }
    cameraUI();
  }
  function toggleCamera(){
    if(chosen)onPick('');
    if(autoCamera){takeControl();return}
    if(displayed&&!motionPreference.matches)transition={from:displayed,start:performance.now()};
    autoCamera=true;follow=false;manualCenter=manualSpan=null;
    cameraUI();draw();
  }

  function draw(){
    if(!view3d||disposed||!canvas.clientWidth||!canvas.clientHeight)return;
    const scale=Math.min(2,900/canvas.clientWidth,560/canvas.clientHeight);
    const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);
    if(canvas.width!==w||canvas.height!==h||!buffer){
      canvas.width=w;canvas.height=h;buffer=ctx.createImageData(w,h);pixels=new Uint32Array(buffer.data.buffer);depth=new Float32Array(w*h);pickMap=new Uint8Array(w*h);
    }
    displayed=currentPose();
    const {angle,pitch,center,width}=displayed;
    const f=[sin(angle)*cos(pitch),sin(pitch),cos(angle)*cos(pitch)],r=[cos(angle),0,-sin(angle)],u=cross(f,r);
    const s=Math.min(w,h*1.91)/width,cx=w*(.5+displayed.x),cy=h*(.54+displayed.y);
    const ss=shadowSize/14;
    if(dirty){
      shadowMap.fill(-Infinity);
      const pv=project(lr,lu,light,ss,[0,0,0],256,256);
      for(const m of faces){
        if(dot(m.n,light)<=0)continue;
        const v=m.indices;for(let j=2;j<v.length;j++)triangle(pv[v[0]],pv[v[j-1]],pv[v[j]],shadowMap,512,512);
      }
      dirty=false;
    }
    depth.fill(-Infinity);pickMap.fill(0);
    for(let y=0;y<h;y++){
      const q=y/h;pixels.fill(0xff000000|(218+q*21)<<16|(190+q*26)<<8|(157+q*35),y*w,(y+1)*w);
    }
    const pv=project(r,u,f,s,center,cx,cy);
    const origin=add(center,add(mul(r,-cx/s),mul(u,cy/s)));
    const basis=[lr,lu,light].flatMap((axis,j)=>{
      const factor=[ss,-ss,1][j];
      return [(j===2?0:256)+dot(origin,axis)*factor,dot(r,axis)*factor/s,-dot(u,axis)*factor/s,dot(f,axis)*factor];
    });
    for(const m of faces){
      if(dot(m.n,f)<=0||(m.background&&f[2]<-.06))continue;
      const v=m.indices;for(let j=2;j<v.length;j++)triangle(pv[v[0]],pv[v[j-1]],pv[v[j]],depth,w,h,m,basis);
    }
    if(chosen){
      const selected=keys.indexOf(chosen);
      for(let j=0;j<pixels.length;j++){
        const rgb=pixels[j];
        if(pickMap[j]===selected){
          const rim=pickMap[j-2]!==selected||pickMap[j+2]!==selected||pickMap[j-2*w]!==selected||pickMap[j+2*w]!==selected;
          pixels[j]=rim?0xff182438:0xff000000|(145+(rgb&255)*.42)|((104+(rgb>>8&255)*.49)<<8)|((19+(rgb>>16&255)*.39)<<16);
        }else pixels[j]=0xff000000|((rgb&0xfefefe)>>>1)+0x301d17;
      }
    }
    const activeFlow=showFlow&&!chosen&&message;
    const anchors=activeFlow?highlightEndpoints(w,h,pv):null;
    ctx.putImageData(buffer,0,0);
    if(anchors)drawTransmission(w,h,anchors);
  }
  function floor(outside=false){
    const shift=message?.streaming&&['guide','patrol'].includes(id)?message.wheelTravel%1:0;
    box(0,-.18,0,10,.32,5.4,0x485d75);box(0,-.02,0,10,.04,5.4,outside?0x72ad78:0xc1d0df);
    if(outside){
      box(0,.01,.35,10,.02,2.95,0x606e80);
      for(let j=-4;j<=4;j++)box(j-shift,.03,1.48,.54,.02,.05,white);
      for(const z of [-1.17,1.88])box(0,.065,z,10,.13,.12,ice);
    }else{
      for(let j=-4;j<=4;j++)box(j-shift,.003,0,.014,.006,5.4,0x91a7bb);
      for(let j=-2;j<=2;j++)box(0,.003,j,10,.006,.014,0x91a7bb);
    }
  }
  function cart(x,z,d,accent,stop=false){
    part='drive';
    box(x,.47,z,1.84,.3,1.22,dark);
    box(x,.715,z,2,.24,1.34,white);box(x,.67,z,2.02,.075,1.36,accent);
    box(x,.87,z,1.87,.07,1.32,gray);
    for(const a of [-1,1]){
      for(const b of [-1,1]){
        const X=x+a*.64,Z=z+b*.636;
        disc(X,.344,Z,.34,.234,black,20);disc(X,.344,Z+b*.12,.232,.036,gray);
        disc(X,.344,Z+b*.14,.178,.035,ice);disc(X,.344,Z+b*.16,.095,.034,dark);
        for(let j=0;j<6;j++){
          const angle=j*PI/3-(message?.streaming?message.wheelTravel:d)/.34;
          disc(X+cos(angle)*.132,.344+sin(angle)*.132,Z+b*.162,.027,.02,black,6);
        }
      }
      for(let j=-2;j<=2;j++)box(x+j*.105,.48,z+a*.62,.052,.16,.04,black);
      box(x+a*1.01,.53,z,.08,.09,1.32,black);
      for(const b of [-1,1])box(x+a*1.01,.78,z+b*.52,.055,.07,.18,stop?red:lime);
    }
    cyl(x-.74,.97,z+.42,.09,.14,red);if(['guide','hospital','patrol'].includes(id))part='lidar';
    cyl(x+.7,.99,z,.23,.18,black);
    cyl(x+.7,1.09,z,.195,.035,accent);
    part='compute';
    box(x,.702,z+.705,.57,.203,.09,dark);
    for(let k=-2;k<=2;k++)box(x+.092*k,.71,z+.759,.038,.114,.024,k===2?lime:gray);
    part='';
  }
  function parcel(x,y,z,n){
    box(x,y,z,.48,.4,.44,0xe2a15d);box(x,y+.19,z,.09,.025,.45,0xffdf9c);
    box(x,y,z+.224,.31,.21,.012,white);
    for(let j=0;j<7;j++)box(x-.12+.04*j,y,z+.234,(j+n)%3===0?.032:.015,.136,.008,black);
  }
  function arm(bx,by,bz,x,y,z,closed,L){
    // Elbow-up inverse kinematics in the plane through the base and tool.
    detail=[x,y+.17,z];
    const a=[bx,by+.32,bz],b=[x,y+.54,z],v=sub(b,a),dist=hypot(...v);
    const right=unit([v[2],0,-v[0]]),rise=unit(cross(v,right));
    const elbow=add(mul(add(a,b),.5),mul(rise,Math.sqrt(Math.max(0,L*L-dist*dist/4))));
    part=id==='arm'?'base':'arm';
    cyl(bx,by+.09,bz,.43,.18,dark);cyl(bx,by+.23,bz,.35,.22,blue);
    part='arm';
    for(const [p,q] of [[a,elbow],[elbow,b]]){
      rod(p,q,.16,white,12);
      rod(add(p,mul(right,.145)),add(q,mul(right,.145)),.045,blue,8);
      rod(add(p,mul(right,-.145)),add(q,mul(right,-.145)),.045,blue,8);
    }
    for(const p of [a,elbow,b]){
      rod(sub(p,mul(right,.24)),add(p,mul(right,.24)),.228,blue,16);
      rod(sub(p,mul(right,.26)),add(p,mul(right,.26)),.168,ice,16);
      rod(sub(p,mul(right,.275)),add(p,mul(right,.275)),.083,dark,12);
    }
    part='grip';
    cyl(x,y+.36,z,.125,.25,gray);
    box(x,y+.253,z,.68,.105,.27,dark);
    for(const sign of [-1,1]){
      const X=x+sign*(closed?.281:.4);
      box(X,y+.087,z,.078,.38,.2,gray);
      box(X,y-.046,z,.085,.16,.22,black);
    }
    part='';
  }
  function workshop(i,t,f){
    floor();span=8.65;focus=[0,1.48,0];
    if(id==='arm'){
      box(0,.51,0,6.45,.19,3.05,white);
      for(let x of [-2.9,2.9])for(let z of [-1.25,1.25])box(x,.25,z,.14,.5,.14,gray);
      const move=i===0?0:i===1?t:1,reach=message?.trialReach??(i===0?0:i===1?ease(f,7/11,9/11):1);
      box(1.49,.64,.47,2.14,.09,1.24,gray);box(1.49,.7,.47,2.02,.05,1.09,0x84bdcc);
      for(let j=0;j<10;j++)box(.58+j*.2,.62,1.28,.017,.02,j%5?.08:.16,dark);
      const x=1.05+.75*reach,y=.93+.39*(message?.trialReach!=null?1:i===0?0:i===1?ease(f,7/11,8/11):1);
      arm(-.7,.61,-.4,x,y,.47,true,1.64);parcel(x,y,.47,1);
      box(-2.23,1.85,-.64,.12,2.5,.12,gray);
      part='camera';
      box(-2.23,3.03,-.64,1,.23,.23,dark);
      for(const X of [-2.56,-1.9])disc(X,3.03,-.51,.075,.05,blue);
      part='hand';
      const h=-2.56+.8*move;
      box(h,1.45,.78,.74,.78,.24,0xf1ba8c);
      for(let j=0;j<4;j++){
        const X=h-.295+j*.196,H=[.52,.7,.76,.59][j];
        rod([X,1.79,.78],[X,1.79+H,.7],.081,0xf1ba8c,8);
        ball(X,1.79+H,.7,.079,i===2?red:lime);
      }
      rod([h-.29,1.4,.78],[h-.56,1.8,.85],.09,0xf1ba8c);
      if(i===2||message?.fault)box(h,2,.08,1.27,1.65,.08,0x596881);
      part='enable';
      cyl(-1.06,.68,1.05,.145,.14,i===2||i===3||message?.fault?red:lime);
      part='monitor';
      box(2.37,1.08,-1.13,.1,.96,.11,gray);
      box(2.37,1.73,-1.13,1.25,.85,.12,dark);
      box(2.37,1.74,-1.06,1.12,.71,.04,black);
      for(let j=0;j<4;j++)box(2.23+j*.052,1.97-j*.15,-1.03,.67+j*.1,.05,.012,j===0?lime:blue);
      return;
    }
    span=10.15;focus=[0,1.8,.2];
    const q=stockPhase(i,f);
    const batch=i===4?1:0,held=q>=.15&&q<.35||q>=.625&&q<.85;
    part='rack';
    const n=6-batch-Number(q>=.15),m=2+batch+Number(q>=.85);
    for(const sign of [-1,1]){
      const x=sign*3.13;
      for(const j of [-1,1])for(const k of [-1,1])box(x+j*1.05,.98,k*.56,.085,1.96,.085,gray);
      for(const h of [.51,1.65]){
        box(x,h,0,2.15,.12,1.16,ice);box(x,h,.59,2.18,.13,.04,orange);
      }
    }
    for(let j=0;j<n;j++)parcel(-3.79+j%3*.66,j<3?.77:1.91,0,8-j);
    for(let j=0;j<m;j++)parcel(2.47+j%2*.66,j<2?.77:1.91,0,j+1);
    const ride=ease(q,.4,.58),cx=.49*sin(TAU*ride),cz=1.03+.79*sin(PI*ride);
    cart(cx,cz,cx,blue,!!message?.fault||!!message?.blocked);
    part='tray';
    box(cx,1,cz,1.12,.18,1.03,ice);box(cx,1.11,cz,.92,.04,.9,dark);
    part='front';
    box(cx+.87,.98,cz+.42,.24,.23,.32,dark);
    rod([cx+.98,.99,cz+.42],[cx+1.05,.99,cz+.42],.081,blue);
    part='station';
    box(-1.14,.76,-.68,.68,1.51,.71,gray);
    box(-1.14,1.62,-.68,.98,.63,.08,dark);
    box(-1.14,1.62,-.62,.84,.48,.04,teal);
    for(let j=-1;j<=1;j++)box(-1.15,1.62+j*.12,-.59,.64,.04,.02,white);
    box(0,.59,-1.08,1.55,1.18,1.3,gray);box(0,1.21,-1.08,1.65,.13,1.4,ice);
    const start=-2.47-.66*batch,end=2.47+.66*batch;
    const x=path(q,[[0,-.67],[.09,start],[.17,start],[.29,0],[.64,0],[.78,end],[.86,end],[.96,-.67]]);
    const y=path(q,[[0,2.38],[.09,2.45],[.14,1.91],[.17,1.91],[.22,2.45],[.28,2.45],[.34,1.33],[.36,1.33],[.4,2.35],[.57,2.35],[.61,1.33],[.64,1.33],[.7,2.45],[.77,2.45],[.83,1.91],[.86,1.91],[.94,2.38]]);
    const z=path(q,[[0,0],[.17,0],[.29,1.03],[.64,1.03],[.78,0]]);
    arm(0,1.275,-1.08,x,y,z,held,1.83);
    if(i===0||i===2&&f<.29)beam([-1.66,3.54,.81],i===0?[-3.79+1.32*f,2.13,0]:[cx,1.54,cz],lime,f*6);
    part='rack';
    if(held)parcel(x,y,z,batch+3);
    if(q>=.35&&q<.625)parcel(cx,1.33,cz,batch+3);
    part='';
    box(-1.66,1.9,-1.75,.08,3.8,.08,gray);box(-1.66,3.78,-.46,.09,.09,2.66,gray);
    part='camera';
    box(-1.66,3.65,.81,.55,.17,.25,dark);cyl(-1.66,3.54,.81,.07,.065,lime);
    return [n+' 盒',held?'夹爪持盒':q>=.35&&q<.625?'1 盒':'0 盒',m+' 盒'];
  }
  function person(x,z,d,c,reach=0){
    const swing=sin(d*4.5);
    for(let j of [-1,1]){
      const foot=x+j*.31*swing;
      const lift=.15*Math.max(0,j*cos(d*4.5))*Math.min(1,Math.abs(swing)*3);
      const knee=[x+j*.13*swing+.06,.56+lift,z+j*.115];
      rod([x,1.05,z+j*.12],knee,.122,dark,9,.09);
      rod(knee,[foot,.12+lift,z+j*.115],.09,0x354767,9);
      box(foot+.04,.085+lift,z+j*.115,.31,.15,.18,black);
      const wrist=x-j*.23*swing-reach;
      rod([x,1.66,z+j*.28],[wrist,1.13+reach*.59,z+j*.31],.086,c,9);
      ball(wrist,1.1+reach*.59,z+j*.31,.091,0xe7aa80);
    }
    cyl(x,1.36,z,.286,.75,c,10,.32);
    ball(x,2.02,z,.245,0xf2b483);cyl(x,2.17,z,.238,.17,0x372b39,12,.194);
  }
  function beam(start,end,color,phase){
    const delta=sub(end,start);
    for(let j=0;j<9;j++){
      const k=(j+phase%1)/9;
      rod(add(start,mul(delta,k)),add(start,mul(delta,Math.min(1,k+.065))),.012,color,5);
    }
  }
  function mobile(i,t,f){
    const outdoor=id==='patrol',ward=id==='hospital',tour=id==='guide';
    floor(outdoor);
    span=7.84;
    if(tour||ward){
      const travel=i===0?0:i===1?t:i===2?(tour?1:1+ease(f,.1,.3)):tour&&i===3?1+t:2;
      const x=-2.15+travel*1.92;
      focus=[x*.66,1.23,0];
      detail=[x,1.32,.41];background=true;
      for(let j=0;j<3;j++){
        const a=-3.45+3.4*j;
        if(ward){
          box(a,1.39,-2.13,3.32,2.78,.14,0xb0d5dd);
          box(a,1.28,-2,1.93,2.56,.14,teal);
          for(const s of [-1,1]){
            box(a+s*.45,1.2,-1.89,.86,2.39,.11,white);
            box(a+s*.45,1.78,-1.82,.59,.61,.04,0x78abc4);
            box(a+s*.16,1.03,-1.78,.05,.3,.08,gray);
          }
          if(j===2){box(a,2.67,-1.91,.55,.14,.1,red);box(a,2.67,-1.91,.14,.55,.1,red)}
          else for(let k=0;k<=j;k++)box(a-.1+k*.22,2.68,-1.98,.12,.12,.09,blue);
        }else{
          box(a,1.42,-2.28,2.78,2.84,.095,0x304372);
          box(a,2.54,-2.2,2.12,.065,.055,lime);
          box(a,.48,-1.8,1.55,.96,.83,white);
          const center=[a,1.67,-1.72];
          for(let k=0;k<3;k++){
            const point=v=>add(center,[.65*cos(v)*cos(k*PI/3),.65*sin(v),.65*cos(v)*sin(k*PI/3)]);
            for(let v=0;v<12;v++)rod(point(v*PI/6),point((v+1)*PI/6),.025,k%2?orange:lime,5);
          }
          ball(...center,.17,gold);
        }
      }
      background=false;cart(x,.33,x,ward?teal:blue,i===2&&tour||ward&&i===1||tour&&message?.stopped);
      if(tour){
        part='compute';
        cyl(x,1.25,.33,.34,.73,white);cyl(x,1.43,.33,.35,.09,blue);
        part='display';
        box(x,1.87,.33,.65,.68,1.14,white);
        box(x+.336,1.87,.33,.052,.54,.95,black);
        for(const a of [-1,1])box(x+.37,1.87,.33+a*.21,.04,.18,.075,i===2?gold:lime);
        part='mic';
        cyl(x,2.258,.33,.19,.106,dark);
        for(let k=0;k<6;k++)cyl(x+.116*cos(k*PI/3),2.317,.33+.116*sin(k*PI/3),.022,.017,ice,6);
        part='front';
        disc(x,1.91,.93,.1,.08,blue);
        part='rear';
        box(x-.344,1.89,.33,.06,.16,.45,dark);
        part='';
        const behind=message?.distance?1.02+message.distance*.5:1.82;
        person(x-behind,.38,travel*1.92,teal);
        if(message?.fault)person(x-1.06,.8,0,orange);
        if(i>0)beam([x-.37,1.89,.33],[x-behind+.27,1.51,.38],i===2||message?.fault?red:lime,f*5);
        if(i===2)person(x-1.06,2.48-4.86*ease(f),f*4.86,orange);
        if(i>=3)box(3.45,2.22,-2.17,1.17,.18,.09,i===3?red:lime);
      }else{
        const open=i===0?1-t:i===2?t:i===3?1-ease(f,.33,.45):0;
        const take=i===3?ease(f,0,.12):i===4?1:0;
        part='controller';
        box(x,1.5,.04,1.31,1.19,.45,white);
        box(x,1.51,.29,1.14,1,.08,dark);
        for(const j of [-1,1]){
          part='sensor';
          box(x+j*.625,1.51,.54,.08,1.09,.58,teal);
          part='doors';
          const X=x+j*(.286+.54*open);
          box(X,1.48,.89,.566,.97,.065,white);
          box(X,1.48,.932,.25,.09,.025,teal);
        }
        part='controller';
        box(x,2.09,.34,1.31,.1,1.15,white);box(x,2.16,.36,.65,.06,.1,red);box(x,2.16,.36,.1,.06,.52,red);
        part='scanner';
        box(x,2.12,.874,.41,.21,.16,black);
        disc(x,2.12,.969,.074,.055,blue);
        part='sensor';
        for(const j of [-1,1])box(x+j*.618,1.93,.989,.086,.091,.065,open||message?.fault||message?.blocked?red:lime);
        part='';
        if(take<1)parcel(x+.98*ease(take,.56,1),1.32,.59+1.05*ease(take,0,.58),1);
        if(i>=2){
          const px=x+1.53;
          person(px,1.41,0,teal,.35);
          if(take>=1)parcel(px-.55,1.29,1.64,1);
          else if(i===2){
            box(px-.46,1.37,1.7,.22,.31,.055,dark);
            if(f>.34&&f<.77)beam([x+.57,1.7,.89],[px-.46,1.36,1.7],lime,f*6);
          }
        }
      }
      return;
    }
    if(outdoor){
      const x=-2.32+3.06*(i===0?t:1);focus=[x*.59,1.05,.1];
      detail=[x,1.05,.36];background=true;
      for(let j=-2;j<=2;j++){
        const a=j*2.04;
        cyl(a,.62,-1.86,.12,1.24,0x74533b,8);
        cyl(a,1.51,-1.86,.86,1.59,0x398765,9,.075);
        cyl(a,2.23,-1.86,.66,1.39,0x67b567,9,.018);
      }
      background=false;for(const z of [0,.92]){
        box(3.08,.07,z,.52,.1,.52,dark);
        cyl(3.08,.52,z,.237,.84,orange,12,.042);cyl(3.08,.56,z,.158,.135,white,12,.117);
      }
      cart(x,.36,x,teal,i>=2||!!message?.fault||!!message?.stopped);
      if(i>=2)beam([x+.42,1.72,.36],[3.06,.64,.92],gold,f*6);
      part='compute';
      box(x,1.14,.36,1,.45,.91,white);cyl(x,1.62,.36,.07,.57,gray);
      part='antenna';
      cyl(x,1.99,.36,.254,.18,white);cyl(x,1.89,.36,.27,.09,i===1||message?.rejected||message?.fault?red:dark);
      part='front';
      box(x+.17,1.71,.36,.34,.25,.48,dark);rod([x+.34,1.72,.36],[x+.42,1.72,.36],.083,blue);
      part='probe';
      for(let j=0;j<5;j++)cyl(x-.34,1.4+j*.075,.65,.168,.049,ice);
      part='board';
      box(x-.438,1.19,.77,.23,.29,.152,teal);
      part='link';
      box(x-.133,1.14,.825,.461,.234,.045,dark);
      for(let j=0;j<4;j++)box(x-.3+j*.112,1.14,.86,.07,.06+j*.042,.038,i===2?red:teal);
      return;
    }
    focus=[.11,1.24,0];span=7.18;
    const slide=i===0?0:i===1?t:i===2?1-t:0;
    cart(-1.41,.5,0,orange,i>=2);
    part='compute';
    box(-1.41,1.28,.5,1.35,.77,1.02,white);
    part='board';
    for(let j=0;j<7;j++)box(-1.8+j*.12,1.25,1.02,.07,.32,.04,gray);
    part='lamp';
    cyl(-1.92,1.79,.77,.112,.245,i===2?red:lime);
    const tip=-.92+1.94*slide;
    detail=[tip,1.78,.5];
    part='rail';
    for(const z of [.21,.77])rod([-1.78,1.74,z],[tip,1.74,z],.064,gray);
    part='limit';
    box(-1.52,1.76,.904,.24,.15,.14,i===2?red:lime);
    part='camera';
    box(tip,1.91,.5,.4,.55,.9,dark);
    rod([tip+.2,1.92,.27],[tip+.3,1.92,.27],.145,blue);
    part='thermal';
    rod([tip+.2,1.92,.71],[tip+.31,1.92,.71],.16,orange);
    part='panel';
    box(2.24,1.45,-.65,2.21,2.9,.74,gray);box(2.24,1.51,-.26,2,2.57,.08,dark);
    disc(1.99,2.08,-.15,.592,.19,ice);disc(1.99,2.08,-.043,.53,.04,white);
    for(let j=0;j<13;j++)disc(1.99+.45*cos(.7+j*.4),2.08+.45*sin(.7+j*.4),-.012,.027,.038,black,8);
    rod([1.99,2.08,0],[2.3,2.36,0],.025,red);
    for(let j=0;j<3;j++)disc(2.94,1.82+j*.31,-.16,.103,.14,j===1?lime:red);
    for(let j=0;j<10;j++)for(let k=0;k<5;k++){
      const heat=[0xffef68,orange,red,0x9343a4,0x43308c];
      box(1.52+j*.16,.54+k*.15,-.16,.15,.143,.11,message?.fault?gray:message?.roi?heat[4-Math.max(0,Math.min(4,Math.floor((message.roi[Math.floor(j/2)+(k>1?5:0)]-25)/5)))]:i===1&&f>5/9?heat[Math.min(4,Math.floor(hypot(j-5,k-2)))]:gray);
    }
    part='';
    if(i===1&&t>.8){
      beam([tip+.27,1.92,.27],[1.99,2.08,.05],lime,f*8);
      beam([tip+.27,1.92,.71],[2.21,.82,-.07],gold,f*8);
    }
    for(const x of [1.47,2.73])cyl(x,3.15,-.78,.13,.5,orange);
  }

  const host=canvas.parentElement;
  const caption=host.querySelector('.flowCaption'),flowButton=host.querySelector('.flowToggle');
  flowButton.onclick=()=>{
    showFlow=!showFlow;
    flowButton.setAttribute('aria-pressed',showFlow);
    caption.hidden=!showFlow;
    draw();
  };
  const pointers=new Map();
  function zoomBy(factor){takeControl();zoom=clamp(zoom*factor,.6,4);draw()}
  function rotate(x,y){takeControl();yaw-=x*.011;tilt=clamp(tilt+y*.009,.045,1.53);draw()}
  function reset(){if(chosen)onPick('');takeControl();manualCenter=manualSpan=null;follow=false;host.querySelector('[data-camera=follow]').setAttribute('aria-pressed','false');yaw=.46;tilt=.40;zoom=1;panX=panY=0;draw()}
  function pan(x,y){
    takeControl();
    panX=clamp(panX+x/canvas.clientWidth,-1.8,1.8);
    panY=clamp(panY+y/canvas.clientHeight,-2,2);draw();
  }

  // Use exactly the same projected triangles and depth tests as the displayed frame.
  function hit(e){
    if(!view3d||!pickMap)return '';
    const b=canvas.getBoundingClientRect();
    const x=Math.floor((e.clientX-b.left)*canvas.width/b.width);
    const y=Math.floor((e.clientY-b.top)*canvas.height/b.height);
    if(x<0||y<0||x>=canvas.width||y>=canvas.height)return '';
    return keys[pickMap[y*canvas.width+x]]||'';
  }
  function select(key){
    if(!key){
      if(!chosen)return;
      chosen='';selectionCenter=null;
      [yaw,tilt,zoom,panX,panY,follow]=saved;
      host.querySelector('[data-camera=follow]').setAttribute('aria-pressed',follow);
      draw();return;
    }
    if(!view3d)controls.toggle();
    stopTransition();
    if(!chosen)saved=[yaw,tilt,zoom,panX,panY,follow];
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
    const index=keys.indexOf(key);
    for(const m of faces){
      if(m.part!==index)continue;
      for(const j of m.indices)for(let k=0;k<3;k++){
        lo[k]=Math.min(lo[k],vertices[j][k]);hi[k]=Math.max(hi[k],vertices[j][k]);
      }
    }
    if(!Number.isFinite(lo[0]))return;
    chosen=key;selectionCenter=mul(add(lo,hi),.5);
    selectionSpan=clamp(hypot(...sub(hi,lo))*1.75,1.85,span);
    yaw=parts[key][2];tilt=parts[key][3];zoom=1;panX=panY=0;follow=false;
    host.querySelector('[data-camera=follow]').setAttribute('aria-pressed','false');
    draw();
  }
  canvas.onpointerup=e=>{
    if(tap&&tap.id===e.pointerId&&pointers.size===1&&hypot(e.clientX-tap.x,e.clientY-tap.y)<5){
      const part=hit(e);
      if(part||chosen)onPick(part);
    }
    tap=null;pointers.delete(e.pointerId);
  };
  canvas.onpointercancel=e=>{tap=null;pointers.delete(e.pointerId)};
  canvas.onpointerdown=e=>{
    if(!view3d)return;
    tap=!pointers.size&&!e.shiftKey&&e.button===0?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
  };
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);
    if(!prev||!view3d){
      const part=hit(e);
      canvas.style.cursor=part?'pointer':view3d?'grab':'auto';
      canvas.title=part?'查看 '+parts[part][0]:'';
      return;
    }
    if(tap&&hypot(e.clientX-tap.x,e.clientY-tap.y)<5)return;
    tap=null;
    const x=e.clientX,y=e.clientY,dx=x-prev[0],dy=y-prev[1];
    pointers.set(e.pointerId,[x,y]);
    if(pointers.size===2){
      const [a,b]=[...pointers.entries()].find(([key])=>key!==e.pointerId)[1];
      zoomBy(hypot(x-a,y-b)/Math.max(1,hypot(prev[0]-a,prev[1]-b)));
      pan(dx/2,dy/2);
    }else if(e.buttons===2||e.shiftKey)pan(dx,dy);
    else rotate(dx,dy);
  };
  canvas.oncontextmenu=e=>{if(view3d)e.preventDefault()};
  canvas.onwheel=e=>{
    if(!view3d)return;
    e.preventDefault();zoomBy(Math.exp(-clamp(e.deltaY,-160,160)*.0019));
  };
  canvas.ondblclick=reset;
  canvas.onkeydown=e=>{
    const actions={ArrowLeft:()=>rotate(-14,0),ArrowRight:()=>rotate(14,0),ArrowUp:()=>rotate(0,14),ArrowDown:()=>rotate(0,-14),'+':()=>zoomBy(1.2),'-':()=>zoomBy(.83),'0':reset};
    if(view3d&&actions[e.key]){e.preventDefault();e.stopPropagation();actions[e.key]()}
  };
  function render(i,t,f,signal){
    message=signal;
    frame=[i,t,f,signal];
    if(!view3d)return simulation(canvas,id,i,t,f,signal);
    const next=[i,t.toFixed(3),f.toFixed(3),signal?.trialReach,signal?.wheelTravel,signal?.stopped,signal?.fault,signal?.distance,signal?.rejected,signal?.blocked,signal?.roi].join('/');
    if(next===stamp){draw();return lastValues}
    stamp=next;vertices.length=faces.length=0;part='';
    lastValues=(id==='arm'||id==='stock'?workshop:mobile)(i,t,f);
    dirty=true;draw();return lastValues;
  }
  let lastValues;
  const controls={
    auto:toggleCamera,
    plus:()=>zoomBy(1.27),minus:()=>zoomBy(1/1.27),reset,
    top:()=>{takeControl();tilt=1.54;yaw=0;panX=panY=0;draw()},
    follow:()=>{
      if(chosen)onPick('');takeControl();manualCenter=manualSpan=null;follow=!follow;zoom=1;panX=panY=0;
      host.querySelector('[data-camera=follow]').setAttribute('aria-pressed',follow);draw();
    },
    toggle:()=>{
      if(chosen)onPick('');view3d=!view3d;stamp='';host.classList.toggle('flat',!view3d);
      host.querySelector('[data-camera=toggle]').textContent=view3d?'看 2D':'看 3D';
      if(!view3d){canvas.width=1200;canvas.height=630;buffer=null}
      render(...frame);
    }
  };
  host.querySelectorAll('[data-camera]').forEach(b=>b.onclick=controls[b.dataset.camera]);
  cameraUI();
  const observer=new ResizeObserver(draw);observer.observe(canvas);
  return {render,select,destroy(){disposed=true;stopTransition();observer.disconnect()}};
}
