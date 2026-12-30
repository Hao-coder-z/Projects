const cases = {
  sim2real: {
    photo:'realarm.jpg', photoAlt:'实体舵机机械臂、三子棋棋盘与识别屏幕',
    title:'机械臂 Sim2Real 与人机三子棋博弈', area:'运动学与虚实迁移',
    problem:'如何把棋局决策转换为实体机械臂的落子动作？',
    decision:'我在六关节 URDF 网页仿真中先验证运动学与轨迹，再通过 USB HID 将关节指令映射至四舵机实体臂。',
    check:'与 Minimax 对弈，观察选点、仿真和舵机镜像示意，再模拟不可达目标。',
    skills:['URDF','OpenCV','Minimax','USB HID']
  },
  hospital: {
    title:'模拟病房配送机器人', area:'任务状态机与设备互锁',
    problem:'签收后回执丢失，如何避免重试时再次开舱？',
    decision:'我用楼层、病区、房号和交接点共同标识导航目标，并将开舱与签收同步分开。网络恢复后只补传签收记录。',
    check:'模拟错房和断网，检查舱门状态及同一交接编号的签收条数。',
    skills:['Nav2','STM32','SQLite']
  },
  stock: {
    title:'货架盘点与自动补货', area:'视觉定位与库存一致性',
    problem:'每次停靠都有偏差，机械臂怎样对准货盒？',
    decision:'我用 AprilTag 和深度点云重新估计托盘位置。停靠偏差超过夹具容差时，先让底盘重新停靠，再允许机械臂抓取。',
    check:'改变停靠偏差，检查重新停靠的触发条件，记录完整抓放成功次数。',
    skills:['AprilTag','MoveIt 2','YOLO']
  },
  patrol: {
    title:'园区巡逻与环境监测', area:'激光建图与融合定位',
    problem:'树荫下卫星定位突然跳变，机器人还能继续走吗？',
    decision:'我以 AMCL 为定位基线，用 EKF 融合轮速和 IMU。卫星位置与预测值偏差过大时，先剔除该观测，再根据路段允许误差判断是否停车。',
    check:'用同一段录包对比融合前后在独立检查点的停车误差中位数与 P95。',
    skills:['SLAM Toolbox','EKF','GNSS']
  },
  guide: {
    title:'展馆导览机器人', area:'动态避障与访客跟踪',
    problem:'展馆里人流交叉，如何避开拥挤区域又不带丢访客？',
    decision:'我将展台停靠位与访客站位分开标注，用 Nav2 规划路线。前方拥挤时提高该区域的通行代价，后方访客跟踪丢失时停车等待。',
    check:'模拟访客掉队和行人交叉，检查减速、停车与重新跟踪的时机。',
    skills:['AMCL','Nav2','RGB-D']
  },
  arm: {
    title:'手势识别与机械臂遥操作', area:'三维视觉与运动控制',
    problem:'手部遮挡后重新出现，怎样避免机械臂突然跳动？',
    decision:'我将掌心相对位移映射到机械臂基座坐标系。遮挡时撤销旧目标，重新使能后以当前掌心和工具位置重设原点。',
    check:'回放同一段手势，对比滤波前后的静止抖动与跟踪延迟。',
    skills:['RGB-D','One Euro Filter','MoveIt 2']
  },
  inspect: {
    title:'车间巡检机器人', area:'机电联调与故障追溯',
    problem:'软件显示滑台已经回零，限位开关却没触发，能发车吗？',
    decision:'我用行为树编排驻车、伸出、采样和回收。滑台位置与收回限位冲突时锁定底盘，保留轮速和指令记录供复盘。',
    check:'模拟限位冲突，检查行驶许可，并比对故障前后的速度指令和轮速。',
    skills:['行为树','OpenCV','rosbag2']
  }
};
const tracks = {
  navigation:['SLAM 与自主导航','围绕 ROS 2 设计移动机器人导航方案，覆盖二维激光建图、多传感器融合定位和动态避障。','patrol','guide'],
  software:['机器人软件开发','用状态机协调导航、舱门与机械臂，重点处理设备互锁、断网重试和数据一致性。','hospital','stock'],
  vision:['机器视觉与机械臂','关注如何把视觉观测转换为机械臂动作，并通过设备反馈确认执行结果。','arm','sim2real'],
  embodied:['具身智能应用','关注如何将语音和手势转化为可控动作，并在指令不清或目标丢失时暂停。','guide','arm'],
  integration:['机器人系统集成','关注底盘、传感器与执行机构之间的联动，以及反馈冲突时的故障追溯。','inspect','hospital']
};

const portfolioOrder=['patrol','guide','hospital','stock','inspect','arm','sim2real'];
