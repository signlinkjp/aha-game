/* On-device region selection for imports. No class labels or network model.
   Keep only rectangles and colour signatures, not the sampled video frames. */
(function(){
  'use strict';
  const cache=new WeakMap();
  // v1.0.7: uploads get the same change families as the bundled photos —
  // shape (waist / narrow / bend / knob), appear (add), mirror (flip), swap, colour (material),
  // plant (autumn) and drink recolour (brew). Every op is still a short numeric recipe.
  // v1.0.8: plus animal/coat warmth (ginger), flowers/cloth hue (petal) and cloth wash (fabric),
  // assigned from on-device colour/shape cues across animals, furniture, books, clothes, people, props and buildings.
  const ops=['swap','add','waist','flip','narrow','bend','knob','material','autumn','brew','ginger','petal','fabric'];
  const dist=(a,b)=>Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),Math.abs(a[2]-b[2]));
  const norm=(x,y,w,h,W,H)=>[x/W,y/H,w/W,h/H];
  function encode(op,b,source,rgb){
    return ['U',op,...b.concat(source||b).map(n=>Math.round(n*4096)),...rgb.map(Math.round)].join('~');
  }
  // Numeric-only, bounded recipe so a shared photo survives JPEG resizing.
  function decode(t,video){
    if(typeof t!=='string'||t.length>92||!/^U~[a-z]+(~[0-9]{1,4}){11}$/.test(t))return null;
    const [,op,...args]=t.split('~'),a=args.map(Number);
    if(!ops.includes(op)||a.slice(8).some(v=>v>255))return null;
    const ref=video?640:1024;
    function box(i){
      const [x,y,w,h]=a.slice(i,i+4);
      if(w<4||h<4||x+w>4096||y+h>4096||w*h>4096*4096*.1)return null;
      return [x,y,w,h].map((n,j)=>n*ref/4096*(j%2?9/16:1));
    }
    const dst=box(0),src=box(4);
    if(!dst||!src)return null;
    return {op,box:dst,source:['add','swap'].includes(op)?src:null,rgb:a.slice(8),user:true};
  }
  function scan(base,frames){
    if(!frames&&cache.has(base))return cache.get(base);
    const k=Math.min(1,208/Math.max(base.width,base.height));
    const W=Math.max(1,Math.round(base.width*k)),H=Math.max(1,Math.round(base.height*k));
    const c=AhaRender.makeCanvas(W,H),ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(base,0,0,W,H);
    const data=ctx.getImageData(0,0,W,H).data, labels=new Uint8Array(W*H),q=new Int32Array(W*H);
    for(let i=0;i<labels.length;i++){
      const r=data[4*i],g=data[4*i+1],b=data[4*i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b);
      if(data[4*i+3]<220)continue;
      if(hi-lo>30&&hi>62){
        const h=hi===r?(g-b)/(hi-lo):hi===g?2+(b-r)/(hi-lo):4+(r-g)/(hi-lo);
        labels[i]=1+(Math.round(h*2)+12)%12;
      }else if(hi<65||lo>191)labels[i]=hi<65?13:14;
    }
    function sample(x,y,w,h,ring){
      let r=0,g=0,b=0,u=0,n=0,asym=0;
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        if(ring&&i&&j&&i<w-1&&j<h-1)continue;
        const a=4*((j+y)*W+x+i),z=a+4*(w-1-i*2);
        const R=data[a],G=data[a+1],B=data[a+2];
        r+=R;g+=G;b+=B;u+=R*R+G*G+B*B;n++;
        asym+=Math.abs(R-data[z])+Math.abs(G-data[z+1])+Math.abs(B-data[z+2]);
      }
      const rgb=[r/n,g/n,b/n];
      return {rgb,sd:Math.sqrt(Math.max(0,(u/n-rgb.reduce((s,v)=>s+v*v,0))/3)),asym:asym/(3*n)};
    }
    function movement(box){
      if(!frames)return {stable:true};
      const [x,y,w,h]=box, ids=[];
      for(let j=Math.floor(y*56);j<Math.min(56,Math.ceil((y+h)*56));j++)
        for(let i=Math.floor(x*96);i<Math.min(96,Math.ceil((x+w)*96));i++)ids.push((j*96+i)*4);
      const changes=frames.map(f=>{
        let sum=0;
        for(const i of ids)for(let ch=i;ch<i+3;ch++)sum+=Math.abs(f[ch]-frames[0][ch]);
        return sum/(3*ids.length);
      });
      const peak=Math.max(...changes),pi=changes.indexOf(peak),end=changes[changes.length-1];
      const quiet=changes.filter(n=>n<18).length;
      const crossing=peak>42&&pi>=2&&pi<changes.length-2&&end<15&&quiet>=changes.length*.65;
      return {stable:peak<26&&end<17,at:crossing?pi/(changes.length-1):0};
    }
    const candidates=[];
    for(let i=0;i<labels.length;i++){
      const id=labels[i];if(!id)continue;
      let x=W,y=H,X=0,Y=0,r=0,g=0,b=0,count=1;
      q[0]=i;labels[i]=0;
      for(let j=0;j<count;j++){
        const f=q[j],u=f%W,v=Math.floor(f/W);
        x=Math.min(x,u);X=Math.max(X,u);y=Math.min(y,v);Y=Math.max(Y,v);
        r+=data[f*4];g+=data[f*4+1];b+=data[f*4+2];
        for(const a of [f-W,f+W,u?f-1:-1,u<W-1?f+1:-1])if(labels[a]===id){q[count++]=a;labels[a]=0;}
      }
      const iw=X-x+1,ih=Y-y+1,fill=count/(iw*ih);
      if(count<Math.max(22,W*H*.0012)||Math.min(iw,ih)<4||fill<.35||iw>ih*5||ih>iw*5)continue;
      const pad=Math.max(2,Math.round(Math.min(iw,ih)*.24)),w=iw+pad*2,h=ih+pad*2;
      x-=pad;y-=pad;
      // v1.0.8: allow larger real subjects (animals, furniture, people, buildings) up to ~16% of the frame.
      if(x<1||y<1||x+w>=W||y+h>=H||w*h>W*H*.16||Math.hypot(w,h)>.5*W)continue;
      const rgb=[r/count,g/count,b/count],edge=sample(x,y,w,h,true);
      const contrast=dist(rgb,edge.rgb);
      if(contrast<38)continue;
      const box=norm(x,y,w,h,W,H),motion=movement(box),colour=id<13;
      if(!motion.stable&&!(motion.at&&colour))continue;
      const {asym}=sample(x,y,w,h,false);
      // Only duplicate onto a clear surface with lighting close to the original.
      let dest=null;
      if(colour&&edge.sd<38&&contrast>70&&fill>.5&&motion.stable){
        for(const dx of [w+2,-w-2,2*w,-2*w]){
          if(x+dx<1||x+dx+w>=W)continue;
          const area=sample(x+dx,y,w,h,false),spot=norm(x+dx,y,w,h,W,H);
          if(area.sd<23&&dist(edge.rgb,area.rgb)<40&&movement(spot).stable){dest=spot;break;}
        }
      }
      const score=Math.sqrt(count)*fill*Math.min(140,contrast)/(35+edge.sd);
      // Classify a few change families from on-device colour/shape cues only.
      // A drink-like region: tall, clearly saturated, uniform inside, in the lower part of the photo.
      // Plants: green-dominant foliage (turns to autumn colours).
      const chroma=Math.max(rgb[0],rgb[1],rgb[2])-Math.min(rgb[0],rgb[1],rgb[2]);
      const plant=colour&&rgb[1]>rgb[0]+10&&rgb[1]>rgb[2]+10;
      const drink=colour&&!plant&&chroma>=65&&edge.sd<=42&&ih>=iw*1.15&&(y+h/2)/H>=.3&&fill>=.5&&contrast>=50&&motion.stable;
      // v1.0.8 cues (cheap scalars only):
      // dark & saturated enough → animal fur / dark coat or prop (warm ginger);
      // warm red/pink blob → flower or red clothing (petal hue);
      // flat, fairly uniform mid-size region → cloth / furniture / wall (fabric wash).
      const dark=!plant&&!drink&&Math.max(rgb[0],rgb[1],rgb[2])<86&&contrast>=40&&edge.sd<=50;
      const bloom=colour&&!plant&&!drink&&chroma>=50&&rgb[0]>rgb[1]+26&&rgb[0]>rgb[2]+6&&fill>=.4&&contrast>=40;
      const cloth=colour&&!plant&&!drink&&!dark&&fill>=.55&&edge.sd<=42&&aspect0(w,h)<=2.4&&contrast>=44;
      candidates.push({box,edge,rgb,score,colour,dest,asym,at:motion.at,fill,aspect:Math.max(w,h)/Math.min(w,h),drink,plant,dark,bloom,cloth});
    }
    const result=candidates.sort((a,b)=>b.score-a.score).slice(0,36);
    if(!frames)cache.set(base,result);
    return result;
  }
  function aspect0(w,h){return Math.max(w,h)/Math.max(1,Math.min(w,h));}
  function plan(pool,W,H,d,kinds,seed,avoid,video){
    const out=[],rng=AhaAnalyze.mulberry32(seed),ar=H/W;
    function spot(a,op,kind,b){
      const box=op==='add'?a.dest:a.box,[x,y,w,h]=box;
      const t=encode(op,box,b?b.box:a.box,a.rgb);
      const s={x:x+w/2,y:y+h/2,r:Math.max(.032,Math.hypot(w,h*ar)/2+3/W),
        t,effect:op,s:d.strength,c:d.contrast,dir:1,start:0,kind,found:false};
      if(kind==='sudden'){s.at=a.at||.44+.27*rng();s.cut=true;s.occ=!!a.at;}
      return s;
    }
    const apart=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*ar);
    const fits=s=>out.every(b=>apart(s,b)>Math.max(.089,s.r+b.r));
    const order=pool.map(a=>{
      const p=spot(a,'material','gradual');
      const repeat=avoid.some(b=>apart(p,b)<.085);
      return {a,rank:a.score*(.2+rng())*(repeat ? .06 : 1)};
    }).sort((a,b)=>b.rank-a.rank).map(v=>v.a);
    const remaining=kinds.slice();
    // A crossing has priority over exchanging two otherwise stable objects.
    const cross=order.find(a=>a.at);
    if(cross&&remaining.includes('sudden')){
      out.push(spot(cross,'material','sudden'));
      remaining.splice(remaining.indexOf('sudden'),1);
    }
    if(remaining.length>=2&&rng()<.38&&(!video||remaining.length===3)){
      const kind=video&&remaining.filter(k=>k==='sudden').length===2?'sudden':'gradual';
      outer:for(const a of order)for(const b of order){
        if(a===b||a.at||b.at||a.edge.sd>37||b.edge.sd>37||dist(a.edge.rgb,b.edge.rgb)>42||dist(a.rgb,b.rgb)<50)continue;
        if([2,3].some(i=>Math.max(a.box[i],b.box[i])/Math.min(a.box[i],b.box[i])>1.32))continue;
        const s=spot(a,'swap',kind,b),t=spot(b,'swap',kind,a);
        if(!fits(s)||!fits(t)||apart(s,t)<Math.max(.085,(s.r+t.r)*.8))continue;
        if(Math.abs(s.x-t.x)<(a.box[2]+b.box[2])/2&&Math.abs(s.y-t.y)<(a.box[3]+b.box[3])/2)continue;
        if(s.cut)t.at=s.at;
        out.push(s,t);remaining.splice(remaining.indexOf(kind),1);remaining.splice(remaining.indexOf(kind),1);
        break outer;
      }
    }
    for(const a of order){
      if(!remaining.length)break;
      if(a.at||!fits(spot(a,'material','gradual')))continue;
      // v1.0.8: every family gets one balanced vote (no single family dominates), then a seed pick.
      // Plant / drink keep their priority slots so the v1.0.7 recipes stay as frequent as before.
      const choices=[];
      if(a.colour)choices.push('material');
      if(a.drink)choices.push('brew','brew');
      if(a.plant)choices.push('autumn','autumn');
      if(a.dark)choices.push('ginger','ginger');
      if(a.bloom)choices.push('petal','petal');
      if(a.cloth)choices.push('fabric');
      if(a.edge.sd<52){
        choices.push('waist','narrow');
        if(a.edge.sd<46)choices.push('bend');
        if(a.colour&&a.edge.sd<40&&a.aspect<1.9)choices.push('knob');
      }
      if(a.asym>12&&a.edge.sd<34)choices.push('flip');
      if(a.dest){
        const to=spot(a,'add','gradual');
        const blocks=remaining.length>1&&order.some(b=>{
          const other=spot(b,'material','gradual');
          return a!==b&&fits(other)&&apart(to,other)<to.r+other.r;
        });
        if(!blocks&&fits(to))choices.push('add','add');
      }
      if(!choices.length)continue;
      const s=spot(a,choices[Math.floor(rng()*choices.length)],remaining.shift());
      if(s.kind==='gradual')s.start=out.filter(b=>b.kind==='gradual').length*.09;
      out.push(s);
    }
    return out;
  }
  // Fill missing targets with the original low-contrast method, preserving count.
  function complete(spots,legacy,ar){
    const need=legacy.map(s=>s.kind||'gradual');
    for(const s of spots)need.splice(need.indexOf(s.kind),1);
    const result=spots.slice();
    for(let s of legacy){
      if(!need.length)break;
      if(result.some(a=>Math.hypot(a.x-s.x,(a.y-s.y)*ar)<a.r+s.r+.01))continue;
      const k=need.shift();
      if(s.kind&&k!==s.kind)s={...s,kind:k,at:.58,occ:false};
      result.push(s);
    }
    return need.length?legacy:result;
  }
  window.AhaSubjects={scan,plan,decode,complete};
})();
