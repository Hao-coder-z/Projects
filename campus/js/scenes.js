/* Offline SVG scene builders. Progress is local to the current step. */
const demos={
 arm:{route:[[0,1],[2,3],[0,3],[0,1]],links:['关键点','使能','位姿'],note:['记录掌心与工具的初始位置','掌心右移 100 mm，目标右移 30 mm','跟踪中断，撤销运动目标','画面恢复，等待重新使能']},
 guide:{route:[[0],[1],[2],[3],[3]],links:['目的地','路线','到站'],note:['同名展台需要访客确认','机器人领路，后向相机跟踪访客','行人交叉，目标丢失后停车','展牌与任务不符，暂停讲解','展牌核对通过，访客确认完成']},
 hospital:{route:[[1],[0],[2],[3],[3]],links:['交接点','驻车','签收'],note:['门锁到位后出发','房号相同，病区不符，拒绝开舱','地点和接收人验证通过','签收已写入本地，回执丢失','按交接编号去重，只补传一次']},
 stock:{route:[[0],[1,2],[1,2,3],[3],[1,2,3]],links:['箱码','位姿','复扫'],note:['预留两盒，库存总数为八盒','装车后离开接驳位，再绕行回站','重新定位托盘，卸货后独立复扫','查询旧事件，避免重复抓取','第二盒完成转运，库存总数不变']},
 inspect:{route:[[0],[1,2],[0,3],[3]],links:['姿态','采样','记录'],note:['驻车确认，允许伸出观察头','读取表盘并采集热区温度','已显示回零，限位却未触发','复核限位后仍需重新确认许可']},
 patrol:{route:[[0,1,2],[1],[2,3],[3]],links:['地图','位置','事件'],note:['在六个观察点间巡航采样','卫星位置突然偏移，拒绝异常观测','网络中断，停车并缓存现场事件','恢复联网，按原事件编号补传']}
};

