// Synthetic samples are immutable during replay. Presets replace samples, not tuning.
const channels=(label,values,min,max,step,unit)=>values.map((v,j)=>[label+(j+1),min,max,step,v,unit]);
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const round=(v,n=2)=>Number(v.toFixed(n));
const experiments={
 arm:{
  name:'掌心位移映射',controls:[['平移增益',.1,.4,.05,.3,'×'],['死区',0,120,10,10,'mm']],
  inputs:[['横移',0,120,1,100,'px'],...channels('深度',[598,600,604],200,1200,1,'mm')],
  presets:[['单点飞跳',[100,598,600,1160]],['手部微抖',[6,598,600,604]],['手部遮挡',null,'跟踪丢失']],
  run([gain,zone],[px,...samples],fault){
    const z=median(samples),dx=round(px*z/600),mm=Math.min(40,Math.round(dx*gain));
    const pass=!fault&&dx>zone&&mm>0;
    return {metrics:[dx,pass?mm:0],result:fault?'丢失 → 停止点动':'Δx '+dx+' → '+(pass?mm:0)+' mm',rule:'焦距 600 px。位移超过死区后按增益缩放，示例目标限幅 40 mm。遮挡时撤销目标。',
      pose:(r,m)=>[1,Math.min(1,r/2)*px/120,7/11+2/11*m,pass?m*mm/40:0],
      rows:[
       ['AB',0,'深度 · mm',samples.join(' / '),'depth',samples],
       ['BC',1,'中位深度',z+' mm','bars',samples],
       ['CD',1,'反投影',dx+' mm','axes',[dx*.6,0]],
       ['HL',1,'死区与缩放',pass?dx+' × '+gain:'未越过死区','meter',[pass?mm/40:0]],
       ['KJ',2,'串口点动',pass?'目标 +'+mm+' mm':'死区内 · 不动','meter',[pass?mm/40:0],!pass]
      ]};
  }
 },
 guide:{
  name:'后视跟随调速',controls:[['减速距离',1,2,.1,1.8,'m'],['巡航上限',.1,.4,.05,.25,'m/s']],
  inputs:channels('后视距离',[1.5,1.6,1.7],.5,3,.1,'m'),
  presets:[['访客掉队',[2.4,2.6,2.5]],['单帧误测',[1.5,2.9,1.6]],['行人交叉',null,'目标关联失败']],
  run([limit,max],d,fault){
    const dist=median(d),scale=Math.max(0,Math.min(1,(limit+.4-dist)/.4));
    const v=fault?0:round(max*scale);
    return {metrics:[dist,v],result:(fault?'失跟':dist+' m')+' → '+v+' m/s',rule:'后视距离超过设定值后线性减速，再远 0.4 m 时发送零速。丢失目标先停车。',
      pose:(r,m)=>[1,m*v/.4,Math.min(1,r/4)],distance:dist,
      rows:[
       ['KH',0,'访客深度 · m',d.join(' / '),'depth',d.map(x=>x*1000)],
       ['KH',1,'中位距离',dist+' m','bars',d],
       ['HG',1,'速度比例',Math.round(scale*100)+'%','meter',[scale]],
       ['GJ',2,v?'前进速度':'停车指令',v+' m/s','meter',[v/.4]]
      ]};
  }
 },
 hospital:{
  name:'交接点确认',controls:[['识别置信度',.7,.98,.02,.86,''],['连续匹配',1,4,1,2,'帧']],
  inputs:[...channels('门牌分数',[81,94,88,96],0,100,1,'%'),['轮速',0,.2,.01,0,'m/s']],
  presets:[['门牌模糊',[81,94,62,71,0]],['未停稳',[81,94,88,96,.12]],['地点码冲突',null,'地点码不符']],
  run([limit,required],input,fault){
    const scores=input.slice(0,4),ok=scores.map(x=>+(x>=Math.round(limit*100)));
    const parked=input[4]===0,streak=ok.reduce((a,b)=>b?a+1:0,0),pass=!fault&&parked&&streak>=required;
    return {metrics:[streak,+pass],result:(fault?'错地点':parked?'连续 '+streak+' 帧':'未停稳')+' → '+(pass?'开舱':'保持锁定'),rule:'末尾连续达标帧、零轮速、地点码必须同时通过。账号与本单授权已核验。',
      pose:(r,m)=>[2,pass?m:0,.48+.5*m],
      rows:[
       ['DC',0,'轮速',input[4]+' m/s','meter',[input[4]/.2]],
       ['EF',0,'门牌得分 · %',scores.join(' / '),'bars',scores],
       ['EF',1,'逐帧匹配',ok.join(' · '),'bits',ok],
       ['FG',1,'连续达标',streak+' / '+required+' 帧','meter',[Math.min(1,streak/required)]],
       ['GH',1,'综合验权',pass?'条件满足':parked?'证据不足':'轮速非零','bits',[+parked,1,+(streak>=required)],!pass],
       ['HK',2,'滑门驱动',pass?'解锁开门':'保持锁定','door',[+pass],!pass]
      ]};
  }
 },
 stock:{
  name:'抓取点残差检查',controls:[['离群阈值',1,12,1,4,'mm'],['定位容差',1,8,1,3,'mm']],
  inputs:[...channels('定位偏差',[2,3,12],0,20,1,'mm'),['驻车反馈',0,1,1,1,'']],
  presets:[['托盘偏移',[8,9,12,1]],['驻车失效',[2,3,12,0]],['标记遮挡',null,'托盘定位丢失']],
  run([gate,tol],input,fault){
    const samples=input.slice(0,3),parked=input[3],center=median(samples),kept=samples.filter(v=>Math.abs(v-center)<=gate);
    const error=round(kept.reduce((s,v)=>s+v,0)/kept.length),pass=!fault&&parked&&error<=tol;
    return {metrics:[error,+pass],result:fault?'失去定位 → 禁止伸臂':error+' mm → '+(pass?'允许装车':parked?'重新停靠':'禁止伸臂'),rule:'剔除偏离中位数过大的样本。仅当均值在容差内且驻车反馈为 1 时允许抓取。',
      pose:(r,m)=>[1,0,pass?m*9/11:0],
      rows:[
       ['EF',0,'驻车反馈',parked?'1 · 已驻车':'0 · 未确认','bits',[parked]],
       ['IJ',0,'偏差 · mm',samples.join(' / '),'bars',samples],
       ['JK',1,'保留样本',kept.join(' / '),'bars',kept],
       ['JK',1,'偏差均值',error+' mm','meter',[Math.min(1,error/8)]],
       ['GK',1,'工位互锁',parked?error+(pass?' ≤ ':' ＞ ')+tol+' mm':'驻车无效','bits',[parked,+(error<=tol)],!pass],
       ['KL',2,'机械臂',pass?'夹取 → 装车':'禁止伸臂','grip',[0],!pass]
      ]};
  }
 },
 inspect:{
  name:'热阵列异常复核',controls:[['热区阈值',30,46,1,36,'°C'],['最少热像素',1,10,1,5,'点']],
  inputs:channels('热像素',[30,32,37,33,41,43,35,39,42,36],15,65,1,'°C'),
  presets:[['局部过热',[27,28,29,27,59,61,28,29,27,27]],['大面积过热',[52,54,56,55,57,52,54,53,56,51]],['热阵列断开',null,'热数据缺失']],
  run([limit,min],roi,fault){
    const hot=roi.map(v=>Number(v>=limit)),count=hot.reduce((s,v)=>s+v,0),alarm=!fault&&count>=min;
    return {metrics:[count,+alarm],result:fault?'断线 → 停止采样':count+' 个热点 → '+(alarm?'回收复核':'保持采样'),rule:'示例区域取 10 个像素。达标数量足够时回收滑台，断线时保持驻车并报告缺测。',
      pose:(r,m)=>[1,alarm?1-m:1,.7+.29*m],roi,
      rows:[
       ['LK',0,'热区 · °C',Math.min(...roi)+' 至 '+Math.max(...roi),'pixels',roi],
       ['KH',1,'阈值分割',count+' / 10 点','mask',hot],
       ['BF',1,'复核判定',count+(alarm?' ≥ ':' ＜ ')+min+' 点','meter',[count/10]],
       ['GF',2,'滑台控制',alarm?'回收观察头':'保持观察位','meter',[alarm?0:1]]
      ]};
  }
 },
 patrol:{
  name:'定位观测筛选',controls:[['残差门限',1,8,.5,2,'m'],['观测权重',.1,.9,.1,.4,'']],
  inputs:[['卫星 X',0,10,.1,6,'m'],['卫星 Y',0,10,.1,8,'m'],['地图 X',0,10,.1,3,'m'],['地图 Y',0,10,.1,4,'m']],
  presets:[['轻微漂移',[4,4.5,3,4]],['卫星跳变',[9,10,3,4]],['双源失效',null,'无有效定位']],
  run([gate,w],[x,y,a,b],fault){
    const d=Math.hypot(x-a,y-b),accept=d<=gate+1e-9,offset=accept?d*w:0,v=fault||offset>1.5+1e-9?0:.2;
    return {metrics:[round(offset),v],result:fault?'定位失效 → 停车':'校正 '+round(offset)+' m → '+v+' m/s',rule:'仅接纳门限内观测。加权校正超过 1.5 m 或无有效定位时停车；单次跳变沿用有效地图基线。',
      pose:(r,m)=>[0,v?m:0,.4+.59*m],rejected:!accept,
      rows:[
       ['BC',0,'地图预测','('+a+', '+b+') m','axes',[a*10,b*10]],
       ['DC',0,'GNSS 观测','('+x+', '+y+') m','axes',[x*10,y*10],!accept],
       ['CG',1,'残差检查',round(d)+(accept?' ≤ ':' ＞ ')+gate+' m','residual',[d,gate,x-a,y-b]],
       ['CG',1,'加权校正',accept?'校正 '+round(offset)+' m':'沿用基线','meter',[Math.min(1,offset/8)]],
       ['GE',2,v?'巡航指令':'停车复核',v+' m/s','meter',[v/.2]]
      ]};
  }
 }
};

