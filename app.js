/* Gestio Pro - app.js
   - stockage local via localStorage
   - images en base64 (FileReader)
   - calendrier mensuel simple
   - notifications pour factures imminentes (1 jour)
   - export CSV
*/

// ---------- données (localStorage) ----------
let products = JSON.parse(localStorage.getItem('gp_products')) || [];
let ventes = JSON.parse(localStorage.getItem('gp_ventes')) || [];
let depList = JSON.parse(localStorage.getItem('gp_depList')) || [];
let revenus = Number(localStorage.getItem('gp_revenus')) || 0;
let capital = Number(localStorage.getItem('gp_capital')) || 0;
let depenses = Number(localStorage.getItem('gp_depenses')) || 0;

// ---------- utilitaires ----------
function saveAll(){
  localStorage.setItem('gp_products', JSON.stringify(products));
  localStorage.setItem('gp_ventes', JSON.stringify(ventes));
  localStorage.setItem('gp_depList', JSON.stringify(depList));
  localStorage.setItem('gp_revenus', String(revenus));
  localStorage.setItem('gp_capital', String(capital));
  localStorage.setItem('gp_depenses', String(depenses));
}

function joursRestants(dateStr){
  if(!dateStr) return null;
  const today = new Date(); today.setHours(0,0,0,0);
  const d = new Date(dateStr + 'T00:00:00');
  const diff = Math.ceil((d - today) / (1000*60*60*24));
  return diff;
}

function formatFCFA(n){
  return Number(n).toLocaleString('fr-FR') + ' FCFA';
}

// ---------- UI : onglets ----------
document.querySelectorAll('nav button.tab-btn').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    const tab = btn.dataset.tab;
    switchTab(tab);
  });
});

function switchTab(tab){
  document.querySelectorAll('main section.tab').forEach(s => s.style.display = 'none');
  const el = document.getElementById(tab);
  if(el) el.style.display = 'block';
  document.querySelectorAll('nav button.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`nav button[data-tab="${tab}"]`).classList.add('active');
  // update displays
  renderProducts(); renderDepenses(); renderCalendar(); updateCharts(); updateBilan();
}

// ---------- PRODUCT : ajout / affichage ----------
const productForm = document.getElementById('productForm');
const pImageInput = document.getElementById('pImage');
let pImageData = null;
pImageInput.addEventListener('change', e=>{
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    pImageData = ev.target.result;
    const img = document.getElementById('pPreview');
    img.src = pImageData; img.style.display = 'block';
  };
  reader.readAsDataURL(file);
});
productForm.addEventListener('submit', e=>{
  e.preventDefault();
  const name = document.getElementById('pName').value.trim();
  const price = Number(document.getElementById('pPrice').value) || 0;
  const qty = Number(document.getElementById('pQty').value) || 0;
  const cat = document.getElementById('pCat').value.trim() || 'Divers';
  const date = new Date().toISOString().slice(0,10);

  if(!name) return alert('Nom requis');
  products.push({id: Date.now(), nom:name, prix:price, qte:qty, categorie:cat, img:pImageData, date});
  capital += price * qty;
  saveAll();
  productForm.reset(); pImageData = null; document.getElementById('pPreview').style.display='none';
  renderProducts(); updateBilan(); updateCharts(); renderCalendar();
});

function renderProducts(){
  const list = document.getElementById('productList');
  list.innerHTML = '';
  products.forEach((p, i)=>{
    const div = document.createElement('div');
    div.className = 'product-item card';
    div.innerHTML = `
      <img src="${p.img || 'https://via.placeholder.com/120'}" alt="">
      <div class="product-info">
        <strong>${p.nom}</strong><br>
        Catégorie: ${p.categorie} · Prix: ${formatFCFA(p.prix)}<br>
        Quantité: <strong>${p.qte}</strong>
        <div style="margin-top:8px">
          <button class="small action sellBtn">Vendre 1</button>
          <button class="small" data-index="${i}">✎ Éditer</button>
          <button class="small" data-del="${i}">🗑 Suppr</button>
        </div>
      </div>
    `;
    // alert stock
    if(p.qte === 0){
      const badge = document.createElement('div'); badge.textContent = '⚠️ Rupture de stock'; badge.style.color='var(--danger)'; div.appendChild(badge);
    } else if(p.qte < 5){
      const badge = document.createElement('div'); badge.textContent = '⚠️ Stock faible'; badge.style.color='orange'; div.appendChild(badge);
    }
    list.appendChild(div);

    // sell btn
    div.querySelector('.sellBtn').addEventListener('click', ()=>{
      sellProduct(i);
    });
    // delete
    div.querySelector('[data-del]')?.addEventListener('click', ()=>{
      if(confirm('Supprimer ce produit ?')) {
        capital -= products[i].prix * products[i].qte;
        products.splice(i,1);
        saveAll(); renderProducts(); updateBilan(); updateCharts(); renderCalendar();
      }
    });
    // edit (simple)
    div.querySelector('[data-index]')?.addEventListener('click', ()=>{
      const np = prompt('Nouveau nom', p.nom) || p.nom;
      const npr = Number(prompt('Nouveau prix', p.prix) || p.prix);
      const nq = Number(prompt('Nouvelle quantité', p.qte) || p.qte);
      products[i].nom = np; products[i].prix = npr; products[i].qte = nq;
      saveAll(); renderProducts(); updateBilan(); updateCharts(); renderCalendar();
    });
  });
  document.getElementById('stockTotal').textContent = products.reduce((s,x)=>s+x.qte,0) + ' articles';
  document.getElementById('capital').textContent = formatFCFA(capital);
  document.getElementById('revenus').textContent = formatFCFA(revenus);
}

