import React,{useState} from 'react'
export function priority(r){
 return r.priority || (/\b(optional|maybe|nice[- ]to[- ]have|possibly)\b/i.test(r.text)&&! /\bnot optional\b/i.test(r.text)?'Optional':'Unspecified')
}
export function Compare({files,rows}){
 const [id,pick]=useState('')
 const old=files.find(f=>String(f.id)===id)?.doc
 const key=r=>JSON.stringify([r.text.trim().toLowerCase().replace(/\s+/g,' '),r.status,priority(r),r.kinds])
 function diff(a,b){
  const pool=b.map(key)
  return a.filter(r=>{const i=pool.indexOf(key(r));if(i<0)return true;pool.splice(i,1);return false})
 }
 const added=old?diff(rows,old.rows):[], removed=old?diff(old.rows,rows):[]
 const terms=r=>r.kinds.some(k=>['Budget','Timeline'].includes(k))
 const expansion=added.some(r=>r.status!=='Excluded'&&r.kinds.some(k=>['Features','Deliverables','Acceptance'].includes(k)))
 return <details className="scopeTools">
 <summary>Compare scope with a saved version</summary>
 <label>Earlier version<select aria-label="Earlier version" value={id} onChange={e=>pick(e.target.value)}>
 <option value="">Choose a snapshot of this project</option>
 {files.map(f=><option key={f.id} value={f.id}>#{f.id} · {new Date(f.doc.savedAt).toLocaleString()} · {(f.doc.title||f.doc.source).slice(0,45)}</option>)}
 </select></label>
 {old&&<>
 <p>{old.source.slice(0,200)}</p>
 {expansion&&<strong>Possible scope increase. Recheck the budget and deadline before agreeing to new work.</strong>}
 {[...added,...removed].some(terms)&&<p>Budget or timeline changed. Verify the terms with the client.</p>}
 {!added.length&&!removed.length?<p>No scope differences found.</p>:<>
 <p>Text, status, topic and priority changes appear as pairs. Wording edits can also trigger a review.</p>
 {[[added,'Current'],[removed,'Earlier']].map(([list,label])=><div key={label}><b>{label} · {list.length}</b>{list.map((r,i)=><p key={i}>{r.status} · {priority(r)} — {r.text}</p>)}</div>)}</>}
 </>}
 </details>
}
export function Message({questions,title,copy}){
 const [email,set]=useState(false)
 const project=title?.trim()||'your project'
 const msg=(email?'Subject: Scope review — '+project+'\n\n':'')+'Hi! Thanks for sharing the details for '+project+'.\n\n'+(questions.length?'Before we confirm the scope, could you clarify these points?\n\n'+questions.slice(0,5).map((q,i)=>(i+1)+'. '+q.ask).join('\n\n')+'\n\n'+(questions.length>5?'We can cover the remaining details in a follow-up. ':'')+'Thanks!':'Could you review the draft brief and confirm the scope or flag any changes? Thanks!')
 return <details className="scopeTools"><summary>Draft a client message</summary>
 <select aria-label="Message format" value={email?'Email':'WhatsApp'} onChange={e=>set(e.target.value==='Email')}><option>WhatsApp</option><option>Email</option></select>
 <p style={{whiteSpace:'pre-wrap'}}>{msg}</p><button onClick={()=>copy(msg)}>Copy message</button></details>
}
