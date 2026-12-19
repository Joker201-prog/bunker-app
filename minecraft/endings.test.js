import assert from 'node:assert/strict'
import {chronicle,voteImpact} from './epilogue'
import {specs,evaluate} from './survival'
const stories=new Set()
for(let i=0;i<5;i++){
 const counts=[0,0,0]
 for(let mask=0;mask<64;mask++){
  const rows=specs[i].map(([,name,,,,,win,loss],j)=>{
   const checks=[0,1].map(k=>({label:'test',used:false,found:!!(mask&(1<<(2*j+k)))}))
   return {i:j,name,checks,level:1+checks.filter(c=>c.found).length,win,loss}
  })
  const result=chronicle(rows,i)
  const total=mask.toString(2).split('1').length-1
  assert.equal(result.score,total===6?2:total===5?1:0)
  assert(result.tasks.every(t=>t.text&&t.text!=='undefined'))
  stories.add(result.story)
  counts[result.score]++
 }
 assert.deepEqual(counts,[57,6,1])
 console.log(i,counts)
}
assert.equal(stories.size,15)
const make=id=>({id,name:id,alive:true,revealed:{a:true},cards:{a:{id:'mc_trait_02',title:'Дозорный'}}})
const g={minecraft:{event:{mandatoryRequirements:['a','b','c']}},players:[make('A'),make('B')],revealLog:[{playerId:'A',kind:'a'}]}
const read=(res=[])=>evaluate(g,0,new Set(res))
const before=read()
g.players[0].alive=false
assert.match(voteImpact(before,read()).join(),/замена — B/)
g.players.pop()
assert.match(voteImpact(before,read()).join(),/без поддержки/)
assert.match(voteImpact(read([0]),read([0])).join(),/^$/)
g.players[0].cards.a.id='mc_item_01'
g.players[0].alive=true
const prev=read()
g.players[0].alive=false
assert.match(voteImpact(prev,read([0])).join(),/помог резерв/)
console.log('OK')