// vendre 1
function sellProduct(i){
  if(products[i].qte <= 0) return alert('Stock épuisé');
  products[i].qte--;
  ventes.push({id: Date.now(), produit:products[i].nom, prix:products[i].prix, date:new Date().toISOString().slice(0,10), payee:true});
  revenus += products[i].prix;
  saveAll(); renderProducts(); updateCharts(); updateBilan(); renderCalendar();
}

// ---------- DEPENSES / FACTURES ----------
const expenseForm = document.getElementById('expenseForm');
const eImageInput = document.getElementById('eImage');
let eImageData = null;
eImageInput.addEventListener('change', e=>{
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    eImageData = ev.target.result;
    const img = document.getElementById('ePreview'); img.src = eImageData; img.style.display = 'block';
  };
  reader.readAsDataURL(file);
});
expenseForm.addEventListener('submit', e=>{
  e.preventDefault();
  const montant = Number(document.getElementById('eMontant').value) || 0;
  const motif = document.getElementById('eMotif').value || 'Divers';
  const date = document.getElementById('eDate').value || new Date().toISOString().slice(0,10);
  const payee = document.getElementById('ePayee').value === 'true';
  depList.push({id: Date.now(), montant, motif, date, payee, img:eImageData});
  if(payee) depenses += montant;
  saveAll(); expenseForm.reset(); eImageData = null; document.getElementById('ePreview').style.display='none';
  renderDepenses(); updateBilan(); renderCalendar();
});

function renderDepenses(){
  const container = document.getElementById('expenseList'); container.innerHTML = '';
  let unpaid = 0;
  depList.slice().reverse().forEach((d, i)=>{
    const div = document.createElement('div'); div.className = 'card';
    const days = joursRestants(d.date);
    let stateClass = 'paid', stateText = '✅ Payée';
    if(!d.payee){
      if(days < 0) { stateClass = 'overdue'; stateText = '❌ En retard'; }
      else if(days <= 1) { stateClass = 'imminent'; stateText = '⏳ Proche'; }
      else { stateClass = ''; stateText = '❌ Non payée'; }
      unpaid++;
    }
    const colorText = d.payee ? 'green' : (joursRestants(d.date) <= 0 ? 'var(--danger)' : (joursRestants(d.date) <= 1 ? 'orange' : '#000'));
    div.innerHTML = `
      <div style="display:flex;gap:10px;align-items:flex-start">
        ${d.img ? `<img src="${d.img}" style="width:80px;height:80px;border-radius:8px;object-fit:cover" />` : ''}
        <div style="flex:1">
          <strong>${d.motif}</strong><br>
          Montant: <strong>${formatFCFA(d.montant)}</strong><br>
          Échéance: ${d.date} · <span style="color:${colorText}">${stateText}</span><br>
          Jours restants: <strong>${joursRestants(d.date)}</strong>
          <div style="margin-top:8px">
            <button class="small action markPaid">Marquer payé</button>
            <button class="small" data-del="${d.id}">Suppr</button>
          </div>
        </div>
      </div>
    `;
    container.appendChild(div);

    div.querySelector('.markPaid')?.addEventListener('click', ()=>{
      if(!d.payee){ d.payee = true; depenses += d.montant; saveAll(); renderDepenses(); updateBilan(); renderCalendar(); }
    });
    div.querySelector('[data-del]')?.addEventListener('click', ()=>{
      if(confirm('Supprimer cette dépense/facture ?')){
        const idx = depList.findIndex(x=>x.id===d.id);
        if(idx>=0){
          if(depList[idx].payee) depenses -= depList[idx].montant;
          depList.splice(idx,1); saveAll(); renderDepenses(); updateBilan(); renderCalendar();
        }
      }
    });
  });
  document.getElementById('billsAlert').textContent = unpaid;
  document.getElementById('depenses').textContent = formatFCFA(depenses);
}

