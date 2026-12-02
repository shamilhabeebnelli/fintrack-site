/* FinTrack Nelli - expenses, loans and EMI tracking. Data lives in localStorage only. */
(function(){
'use strict';
var LS_KEY='shbFinNelliV1';
var CATS=['Food','Fuel','Travel','Groceries','Bills','Rent','Health','Shopping','Education','Fun','Other'];
var state=null;

/* ---------- storage ---------- */
function blank(){return {expenses:[],loans:[]};}
function load(){
  try{
    var raw=localStorage.getItem(LS_KEY);
    if(!raw)return blank();
    var d=JSON.parse(raw);
    if(!d||typeof d!=='object')return blank();
    if(!Array.isArray(d.expenses))d.expenses=[];
    if(!Array.isArray(d.loans))d.loans=[];
    return d;
  }catch(e){return blank();}
}
function save(){
  try{localStorage.setItem(LS_KEY,JSON.stringify(state));return true;}
  catch(e){toast('Could not save. Browser storage is unavailable.','bad');return false;}
}
function uid(p){return p+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);}

/* ---------- money + date helpers ---------- */
function inr(n){
  n=Math.round((+n||0)*100)/100;
  var neg=n<0;n=Math.abs(n);
  var parts=n.toFixed(2).split('.');
  var x=parts[0],last3=x.slice(-3),rest=x.slice(0,-3);
  if(rest)last3=rest.replace(/\B(?=(\d{2})+(?!\d))/g,',')+','+last3;
  return (neg?'-':'')+'₹'+last3+'.'+parts[1];
}
function inr0(n){var s=inr(n);return s.replace(/\.\d\d$/,'');}
function todayStr(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function monthStr(dstr){return (dstr||'').slice(0,7);}
function fmtDate(dstr){
  if(!dstr)return '-';
  var d=new Date(dstr+'T00:00:00');
  if(isNaN(d))return dstr;
  return d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}

/* ---------- EMI math (reducing balance, monthly rests) ---------- */
function emiOf(P,annualRate,n){
  P=+P;n=+n;
  if(!(P>0)||!(n>0))return 0;
  var r=(+annualRate||0)/1200;
  if(r===0)return P/n;
  var f=Math.pow(1+r,n);
  return P*r*f/(f-1);
}
/* full schedule: rows of {k, date, emi, interest, principal, balance} */
function schedule(loan){
  var P=+loan.principal,n=+loan.months,r=(+loan.rate||0)/1200;
  var emi=emiOf(P,loan.rate,n);
  var rows=[],bal=P;
  var start=loan.start?new Date(loan.start+'T00:00:00'):new Date();
  for(var k=1;k<=n;k++){
    var interest=bal*r;
    var princ=emi-interest;
    if(k===n){princ=bal;emi=princ+interest;}
    bal=Math.max(0,bal-princ);
    var d=new Date(start.getFullYear(),start.getMonth()+k,Math.min(start.getDate(),28));
    rows.push({k:k,date:d.toISOString().slice(0,10),emi:emi,interest:interest,principal:princ,balance:bal});
  }
  return rows;
}
function loanProgress(loan){
  var paid=Array.isArray(loan.paid)?loan.paid.length:0;
  var sch=schedule(loan);
  var remaining=paid<=0?+loan.principal:(paid>=sch.length?0:sch[paid-1].balance);
  var totalInterest=sch.reduce(function(a,r){return a+r.interest;},0);
  return {paid:paid,months:+loan.months,remaining:remaining,totalInterest:totalInterest,emi:emiOf(loan.principal,loan.rate,loan.months),done:paid>=+loan.months};
}

/* ---------- toast ---------- */
function toast(msg,kind){
  var host=document.querySelector('.shb-toasts');
  if(!host){host=document.createElement('div');host.className='shb-toasts';document.body.appendChild(host);}
  var t=document.createElement('div');
  t.className='shb-toast'+(kind==='bad'?' bad':'');
  t.textContent=msg;
  host.appendChild(t);
  setTimeout(function(){t.remove();},3200);
}

/* ---------- router ---------- */
var ROUTES={
  dashboard:{title:'Dashboard',draw:drawDashboard},
  expenses:{title:'Expenses',draw:drawExpenses},
  loans:{title:'Loans & EMI',draw:drawLoans}
};
var NAV=[
  ['dashboard','Dashboard','M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10'],
  ['expenses','Expenses','M4 7h16M4 12h16M4 17h10'],
  ['loans','Loans & EMI','M12 3v18M17 7.5c-.8-1.6-2.7-2.5-5-2.5-3 0-5 1.5-5 3.5 0 5 10 2.5 10 7.5 0 2-2 3.5-5 3.5-2.3 0-4.2-.9-5-2.5']
];
function route(){
  var h=(location.hash||'#/dashboard').replace(/^#\//,'').split('?')[0];
  if(!ROUTES[h])h='dashboard';
  return h;
}
function renderNav(){
  var nav=document.getElementById('shbNav');
  var cur=route();
  nav.innerHTML=NAV.map(function(n){
    return '<a href="#/'+n[0]+'" class="'+(n[0]===cur?'on':'')+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+n[1+1]+'"/></svg>'+n[1]+'</a>';
  }).join('');
}
function draw(){
  renderNav();
  var r=route();
  document.getElementById('shbTitle').textContent=ROUTES[r].title;
  var main=document.getElementById('shbMain');
  var fresh=main.cloneNode(false);
  main.replaceWith(fresh);
  ROUTES[r].draw(fresh);
  fresh.focus({preventScroll:true});
  closeSide();
}

/* ---------- shared bits ---------- */
function card(cls,inner){return '<section class="shb-card '+cls+'">'+inner+'</section>';}
function emptyBox(title,sub,cta){
  return '<div class="shb-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M9 15c1.5 1.2 4.5 1.2 6 0"/></svg><b>'+esc(title)+'</b><div>'+esc(sub)+'</div>'+(cta||'')+'</div>';
}
function field(label,inner){return '<div class="shb-field"><label>'+esc(label)+'</label>'+inner+'</div>';}
function catOptions(sel){
  return CATS.map(function(c){return '<option '+(c===sel?'selected':'')+'>'+c+'</option>';}).join('');
}

/* ---------- dashboard ---------- */
function drawDashboard(main){
  var tm=monthStr(todayStr());
  var mexp=state.expenses.filter(function(e){return monthStr(e.date)===tm;});
  var mTotal=mexp.reduce(function(a,e){return a+ +e.amount;},0);
  var allTotal=state.expenses.reduce(function(a,e){return a+ +e.amount;},0);
  var active=state.loans.filter(function(l){return !loanProgress(l).done;});
  var emiOut=active.reduce(function(a,l){return a+emiOf(l.principal,l.rate,l.months);},0);
  var remaining=active.reduce(function(a,l){return a+loanProgress(l).remaining;},0);

  var byCat={};
  mexp.forEach(function(e){byCat[e.cat]=(byCat[e.cat]||0)+ +e.amount;});
  var catRows=Object.keys(byCat).sort(function(a,b){return byCat[b]-byCat[a];});
  var maxCat=catRows.length?byCat[catRows[0]]:1;

  var recent=state.expenses.slice().sort(function(a,b){return (b.date+b.id).localeCompare(a.date+a.id);}).slice(0,8);

  var h='';
  h+='<div class="shb-hero"><h2>Your money, month by month.</h2><p>Expenses, loans and EMIs tracked on this device only. Nothing leaves your browser.</p>';
  h+='<div class="shb-row"><a class="shb-btn shb-btn-pri" href="#/expenses">+ Add expense</a><a class="shb-btn" href="#/loans">+ Add loan</a></div></div>';

  h+='<div class="shb-grid shb-g4" style="margin-bottom:16px">';
  h+=card('hov','<div class="shb-stat"><b>'+inr0(mTotal)+'</b><span>Spent this month</span></div>');
  h+=card('hov','<div class="shb-stat"><b>'+state.expenses.length+'</b><span>Expenses recorded</span></div>');
  h+=card('hov','<div class="shb-stat"><b>'+inr0(emiOut)+'</b><span>Monthly EMI outflow</span></div>');
  h+=card('hov','<div class="shb-stat"><b>'+inr0(remaining)+'</b><span>Loan balance left</span></div>');
  h+='</div>';

  h+='<div class="shb-grid shb-dash">';
  var left='<h2>This month by category</h2>';
  if(!catRows.length){
    left+=emptyBox('No expenses yet this month','Add your first expense and the breakdown appears here.','<div style="margin-top:12px"><a class="shb-btn shb-btn-pri" href="#/expenses">+ Add expense</a></div>');
  }else{
    catRows.forEach(function(c){
      left+='<div class="shb-bar-row"><span>'+esc(c)+'</span><div class="shb-bar-track"><div class="shb-bar-fill" style="width:'+Math.max(3,Math.round(byCat[c]/maxCat*100))+'%"></div></div><span class="r" style="text-align:right">'+inr0(byCat[c])+'</span></div>';
    });
  }
  h+=card('hov',left);

  var right='<h2>Recent expenses</h2>';
  if(!recent.length){
    right+=emptyBox('Nothing recorded','Your latest expenses will show up here.');
  }else{
    right+='<table class="shb-table"><tbody>';
    recent.forEach(function(e){
      right+='<tr><td><b>'+esc(e.note||e.cat)+'</b><div class="shb-mut2">'+esc(e.cat)+' · '+fmtDate(e.date)+'</div></td><td class="r">'+inr(e.amount)+'</td></tr>';
    });
    right+='</tbody></table>';
  }
  right+='<div class="shb-mut2" style="margin-top:10px">All time: '+inr(allTotal)+' across '+state.expenses.length+' expenses.</div>';
  h+=card('hov',right);
  h+='</div>';

  main.innerHTML=h;
}

/* ---------- expenses ---------- */
var expMonthFilter='';
function drawExpenses(main){
  var h='';
  h+='<div class="shb-err" id="shbErr"></div>';
  h+='<div class="shb-grid shb-dash">';
  var form='<h2>Add an expense</h2>';
  form+='<form id="shbExpForm" novalidate>';
  form+='<div class="shb-grid" style="gap:12px">';
  form+=field('Date','<input class="shb-in" type="date" id="shbExpDate" value="'+todayStr()+'" max="'+todayStr()+'">');
  form+=field('Amount (₹)','<input class="shb-in" type="number" id="shbExpAmt" min="0.01" step="0.01" placeholder="0.00" inputmode="decimal">');
  form+=field('Category','<select class="shb-in" id="shbExpCat">'+catOptions('Food')+'</select>');
  form+=field('Note (optional)','<input class="shb-in" type="text" id="shbExpNote" maxlength="80" placeholder="e.g. lunch with friends">');
  form+='</div><div class="shb-note-err" id="shbExpErr"></div>';
  form+='<div class="shb-row" style="margin-top:12px"><button class="shb-btn shb-btn-pri" type="submit">Save expense</button></div></form>';
  h+=card('',form);

  var months={};
  state.expenses.forEach(function(e){months[monthStr(e.date)]=1;});
  var mkeys=Object.keys(months).sort().reverse();
  if(!expMonthFilter||!months[expMonthFilter])expMonthFilter=mkeys[0]||monthStr(todayStr());
  var list=state.expenses.filter(function(e){return monthStr(e.date)===expMonthFilter;}).sort(function(a,b){return (b.date+b.id).localeCompare(a.date+a.id);});
  var mtotal=list.reduce(function(a,e){return a+ +e.amount;},0);

  var right='<div class="shb-loan-head"><h2>Expenses</h2><span class="shb-badge">'+inr(mtotal)+' in view</span></div>';
  if(mkeys.length){
    right+='<div class="shb-tabs">';
    mkeys.forEach(function(m){
      var d=new Date(m+'-02T00:00:00');
      var lab=d.toLocaleDateString('en-IN',{month:'short',year:'numeric'});
      right+='<button class="shb-tab '+(m===expMonthFilter?'on':'')+'" data-month="'+m+'">'+lab+'</button>';
    });
    right+='</div>';
  }
  if(!state.expenses.length){
    right+=emptyBox('No expenses yet','Use the form to record your first expense.');
  }else if(!list.length){
    right+=emptyBox('Nothing in this month','Pick another month above.');
  }else{
    right+='<table class="shb-table"><thead><tr><th>Expense</th><th>Date</th><th class="r">Amount</th><th></th></tr></thead><tbody>';
    list.forEach(function(e){
      right+='<tr><td><b>'+esc(e.note||e.cat)+'</b><div class="shb-mut2">'+esc(e.cat)+'</div></td><td>'+fmtDate(e.date)+'</td><td class="r">'+inr(e.amount)+'</td><td class="r"><button class="shb-btn shb-btn-sm shb-btn-ghost shb-btn-bad" data-del-exp="'+e.id+'">Delete</button></td></tr>';
    });
    right+='</tbody></table>';
  }
  h+=card('',right);
  h+='</div>';
  main.innerHTML=h;

  document.getElementById('shbExpForm').addEventListener('submit',function(ev){
    ev.preventDefault();
    var errEl=document.getElementById('shbExpErr');errEl.textContent='';
    var date=document.getElementById('shbExpDate').value;
    var amt=parseFloat(document.getElementById('shbExpAmt').value);
    var cat=document.getElementById('shbExpCat').value;
    var note=document.getElementById('shbExpNote').value.trim();
    if(!date){errEl.textContent='Pick a date.';return;}
    if(isNaN(new Date(date+'T00:00:00'))){errEl.textContent='That date is not valid.';return;}
    if(!(amt>0)){errEl.textContent='Enter an amount above zero.';return;}
    if(amt>1e9){errEl.textContent='That amount looks too large to be real.';return;}
    state.expenses.push({id:uid('ex'),date:date,amount:Math.round(amt*100)/100,cat:cat,note:note});
    if(!save())return;
    expMonthFilter=monthStr(date);
    toast('Expense saved: '+inr(amt));
    draw();
  });

  main.addEventListener('click',function(ev){
    var mbtn=ev.target.closest('[data-month]');
    if(mbtn){expMonthFilter=mbtn.getAttribute('data-month');draw();return;}
    var del=ev.target.closest('[data-del-exp]');
    if(del){
      var id=del.getAttribute('data-del-exp');
      state.expenses=state.expenses.filter(function(e){return e.id!==id;});
      save();toast('Expense deleted.');draw();
    }
  });
}

/* ---------- loans ---------- */
var openLoanId=null,showAmortId=null;
function drawLoans(main){
  var h='';
  h+='<div class="shb-grid shb-dash">';
  var form='<h2>Add a loan</h2>';
  form+='<form id="shbLoanForm" novalidate><div class="shb-grid" style="gap:12px">';
  form+=field('Loan name','<input class="shb-in" type="text" id="shbLnName" maxlength="60" placeholder="e.g. Bike loan">');
  form+=field('Principal (₹)','<input class="shb-in" type="number" id="shbLnP" min="1" step="1" placeholder="100000" inputmode="numeric">');
  form+=field('Annual interest rate (%)','<input class="shb-in" type="number" id="shbLnR" min="0" max="60" step="0.01" placeholder="10.5" inputmode="decimal">');
  form+=field('Tenure (months)','<input class="shb-in" type="number" id="shbLnN" min="1" max="600" step="1" placeholder="36" inputmode="numeric">');
  form+=field('First EMI month','<input class="shb-in" type="month" id="shbLnStart" value="'+monthStr(todayStr())+'">');
  form+='</div><div class="shb-note-err" id="shbLnErr"></div>';
  form+='<div class="shb-card" id="shbLnPreview" style="margin-top:12px;padding:12px;background:#f7f8fc"><span class="shb-mut2">EMI preview appears as you type.</span></div>';
  form+='<div class="shb-row" style="margin-top:12px"><button class="shb-btn shb-btn-pri" type="submit">Save loan</button></div></form>';
  h+=card('',form);

  var right='<div class="shb-loan-head"><h2>Your loans</h2><span class="shb-badge">'+state.loans.length+' tracked</span></div>';
  if(!state.loans.length){
    right+=emptyBox('No loans tracked','Add a loan to see its EMI, full amortization schedule and remaining balance.');
  }else{
    state.loans.forEach(function(l){
      var p=loanProgress(l);
      var pct=p.months?Math.round(p.paid/p.months*100):0;
      right+='<div class="shb-card" style="margin-top:12px;padding:16px;background:#f7f8fc">';
      right+='<div class="shb-loan-head"><div><b style="font-size:16px">'+esc(l.name)+'</b><div class="shb-mut2">'+inr0(l.principal)+' · '+(+l.rate)+'% · '+l.months+' months · from '+fmtDate((l.start||'')+'-01')+'</div></div>';
      right+='<span class="shb-badge '+(p.done?'ok':'')+'">'+(p.done?'Closed':'EMI '+inr0(p.emi))+'</span></div>';
      right+='<div class="shb-prog" style="margin:12px 0 6px"><i style="width:'+pct+'%"></i></div>';
      right+='<div class="shb-mut2">'+p.paid+' of '+p.months+' EMIs paid · balance '+inr(p.remaining)+' · total interest '+inr0(p.totalInterest)+'</div>';
      right+='<div class="shb-row" style="margin-top:10px">';
      if(!p.done)right+='<button class="shb-btn shb-btn-sm shb-btn-pri" data-pay="'+l.id+'">Mark EMI paid</button>';
      right+='<button class="shb-btn shb-btn-sm" data-amort="'+l.id+'">'+(showAmortId===l.id?'Hide':'View')+' schedule</button>';
      if(p.paid>0)right+='<button class="shb-btn shb-btn-sm shb-btn-ghost" data-unpay="'+l.id+'">Undo last payment</button>';
      right+='<button class="shb-btn shb-btn-sm shb-btn-ghost shb-btn-bad" data-del-loan="'+l.id+'">Delete</button>';
      right+='</div>';
      if(showAmortId===l.id){
        var sch=schedule(l);
        right+='<div class="shb-amort"><table class="shb-table"><thead><tr><th>#</th><th>Month</th><th class="r">EMI</th><th class="r">Interest</th><th class="r">Principal</th><th class="r">Balance</th></tr></thead><tbody>';
        sch.forEach(function(r,i){
          var paidRow=i<p.paid;
          right+='<tr style="'+(paidRow?'opacity:.45':'')+'"><td>'+r.k+'</td><td>'+fmtDate(r.date)+'</td><td class="r">'+inr(r.emi)+'</td><td class="r">'+inr(r.interest)+'</td><td class="r">'+inr(r.principal)+'</td><td class="r">'+inr(r.balance)+'</td></tr>';
        });
        right+='</tbody></table></div>';
      }
      right+='</div>';
    });
  }
  h+=card('',right);
  h+='</div>';
  main.innerHTML=h;

  function preview(){
    var P=parseFloat(document.getElementById('shbLnP').value);
    var R=parseFloat(document.getElementById('shbLnR').value);
    var N=parseInt(document.getElementById('shbLnN').value,10);
    var el=document.getElementById('shbLnPreview');
    if(P>0&&N>0&&!isNaN(R)&&R>=0){
      var emi=emiOf(P,R,N);
      var tot=emi*N;
      el.innerHTML='<div class="shb-row shb-sp"><span>Monthly EMI <b style="color:var(--or2)">'+inr(emi)+'</b></span><span class="shb-mut2">Total interest '+inr0(tot-P)+' · repay '+inr0(tot)+'</span></div>';
    }else{
      el.innerHTML='<span class="shb-mut2">EMI preview appears as you type.</span>';
    }
  }
  ['shbLnP','shbLnR','shbLnN'].forEach(function(id){document.getElementById(id).addEventListener('input',preview);});

  document.getElementById('shbLoanForm').addEventListener('submit',function(ev){
    ev.preventDefault();
    var errEl=document.getElementById('shbLnErr');errEl.textContent='';
    var name=document.getElementById('shbLnName').value.trim();
    var P=parseFloat(document.getElementById('shbLnP').value);
    var R=parseFloat(document.getElementById('shbLnR').value);
    var N=parseInt(document.getElementById('shbLnN').value,10);
    var start=document.getElementById('shbLnStart').value;
    if(!name){errEl.textContent='Give the loan a name.';return;}
    if(!(P>0)){errEl.textContent='Principal must be above zero.';return;}
    if(isNaN(R)||R<0||R>60){errEl.textContent='Rate must be between 0 and 60%.';return;}
    if(!(N>=1)||N>600){errEl.textContent='Tenure must be 1 to 600 months.';return;}
    if(!start){errEl.textContent='Pick the first EMI month.';return;}
    state.loans.push({id:uid('ln'),name:name,principal:Math.round(P*100)/100,rate:R,months:N,start:start,paid:[]});
    if(!save())return;
    toast('Loan saved. EMI '+inr(emiOf(P,R,N))+'/month.');
    draw();
  });

  main.addEventListener('click',function(ev){
    var pay=ev.target.closest('[data-pay]');
    if(pay){
      var l=state.loans.find(function(x){return x.id===pay.getAttribute('data-pay');});
      if(l){l.paid=l.paid||[];l.paid.push({id:uid('pm'),date:todayStr()});save();toast('EMI marked paid for '+l.name+'.');draw();}
      return;
    }
    var unpay=ev.target.closest('[data-unpay]');
    if(unpay){
      var l2=state.loans.find(function(x){return x.id===unpay.getAttribute('data-unpay');});
      if(l2&&l2.paid&&l2.paid.length){l2.paid.pop();save();toast('Last payment undone.');draw();}
      return;
    }
    var am=ev.target.closest('[data-amort]');
    if(am){var aid=am.getAttribute('data-amort');showAmortId=(showAmortId===aid?null:aid);draw();return;}
    var dl=ev.target.closest('[data-del-loan]');
    if(dl){
      var id=dl.getAttribute('data-del-loan');
      state.loans=state.loans.filter(function(x){return x.id!==id;});
      save();toast('Loan deleted.');draw();
    }
  });
}

/* ---------- side drawer (mobile) ---------- */
function closeSide(){
  document.body.classList.remove('shb-open');
  var b=document.getElementById('shbBurger');if(b)b.setAttribute('aria-expanded','false');
}
function wireChrome(){
  var burger=document.getElementById('shbBurger');
  burger.addEventListener('click',function(){
    var open=!document.body.classList.contains('shb-open');
    document.body.classList.toggle('shb-open',open);
    burger.setAttribute('aria-expanded',open?'true':'false');
  });
  document.getElementById('shbScrim').addEventListener('click',closeSide);
  document.querySelector('.shb-top-cta').addEventListener('click',function(){location.hash='#/expenses';});
}

/* ---------- boot ---------- */
function boot(){
  state=load();
  wireChrome();
  window.addEventListener('hashchange',draw);
  /* simulate a short boot so the loading state is real, then draw */
  setTimeout(draw,250);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
