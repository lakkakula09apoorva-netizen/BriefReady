import {analyze} from './engine.mjs'
const cases=[
 ['Can we add login and search?','UU'],
 ['Do not include login. Include search.','EC'],
 ['We don’t need checkout.','E'],
 ['We won’t include login','E'],
 ['No login or payments','E'],
 ['No login and no payments','EE'],
 ['No login, but include search','EC'],
 ['Login is not optional','C'],
 ['No more than ₹50,000','C'],
 ['Budget ₹1,50,000','C'],
 ['Budget ₹50000. Budget ₹60000','UU'],
 ['Budget ₹50000. Budget ₹50,000','CC'],
 ['Launch no later than 24 May','C'],
 ['Launch by 1 June. Launch by 2 June','UU'],
 ['Maybe add checkout and payment tracking','UU'],
 ['We need a website with a cart and checkout','CCC'],
 ['No login. Include login','UU'],
 ['No payments. Add payment integration','UU'],
 ['Maybe a mobile app later','U'],
 ['Build a glassmorphism website','C'],
 ['If time permits add login and search','UU'],
 ['Budget not decided','U'],
 ['Launch ASAP','U'],
 ['No UPI. Add UPI','UU'],
 ['No online payments. Add online booking','EC'],
 ['Could we add search? Include login','UC'],
 ['No checkout. No checkout.','EE'],
 ['Build an app. Launch by 20 June. Budget ₹25,000.','CCC'],
 ['Need a website. Maybe payments. No login.','CUE'],
 ['No login required. Add a gallery','EC']
]
let failed=0
for(const [s,want] of cases){
 const rows=analyze(s),got=rows.map(r=>r.status[0]).join('')
 if(got!==want||!rows.every(r=>s.slice(r.start,r.start+r.q.length)===r.q)){
 console.log(s,want,got);failed++
 }
}
console.log(cases.length-failed,'/',cases.length)
process.exitCode=failed?1:0