// ---------- CHARTS ----------
let salesChart = null;
let bilanChart = null;
function initCharts(){
  const sctx = document.getElementById('salesChart').getContext('2d');
  salesChart = new Chart(sctx, {
    type:'line',
    data:{ labels: ventes.map(v=>v.date), datasets:[{label:'Ventes (FCFA)', data: ventes.map(v=>v.prix), borderColor:'#40739e', backgroundColor:'rgba(64,115,158,0.18)', fill:true}]},
    options:{responsive:true, maintainAspectRatio:false}
  });
  const bctx = document.getElementById('bilanChart').getContext('2d');
  bilanChart = new Chart(bctx, {
    type:'bar',
    data:{ labels:['Revenus','Capital','Dépenses'], datasets:[{label:'Montant', data:[revenus, capital, depenses], backgroundColor:['#44bd32','#40739e','#e84118']}]},
    options:{responsive:true, maintainAspectRatio:false}
  });
}
function updateCharts(){
  if(salesChart){
    salesChart.data.labels = ventes.map(v=>v.date);
    salesChart.data.datasets[0].data = ventes.map(v=>v.prix);
    salesChart.update();
  }
  if(bilanChart){
    bilanChart.data.datasets[0].data = [revenus, capital, depenses];
    bilanChart.update();
  }
}

// ---------- BILAN / STOCK VALUE ----------
function computeStockValue(){
  return products.reduce((s,p)=> s + (p.qte * p.prix), 0);
}
function updateBilan(){
  document.getElementById('bilanRevenus').textContent = formatFCFA(revenus);
  document.getElementById('bilanCapital').textContent = formatFCFA(capital);
  document.getElementById('bilanDepenses').textContent = formatFCFA(depenses);
  document.getElementById('bilanNet').textContent = formatFCFA(revenus - capital - depenses);
  document.getElementById('stockValue').textContent = 'Valeur totale stock: ' + formatFCFA(computeStockValue());
  document.getElementById('revenus').textContent = formatFCFA(revenus);
  document.getElementById('stockTotal').textContent = products.reduce((s,x)=>s+x.qte,0) + ' articles';
  document.getElementById('capital').textContent = formatFCFA(capital);
}

