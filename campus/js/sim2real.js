const chessLines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function chessWinner(board){
  return chessLines.find(([a,b,c])=>board[a]&&board[a]===board[b]&&board[a]===board[c]);
}
function chessMove(board){
  function score(turn,depth,alpha,beta){
    const line=chessWinner(board);
    if(line)return board[line[0]]==='O'?10-depth:depth-10;
    if(board.every(Boolean))return 0;
    let best=turn==='O'?-Infinity:Infinity;
    for(let i=0;i<9;i++){
      if(board[i])continue;
      board[i]=turn;
      const value=score(turn==='O'?'X':'O',depth+1,alpha,beta);
      board[i]='';
      if(turn==='O'){best=Math.max(best,value);alpha=Math.max(alpha,best)}
      else{best=Math.min(best,value);beta=Math.min(beta,best)}
      if(alpha>=beta)break;
    }
    return best;
  }
  if(chessWinner(board))return -1;
  let choice=-1,best=-Infinity;
  for(const i of [4,0,2,6,8,1,3,5,7]){
    if(board[i])continue;
    board[i]='O';
    const value=score('X',1,-Infinity,Infinity);
    board[i]='';
    if(value>best){best=value;choice=i}
  }
  return choice;
}

function renderSim2Real(root,project,number,nextLabel,nextCase){
  root.innerHTML=`
    <div class="chapter"><span>${number} / DESIGN</span><strong>${project.name}</strong></div>
    <h2>${project.question}</h2>
    <section class="architecture" aria-label="技术方案">
      <p class="designSummary">${project.summary}</p>
      <h3>将棋盘格点转换为实体落子指令</h3>
      <div class="principle"><strong>棋盘格点 → 末端目标 → 逆运动学 → 仿真验证 → 舵机同步</strong>
      <p>先在仿真端核对目标并验证控制，再执行舵机映射。遇到不可达点或逆解未收敛时，网页告警并停止下发。</p></div>
      <div class="modules">${project.flow.map(([name,tool,body],i)=>`<article><h4><b>0${i+1}</b>${name}</h4><code>${tool}</code><p>${body}</p></article>`).join('')}</div>
      <div class="caseActions"><button id="example">回放示例落子 ↓</button><button id="criteria">验收方案 ↓</button></div>
    </section>
    <div class="player sim2real-player" tabindex="-1">
      <div class="deskHead"><strong>机械臂对弈 · 联动演示</strong><span>浏览器仿真示意 · 无硬件连接</span></div>
      <div class="sim2real-layout">
        <div>
          <h3>人机三子棋</h3>
          <p>你执 X，机械臂执 O。选择空格开始。</p>
          <div class="chess-grid" role="group" aria-label="人机三子棋棋盘">${Array.from({length:9},(_,i)=>`<button type="button" data-cell="${i}" aria-label="第 ${i+1} 格，空"></button>`).join('')}</div>
          <div class="caseActions"><button type="button" data-reset>重新开始</button><button type="button" data-replay>播放示例</button><button type="button" data-fault>模拟不可达</button></div>
        </div>
        <div class="sim2real-motion">
          <h3>仿真预演与实体镜像</h3>
          <canvas width="680" height="310" role="img" aria-label="仿真和实体机械臂的取放动画"></canvas>
          <ol class="sim2real-stages" aria-label="处理阶段"><li>识别棋局</li><li>Minimax 选点</li><li>仿真预演</li><li>舵机落子</li></ol>
          <output aria-live="polite"></output>
        </div>
      </div>
    </div>
    <details class="validation"><summary>验收方案与项目结果</summary>
      <table><thead><tr><th>验证项</th><th>测试方法</th><th>检查内容</th></tr></thead>
      <tbody><tr><th scope="row">运动学</th><td>将同一组角度送入矩阵法和向量递推法</td><td>核对末端坐标、逆解残差与关节限位</td></tr>
      <tr><th scope="row">异常目标</th><td>输入过远或低于桌面的目标</td><td>确认网页告警、实体侧未收到新动作</td></tr>
      <tr><th scope="row">棋局到落子</th><td>测试三连获胜、堵截和满盘</td><td>核对决策格点、坐标转换与实体落位</td></tr></tbody></table>
      <div class="rig"><strong>项目结果</strong><span>${project.evidence}</span></div>
    </details>
    <div class="row end"><button id="back">↑ 返回展台</button><button class="primary" id="nextCase">下一项 · ${nextLabel} →</button></div>`;
  const player=root.querySelector('.player');
  const canvas=player.querySelector('canvas');
  const ctx=canvas.getContext('2d');
  const cells=[...player.querySelectorAll('[data-cell]')];
  const stages=[...player.querySelectorAll('ol li')];
  const output=player.querySelector('output');
  const replayButton=player.querySelector('[data-replay]');
  const faultButton=player.querySelector('[data-fault]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const board=Array(9).fill('');
  const pick=[92,217], home=[110,131];
  let frame=0,busy=false;
  function arm(offset,tip,paint,carry){
    ctx.save();
    ctx.translate(offset,0);
    const base=[43,225],pivot=[43,200];
    const dx=tip[0]-pivot[0],dy=tip[1]-pivot[1],d=Math.hypot(dx,dy);
    const bend=Math.sqrt(Math.max(0,112**2-(d/2)**2));
    const elbow=[pivot[0]+dx/2+dy/d*bend,pivot[1]+dy/2-dx/d*bend];
    ctx.fillStyle='#625682';ctx.fillRect(base[0]-27,base[1]-10,55,20);
    ctx.lineJoin='round';ctx.lineCap='round';
    for(const [width,color] of [[21,'#29213f'],[14,paint]]){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
      ctx.moveTo(...base);ctx.lineTo(...pivot);ctx.lineTo(...elbow);ctx.lineTo(...tip);ctx.stroke();
    }
    for(const [x,y] of [pivot,elbow,tip]){
      ctx.beginPath();ctx.fillStyle='#fff6de';ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();
    }
    if(carry){
      ctx.lineWidth=3;ctx.strokeStyle='#302648';ctx.beginPath();
      ctx.ellipse(tip[0],tip[1]+12,9,6,0,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
  }
  function point(i){return [183+(i%3)*41,158+Math.floor(i/3)*34]}
  function draw(target=-1,progress=0){
    ctx.fillStyle='#eee6ff';ctx.fillRect(0,0,680,310);
    for(let side=0;side<2;side++){
      const offset=side*340;
      ctx.fillStyle=side?'#f6ebd7':'#f7f3ff';ctx.fillRect(offset+12,12,316,286);
      ctx.fillStyle='#302648';ctx.font='bold 21px "Microsoft YaHei",sans-serif';
      ctx.fillText(side?'实体舵机镜像 · 示意':'URDF 网页仿真 · 示意',offset+28,46);
      ctx.strokeStyle='#8b78af';ctx.lineWidth=2;
      ctx.strokeRect(offset+162,141,123,102);
      for(let k=1;k<3;k++){
        ctx.beginPath();ctx.moveTo(offset+162+41*k,141);ctx.lineTo(offset+162+41*k,243);
        ctx.moveTo(offset+162,141+34*k);ctx.lineTo(offset+285,141+34*k);ctx.stroke();
      }
      board.forEach((mark,i)=>{
        const [x,y]=point(i);
        if(i===target){ctx.fillStyle='#ceb5ff';ctx.fillRect(offset+x-17,y-14,34,28)}
        if(mark){ctx.fillStyle='#302648';ctx.font='bold 20px sans-serif';ctx.fillText(mark,offset+x-7,y+7)}
      });
      const t=Math.max(0,Math.min(1,progress*2-side));
      const end=target<0?home:point(target);
      const sequence=[home,pick,[pick[0],112],[end[0],112],end,home];
      const step=Math.min(4,Math.floor(t*5)),mix=t*5-step;
      const tip=sequence[step].map((v,i)=>v+(sequence[step+1][i]-v)*mix);
      arm(offset,target<0?home:tip,side?'#edab55':'#a482f5',target>=0&&t>.2&&t<.8);
    }
  }
  function show(message,stage=-1){
    if(output.textContent!==message)output.textContent=message;
    stages.forEach((li,i)=>{if(i===stage)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current')});
  }
  function refresh(){
    const line=chessWinner(board);
    const over=Boolean(line)||board.every(Boolean);
    cells.forEach((cell,i)=>{
      cell.textContent=board[i];
      cell.setAttribute('aria-label','第 '+(i+1)+' 格，'+(board[i]||'空'));
      cell.setAttribute('aria-disabled',Boolean(busy||over||board[i]));
      cell.classList.toggle('winner',Boolean(line?.includes(i)));
    });
    replayButton.disabled=faultButton.disabled=busy;
    return over;
  }
  function reset(){
    cancelAnimationFrame(frame);busy=false;board.fill('');
    refresh();draw();show('等待落子。');
  }
  function run(target,blocked=false){
    busy=true;refresh();
    const start=performance.now();
    const duration=reduced?80:3200;
    function animate(now){
      const progress=Math.min(1,(now-start)/duration);
      if(blocked){
        draw(target,0);
        show(progress<.5?'逆解预检查 · 目标超出工作空间':'目标不可达。停止下发，棋盘保持原状。',2);
        if(progress<.7){frame=requestAnimationFrame(animate);return}
      }else{
        const stage=Math.min(3,Math.floor(progress*5));
        const messages=['模拟识别棋局。','Alpha-Beta 搜索选中第 '+(target+1)+' 格。','仿真预演取放轨迹。','实体舵机镜像并落子。'];
        show(messages[stage],stage);
        draw(target,Math.max(0,(progress-.4)/.6));
        if(progress<1){frame=requestAnimationFrame(animate);return}
        board[target]='O';
        show(chessWinner(board)?'机械臂获胜。':board.every(Boolean)?'平局。':'机械臂落子完成，轮到你。',3);
      }
      busy=false;refresh();draw();
    }
    frame=requestAnimationFrame(animate);
  }
  cells.forEach((cell,i)=>cell.onclick=()=>{
    if(cell.getAttribute('aria-disabled')==='true')return;
    board[i]='X';
    if(refresh()){
      draw();
      show(chessWinner(board)?'你获胜了。':'平局。');
      return;
    }
    run(chessMove(board));
  });
  function replay(){
    reset();
    board[0]=board[8]='X';board[4]='O';
    run(chessMove(board));
  }
  replayButton.onclick=replay;
  faultButton.onclick=()=>run(board.findIndex(v=>!v),true);
  player.querySelector('[data-reset]').onclick=reset;
  root.querySelector('#example').onclick=()=>{jumpTo(player);replay()};
  root.querySelector('#criteria').onclick=()=>{const details=root.querySelector('.validation');details.open=true;jumpTo(details.querySelector('summary'))};
  root.querySelector('#back').onclick=()=>jumpTo(document.querySelector('#read'));
  root.querySelector('#nextCase').onclick=()=>{nextCase();window.scrollTo(0,0)};
  reset();
  return ()=>cancelAnimationFrame(frame);
}
