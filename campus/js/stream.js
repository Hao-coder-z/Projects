// A deterministic 10 Hz virtual clock. History contains the actual inputs and
// parameters used at each tick, so tuning never changes an earlier result.
const trendChannels={
  arm:[['反投影',0,240,'mm'],['点动目标',0,40,'mm']],
  guide:[['中位距离',.5,3,'m'],['底盘速度',0,.4,'m/s']],
  hospital:[['连续达标',0,4,'帧'],['开舱许可',0,1,'']],
  stock:[['偏差均值',0,20,'mm'],['抓取许可',0,1,'']],
  inspect:[['热像素',0,10,'点'],['回收请求',0,1,'']],
  patrol:[['校正量',0,7.2,'m'],['巡航速度',0,.2,'m/s']]
};
function sensorFrame(id,base,t){
  const wave=(hz,phase=0)=>Math.sin(2*Math.PI*hz*t+phase);
  const drift=wave(.16)+.22*wave(.49);
  return base.map((v,j)=>{
    const [,lo,hi,step]=experiments[id].inputs[j];
    const noise=wave(1.1+j*.13,j)*wave(.75);
    let delta;
    switch(id){
      case 'arm':delta=j===0?33*drift+3*noise:65*wave(.22)+12*noise;break;
      case 'guide':delta=.52*drift+.1*noise;break;
      case 'hospital':delta=j===4?0:10*wave(.2,-(3-j)*.24)+3*noise;break;
      case 'stock':delta=j===3?0:2.2*drift+noise;break;
      case 'inspect':delta=6*drift+2*noise;break;
      case 'patrol':delta=j<2?(j?3.5:2.5)*drift+.25*noise:.1*wave(.4,j);break;
    }
    return round(Math.max(lo,Math.min(hi,Math.round((v+delta)/step)*step)));
  });
}

function createStream(id,canvas,onPick){
  const config=experiments[id],defaults=config.controls.map(c=>c[4]),ctx=canvas.getContext('2d');
  const colors=['#79d9ff','#d0b0ff','#cdf87d'],frames=[];
  let cursor=0,channel=0,left=0,right=1,elapsed=0,serial=0;
  function adjust(settings){
    // Coalesce edits at the same instant, including edits made while paused.
    if(frames.length){frames.pop();serial--}
    append(settings,'change');
  }
  function append(settings,event=''){
    const tick=serial++,t=tick/10;
    const input=sensorFrame(id,settings.samples,t);
    const trial=buildTrial(id,settings.values,input,settings.fault);
    trial.continuous=true;
    const prev=frames.at(-1),cmd=trial.metrics[1];
    const inhibited=trial.sequence.at(-1).blocked;
    const prevDrive=prev?.drive??0;
    let drive=prevDrive;
    // Illustrative travel, independent of graph packet animation.
    if(id==='guide'||id==='patrol')drive+=cmd*.1;
    else if(id==='arm')drive=inhibited?prevDrive:cmd/40;
    else if(id==='stock')drive=inhibited?prevDrive:Math.min(1,prevDrive+.055);
    else if(id==='hospital')drive=Math.max(0,Math.min(1,prevDrive+(cmd ? .14 : -.14)));
    else if(id==='inspect')drive=settings.fault?prevDrive:Math.max(0,Math.min(1,prevDrive+(cmd ? .1 : -.1)));
    const reference=settings.fault?0:config.run(defaults,input,'').metrics[1];
    const frame={tick,t,input,trial,settings,event,drive,reference};
    frames.push(frame);
    if(frames.length>201)frames.shift();
    cursor=frames.length-1;
    return frame;
  }
  function advance(ms,settings){
    elapsed+=ms;
    let changed=false;
    while(elapsed>=100){elapsed-=100;append(settings);changed=true}
    return changed;
  }
  function draw(){
    const frame=frames[cursor];if(!frame)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const scale=Math.min(2,window.devicePixelRatio||1);
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    }
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);
    const compact=w<650;
    const [label,min,max,,,unit]=config.inputs[channel];
    const lanes=[[label,min,max,unit],...trendChannels[id]];
    const row=(h-18)/3;
    left=compact?94:143;right=w-10;
    const end=frames.at(-1).tick,start=Math.max(0,end-200),width=Math.max(50,end-start);
    const x=f=>left+(f.tick-start)/width*(right-left);
    const value=(f,j)=>j===0?(f.settings.fault?null:f.input[channel]):f.trial.metrics[j-1];
    function line(a,b,c,d,color,weight=1){
      ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();
    }
    function text(str,a,b,color,size=11,align='left'){
      ctx.font='600 '+size+'px "Microsoft YaHei",sans-serif';ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(str,a,b);
    }
    for(let j=0;j<=4;j++){
      const u=left+(right-left)*j/4;
      line(u,3,u,h-18,'#3a4058');
      text(round((start+width*j/4)/10,1)+'s',u,h-4,'#b7bad1',10,j===4?'right':'center');
    }
    for(const f of frames){
      if(f.settings.fault){ctx.fillStyle='#fb718526';ctx.fillRect(x(f),1,(right-left)/width+.1,h-19)}
      if(f.event)line(x(f),1,x(f),h-18,'#ffc76c',1.5);
    }
    lanes.forEach(([name,lo,hi,u],j)=>{
      const top=j*row,v=value(frame,j),color=colors[j];
      const y=a=>top+row-5-(a-lo)/(hi-lo)*(row-10);
      const shown=v===null?'缺测':v+u;
      text(name,7,top+row*.42,color,compact?10:12);
      text(shown,7,top+row*.86,'#fafaff',compact?11:13);
      text(hi,left-7,top+10,'#b0b5cb',10,'right');
      text(lo,left-7,top+row-3,'#b0b5cb',10,'right');
      line(left,top+row,right,top+row,'#41425b');
      if(j===2){
        ctx.setLineDash([4,3]);ctx.strokeStyle='#ddd8ff';ctx.lineWidth=1.5;ctx.beginPath();
        let last=null;
        for(const f of frames){
          if(last!==null)ctx.lineTo(x(f),y(last));
          ctx.lineTo(x(f),y(f.reference));last=f.reference;
        }
        ctx.stroke();ctx.setLineDash([]);
      }
      ctx.beginPath();let prior=null;
      for(const f of frames){
        const val=value(f,j);
        if(val!==null){
          if(prior===null)ctx.moveTo(x(f),y(val));
          else{if(j===2||id==='hospital'&&j===1)ctx.lineTo(x(f),y(prior));ctx.lineTo(x(f),y(val))}
        }
        prior=val;
      }
      ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke();
      if(v!==null){ctx.beginPath();ctx.arc(x(frame),y(v),3.5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
    });
    line(x(frame),0,x(frame),h-18,'#ffffffaa');
    canvas.setAttribute('aria-label',frame.t.toFixed(1)+' 秒，'+lanes.map(([name,,,unit],j)=>name+' '+(value(frame,j)??'缺测')+unit).join('，'));
  }
  const observer=new ResizeObserver(draw);observer.observe(canvas);
  function select(e){
    const at=(e.clientX-canvas.getBoundingClientRect().left-left)/(right-left);
    onPick(Math.round(at*Math.max(50,frames.length-1)));
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);select(e)};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))select(e)};
  return {
    append,advance,draw,adjust,
    get frame(){return frames[cursor]},get index(){return cursor},get last(){return frames.length-1},
    select(i){cursor=Math.max(0,Math.min(frames.length-1,i))},
    setChannel(j){channel=j;draw()},
    reset(){frames.length=0;cursor=serial=elapsed=0},
    destroy(){observer.disconnect()}
  };
}
