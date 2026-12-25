/* Object recipes use the scene's own pixels. Coordinates refer to the original
   1024x576 photo or 640x360 video. Gameplay and answer review share the renderer. */
(function () {
  'use strict';
  const defs = Object.create(null);
  function define(id, box, op, extra={}) { defs[id]={id,box,op,...extra}; }
  // Trace the liquid, including the meniscus. Leave glass feet, straw and garnish intact.
  const tea=[273,324,281,326,298,327,316,327,337,325,349,323,356,321,
    347,430,344,435,336,439,319,441,305,440,295,438,289,433];
  const juice=[391,301,397,299,409,295,425,293,441,294,449,297,458,309,
    452,393,450,397,445,400,434,402,418,402,408,400,402,396];
  const icedBox=[272,320,85,122],juiceBox=[390,292,69,111];
  define('juice',juiceBox,'grapefruit',{poly:juice});
  define('iced',icedBox,'matcha',{poly:tea});
  define('glassA',icedBox,'swap',{poly:tea,source:juiceBox,pair:1});
  define('glassB',juiceBox,'swap',{poly:juice,source:icedBox,pair:1});
  define('petals',[128,214,88,78],'petal');
  define('vase',[177,305,83,109],'waist');
  define('cup',[425,354,29,25],'add',{source:[521,355,27,25],ellipse:[.5,.48,.32,.34],shadow:true,
    cut:[523,359,528,357,544,357,546,360,544,375,541,379,527,379,523,374]});
  // The cup in the Japanese room, repeated at another place on the table.
  define('skiff',[523,324,263,98],'flip',{poly:[550,355,562,357,599,360,631,360,670,358,712,352,743,346,748,340,751,346,759,352,752,375,736,381,689,389,638,394,569,397,563,390]});
  define('ball',[392,450,45,43],'add',{source:[279,385,32,32],ellipse:[.49,.45,.40,.41],shadow:true});
  define('hibiscus',[58,444,105,96],'petal');
  define('parasol',[213,311,94,37],'aqua',{poly:[214,342,234,325,249,317,260,315,276,317,296,325,305,335,282,340,252,343]});
  define('extraBloom',[201,489,64,61],'add',{source:[58,444,105,96],key:'red',reflect:true});
  define('door',[811,226,27,37],'knob');
  define('leaf',[376,194,72,79],'autumn');
  define('plant',[305,174,58,62],'add',{source:[374,196,70,74],key:'green',reflect:true});
  define('booksA',[546,206,60,33],'swap',{source:[546,252,60,40],pair:1});
  define('booksB',[546,252,60,40],'swap',{source:[546,206,60,33],pair:1});
  define('mat',[274,443,270,118],'fabric',{poly:[286,495,415,448,527,495,404,554,309,529]});
  define('beacon',[322,151,29,72],'stripe',{poly:[327,165,344,165,346,220,325,220]});
  define('boatCabin',[396,371,142,46],'aqua');
  define('palm',[627,462,105,102],'petal');
  define('lily',[837,455,48,50],'add',{source:[648,496,43,46],key:'red',reflect:true});
  define('sign',[307,270,90,39],'red',{poly:[309,274,395,289,394,306,311,300]});
  define('azalea',[686,48,121,123],'petal');
  define('newFlower',[16,404,39,38],'add',{source:[65,331,32,31],key:'red'});
  define('shisaL',[112,365,64,57],'swap',{source:[852,362,65,60],pair:1,
    poly:[112,365,132,369,153,368,175,365,169,383,176,398,164,416,149,422,124,416,114,403,120,384]});
  define('shisaR',[852,362,65,60],'swap',{source:[112,365,64,57],pair:1,
    poly:[852,362,868,367,892,368,916,363,908,381,916,401,899,419,879,420,858,409,855,392,860,381]});
  define('lantern',[455,301,39,33],'narrow');
  // Time of each cut is in fractions of the actual clip. Occlusion events
  // were selected from the original footage, not from playback wall time.
  define('vFlower',[113,164,59,64],'petal');
  define('vBloom',[76,225,46,48],'add',{source:[113,164,59,64],key:'red',reflect:true});
  define('vBoat',[343,186,208,91],'flip',{poly:[364,205,387,211,416,216,482,222,531,228,524,252,510,257,476,257,388,244,374,239]});
  define('vHull',[367,209,167,51],'red');
  define('vUmbrella',[509,151,61,25],'parasols',{poly:[516,170,525,163,541,156,562,166,564,169]});
  define('wine',[396,112,76,49],'wine',{poly:[398,115,434,117,469,115,465,137,455,151,434,159,414,152,403,140]});
  define('soda',[156,132,79,134],'soda',{start:.43,
    poly:[158,139,170,137,220,138,233,139,229,194,226,257,219,262,183,263,173,258,168,201,163,194]});
  define('cushion',[487,122,92,65],'peach',{at:.53,poly:[488,167,528,132,550,151,573,157,554,174,512,182]});
  define('saucer',[385,212,99,36],'narrow');
  define('straw',[208,77,45,61],'bend',{start:.46});
  define('bollard',[166,181,25,61],'red',{at:.6531,occ:true});
  define('post',[581,212,24,62],'red',{at:.6531,occ:true});
  define('lights',[189,0,104,33],'lights');
  define('neon',[1,48,103,68],'red');
  define('shop',[109,70,33,44],'red');
  define('lanterns',[250,66,98,36],'lights');
  define('lampA',[230,1,14,24],'swap',{source:[363,23,14,24],pair:1});
  define('lampB',[363,23,14,24],'swap',{source:[230,1,14,24],pair:1});
  const photos={
    cafe:['juice','iced','petals','vase',['glassA','glassB']],
    beach:['skiff','ball','hibiscus','parasol','extraBloom'],
    room:['leaf','cup','plant','door','mat',['booksA','booksB']],
    harbor:['beacon','boatCabin','palm','lily'],
    street:['sign','azalea','newFlower','lantern',['shisaL','shisaR']]
  };
  const videos={
    beach:[['vBoat','vBloom','vFlower','vUmbrella','vHull'],['vBloom','vUmbrella','vHull','vFlower']],
    harbor:[['wine','soda','straw','saucer'],['cushion','wine','soda']],
    street:[['lights','neon','shop','lanterns'],['bollard','post','lanterns']]
  };
  const clamp=x=>Math.min(1,Math.max(0,x));
  function spot(id,d,video) {
    const def=defs[id], [x,y,w,h]=def.box, W=video?640:1024;
    return {x:(x+w/2)/W,y:(y+h/2)/(W*9/16),r:Math.max(.027,(Math.hypot(w,h)/2+2)/W),
      t:id,effect:id,s:d.strength,c:d.contrast,dir:1,start:def.start||0,found:false};
  }
  function alignDrinks(spots,d){
    const reserved=new Set(spots.map(s=>s.t));
    return spots.map(s=>{
      if(!['hue','bright','blur'].includes(s.t))return s;
      const x=s.x*1024,y=s.y*576;
      const id=x>=272&&x<=357&&y>=293&&y<=441?'iced':
        x>=390&&x<=460&&y>=283&&y<=402?'juice':null;
      if(!id||reserved.has(id)||reserved.has(id==='iced'?'glassA':'glassB'))return s;
      reserved.add(id);
      return spot(id,d,false);
    });
  }
  const geometric=new Set(['add','flip','waist','narrow','knob','bend','swap']);
  function shuffle(input,rng){
    const a=input.slice();
    for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[j],a[i]]=[a[i],a[j]];}
    return a;
  }
  function fits(id,list) {
    const [x,y,w,h]=defs[id].box;
    return list.every(k=>{
      const [u,v,a,b]=defs[k].box;
      return x+w+3<u||u+a+3<x||y+h+3<v||v+b+3<y;
    });
  }
  function photo(scene,d,n,seed,avoid=[]){
    const pool=photos[scene];if(!pool||n>3)return null;
    const rng=AhaAnalyze.mulberry32(seed);
    const used=avoid.map(s=>s.t);
    const singles=pool.filter(i=>typeof i==='string');
    const pair=pool.find(Array.isArray);
    const ids=pair&&n>=2&&(!used.length?rng()<.42:!used.includes(pair[0]))?pair.slice():[];
    const order=shuffle(singles,rng).sort((a,b)=>used.includes(a)-used.includes(b));
    // Combine colour and geometry automatically when the scene permits it.
    // Keep the two halves of a swap together and avoid reusing the last answer.
    while(ids.length<n){
      const options=order.filter(id=>fits(id,ids));
      if(!options.length)break;
      const fresh=options.filter(id=>!used.includes(id));
      const pool=fresh.length?fresh:options;
      const next=pool.find(id=>ids.every(other=>geometric.has(defs[id].op)!==geometric.has(defs[other].op)));
      ids.push(next||pool[0]);
    }
    return ids.length===n?ids.map(id=>spot(id,d,false)):null;
  }
  function video(scene,d,kinds,seed,prev=[]){
    if(!videos[scene])return null;
    const rng=AhaAnalyze.mulberry32(seed),ids=[];
    // Swap two coloured paper lanterns at the very same instant.
    if(scene==='street'&&kinds.length===3&&!prev.includes('lampA')&&rng()<.28){
      const a=spot('lampA',d,true),b=spot('lampB',d,true);
      const pair=[a,b].map(s=>Object.assign(s,{kind:'sudden',cut:true,at:.64}));
      if(kinds.length===3)pair.push(Object.assign(spot('neon',d,true),{kind:'gradual'}));
      return pair;
    }
    let gi=0;
    return kinds.map((kind,i)=>{
      const sudden=kind==='sudden';
      const choices=shuffle(videos[scene][+sudden],rng)
        .sort((a,b)=>prev.includes(a)-prev.includes(b));
      if(sudden&&scene!=='beach')choices.sort((a,b)=>Number(!!defs[b].occ&&!prev.includes(b))-Number(!!defs[a].occ&&!prev.includes(a)));
      const id=choices.find(k=>fits(k,ids));
      if(!id)throw new Error('Conflicting object recipe: '+scene);
      ids.push(id);
      const s=spot(id,d,true), def=defs[id];
      s.kind=kind;
      if(sudden){s.at=def.at||+(0.52+rng()*.23).toFixed(3);s.occ=!!def.occ;s.cut=true;}
      else s.start=Math.max(s.start,gi++*.11);
      return s;
    });
  }
  function mask(poly,w,h,box){
    const c=AhaRender.makeCanvas(w,h),ctx=c.getContext('2d');
    ctx.beginPath();
    for(let i=0;i<poly.length;i+=2)ctx.lineTo((poly[i]-box[0])*w/box[2],(poly[i+1]-box[1])*h/box[3]);
    ctx.closePath();ctx.fill();
    return ctx.getImageData(0,0,w,h).data;
  }
  function rect(b,W,H,ref){
    const k=W/ref,l=H/(ref*9/16);
    const x=Math.max(0,Math.floor(b[0]*k)),y=Math.max(0,Math.floor(b[1]*l));
    return {x,y,w:Math.min(W-x,Math.ceil((b[0]+b[2])*k)-x),h:Math.min(H-y,Math.ceil((b[1]+b[3])*l)-y)};
  }
  // Weights, alpha masks and sample indices are constructed once per question.
  function compile(sp,W,H,video) {
    const def=defs[sp.t]||AhaSubjects.decode(sp.t,video); if(!def)return null;
    const ref=video?640:1024;
    const {box,op}=def, dst=rect(box,W,H,ref);
    const src=def.source?rect(def.source,W,H,ref):dst;
    const {x,y,w,h}=dst, n=w*h;
    const alpha=new Float32Array(n), lut=new Int32Array(n);
    const poly=def.poly?mask(def.poly,w,h,box):def.cut?mask(def.cut,w,h,def.source):null;
    const shadow=def.shadow?new Float32Array(n):null;
    for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++,i++){
      const u=(k+.5)/w,v=(j+.5)/h,dx=u*2-1,dy=v*2-1;
      let fx=u,fy=v;
      let a=poly?poly[i*4+3]/255:clamp(Math.min(u,1-u,v,1-v)*28);
      if(def.user){
        const edge=clamp(Math.min(u,1-u,v,1-v)*8);
        a=edge*edge*(3-2*edge);
      }
      if(op==='flip'){
        // Include the waterline and reflected shadow. Blend the reversed view
        // only in surrounding water, never across the hull itself.
        fx=1-u;
        const edge=clamp(Math.min(u,1-u)*11)*clamp(Math.min(v,1-v)*5.4);
        a=edge*edge*(3-2*edge);
      } else if(op==='stripe'){
        a*=v>.32&&v<.57||v>.74&&v<.86?1:0;
      } else if(op==='narrow'){
        fx+=dx*.27*(1-dx*dx);
        a*=clamp((1-Math.abs(dy))*3);
      } else if(op==='waist'||op==='knob'||op==='bend'){
        const env=Math.max(0,1-dx*dx)*Math.max(0,1-dy*dy);
        if(op==='waist')fx+=.36*dx*env*Math.cos(dy*3.5);
        if(op==='knob'){fy-=.39*dy*env;fx+=.21*dx*env;}
        if(op==='bend')fx+=.38*env*(1-v);

      } else if(op==='add'){
        if(def.reflect)fx=1-u;
        if(def.ellipse&&!def.cut){
          const [cx,cy,rx,ry]=def.ellipse;
          fx=(u-cx)/(2*rx)+.5;fy=(v-cy)/(2*ry)+.5;
          a=clamp((1-Math.hypot((u-cx)/rx,(v-cy)/ry))*12);
        }
        if(shadow)shadow[i]=.40*clamp(1-((u-.39)/.49)**2-((v-.83)/.16)**2);
      }
      alpha[i]=a;
      const px=Math.min(src.w-1,Math.floor(clamp(fx)*src.w)),py=Math.min(src.h-1,Math.floor(clamp(fy)*src.h));
      lut[i]=4*(py*src.w+px);
    }
    return {...dst,src,alpha,lut,shadow,op,def,kind:sp.kind,at:sp.at,start:sp.start||0,
      cut:!!sp.cut,occ:!!sp.occ,object:true};
  }
  function match(rgb,r,g,b){
    // Distance in colour and exposure. Reject pixels from the foreground.
    const dr=r-rgb[0],dg=g-rgb[1],db=b-rgb[2];
    const error=Math.max(dr,dg,db)-Math.min(dr,dg,db)+Math.abs(dr+dg+db)*.14;
    return clamp((80-error)/50);
  }
  function visible(now,i,base){
    const delta=Math.abs(now[i]-base[i])+Math.abs(now[i+1]-base[i+1])+Math.abs(now[i+2]-base[i+2]);
    return clamp((184-delta)/103);
  }
  // Only store original pixels for the chosen regions of a user's clip.
  function anchor(ctx,patches){
    const read=r=>ctx.getImageData(r.x,r.y,r.w,r.h).data;
    for(const p of patches){
      if(!p.def?.user||p.base)continue;
      p.base=read(p);
      if(needsSource(p))p.original=p.def.source?read(p.src):p.base;
    }
  }
  function apply(p,img,source,q) {
    const d=img.data, ref=source.data, {op,alpha,lut,shadow}=p;
    const remap=['swap','add','flip','waist','narrow','knob','bend'].includes(op);
    for(let i=0,n=0;n<alpha.length;n++,i+=4){
      let a=alpha[n]*q;
      if(p.base)a*=visible(d,i,p.base);
      if(shadow&&shadow[n]){const f=1-q*shadow[n];d[i]*=f;d[i+1]*=f;d[i+2]*=f;}
      if(!a)continue;
      const R=d[i],G=d[i+1],B=d[i+2];
      let r=R,g=G,b=B;
      if(remap){
        const si=lut[n];
        if(p.original)a*=visible(ref,si,p.original);
        r=ref[si];g=ref[si+1];b=ref[si+2];
        if(op==='add'&&p.def.user)a*=match(p.def.rgb,r,g,b);
        if(p.def.key==='green')a*=clamp((g-r-1)/12)*clamp((g-b)/24);
        if(p.def.key==='red')a*=clamp((r-Math.max(g,b)-12)/50);
      }else{
        const red=R-Math.max(G,B),blue=Math.min(G-R,B-R);
        switch(op){
          case 'material': {
            a*=match(p.def.rgb,R,G,B);
            const shift=.299*(R-B)+.587*(G-R)+.114*(B-G);
            r=B+shift;g=R+shift;b=G+shift;
            break;
          }
          case 'red': case 'peach': case 'petal':
            a*=clamp((red-(op==='peach'?3:6))/(op==='petal'?39:24));
            if(op==='petal'){g+=.66*(R-G);b*=.74;}
            else {r=B*.9;g+=.56*red;b=R*.87;}
            break;
          case 'matcha': {
            // Dark coffee to iced matcha. A milk base lifts the dark lower half.
            // Preserve the original ice and specular reflections.
            const light=.3*R+.6*G+.1*B;
            const u=(n%p.w+.5)/p.w,v=(Math.floor(n/p.w)+.5)/p.h;
            const shade=1-.22*v-.23*(2*u-1)**2+.07*Math.sin(7*u);
            a*=clamp((227-light)/96);
            r=100*shade+.98*light;g=132*shade+.89*light;b=64*shade+.96*light;
            break;
          }
          case 'grapefruit':
            a*=clamp((R-B-7)/45);
            r=.91*R+8;g=.44*G+.47*B;b=.22*R+.72*B;
            break;
          case 'wine':
            // Red wine to a translucent amber, including the deep shadows.
            a*=clamp((155-Math.min(G,B))/60);
            r=96+.83*R;g=64+.53*R+.45*G;b=20+.78*B;
            break;
          case 'soda':
            // Change the blue drink throughout the glass, retaining lemon and highlights.
            a*=clamp((B-R-5)/28)*clamp((B-G+18)/26);
            r=47+.93*B;g=.52*G+.3*R;b=.63*B+.27*R;
            break;
          case 'aqua':
            a*=clamp((Math.max(blue,B-R-10)-4)/24);
            r=B;g=G*.68+R*.32;b=R*.84;break;
          case 'autumn':
            if(p.def.user)a*=match(p.def.rgb,R,G,B);
            a*=clamp((G-B-4)/26)*clamp((G-R+12)/26);
            r=G*1.36+12;g=G*.70;b=B*.90;break;
          case 'brew': {
            // Imports: change a drink-like region into a different drink.
            // Warm/dark liquids (coffee, juice) become matcha-like; cool ones become berry-like.
            // Keeps shading and lets bright ice/specular highlights stay untouched.
            a*=match(p.def.rgb,R,G,B);
            const light=.3*R+.6*G+.1*B;
            a*=clamp((236-light)/100);
            if(R-B>18){r=34+.42*light;g=62+.52*light;b=24+.34*light;}
            else{r=88+.50*light;g=20+.28*light;b=52+.42*light;}
            break;
          }
          case 'stripe': r=R*.73;g=G*.21;b=B*.25;break;
          case 'fabric': r=R*.58;g=G*.92;b=B*1.15+12;break;
          case 'lights':case 'parasols':
            a*=clamp((Math.max(R,G,B)-Math.min(R,G,B)-13)/40);
            r=G;g=B;b=R;break;
        }
      }
      d[i]=R+(r-R)*a;d[i+1]=G+(g-G)*a;d[i+2]=B+(b-B)*a;
    }
  }
  function region(full,W,r){
    const out=new ImageData(r.w,r.h);
    for(let row=0;row<r.h;row++){
      const i=((r.y+row)*W+r.x)*4;
      out.data.set(full.data.subarray(i,i+4*r.w),4*r.w*row);
    }
    return out;
  }
  function still(full,W,H,sp){
    const p=compile(sp,W,H,false);
    if(!p)return null;
    const img=region(full,W,p);
    apply(p,img,region(full,W,p.src),1);
    const c=AhaRender.makeCanvas(p.w,p.h);c.getContext('2d').putImageData(img,0,0);
    return {canvas:c,x:p.x,y:p.y,cx:sp.x*W,cy:sp.y*H,rr:sp.r*W,start:p.start};
  }
  function needsSource(p){
    return p.object && ['add','swap','flip','waist','narrow','knob','bend'].includes(p.op);
  }
  function draw(ctx,p,a,read,target){
    let img;
    if(target){
      // Keep the original immutable while it is still needed for a swap or flip.
      img=p.buffer||(p.buffer=new ImageData(p.w,p.h));
      img.data.set(target.data);
    }else img=ctx.getImageData(p.x,p.y,p.w,p.h);
    const source=read||img;
    apply(p,img,source,a);
    ctx.putImageData(img,p.x,p.y);
  }
  window.AhaObjects={defs,photos,videos,photo,video,alignDrinks,still,compile,draw,anchor,needsSource};
})();
