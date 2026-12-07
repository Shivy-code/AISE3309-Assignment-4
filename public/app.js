const $=id=>document.getElementById(id);
function notice(message,error=false){$('notice').textContent=message;$('notice').classList.toggle('error',error);}
async function api(path,method='GET',body){
 const r=await fetch('/api/'+path,{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 const data=await r.json();if(!r.ok)throw Object.assign(new Error(data.error||'Request failed.'),{status:r.status});return data;
}
const values=form=>Object.fromEntries(new FormData(form));
function node(tag,content){const e=document.createElement(tag);if(content!==undefined)e.textContent=content;return e;}
function bind(id,fn){$(id).addEventListener('submit',async e=>{
 e.preventDefault();const buttons=[...e.target.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);notice('Working…');
 try{await fn(values(e.target));}catch(err){notice(err.message,true);}finally{buttons.forEach(b=>b.disabled=false);}
});}
function table(target,rows,columns,action){
 target.replaceChildren();if(!rows.length){target.append(node('p','No matching records.'));return;}
 const wrap=node('div');wrap.className='tablewrap';const t=node('table'),head=node('tr');
 for(const [key,label]of columns)head.append(node('th',label));if(action)head.append(node('th','Details'));
 const thead=node('thead');thead.append(head);t.append(thead);const body=node('tbody');
 for(const r of rows){const tr=node('tr');for(const [key]of columns)tr.append(node('td',r[key]??'—'));if(action){const td=node('td'),b=node('button','Open');b.type='button';b.addEventListener('click',()=>action(r).catch(e=>notice(e.message,true)));td.append(b);tr.append(td);}body.append(tr);}
 t.append(body);wrap.append(t);target.append(wrap);
}
function detail(target,r){
 target.replaceChildren();const box=node('div');box.className='detail';box.append(node('h3',r.ReportReference));
 box.append(node('p',`${r.Make} / ${r.SerialNo} · ${r.Model}\nOperator: ${r.OperatorDesignator} · JASC: ${r.JASCCode} · Date: ${r.DifficultyDate}`));
 box.append(node('p',r.Discrepancy));box.append(node('p',`Linked component types: ${r.components.length}`));
 if(r.components.length)box.append(node('p',r.components.map(p=>`${p.PartMaker} / ${p.PartNumber}`).join('\n')));
 target.append(box);
}
async function getReport(ref){return api('report?'+new URLSearchParams({ref}));}
let page=1,total=0,lastSearch={};
async function search(){const d=await api('reports?'+new URLSearchParams({...lastSearch,page}));total=d.total;
 table($('searchResults'),d.rows,[['ReportReference','Reference'],['Make','Make'],['SerialNo','Serial'],['OperatorDesignator','Operator'],['JASCCode','JASC'],['DifficultyDate','Date']],async r=>detail($('searchDetail'),await getReport(r.ReportReference)));
 $('searchDetail').replaceChildren();$('pageInfo').textContent=`Page ${page} · ${total} matching reports`;$('prev').disabled=page===1;$('next').disabled=page*20>=total;notice('Search complete.');}
bind('searchForm',async f=>{lastSearch=f;page=1;await search();});
for(const [id,step]of [['prev',-1],['next',1]])$(id).onclick=async()=>{const old=page;page+=step;try{await search();}catch(e){page=old;notice(e.message,true);}};
bind('addForm',async f=>{const d=await api('reports','POST',f);notice(d.message);try{detail($('addResult'),await getReport(d.ref));}catch(e){notice('Saved, but the verification read failed. Search by the reference before retrying.',true);}});
bind('editLookup',async f=>{
 $('editForm').hidden=true;$('editInfo').replaceChildren();$('editResult').replaceChildren();const r=await getReport(f.ref);detail($('editInfo'),r);
 for(const [key,col]of Object.entries({ref:'ReportReference',jasc:'JASCCode',date:'DifficultyDate',discrepancy:'Discrepancy'}))$('editForm').elements[key].value=r[col];$('editForm').hidden=false;notice('Report loaded for editing.');
});
bind('editForm',async f=>{const d=await api('report','PUT',f);notice(d.message);try{const r=await getReport(d.ref);detail($('editResult'),r);$('editInfo').replaceChildren();}catch(e){notice('Updated, but verification failed. Reload the report to check its saved values.',true);}});
bind('deleteLookup',async f=>{$('deleteForm').hidden=true;$('deleteInfo').replaceChildren();$('deleteResult').replaceChildren();const r=await getReport(f.ref);detail($('deleteInfo'),r);$('deleteForm').elements.ref.value=r.ReportReference;$('deleteForm').elements.confirm.value='';$('deleteForm').hidden=false;notice('Review the report before confirming deletion.');});
bind('deleteForm',async f=>{const d=await api('report','DELETE',f);$('deleteForm').hidden=true;$('deleteInfo').replaceChildren();notice(d.message);
 try{await getReport(d.ref);$('deleteResult').textContent='The reference exists again. Refresh before continuing.';}catch(e){if(e.status===404)$('deleteResult').textContent=`Verified: ${d.ref} is no longer in the database.`;else notice('Deleted, but verification failed. Search for the reference to confirm.',true);}
});
bind('statsForm',async f=>{const rows=await api('stats?'+new URLSearchParams(f));table($('statsResults'),rows,[['Category',f.group==='operator'?'Operator':'JASC'],['ReportCount','Reports'],['AircraftCount','Distinct aircraft']]);notice(`${rows.length} groups · ${rows.reduce((s,r)=>s+Number(r.ReportCount),0)} reports in selected range.`);});
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{for(const p of document.querySelectorAll('.panel'))p.hidden=p.id!==b.dataset.tab;for(const n of document.querySelectorAll('[data-tab]'))n.classList.toggle('active',n===b);$('title').textContent=b.textContent.split(' · ')[1];notice('');};
let aircraftRequest=0;
$('addMake').onchange=async()=>{
 const request=++aircraftRequest,select=$('addSerial'),make=$('addMake').value;select.replaceChildren(new Option('Select aircraft',''));select.disabled=true;
 if(!make)return;
 try{const rows=await api('aircraft?'+new URLSearchParams({make}));if(request!==aircraftRequest)return;for(const r of rows)select.add(new Option(`${r.SerialNo} · ${r.Model}`,r.SerialNo));select.disabled=false;}catch(e){if(request===aircraftRequest)notice(e.message,true);}
};
async function init(){try{await api('health');$('connection').textContent='● MySQL connected';const data=await api('lookups');
 for(const [cls,rows,key]of [['makes',data.makes,'Make'],['operators',data.operators,'OperatorDesignator'],['jasc',data.jasc,'JASCCode']])for(const s of document.querySelectorAll('.'+cls))for(const r of rows)s.add(new Option(r[key],r[key]));
 await search();
}catch(e){$('connection').textContent='Connection unavailable';notice(e.message+' Check .env and restart the server, then reload this page.',true);}}
init();
