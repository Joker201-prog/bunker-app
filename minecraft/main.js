import {drawMap,corridor} from './blocks'
import * as E from './engineQA/game/engine'
import {applyAction} from './engineQA/game/actions'
import {I,brand} from './icons'
const app=document.querySelector('#app'),d=document.querySelector('dialog')
const names={profession:'Профессия',biology:'Биология',health:'Здоровье',phobia:'Фобия',character:'Характер',hobby:'Хобби',fact:'Факт',baggage:'Багаж',special:'Особое условие'}
import {getLibrary} from './engineQA/data/libraries'
const events=getLibrary('minecraft').catastrophes
let chosen=-1
let n=8,g,me,ev,sh,art,user='Игрок'
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const btn=(a,t,cl='')=>'<button class="'+cl+'" data-a="'+a+'">'+t+'</button>'
const img=(id,cl='')=>'<img alt="" class="'+cl+'" src="'+images[id]+'">'
const hero=(pic,top,title,cl='')=>'<div class="hero '+cl+'">'+img(pic)+'<label>'+top+'</label><h2>'+title+'</h2></div>'
const primary=(a,t)=>btn(a,t+I('right'),'primary')
const list=arr=>arr.map(x=>'<div class="box">'+esc(x)+'</div>').join('')
const modal=(title,body,foot='')=>{
 d.innerHTML='<header><h3 class="grow">'+title+'</h3>'+btn('close',I('close'))+'</header><main>'+body+'</main>'+(foot?'<footer>'+foot+'</footer>':'')
 if(!d.open)d.showModal()
}
function setup(){
 g=null
 app.innerHTML='<header>'+brand()+'<h3 class="grow">УБЕЖИЩЕ</h3>'+btn('return',I('back')+' Меню')+'</header><main>'+
 hero('mc'+Math.max(0,chosen),'Локальная партия · 5 сценариев','<h1>Minecraft</h1>','big')+btn('select',I('cube')+'<span class="grow">'+(events[chosen]?.title||'Случайная катастрофа')+'</span>'+I('down'),'line')+
 '<p>За дверью катастрофа. Внутри — места лишь для половины группы. Докажите, что без вас убежище не выстоит.</p><label>Ваше имя</label><input id="nick" maxlength="20" value="'+esc(user)+'"><div class="box row" style="display:flex">'+btn('minus',I('minus'))+'<center class="grow"><h2>'+n+'</h2><small>участников</small></center>'+btn('plus',I('plus'))+'</div><div class="row green">'+I('seat')+'Мест в убежище — '+Math.floor(n/2)+'</div><p>Вы играете с ботами. Итог партии рассчитывается автоматически.</p></main><footer>'+btn('help',I('book'))+primary('play','Начать партию')+'</footer>'
}
const player=id=>g.players.find(p=>p.id===id)
const face=p=>img('p'+g.players.indexOf(p),'face')
const mine=()=>E.currentTurn(g)===me.id
const can=k=>mine()&&E.revealableKinds(g,me).includes(k)
import {evaluate,status,threats} from './survival'
const reserve=new Set(),titles=['Гибель убежища','Выживание с потерями','Процветание']
const report=()=>evaluate(g,+art.slice(2),reserve)
const roomTask=i=>report().find(t=>t.zones.includes(String(i)))
const dot=l=>'<i class="lamp l'+l+'" aria-label="'+status[l]+'"></i>'
const rules='<p>В каждой задаче две проверки. Учитываются только открытые карты оставшихся игроков. Повтор одной карты не даёт дополнительного вклада. Резерв заменяет одно недостающее условие. Можно поддержать две разные задачи до завершения последнего голосования.</p><p>Один игрок может помогать в нескольких помещениях. С третьего раунда пустые задачи считаются угрозой. Три готовые задачи дают процветание. Для выживания с потерями нужны две готовые задачи и третья хотя бы частично выполненная. Иначе убежище погибает.</p><p>Знак ⚠ отмечает опасность из сценария. Личные пометки и маршрут не влияют на расчёт. Это экспериментальные правила для игры с ботами.</p>'
function evidence(t){
 return t.checks.map(({label,ids,found,used,lost})=>{
  const options=ids.map(id=>getLibrary('minecraft').cards.find(c=>c.id==='mc_'+id)?.title).join(' · ')
  const desc=found?esc(found.p.name)+' · '+(found.c.kind==='baggage'?'Багаж · ':found.c.kind==='special'?'Условие · ':'')+esc(found.c.title):used?'Задействован резерв':'Нужна одна из карт'
  return '<div class="proof"><b>'+label+'</b><br><span class="'+(found?'green':used?'gold':'bad')+'">'+desc+'</span>'+
  (!found&&lost?'<br><small>После голосования потеряна карта «'+esc(lost.c.title)+'» · '+esc(lost.p.name)+'</small>':'')+
  (!found?'<details><summary>Подходящие карты</summary>'+esc(options)+'</details>':'')+'</div>'
 }).join('')
}
function taskView(t){
 const has=reserve.has(t.i)
 return '<section class="task"><div class="row">'+dot(t.level)+'<b class="grow">'+t.name+'</b><small>'+status[t.level]+'</small></div><p>'+esc(t.goal)+'</p>'+evidence(t)+
 (g.stage==='final'?'':has?btn('supply:'+t.i,'Вернуть резерв','line gold'):t.level===3?'<small>Помощь не требуется</small>':reserve.size<2?btn('supply:'+t.i,I('plus',16)+'Выделить резерв · '+(2-reserve.size)+' доступно','line green'):'<small>Оба резерва заняты. Верните один в разделе «Задачи».</small>')+'</section>'
}
function overview(){
 modal('Задачи убежища','<label>Свободно резервов · '+(2-reserve.size)+' / 2</label><p>Один резерв покрывает одно условие. Вы можете перенести его до финала.</p>'+report().map(taskView).join('')+'<details><summary>Правила оценки</summary>'+rules+'</details>',primary('shelter','На схему'))
}
function impact(p){
 const now=report(),after=evaluate({...g,players:g.players.map(x=>x===p?{...x,alive:false}:x)},+art.slice(2),reserve)
 const change=after.filter((t,i)=>t.level<now[i].level&&now[i].level>=2)
 const save=after.filter((t,i)=>t.checks.some(c=>c.used)&&!now[i].checks.some(c=>c.used))
 return '<div class="box"><label>Если игрок уйдёт</label>'+
 (change.length?change.map(t=>'<p>'+dot(t.level)+' '+t.name+' · '+status[t.level]+'</p>').join(''):'По открытым картам готовность сохранится.')+
 (save.length?'<p>Понадобится выделенный резерв · '+save.map(t=>t.name).join(', ')+'</p>':'')+'</div>'
}
const historyByRound=new Map()
import {chronicle,voteImpact} from './epilogue'
function ending(){
 const {score,tasks,ready,spent,reason,story}=chronicle(report(),+art.slice(2))
 const namesOf=ids=>ids.map(id=>esc(player(id).name)).join(', ')||'никто'
 const votes=g.results.map(r=>{
  const changes=historyByRound.get(r.round)||[]
  return '<div class="voteEntry"><b>Раунд '+r.round+'</b> · Выбыли — '+namesOf(r.eliminated)+
   (changes.length?changes.map(x=>'<p>'+esc(x)+'</p>').join(''):'<p>Поддержка задач сохранилась.</p>')+
   '<small>'+Object.entries(r.tally).map(([id,n])=>esc(player(id).name)+' — '+n).join(' · ')+'</small></div>'
 }).join('')
 const chapters=tasks.map(t=>{
  const rooms=[...t.zones].map(i=>esc(sh.map.nodes[i].label)).join(' · ')
  const support=t.checks.map(c=>c.found?esc(c.found.p.name)+' — '+esc(c.found.c.title):c.used?'Резерв — '+c.label:'Не хватило — '+c.label)
  return '<section class="task chapter"><label>'+['Первая смена','В разгар катастрофы','Последняя смена'][t.i]+' · '+rooms+'</label><div class="row">'+dot(t.level)+'<b class="grow">'+t.name+'</b><small>'+['Выполнено','Частично','Провал'][t.missing.length]+'</small></div><p>'+t.text+'</p>'+
    support.map((s,i)=>'<div class="'+(t.checks[i].found?'green':t.checks[i].used?'gold':'bad')+'">'+s+'</div>').join('')+
    '<details><summary>Разбор условий</summary>'+evidence(t)+'</details></section>'
 }).join('')
 return hero(art,'Задачи · '+ready+' / 3 　Резервы в деле · '+spent+' / 2',titles[score],'big')+
 '<div class="box recap"><label>'+esc(sh.title)+' · '+esc(ev.title)+'</label><p>'+story+'</p><b>'+reason+'</b>'+
 '<p>Состав после отбора · '+namesOf(g.players.filter(p=>p.alive).map(p=>p.id))+'.</p>'+
 (reserve.size>spent?'<p>Часть выделенного резерва удалось сберечь благодаря открытым картам.</p>':'')+
 btn('shelter',I('map')+'Итоговый план','line')+'</div>'+
 '<details class="history"><summary>Последнее голосование и ход отбора</summary>'+votes+'</details>'+
 '<h3>Журнал убежища</h3><small>'+esc(ev.durationText)+'</small>'+chapters+
 '<details><summary>Как получен итог</summary>'+rules+'</details>'+btn('home','Сменить сценарий','line')
}
function start(){
 historyByRound.clear()
 reserve.clear()
 selected=0;origin=null;risks.clear()
 g=E.newGame({mode:'minecraft',humanName:user,players:n})
 ev=g.minecraft.event;sh=g.minecraft.shelter
 art='mc'+['end','nether','warden','village','wither'].indexOf(ev.id.split('_')[1])
 render()
}
function act(type,arg={}){
 const r=applyAction(g,me.id,{type,...arg})
 if(!r.ok)return modal('Проверьте ход',esc(r.error))
 if(r.state.results.length>g.results.length){
  historyByRound.set(r.state.results.at(-1).round,voteImpact(report(),evaluate(r.state,+art.slice(2),reserve)))
 }
 g=r.state
 if(g.stage==='result' && g.round===g.totalRounds)g=E.nextRound(g)
 if(g.stage==='discussion')for(let i=0;i<3;i++)g=E.botMessage(g)
 render()
}
const visible=(p,k)=>p===me||p.revealed[k]||g.stage==='final'
function dossier(p){
 modal(esc(p.name),Object.keys(names).map(k=>btn('card:'+p.id+':'+k,I(k)+'<div class="grow"><small>'+names[k]+'</small><br>'+(visible(p,k)?esc(p.cards[k].title):'Скрыто')+'</div>'+I(p.revealed[k]?'eye':visible(p,k)?'next':'lock'),'line '+(p===me&&can(k)?'on':''))).join(''))
}
function card(p,k){
 if(!visible(p,k))return dossier(p)
 const c=p.cards[k],pic=k==='profession'?Number(c.id.slice(-2))-1:({biology:5,health:6,baggage:7,special:8,character:8,hobby:4,phobia:8,fact:3})[k]
 modal(names[k],hero('craft'+pic,esc(p.name),esc(c.title),'big')+'<p>'+esc(c.description)+'</p><h3>В убежище</h3><p>'+esc(c.shelterEffect)+'</p><small>'+(p.revealed[k]?'Карта раскрыта':g.stage==='final'?'Партия завершена':'Карта закрыта')+'</small>',btn('person:'+p.id,I('back'))+(p===me&&can(k)?primary('reveal:'+k,'Раскрыть карту'):primary('close','Понятно')))
}
function eventInfo(){
 modal('Катастрофа',hero(art,'Minecraft',ev.title,'big')+'<p>'+esc(ev.durationText)+' · Сложность '+ev.difficulty+'/3</p><h3>Что произошло</h3><p>'+esc(ev.backstory)+'</p><h3>Условия выживания</h3>'+list(ev.mandatoryRequirements),primary('shelter',I('map')+'Убежище'))
}
const plans=[
 [0,2,4,3,5],[0,4,2,3,1],[0,2,4,3,5],[1,3,2,5,4],[0,2,4,5,1,3]
]
const glyph={gate:'enter',north:'enter',upper:'enter',barracks:'people',hall:'people',farm:'hobby',store:'archive',portal:'cube',cistern:'wave',library:'book',wool:'stack',lower:'down',lookout:'eye',cellar:'archive',field:'sun',infirmary:'health',quarantine:'lock',crypt:'secure'}
let selected=0,origin=null,risks=new Set()
function route(a,b,edges){
 let q=[[a]],seen=new Set([a])
 for(const path of q){
  const last=path.at(-1)
  if(last===b)return path
  for(const pair of edges)if(pair.includes(last)){
   const v=pair.find(x=>x!==last)
   if(!seen.has(v)){seen.add(v);q.push([...path,v])}
  }
 }
 return []
}
const hazardText=[
 {0:'Повреждён восточный шлюз.',4:'Путь к порталу не разведан.'},
 {1:'В водном канале трещина.',3:'Склад перегревается.',4:'Арка находится рядом с воротами.'},
 {4:'Скалк реагирует на вибрации.'},
 {0:'Северная дверь плохо укреплена.',4:'Открытый участок у поля.'},
 {3:'Ветхая карантинная дверь.',5:'У крипты замечены скелеты-иссушители.'}
]
function planView(){
 const {nodes,links}=sh.map, cells=plans[+art.slice(2)]
 const edges=links.map(pair=>pair.map(id=>nodes.findIndex(n=>n.id===id)))
 const adjacent=edges.filter(pair=>pair.includes(selected)).map(pair=>pair.find(i=>i!==selected))
 const path=origin===null?[]:route(origin,selected,edges)
 const number=i=>'0'+(i+1)
 const index=+art.slice(2)
 const levels=nodes.map((_,i)=>roomTask(i).level)
 const picture=drawMap(index,cells,nodes,edges,levels,threats[index])
 const passages=edges.map(([u,v])=>{
  if(origin===null?u!==selected&&v!==selected:!path.includes(u)||!path.includes(v))return ''
  const forward=origin===null?u===selected:path.indexOf(u)<path.indexOf(v)
  const pts=corridor(cells[u],cells[v])
  if(!forward)pts.reverse()
  const trim=(a,b)=>{
    const horizontal=a[0]!==b[0]
    a[0]+=Math.sign(b[0]-a[0])*81
    if(!horizontal)a[1]+=Math.sign(b[1]-a[1])*65
  }
  trim(pts[0],pts[1]);trim(pts.at(-1),pts.at(-2))
  return '<g class="flow"><path d="M'+pts.map(p=>p.join(' ')).join('L')+'"/></g>'
 }).join('')
 const rooms=nodes.map((node,i)=>{
  const s=cells[i],step=path.indexOf(i)
  return '<button data-a="zone:'+i+'" aria-pressed="'+(selected===i)+'" class="zone '+(selected===i?'chosen':step>=0?'visited':origin===null&&adjacent.includes(i)?'near':'')+'" style="grid-column:'+(s%2+1)+';grid-row:'+(1+Math.floor(s/2))+'"><span>'+number(i)+dot(roomTask(i).level)+(threats[+art.slice(2)].includes(i)?'<b class="bad" aria-label="Опасность сценария">'+I('warn',14)+'</b>':'')+(risks.has(i)?'<b class="bad" aria-label="Риск">'+I('note',14)+'</b>':'')+(step>=0?'<em>'+(step+1)+'</em>':'')+'</span><strong>'+esc(node.label)+'</strong></button>'
 }).join('')
 const trail=path.map(i=>esc(nodes[i].label)).join(' → ')
 const danger=path.filter(i=>risks.has(i)||threats[index].includes(i)||levels[i]===1)
 return btn('tasks','Задачи · '+report().filter(t=>t.level===3).length+'/3 готовы <small>Резерв '+(2-reserve.size)+'/2</small>'+I('next',16),'ops')+'<div class="legend">'+status.map((v,i)=>dot(i)+v).join('')+'</div><div class="row planbar"><label class="grow">План убежища</label><small>Выберите комнату</small></div><div class="blue">'+
 '<img alt="" class="terrain" src="'+picture+'"><svg viewBox="0 0 400 456"  preserveAspectRatio="none" aria-hidden="true">'+passages+'</svg>'+rooms+
 (nodes.length===5?'<div class="key" style="grid-column:'+(cells.includes(0)?2:1)+';grid-row:'+(cells.includes(5)?1:3)+'">'+I('cube',24)+'<br>Сектор 0'+(index+1)+'</div>':'')+
 '</div><div class="planinfo"><label>'+number(selected)+' · '+esc(nodes[selected].label)+'</label>'+
 '<div class="inspect"><img alt="" src="'+picture+'" style="left:'+(-100*(cells[selected]%2))+'%;top:'+(-100*Math.floor(cells[selected]/2))+'%"></div>'+
 '<div class="roomstate">'+dot(levels[selected])+' '+status[levels[selected]]+' · '+['Идёт разведка','Нужна помощь','Поддержка на месте','Задача обеспечена'][levels[selected]]+'</div>'+
 (threats[index].includes(selected)?'<p class="bad">'+I('warn',15)+' '+hazardText[index][selected]+'</p>':'')+
 (origin===null?'<small>Прямые проходы</small><div class="adj">'+adjacent.map(i=>btn('zone:'+i,number(i)+' '+esc(nodes[i].label))).join('')+'</div>':
 origin===selected?'<p>Выберите на схеме, куда идти.</p>':'<p>'+trail+'</p><small>Переходов — '+(path.length-1)+'</small>'+(danger.length?'<div class="bad">Риск на пути · '+danger.map(i=>number(i)).join(', ')+'</div>':''))+
 '<div class="row">'+btn('route',I(origin===null?'map':'close',17)+(origin===null?'Маршрут отсюда':'Сбросить путь'),'grow')+btn('risk',I('warn',16)+(risks.has(selected)?'Снять риск':'Риск'),risks.has(selected)?'bad':'')+'</div>'+taskView(roomTask(selected))+'</div>'
}
function shelter(){
 modal(sh.title,'<div id="plan">'+planView()+'</div><small>⚠ — опасный участок сценария. Выберите помещение для проверки задачи. Отметки риска видны только вам до конца партии.</small><div class="box gold">'+esc(sh.challenge)+'</div><p>'+esc(sh.description)+'</p><h3>Запасы</h3>'+list(sh.inventory)+'<h3>Слабые места</h3>'+list(sh.weaknesses),primary('close','К столу'))
}
function render(){
 while(E.currentTurn(g)&&!player(E.currentTurn(g)).isHuman)g=E.botTurn(g,g.nextBotRevealAt??Date.now())
 me=player('human')
 const stage=g.stage,final=stage==='final',result=g.results.at(-1),alive=g.players.filter(p=>p.alive)
 let body='',foot=''
 if(final){
  body=ending()
  foot=primary('play','Сыграть ещё')
 }else{
  body=btn('event',img(art)+'<label>Катастрофа · Подробнее</label><h3>'+ev.title+'</h3><small>'+ev.durationText+'</small>','hero short')+'<div class="row" style="margin:14px 0"><b class="grow gold">Мест: '+g.seats+'</b><small>У двери: '+alive.length+'</small>'+btn('journal',I('list',17)+'Журнал')+'</div>'
  body+=btn('tasks','Задачи '+report().map(t=>dot(t.level)).join('')+'<small>Резерв '+(2-reserve.size)+'/2</small>'+I('next',16),'ops')
  if(stage==='table'){
   body+='<div class="box on">'+(mine()?'<b class="gold">Ваш ход</b> · '+(g.round===1?'Раскройте профессию':'Выберите одну карту'):'Все ходы сделаны. Изучите досье участников.')+'</div>'
   foot=mine()?primary('choose','Выбрать карту'):primary('advance','К обсуждению')
  }else if(stage==='discussion'){
   body+=chat()+'<form class="row"><input maxlength="180" required placeholder="Ваша реплика">'+btn('send',I('send'))+'</form>'
   foot=primary('advance','К голосованию')
  }else if(stage==='voting'){
   if(g.round===g.totalRounds)body+=btn('tasks','Проверьте резервы до голосования. Затем игра сразу подведёт итог.','line gold')
   body+='<p>'+(me.alive?'Кто должен покинуть группу? Подтвердите выбор в досье.':'Вы ведёте партию. Голосуют оставшиеся игроки.')+'</p>'
   if(me.alive)body+=alive.filter(p=>p!==me).map(p=>btn('target:'+p.id,face(p)+'<span class="grow">'+esc(p.name)+'</span>'+I('vote'),'line')).join('')
   foot=me.alive?primary('advance','Воздержаться'):primary('advance','Подсчитать голоса')
  }else{
   body+='<h2>Итоги раунда</h2><p>'+(result.eliminated.length?'Выбыли: '+result.eliminated.map(id=>esc(player(id).name)).join(', '):'Никто не выбыл')+(result.tieBroken?' · Решено жребием':'')+'</p>'+list(Object.entries(result.tally).map(([id,v])=>player(id).name+' — '+v))
   foot=primary('advance','Следующий раунд')
  }
 }
 body+='<h3 style="margin:18px 0 10px">Досье игроков</h3><div class="grid">'+g.players.map(p=>{
  const keys=Object.keys(names).filter(k=>p.revealed[k])
  return btn('person:'+p.id,'<div class="row">'+face(p)+'<div>'+esc(p.name)+'<small>'+(!p.alive?'Выбыл':p===me?'Это вы':'№ '+(1+g.players.indexOf(p)))+'</small></div></div><small>'+(keys.length?esc(p.cards[keys.at(-1)].title):'Карты закрыты')+'</small><div class="meter">'+Object.keys(names).map((_,i)=>'<i class="'+(i<keys.length?'lit':'')+'"></i>').join('')+'</div>','tile '+(!p.alive?'off':p===me?'on':''))
 }).join('')+'</div>'
 app.innerHTML='<header>'+btn('exit',I('exit'))+'<div class="grow"><label>Minecraft</label><h3>'+(final?'Финал':'Раунд 0'+g.round+' / 05')+'</h3></div>'+btn('shelter',I('map',18)+' План','mapbtn')+btn('help',I('book'))+'</header>'+(final?'':'<div class="tabs">'+['Стол','Обсуждение','Голоса','Итог'].map((t,i)=>'<b class="'+(['table','discussion','voting','result'][i]===stage?'gold':'')+'">'+t+'</b>').join('')+'</div>')+'<main>'+body+'</main><footer>'+btn('person:human',I('cards'))+foot+'</footer>'
}
document.onsubmit=e=>{e.preventDefault();act('chat',{text:e.target.querySelector('input').value})}
document.onclick=e=>{
 const b=e.target.closest('[data-a]');if(!b)return
 const [a,id,k]=b.dataset.a.split(':')
 if(a==='send')return
 if(!g)user=document.querySelector('#nick').value.trim()||'Игрок'
 if(a==='supply'&&g.stage!=='final'){
  const pos=Number(id)
  if(reserve.has(pos))reserve.delete(pos)
  else if(reserve.size<2&&report()[pos].level!==3)reserve.add(pos)
  const scroll=d.querySelector('main').scrollTop
  const onMap=!!d.querySelector('#plan')
  const before=app.querySelector('main').scrollTop
  render()
  app.querySelector('main').scrollTop=before
  if(onMap)shelter();else overview()
  d.querySelector('main').scrollTop=scroll
  return
 }
 if(['zone','route','risk'].includes(a)){
  if(a==='zone')selected=Number(id)
  if(a==='route')origin=origin===null?selected:null
  if(a==='risk')risks.has(selected)?risks.delete(selected):risks.add(selected)
  const panel=d.querySelector('#plan')
  panel.innerHTML=planView()
  panel.querySelector('.chosen').focus({preventScroll:true})
  return
 }
 d.close()
 switch(a){
 case 'tasks':return overview()
 case 'select':return modal('Выбор катастрофы',btn('scene:-1','Случайный сценарий','line')+events.map((e,i)=>btn('scene:'+i,img('mc'+i)+'<label>0'+(1+i)+' · '+e.durationText+'</label><h3>'+e.title+'</h3>','hero short line')).join(''))
 case 'return':
  if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage('home')
  else location.assign('/play')
  return
 case 'scene':chosen=Number(id);globalThis.qaEvent=events[chosen]?.id;return setup()
 case 'play':return start()
 case 'minus':case 'plus':n=Math.max(4,Math.min(16,n+(a==='plus'?1:-1)));return setup()
 case 'exit':return modal('Завершить партию?','Прогресс будет потерян.',primary('home','Выйти'))
 case 'home':return setup()
 case 'help':return modal('Как играть','<p>В первом раунде откройте профессию. В следующих раундах выбирайте любую закрытую карту. Нажимайте на досье, чтобы прочитать открытые карты ботов.</p><p>Обсудите, кто полезен убежищу. Голосуйте против участника, которого хотите оставить снаружи. Даже после выбытия вы остаётесь ведущим.</p><p>Откройте «Задачи», чтобы распределить резервы.</p>'+rules)
 case 'advance':return act('advance')
 case 'event':return eventInfo()
 case 'shelter':return shelter()
 case 'person':return dossier(player(id))
 case 'choose':return g.round===1?card(me,'profession'):dossier(me)
 case 'card':return card(player(id),k)
 case 'reveal':return act('reveal',{kind:id})
 case 'target':{const p=player(id);return modal(esc(p.name),impact(p)+list(Object.keys(names).filter(k=>p.revealed[k]).map(k=>names[k]+' · '+p.cards[k].title)),primary('vote:'+id,'Голосовать против'))}
 case 'vote':return act('vote',{target:id})
 case 'journal':return modal('Журнал раскрытий',list(g.revealLog.slice().reverse().map(x=>x.round+' · '+player(x.playerId).name+' — '+player(x.playerId).cards[x.kind].title)))
 }
}
setup()
function chat(){
 return g.chat.slice(-6).map(m=>'<div class="box"><label>'+esc(player(m.authorId)?.name||'Сигнал')+'</label>'+esc(m.text)+'</div>').join('')
}