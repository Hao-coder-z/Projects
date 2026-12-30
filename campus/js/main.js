const $=s=>document.querySelector(s);
const labels=['手势机械臂','展馆导览','病房配送','仓储补货','车间巡检','园区巡逻','机械臂对弈'];
const titles=['手势识别与<br>机械臂遥操作','商场与展馆<br>导览机器人','模拟病房<br>配送机器人','货架盘点与<br>自动补货','工业车间<br>巡检机器人','园区巡逻与<br>环境监测','Sim2Real<br>人机三子棋'];
const files=['GESTURE_ARM','TOUR_GUIDE','WARD_DELIVERY','WAREHOUSE','INSPECTION','PATROL','SIM2REAL_TICTACTOE'];
const number=i=>String(i+1).padStart(2,'0');
const tags=str=>'<div class="tags">'+str.split(' · ').map(t=>'<span>'+t+'</span>').join('')+'</div>';
let active=0,night=false,photo=null;
function drawing(i,icon=false){
  const canvas=document.createElement('canvas');
  canvas.width=240;canvas.height=160;
  renderArt(canvas,i,night,icon);
  canvas.setAttribute('aria-hidden','true');
  return canvas;
}
function setTheme(){
  document.documentElement.classList.toggle('dark',night);
  $('#theme').setAttribute('aria-pressed',night);
  $('#theme').innerHTML='<svg width="21" viewBox="0 0 24 24" fill="currentColor">'+(night?
    '<circle cx="12" cy="12" r="6"/><path d="M12 0v4m0 16v4M0 12h4m16 0h4M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3" stroke="currentColor" stroke-width="2"/>':
    '<path d="M21 15A10 10 0 0 1 9 3a10 10 0 1 0 12 12M17 1l1 4 4 1-4 1-1 4-1-4-4-1 4-1z"/>')+'</svg>';
  if($('#art canvas'))renderArt($('#art canvas'),active,night);
}
$('#theme').onclick=()=>{night=!night;setTheme()};
setTheme();
// 保留原始索引，确保照片、动画和实验数据仍对应同一项目。
const order=portfolioOrder.map(id=>projects.findIndex(p=>p.id===id));
$("#projectCount").textContent=order.length;
const projectNumber=i=>number(order.indexOf(i));
const adjacent=delta=>order[(order.indexOf(active)+delta+order.length)%order.length];
const tabs=[];
order.forEach(i=>{
  const btn=document.createElement('button');
  btn.innerHTML='<span class="num">'+projectNumber(i)+'</span>';
  btn.append(drawing(i,true),labels[i]);
  btn.onclick=()=>choose(i);
  $('#strip').append(btn);
  tabs[i]=btn;
});
function choose(i,update=true){
  active=(i+projects.length)%projects.length;
  const {id,name,stack}=projects[active];
  if(update)history.replaceState(null,'','#case-'+id);
  document.title=name+' · 钟豪俊的机器人实验室';
  tabs.forEach((b,j)=>b.setAttribute('aria-pressed',j===active));
  $('#file').textContent=projectNumber(active)+'_'+files[active]+'.exe';
  $('#intro').innerHTML=`<div class="eyebrow"><b>PROJECT ${projectNumber(active)}</b> / ${number(order.length-1)} · 校内方案 · 独立完成</div><h2>${titles[active]}</h2><p><strong>${cases[id].problem}</strong></p><p>${cases[id].decision}</p>${tags(stack)}`;
  const p=projects[active];
  $("#incident").textContent="模拟回放 · "+p.frames[p.design.step][0]+" ↓";
  renderEngineering(p);
  const caption=document.createElement('span');
  caption.className='caption';caption.textContent='像素示意图';
  const canvas=drawing(active);
  document.querySelector('.window .swap')?.remove();
  $('#art').style.removeProperty('--backdrop');
  $('#art').replaceChildren(canvas,caption);
  photo=null;
  const img=new Image();
  const photoFile=cases[id].photo;
  img.alt=cases[id].photoAlt||name+' · 实物照片';
  img.onload=()=>{
    if(!canvas.isConnected)return;
    photo=img;
    $('#art').style.setProperty('--backdrop','url("'+img.src+'")');
    const toggle=document.createElement('button');
    toggle.className='swap';
    toggle.textContent='⇄ 看像素图';
    toggle.onclick=()=>{
      if(img.isConnected){
        photo=null;
        renderArt(canvas,active,night);
        img.replaceWith(canvas);
        caption.textContent='像素示意图';
        toggle.textContent='⇄ 看实物图';
      }else{
        photo=img;
        canvas.replaceWith(img);
        caption.textContent='实物照片';
        toggle.textContent='⇄ 看像素图';
      }
    };
    canvas.replaceWith(img);
    $('.window .bar').prepend(toggle);
    caption.textContent='实物照片';
  };
  img.onerror=()=>{
    img.onerror=null;
    if(!photoFile&&canvas.isConnected)img.src='photos/'+id+'.jpg';
  };
  img.src='photos/'+(photoFile||id+'.png');
}
const modal=$('dialog');
function openPanel(title){
  $('#modalTitle').textContent=title;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  $('#close').focus({preventScroll:true});
}
$('#catalog').onclick=()=>{
  $('#content').replaceChildren(...order.map(i=>{
    const p=projects[i];
    const b=document.createElement('button');
    b.className='directory';
    b.innerHTML='<span>'+projectNumber(i)+'</span><span>'+p.name+'<small>'+p.focus+'</small></span><b>↗</b>';
    b.onclick=()=>{choose(i);modal.close();window.scrollTo(0,0)};
    return b;
  }));
  openPanel('项目目录');
};
$('#expand').onclick=()=>{
  $('#content').replaceChildren(photo?photo.cloneNode():drawing(active));
  openPanel(labels[active]+(photo?' · 实物照片':' · 像素示意图'));
};
$('#close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal)modal.close()};
$('#prev').onclick=()=>choose(adjacent(-1));
$('#next').onclick=()=>choose(adjacent(1));
document.addEventListener('keydown',e=>{
  if(modal.open||document.querySelector('.player.focused')||window.scrollY>$("#strip").offsetTop||e.altKey||e.ctrlKey||e.metaKey)return;
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();
    choose(adjacent(e.key==='ArrowLeft'?-1:1));
    if(tabs.includes(document.activeElement))tabs[active].focus();
  }
});
let start;
$('#art').onpointerdown=e=>{start=e.clientX};
$('#art').onpointercancel=()=>{start=null};
$('#art').onpointerup=e=>{
  if(start!=null&&Math.abs(start-e.clientX)>42)choose(adjacent(start>e.clientX?1:-1));
  start=null;
};
function route(){
  const i=projects.findIndex(p=>'#case-'+p.id===location.hash);
  choose(i<0?order[0]:i,false);
}
window.addEventListener('hashchange',route);



