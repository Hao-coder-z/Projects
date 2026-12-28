// A–D, E–H, I–L are the three physical rows of each graph.
// D data, C command, F feedback. ! marks a transmission denied by the current condition.
const networks={
arm:{
 nodes:[
 '深度相机|D435i','图像对齐|OpenCV','手部模型|21 关键点','位姿滤波|One Euro',
 '实体使能|按住运行','模式选择|平移 / 旋转 / 夹爪','运动许可|有效性检查','坐标映射|基座坐标系',
 '监控界面|Qt','六轴臂与夹爪|myCobot 280','点动桥接|pymycobot','目标检查|MoveIt 2'],
 links:[
 'ABD 彩色帧与深度图|USB 3','BCD 对齐图像|图像帧','CDD 掌心与掌面法向|三维反投影','DHD 平滑位姿|位置与四元数','EFC 使能状态|实体输入','BFD 深度有效性|帧时间戳','CGD 手势与跟踪状态|跟踪有效性','FGC 已选模式与使能|状态机','GHC 记录参考原点|使能上升沿','HLD 目标位姿|死区与缩放','LKC 可执行目标|碰撞与关节余量检查','GKC 允许下一步|运动许可','KJC 小步点动|USB 串口','JKF 关节与夹爪回读|USB 串口','KGF 上一步完成状态|执行回读','JIF 关节与开度显示|经串口桥接','FIF 模式与使能状态|界面刷新'],
 rules:['模式稳定 0.5 秒后接受选择，再按下使能记录原点。','目标检查与运动许可都通过，才向实机发送小步指令。','手部被遮挡，撤销未执行的目标，夹爪保持夹持。','画面恢复后仍需重新使能，旧目标保持失效。']
},
guide:{
 nodes:[
 '麦克风阵列|USB 音频','语音识别|Whisper','展台查询|MCP / Ollama','访客确认|Qt / 实体键',
 '激光雷达|RPLIDAR S2','地图定位|AMCL','路径规划|Nav2','任务编排|车端校验',
 '前置相机|C920 / YOLO','移动底盘|R550 · C30D','后向跟踪|D435i 深度','展牌与讲解|OCR / TTS'],
 links:[
 'ABD 按键录音|USB 音频','BCD 问询文本|语音转写','CDD 展台候选与路线|MCP 工具结果','DHC 确认的展台编号|触屏或按键','CHD 待确认请求|局域网 · MCP','HGC 导航任务|ROS 2 Action','EFD 激光扫描|ROS 2 /scan','JFF 轮速与惯性数据|底盘串口驱动','FGD 地图位姿|TF','IGD 行人占用|视觉代价','GJC 速度请求|底盘串口驱动','KHF 访客距离与跟踪状态|短时匿名跟踪','GHF 到站或暂停状态|任务反馈','ILD 展牌图像|相机采集','LHF 展牌匹配结果|固定码与 OCR','HLC 讲解与字幕|已核验展品','HDF 等待原因与任务状态|界面反馈'],
 rules:['同名展台需访客确认。语言模型只能提交候选请求。','车端验证目的地和访客就绪状态，再启动导航。','目标丢失，车端暂停导航，禁止继续向前行驶。','展牌与任务不匹配，暂不触发讲解。','展牌核对通过后播放讲解，由访客确认任务完成。']
},
hospital:{
 nodes:[
 '雷达与里程计|S2 / C30D','建图与定位|Cartographer / AMCL','导航控制|Nav2','配送底盘|R550',
 '扫码与门牌|USB HID / C920','身份与地点|一次性动态码','交接状态机|车端任务','门控与采集|STM32',
 '签收服务|交接编号去重','本地事务|SQLite','舱门与电锁|滑门驱动','舱内检测|门磁 / 锁舌 / 对射'],
 links:[
 'ABD 激光与里程计|ROS 2 驱动','BCD 病区位姿|TF','CDC 速度请求|底盘串口','DCF 停车与运动状态|底盘反馈','CGF 驻车与交接点|导航反馈','EFD 包裹码与现场地点码|扫码枪与图像','BFD 楼层与病区|地图目录','FGD 角色与授权结果|本单动态码','GCC 发车许可|门车互锁','GHC 开舱或复锁请求|门控接口','HKC 门锁与滑门驱动|执行输出','LHF 门位、锁位与占用|独立传感器','HGF 实际门舱状态|STM32 状态上报','GJD 签收与待传事件|同一事务','JID 签收事件|按 handover_id 补传','IJF 入账回执|服务端唯一记录'],
 rules:['包裹已装入、门闭且锁舌到位，才允许发车。','同号房间的病区不符，地点校验失败，禁止开锁。','停车、地点、账号和动态码均有效，允许开舱。','交接已经落库，签收回执未收到，保留待传事件。','重传原交接编号并去重，不再重复开舱。']
},
stock:{
 nodes:[
 '车载相机|C920','货格识别|YOLO / OCR','库存与预留|SQLite','库存看板|Qt',
 '移动底盘|R550 · C30D','车端调度|Jetson','接驳协调|工位电脑','独立复扫|箱码 / 目标格',
 '顶置深度相机|D435i','托盘定位|AprilTag / 点云','抓取规划|MoveIt 2','固定臂与夹爪|myCobot 280'],
 links:[
 'ABD 货架图像|USB 视频','BCD 货位、箱码与核实数|二维码与 OCR','CDF 货位与异常流水|库存查询','CGC 预留与事件结果|逐盒任务 / 事件编号','GFC 接驳与转运请求|局域网','FEC 速度请求|底盘串口','EFF 驻车与轮速|C30D 串口','FGF 停靠与驻车结果|局域网','IJD 托盘深度与标记|USB 3','JKD 夹持中心与容差|标定变换','GKC 驻车与互锁许可|工位逻辑','KLC 受限抓放目标|pymycobot · USB 串口','LKF 关节和夹爪开度|USB 串口','KGF 回撤与执行结果|工位反馈','GHC 请求复扫|独立核验','HGF 箱码与货格核对|相机复扫','GCD 箱码与库存变更|SQLite 事务'],
 rules:['核实货位与箱码后预留两盒，未知货格不判空。','驻车、工位互锁与定位均有效才伸臂，回撤后放行。','卸货后独立核对箱码和货格，再提交库存变更。','以原事件编号查账，已提交时禁止重复抓取。','第二盒复扫入账，八盒库存保持守恒。']
},
inspect:{
 nodes:[
 '巡检工位|设备 ID / 姿态','任务调度|行为树','移动底盘|R550 · C30D','运营端|心跳与告警',
 '限位与位置|双限位反馈','滑台控制|100 mm 行程','运动互锁|车端许可','事件索引|rosbag2',
 '观察相机|C920','面板识别|YOLO / OpenCV','测量采集|STM32','热阵列与气体|MLX90640 / CO'],
 links:[
 'ABD 观察姿态与行程|工位配置','BGC 驻车与采样请求|行为树','CGF 轮速与驻车反馈|底盘串口','GCC 行驶许可与速度|底盘串口','GFC 伸出或回收|滑台驱动接口','EFF 位置与限位|独立反馈','FGF 实际收回状态|行程核验','GBF 互锁判定|任务反馈','IJD 面板图像|USB 视频','JBD 表盘、灯态与阀位|视觉结果','LKD 温度矩阵与气体状态|采集接口','KHD 原始传感器数据|采集记录','GHD 运动与限位事件|rosbag2','DGD 运营端心跳|链路监测','HDF 故障时间线|事件编号','BFC 采集阶段请求|驻车后执行'],
 rules:['底盘确认停稳，再允许观察头伸出。','采样期间禁止行驶，保留图像及原始温度矩阵。','位置显示回零但限位未触发，锁住行驶许可并记录事件。','限位恢复后仍需确认许可，不能自行恢复行驶。']
},
patrol:{
 nodes:[
 '激光雷达|RPLIDAR S2','地图匹配|SLAM / AMCL','定位校正|GNSS / AprilTag','卫星接收机|USB GNSS',
 '底盘与 IMU|R550 · C30D','里程计融合|EKF','巡航控制|Jetson / ROS 2','相机与检测|C920 / YOLO',
 '温湿度探头|SEN0385','环境采集|STM32','事件与缓存|SQLite','监控网页|MQTT / 视频'],
 links:[
 'ABD 激光扫描|ROS 2 /scan','EFD 轮速与惯性测量|底盘串口','FBD 局部里程计|ROS 2 /odom','BCD 地图匹配位姿|AMCL','DCD 卫星观测|USB · NMEA','HCD 视觉标记|AprilTag','CGD 校正位姿|地图变换 TF','GEC 速度与停车请求|底盘串口','IJD 温湿度|探头采集','JKD 时间与质量码|STM32 串口','HKD 障碍截图与类别|YOLO','GKD 观测点与方向|地图版本','KLD 图文事件|MQTT','HLD 实时视频|GStreamer','KGF 网络可用状态|本地链路检测','LKF 接收状态|事件同步'],
 rules:['融合里程计与地图定位，分别发送视频和环境事件。','卫星观测残差过大，拒绝纳入融合；超出定位预算时停车。','业务链路断开，车端发出停车请求，待传事件留在本地。','按原事件 ID 补传并去重，恢复通信不等于恢复行驶。']
}
};

