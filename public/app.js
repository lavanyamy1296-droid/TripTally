const $ = s => document.querySelector(s);
let trips = [], activeTrip = null;
const symbols = {INR:'₹',USD:'$',EUR:'€',GBP:'£'};
const money = (n,c) => `${symbols[c] || ''}${Number(n).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}`;
async function api(url, options={}) {
  const r = await fetch(url,{headers:{'Content-Type':'application/json'},...options});
  const data = await r.json();
  if(!r.ok) throw new Error(data.error || 'Request failed');
  return data;
}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2400)}
async function load(){trips=await api('/api/trips');renderTrips()}
function renderTrips(){
  const q=$('#search').value.toLowerCase();
  const list=trips.filter(t=>(t.name+' '+t.destination).toLowerCase().includes(q));
  $('#tripCount').textContent=trips.length;
  $('#tripList').innerHTML=list.map(t=>{
    const total=t.expenses.reduce((s,e)=>s+e.amount,0);
    return `<article class="trip-card" data-id="${t.id}"><div class="trip-top"><div><h3>${esc(t.name)}</h3><div class="trip-meta">⌖ ${esc(t.destination||'Destination not set')} · ${t.members.length} people</div></div><span class="trip-arrow">↗</span></div><div class="trip-bottom"><span>${t.expenses.length} expenses · ${esc(t.currency)}</span><span class="amount">${money(total,t.currency)} total</span></div></article>`;
  }).join('');
  $('#emptyState').classList.toggle('hidden',list.length>0);
  document.querySelectorAll('.trip-card').forEach(el=>el.addEventListener('click',()=>openTrip(el.dataset.id)));
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
$('#tripForm').addEventListener('submit',async e=>{
  e.preventDefault();
  try{
    const members=$('#members').value.split(',').map(x=>x.trim()).filter(Boolean);
    const trip=await api('/api/trips',{method:'POST',body:JSON.stringify({name:$('#tripName').value,destination:$('#destination').value,currency:$('#currency').value,members})});
    $('#tripForm').reset();await load();openTrip(trip.id);toast('Trip created — let the adventure begin!');
  }catch(err){toast(err.message)}
});
$('#search').addEventListener('input',renderTrips);
async function openTrip(id){
  try{activeTrip=await api('/api/trips/'+id);renderModal();$('#modal').classList.remove('hidden')}
  catch(e){toast(e.message)}
}
function balances(t){
  const net=Object.fromEntries(t.members.map(m=>[m,0]));
  t.expenses.forEach(e=>{net[e.paidBy]+=e.amount;const share=e.amount/e.participants.length;e.participants.forEach(m=>net[m]-=share)});
  return net;
}
function settlements(t){
  const net=balances(t), debtors=[], creditors=[];
  Object.entries(net).forEach(([name,v])=>{if(v<-.005)debtors.push({name,amount:-v});if(v>.005)creditors.push({name,amount:v})});
  const out=[];let i=0,j=0;
  while(i<debtors.length&&j<creditors.length){const a=Math.min(debtors[i].amount,creditors[j].amount);if(a>.005)out.push(`${debtors[i].name} pays ${creditors[j].name} ${money(a,t.currency)}`);debtors[i].amount-=a;creditors[j].amount-=a;if(debtors[i].amount<.005)i++;if(creditors[j].amount<.005)j++}
  return out;
}
function renderModal(){
 const t=activeTrip,total=t.expenses.reduce((s,e)=>s+e.amount,0),net=balances(t),settle=settlements(t);
 $('#modalContent').innerHTML=`
 <p class="eyebrow">TRIP OVERVIEW</p><h2>${esc(t.name)}</h2><p class="modal-sub">${esc(t.destination||'Destination not set')} · ${t.members.length} members</p>
 <div class="stats"><div class="stat"><small>Total spent</small><strong>${money(total,t.currency)}</strong></div><div class="stat"><small>Expenses</small><strong>${t.expenses.length}</strong></div><div class="stat"><small>People</small><strong>${t.members.length}</strong></div></div>
 <div class="settlement"><h3>⚖ Suggested settlements</h3>${settle.length?settle.map(x=>`<p>→ ${esc(x)}</p>`).join(''):'<p>Everyone is settled up! 🎉</p>'}</div>
 <h3 style="font-size:15px">Add an expense</h3>
 <form id="expenseForm" class="expense-form">
 <label>What was it?<input name="title" required placeholder="Dinner, taxi, hotel..."></label>
 <label>Amount<input name="amount" required type="number" min="0.01" step="0.01" placeholder="0.00"></label>
 <label>Paid by<select name="paidBy">${t.members.map(m=>`<option>${esc(m)}</option>`).join('')}</select></label>
 <label>Date<input name="date" type="date" value="${new Date().toISOString().slice(0,10)}"></label>
 <div style="grid-column:1/-1"><small style="color:var(--muted)">Split between</small><div class="member-picks">${t.members.map((m,i)=>`<label class="pick"><input type="checkbox" name="participants" value="${esc(m)}" checked>${esc(m)}</label>`).join('')}</div></div>
 <button class="primary" type="submit">＋ Add expense</button></form>
 <h3 style="font-size:15px;margin-top:24px">Expense history</h3>
 <div>${t.expenses.length?t.expenses.map(e=>`<div class="expense-row"><div><strong>${esc(e.title)}</strong><small>${esc(e.date)} · Paid by ${esc(e.paidBy)} · Split ${e.participants.length} ways</small></div><div class="expense-right"><b>${money(e.amount,t.currency)}</b><button class="delete" data-expense="${e.id}">Delete</button></div></div>`).join(''):'<p class="modal-sub">No expenses yet. Add the first one above.</p>'}</div>
 <div style="display:flex;justify-content:space-between;align-items:center;margin-top:22px"><small style="color:var(--muted)">Trip members: ${t.members.map(esc).join(', ')}</small><button id="deleteTrip" class="delete">Delete trip</button></div>`;
 $('#expenseForm').addEventListener('submit',addExpense);
 document.querySelectorAll('[data-expense]').forEach(b=>b.addEventListener('click',()=>deleteExpense(b.dataset.expense)));
 $('#deleteTrip').addEventListener('click',deleteTrip);
}
async function addExpense(e){
 e.preventDefault();const f=new FormData(e.target);
 try{
  await api(`/api/trips/${activeTrip.id}/expenses`,{method:'POST',body:JSON.stringify({title:f.get('title'),amount:f.get('amount'),paidBy:f.get('paidBy'),date:f.get('date'),participants:f.getAll('participants')})});
  await load();activeTrip=await api('/api/trips/'+activeTrip.id);renderModal();toast('Expense added!');
 }catch(err){toast(err.message)}
}
async function deleteExpense(id){
 if(!confirm('Delete this expense?'))return;
 try{await api(`/api/trips/${activeTrip.id}/expenses/${id}`,{method:'DELETE'});await load();activeTrip=await api('/api/trips/'+activeTrip.id);renderModal();toast('Expense removed')}
 catch(e){toast(e.message)}
}
async function deleteTrip(){
 if(!confirm(`Delete "${activeTrip.name}" and all its expenses?`))return;
 try{await api('/api/trips/'+activeTrip.id,{method:'DELETE'});$('#modal').classList.add('hidden');activeTrip=null;await load();toast('Trip deleted')}
 catch(e){toast(e.message)}
}
$('#closeModal').addEventListener('click',()=>$('#modal').classList.add('hidden'));
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')$('#modal').classList.add('hidden')});
$('#themeBtn').addEventListener('click',()=>{document.body.classList.toggle('dark');$('#themeBtn').textContent=document.body.classList.contains('dark')?'☀':'☾'});
load().catch(e=>toast(e.message));
