// Original pixel tiles, orthographic cutaway. Coordinates follow the game's adjacency list.
const biomes=[
 ['#17132a','#52476e','#302a48','#9e70fe','#dfafff'],
 ['#162639','#91a8b6','#4e6272','#fa622b','#ffe6bd'],
 ['#091b23','#365564','#203340','#17c8c2','#96ffff'],
 ['#1c362d','#ab683b','#69432c','#b1c34a','#ffdc70'],
 ['#182031','#817e89','#4a485d','#7c97bd','#fee3a1']]
const cache=new Map()
export const xy=s=>[100+s%2*200,76+Math.floor(s/2)*152]
export function corridor(u,v){
 const [x,y]=xy(u),[a,b]=xy(v)
 return x===a||y===b?[[x,y],[a,b]]:[[x,y],[200,y],[200,b],[a,b]]
}
export function drawMap(idx,cells,nodes,edges,levels,hazards){
 const key=idx+':'+levels.join('')
 if(cache.has(key))return cache.get(key)
 const canvas=document.createElement('canvas')
 canvas.width=400;canvas.height=456
 const c=canvas.getContext('2d')
 const [base,wall,floor,accent,spark]=biomes[idx]
 let seed=8279+idx*103
 const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(n*seed/4294967296)}
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 const glow=(x,y,r,color)=>{
  let grad=c.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,'transparent')
  c.globalCompositeOperation='lighter';rect(x-r,y-r,r*2,r*2,grad);c.globalCompositeOperation='source-over'
 }
 function block(x,y,w,h,z,color){
  rect(x+2,y+3,w,h,'#0006');rect(x,y,w,h,color);rect(x,y,w,h,'#0007')
  rect(x,y-z,w,h,color);rect(x,y-z,w,1,'#fff5');rect(x,y-z,1,h,'#fff2')
  rect(x+w-2,y-z,2,h,'#0003');rect(x,y+h-z-1,w,1,'#0006')
  for(let i=0;i<w*h/28;i++)rect(x+rand(w-2),y-z+rand(h-1),2,2,rand(2)?'#fff2':'#0002')
 }
 function lamp(x,y,color='#ff9c31'){
  rect(x-2,y-8,5,13,'#3f2116');rect(x-4,y-12,9,8,color);rect(x-2,y-14,5,7,'#ffefac')
  glow(x,y-8,32,color+'aa');glow(x,y-8,14,color)
 }
 function chest(x,y){
  block(x,y,25,14,11,'#b96c26');rect(x,y-10,25,3,'#ffe087');rect(x,y+4,25,3,'#291c1a')
  rect(x+10,y+3,5,7,'#ffc557');rect(x+11,y+4,3,3,'#fff4c5')
 }
 function stair(x,y){
  for(let j=0;j<5;j++)block(x,y+j*6,29,6,10-j*2,wall)
 }
 function bed(x,y,med){
  block(x,y,23,33,7,med?'#a8d9d0':'#a43735');rect(x+2,y-6,19,9,'#eee6d7')
  if(med){rect(x+9,y+7,5,15,'#a23031');rect(x+4,y+12,15,5,'#a23031')}
 }
 function pool(x,y){
  block(x,y,65,36,3,wall);rect(x+4,y+1,57,27,'#246491')
  for(let i=0;i<33;i++)rect(x+5+rand(45),y+2+rand(23),10,2,rand(2)?'#41bed1':'#214879')
  glow(x+34,y+15,35,'#15bade66')
 }
 function plants(x,y){
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
   let a=x+i*14,b=y+j*17
   block(a,b,14,16,4,'#67412a')
   for(let k=0;k<6;k++){
    const h=rand(10)+6
    rect(a+rand(12),b+4-h,3,h,['#cfb039','#79a82f','#9eda46','#e8ce61'][rand(4)])
   }
  }
 }
 function door(x,y,col){
  for(let k=0;k<4;k++)block(x+10*k,y-6,10,29,12,col)
  for(let k of [0,30])block(x+k,y-3,10,26,13,wall)
  rect(x+10,y-13,20,27,'#120e19')
  for(let k=0;k<4;k++)rect(x+11+5*k,y-13,2,26,'#917457')
  block(x-3,y-12,46,8,10,wall);rect(x+8,y-2,24,3,'#e8ac58')
 }
 function furniture(id){
  switch(id){
   case 'gate':case 'upper':case 'north':
    door(-20,-20,wall);stair(-14,2)
    for(const x of [-48,34]){block(x,-14,14,23,14,wall);lamp(x+6,-22)}
    break
   case 'hall':case 'barracks':
    bed(-51,-18,false);bed(30,-18,false);block(-16,-12,32,23,8,'#9c6034')
    rect(-11,-16,18,13,'#edd9a8');rect(-7,-12,11,3,'#937950');lamp(10,-11)
    break
   case 'farm':case 'field':
    rect(-6,-32,12,58,'#4190ae');plants(-62,-15);plants(8,-15)
    break
   case 'store':case 'cellar':
    chest(-53,-23);chest(-22,-23);chest(-39,1)
    if(id==='cellar')stair(19,-14)
    else for(let j=0;j<3;j++)block(18+j%2*17,-18+15*Math.floor(j/2),17,16,10,'#ba933c')
    break
   case 'portal':
    stair(-15,2);block(-33,-29,66,35,9,'#151421')
    rect(-25,-31,50,29,idx?'#922e1d':'#53259d')
    for(let i=0;i<65;i++)rect(rand(46)-24,rand(26)-31,3,3,rand(2)?accent:spark)
    glow(0,-13,52,accent+'ab');break
   case 'cistern':
    pool(-33,-21);block(-50,-14,15,20,10,wall);rect(-42,-16,14,5,'#67def9');break
   case 'library':
    for(let j=0;j<3;j++)for(let x=-48;x<48;x+=5){
     rect(x,-40+j*11,4,10,['#ca5e42','#bca35d','#209695','#b47c98'][rand(4)])
     rect(x,-31+j*11,5,3,'#754628')
    }
    block(-22,5,44,18,8,'#794325');rect(-12,0,11,10,'#e9d3ab');rect(1,0,11,10,'#fff1c1');break
   case 'wool':
    for(let i=0;i<5;i++)for(let j=0;j<2;j++)block(i*18-45,j*18-19,18,18,5,(i+j)%2?'#b4b9ab':'#ecdfd0')
    break
   case 'lower':
    stair(-15,-14)
    for(let x of [-45,28]){block(x,-8,19,19,12,'#0a2025');for(let j=0;j<7;j++)rect(x+rand(17),-rand(19)-15,3,12,accent);glow(x,-13,20,accent+'80')}
    break
   case 'lookout':
    for(let x of [-34,22])for(let y of [-18,13])block(x,y,11,11,20,'#85502b')
    block(-37,-21,74,23,11,'#996537');stair(-14,0);break
   case 'infirmary':bed(-44,-20,true);bed(-12,-20,true);chest(23,-14);break
   case 'quarantine':door(-40,-12,wall);bed(18,-15,true);break
   case 'crypt':
    for(let x of [-47,-12,23]){block(x,-18,24,36,9,'#595567');rect(x+10,-22,4,20,'#b3ab99');rect(x+5,-16,14,4,'#b3ab99')}
  }
 }
 // Terrain, with a different rock seam or surface biome for each scenario.
 rect(0,0,400,456,base)
 for(let y=0;y<456;y+=12)for(let x=0;x<400;x+=12){
  let seam=Math.abs(x-200-130*Math.sin(y/53+idx))<16
  rect(x,y,12,12,seam?accent:wall);rect(x,y,12,12,seam?'#0008':'#000a')
  for(let i=0;i<6;i++)rect(x+rand(11),y+rand(11),3,3,rand(2)?'#fff1':'#0004')
  if(rand(15)===0)block(x,y,10,10,4,base)
 }
 rect(0,0,400,456,'#04081865')
 const sides=nodes.map(()=>new Set())
 edges.forEach(([a,b])=>{
  const p=corridor(cells[a],cells[b])
  for(const [i,from,to] of [[a,p[0],p[1]],[b,p.at(-1),p.at(-2)]]){
   sides[i].add(to[0]>from[0]?'r':to[0]<from[0]?'l':to[1]>from[1]?'b':'t')
  }
  for(const [width,color] of [[36,'#05070e'],[32,wall],[24,'#151521'],[18,floor]]){
   c.lineWidth=width;c.strokeStyle=color;c.beginPath();p.forEach(([x,y])=>c.lineTo(x,y));c.stroke()
  }
 })
 nodes.forEach(({id},i)=>{
  seed=9873+i*37+idx*361
  const [x,y]=xy(cells[i]),doors=sides[i],state=levels[i]
  c.save();c.translate(x,y)
  rect(-83,-64,166,133,'#03060c')
  for(let r=-5;r<5;r++)for(let k=-4;k<4;k++){
   rect(r*14,k*12,13,11,floor);rect(r*14,k*12,13,11,rand(2)?'#ffffff13':'#0002')
   for(let j=0;j<4;j++)rect(r*14+rand(11),k*12+rand(9),3,2,'#0003')
  }
  for(let a=-80;a<80;a+=16)for(const [dir,b] of [['t',-52],['b',52]]){
   if(doors.has(dir)&&Math.abs(a+8)<16){rect(a,b-9,16,22,floor);rect(a,b,16,3,'#bc874e');continue}
   block(a,b-6,16,14,7,wall)
  }
  for(let b=-48;b<48;b+=12)for(const [dir,a] of [['l',-80],['r',68]]){
   if(doors.has(dir)&&Math.abs(b+6)<12){rect(a,b,12,12,floor);rect(a+5,b,3,12,'#c89756');continue}
   block(a,b,12,12,8,wall)
  }
  for(let a of [-80,64])for(let b of [-49,48])block(a,b,16,16,13,wall)
  furniture(id)
  if(hazards.includes(i)||state===1){
   for(let k=0;k<8;k++)rect(56-k*3,4+k*3+rand(4),5,4,'#140e14')
   if(state===3)for(let k=0;k<3;k++)block(39,6+k*6,22,6,2,'#ae7b45')
   else for(let k=0;k<6;k++)block(40+rand(22),9+rand(16),6,6,3,wall)
  }
  if(state===1){rect(-66,-43,132,82,'#49081238');glow(49,17,45,'#e42112bb')}
  for(const a of [-61,61])lamp(a,-19,state===3?'#4effbe':state===1?'#ff4422':idx===2?'#19c6cf':'#ff942b')
  if(state===2)chest(29,9)
  c.restore()
 })
 const url=canvas.toDataURL()
 if(cache.size>12)cache.clear()
 cache.set(key,url)
 return url
}