// Layered side views. World coordinates are illustrative, not calibration data.
const simulation=(()=>{
  let g,time;
  const pi=Math.PI, tau=2*pi, ink='#182638',steel='#55697b',snow='#f5faff',mint='#56efc8',gold='#ffb749',red='#ff665a',blue='#3379ed';
  const mix=(a,b,t)=>a+(b-a)*t;
  function ease(v,a=0,b=1){let t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
  function tween(v,keys){
    for(let i=1;i<keys.length;i++){
      const [a,x]=keys[i-1],[b,y]=keys[i];
      if(v<=b)return mix(x,y,ease(v,a,b));
    }
    return keys.at(-1)[1];
  }
  function group(x,y,draw,angle=0,scale=1){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,scale);draw();g.restore();
  }
  function grad(y,h,...colors){
    const f=g.createLinearGradient(0,y,0,y+h);
    colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));return f;
  }
  function fill(c){g.fillStyle=c;g.fill()}
  function rect(x,y,w,h,c,r=0){
    g.beginPath();g.roundRect(x,y,w,h,r);fill(c);
  }
  function oval(x,y,w,h,c){
    g.beginPath();g.ellipse(x,y,w,h,0,0,tau);fill(c);
  }
  function dot(x,y,r,c){oval(x,y,r,r,c)}
  function line(x,y,u,v,c,w=1){
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  function poly(points,c){
    g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath();fill(c);
  }
  function text(s,x,y,size=14,color=snow,align='center'){
    g.font='bold '+size+'px "Microsoft YaHei",sans-serif';g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';g.fillText(s,x,y);
  }
  function metal(x,y,w,h,r=3){
    rect(x,y,w,h,grad(y,h,'#fff','#dce7ee','#8294a9'),r);
    line(x+r,y+h-1,x+w-r,y+h-1,'#455367',1.5);
  }
  function led(x,y,c,r=3){g.save();g.shadowColor=c;g.shadowBlur=13;dot(x,y,r,c);g.restore()}
  let trialSignal;
  function badge(s,x,y,c=mint){
    if(trialSignal?.trialLabel&&s!=='32 × 24'){
      s=trialSignal.trialLabel;
      x=Math.max(144,Math.min(456,x));
      c=trialSignal.type==='X'?red:mint;
    }
    const w=[...s].reduce((n,ch)=>n+(ch.charCodeAt(0)>255?15:9),24);
    rect(x-w/2,y-13,w,26,'#102032e8',6);text(s,x,y,14,c);
  }
  function target(x,y,w,h,c=mint){
    for(const a of [0,1])for(const b of [0,1]){
      const u=x+a*w,v=y+b*h;
      line(u,v,u+(1-2*a)*10,v,c,2.5);line(u,v,u,v+(1-2*b)*10,c,2.5);
    }
  }
  function scanner(x,y,tx,ty,r,c){
    poly([[x,y],[tx,ty-r],[tx,ty+r]],c+'32');
    const v=ty+r*Math.sin(time*12);
    line(x,y,tx,v,c+'ba',1.4);led(tx,v,c,2.5);
  }
  function lens(x,y,r=7){
    dot(x,y,r+2,steel);dot(x,y,r,ink);dot(x,y,r*.61,'#205875');dot(x-1,y-1,r*.3,'#98eeff');
  }
  function wheel(x,y,travel){
    group(x,y,()=>{
      dot(0,0,22,'#111b25');dot(0,0,18,'#354054');
      for(let j=0;j<16;j++)group(0,0,()=>rect(-2,-22,4,5,'#26313e',1),j*pi/8);
      dot(0,0,14,'#91a3b2');dot(0,0,11,ink);
      for(let j=0;j<5;j++)group(0,0,()=>{rect(-2,-11,4,10,'#aab9c9');dot(0,-9,1.3,steel)},j*tau/5);
      dot(0,0,5,'#cad8e1');
    },travel/22);
  }
  function base(travel,accent=blue,stop=false){
    oval(0,-1,89,9,'#0a152841');oval(0,0,63,4,'#0a15285a');
    rect(-67,-42,134,30,ink,6);metal(-74,-53,148,25,6);
    rect(-74,-48,148,6,accent);rect(-78,-37,156,8,ink,4);
    for(let j=-3;j<=3;j++)rect(j*6,-26,3,10,steel,1);
    wheel(-44,-22,travel);wheel(44,-22,travel);
    rect(-62,-57,124,6,steel,2);rect(48,-67,22,11,ink,3);
    rect(49,-65,20,3,'#47758c');led(66,-62,stop?red:mint,2);
    rect(-63,-61,12,5,red,2);led(72,-43,stop?red:mint);
    text('R550',0,-36,9);
  }
  function floor(offset=0){
    rect(0,223,600,92,grad(223,92,'#a0b4c5','#dae3eb','#9dafbf'));
    for(let i=-2;i<10;i++){const x=i*91-offset%91;line(x,223,x+(x-300)*.42,315,'#758da666')}
    for(const y of [232,249,275,312])line(0,y,600,y,'#61799555');
    for(let x=15;x<600;x+=142)poly([[x,224],[x+52,224],[x+97,315],[x-5,315]],'#ffffff1a');
  }
  function hall(offset=0){
    rect(0,0,600,225,grad(0,218,'#839eb4','#dce7ef','#a8c0cd'));
    for(let x=-(offset%120);x<620;x+=120){
      rect(x,0,2,220,'#56778a33');rect(x+13,8,94,5,'#ffffffc4',2);
      poly([[x+16,13],[x+103,13],[x+133,185],[x-20,185]],'#ffffff12');
    }
    rect(0,210,600,14,'#617788');rect(0,209,600,3,'#effbff');floor(offset);
  }
  function plant(x,y){
    for(let j=-2;j<=2;j++)group(x,y,()=>{oval(0,-28,6,29,j%2?'#347f69':'#56a27d');line(0,0,0,-40,'#296550')},j*.42);
    metal(x-16,y-4,32,32,6);
  }
  function walker(x,y,dist,c,scale=1,walking=true,reach=null){
    const phase=dist/10,k=walking?1:0,step=Math.sin(phase)*k;
    group(x,y,()=>{
      oval(1,0,32,5,'#1b304333');
      const hip=-88-2*Math.abs(step);
      for(let s of [-1,1]){
        const a=s*step, footX=a*25+s*4,footY=-6-11*Math.max(0,s*Math.cos(phase))*k;
        const kneeX=footX*.53+3+Math.max(0,s*Math.cos(phase))*12*k;
        const fabric=s<0?'#273653':'#3f5373';
        line(0,hip,kneeX,-46,fabric,16);line(kneeX,-46,footX,footY-4,fabric,13);
        rect(footX-7,footY-4,22,9,ink,4);rect(footX-7,footY+2,22,3,snow,1);
      }
      group(0,hip,()=>{
        rect(-6,-67,13,18,'#cb8d68',4);rect(-17,-57,35,61,c,13);rect(-17,-14,35,15,c,3);
        rect(-22,-49,15,41,ink,6);line(-16,-46,-3,-53,ink,4);
        oval(3,-76,14,18,'#e7ac83');poly([[13,-80],[20,-74],[13,-73]],'#e7ac83');
        oval(-1,-86,16,10,'#292637');oval(-8,-79,7,13,'#292637');dot(12,-79,1.5,ink);
        dot(-2,-75,3,'#ce8f69');
        if(reach!==null){
          const wrist=34+reach*40;
          line(-6,-46,16,-14,c,13);line(16,-14,wrist,-21,'#d69773',10);dot(wrist,-21,6,'#edbc93');
          return;
        }
        const ex=-step*13-3;
        line(-6,-46,ex,-21,c,13);line(ex,-21,6-step*26,1,'#d69773',9);
        line(-6,-46,ex,-23,'#00000019',12);dot(6-step*26,2,5,'#edbc93');
      });
    },0,scale);
  }
  function kiosk(x,letter){
    rect(x-67,38,134,171,'#375374',4);rect(x-62,43,124,160,'#142e49',3);
    text('EXHIBIT  /  '+letter,x,60,15,'#9deafb');
    for(let j=0;j<3;j++)group(x,110,()=>{g.strokeStyle=['#5dcbef','#afa3ff',mint][j];g.lineWidth=2;g.beginPath();g.ellipse(0,0,42,15,0,0,tau);g.stroke()},j*pi/3);
    dot(x,110,7,amberColor);
    metal(x-53,165,106,61);rect(x-42,175,84,24,ink,3);text('展台 '+letter,x,187);
  }
  const amberColor='#ffce72';
  function guide(i,t,f){
    const d=i===0?0:i===1?180*t:i===2?180:i===3?180+234*t:414;
    const cam=d*.71,x=208+d-cam;
    hall(cam);
    kiosk(80-cam,'B');kiosk(766-cam,i===3&&t>.86?'B':'A');
    for(const a of [252,474]){metal(a-cam,25,32,198);plant(a+43-cam,203)}
    for(let a=125;a<600;a+=94)group(a-cam%94,290,()=>poly([[-16,-6],[0,-6],[12,0],[0,6],[-16,6],[-5,0]],'#3471a880'));
    const lost=i===2||!!trialSignal?.fault,walk=(i===1||i===3)&&t>0&&t<1;
    const px=x-137;
    walker(px,258,d,'#227e8f',.97,walk);
    scanner(x-44,170,px+20,171,49,lost?red:'#38bfa3');
    target(px-29,91,60,168,lost?red:mint);
    group(x,272,()=>{
      base(d,blue,lost);metal(-26,-140,50,83,10);rect(-30,-122,60,11,blue,3);
      metal(-44,-160,89,55,12);rect(-37,-154,75,41,ink,9);
      for(const a of [-12,16]){rect(a-4,-142,7,12,lost?gold:mint,3)}
      lens(-43,-104,5);lens(43,-138,4);
      if(i===4)for(let j=0;j<3;j++){g.strokeStyle='#147bb7';g.lineWidth=3;g.beginPath();g.arc(51,-134,12+8*j+3*Math.sin(f*22),-.65,.65);g.stroke()}
    });
    if(lost)group(470-408*ease(f),286,()=>{g.scale(-1,1);walker(0,0,408*f,'#ad623e',1.05,true)});
    if(i===3&&t>.9)target(427,166,89,39,red);
    badge(['展台 A / B ?','跟随中','目标丢失 · 等待','到站核验','展台 A · 讲解'][i],x,76,lost?red:mint);
  }
  function hospital(i,t,f){
    const d=i===0?0:i===1?240*t:i===2?240+260*ease(f,.1,.3):500;
    const cam=.68*d,x=159+d-cam;
    hall(cam);rect(0,119,600,89,'#88b9c0');rect(0,143,600,8,'#357b86');
    for(const [a,s] of [[105,'A 区  08'],[346,'B 区  08'],[694,'护士站']]){
      const u=a-cam;rect(u-66,50,132,174,'#466983',3);metal(u-60,56,120,167);
      rect(u-40,71,80,54,'#7297af',4);rect(u-36,75,72,46,'#c5e4f1',3);
      line(u,57,u,221,steel,2);rect(u+30,133,19,5,steel,2);
      rect(u-57,18,114,28,'#216876',5);text(s,u,32,16);
      rect(u+71,87,28,32,snow,2);
      for(let j=0;j<36;j++)if((j*j+3*j)%7<4)rect(u+73+j%6*4,91+Math.floor(j/6)*4,4,4,ink);
    }
    if(i>=2){
      group(845-cam,249,()=>{g.scale(-1,1);walker(0,0,0,'#388ca1',1,false,i===3?1-ease(f,0,.12):0)});
      if(i===2){
        rect(788-cam,127,33,25,ink,3);rect(791-cam,130,27,19,snow,1);
        for(let j=0;j<24;j++)if(j*j%7<4)rect(794-cam+j%6*4,132+Math.floor(j/6)*4,3,3,ink);
      }
      if(i===2&&f>.4&&f<.8)scanner(x+59,161,823-cam,155,13,mint);
    }
    const door=i===0?1-t:i===2?t:i===3?1-ease(f,.33,.45):0;
    group(x,274,()=>{
      base(d,'#128e95',i===1&&t===1);
      metal(-58,-156,115,99,9);rect(-50,-142,100,77,ink,5);
      const take=i===3?ease(f,0,.12):i===4?1:0;
      group(take*146,-take*48,()=>{rect(-25,-117,50,45,'#e5a956',4);rect(-5,-117,10,45,'#fbd59b');rect(-20,-103,40,18,snow);text('X01',0,-94,12,ink)});
      for(const s of [-1,1]){
        const w=49*(1-door);
        if(w>1)metal(s<0?-50:50-w,-141,w,75,2);
      }
      if(door<.15){rect(-18,-109,36,12,'#168e9a');rect(-6,-121,12,36,'#168e9a')}
      lens(55,-113,5);led(-42,-149,i===1?red:mint);
    });
    badge([door>0?'装载 X01':'锁舌到位','病区不符','扫码验权','取件 · 复锁','签收已同步'][i],x,87,i===1?red:mint);
  }
  function joint(x,y,r){
    dot(x,y,r+1,ink);dot(x,y,r,grad(y-r,r*2,'#f5f7fc','#8ca1b8'));
    dot(x,y,r*.75,'#245eaa');dot(x,y,r*.51,ink);dot(x,y,r*.33,'#7696b3');
    for(let k=0;k<6;k++)dot(x+r*.86*Math.cos(k*pi/3),y+r*.86*Math.sin(k*pi/3),1,steel);
  }
  function manipulator(bx,by,x,y,opening,L,R,sign,depth=0){
    // Solve the shoulder and elbow in the radial plane, then project to the side view.
    const wy=y-46,dx=x-bx,dy=wy-by,radius=Math.hypot(dx,depth),D=Math.hypot(radius,dy);
    const a=Math.atan2(dy,radius)+sign*Math.acos(Math.max(-1,Math.min(1,(D*D+L*L-R*R)/(2*D*L))));
    const ex=bx+L*Math.cos(a)*dx/radius,ey=by+L*Math.sin(a);
    function link(ax,ay,bx,by){
      const length=Math.hypot(bx-ax,by-ay);
      group(ax,ay,()=>{
        rect(0,-13,length,26,ink,9);metal(1,-11,length-2,22,8);
        rect(15,-5,length-30,9,blue,4);line(17,-4,length-17,-4,'#8bc1ff',2);
        rect(length-24,-10,6,20,steel,2);
      },Math.atan2(by-ay,bx-ax));
    }
    g.beginPath();g.moveTo(bx,by);g.quadraticCurveTo(ex,ey-45,x,wy);g.lineWidth=4;g.strokeStyle=ink;g.stroke();
    link(bx,by,ex,ey);link(ex,ey,x,wy);
    metal(x-12,wy,24,24);rect(x-19,y-28,38,10,ink,3);
    for(const s of [-1,1]){
      line(x+10*s,y-21,x+s*opening,y-12,steel,6);
      rect(x+s*opening-3,y-15,6,22,ink,2);rect(x+s*opening-2,y-11,4,13,'#8295a9',2);
    }
    joint(bx,by,22);joint(ex,ey,18);joint(x,wy,14);
  }
  function crate(x,y,n){
    group(x,y,()=>{
      rect(-16,-15,32,30,grad(-15,30,'#fed189','#d58b41'),2);
      rect(-3,-15,6,30,'#fae4b5');rect(-12,-6,24,15,snow,1);
      for(let j=0;j<9;j++)rect(-10+j*2.3,-4,j%2?1:1.7,6,ink);
      text('B0'+n,0,6,7,ink);
    });
  }

  function warehouse(i,t,f){
    hall(0);rect(0,0,600,224,'#2b435677');
    for(let j=0;j<8;j++){
      const a=j*84-25;
      rect(a,16,6,210,'#334c63');
      for(let r=0;r<3;r++){
        rect(a,72+r*58,84,6,'#d78b3e');
        for(let k=0;k<2;k++)if((j+k+r)%5)crate(a+22+k*36,57+r*58,2);
      }
    }
    rect(0,0,600,224,'#293f55dc');
    for(const a of [185,415]){metal(a-8,20,16,210);rect(a-4,24,6,196,steel)}
    metal(162,15,276,19);metal(225,202,118,39);metal(242,185,83,22);rect(247,183,72,8,blue);
    rect(214,33,40,18,ink,3);lens(224,43,5);lens(244,43,4);
    for(const a of [85,515]){
      for(const s of [-1,1]){rect(a+s*72-4,141,8,149,'#294b69');rect(a+s*72-7,284,14,6,steel)}
      for(const h of [192,248]){rect(a-76,h,152,10,'#ce7633');line(a-76,h,a+76,h,'#ffe891',2)}
      rect(a-61,257,122,23,ink,4);text(a===85?'备货位 A':'拣选位 B',a,269,13);
    }
    const phase=stockPhase(i,f);
    const second=i===4;
    const start=second?85:125,end=second?515:475;


    const ride=ease(phase,.40,.58);
    const car=300+33*Math.sin(ride*tau);


    const x=tween(phase,[[0,267],[.02,267],[.09,start],[.17,start],[.29,300],[.59,300],[.64,300],[.78,end],[.86,end],[.96,267]]);
    const y=tween(phase,[[0,113],[.09,119],[.14,177],[.17,177],[.21,118],[.27,118],[.34,193],[.36,193],[.4,122],[.57,122],[.61,193],[.64,193],[.69,118],[.76,118],[.83,177],[.86,177],[.94,113]]);
    const holding=phase>=.15&&phase<.35||phase>=.625&&phase<.85;
    const countA=(second?5:6)-(phase>=.15?1:0),countB=(second?3:2)+(phase>=.85?1:0);
    for(let j=0;j<countA;j++)crate(45+j%3*40,j<3?233:177,8-j);
    for(let j=0;j<countB;j++)crate(475+j%2*40,j<2?233:177,j+1);
    manipulator(282,181,x,y,holding?19:26,143,143,-1,110);
    group(car,274,()=>{
      base(car-300,blue,phase<.4||phase>.58);
      metal(-45,-67,90,11);rect(-45,-76,5,12,ink);rect(40,-76,5,12,ink);
      rect(-38,-63,20,18,snow);rect(-35,-61,14,14,ink);rect(-32,-58,6,6,snow);
    });
    if(phase>=.35&&phase<.625)crate(car,193,second?4:3);
    if(holding)crate(x,y,second?4:3);
    if(i===0){target(20,150,132,97);line(23,151+93*f,147,151+93*f,mint,2)}
    if(i===2&&phase<.57)scanner(234,48,car-31,215,12,mint);
    if(phase>.9)target(end-19,157,39,39,mint);
    badge(['箱码盘点','首盒转运','回站卸货','已提交 · 禁止重抓','第二盒补货'][i],300,296,i===3?gold:mint);
  }
  function lab(i,t,f){
    hall(0);rect(0,0,600,315,'#8fa7bb');
    for(let x=0;x<600;x+=28)for(let y=12;y<192;y+=26)dot(x,y,1.5,'#6a849c');
    rect(0,222,600,93,grad(222,93,'#edf3f6','#a8b6c6'));rect(0,274,600,12,steel);rect(0,286,600,29,'#435567');
    rect(12,16,223,247,ink,9);rect(19,23,209,210,'#19354b',4);
    for(let k=0;k<10;k++){line(19+k*22,23,19+k*22,233,'#31536a');line(19,23+k*22,228,23+k*22,'#31536a')}
    const v=i===0?0:i===1?t:1;
    const hx=79+v*82,hide=trialSignal?.fault?1:i===2?t:i===3?1-t:0;
    group(hx,151,()=>{
      const skin='#dfad89';
      rect(-21,21,41,60,skin,9);rect(-31,-31,61,79,skin,22);
      const fingers=[[-24,-80],[-9,-97],[7,-92],[23,-73]];
      for(const [a,b] of fingers){line(a*.84,-17,a,b,skin,13);line(a*.84,-17,a,b,'#eebd99',8)}
      line(-21,13,-47,-22,skin,17);line(-47,-22,-53,-42,skin,13);
      if(hide<.4){
        for(const [a,b] of [...fingers,[-53,-42]]){
          const x=a===-53?-27:a*.84,y=a===-53?6:-21;
          line(0,37,x,y,mint,1.6);line(x,y,a,b,mint,1.6);
          for(let j=0;j<4;j++){const u=mix(x,a,j/3),w=mix(y,b,j/3);dot(u,w,3.7,ink);dot(u,w,2.5,gold)}
        }
        dot(0,37,4,mint);
      }
    });
    if(hide){rect(229-hide*143,36,hide*143,188,'#34455bfa',4);if(hide>.6)text('跟踪中断',165,132,15,red)}
    rect(85,6,75,20,steel,6);rect(89,9,67,13,ink,5);lens(99,15,4);lens(149,15,4);led(117,15,mint,2);
    text('D435i   /   RGB-D',124,248,13);
    const progress=trialSignal?.trialReach??(i===1?ease(f,7/11,9/11):i>1?1:0);
    const x=450+progress*54;
    metal(262,218,110,36);rect(271,210,92,19,ink,6);metal(281,178,72,40);
    oval(485,258,81,10,'#3c557345');metal(404,248,163,12);rect(405,238,162,12,'#4883ae');
    rect(431,238,96,5,ink);rect(473,238,49,5,mint);
    const up=trialSignal?.trialReach!=null?1:i===0?0:i===1?ease(f,7/11,8/11):1;
    const y=222-32*up;
    rect(x-16,y-16,32,32,grad(y-16,32,'#ffc96d','#d26a21'),3);line(x-11,y-10,x+10,y-10,'#ffe2a1',2);
    manipulator(317,181,x,y,19,122,115,-1);
    line(450,270,504,270,ink,1.4);
    for(let j=0;j<=6;j++)line(450+j*9,264,450+j*9,272,ink,1.3);
    text('手掌  '+Math.round(v*100)+' mm',120,300,15,mint);
    text(i>=2?'保持夹持 · 等待使能':'目标增量  '+Math.round(v*30)+' mm',449,300,15,i>=2?gold:mint);
  }
  function factory(i,t,f){
    hall(0);rect(0,0,600,224,'#22334699');
    for(let j=0;j<3;j++){
      const y=31+j*20;
      line(0,y,600,y,ink,15);line(0,y,600,y,steel,12);line(0,y-3,600,y-3,'#98a8b7',3);
      for(const a of [55,259])metal(a,y-9,12,18);
    }
    metal(374,14,211,249,7);rect(381,22,197,234,'#344858',4);
    for(const x of [391,568])for(const y of [31,247])dot(x,y,3,'#a5b8c5');
    text('MOTOR  /  04',477,41,15);
    dot(442,109,50,ink);dot(442,109,46,'#bac6cd');dot(442,109,42,'#f7f3e8');
    for(let k=0;k<=24;k++){
      group(442,109,()=>line(0,-37,0,k%4===0?-28:-33,k>19?red:ink,1.6),(-.75+1.5*k/24)*pi);
    }
    line(442,109,461,88,'#d44239',3);dot(442,109,5,ink);text('bar',442,129,12,ink);
    for(let k=0;k<3;k++){dot(533,77+k*31,12,ink);led(533,77+k*31,k===1?mint:'#667787',8)}
    rect(400,168,157,66,ink,8);
    const thermal=i===1&&f>5/9&&!trialSignal?.fault;
    if(thermal){
      const colors=['#202462','#46358d','#714194','#c6436b','#f96d44','#ffac48','#ffdf65','#fffbb8'];
      for(let a=0;a<32;a++)for(let b=0;b<24;b++){
        const value=trialSignal?.roi?Math.max(0,Math.min(7,(trialSignal.roi[Math.floor(a*5/32)+(b>=12?5:0)]-20)/4)):7.9*Math.exp(-(((a-18)/10)**2+((b-11)/9)**2));
        rect(404+a*4.65,171+b*2.5,4.7,2.6,colors[Math.floor(value)]);
      }
    }else for(let j=0;j<12;j++)metal(407+j*12,174,8,54,2);
    for(let j=0;j<32;j++)poly([[j*20,293],[j*20+11,293],[j*20+2,305],[j*20-9,305]],'#a67b2b');
    const slide=i===0?0:i===1?t:i===2?1-t:0;
    const head=185+slide*145;
    group(138,277,()=>{
      base(0,'#df8b1d',i===2);
      metal(-57,-147,112,89,6);rect(-48,-140,95,47,ink,4);
      for(let j=0;j<7;j++)rect(-41,-134+j*5,80,2,steel);
      rect(-44,-86,75,20,'#eca642',2);text('INSPECT',-6,-75,12,ink);
      metal(-49,-178,102,29);rect(-51,-166,97,5,ink);
      led(-30,-187,i===2?red:mint,8);
    });
    metal(133,104,head-125,19);line(140,111,head,111,steel,4);
    rect(head-19,83,41,65,ink,7);lens(head+1,101,11);rect(head-12,119,27,20,'#9e6d37',3);lens(head+1,129,6);
    if(i===1&&t>.7){scanner(head+21,101,440,110,46,mint);target(391,60,101,99);scanner(head+20,129,461,204,29,gold)}
    badge(['驻车核验','滑台伸出','限位冲突','等待复核'][i],163,36,i===2?red:mint);
    if(thermal)badge('32 × 24',481,271,gold);
  }
  function tree(x,y,s){
    group(x,y,()=>{
      rect(-6,-106,12,106,'#684e42');line(0,-55,-19,-82,'#74584a',7);
      for(const [a,b,r,c] of [[0,-106,44,'#306c60'],[-27,-96,31,'#3d8465'],[26,-105,30,'#459568'],[-7,-126,33,'#66ae6c'],[-20,-132,21,'#89bf72']])dot(a,b,r,c);
    },0,s);
  }
  function campus(i,t,f){
    const d=i===0?370*t:370,cam=d*.72,x=152+d-cam;
    rect(0,0,600,315,grad(0,210,'#80ccea','#edf8fe'));
    for(let j=0;j<3;j++){
      const a=j*255-cam*.4;
      rect(a,63,238,130,'#c3d5de');rect(a,60,241,6,'#68849a');
      for(let n=0;n<8;n++)for(let k=0;k<4;k++)rect(a+7+n*29,73+k*28,20,20,'#84a8bf');
    }
    rect(0,178,600,137,'#8bb678');
    for(let j=0;j<7;j++)tree(j*146-28-cam,191,1+j%3*.14);
    rect(0,198,600,90,grad(198,90,'#868f96','#626f7b'));
    for(let a=-cam;a<610;a+=90)rect(a,260,52,4,'#e6e2cc');
    rect(0,198,600,6,'#dde2db');rect(0,284,600,8,'#dadfd6');
    for(let j=0;j<5;j++)oval(j*205-cam,206,92,19,'#2c535331');
    const cone=692-cam;
    rect(cone-27,250,54,8,ink,3);poly([[cone-20,250],[cone-4,198],[cone+4,198],[cone+20,250]],'#fc6e31');
    poly([[cone-13,228],[cone-9,217],[cone+9,217],[cone+13,228]],snow);
    if(i>0){target(cone-30,192,60,73,gold);text('路障',cone,181,14,snow)}
    group(x,267,()=>{
      base(d,'#339b8a',i>=2);
      metal(-47,-104,87,47,5);rect(-39,-95,72,17,ink,3);text('PATROL',-3,-86,11,mint);
      metal(-6,-148,12,47);rect(-19,-150,38,11,ink,3);metal(-20,-159,40,12,6);
      rect(10,-132,34,28,ink,4);lens(38,-118,9);
      for(let k=0;k<5;k++)metal(-52,-140+k*7,26,6);
      for(let j=0;j<3;j++){
        g.strokeStyle=i===1?red:mint;g.lineWidth=2;g.beginPath();g.arc(0,-155,13+j*9+3*Math.sin(f*20),-2.3,-.8);g.stroke();
      }
    });
    if(i>=2)scanner(x+44,149,cone,229,27,gold);
    rect(13,12,211,80,'#122f42e8',10);
    const points=[[29,68],[67,37],[109,64],[148,32],[204,60],[155,77]];
    points.forEach(([a,b],j)=>{
      const [c,e]=points[(j+1)%6];line(a,b,c,e,'#88acb5',2);dot(a,b,4,snow);
    });
    const px=29+38*d/370,py=68-31*d/370;dot(px,py,8,blue);dot(px,py,4,mint);
    if(i===1||trialSignal?.rejected||trialSignal?.fault){line(px,py,115,22,red,2);text('×',115,22,22,red)}
    badge(['六点巡航','GNSS 跳变','断网 · 停车','MQTT 补传'][i],493,37,i===1||i===2?gold:mint);
    for(let j=0;j<11;j++)oval(j*100-cam*1.24,320,46,18,'#4c8757');
  }
  const views={arm:lab,guide,hospital,stock:warehouse,inspect:factory,patrol:campus};
  return (canvas,id,i,t,f,signal)=>{
    trialSignal=signal;
    g=canvas.getContext('2d');time=i+f;
    g.setTransform(2,0,0,2,0,0);g.lineCap='round';g.lineJoin='round';
    g.save();views[id](i,t,f);g.restore();
    if(id==='stock'){
      const q=stockPhase(i,f),batch=i===4?1:0;
      const held=(q>=.15&&q<.35)||(q>=.625&&q<.85);
      return [(6-batch-Number(q>=.15))+' 盒',held?'夹爪持盒':(q>=.35&&q<.625?'1 盒':'0 盒'),(2+batch+Number(q>=.85))+' 盒'];
    }
  };
})();