// Missing or invalid observations bypass numeric processing, regardless of slider values.
const failures={
 arm:['AB','BF','GK','KJ','撤销点动','保持夹持'],
 guide:['KH','HG','HG','GJ','停车指令','0 m/s'],
 hospital:['EF','FG','GH','HK','禁止开舱','保持锁定'],
 stock:['IJ','JK','GK','KL','禁止伸臂','等待重定位'],
 inspect:['LK','KH','BF','GF','保持驻车','停止采样'],
 patrol:['DC','CG','CG','GE','停车指令','0 m/s']
};
function buildTrial(id,values,samples,fault=''){
  const config=experiments[id],trial=config.run(values,samples,fault);
  if(fault){
    const [input,check,permit,action,title,value]=failures[id];
    const stop=id==='guide'||id==='patrol';
    trial.metrics=[null,0];
    trial.rows=[
      [input,0,'异常输入',fault,id==='guide'?'cross':'bits',[0],true],
      [check,1,'有效性检查','数据无效','bits',[0]],
      [permit,1,'动作许可','禁止继续','bits',[0],true],
      [action,2,title,value,stop?'meter':'signal',[0],!stop]
    ];
    trial.rule=fault+'。无效输入不参与数值计算，调整算法阈值不能解除该故障。';
  }
  trial.action=trial.rows.length-1;
  const state=[null,null,null];
  trial.sequence=trial.rows.map(([key,lane,title,value,plot,data,blocked=false],index)=>{
    const kind=blocked?'X':['D','M','C'][lane];
    state[lane]={index,lane,title,value,plot,data,kind};
    return {key,stage:lane,value:title+' · '+value,blocked,snapshot:state.slice()};
  });
  return trial;
}
