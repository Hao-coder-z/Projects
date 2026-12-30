// Pixel scenes use a shared 240 × 160 coordinate system.
function renderArt(canvas,index,night=false,icon=false){
  const c=canvas.getContext('2d');
  const ink='#26203e',white='#fff9eb',mid='#c7bddc',deep='#70668c',violet='#9761ed',light='#c9a2ff',yellow='#ffcc55',green='#adf285';
  function rect(x,y,w,h,color=ink){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function box(x,y,w,h,color=white,b=2){
    rect(x,y,w,h);rect(x+b,y+b,w-b*2,h-b*2,color);
  }
  function disc(x,y,r,color){
    for(let v=-r;v<=r;v++){const u=Math.round(Math.sqrt(r*r-v*v));rect(x-u,y+v,2*u+1,1,color)}
  }
  function bar(x,y,a,b,r,color){
    const n=Math.max(Math.abs(x-a),Math.abs(y-b));
    for(let i=0;i<=n;i++)disc(Math.round(x+(a-x)*i/n),Math.round(y+(b-y)*i/n),r,color);
  }
  function star(x,y,s,t){rect(x-s,y,s*2+1,1,t);rect(x,y-s,1,s*2+1,t);if(s>2)rect(x-1,y-1,3,3,t)}
  function skyline(){
    const sky=night?['#292250','#41356c','#584487','#8156a4','#b775af']:['#a69af4','#b6a6ff','#cbb8ff','#e4cbff','#ffdfdd'];
    sky.forEach((s,i)=>rect(0,[0,26,48,64,79][i],240,90,s));
    const cloud=night?'#594e91':'#fff5ed',shadow=night?'#433579':'#efdaff';
    function puff(x,y){
      rect(x-23,y,58,4,shadow);rect(x-18,y-4,46,5,cloud);
      rect(x-10,y-9,30,6,cloud);rect(x-6,y-14,15,6,cloud);rect(x+12,y-7,13,6,cloud);
      rect(x-30,y+6,17,2,cloud);rect(x+35,y+1,9,2,cloud);
    }
    disc(185,40,23,night?'#eae6ff':'#fff5ac');
    if(night)disc(176,33,19,sky[1]);
    puff(18,42);puff(216,60);puff(131,15);puff(51,73);
    for(const [x,y,s] of [[21,14,3],[47,27,2],[147,49,3],[224,19,2],[115,57,2],[65,8,1],[201,78,1],[16,68,1]])star(x,y,s,white);
    let seed=29;
    function rand(n){seed=seed*16807%2147483647;return seed%n}
    for(let layer=0;layer<3;layer++){
      const wall=(night?['#574983','#413761','#292442']:['#b498db','#8879bd','#615485'])[layer];
      for(let x=-4;x<240;){
        const w=8+rand(15),y=80+layer*11+rand(19);
        rect(x,y,w,62,wall);rect(x+2,y-3,w-6,4,wall);
        if(rand(2))rect(x+4,y-11,1,12,wall);
        for(let j=x+3;j<x+w-2;j+=4)for(let i=y+3;i<124;i+=5)if(rand(3))rect(j,i,2,3,night?yellow:'#dfc8f7');
        x+=w+1;
      }
    }
    for(const x of [9,228]){
      rect(x,72,3,58);rect(x-5,76,13,2);rect(x-2,70,7,3);
      for(let j=-36;j<=36;j++)rect(x+j,77+Math.round(13*Math.sin(Math.abs(j)/21)),1,1);
    }
    rect(0,129,240,31);rect(0,131,240,5,mid);rect(0,132,240,1,white);
    for(let x=-12;x<240;x+=39){
      box(x,138,39,21,deep);rect(x+3,141,33,2,mid);rect(x+5,146,3,3);rect(x+31,146,3,3);
      rect(x+11,146,16,8);rect(x+13,148,12,2,green);
    }
    for(let x=0;x<240;x+=20)rect(x,131,2,5);
  }
  function pivot(x,y,r){
    for(const [size,color] of [[r,ink],[r-2,mid],[r-4,white],[r-6,ink],[r-8,violet]])if(size>=0)disc(x,y,size,color);
    rect(x-2,y-2,4,4,ink);rect(x-1,y-2,2,2,light);
  }
  function beam(x,y,a,b){
    bar(x,y,a,b,11,ink);bar(x,y,a,b,9,mid);bar(x,y-3,a,b-3,6,white);
    bar(x,y,a,b,4,ink);bar(x,y,a,b,2,violet);bar(x,y-1,a,b-1,1,light);
  }
  function arm(){
    box(46,116,75,14,deep);rect(49,118,69,3,mid);
    box(54,104,59,14,violet);rect(56,106,55,3,light);
    for(let x=65;x<103;x+=6)rect(x,111,3,5);
    box(65,84,37,22,white);
    bar(71,91,41,65,3,ink);bar(41,65,74,25,3,ink);bar(74,25,119,25,3,ink);
    bar(71,91,41,65,1,deep);bar(41,65,74,25,1,deep);bar(74,25,119,25,1,deep);
    beam(83,88,68,48);beam(68,48,128,32);beam(128,32,166,60);
    pivot(83,88,19);pivot(68,48,17);pivot(128,32,15);
    box(155,59,23,23,mid);pivot(166,60,12);
    box(148,78,37,10,violet);rect(151,80,31,2,light);
    for(let x of [148,178]){box(x,86,7,16,white);box(x===148?148:174,98,11,7,mid)}
    box(155,90,23,23,yellow);rect(157,92,19,3,'#fff298');rect(173,95,3,16,'#f28c42');
    rect(163,98,7,7);rect(165,100,3,3,'#fcf196');
    if(!icon){
      rect(154,126,25,3,deep);
      star(139,96,4,'#fff699');star(192,108,3,white);star(193,87,2,white);
      for(let x of [18,209]){box(x,115,15,15,violet);rect(x+4,119,7,2,light);rect(x+4,123,7,2)}
    }
  }
  function wheel(x){
    disc(x,116,14,ink);disc(x,116,11,deep);disc(x,116,8,ink);disc(x,116,5,mid);disc(x,116,2,ink);
  }
  function rover(){
    const accent=[violet,'#55ddbc','#ff8387',yellow,'#ff9963','#92d869'][index];
    box(65,86,110,29,mid);box(60,84,120,14,white);rect(63,92,114,4,accent);
    wheel(87);wheel(153);box(108,102,24,9,ink);rect(111,105,13,3,green);
    box(107,46,26,40,deep);rect(112,51,4,31,white);
    if(index===1){
      box(115,15,9,15,white);disc(119,14,6,ink);disc(119,14,4,accent);
      box(75,26,90,43,accent);box(81,22,78,51,white);box(88,28,64,38,ink);
      rect(100,39,6,10,accent);rect(134,39,6,10,accent);
      rect(113,54,14,3,accent);rect(110,51,4,4,accent);rect(126,51,4,4,accent);
      for(let x of [171,178]){rect(x,39,3,14);rect(x-3,36,3,3);rect(x-3,53,3,3)}
    }else if(index===2){
      box(97,16,46,19,accent);box(77,30,86,56,white);box(83,36,74,44,mid);
      rect(86,39,68,38,white);rect(115,42,10,31,accent);rect(104,52,32,10,accent);
      rect(104,20,14,4,white);
    }else if(index===3){
      for(let [x,y] of [[76,50],[120,50],[98,16]]){
        box(x,y,44,36,accent);rect(x+3,y+3,38,5,'#ffe9a9');rect(x+18,y+2,8,10,'#ac663c');
        box(x+6,y+17,17,12,white,1);for(let i=0;i<4;i++)rect(x+9+i*3,y+19,1,7);
      }
    }else if(index===4){
      box(84,55,88,13,mid);box(79,25,62,46,accent);box(137,31,17,32,white);
      disc(109,48,20,ink);disc(109,48,16,deep);disc(109,48,12,ink);disc(109,48,8,'#77defb');disc(106,45,3,white);
      for(let i=0;i<3;i++)rect(141,36+i*9,8,4);
      box(92,14,15,13,yellow);
    }else{
      box(82,36,76,27,white);box(87,41,66,17,ink);
      disc(99,49,5,accent);disc(141,49,5,accent);
      box(104,24,32,14,accent);box(109,17,22,9,white);
      for(let r of [14,23])for(let s of [-1,1])for(let y=-10;y<=10;y++)rect(120+s*Math.round(Math.sqrt(r*r-y*y)),y+19,3,2);
      box(77,69,21,17,accent);
    }
    if(!icon){star(48,58,4,white);star(184,31,3,white);star(194,86,3,'#ffffa9')}
  }
  if(!icon)skyline();
  if(index===6){
    box(132,22,84,84,white);
    for(const x of [160,188])rect(x,25,2,78);
    for(const y of [50,78])rect(135,y,78,2);
    disc(147,37,8,ink);disc(174,65,8,ink);disc(200,92,8,deep);disc(200,92,5,white);
    box(22,114,75,13,deep);box(41,100,35,14,violet);
    beam(58,100,46,55);beam(46,55,99,29);beam(99,29,144,37);
    pivot(58,100,15);pivot(46,55,14);pivot(99,29,13);
    star(112,66,4,white);
  }else if(index===0)arm();
  else rover();
}
