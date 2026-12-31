// Only constant templates use HTML. User text and decoded vocabulary use textContent.
const pct=p=>p>0 && p<0.00005?'<0.01%':(p*100).toFixed(2)+'%';
const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
const range=n=>Array.from({length:n},(_,i)=>i);
function lab(name,html){
  const node=document.querySelector('.prose .'+name+'-lab');
  if(!node)return;
  node.classList.add('experiment');
  node.setAttribute('data-pagefind-ignore','');
  node.innerHTML=html;
  return selector=>node.querySelector(selector);
}
function graphic(width,height,desc){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 '+width+' '+height);
  svg.setAttribute('role','img');svg.setAttribute('aria-label',desc);svg.setAttribute('class','chart');
  function add(tag,attrs,text){
    const n=document.createElementNS(svg.namespaceURI,tag);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
    if(text!=null)n.textContent=text;
    svg.append(n);return n;
  }
  function label(x,y,text,size=13,color='currentColor'){
    add('text',{x,y,'text-anchor':'middle','font-size':size,fill:color},text);
  }
  return {svg,add,label};
}
function attention(){
  const $=lab('sentence',`<strong>Self-Attention · stories260K</strong>
    <textarea rows="2" maxlength="240" aria-label="英文句子" lang="en" spellcheck="false">The animal didn't cross the street because it was too tired.</textarea>
    <div class="controls"><button class="run">计算注意力</button><button class="example">换个例子</button></div>
    <div role="status"></div>
    <div class="output" hidden>
    <div class="controls"><label>层<select class="layer"></select></label><label>头<select class="head"></select></label>
    <label>显示<select class="mode"><option>单词</option><option>Token</option></select></label></div>
    <div class="tokens"></div><div class="readout"></div>
    <div class="fan"></div><div class="pages controls"><button class="prev">上一组</button><span></span><button class="next">下一组</button></div>
    <div class="hint info"></div><div class="hint prediction"></div></div>
    <div class="hint">仅限英文，最多 96 个 token。首次计算加载约 1 MB，推理在本机完成。BOS 是序列起点，▁ 表示空格。</div>`);
  if(!$)return;
  const input=$('textarea'),run=$('.run'),status=$('[role=status]');
  let worker,result,selected=0,start=0,groups=[],example=0;
  const examples=[input.value,input.value.replace('tired','wide'),'Once upon a time','The cat sat on the mat.'];

  for(const [name,n,d] of [['.layer',5,3],['.head',8,1]]){
    for(const i of range(n))$(name).add(new Option(i+1,i));
    $(name).selectedIndex=d-1;$(name).onchange=draw;
  }
  function group(index){
    groups=[];
    result.tokens.forEach((token,i)=>{
      if(i<2 || $('.mode').selectedIndex || token.startsWith('▁'))
        groups.push({text:'',indices:[]});
      const g=groups.at(-1);
      g.text+=$('.mode').selectedIndex?token:token.replace(/^▁/,'');
      g.indices.push(i);
    });
    selected=groups.findIndex(g=>g.indices.includes(index));
    if(selected<0)selected=groups.length-1;
    const buttons=groups.map((g,i)=>{
      const b=el('button',g.text||'▁');
      b.title=g.indices.map(j=>result.tokens[j]).join(' · ');
      b.onclick=()=>{selected=i;focusPage()};return b;
    });
    $('.tokens').replaceChildren(...buttons);focusPage();
  }
  const pageSize=()=>12;
  function focusPage(){start=Math.floor(selected/pageSize())*pageSize();draw()}
  function draw(){
    if(!result || !groups.length)return;
    const query=groups[selected].indices.at(-1);
    const row=result.attention[$('.layer').value][$('.head').value][query];
    const weights=groups.map(g=>g.indices.reduce((s,i)=>s+(row[i]||0),0));
    const top=weights.indexOf(Math.max(...weights)),n=pageSize(),end=Math.min(groups.length,start+n);
    const vertical=$('.fan').clientWidth < 600;
    const w=vertical?340:Math.max(6,end-start)*76,h=vertical?Math.max(140,(end-start)*27):189;
    const {svg,add,label}=graphic(w,h,'注意力分配，线越粗权重越大');
    for(let i=start;i<end;i++){
      const x=w/2+(i-start-(end-start-1)/2)*76,p=weights[i],g=groups[i];
      if(vertical){
        const y=h/2+(i-start-(end-start-1)/2)*27;
        if(p>0)add('path',{d:'M94 '+h/2+' C150 '+h/2+' 132 '+y+' 180 '+y,fill:'none',stroke:'#4285f4','stroke-width':.8+16*p,opacity:.34+.66*Math.sqrt(p)});
        add('rect',{x:180,y:y-11,width:90,height:22,rx:5,fill:'#4285f4',opacity:.09+.48*p});
        label(225,y+5,g.text.length>11?g.text.slice(0,10)+'…':g.text||'▁',14);
        label(306,y+5,i>selected?'Mask':pct(p),14);
        continue;
      }
      if(p>0)add('path',{d:'M'+w/2+' 34 C'+w/2+' 90 '+x+' 70 '+x+' 125',fill:'none',stroke:'#4285f4','stroke-width':.6+15*p,opacity:.28+.72*Math.sqrt(p)});
      add('rect',{x:x-35,y:123,width:70,height:30,rx:5,fill:'#4285f4',opacity:.1+.45*p});
      const text=g.text||'▁';
      label(x,143,text.length>9?text.slice(0,8)+'…':text,13);
      label(x,174,i>selected?'Mask':pct(p),13);
    }
    if(vertical){
      add('rect',{x:1,y:h/2-17,width:94,height:34,rx:8,fill:'#215ed6'});
      label(48,h/2+5,(groups[selected].text||'▁').slice(0,11),14,'white');
    }else{
    add('rect',{x:w/2-68,y:2,width:136,height:34,rx:8,fill:'#215ed6'});
    label(w/2,24,(groups[selected].text||'▁').slice(0,15),15,'white');
    }
    $('.fan').replaceChildren(svg);
    [...$('.tokens').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
    $('.readout').textContent='Query #'+query+' · '+result.tokens[query]+'　最高权重 → '+groups[top].text+' '+pct(weights[top]);
    $('.info').textContent=$('.mode').selectedIndex?'每条线对应原始注意力矩阵中的一项。Mask 表示这个位置还不可见。':'取选中单词的最后一个 token 作为 Query，指向同一单词的权重相加。各组共用同一个分母。';
    $('.pages').hidden=groups.length<=n;
    $('.pages span').textContent=(start+1)+'–'+end+' / '+groups.length;
    $('.prev').disabled=start===0;$('.next').disabled=end===groups.length;
  }
  $('.prev').onclick=()=>{start=Math.max(0,start-pageSize());draw()};
  $('.next').onclick=()=>{start+=pageSize();draw()};
  $('.mode').onchange=()=>group(groups[selected].indices.at(-1));
  new ResizeObserver(()=>{if(result)focusPage()}).observe($('.tokens'));
  function reset(){result=null;$('.output').hidden=true;status.textContent='';}
  input.oninput=reset;
  $('.example').onclick=()=>{input.value=examples[++example%examples.length];reset();run.click()};
  function busy(b){run.disabled=input.disabled=$('.example').disabled=b}
  function fail(){busy(false);worker?.terminate();worker=null;status.textContent='推理加载失败，请检查网络后重试。'}
  run.onclick=()=>{
    reset();
    const s=input.value.trim().replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g,' ');
    if(!/^[ -~]+$/.test(s)||!/[a-z]/i.test(s)){status.textContent='请输入英文句子，可用数字和英文标点。';return}
    busy(true);status.textContent='正在本机计算 5 层注意力…';
    try{
      worker??=new Worker(new URL('../models/stories/worker.js',import.meta.url));
      worker.onerror=fail;
      worker.onmessage=({data})=>{
        busy(false);
        if(data.error){status.textContent=data.error;return}
        result=data;status.textContent=data.tokens.length+' tokens · 点击下方单词切换 Query';
        $('.output').hidden=false;
        $('.prediction').textContent='整句之后最可能的 token　'+data.next.map(([t,p])=>t+' '+pct(p)).join('　');
        const it=data.tokens.indexOf('▁it');
        group(it>=0?it:data.tokens.length-1);
      };
      worker.postMessage(s);
    }catch{fail()}
  };
}
function position(){
  const $=lab('position',`<strong>Sinusoidal Positional Encoding</strong><div class="map"></div>
    <label>位置 pos<input type="range" min="0" max="39" value="7" /></label>
    <label>维度 d<input class="dim" type="range" min="0" max="23" value="0" /></label>
    <div class="readout"></div><div class="hint">纵轴为位置，横轴为编码维度。点击色块可查值，蓝线为 sin，橙线为同频率的 cos。</div>`);
  if(!$)return;
  const pos=$('input'),dim=$('.dim');
  const value=(p,d)=>(d%2?Math.cos:Math.sin)(p/10000**(2*Math.floor(d/2)/24));
  function render(){
    const p=+pos.value,d=+dim.value,k=d-d%2;
    const {svg,add,label}=graphic(416,390,'40 个位置与 24 个维度的正余弦编码');
    for(let y=0;y<40;y++)for(let x=0;x<24;x++){
      const z=value(y,x);
      add('rect',{x:32+x*15,y:8+y*6,width:15.1,height:6.1,fill:'hsl('+(z<0?8:216)+' 78% '+(97-47*Math.abs(z))+'%)'});
    }
    for(const y of [0,10,20,30,39])label(14,16+y*6,y);
    for(const x of [0,5,10,15,20,23])label(40+x*15,265,x);
    add('rect',{x:32+d*15,y:8+p*6,width:15,height:6,fill:'none',stroke:'#101722','stroke-width':2});
    label(100,290,'−1  红    0  白    +1  蓝');label(301,290,'sin  '+k+'      cos  '+(k+1));
    add('path',{d:'M32 340H392 M'+(32+p*360/39)+' 300v80',stroke:'currentColor',opacity:.4});
    for(const j of [k,k+1])add('polyline',{points:range(391).map(i=>(32+i*360/390)+','+(340-38*value(i/10,j))).join(' '),stroke:j===k?'#3989ed':'#ef7651','stroke-width':2,fill:'none'});
    svg.onclick=e=>{
      const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      if(point.y>=8 && point.y<248 && point.x>=32 && point.x<392){
        pos.value=Math.floor((point.y-8)/6);dim.value=Math.floor((point.x-32)/15);render();
      }
    };
    $('.map').replaceChildren(svg);
    $('.readout').textContent='PE('+p+', '+d+') = '+(d%2?'cos':'sin')+'('+p+' / '+(10000**(k/24)).toFixed(3)+') ≈ '+value(p,d).toFixed(5);
  }
  pos.oninput=dim.oninput=render;render();
}
attention();position();
function sliders(name,title,options,draw){
  const $=lab(name,'<strong></strong><div class="inputs"></div><div class="plot"></div><div class="readout" aria-live="polite"></div>');
  if(!$)return;
  $('strong').textContent=title;
  const fields=options.map(([name,min,max,step,value])=>{
    const row=el('label',name),input=document.createElement('input'),out=el('output','');
    Object.assign(input,{type:'range',min,max,step,value});row.append(input,out);$('.inputs').append(row);
    input.oninput=render;return input;
  });
  function render(){
    const values=fields.map(f=>{f.nextElementSibling.textContent=f.value;return +f.value});
    $('.plot').replaceChildren();
    $('.readout').textContent=draw($('.plot'),...values);
  }
  render();
}
sliders('act','Temporal Ensembling · 第 10 步',[['m',-1,1,.01,0],['最新开度 / mm',0,36,1,6]],(plot,m,v)=>{
  const w=[1,Math.exp(-m),Math.exp(-2*m)],sum=w.reduce((a,b)=>a+b);
  let y=0;
  [30,24,v].forEach((x,i)=>{
    const row=el('div',''),bar=el('i',''),p=w[i]/sum;y+=x*p;
    row.className='bar';bar.style.width=(p*55)+'%';
    row.append(el('span','t='+ (8+i)+' · '+x),bar,el('span',pct(p)));plot.append(row);
  });
  return '融合后 '+y.toFixed(2)+' mm，和最新预测相差 '+(y-v).toFixed(2)+' mm';
});
sliders('flow','Flow Matching · 一维动作',[['噪声 ε',-8,8,1,-2],['动作 A',-8,8,1,6],['进度 s',0,1,.01,.25]],(plot,e,a,s)=>{
  const {svg,add,label}=graphic(380,174,'直线路径上当前的动作值');
  const x=e+(a-e)*s;
  add('path',{d:'M30 12V150H360 M30 80H360',stroke:'currentColor',opacity:.4,fill:'none'});
  add('path',{d:'M30 '+(80-e*8)+' L360 '+(80-a*8),stroke:'#4989fa','stroke-width':3});
  add('circle',{cx:30+330*s,cy:80-x*8,r:6,fill:'#ef7544'});
  label(14,20,'8');label(14,85,'0');label(14,147,'−8');label(30,170,'0');label(195,170,'s');label(360,170,'1');plot.append(svg);
  return 'x(s) = '+x.toFixed(2)+'　dx/ds = '+(a-e);
});
sliders('depth','Pinhole Camera · 针孔成像',[['深度 Z / cm',20,120,1,40],['像素偏移 u − cₓ',-160,160,5,100]],(plot,z,u)=>{
  const {svg,add,label}=graphic(380,180,'相机光心、成像平面与同一条射线上的三维点');
  const x=z*u/500;
  add('path',{d:'M20 90H365 M70 10V170',stroke:'currentColor',opacity:.5});
  add('path',{d:'M20 90L350 '+(90-u*.5),stroke:'#4889ff','stroke-width':2});
  for(const t of [0,50,z*2.75])add('circle',{cx:20+t,cy:90-t*u/660,r:5,fill:t===50?'#4889ff':'#ec704a'});
  label(70,178,'虚拟像平面');label(325,173,'深度 Z');plot.append(svg);
  return 'fₓ = 500 px　X = '+x.toFixed(1)+' cm，Z = '+z+' cm';
});

