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
  // ===== v1.0.8: every changeable thing in the bundled photos =====
  // room — the cat (turn around / ginger), ukulele, teapot, tea cups, dish, shoji paper,
  // garden foliage, a book leaves the shelf, shelf pot, back cushion, sliding door, plant pot.
  const catPoly=[640,512,645,490,660,476,690,465,720,464,750,470,775,478,793,483,792,520,775,540,740,548,690,548,655,540,640,528];
  define('catFlip',[636,462,160,88],'flip');
  define('catGinger',[636,462,160,88],'ginger',{poly:catPoly});
  // v1.0.9: the room cat also turns its face (head tilt) and shifts its pose (body turn / paw reach).
  define('catHeadTilt',[718,462,100,80],'tilt',{ang:.30,dir:1});
  define('catBodyTurn',[636,462,160,88],'tilt',{ang:.12,dir:-1});
  define('catPawsBend',[688,512,120,40],'bend');
  define('ukulele',[710,258,54,136],'waist');
  // v1.0.10: room objects also grow / shrink / move / brighten / darken (inverse pairs)
  define('ukuleleGrow',[703,241,68,170],'grow',{source:[710,258,54,136],soft:.12});
  define('ukuleleShrink',[710,258,54,136],'shrink',{source:[703,241,68,170],soft:.12});
  define('teapotGrow',[484,325,68,62],'grow',{source:[492,332,52,48],soft:.12});
  define('teapotShrink',[492,332,52,48],'shrink',{source:[484,325,68,62],soft:.12});
  define('teapot',[492,332,52,48],'knob');
  define('cupL',[518,352,30,28],'swap',{source:[548,348,24,28],pair:1,poly:[520,355,528,353,546,353,549,356,548,378,544,381,526,381,520,376]});
  define('cupR',[548,348,24,28],'swap',{source:[518,352,30,28],pair:1,poly:[550,350,556,349,569,349,572,352,571,374,566,377,553,377,549,373]});
  define('dish',[572,372,98,24],'erase',{fill:[50,0],poly:[574,374,620,374,618,392,576,392]});
  define('shojiPaper',[58,14,184,380],'tint',{rgb:[216,205,192],to:[255,200,190]});
  define('shojiPaperR',[430,52,92,320],'tint',{rgb:[180,163,136],to:[255,190,170]});
  define('garden',[236,52,192,336],'autumn');
  define('bookGone1',[552,300,40,52],'erase',{fill:[14,0],poly:[552,304,566,304,566,350,552,350]});
  define('bookGone2',[658,246,44,48],'erase',{fill:[14,0],poly:[660,252,674,252,674,292,660,292]});
  define('bookGone3',[654,200,44,44],'erase',{fill:[-13,0],poly:[668,202,682,202,682,240,668,240]});
  define('shelfPot',[640,164,22,24],'tint',{rgb:[70,55,45],to:[168,105,80]});
  define('cushion2',[590,400,152,64],'fabric');
  define('fusuma',[800,28,222,372],'tint',{rgb:[190,172,150],to:[250,200,210]});
  define('potTint',[344,336,76,72],'tint',{rgb:[140,113,84],to:[120,150,200]});
  // cafe — the orange cat (turn around / turn pale), potted palm, right bushes, second flower, cloud, sea, pot.
  define('catCafeFlip',[553,415,264,112],'flip');
  define('catCafeCool',[553,415,264,112],'tint',{rgb:[205,150,98],to:[200,205,215]});
  // v1.0.9: the cafe cat also turns its face (head tilt) and shifts its pose (body turn).
  define('catCafeHeadTilt',[720,436,114,90],'tilt',{ang:.24,dir:-1});
  define('catCafeTurn',[556,416,258,112],'tilt',{ang:.16,dir:1});
  define('palmPot',[432,100,92,215],'autumn');
  define('bushRight',[860,200,164,215],'autumn');
  define('bouquet2',[212,220,84,78],'petal');
  // v1.0.10: cafe clouds also change in a way you can see at a glance (消える / 大きく / 小さく / 左へ移動)
  define('cloudA',[733,27,80,35],'erase',{source:[640,60,80,35],soft:.2});              // 雲が消える (was a subtle knob warp)
  define('cafeCloudGrow',[719,21,108,47],'grow',{source:[733,27,80,35],soft:.15});       // 雲が大きくなる
  define('cafeCloudShrink',[733,27,80,35],'shrink',{source:[719,21,108,47],soft:.15});   // 雲が小さくなる
  define('cafeCloudMoveL',[812,112,150,46],'move',{source:[862,112,150,46]});          // 雲が左へ移動
  define('juiceGrow',[380,276,90,144],'grow',{source:[390,292,69,111],soft:.12});        // ジュースが大きくなる
  define('juiceShrink',[390,292,69,111],'shrink',{source:[380,276,90,144],soft:.12});    // ジュースが小さくなる
  define('lagoon',[520,185,504,90],'tint',{rgb:[121,169,185],to:[70,115,220],soft:.1});
  define('cafePot',[452,315,62,62],'tint',{rgb:[150,110,80],to:[95,140,205]});
  // beach — red parasol, island, cloud (left shape / new cloud), boat hull, rocks, two more blooms, left palms, sea.
  // v1.0.10: clouds & the island change in ways you can spot at a glance (消える / 発生 / 移動 / 大きく / 小さく / 入れ替わる),
  // and every clear change is paired with its opposite direction in the same scene.
  define('parasolRed',[176,300,74,28],'material',{nomatch:true,sat:35});
  define('island',[452,236,148,50],'autumn');                                   // colour: green island → autumn orange
  define('islandGone',[446,230,160,58],'erase',{source:[602,230,160,58],soft:.04});       // 島が消える（代わりに小さな岩と海）
  define('islandGrow',[426,227,200,68],'grow',{source:[452,236,148,50],soft:.1});        // 島が大きくなる
  define('islandShrink',[452,236,148,50],'shrink',{source:[426,227,200,68],soft:.1});    // 島が小さくなる
  define('islandMove',[452,232,268,54],'move',{source:[332,232,268,54]});               // 島が右へ移動
  define('islandNew',[788,236,148,50],'add',{source:[452,236,148,50],soft:.14});        // 新しい島が発生
  define('cloudLeft',[536,48,128,70],'erase',{source:[655,48,128,70],soft:.04});        // 雲が消える (was a subtle waist warp)
  define('cloudNew',[620,100,150,80],'add',{source:[382,70,150,80],ellipse:[.5,.5,.47,.42],key:'white'});
  define('cloudGrow',[543,162,130,66],'grow',{source:[558,170,100,50],soft:.1});       // 雲が大きくなる
  define('cloudShrink',[558,170,100,50],'shrink',{source:[538,158,130,66],soft:.15});   // 雲が小さくなる
  define('cloudMove',[556,63,138,42],'move',{source:[496,63,138,42]});                  // 雲が右へ移動
  define('cloudMoveL',[498,63,138,42],'move',{source:[556,63,138,42]});                 // 雲が左へ移動
  define('ballGrow',[273,379,44,44],'grow',{source:[279,385,32,32],soft:.1});            // ビーチボールが大きくなる
  define('ballShrink',[279,385,32,32],'shrink',{source:[273,379,44,44],soft:.1});         // 小さくなる
  define('parasolLighter',[213,311,94,37],'lighter',{poly:[214,342,234,325,249,317,260,315,276,317,296,325,305,335,282,340,252,343]});
  define('parasolDarker',[213,311,94,37],'darker',{poly:[214,342,234,325,249,317,260,315,276,317,296,325,305,335,282,340,252,343]});
  define('boatHull',[548,340,215,58],'tint',{rgb:[176,62,45],to:[62,108,192],tol:150});
  define('rocks',[368,260,64,38],'knob');
  define('hibiscus2',[189,418,52,52],'petal');
  define('hibiscus3',[274,444,52,64],'petal');
  define('bushLeft',[0,118,135,250],'autumn');
  define('lagoonBeach',[600,285,400,180],'tint',{rgb:[110,200,200],to:[72,135,215],soft:.18});
  // street — people's clothes, awnings, tile roofs, palm, left plants, fruit stand, parasol, roof shisa.
  define('shirtWhite',[405,358,46,56],'tint',{rgb:[235,232,225],to:[255,205,80],tol:90});
  define('womanTop',[458,372,48,60],'tint',{rgb:[225,220,210],to:[120,195,235],tol:90});
  define('blackTee',[535,357,40,62],'ginger');
  define('womanTopR',[570,368,42,60],'tint',{rgb:[230,228,222],to:[255,160,190],tol:90});
  define('awningRed',[178,222,146,62],'material',{nomatch:true,sat:35,poly:[178,222,322,256,322,282,181,244]});
  define('stripeAwning',[900,210,124,62],'material',{nomatch:true,sat:35});
  define('roofLeft',[0,150,320,116],'material',{nomatch:true,sat:28,poly:[0,155,165,152,320,205,320,262,200,225,150,212,0,205]});
  define('roofRight',[840,80,184,120],'material',{nomatch:true,sat:30});
  define('palmRight',[750,300,150,58],'autumn');
  define('plantsLeft',[0,280,90,180],'autumn');
  define('fruitStand',[220,395,140,120],'material',{nomatch:true,sat:45});
  define('streetUmbrella',[612,297,80,36],'tint',{rgb:[150,55,70],to:[70,130,200],tol:100});
  define('roofShisa',[783,148,42,42],'flip');
  // v1.0.10: street clouds (消える / 発生 / 移動 / 小さく) and azalea bush (大きく / 小さく / 明るく / 暗く)
  define('streetCloudGone',[448,48,62,52],'erase',{source:[570,4,62,52],soft:.18});
  define('streetCloudNew',[512,18,62,52],'add',{source:[448,48,62,52],soft:.16});
  define('streetCloudMove',[448,48,126,52],'move',{source:[384,48,126,52],obj:[448,48,62,52],dx:64,dy:0,clean:[570,4,62,52],soft:.14});
  define('streetCloudShrink',[448,48,62,52],'shrink',{source:[430,34,98,80],soft:.1});
  define('azaleaGrow',[674,35,145,148],'grow',{source:[686,48,121,123],soft:.12});
  define('azaleaShrink',[686,48,121,123],'shrink',{source:[674,35,145,148],soft:.12});
  // harbor — lighthouse, boats, palm, croton, roofs, sunset sky, extra bloom, sea.
  define('lighthouse',[318,146,34,88],'tint',{rgb:[215,200,185],to:[255,150,140],tol:110,poly:[329,148,343,148,344,170,349,233,320,233,326,170]});
  define('smallBoat',[276,292,112,30],'flip');
  define('boatLeft',[306,272,104,32],'flip');
  define('bigBoat',[386,338,160,74],'flip');
  define('midBoat',[524,320,118,58],'flip');
  define('rightBoat',[566,274,194,74],'flip');
  define('farBoat',[636,254,120,38],'flip');
  define('palmHarbor',[795,185,229,240],'autumn');
  define('croton',[780,340,150,90],'autumn');
  define('houseRoof',[840,164,66,36],'material',{nomatch:true,sat:30});
  define('houseRoof2',[976,160,48,32],'material',{nomatch:true,sat:30});
  // v1.0.10: harbor gets a swap pair (two roofs exchange), boat scale changes and sky light/dark
  define('roofSwapA',[840,164,66,36],'swap',{source:[976,160,48,32],pair:1});
  define('roofSwapB',[976,160,48,32],'swap',{source:[840,164,66,36],pair:1});
  define('bigBoatGrow',[366,329,200,92],'grow',{source:[386,338,160,74],soft:.12});
  define('bigBoatShrink',[386,338,160,74],'shrink',{source:[366,329,200,92],soft:.12});
  define('harborSky',[0,0,520,120],'tint',{rgb:[238,170,130],to:[185,140,205],tol:140,soft:.22});
  define('extraHibiscus',[556,468,74,74],'add',{source:[627,462,105,102],key:'red'});
  define('harborSea',[0,175,330,85],'tint',{rgb:[150,120,100],to:[90,130,185],tol:140,soft:.2});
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
    cafe:['juice','iced','petals','vase','bouquet2','catCafeFlip','catCafeCool','catCafeHeadTilt','catCafeTurn','palmPot','bushRight','cloudA','lagoon','cafePot',['glassA','glassB'],'cafeCloudGrow','cafeCloudShrink','cafeCloudMoveL','juiceGrow','juiceShrink'],
    beach:['skiff','ball','hibiscus','parasol','extraBloom','parasolRed','island','cloudLeft','cloudNew','boatHull','rocks','hibiscus2','hibiscus3','bushLeft','lagoonBeach','islandGone','islandGrow','islandShrink','islandMove','islandNew','cloudGrow','cloudShrink','cloudMove','cloudMoveL','ballGrow','ballShrink','parasolLighter','parasolDarker'],
    room:['leaf','cup','plant','door','mat','catFlip','catGinger','catHeadTilt','catBodyTurn','catPawsBend','ukulele','teapot','shojiPaper','shojiPaperR','garden','bookGone1','bookGone2','bookGone3','shelfPot','cushion2','fusuma','potTint','dish','ukuleleGrow','ukuleleShrink','teapotGrow','teapotShrink',['booksA','booksB'],['cupL','cupR']],
    harbor:['beacon','boatCabin','palm','lily','lighthouse','smallBoat','boatLeft','bigBoat','midBoat','rightBoat','farBoat','palmHarbor','croton','houseRoof','houseRoof2','harborSky','extraHibiscus','harborSea','bigBoatGrow','bigBoatShrink',['roofSwapA','roofSwapB']],
    street:['sign','azalea','newFlower','lantern','shirtWhite','womanTop','blackTee','womanTopR','awningRed','stripeAwning','roofLeft','roofRight','palmRight','plantsLeft','fruitStand','streetUmbrella','roofShisa',['shisaL','shisaR'],'streetCloudGone','streetCloudNew','streetCloudMove','streetCloudShrink','azaleaGrow','azaleaShrink']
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
  // v1.0.10: move / grow / shrink join the geometric families (paired with colour changes in every puzzle).
  const geometric=new Set(['add','flip','waist','narrow','knob','bend','swap','erase','tilt','move','movel','mover','grow','shrink']);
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
  function areaTier(id) {
    const b=defs[id].box, a=(b[2]||1)*(b[3]||1);
    return a>6000?1:a>2200?2:3; // larger target = easier to notice
  }
  function photo(scene,d,n,seed,avoid=[]){
    const pool=photos[scene];if(!pool||n>5)return null;
    const rng=AhaAnalyze.mulberry32(seed);
    const used=avoid.map(s=>s.t);
    const singles=pool.filter(i=>typeof i==='string');
    const pairs=pool.filter(Array.isArray);
    let ids=[];
    if(pairs.length&&n>=2){
      // Several swap pairs per scene: rotate the list by the seed, skip the last answer's pair.
      const rot=pairs.slice(Math.floor(rng()*pairs.length));
      const p=rot.concat(pairs).find(q=>!used.includes(q[0]));
      if(p&&(!used.length?rng()<.45:true))ids=p.slice();
    }
    const subtle=(d&&d.subtle)||0;
    // v1.0.8: higher levels lean toward smaller, less obvious targets, while keeping every play random.
    const weight=id=>{
      const t=areaTier(id);
      if(subtle>=3)return t===3?3.2:t===2?1.7:0.8;
      if(subtle===2)return t===3?2.2:t===2?1.5:1.0;
      if(subtle===1)return t===3?1.4:t===2?1.2:1.0;
      return 1;
    };
    const shuffleW=rng2=>singles.map(id=>({id,k:Math.pow(rng2(),1/weight(id))})).sort((a,b)=>b.k-a.k).map(o=>o.id);
    const order=shuffleW(rng).sort((a,b)=>used.includes(a)-used.includes(b));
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
    let src=def.source?rect(def.source,W,H,ref):dst;
    // v1.0.10: a refined `move` (def.obj + def.clean) samples from two places: the shifted content
    // and a clean background patch for the vacated part — both live in one union source rect.
    let union=null;
    if((op==='move'||op==='movel'||op==='mover')&&def.clean&&def.obj){
      const s=rect(def.source,W,H,ref), c=rect(def.clean,W,H,ref);
      const ux=Math.min(s.x,c.x), uy=Math.min(s.y,c.y);
      union={x:ux,y:uy,w:Math.max(s.x+s.w,c.x+c.w)-ux,h:Math.max(s.y+s.h,c.y+c.h)-uy};
      src=union;
    }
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
      } else if(op==='tilt'){
        // v1.0.9: tilt / turn the patch a little around its centre (cat head tilt, paw shift).
        const ang=(def.ang||.22)*(def.dir||1),ca=Math.cos(ang),sa=Math.sin(ang);
        const nx=dx*ca-dy*sa,ny=dx*sa+dy*ca;
        fx=(nx+1)/2; fy=(ny+1)/2;
        const e2=clamp(Math.min(u,1-u)*10)*clamp(Math.min(v,1-v)*10);
        a=e2*e2*(3-2*e2);
      } else if(op==='erase'){
        // v1.0.8: an object quietly disappears — masked pixels sample a nearby clean surface.
        // v1.0.9: uploaded photos carry that clean surface as the recipe's source box.
        // v1.0.10: a source box (same size) is copied 1:1 into the box; fill shifts within the box.
        if(def.fill){ fx=u+def.fill[0]/(box[2]||1); fy=v+def.fill[1]/(box[3]||1); }
        else { fx=u; fy=v; }
      } else if(op==='move'||op==='movel'||op==='mover'||op==='grow'||op==='shrink'){
        // v1.0.10: resample the recipe's source rect into the box (1:1 relative) with a soft edge.
        //   grow   : box larger than source  → the object gets bigger
        //   shrink : box smaller than source → the object gets smaller
        //   move   : box = old+new position, source = the box shifted back → the object shifts
        const e4=clamp(Math.min(u,1-u,v,1-v)*14);
        a=e4*e4*(3-2*e4);
      } else if(op==='stripe'){
        a*=v>.32&&v<.57||v>.74&&v<.86?1:0;
      } else if(op==='narrow'){
        fx+=dx*.30*(1-dx*dx);
        a*=clamp((1-Math.abs(dy))*3);
      } else if(op==='waist'||op==='knob'||op==='bend'){
        const env=Math.max(0,1-dx*dx)*Math.max(0,1-dy*dy);
        if(op==='waist')fx+=.40*dx*env*Math.cos(dy*3.5);
        if(op==='knob'){fy-=.44*dy*env;fx+=.24*dx*env;}
        if(op==='bend')fx+=.42*env*(1-v);

      } else if(op==='add'){
        if(def.reflect)fx=1-u;
        if(def.ellipse&&!def.cut){
          const [cx,cy,rx,ry]=def.ellipse;
          fx=(u-cx)/(2*rx)+.5;fy=(v-cy)/(2*ry)+.5;
          a=clamp((1-Math.hypot((u-cx)/rx,(v-cy)/ry))*12);
        }
        if(shadow)shadow[i]=.40*clamp(1-((u-.39)/.49)**2-((v-.83)/.16)**2);
      }
      if(def.soft)a*=clamp(Math.min(u,1-u,v,1-v)/def.soft);
      alpha[i]=a;
      if(union){
        // refined move: moved object → shifted source (same u,v); vacated part → clean patch
        const kx=W/ref, ky=H/(ref*9/16), ob=def.obj, mx=def.dx||0, my=def.dy||0;
        const ax=box[0]+u*box[2], ay=box[1]+v*box[3];
        const px0=ax-mx, py0=ay-my;
        let tx, ty;
        if(px0>=ob[0]&&px0<ob[0]+ob[2]&&py0>=ob[1]&&py0<ob[1]+ob[3]){ tx=px0*kx; ty=py0*ky; }
        else {
          const cxr=def.clean[0]+clamp(ax-ob[0],0,ob[2]-1);
          const cyr=def.clean[1]+clamp(ay-ob[1],0,ob[3]-1);
          tx=cxr*kx; ty=cyr*ky;
        }
        const lx=Math.min(union.w-1,Math.max(0,Math.floor(tx-union.x)));
        const ly=Math.min(union.h-1,Math.max(0,Math.floor(ty-union.y)));
        lut[i]=4*(ly*union.w+lx);
        continue;
      }
      const px=Math.min(src.w-1,Math.floor(clamp(fx)*src.w)),py=Math.min(src.h-1,Math.floor(clamp(fy)*src.h));
      lut[i]=4*(py*src.w+px);
    }
    return {...dst,src,alpha,lut,shadow,op,def,kind:sp.kind,at:sp.at,start:sp.start||0,
      cut:!!sp.cut,occ:!!sp.occ,object:true};
  }
  function match(rgb,r,g,b,tol){
    // Distance in colour and exposure. Reject pixels from the foreground.
    const T=tol||80;
    const dr=r-rgb[0],dg=g-rgb[1],db=b-rgb[2];
    const error=Math.max(dr,dg,db)-Math.min(dr,dg,db)+Math.abs(dr+dg+db)*.14;
    return clamp((T-error)/(T*.62));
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
    const remap=['swap','add','flip','waist','narrow','knob','bend','erase','tilt','move','movel','mover','grow','shrink'].includes(op);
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
        if(p.def.key==='flower')a*=clamp((Math.max(r,b)-g-8)/40);
        if(p.def.key==='white')a*=clamp((Math.min(r,g,b)-140)/60);
      }else{
        const red=R-Math.max(G,B),blue=Math.min(G-R,B-R);
        switch(op){
          case 'material': {
            if(!p.def.nomatch)a*=match(p.def.rgb,R,G,B);
            if(p.def.sat)a*=clamp((Math.max(R,G,B)-Math.min(R,G,B)-p.def.sat)/28);
            const shift=.299*(R-B)+.587*(G-R)+.114*(B-G);
            r=B+shift;g=R+shift;b=G+shift;
            break;
          }
          case 'ginger': {
            // v1.0.8: a dark coat (black cat, dark trousers) warms into ginger-brown fur.
            const light=.3*R+.6*G+.1*B;
            a*=clamp((104-light)/52);
            if(p.def.user)a*=match(p.def.rgb,R,G,B);
            r=44+2.35*light+.35*R;g=24+1.28*light+.22*G;b=12+.6*light+.12*B;
            break;
          }
          case 'tint': {
            // v1.0.8: wash the region toward a target colour, keeping its shading (paper, sea, roof, cloth).
            a*=match(p.def.rgb,R,G,B,p.def.tol||80);
            const light=.3*R+.6*G+.1*B,ml=Math.max(1,.3*p.def.rgb[0]+.6*p.def.rgb[1]+.1*p.def.rgb[2]);
            const k=light/ml,to=p.def.to||[255,255,255];
            r=to[0]*k;g=to[1]*k;b=to[2]*k;
            break;
          }
          case 'red': case 'peach': case 'petal':
            a*=clamp((red-(op==='peach'?3:6))/(op==='petal'?39:24));
            if(op==='petal'&&p.def.user)a*=match(p.def.rgb,R,G,B);
            if(op==='petal'){g+=.66*(R-G);b*=.74;}
            else {r=B*.9;g+=.56*red;b=R*.87;}
            break;
          case 'fabric':
            if(p.def.user)a*=match(p.def.rgb,R,G,B);
            r=R*.58;g=G*.92;b=B*1.15+12;break;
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
          case 'lighter': case 'darker': {
            // v1.0.10: 明るくなる ⇔ 暗くなる (inverse pair). Lift toward white or deepen the object's colour.
            if(p.def.user)a*=match(p.def.rgb,R,G,B,120);
            if(op==='lighter'){r=R+(255-R)*.40;g=G+(255-G)*.40;b=B+(255-B)*.40;}
            else{r=R*.56;g=G*.56;b=B*.56;}
            break;
          }
          case 'stripe': r=R*.73;g=G*.21;b=B*.25;break;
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
    return p.object && ['add','swap','flip','waist','narrow','knob','bend','erase','move','movel','mover','grow','shrink'].includes(p.op);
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