function createNetwork(root,p,onPause,viewport){
  const spec=networks[p.id];
  const names=Object.fromEntries(spec.nodes.map((s,i)=>[String.fromCharCode(65+i),s.split('|')]));
  const links=Object.fromEntries(spec.links.map(s=>{
    const [payload,channel]=s.slice(4).split('|');
    return [s.slice(0,2),{a:s[0],b:s[1],kind:s[2],payload,channel}];
  }));
  const types={D:'数据',C:'控制',F:'反馈',X:'阻断'};
  const overrides={
    arm:{'2:FG':'跟踪失效，撤销运动许可','3:EF':'等待再次按下使能'},
    guide:{'4:DH':'访客确认任务结束','2:HG':'目标丢失，暂停导航','2:GJ':'继续前进','3:LH':'展牌不匹配'},
    hospital:{'0:FG':'发货人与包裹核验结果','1:FG':'病区不符，拒绝开锁','3:IJ':'签收回执丢失','4:GH':'重复开舱请求'},
    stock:{'3:GC':'查询原事件编号','3:CG':'已提交，返回原结果','3:KL':'重复抓取请求'},
    inspect:{'2:BF':'请求回收滑台','2:FG':'回零与限位反馈矛盾','3:GB':'等待人工确认'},
    patrol:{'1:DC':'残差超限，拒绝本次观测','2:GE':'断网停车请求','3:KL':'按原事件 ID 补传'}
  }[p.id];
  // External endpoints are logical peers; their local link indicators remain selectable.
  const external={guide:'C',hospital:'I',inspect:'D',patrol:'L'}[p.id];
  const normal=traces[p.id].map(groups=>groups.flatMap(([title,...rows],stage)=>
    rows.map(row=>{
      const [code,...text]=row.split(' ');
      return {key:code.replace('!',''),blocked:code.startsWith('!'),stage,title,value:text.join(' ')};
    })
  ));
  let sequences=normal,trial=null;
  function useTrial(value){
    trial=value;
    sequences=value?[value.sequence]:normal;
    lastStep=-1;currentEdge=null;
  }
  const track=document.querySelector('.traceStages'),output=document.querySelector('.traceValue');
  function paintTrace(step,n){
    const seq=sequences[step],item=seq[n];
    if(step!==lastStep&&!trial?.continuous){
      track.innerHTML=(trial?[['采样输入'],['参数计算'],['执行指令']]:traces[p.id][step]).map(([title],stage)=>{
        const first=seq.findIndex(x=>x.stage===stage);
        const bars=seq.filter(x=>x.stage===stage).map(x=>
          '<i class="kind'+(x.blocked?'X':links[x.key].kind)+'"></i>').join('');
        return '<button data-index="'+first+'" aria-label="跳转至'+title+'">'+title+'<span>'+bars+'</span></button>';
      }).join('');
    }
    if(trial?.continuous)return null;
    [...track.children].forEach((btn,j)=>btn.setAttribute('aria-pressed',j===item.stage));
    track.querySelectorAll('i').forEach((bar,j)=>{bar.classList.toggle('passed',j<n);if(j>n)bar.style.removeProperty('--fill')});
    output.className='traceValue kind'+(item.blocked?'X':links[item.key].kind);
    output.textContent=item.value;
    return track.querySelectorAll('i')[n];
  }
  let currentBar;
  root.innerHTML=`
    <div class="netTop"><div class="sectionTitle"><b>01</b><h3>软硬件通信图</h3></div>
    <div class="legend">${Object.entries(types).map(([k,v])=>`<span class="kind${k}">${v}</span>`).join('')}</div></div>
    <div class="graph">
      <svg aria-hidden="true" class="paths"></svg>
      ${Object.entries(names).map(([k,[title,sub]])=>`<button data-module="${k}" aria-expanded="false"><strong>${title}</strong><span>${sub}</span></button>`).join('')}
    </div>
    <div class="netFoot"><div class="packet"><div class="routeLine"></div><div class="messageLine"></div></div>
    <div class="netControls">
      <div class="netButtons"><button class="netPrev" aria-label="上一条消息">‹</button><button class="netNext" aria-label="下一条消息">›</button></div>
      <div class="netSequence"></div>
      <button class="netList" aria-expanded="false">通信清单 ▾</button>
    </div>
    <div class="netRule"></div><div class="netHint">点击通信节点或模型部件查看关联</div>
    <div class="netDetails" hidden></div></div>`;
  const get=s=>root.querySelector(s);
  const {parts,functions}=partCatalog[p.id];
  const info=document.querySelector('#partInfo');
  let selectedPart='';
  function partFor(node){
    const preferred={
      arm:{B:'monitor',F:'monitor',G:'monitor'},
      guide:{B:'compute',F:'compute',G:'compute'},
      hospital:{B:'compute',C:'compute',F:'compute',J:'compute'},
      stock:{B:'compute'},patrol:{B:'compute',C:'compute',F:'compute',K:'compute'}
    }[p.id]?.[node];
    if(preferred)return preferred;
    const entries=Object.entries(parts);
    return (entries.find(([,v])=>v[1][0]===node)||entries.find(([,v])=>v[1].includes(node)))[0];
  }
  const graph=get('.graph'),svg=get('.paths'),detail=get('.netDetails');
  const nodes=Object.fromEntries([...graph.querySelectorAll('button')].map(b=>[b.dataset.module,b]));
  let selected='',lastStep=-1,serial=-1,currentEdge=null,packet,paths={},progress=0;
  const compact=()=>graph.clientWidth<455;
  function layout(){
    graph.classList.toggle('compactGraph',compact());
    const w=graph.clientWidth,h=graph.clientHeight;
    if(!w)return;
    const pts={};
    for(const [k,b] of Object.entries(nodes)){
      const idx=k.charCodeAt(0)-65;
      b.style.gridColumn=(compact()?Math.floor(idx/4):idx%4)+1;
      b.style.gridRow=(compact()?idx%4:Math.floor(idx/4))+1;
    }
    for(const [k,b] of Object.entries(nodes)){
      pts[k]={x:b.offsetLeft+b.offsetWidth/2,y:b.offsetTop+b.offsetHeight/2,rx:b.offsetWidth/2,ry:b.offsetHeight/2};
    }
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
    const defs=Object.keys(types).map(k=>`<marker id="arrow${k}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4 0 8Z" class="kind${k}" fill="var(--channel)"/></marker>`).join('');
    let html='<defs>'+defs+'</defs>';
    for(const [key,{a,b,kind}] of Object.entries(links)){
      const u=pts[a],v=pts[b],sx=Math.sign(v.x-u.x),sy=Math.sign(v.y-u.y);
      const pair=!!links[b+a],gap=pair?7:0;
      const dx=Math.abs(u.x-v.x),dy=Math.abs(u.y-v.y);
      let d;
      if(!sy&&dx<w*.46){
        d=`M${u.x+sx*u.rx} ${u.y+gap*sx} H${v.x-sx*(v.rx+1)}`;
      }else if(!sx&&dy<h*.46){
        d=`M${u.x-gap*sy} ${u.y+sy*u.ry} V${v.y-sy*(v.ry+1)}`;
      }else if(!sx){
        const side=u.x>w/2?-1:1,xx=u.x+side*(u.rx+(compact()?7:14));
        d=`M${u.x+side*u.rx} ${u.y+15} H${xx} V${v.y-15} H${v.x+side*(v.rx+1)}`;
      }else if(!sy){
        const side=u.y>h/2?-1:1,yy=u.y+side*(u.ry+17);
        d=`M${u.x+20} ${u.y+side*u.ry} V${yy} H${v.x-20} V${v.y+side*(v.ry+1)}`;
      }else{
        const xx=u.x+sx*(u.rx+(compact()?9:14)),yy=v.y-sy*(v.ry+13);
        d=`M${u.x+sx*u.rx} ${u.y-16} H${xx} V${yy} H${v.x+18} V${v.y-sy*(v.ry+1)}`;
      }
      html+=`<path id="edge${key}" d="${d}" class="edge kind${kind}" marker-end="url(#arrow${kind})"/>`;
    }
    svg.innerHTML=html+'<g class="packetDot"><circle r="8" fill="var(--channel)" opacity=".2"/><circle r="4" fill="var(--channel)" stroke="var(--paper)" stroke-width="1.2"/></g>';
    packet=get('.packetDot');
    paths=Object.fromEntries(Object.keys(links).map(k=>[k,get('#edge'+k)]));
    if(currentEdge)update(lastStep,progress,true);
  }
  function reset(){
    viewport.select('');selectedPart='';info.hidden=true;
    root.closest('.workspace').classList.remove('exploring');
    selected='';detail.hidden=true;
    get('.netList').setAttribute('aria-expanded','false');
    Object.values(nodes).forEach(b=>b.setAttribute('aria-expanded','false'));
    graph.classList.remove('inspectMode');
    for(const line of Object.values(paths))line.classList.remove('related');
    for(const b of Object.values(nodes))b.classList.remove('nearby');
  }
  function inspect(key,region=key==='all'?'':partFor(key),toggle=true){
    onPause();
    const was=selected,oldPart=selectedPart;reset();
    if(toggle&&was===key&&oldPart===region)return;
    selectedPart=region;
    selected=key;
    if(key==='all')get('.netList').setAttribute('aria-expanded','true');
    else{
      nodes[key].setAttribute('aria-expanded','true');
      graph.classList.add('inspectMode');
      root.closest('.workspace').classList.add('exploring');
      viewport.select(region);
      const [partName,keys]=parts[region];
      info.hidden=false;
      info.innerHTML='<div class="partTitle"><strong>'+names[key][0]+'</strong><span>'+partName+'</span></div>'+
        '<p>'+functions[key.charCodeAt(0)-65]+'</p><div class="relatedKeys">'+
        [...keys].map(k=>'<button data-related="'+k+'" aria-pressed="'+(k===key)+'">'+names[k][0]+'</button>').join('')+'</div>';
      info.querySelectorAll('button').forEach(b=>b.onclick=()=>inspect(b.dataset.related,region,false));
    }
    const rows=Object.entries(links).filter(([id])=>key==='all'||id.includes(key));
    detail.innerHTML=`<div class="row"><strong>${key==='all'?'全部通信关系':names[key].join(' · ')}</strong><button class="netClose">收起 ×</button></div>`+
      rows.map(([id,e])=>{
        paths[id].classList.add('related');
        nodes[e.a].classList.add('nearby');nodes[e.b].classList.add('nearby');
        return `<div class="netRow kind${e.kind}"><b>${key==='all'?types[e.kind]:e.b===key?'输入':'输出'}</b><span>${names[e.a][0]} → ${names[e.b][0]}</span><strong>${e.payload}</strong><span>${e.channel}</span></div>`;
      }).join('');
    detail.hidden=false;
    get('.netClose').onclick=reset;
    detail.scrollTop=0;
    if(detail.scrollHeight>detail.clientHeight+2){
      get('.netDetails .row strong').insertAdjacentHTML('afterend','<span class="moreLinks">'+rows.length+' 条 ↕</span>');
    }
  }
  for(const [k,b] of Object.entries(nodes))b.onclick=()=>inspect(k);
  get('.netList').onclick=()=>inspect('all');
  function update(step,fraction,force=false){
    const seq=sequences[step],n=Math.min(seq.length-1,Math.floor(fraction*seq.length));
    const item=seq[n],e=links[item.key],type=item.blocked?'X':e.kind;
    progress=fraction;currentEdge=item.key;

    const ratio=Math.max(0,Math.min(1,fraction*seq.length-n));
    const phase=item.blocked?Math.min(.49,ratio):ratio;
    const message={snapshot:item.snapshot,index:n,stage:item.stage,
      source:partFor(e.a),target:partFor(e.b),from:names[e.a][0],to:names[e.b][0],
      external:e.a===external?0:e.b===external?1:-1,phase,ratio,type,label:types[type],payload:trial?item.value:overrides[step+':'+item.key]||e.payload
    };
    if(!packet)return message;
    const path=paths[item.key];
    if(force||step!==lastStep||n!==serial){
      currentBar=paintTrace(step,n);
      lastStep=step;serial=n;
      for(const [k,b] of Object.entries(nodes)){
        b.classList.toggle('sending',k===e.a);
        b.classList.toggle('receiving',k===e.b);
        b.classList.toggle('denied',k===e.b&&item.blocked);
      }
      const halted=seq.slice(0,n+1).filter(t=>t.blocked).map(t=>t.key);
      for(const [key,line] of Object.entries(paths)){
        const kind=halted.includes(key)?'X':links[key].kind;
        line.setAttribute('class','edge kind'+kind+(key===item.key?' liveEdge':'')+(kind==='X'?' stopped':'')+(selected&&key.includes(selected)?' related':''));
        line.setAttribute('marker-end','url(#arrow'+kind+')');
      }
      svg.insertBefore(path,packet);
      packet.setAttribute('class','packetDot kind'+type);
      get('.packet').className='packet kind'+type;
      get('.routeLine').innerHTML=`<b>${types[type]}</b> ${names[e.a][0]} ${item.blocked?' ⨯ ':' → '} ${names[e.b][0]}`;
      get('.messageLine').textContent=e.channel+' · '+message.payload;
      get('.netSequence').textContent='消息 '+(n+1)+' / '+seq.length;
      get('.netRule').textContent=trial?trial.rule:spec.rules[step];
    }
    currentBar?.style.setProperty('--fill',Math.round(100*ratio)+'%');
    const point=path.getPointAtLength(path.getTotalLength()*phase);
    packet.setAttribute('transform',`translate(${point.x} ${point.y})`);
    return message;
  }
  const resize=new ResizeObserver(layout);
  layout();resize.observe(graph);
  function move(delta){
    let step=lastStep,n=serial+delta;
    if(n<0){step=(step+sequences.length-1)%sequences.length;n=sequences[step].length-1}
    if(n>=sequences[step].length){step=(step+1)%sequences.length;n=0}
    return step+(n+.5)/sequences[step].length;
  }
  function pick(region){
    if(!region||region===selectedPart){reset();return}
    inspect(parts[region][1][0],region,false);
  }
  return {update,reset,move,pick,useTrial,sequences,prev:get('.netPrev'),next:get('.netNext'),destroy:()=>resize.disconnect(),duration:i=>Math.max(5500,sequences[i].length*1650)};
}