sliders('arm','Forward Kinematics · 两关节机械臂',[['底座 q₁ / °',-180,180,1,0],['肘部 q₂ / °',-180,180,1,90]],(plot,a,b)=>{
  const rad=Math.PI/180, x1=20*Math.cos(a*rad),y1=20*Math.sin(a*rad);
  const x=x1+15*Math.cos((a+b)*rad),y=y1+15*Math.sin((a+b)*rad);
  const {svg,add,label}=graphic(370,324,'蓝色连杆与橙色连杆，虚线为可达范围边界');
  add('path',{d:'M22 162H348 M185 4V320',stroke:'currentColor',opacity:.35});
  for(const r of [20,140])add('circle',{cx:185,cy:162,r,stroke:'currentColor',opacity:.4,fill:'none','stroke-dasharray':'4 4'});
  const points=[[185,162],[185+4*x1,162-4*y1],[185+4*x,162-4*y]];
  points.forEach(([cx,cy],i)=>{
    if(i)add('line',{x1:points[i-1][0],y1:points[i-1][1],x2:cx,y2:cy,stroke:i===1?'#4087ec':'#e87a39','stroke-width':7});
  });
  for(const [cx,cy] of points)add('circle',{cx,cy,r:5,fill:'currentColor'});
  label(354,157,'x');label(197,13,'y');label(40,30,'R = 35 cm');
  plot.append(svg);
  return '末端 ('+x.toFixed(2)+', '+y.toFixed(2)+') cm　距底座 '+Math.hypot(x,y).toFixed(2)+' cm';
});
sliders('loss','Gradient Descent · 同一个参数更新 8 次',[['学习率 η',0,1.1,.05,.1],['起点 / mm',0,80,1,60]],(plot,eta,x)=>{
  const a=[x];
  for(let i=0;i<8;i++)a.push(a[i]-eta*2*(a[i]-40));
  const {svg,add,label}=graphic(360,206,'横轴为更新次数，纵轴为预测开度，虚线为均值 40 mm');
  const span=Math.max(45,...a.map(v=>Math.abs(v-40)));
  const y=v=>92-(v-40)*72/span;
  add('path',{d:'M42 92H345',stroke:'currentColor','stroke-dasharray':'4 4',opacity:.6});
  for(const v of [40-span,40,40+span])label(20,y(v)+4,Math.round(v),12);
  add('polyline',{points:a.map((v,i)=>(44+37*i)+','+y(v)).join(' '),stroke:'#4087ec',fill:'none','stroke-width':2.5});
  a.forEach((v,i)=>{add('circle',{cx:44+37*i,cy:y(v),r:4,fill:'#4087ec'});label(44+37*i,188,i)});
  plot.append(svg);
  return '第 1 步 '+a[1].toFixed(2)+' mm，第 8 步 '+a[8].toFixed(2)+' mm。虚线对应 40 mm。';
});
