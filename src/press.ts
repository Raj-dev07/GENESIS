import {dialog,el,esc,num,select} from './panels'
import {button as b} from './icons'
import {date,type Town} from './sim'
import {discoveries} from './industry'
export function press(m:any,towns:Town[]){
 dialog('THE GENESIS TIMES','<div class="grid">'+b('timeline','Timelines','Hourglass')+b('archive','Encyclopedia','BookOpen')+'</div><h3>Market dispatches</h3>'+towns.map(t=>'<button class="article" data-do="go:'+t.p+'">'+esc(t.name)+' · '+(t.crisis?'Food emergency':'Market report')+'<small>Food $'+num(t.prices[2])+' · Output $'+num(t.gdp)+' · Approval '+num(t.approval)+'%</small></button>').join('')+'<h3>Latest reports</h3>'+m.news.slice(-60).reverse().map((item:any)=>'<button class="article" data-do="go:'+Number(item.p)+'"><small>'+esc(date(item.tick))+'</small>'+esc(item.text)+'</button>').join(''))
}
export function encyclopedia(m:any,towns:Town[]){
 const rows:[string,string][]=[...towns.map((t):[string,string]=>[t.name+' · '+t.level+' · '+t.rule+' · Leader #'+t.leader+' · '+discoveries.filter((_,i)=>t.city.known[i]).join(', '),'go:'+t.p]),...m.people.map(([id,name,parents,rank]:any)=>[name+' #'+id+' · '+rank+(parents.length?' · Parents '+parents.join(', '):''),'person:'+Number(id)])]
 dialog('Encyclopedia','<label>Search<input type="search" id="lookup" placeholder="Name, nation, invention…"></label><div id="matches"></div>')
 const show=()=>{const text=(el('#lookup') as HTMLInputElement).value.toLowerCase()
 el('#matches').innerHTML=rows.filter(([s])=>s.toLowerCase().includes(text)).slice(0,100).map(([s,id])=>'<button class="article" data-do="'+id+'">'+esc(s)+'</button>').join('')}
 el('#lookup').oninput=show;show()
}
export function timeline(m:any){
 const now=m.now
 dialog('Timelines','<p>'+esc(now.world)+' · '+esc(now.branch)+' · '+date(now.tick)+' · '+now.total+' citizens</p>'+b('checkpoint','Save checkpoint','Save')+select('Retain across worlds','keep',m.keep,[3,6,12,24])+'<p>Restoring creates a new branch. Save your current checkpoint first to keep both outcomes.</p>'+m.entries.map((v:any)=>'<article><h3>'+esc(v.world)+' · '+esc(v.branch)+'</h3>'+date(v.tick)+' · '+v.total+' people · Δ '+(v.total-now.total)+'<p>'+v.towns.map(esc).join('<br>')+'</p><details><summary>Recent events</summary>'+v.events.map(esc).join('<br>')+'</details>'+b('rewind:'+v.id,'Restore & branch','Hourglass')+'</article>').join(''))
}
