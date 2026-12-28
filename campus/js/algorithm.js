// One event per message, in traces.js order. Inputs can be sensor samples,
// user actions or transaction records. Feedback never implies a second command.
function algorithmEvents(){
  const event=(lane,kind)=>(title,value,plot='signal',data=[])=>({lane,kind,title,value,plot,data});
  const I=event(0,'D'),M=event(1,'M'),O=event(2,'C'),F=event(2,'F'),X=event(2,'X');
  const depth=[598,600,604],z=[...depth].sort((a,b)=>a-b)[1];
  const dx=100*z/600,goal=dx*.3;
  const pressure=(45+135)/270*6;
  const residual=Math.hypot(6-3,8-4);
  const lock=(a,b,c)=>M('门车互锁',a+' ∧ '+b+' ∧ '+c+' = '+(a&&b&&c),'bits',[a,b,c]);
  const parked=()=>I('底盘轮速','0.00 m/s','wave',[7,5,2,0,0]);
  const dock=()=>M('驻车确认','零速 ∧ 驻车','bits',[1,1]);
  const cloud=(a,b)=>I('相机系中心','('+a+', '+b+') mm','cloud',[a,b]);
  const transform=(a,b)=>M('基座坐标','('+ (a+100)+', '+(b+20)+') mm','axes',[a+100,b+20]);
  const grip=()=>M('工位互锁','定位 · 驻车 · 许可','bits',[1,1,1]);
  const load=()=>O('机械臂','夹取 → 装车','grip');
  const loaded=()=>F('夹爪回读','已松夹','grip',[1]);
  const clear=()=>F('回撤到位','托盘有物','bits',[1,1]);
  const unload=()=>O('机械臂','卸至拣选格','grip');
  const checkBox=code=>I('独立复扫',code+' · 拣选格','code');
  const count=(a,b,c)=>F('库存回读',a+' + '+b+' + '+c+' = '+(a+b+c),'boxes',[a,b,c]);
  return {
    arm:[
      [I('RGB-D 帧','彩色 + 深度','depth',depth),M('对齐与检测','21 个关键点','hand'),M('手势稳定','一指 · 0.5 s','wave',[1,1,1,1,1]),I('实体使能','低 → 高','wave',[0,0,1,1]),M('平移许可','单手 ∧ 使能','bits',[1,1]),O('锁存原点','记录 p₀、x₀','axes',[0,0]),F('Qt 回显','Δp = 0 mm','meter',[0])],
      [I('深度 · mm',depth.join(' / '),'depth',depth),M('中位深度','Z = '+z+' mm','bars',depth),M('三维反投影','Δx = '+dx+' mm','axes',[100,0]),M('One Euro','原始 / 滤波 · mm','filter',[0,35,75,99,102,98,100,100,100]),M('映射 · mm','100 × 0.3 = '+goal,'meter',[.3]),M('规划检查','无碰撞 · 有余量','bits',[1,1]),M('串口放行','使能 ∧ 已完成','bits',[1,1]),O('受限点动','目标 +'+goal+' mm','meter',[.3]),F('六轴回读','读取关节角','bars',[42,63,24,48,16,32]),F('完成确认','允许下一步','bits',[1,1]),F('Qt 刷新','关节角 · 开度')],
      [I('深度缺失','无有效样本','depth',[0,0,0]),M('深度检查','有效数 = 0','bits',[0,0,0]),M('跟踪状态','单手有效 = 0','bits',[0]),M('目标队列','清空旧位姿','bits',[0,0]),X('运动许可','拒绝点动'),X('串口阻断','保持夹持','grip')],
      [I('新深度帧','时间戳递增','depth',depth),M('帧对齐','深度恢复','bits',[1,1]),M('单手检测','跟踪有效','hand'),I('实体使能','未重新按下','wave',[0,0,0,0]),M('启动判定','1 ∧ 0 = 0','bits',[1,0]),X('原点锁存','禁止复用'),X('等待使能','禁止续动')]
    ],
    guide:[
      [I('麦克风','PCM 振幅','audio'),M('语音转写','机器人展台','wave',[1,3,5,3,4,2]),M('展台检索','A / B 同名','fork'),M('路线预览','等待选择','fork'),X('目标未定','未确认 POI'),X('导航阻断','不发车')],
      [I('触屏选点','展台 A','code'),I('后视深度','1.6 m','depth',[1590,1600,1610]),M('目标校验','A · 访客就绪','bits',[1,1]),I('激光 · m','2.1 / 1.5 / 2.4','scan',[2.1,1.5,2.4]),I('轮速与 IMU','0 m/s · 0 rad/s','wave',[0,0,0,0]),M('AMCL 定位','地图位姿','pose'),[I('前视图像','通道内有人','pedestrian'),M('人群代价','绕开占用区','route')],O('底盘前进','v = 0.25 m/s','meter',[.5]),F('轮速回读','0.24 m/s','wave',[0,.1,.2,.24])],
      [[I('两人深度','1.5 / 1.6 m','cross'),M('轨迹关联','身份不确定','cross')],O('暂停导航','保留目标 A'),X('速度阻断','禁止前进'),F('暂停提示','等待原访客')],
      [I('后视跟踪','访客重新确认','depth',[1580,1610,1620]),M('任务恢复','目标 A','route'),O('底盘前进','v = 0.20 m/s','meter',[.4]),F('到站回读','v = 0 m/s','meter',[0]),I('展牌图像','现场码 B','code'),M('OCR 核验','B ≠ A','bits',[1,0]),X('TTS 阻断','禁止播报'),F('界面提示','请复核展牌')],
      [I('复拍展牌','现场码 A','code'),M('展牌核验','A = A · 在场','bits',[1,1]),O('TTS 播放','展品 A · 字幕','audio'),I('访客按键','确认结束','wave',[0,1,0]),F('完成回执','导览结束')]
    ],
    hospital:[
      [I('扫码枪','包裹 X01','code'),M('发货核验','账号与包裹匹配','bits',[1,1]),O('复锁请求','关门 → 上锁','door',[0]),O('滑门驱动','执行复锁','door',[0]),I('占用 / 门 / 锁','1 / 1 / 1','bits',[1,1,1]),lock(1,1,1),O('发车许可','允许导航'),I('激光 · m','1.4 / 3.2 / 1.2','scan',[1.4,3.2,1.2]),M('病区定位','AMCL 位姿','pose'),O('速度指令','v = 0.20 m/s','meter',[.4])],
      [parked(),dock(),M('目标地址','A 区 08','code'),I('墙面地点码','B 区 08','code'),M('复合地址','08 相同 · 区不同','bits',[1,0]),X('拒绝开舱','授权 = 0'),X('门锁阻断','保持锁定','door',[0])],
      [[I('交接任务','护士站','code'),M('目标校验','交接点允许','bits',[1])],O('底盘行驶','驶向护士站','route'),parked(),dock(),I('扫码输入','地点码 + 动态码','code'),M('联合授权','驻车 · 地点 · 身份','bits',[1,1,1]),O('开舱许可','仅本单有效'),O('电锁与滑门','解锁 → 开门','door',[1]),I('门磁 / 锁舌','0 / 0','bits',[0,0]),F('开舱回读','已开 · 待取件','door',[1])],
      [I('占用对射','1 → 0','wave',[1,1,0,0]),M('空舱判定','占用 = 0','bits',[0]),O('复锁请求','取件完成'),O('滑门驱动','关门 → 上锁','door',[0]),I('门磁 / 锁舌','1 / 1','bits',[1,1]),M('签收条件','空舱 ∧ 复锁','bits',[1,1]),M('SQLite 事务','签收 + 待传','record'),O('发送 H01','等待回执','record'),X('回执超时','本地保留 H01')],
      [I('待传记录','H01 重发','record'),M('唯一键查询','H01 已存在','record'),X('阻断重开','仅清除待传')]
    ],
    stock:[
      [I('货格图像','箱体与标签','boxes',[6,0,2]),M('检测与扫码','拣选位 2 盒','code'),M('需求计算','4 − 2 = 2','bars',[4,2,2]),O('预留任务','锁定 2 盒','record')],
      [I('接驳任务','首盒 · 装车','record'),parked(),dock(),cloud(42,18),transform(42,18),grip(),load(),loaded(),clear(),O('解除驻车','允许转运'),O('底盘绕行','5 + 1 + 2 = 8','boxes',[5,1,2])],
      [parked(),dock(),cloud(44,16),transform(44,16),grip(),unload(),loaded(),F('回撤完成','等待复扫'),O('复扫请求','核对箱码与货格'),checkBox('B01'),M('事务提交','E01 · 单盒入账','record'),count(5,0,3)],
      [I('丢失回执','查询 E01','record'),M('原事件查询','E01 已提交','record'),X('许可拦截','不再签发'),X('抓取阻断','不重复扣账')],
      [parked(),dock(),cloud(43,17),transform(43,17),grip(),load(),loaded(),clear(),O('转运许可','解除驻车'),O('底盘绕行','4 + 1 + 3 = 8','boxes',[4,1,3]),parked(),dock(),cloud(41,19),transform(41,19),grip(),unload(),loaded(),F('回撤完成','等待核对'),O('复扫请求','第二盒'),checkBox('B02'),M('事务提交','E02 · 释放预留','record'),count(4,0,4)]
    ],
    inspect:[
      [I('工位配置','面板 04','code'),M('行为树','请求驻车','bits',[1]),parked(),I('运营端心跳','连续有效','wave',[0,1,0,1,0,1]),O('伸出许可','允许采样')],
      [parked(),O('滑台驱动','伸至观察位','meter',[1]),I('收回限位','未触发','bits',[0]),[I('面板图像','斜视表盘','dial',[45,1]),M('透视校正','拟合指针','dial',[45])],M('角度插值','45° → '+pressure+' bar','dial',[45]),I('热阵列 · °C','24 / 28 / 35','thermal'),M('矩阵采集','32 × 24 = 768','thermal'),M('运动互锁','收回条件 = 0','bits',[0]),X('底盘阻断','禁止行驶')],
      [O('滑台驱动','请求回收','meter',[0]),I('回零 / 限位','1 / 0','bits',[1,0]),M('一致性检查','1 ∧ 0 = 0','bits',[1,0]),M('行为树','进入故障分支','bits',[0]),X('行驶许可','锁定为 0'),M('事件索引','−10 s 至 +15 s','record'),F('故障上报','保持驻车')],
      [I('回零 / 限位','1 / 1','bits',[1,1]),M('交叉检查','1 ∧ 1 = 1','bits',[1,1]),M('人工确认','尚未重新授权','bits',[1,0]),M('复测归档','记录限位状态','record'),F('事件同步','等待确认'),X('启动阻断','禁止自动恢复')]
    ],
    patrol:[
      [I('激光 · m','3.1 / 2.2 / 3.6','scan',[3.1,2.2,3.6]),I('轮速与角速率','0.2 m/s · 0 rad/s','wave',[0,.1,.18,.2]),M('EKF 预测','局部里程计','pose'),M('AMCL 匹配','地图位姿','pose'),I('GNSS 局部坐标','(3.1, 4.2) m','axes',[31,42]),I('视觉标记','AprilTag','code'),M('全局校正','map → odom','pose'),O('巡航速度','v = 0.20 m/s','meter',[.4]),I('探头采样','23.6°C · 58%','bars',[23.6,58]),M('质量核验','时间有效 · 正常','bits',[1,1]),M('事件绑定','观察点 + 方向','pose'),O('MQTT 上报','环境事件','record'),O('视频传输','GStreamer','signal')],
      [I('轮速与 IMU','0.2 m/s · 0 rad/s','wave',[.2,.2,.2,.2]),M('EKF 预测','更新里程计','pose'),M('地图预测','(3, 4) m','axes',[30,40]),[I('GNSS 观测','(6, 8) m','axes',[60,80]),M('残差与门限',residual+' m ＞ 2 m','residual',[residual,2]),X('拒绝观测','不更新位置')],I('视觉标记','核对地图基线','code'),O('发布位姿','排除 GNSS 跳变','pose')],
      [I('相机输入','路障截图','code'),M('写入 SQLite','P01 · 观察点','record'),X('视频中断','链路失效'),X('MQTT 超时','待传 P01'),M('车端心跳','业务链路 = 0','bits',[0]),O('停车指令','v = 0 m/s','meter',[0]),F('轮速回读','已停稳','wave',[.2,.1,0,0])],
      [I('缓存记录','P01 · 质量码','record'),O('MQTT 补传','沿用 P01','record'),M('服务端去重','仅一次入账','record'),F('视频恢复','仍需确认放行')]
    ]
  };
}

