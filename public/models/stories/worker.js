// Original inference implementation for the legacy llama2.c checkpoint format.
// Model and tokenizer: https://huggingface.co/karpathy/tinyllamas/tree/0bd21da7698eaf29a0d7de3992de8a46ef624add/stories260K
const bytes = async file => {
  const res = await fetch(new URL(file, self.location.href));
  if (!res.ok) throw Error('模型文件加载失败，请重试。');
  return res.arrayBuffer();
};
const vec = n => new Float32Array(n);
function mat(w,x) {
  const y=vec(w.length/x.length);
  for(let i=0,k=0;i<y.length;i++){
    let t=0;
    for(let j=0;j<x.length;j++) t+=w[k++]*x[j];
    y[i]=t;
  }
  return y;
}
function norm(x,w) {
  const scale=1/Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length+1e-5);
  return x.map((v,i)=>v*scale*w[i]);
}
function rotate(x,pos) {
  for(let i=0;i<x.length;i+=2){
    const a=pos/10000**((i%8)/8), c=Math.cos(a),s=Math.sin(a);
    const u=x[i],v=x[i+1];
    x[i]=u*c-v*s; x[i+1]=u*s+v*c;
  }
  return x;
}
function softmax(x){
  const max=Math.max(...x), e=x.map(v=>Math.exp(v-max)), sum=e.reduce((a,b)=>a+b,0);
  return e.map(v=>v/sum);
}
async function load(){
  const [model,tokenizer]=await Promise.all([bytes('stories260K.bin'),bytes('tok512.bin')]);
  if(new Int32Array(model,0,7).join()!=='64,172,5,8,4,512,512') throw Error('模型格式不匹配。');
  const w=new Float32Array(model,28);
  let offset=0;
  const take=n=>w.subarray(offset,offset+=n);
  const layers=n=>Array.from({length:5},()=>take(n));
  const emb=take(512*64), att=layers(64), Q=layers(64*64), K=layers(32*64),
    V=layers(32*64), O=layers(64*64), ff=layers(64), gate=layers(172*64),
    down=layers(172*64), up=layers(172*64), final=take(64);
  const view=new DataView(tokenizer), decoder=new TextDecoder(), encoder=new TextEncoder();
  const pieces=[],scores=[],ids=new Map();
  for(let i=0,p=4;i<512;i++){
    scores.push(view.getFloat32(p,true));
    const size=view.getUint32(p+4,true);
    const str=decoder.decode(new Uint8Array(tokenizer,p+8,size));
    pieces.push(str);ids.set(str,i);p+=8+size;
  }
  function encode(text){
    const tokens=[];
    for(const ch of ' '+text){
      if(ids.has(ch)) tokens.push(ids.get(ch));
      else for(const b of encoder.encode(ch)) tokens.push(b+3);
    }
    for(;;){
      let best=-Infinity,at=-1,merge;
      for(let i=0;i+1<tokens.length;i++){
        const id=ids.get(pieces[tokens[i]]+pieces[tokens[i+1]]);
        if(id!==undefined && scores[id]>best){best=scores[id];at=i;merge=id;}
      }
      if(at<0)break;
      tokens.splice(at,2,merge);
    }
    return [1,...tokens];
  }
  const label=id=>id===1?'BOS':id===2?'EOS':pieces[id].replaceAll(' ','▁');
  return text=>{
    const tokens=encode(text);
    if(tokens.length>96)throw Error('分词后共 '+tokens.length+' 个 token，请缩短到 96 个以内。');
    let X=tokens.map(id=>emb.slice(id*64,id*64+64));
    const attention=[];
    for(let l=0;l<5;l++){
      const input=X.map(x=>norm(x,att[l]));
      const keys=input.map((x,i)=>rotate(mat(K[l],x),i));
      const values=input.map(x=>mat(V[l],x));
      const heads=Array.from({length:8},()=>[]);
      X=X.map((x,i)=>{
        const q=rotate(mat(Q[l],input[i]),i), combined=vec(64);
        for(let h=0;h<8;h++){
          const base=8*Math.floor(h/2), score=vec(i+1);
          for(let j=0;j<=i;j++){
            let dot=0;
            for(let d=0;d<8;d++)dot+=q[8*h+d]*keys[j][base+d];
            score[j]=dot/Math.sqrt(8);
          }
          const probs=softmax(score);
          heads[h].push(probs);
          for(let j=0;j<=i;j++)for(let d=0;d<8;d++)
            combined[h*8+d]+=probs[j]*values[j][base+d];
        }
        const y=mat(O[l],combined).map((v,j)=>v+x[j]);
        const z=norm(y,ff[l]), u=mat(up[l],z);
        const hidden=mat(gate[l],z).map((v,j)=>u[j]*v/(1+Math.exp(-v)));
        return mat(down[l],hidden).map((v,j)=>v+y[j]);
      });
      attention.push(heads);
    }
    const probs=softmax(mat(emb,norm(X.at(-1),final)));
    const next=Array.from(probs,(p,i)=>[label(i),p]).sort((a,b)=>b[1]-a[1]).slice(0,3);
    return {tokens:tokens.map(label),attention,next};
  };
}
let ready;
self.onmessage=async ({data})=>{
  try {ready??=load();self.postMessage((await ready)(data));}
  catch(e){ready=null;self.postMessage({error:e.message});}
};
