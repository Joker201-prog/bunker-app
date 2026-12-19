// Each check is an alternative set of specific card IDs. Two distinct checks per task.
export const specs=[
 [
 ['01','Оборона ворот','Заслон','prof_01 item_01 fact_02','Дозор','trait_02 bio_01','Ворота выдержали ночные прорывы.','Мобы прорвались в жилой зал.'],
 ['23','Питание','Урожай','prof_03 hobby_04','Хранение и доставка','item_03 bio_01 bio_02 prof_01','Под землёй созрел второй урожай.','Семена закончились раньше, чем удалось собрать урожай.'],
 ['4','Путь к порталу','Ориентиры','fact_01 prof_05 special_04','Разведка','prof_04 hobby_02','Разведчики нашли разлом и отметили путь назад.','Разломы отрезали крепость от портала.']
 ],[
 ['1','Охлаждение','Подача воды','prof_01 hobby_01','Работа в жаре','health_04 bio_05','Цистерна питала охлаждающий контур.','Трещина в канале оставила цитадель без охлаждения.'],
 ['23','Каменная обшивка','Укладка блоков','prof_05 prof_01','Перенос камня','bio_01 item_03','Новая кладка защитила склад.','Огонь добрался до припасов.'],
 ['04','Огненные атаки','Охрана арки','item_01 trait_02','Разведка Незера','bio_05 prof_04','Дозор вовремя заметил рейд у арки.','Огненный рейд вынудил группу покинуть ворота.']
 ],[
 ['13','Тишина','Виброизоляция','prof_01 prof_05','Координация','trait_05 trait_02','Шерсть заглушила шаги дежурных.','Вибрации разбудили Вардена.'],
 ['04','Обход скалка','Поиск пути','prof_04 trait_03','Разметка тоннеля','prof_05 hobby_05','Разметка провела отряд мимо датчиков.','Разведчики потеряли безопасный путь к выходу.'],
 ['2','Тихое снабжение','Продовольствие','prof_03 hobby_04','Ручная доставка','bio_01 item_03','Еду доставляли без поршневых подъёмников.','За едой пришлось идти через шумные тоннели.']
 ],[
 ['03','Защита амбара','Баррикады','prof_01 item_01 fact_02','Дежурные','trait_02 bio_01','Караул отбил последний налёт.','Разбойники выбили северную дверь.'],
 ['12','Распределение еды','Учёт припасов','prof_03 item_03','Договорённость','trait_05 trait_02','Общий паёк прекратил споры в амбаре.','Из-за споров о пайках часть группы ушла.'],
 ['4','Связь с деревнями','Проводник','prof_04 trait_03','Переговоры','trait_05 bio_02 special_02','Соседняя деревня прислала обоз.','Союзники не получили просьбу о помощи.']
 ],[
 ['23','Карантин','Первая помощь','prof_02 item_04','Изоляция','prof_01 trait_02','В лазарете остановили распространение проклятия.','Проклятие перешло из изолятора в жилой зал.'],
 ['14','Чистая вода','Контроль воды','prof_02 hobby_01','Доставка из цистерны','bio_01 item_03','Верхняя цистерна снабжала кельи чистой водой.','Чистой воды в кельях не хватило.'],
 ['05','Защита крипты','Удержание входа','item_01 fact_02','Поиск проходов','prof_04 trait_03','Патруль перекрыл путь из крипты.','Скелеты-иссушители добрались до лазарета.']
 ]]
export const threats=[[0,4],[1,3,4],[4],[0,4],[3,5]]
export const status=['Нет данных','Под угрозой','Частично','Готово']
export function evaluate(g,index,reserves){
 const cards=[]
 for(const p of g.players)for(const [kind,c] of Object.entries(p.cards)){
  if(p.revealed[kind]&&(p.alive||g.revealLog.some(x=>x.playerId===p.id&&x.kind===kind)))cards.push({p,c,id:c.id.slice(3)})
 }
 return specs[index].map(([zones,name,a,x,b,y,win,loss],i)=>{
  let spare=reserves.has(i)
  const checks=[[a,x],[b,y]].map(([label,ids])=>{
   const pool=cards.filter(e=>ids.split(' ').includes(e.id))
   const found=pool.find(e=>e.p.alive)
   const used=!found&&spare
   if(used)spare=false
   return {label,ids:ids.split(' '),found,used,lost:pool.find(e=>!e.p.alive)}
  })
  const value=checks.filter(c=>c.found||c.used).length
  const level=value?value+1:g.stage==='final'||g.round>=3||checks.some(c=>c.lost)?1:0
  return {i,name,zones,checks,level,win,loss,goal:g.minecraft.event.mandatoryRequirements[i]}
 })
}
export function outcome(rows){
 const ready=rows.filter(t=>t.level===3).length
 return ready===3?2:ready>=2&&rows.every(t=>t.level>=2)?1:0
}