// ---------- EXPORT CSV ----------
function exportCSV(type){
  let csv = '';
  if(type === 'ventes'){
    csv = 'Produit,Prix,Date\n' + ventes.map(v=>`${v.produit},${v.prix},${v.date}`).join('\n');
  } else if(type === 'depenses'){
    csv = 'Montant,Date,Motif,Payee\n' + depList.map(d=>`${d.montant},${d.date},${d.motif},${d.payee}`).join('\n');
  } else if(type === 'bilan'){
    csv = 'Revenus,Capital,Depenses,BilanNet\n' + [revenus, capital, depenses, revenus-capital-depenses].join(',');
  }
  const blob = new Blob([csv], {type:'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = type + '.csv'; a.click();
  URL.revokeObjectURL(url);
}
document.getElementById('exportVentes').addEventListener('click', ()=> exportCSV('ventes'));
document.getElementById('exportDep').addEventListener('click', ()=> exportCSV('depenses'));
document.getElementById('exportBilan').addEventListener('click', ()=> exportCSV('bilan'));

// ---------- CALENDRIER (agenda mensuel simple) ----------
let calDate = new Date();
calDate.setDate(1);
function renderCalendar(){
  const grid = document.getElementById('calendarGrid');
  grid.innerHTML = '';
  const monthLabel = document.getElementById('monthLabel');
  const y = calDate.getFullYear(), m = calDate.getMonth();
  monthLabel.textContent = calDate.toLocaleString('fr-FR', {month:'long', year:'numeric'});

  // premier jour index
  const firstDayIndex = new Date(y,m,1).getDay(); // 0=dimanche
  // on veut commencer le calendrier lundi -> adapt: shift so monday first
  const shift = (firstDayIndex + 6) % 7; // now 0 = lundi
  const daysInMonth = new Date(y, m+1, 0).getDate();

  // Add blanks before first day
  for(let i=0;i<shift;i++){
    const d = document.createElement('div'); d.className='calendar-day'; grid.appendChild(d);
  }
  // Add days
  for(let day=1; day<=daysInMonth; day++){
    const dateKey = `${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const container = document.createElement('div'); container.className='calendar-day';
    const header = document.createElement('header'); header.textContent = day;
    container.appendChild(header);

    // find events
    const events = [];
    ventes.forEach(v=>{ if(v.date === dateKey) events.push({...v, kind:'vente'}); });
    depList.forEach(d=>{ if(d.date === dateKey) events.push({...d, kind:'dep'}); });

    events.forEach(ev=>{
      const span = document.createElement('span');
      const days = joursRestants(ev.date);
      if(ev.kind === 'vente'){
        span.className = 'event paid'; span.textContent = `${ev.produit} +${formatFCFA(ev.prix)}`;
      } else {
        if(ev.payee) span.className='event paid';
        else if(days <= 0) span.className='event overdue';
        else if(days <= 1) span.className='event imminent';
        else span.className='event';
        span.textContent = `${ev.motif} - ${formatFCFA(ev.montant)} ${ev.payee? '✅' : ''}`;
      }
      container.appendChild(span);
    });

    // click to open day quick actions
    container.addEventListener('click', ()=>{
      const want = confirm(`Actions pour ${dateKey} :\nOK = ajouter facture pour cette date\nAnnuler = voir les transactions existantes`);
      if(want){
        // prefill expense form then switch to Maison
        switchTab('maison');
        document.getElementById('eDate').value = dateKey;
      } else {
        // show list filtered
        const dayEvents = [...ventes.filter(v=>v.date===dateKey), ...depList.filter(d=>d.date===dateKey)];
        if(dayEvents.length === 0) alert('Aucune transaction ce jour.');
        else {
          let txt = 'Transactions:\\n';
          dayEvents.forEach(ev => {
            if(ev.produit) txt += `${ev.produit} (vente) ${formatFCFA(ev.prix)}\\n`;
            else txt += `${ev.motif} ${formatFCFA(ev.montant)} - ${ev.payee? 'Payée' : 'Non payée'}\\n`;
          });
          alert(txt);
        }
      }
    });

    grid.appendChild(container);
  }
  // prev/next month
  document.getElementById('prevMonth').onclick = ()=>{ calDate.setMonth(calDate.getMonth() - 1); renderCalendar(); };
  document.getElementById('nextMonth').onclick = ()=>{ calDate.setMonth(calDate.getMonth() + 1); renderCalendar(); };
}

// ---------- Notifications pour factures imminentes ----------
function notifierFactures(){
  if(!("Notification" in window)) return;
  depList.forEach(d=>{
    const days = joursRestants(d.date);
    if(!d.payee && days === 1){
      if(Notification.permission === 'granted'){
        new Notification('Facture à payer 🔔', { body: `${d.motif} : ${formatFCFA(d.montant)} échéance demain` });
      }
    }
  });
}
// Demande permission notifications si disponible
if("Notification" in window) {
  if(Notification.permission === 'default') Notification.requestPermission();
  // notifier toutes les 1h
  setInterval(notifierFactures, 3600000);
}

// ---------- initialisation UI ----------
function updateSalesChart(){
  if(salesChart) {
    salesChart.data.labels = ventes.map(v=>v.date);
    salesChart.data.datasets[0].data = ventes.map(v=>v.prix);
    salesChart.update();
  }
}
function updateAll(){
  renderProducts();
  renderDepenses();
  updateBilan();
  updateCharts();
  renderCalendar();
}
function updateCharts(){
  if(!salesChart || !bilanChart) initCharts();
  updateSalesChart();
  if(bilanChart){
    bilanChart.data.datasets[0].data = [revenus, capital, depenses];
    bilanChart.update();
  }
}
function initCharts(){
  initCharts = function(){}; // idempotent
  const sc = document.getElementById('salesChart').getContext('2d');
  salesChart = new Chart(sc, { type:'line', data:{labels:ventes.map(v=>v.date), datasets:[{label:'Ventes (FCFA)', data:ventes.map(v=>v.prix), borderColor:'#40739e', backgroundColor:'rgba(64,115,158,0.18)', fill:true}]}, options:{responsive:true} });
  const bc = document.getElementById('bilanChart').getContext('2d');
  bilanChart = new Chart(bc, { type:'bar', data:{labels:['Revenus','Capital','Dépenses'], datasets:[{label:'Montant', data:[revenus, capital, depenses], backgroundColor:['#44bd32','#40739e','#e84118']}]}, options:{responsive:true} });
}

// ---------- helper : clean startup ----------
(function startup(){
  // fix empty dates default
  if(products.length) products = products.map(p=> ({...p}) );
  if(depList.length) depList = depList.map(d => ({...d}) );
  // initial render
  initCharts();
  updateAll();

  // quick alert on open: factures en retard / imminentes
  const overdue = depList.filter(d => !d.payee && joursRestants(d.date) < 0).length;
  const imminent = depList.filter(d => !d.payee && joursRestants(d.date) === 1).length;
  if(overdue || imminent){
    let msg = '';
    if(overdue) msg += `${overdue} facture(s) en retard. `;
    if(imminent) msg += `${imminent} facture(s) échéance demain.`;
    alert(msg);
  }
})();


// expose some functions to console for debugging
window._GP = { products, ventes, depList, saveAll };