const engineering=$('#engineering');
function jumpTo(target){
  target.focus({preventScroll:true});
  target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
$('#read').onclick=()=>jumpTo($('.player'));
$('#technical').onclick=()=>jumpTo(engineering);


$("#incident").onclick=()=>$("#example").click();
$("#tests").onclick=()=>$("#criteria").click();
let disposePlayer=()=>{};
function renderEngineering(p){
  disposePlayer();
  const next=adjacent(1);
  if(p.id==='sim2real'){
    disposePlayer=renderSim2Real(engineering,p,projectNumber(active),labels[next],()=>choose(next));
    return;
  }
  const demo=demos[p.id];
  const count=p.frames.length;
  const config=experiments[p.id];
  const defaults=config.controls.map(c=>c[4]);
  const sampleDefaults=config.inputs.map(c=>c[4]);
  const [parameter,variant,reason]=p.compare;
  const [label,,,,initial,unit]=config.controls[parameter];
  const baseline=config.run(defaults,sampleDefaults).result;
  const adjusted=defaults.slice();
  adjusted[parameter]=variant;
  const outcome=config.run(adjusted,sampleDefaults).result;
  engineering.innerHTML=`
    <div class="chapter"><span>${projectNumber(active)} / DESIGN</span><strong>${p.name}</strong></div>
    <h2>${p.question}</h2>
    <section class="architecture" aria-label="技术方案">
      <p class="designSummary">${p.summary}</p><h3>${p.design.title}</h3>
      <div class="principle">
        <strong>${p.design.rule}</strong>
        <p>${p.design.rationale}</p>
      </div>
      <div class="modules">
        ${p.flow.map(([name,tool,body],i)=>`<article>
          <h4><b>${number(i)}</b>${name}</h4><code>${tool}</code><p>${body}</p>
        </article>`).join('')}
      </div>
      <div class="rig"><strong>拟用硬件</strong><span>${p.rig}</span></div>
      <div class="rig"><strong>工程拓展</strong><span>${p.extension}</span></div>
      <div class="rig"><strong>验证方法</strong><span>${p.design.test}</span></div>
      <section class="bench" aria-label="参数对照实验">
        <h4>模拟对照 · ${config.name}</h4>
        <p>${reason}</p>
        <div class="pair">
          <div>默认 · ${label} ${initial}${unit}<strong>${baseline}</strong></div>
          <div>调整 · ${label} ${variant}${unit}<strong>${outcome}</strong></div>
        </div>
      </section>
      <div class="caseActions">
        <button id="reproduce">载入对照参数 ↓</button>
        <button id="example">查看演示 · ${p.frames[p.design.step][0]} ↓</button>
        <button id="criteria">查看验收目标 ↓</button>
      </div>
    </section>
    <div class="player" tabindex="-1">
      <div class="deskHead"><strong>${labels[active]} · 联动演示</strong><span>模拟数据 · 非实测</span><button id="trialToggle" aria-pressed="false">参数实验</button><button id="focusView" aria-pressed="false">⛶ 放大</button></div>
      <div class="workspace">
      <section id="network" aria-label="软硬件通信图"></section>
      <div class="sim">
        <div class="sectionTitle"><b>02</b><h3>${p.demo}</h3></div>
        <div class="live">
          <div class="orbit">
            <canvas id="scene" tabindex="0" width="1200" height="630" aria-label="${p.demo}。拖动或方向键旋转，滚轮或双指缩放，右键拖动平移，双击复位"></canvas>
            <div class="viewTools">
              <button data-camera="auto" aria-pressed="true">自动运镜</button>
              <button data-camera="toggle">看 2D</button>
              <button data-camera="follow" aria-pressed="false" title="跟随关键部件">特写</button><button data-camera="top">俯视</button>
              <button data-camera="minus" aria-label="缩小">−</button>
              <button data-camera="plus" aria-label="放大模型">＋</button>
              <button data-camera="reset">复位</button>
            </div>
            <div class="flowCaption"><strong></strong><span></span></div>
            <button class="flowToggle" aria-pressed="true" title="显示或隐藏数据流">数据流</button>
          </div>
          <div id="partInfo" aria-live="polite" hidden></div><div id="telemetry" aria-live="polite"></div>
        </div>
        <section class="algorithm" aria-label="核心算法处理过程">
          <div class="sectionTitle"><b>03</b><h3>核心算法</h3><span id="stageName"></span></div>
          <div class="algoPlot">
            <canvas id="algoCanvas" width="1200" height="180" role="img" aria-describedby="stageName"></canvas>
            <button data-lane="0" title="定位输入消息"><small>原始输入</small><b></b><span></span></button>
            <button data-lane="1" title="定位计算消息"><small>算法处理</small><b></b><span></span></button>
            <button data-lane="2" title="定位控制或反馈消息"><small>指令与反馈</small><b></b><span></span></button>
          </div>
        </section>
      </div></div>
      <section class="trace" aria-label="算法与控制时序">
        <div class="traceStages" role="group" aria-label="点击回看处理阶段"></div>
        <div class="traceLine"><b>示例数据</b><output class="traceValue"></output></div>
      </section>
      <div class="scope" hidden><canvas id="trend" role="img"></canvas></div>
      <div class="deck">
        <div class="transport">
          <button id="streamToggle" aria-pressed="false" hidden>连续模拟</button>
          <button id="play" aria-label="播放"></button>
          <button id="rewind" aria-label="上一步">❮</button>
          <button id="advance" aria-label="下一步">❯</button>
          <input type="range" id="seek" min="0" max="${count*1000}" value="0" aria-label="演示进度">
          <code id="counter"></code>
          <button id="speed" aria-label="切换播放速度">1×</button>
        </div>
        <div class="tuning" hidden></div>
        <div class="chapters" role="group" aria-label="跳转步骤">
          ${p.frames.map(([label],i)=>`<button data-step="${i}"><span>${number(i)}</span>${label}</button>`).join('')}
        </div>
      </div>
      <details id="explain"><summary>当前步骤原理与硬件配置</summary><p id="why"></p><div class="rig"><strong>拟用硬件</strong><span>${p.rig}</span></div></details>
    </div>
    <details class="validation">
      <summary>验收方案与验证材料 <span>设计目标 · 非实测成绩</span></summary>
      <table><thead><tr><th>验证项</th><th>测试工况</th><th>预期表现与记录要求</th></tr></thead>
      <tbody>${acceptance[p.id].map(([item,test,goal])=>`<tr><th scope="row">${item}</th><td>${test}</td><td>${goal}</td></tr>`).join('')}</tbody></table>
      <div class="rig"><strong>待记录材料</strong><span>${p.evidence}</span></div>
    </details>
    <div class="row end"><button id="back">↑ 返回展台</button><button class="primary" id="nextCase">下一项 · ${labels[next]} →</button></div>`;
  const steps=[...engineering.querySelectorAll('[data-step]')];
  const scene=$('#scene'),play=$('#play'),seek=$('#seek');
  let position=0,current=-1,last=0,speed=1,request=0,visible=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let playing=!reduced;
  const viewport=createViewport(scene,p.id,region=>network.pick(region));
  const network=createNetwork($("#network"),p,pause,viewport);
  // Start the visible action at the corresponding signal in each message sequence.
  const cues={
    arm:[['AB','CG'],['AB','CD'],['AB','CG'],['AB','CG']],
    guide:[['BC','CH'],['GJ','JF'],['KH','HG'],['GJ','GH']],
    hospital:[['HK','HK'],['DC','DC'],['HK','HK']],
    stock:[['AB','BC'],['KL','FE'],['KL','KG'],null,['GK','GH']],
    inspect:[['BG','CG'],['GF','EF'],['BF','EF']],
    patrol:[['GE','JK'],['BC','!DC']]
  }[p.id].map((cue,index)=>{
    if(!cue)return null;
    const seq=network.sequences[index].map(x=>(x.blocked?'!':'')+x.key);
    return [seq.indexOf(cue[0])/seq.length,(seq.lastIndexOf(cue[1])+1)/seq.length];
  });
  const player=$('.player'),focusButton=$('#focusView');
  const algorithm=$('#algoCanvas'),stageName=$('#stageName');
  const updateAlgorithm=createAlgorithm(algorithm,p.id);
  let lastPacket='';
  function focusMode(on){
    player.classList.toggle('focused',on);
    focusButton.setAttribute('aria-pressed',on);
    focusButton.textContent=on?'↙ 还原':'⛶ 放大';
    if(!on)player.scrollIntoView({block:'center'});
  }
  focusButton.onclick=()=>focusMode(!player.classList.contains('focused'));
  function exitFocus(e){
    if(e.key!=='Escape')return;
    if(!$('.netDetails').hidden)network.reset();else if(player.classList.contains('focused'))focusMode(false);
  }
  document.addEventListener('keydown',exitFocus);
  let trial=null,resume=0,streaming=false;
  const scope=$('.scope'),streamButton=$('#streamToggle');
  const stream=createStream(p.id,$('#trend'),review);
  const sampleSettings=()=>({samples:samples.slice(),fault,mode:condition.selectedOptions[0].textContent,values:sliders.map(s=>Number(s.value))});
  function review(index){
    if(!streaming)return;
    closeInfo();pause();stream.select(index);renderStream();
  }
  function renderStream(){
    const record=stream.frame;
    if(!record)return;
    const {tick,t,trial:batch,settings,drive}=record;
    trial=batch;
    network.useTrial(batch);
    // Walk the graph every two seconds while refreshing its payload at the sample rate.
    const phase=(tick%20+.5)/20;
    const message=network.update(0,phase);
    const n=message.index,cmd=batch.metrics[1];
    const [step,motion,f,reach]=batch.pose(batch.rows.length,1);
    let travel=motion,phase3d=f;
    if(p.id==='guide'||p.id==='patrol')travel=1-Math.exp(-drive);
    if(p.id==='stock')phase3d=drive*9/11;
    if(p.id==='hospital')travel=drive;
    if(p.id==='inspect')travel=1-drive;
    Object.assign(message,{trialReach:p.id==='arm'?drive:reach,fault:settings.fault,
      distance:batch.distance,roi:batch.roi,rejected:batch.rejected,
      blocked:batch.sequence.at(-1).blocked,trialLabel:batch.result,
      wheelTravel:drive,stopped:!cmd,streaming:true});
    viewport.render(step,travel,phase3d,message);
    message.snapshot=batch.sequence.at(-1).snapshot;
    updateAlgorithm(0,message);
    stageName.textContent=['采样输入','参数计算','执行指令'][message.stage]+' · '+message.label;
    stageName.dataset.kind=message.type;
    algorithm.setAttribute('aria-label',batch.result);
    $('#why').textContent=batch.rule;
    $('#counter').textContent=t.toFixed(1)+'s';
    seek.max=Math.max(1,stream.last);seek.value=stream.index;
    seek.style.setProperty('--progress',100*stream.index/Math.max(1,stream.last)+'%');
    seek.setAttribute('aria-valuetext',t.toFixed(1)+' 秒，'+batch.result);
    const past=stream.index<stream.last;
    panel.querySelector('.comparison span').textContent=past?settings.mode+' · '+settings.values.join(' / '):'10 Hz · 虚线为默认指令';
    panel.querySelector('.comparison').title='橙线标记调整，红色区间为无效输入。虚线采用同一时刻输入和默认算法参数。';
    scope.classList.toggle('past',past);
    scope.dataset.history=settings.mode+' · '+settings.values.join(' / ');
    panel.querySelector('strong').textContent=(past?'回看 ':'当前 ')+batch.result;
    stream.draw();
  }
  function setStream(on){
    closeInfo();pause();streaming=on;
    player.classList.toggle('streaming',on);
    scope.hidden=!on;showSample();
    streamButton.setAttribute('aria-pressed',on);
    streamButton.textContent=on?'单次实验':'连续模拟';
    $('#rewind').setAttribute('aria-label',on?'上一采样':'上一步');
    $('#advance').setAttribute('aria-label',on?'下一采样':'下一步');
    if(on){
      stream.reset();stream.setChannel(Number(channel.value));
      stream.append(sampleSettings());renderStream();playing=true;
    }else{
      stream.reset();position=1;seek.max=1000;recalculate();
    }
    sync();
  }
  streamButton.onclick=()=>setStream(!streaming);
  const toggle=$('#trialToggle'),panel=$('.tuning');
  let samples=sampleDefaults.slice(),fault='';
  panel.innerHTML=config.controls.map(([label,min,max,step,value,unit])=>
    '<label>'+label+' <output></output><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"></label>'
  ).join('')+'<div class="comparison"><span>默认 '+baseline+'</span><strong></strong></div><button id="resetTrial">复位</button>';
  const sliders=[...panel.querySelectorAll('input')];
  panel.insertAdjacentHTML('afterbegin',
    '<div class="sampleEditor"><select id="sampleIndex" aria-label="选择传感器通道">'+
    config.inputs.map(([name],j)=>'<option value="'+j+'">'+name+'</option>').join('')+
    '</select><output></output><input id="sampleValue" type="range" aria-label="模拟输入值"></div>');
  toggle.insertAdjacentHTML('beforebegin','<select id="condition" aria-label="模拟工况" hidden><option value="0">默认采样</option>'+
    config.presets.map(([name],j)=>'<option value="'+(j+1)+'">'+name+'</option>').join('')+
    '<option value="-1" disabled>自定义输入</option></select>');
  const channel=$('#sampleIndex'),sample=$('#sampleValue'),condition=$('#condition');
  function showSample(){
    const j=Number(channel.value),[label,min,max,step,,unit]=config.inputs[j];
    Object.assign(sample,{min,max,step,value:samples[j],disabled:!!fault});
    sample.setAttribute('aria-label',label+' '+unit);
    sample.previousElementSibling.textContent=fault?'无效':(streaming?'基准 ':'')+samples[j]+unit;
    channel.disabled=!!fault;
    sample.setAttribute('aria-valuetext',sample.previousElementSibling.textContent);
    condition.classList.toggle('fault',!!fault);
  }
  function updateTrial(){
    closeInfo();
    if(!playing)position=1;
    recalculate();if(!streaming)sync();
  }
  channel.onchange=()=>{showSample();stream.setChannel(Number(channel.value))};
  sample.oninput=()=>{
    samples[Number(channel.value)]=Number(sample.value);
    condition.value='-1';
    showSample();updateTrial();
  };
  condition.onchange=()=>{
    const preset=config.presets[Number(condition.value)-1];
    samples=(preset?.[1]||sampleDefaults).slice();
    const modified=samples.findIndex((value,j)=>value!==sampleDefaults[j]);
    if(!streaming)channel.value=String(Math.max(0,modified));
    fault=preset?.[2]||'';
    showSample();updateTrial();
  };
  [channel,condition,sample].forEach(el=>el.onkeydown=e=>{if(e.key.startsWith('Arrow'))e.stopPropagation()});
  showSample();
  function recalculate(){
    const values=sliders.map((input,j)=>{
      input.previousElementSibling.textContent=input.value+config.controls[j][5];
      return Number(input.value);
    });
    if(streaming){
      stream.setChannel(Number(channel.value));
      stream.adjust(sampleSettings());renderStream();return;
    }
    trial=buildTrial(p.id,values,samples,fault);
    panel.querySelector('.comparison span').textContent='默认 '+baseline;
    panel.querySelector('.comparison').title='当前输入按默认参数计算：'+config.run(defaults,samples,fault).result;
    panel.querySelector('strong').textContent='当前 '+trial.result;
    network.useTrial(trial);
    lastPacket='';
    render();
  }
  sliders.forEach(input=>{
    input.oninput=updateTrial;
    input.onkeydown=e=>{if(e.key.startsWith('Arrow'))e.stopPropagation()};
  });
  function loadSettings(values){
    sliders.forEach((s,j)=>s.value=values[j]);
    samples=sampleDefaults.slice();fault='';condition.value='0';channel.value='0';showSample();
    closeInfo();if(!streaming)pause();position=1;recalculate();sync();
  }
  $('#resetTrial').onclick=()=>loadSettings(defaults);
  $('#reproduce').onclick=()=>{
    pause();
    if(streaming)setStream(false);
    if(!trial)toggle.click();
    loadSettings(adjusted);
    jumpTo(player);
  };
  toggle.onclick=()=>{
    closeInfo();pause();
    if(streaming)setStream(false);
    const on=!trial;streamButton.hidden=!on;
    toggle.setAttribute('aria-pressed',on);
    toggle.textContent=on?'返回流程':'参数实验';
    panel.hidden=!on;condition.hidden=!on;
    player.classList.toggle('testing',on);
    $('.sim h3').textContent=on?config.name:p.demo;
    if(on){
      resume=position;position=1;seek.max=1000;
      recalculate();
    }else{
      trial=null;network.useTrial(null);lastPacket='';current=-1;
      position=resume;seek.max=count*1000;render();
    }
    sync();
  };
  function renderTrial(){
    const message=network.update(0,position);
    const n=message.index,r=n+message.ratio;
    const progress=Math.max(0,Math.min(1,r-trial.action));
    const [step,motion,f,reach]=trial.pose(r,progress*progress*(3-2*progress));
    message.trialReach=reach;
    message.fault=fault;message.distance=trial.distance;message.roi=trial.roi;
    message.rejected=trial.rejected&&n>=1;
    message.blocked=message.type==='X';
    message.trialLabel=trial.rows[n][2]+' · '+trial.rows[n][3];
    viewport.render(step,motion,f,message);
    updateAlgorithm(0,message);
    if(lastPacket!=='trial'+n){
      lastPacket='trial'+n;
      stageName.textContent=['采样输入','参数计算','执行指令'][message.stage]+' · '+message.label;
      stageName.dataset.kind=message.type;
      algorithm.setAttribute('aria-label',message.payload);
      $('#counter').textContent=number(n)+'/'+number(trial.sequence.length-1);
      seek.setAttribute('aria-valuetext',message.payload);
      $('#why').textContent=trial.rule;
      $('#telemetry').innerHTML=message.snapshot.map((v,j)=>'<div class="reading"><span>'+['输入','判定','输出'][j]+'</span><b>'+(v?v.value:'—')+'</b></div>').join('');
    }
    seek.value=position*1000;
    seek.style.setProperty('--progress',position*100+'%');
  }
  function render(){
    if(streaming){renderStream();return}
    if(trial){renderTrial();return}
    const i=Math.min(count-1,Math.floor(position));
    const fraction=position-i;
    const [from,to]=cues[i]||[0,.69];
    const t=Math.min(1,Math.max(0,(fraction-from)/(to-from)));
    const message=network.update(i,fraction);
    const frame=p.frames[i];
    if(i!==current){
      current=i;

      steps.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
      $('#telemetry').innerHTML=`<div class="event">${demo.note[i]}</div>${p.signals.map((s,j)=>`<div class="reading"><span>${s}</span><b>${frame[j+1]}</b></div>`).join('')}`;
      $('#why').textContent=frame[4];
      $('#counter').textContent=number(i)+'/'+String(count).padStart(2,'0');
      seek.setAttribute('aria-valuetext',frame[0]);
    }
    const u=t*t*(3-2*t);
    const readings=viewport.render(i,u,fraction,message);

    const live=traceReadings(p.id,i,message.index,u);
    if(live){
      const fields=$('#telemetry').querySelectorAll('b');
      live.forEach((v,j)=>{if(fields[j].textContent!==v)fields[j].textContent=v});
    }
    if(readings){
      $('#telemetry').querySelectorAll('b').forEach((b,j)=>b.textContent=readings[j]);
    }
    const packet=i+':'+message.index;
    const changed=lastPacket!==packet;
    if(changed){
      const phase=traces[p.id][i][message.stage][0];
      stageName.textContent=phase+' · '+message.label;
      stageName.dataset.kind=message.type;
      algorithm.setAttribute('aria-label',phase+'，'+$('.traceValue').textContent);
      lastPacket=packet;
    }
    updateAlgorithm(i,message);
    seek.value=position*1000;
    seek.style.setProperty('--progress',position/count*100+'%');
  }
  function tick(now){
    if(!playing||!visible)return;
    if(last&&now-last<33){request=requestAnimationFrame(tick);return}
    if(streaming){
      const elapsed=Math.min(400,now-(last||now))*speed;
      last=now;
      if(stream.advance(elapsed,sampleSettings()))renderStream();
      request=requestAnimationFrame(tick);return;
    }
    position=Math.min(trial?1:count,position+Math.min(100,now-(last||now))*speed/network.duration(trial?0:current));
    last=now;
    render();
    if(position>=(trial?1:count)){playing=false;sync()}
    else request=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(request);
    last=0;
    const run=playing&&visible;
    play.textContent=run?'Ⅱ':!streaming&&position>=(trial?1:count)?'↺':'▶';
    play.setAttribute('aria-label',run?'暂停':!streaming&&position>=(trial?1:count)?'重新播放':'播放');

    if(run)request=requestAnimationFrame(tick);
  }
  function pause(){playing=false;sync()}
  function closeInfo(){
    network.reset();
    $('#explain').open=false;
  }
  function jump(i,end=false){
    closeInfo();
    position=i+(end ? .999 : 0);
    pause();render();
  }
  play.onclick=()=>{
    closeInfo();
    if(streaming){
      if(!playing){stream.select(stream.last);renderStream()}
      playing=!playing;sync();return;
    }
    if(position>=(trial?1:count)){position=0;render()}
    playing=!playing;sync();
  };
  $('#rewind').onclick=()=>trial?stepMessage(-1):jump(Math.max(0,current-1));
  $('#advance').onclick=()=>trial?stepMessage(1):jump((current+1)%count);
  $('#speed').onclick=e=>{speed=speed===1?1.5:speed===1.5?2:speed===2?.5:1;e.currentTarget.textContent=speed+'×'};
  seek.oninput=()=>{if(streaming)return review(Number(seek.value));closeInfo();position=Number(seek.value)/1000;pause();render()};
  $('#explain').ontoggle=e=>{if(e.target.open)pause()};

  function stepMessage(delta){
    if(streaming)return review(stream.index+delta);
    closeInfo();position=network.move(delta);pause();render();
  }
  $('.traceStages').onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    closeInfo();pause();
    position=(trial?0:current)+(Number(btn.dataset.index)+.5)/(trial?trial.sequence:network.sequences[current]).length;
    render();
  };
  $('.algoPlot').onclick=e=>{
    if(streaming){pause();return}
    const cell=e.target.closest('button');
    if(!cell)return;
    const lane=Number(cell.dataset.lane),base=trial?0:current,timeline=trial?trial.sequence.map(x=>x.snapshot):pipelines[p.id][current];
    const index=Math.min(timeline.length-1,Math.floor((position-base)*timeline.length));
    const target=timeline[index][lane]||timeline.find(row=>row[lane])?.[lane];
    if(!target)return;
    closeInfo();pause();
    position=base+(target.index+.8)/timeline.length;
    render();
  };
  network.prev.onclick=()=>stepMessage(-1);
  network.next.onclick=()=>stepMessage(1);
  steps.forEach((b,i)=>b.onclick=()=>jump(i));
  $('#example').onclick=()=>{
    if(trial)toggle.click();
    jump(p.design.step,true);
    $('#explain').open=true;
    jumpTo(player);
  };
  $('#criteria').onclick=()=>{
    pause();
    $('.validation').open=true;
    jumpTo($('.validation summary'));
  };
  render();
  const observer=new IntersectionObserver(entries=>{
    visible=entries.at(-1).isIntersecting && entries.at(-1).intersectionRatio>=.1;
    sync();
  },{threshold:.1});
  observer.observe($('.player'));
  disposePlayer=()=>{playing=false;observer.disconnect();stream.destroy();network.destroy();viewport.destroy();document.removeEventListener('keydown',exitFocus);cancelAnimationFrame(request)};
  $('#back').onclick=()=>jumpTo($('main'));
  $('#nextCase').onclick=()=>{choose(next);jumpTo(engineering)};
}
$('main').tabIndex=-1;
route();