// Build immutable snapshots once so backwards scrubbing never leaks future values.
const pipelines=Object.fromEntries(Object.entries(algorithmEvents()).map(([id,steps])=>[id,steps.map((events,i)=>{
  const groups=traces[id][i],length=groups.reduce((total,g)=>total+g.length-1,0);
  if(length!==events.length)throw Error(id+' step '+i+' has mismatched algorithm events');
  let state=[null,null,null];
  return events.map((event,index)=>{
    state=state.slice();
    for(const item of [event].flat()){
      const prior=state[item.lane];
      const command=item.kind==='F'?(prior?.kind==='F'?prior.command:prior):null;
      state[item.lane]={...item,index,command};
    }
    return state;
  });
})]));

// One Euro example with regular 30 Hz sampling. All distances are in mm.
function smoothPalm(samples){
  const hz=30,alpha=fc=>1/(1+hz/(2*Math.PI*fc));
  let speed=0,y=samples[0];
  return samples.map((v,k)=>{
    if(k===0)return y;
    speed+=alpha(1)*((v-samples[k-1])*hz-speed);
    y+=alpha(1.2+.035*Math.abs(speed))*(v-y);
    return y;
  });
}

function createAlgorithm(canvas,id){
  const g=canvas.getContext('2d'),root=canvas.parentElement;
  const cells=[...root.querySelectorAll('button')];
  const colors={D:'#7ddaff',M:'#d6bbff',C:'#d2fa8b',F:'#6eedc4',X:'#ff9288'};
  const labels=['原始输入','算法处理','指令与反馈'];
  let previous=null;
  const clamp=x=>Math.min(1,Math.max(0,x));
  function line(x,y,u,v,color,width=3){
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=width;g.strokeStyle=color;g.stroke();
  }
  function circle(x,y,r,color,solid=true){
    g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.lineWidth=2;g.fillStyle=g.strokeStyle=color;
    solid?g.fill():g.stroke();
  }
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  const grid='#435876',dim='#8393ad';
  function plot(item,t){
    if(!item){for(let j=0;j<3;j++)circle(79+j*21,45,4,grid);return}
    const c=colors[item.kind],d=item.data;
    const x=20+160*t;
    const sweep=()=>line(x,8,x,82,'#e3f2ff88',2);
    function curve(data,color,scale=1){
      const y=v=>73-v*scale;
      for(let j=1;j<data.length;j++){
        const a=20+(j-1)*160/(data.length-1),b=20+j*160/(data.length-1);
        if(x<=a)break;
        line(a,y(data[j-1]),Math.min(b,x),y(data[j-1]+(data[j]-data[j-1])*clamp((x-a)/(b-a))),color,3);
      }
    }
    switch(item.plot){
      case 'depth':
        for(let j=0;j<9;j++)for(let k=0;k<4;k++){
          const v=d[Math.floor(j/3)],v0=d[1];
          rect(20+j*18,9+k*19,16,17,!v||j>=9*t?grid:'hsl('+(197+(v-v0)*.6)+' 78% '+(43+((j*7+k*3)%13)*2)+'%)');
        }
        sweep();break;
      case 'wave':case 'filter':
        for(let j=0;j<4;j++)line(20,13+j*20,180,13+j*20,grid,1);
        curve(d,c,60/Math.max(.01,...d));
        if(item.plot==='filter')curve(smoothPalm(d),colors.C,60/Math.max(...d));
        sweep();break;
      case 'audio':
        for(let j=0;j<34;j++){
          const h=3+Math.abs(Math.sin(j*2.4)*Math.sin(j/5))*35;
          line(18+j*5,45-h,18+j*5,45+h,j<34*t?c:grid,3);
        }break;
      case 'scan':
        for(let j=0;j<3;j++){
          const a=(j-1)*.92,r=d[j]*66/Math.max(...d);
          const u=100+Math.sin(a)*r,v=80-Math.cos(a)*r;
          line(100,80,u,v,grid);if(t*3>j){line(100,80,u,v,c);circle(u,v,5,c)}
        }circle(100,80,5,'white');break;
      case 'bars':
        d.forEach((v,j)=>{const w=144/d.length,h=v*65/Math.max(.001,...d)*t;rect(28+w*j,78-h,w-5,h,c)});
        break;
      case 'bits':
        d.forEach((b,j)=>{
          const u=100+(j-(d.length-1)/2)*53,color=t*d.length>j?(b?colors.C:colors.X):dim;
          circle(u,45,19,color,false);g.fillStyle=color;g.font='bold 25px Consolas';g.textAlign='center';g.fillText(t*d.length>j?b:'·',u,53);
        });break;
      case 'meter':
        line(20,45,180,45,grid,10);line(20,45,20+160*d[0]*t,45,c,10);
        for(let j=0;j<=10;j++)line(20+j*16,60,20+j*16,66,dim,1.5);
        circle(20+160*d[0]*t,45,8,c);break;
      case 'hand':
        for(let j=0;j<5;j++){
          const u=40+j*30,v=[42,17,8,17,31][j];
          line(100,83,u,55,c);
          for(let k=0;k<4;k++){const y=55+(v-55)*k/3;if(j*4+k<t*20){line(u,55,u,y,c,2);circle(u,y,4,colors.C)}}
        }circle(100,83,5,c);break;
      case 'axes':case 'pose':case 'residual':{
        const test=item.plot==='residual';
        const a=test?90:30,b=test?45:74;
        line(15,b,185,b,grid);line(a,6,a,85,grid);
        const unit=test?Math.min(12,39/Math.max(d[0],d[1])):1;
        const dx=test?(d[2]??3)*unit:(d[0]??85),dy=test?(d[3]??4)*unit:(d[1]??56)*.73;
        if(test)circle(a,b,d[1]*unit,colors.D,false);
        const color=test?(d[0]>d[1]?colors.X:colors.C):c;
        line(a,b,a+dx*t,b-dy*t,color,4);circle(a,b,5,colors.D);circle(a+dx*t,b-dy*t,6,color);
        break;
      }
      case 'cloud':
        {
          const cx=100+(d[0]-42)*6,cy=45-(d[1]-18)*6;
          for(let j=0;j<66*t;j++)circle(cx-56+(j*47)%113,cy-26+(j*31)%53,2.3,c);
          line(cx,cy-24,cx,cy+24,colors.C);line(cx-24,cy,cx+24,cy,colors.C);
        }break;
      case 'pixels':case 'mask':
        d.forEach((v,j)=>rect(18+(j%5)*34,12+Math.floor(j/5)*34,30,30,j>=10*t?grid:
          item.plot==='mask'?(v?'#ffad65':grid):'hsl('+Math.max(0,Math.min(240,Math.round((48-v)*10)))+' 88% 60%)'));
        break;
      case 'thermal':
        for(let j=0;j<32;j++)for(let k=0;k<24;k++){
          const r=Math.hypot((j-19)*.8,k-10);
          rect(36+j*4,9+k*3,4,3,j>=32*t?grid:'hsl('+Math.min(240,12+r*15)+' 85% 59%)');
        }break;
      case 'dial':{
        if(d[1]){
          g.translate(100,49);g.transform(1.25,-.17,.28,.73,0,0);g.translate(-100,-49);
          circle(100,49,45,dim,false);
        }else{
          line(100,49,100,8,grid,2);
          g.beginPath();g.arc(100,49,22,-Math.PI/2,-Math.PI/4);g.strokeStyle=colors.C;g.stroke();
        }
        const point=(a,r)=>[100+Math.sin(a)*r,49-Math.cos(a)*r];
        for(let j=0;j<=24;j++){
          const a=(j/24-.5)*1.5*Math.PI;line(...point(a,j%4?34:28),...point(a,41),j>19?colors.X:dim,2);
        }
        line(100,49,...point(d[0]*Math.PI/180,32*t),c,4);circle(100,49,5,c);break;
      }
      case 'pedestrian':
        for(const u of [60,132]){
          circle(u,24,9,c);line(u,36,u,56,c,9);
          for(const s of [-1,1]){line(u,36,u+s*12,47,c,4);line(u,56,u+s*9,73,c,4)}
          g.lineWidth=2;g.strokeStyle=colors.C;g.strokeRect(u-22,10,44,t*69);
        }break;
      case 'code':
        for(let j=0;j<33;j++)rect(20+j*5,15,1+((j*7)%4),59,c);
        line(15,12+65*t,185,12+65*t,colors.C,4);break;
      case 'fork':case 'route':case 'cross':{
        const cross=item.plot==='cross';
        if(cross){line(25,20,175,70,grid);line(25,70,175,20,grid);circle(25+t*150,20+50*t,8,c);circle(25+t*150,70-50*t,8,colors.X)}
        else{
          line(22,62,95,20,c);line(95,20,177,20,c);circle(177,20,6,c);
          if(item.plot==='fork'){line(22,62,177,70,c);circle(177,70,6,c)}
          else circle(104,60,14,colors.X,false);
          circle(22+155*t,62-42*clamp(t*2.12),7,'white');
        }break;
      }
      case 'record':
        for(let j=0;j<3;j++){rect(31,12+j*25,138,17,grid);rect(31,12+j*25,138*clamp(t*3-j),17,c)}
        break;
      case 'boxes':
        d.forEach((count,j)=>{for(let k=0;k<count;k++)rect(12+j*63+k%3*17,54-Math.floor(k/3)*19,15,16,[colors.D,colors.M,colors.C][j])});
        sweep();break;
      case 'grip':case 'door':{
        const door=item.plot==='door',a=d[0]?t:1-t;
        for(const s of [-1,1]){const u=100+s*((door?26:22)+a*31);
          if(door)rect(u-24,12,48,66,c);
          else {line(u,13,u,67,c,7);line(u,67,u-10*s,67,c,6)}
        }if(!door)rect(85,39,30,29,colors.D);break;
      }
      default:
        line(20,45,180,45,grid,4);circle(20,45,6,c);circle(180,45,6,c,false);
        circle(20+(item.kind==='X'?65:160)*t,45,7,c);
    }
    if(item.kind==='X'||item.command?.kind==='X'){
      circle(100,45,22,'#192235');
      line(88,31,112,59,colors.X,6);line(88,59,112,31,colors.X,6);
    }
  }
  return function update(step,message){
    const state=message.snapshot||pipelines[id][step][message.index];
    if(previous!==state){
      cells.forEach((cell,j)=>{
        const e=state[j];
        cell.style.setProperty('--accent',e?colors[e.command?.kind==='X'?'X':e.kind]:dim);
        cell.classList.toggle('current',e?.index===message.index);
        const cmd=e?.command;
        cell.querySelector('small').textContent=cmd?cmd.title+' → 回读':labels[j];
        cell.querySelector('b').textContent=e?.title||['等待采样','等待处理','尚未下发'][j];
        cell.title=cmd?cmd.title+' · '+cmd.value+' → '+e.title+' · '+e.value:'定位'+labels[j]+'消息';
        cell.classList.toggle('denied',cmd?.kind==='X');
        cell.querySelector('span').textContent=e?.value||'—';
        cell.setAttribute('aria-label',labels[j]+'，'+(cmd?cell.title:e?e.title+'，'+e.value:'等待数据'));
      });
      previous=state;
    }
    g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,600,90);
    state.forEach((e,j)=>{
      g.save();g.translate(j*200,0);
      plot(e,e?.index===message.index?clamp(message.ratio*1.6+.12):1);
      g.restore();
    });
  };
}
