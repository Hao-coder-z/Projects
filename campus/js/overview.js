const select = document.querySelector('#track');
const mode = document.querySelector('#mode');
const params = new URLSearchParams(location.hash.slice(1));
const grids = document.querySelectorAll('.grid');
for(const [key,[name]] of Object.entries(tracks)) select.add(new Option(name,key));

function makeCard(id) {
  const i=projects.findIndex(p=>p.id===id);
  const {title,area,problem,decision,check,skills}=cases[id];
  const card=document.createElement('a');
  card.href='campus/index.html#case-'+id;
  card.dataset.id=id;
  card.innerHTML=`
    <figure><img alt=""></figure>
    <div class="info">
      <div class="area">${area}</div>
      <h3>${title}</h3>
      <p class="problem">${problem}</p>
      <p>${decision}</p>
      <p class="check"><strong>验证方法　</strong>${check}</p>
      <div class="skills">${skills.map(s=>'<span>'+s+'</span>').join('')}<strong>查看项目 ↗</strong></div>
    </div>`;
  const img=card.querySelector('img');
  img.onerror=()=>{
    if(img.src.endsWith('.png')) img.src='campus/photos/'+id+'.jpg';
    else {
      const canvas=document.createElement('canvas');
      canvas.width=240;canvas.height=160;
      renderArt(canvas,i);
      img.replaceWith(canvas);
    }
  };
  if(id==='sim2real'){
    const canvas=document.createElement('canvas');
    canvas.width=240;canvas.height=160;
    renderArt(canvas,i,document.documentElement.classList.contains('night'));
    canvas.setAttribute('aria-hidden','true');
    img.replaceWith(canvas);
  }else img.src='campus/photos/'+id+'.png';
  return card;
}
function updateOverview(){
  const key=Object.hasOwn(tracks,params.get('track'))?params.get('track'):'navigation';
  select.value=key;
  const [name,statement,...featured]=tracks[key];
  document.title='钟豪俊 · '+name+'作品集';
  document.querySelector('#direction').textContent=name;
  document.querySelector('#statement').textContent=statement;
  document.querySelectorAll('.scene canvas').forEach((canvas,i)=>renderArt(canvas,projects.findIndex(p=>p.id===featured[i]),false,true));
  const list=params.get('view')==='list';
  const night=params.has('night');
  document.documentElement.classList.toggle('night',night);
  mode.setAttribute('aria-pressed',night);
  grids.forEach(g=>g.classList.toggle('list',list));
  for(const btn of document.querySelectorAll('[data-view]')) btn.setAttribute('aria-pressed',btn.dataset.view===(list?'list':'grid'));
  grids[0].replaceChildren(...featured.map(makeCard));
  grids[1].replaceChildren(...portfolioOrder.filter(id=>!featured.includes(id)).map(makeCard));
  document.querySelector('output').textContent=name+'代表项目为'+featured.map(id=>cases[id].title).join('、');
}
function setOption(key,value,defaultValue){
  if(value===defaultValue) params.delete(key);
  else params.set(key,value);
  history.replaceState(null,'','#'+params.toString());
  updateOverview();
}
document.querySelector("#projectCount").textContent=portfolioOrder.length;
select.onchange=()=>setOption('track',select.value,'navigation');
for(const btn of document.querySelectorAll('[data-view]')) btn.onclick=()=>setOption('view',btn.dataset.view,'grid');
mode.onclick=()=>setOption('night',params.has('night')?'':'1','');
document.querySelector('#top').onclick=()=>{window.scrollTo(0,0);mode.focus({preventScroll:true})};
updateOverview();
