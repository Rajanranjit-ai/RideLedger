
const $=id=>document.getElementById(id);
const DB_NAME="RideLedgerDB", DB_VERSION=1;
let db;
let selectedRange='month';

function money(v){return new Intl.NumberFormat("en-AU",{style:"currency",currency:"AUD"}).format(Number(v||0))}
function today(){return new Date().toISOString().slice(0,10)}
function currentMonth(){return new Date().toISOString().slice(0,7)}
function num(v){const n=Number(String(v??"").replace(/[$,A]/g,""));return isFinite(n)?n:0}
function hashText(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)}

function openDb(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,DB_VERSION);
    req.onupgradeneeded=()=>{
      const d=req.result;
      if(!d.objectStoreNames.contains("transactions")){
        const s=d.createObjectStore("transactions",{keyPath:"id",autoIncrement:true});
        s.createIndex("date","date"); s.createIndex("platform","platform"); s.createIndex("importHash","importHash",{unique:false});
      }
      if(!d.objectStoreNames.contains("receipts")){
        const s=d.createObjectStore("receipts",{keyPath:"id",autoIncrement:true}); s.createIndex("date","date");
      }
    };
    req.onsuccess=()=>{db=req.result;resolve(db)};
    req.onerror=()=>reject(req.error);
  });
}
function store(name,mode="readonly"){return db.transaction(name,mode).objectStore(name)}
function getAll(name){return new Promise((res,rej)=>{const r=store(name).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function add(name,obj){return new Promise((res,rej)=>{const r=store(name,"readwrite").add(obj);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function clearStore(name){return new Promise((res,rej)=>{const r=store(name,"readwrite").clear();r.onsuccess=()=>res();r.onerror=()=>rej(r.error)})}

function quarterForDate(d=new Date()){
  const y=d.getFullYear(), q=Math.floor(d.getMonth()/3);
  return {start:new Date(y,q*3,1),end:new Date(y,q*3+3,0),label:`Q${q+1} ${y}`};
}
function iso(d){return d.toISOString().slice(0,10)}
function inRangeDate(s,a,b){return s>=iso(a)&&s<=iso(b)}


function startOfWeek(d=new Date()){const x=new Date(d);const day=x.getDay()||7;x.setDate(x.getDate()-day+1);x.setHours(0,0,0,0);return x}
function endOfWeek(d=new Date()){const x=startOfWeek(d);x.setDate(x.getDate()+6);x.setHours(23,59,59,999);return x}
function financialYearRange(d=new Date()){const y=d.getFullYear(),m=d.getMonth(),sy=m>=6?y:y-1;return {start:new Date(sy,6,1),end:new Date(sy+1,5,30),label:`FY ${sy}/${String(sy+1).slice(-2)}`}}
function selectedPeriod(){
  const now=new Date();
  if(selectedRange==="week")return {start:startOfWeek(now),end:endOfWeek(now),label:"This Week"};
  if(selectedRange==="quarter"){const q=quarterForDate(now);return q;}
  if(selectedRange==="fy")return financialYearRange(now);
  if(selectedRange==="all")return {start:new Date(2000,0,1),end:new Date(2100,0,1),label:"All Time"};
  const mf=$("monthFilter").value||currentMonth(),[y,m]=mf.split("-").map(Number);
  return {start:new Date(y,m-1,1),end:new Date(y,m,0),label:new Date(y,m-1,1).toLocaleString("en-AU",{month:"long",year:"numeric"})};
}
function rangeTransactions(tx){const p=selectedPeriod();return tx.filter(x=>x.date&&inRangeDate(x.date,p.start,p.end))}
function driverScore(gross,fees,other,gst){if(gross<=0)return "--";return Math.max(0,Math.min(100,Math.round(((gross-fees-other-Math.max(0,gst))/gross)*100)))}

async function refresh(){
  const tx=await getAll("transactions");
  const receipts=await getAll("receipts");
  const p=selectedPeriod();
  const viewTx=rangeTransactions(tx);

  const uber=viewTx.filter(x=>x.type==="income"&&x.platform==="Uber").reduce((a,x)=>a+num(x.amount),0);
  const didi=viewTx.filter(x=>x.type==="income"&&x.platform==="DiDi").reduce((a,x)=>a+num(x.amount),0);
  const income=viewTx.filter(x=>x.type==="income").reduce((a,x)=>a+num(x.amount),0);
  const expenses=viewTx.filter(x=>x.type==="expense").reduce((a,x)=>a+num(x.amount),0);
  const fees=viewTx.filter(x=>x.type==="expense"&&/platform fee/i.test(x.description||"")).reduce((a,x)=>a+num(x.amount),0);
  const otherExp=Math.max(0,expenses-fees);

  $("uberGross").textContent=money(uber);
  $("didiGross").textContent=money(didi);
  $("expensesTotal").textContent=money(expenses);
  $("netTotal").textContent=money(income-expenses);

  const g1=viewTx.filter(x=>x.type==="income"&&x.includeG1!==false).reduce((a,x)=>a+num(x.amount),0);
  const oneA=viewTx.filter(x=>x.type==="income").reduce((a,x)=>a+num(x.gst),0);
  const oneB=viewTx.filter(x=>x.type==="expense").reduce((a,x)=>a+num(x.gst),0);
  const gst=oneA-oneB;
  const real=income-expenses-gst;

  $("quarterLabel").textContent=`Selected period: ${p.label} • ${iso(p.start)} to ${iso(p.end)}`;
  $("g1").textContent=money(g1);$("oneA").textContent=money(oneA);$("oneB").textContent=money(oneB);$("gstPayable").textContent=money(gst);
  $("realTakeHome").textContent=money(real);$("intelGross").textContent=money(income);$("intelFees").textContent=money(fees);$("intelOtherExp").textContent=money(otherExp);$("intelGST").textContent=money(gst);$("intelNet").textContent=money(real);
  $("driverScore").textContent=driverScore(income,fees,otherExp,gst);
  $("bestPlatform").textContent=uber===didi?(uber>0?"Tie":"--"):(uber>didi?"Uber":"DiDi");

  let insight="Import data to see your smart insight.";
  if(income>0){
    insight=uber>didi?`Uber made ${money(uber-didi)} more gross income than DiDi.`:didi>uber?`DiDi made ${money(didi-uber)} more gross income than Uber.`:"Uber and DiDi are tied.";
    if(gst>0)insight+=` Keep about ${money(gst)} aside for estimated GST.`;
    if(expenses/income>0.35)insight+=` Expenses are ${Math.round(expenses/income*100)}% of gross income.`;
  }
  $("smartInsight").textContent=insight;

  const body=$("txBody");body.innerHTML="";
  [...viewTx].sort((a,b)=>String(b.date).localeCompare(String(a.date))).forEach(x=>{
    const tr=document.createElement("tr");
    tr.innerHTML=`<td>${x.date||""}</td><td>${x.type}</td><td>${x.platform||""}</td><td>${x.description||""}</td><td>${money(x.amount)}</td><td>${money(x.gst)}</td>`;
    body.appendChild(tr);
  });

  const rl=$("receiptList");rl.innerHTML="";
  [...receipts].sort((a,b)=>String(b.date).localeCompare(String(a.date))).forEach(r=>{
    const el=document.createElement("div");el.className="receipt-card";
    el.innerHTML=`<img src="${r.imageData}" alt="Receipt"><div><b>${r.vendor||"Receipt"}</b><small>${r.date||""}</small><div>${money(r.amount)} • GST ${money(r.gst)}</div><small>${r.category||""}</small></div>`;
    rl.appendChild(el);
  });
}

function openModal(title,html){$("modalTitle").textContent=title;$("modalBody").innerHTML=html;$("modal").classList.remove("hidden")}
function closeModal(){$("modal").classList.add("hidden")}
$("closeModalBtn").onclick=closeModal;

async function readPdfText(file){
  const pdfjsLib=await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
  pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
  const data=await file.arrayBuffer();
  const pdf=await pdfjsLib.getDocument({data}).promise;
  let text="";
  for(let i=1;i<=pdf.numPages;i++){
    const p=await pdf.getPage(i),c=await p.getTextContent();
    text+=c.items.map(x=>x.str).join(" ")+"\n";
  }
  return text;
}
function match(text,rx){const m=text.match(rx);return m?m[1].trim():""}
function parseDiDi(text){
  const period=match(text,/Tax Summary for the Period\s+(\d{2}\/\d{4})/i);
  const gross=num(match(text,/Gross Rider Fares\s+A?\$?\s*([\d,]+\.\d{2})/i));
  const rewards=num(match(text,/Rewards\s+A?\$?\s*([\d,]+\.\d{2})/i));
  const fee=num(match(text,/DiDi Service Fee\s+A?\$?\s*([\d,]+\.\d{2})/i));
  const income=num(match(text,/INCOME\s+A?\$?\s*([\d,]+\.\d{2})/i));
  const km=num(match(text,/ON TRIP DISTANCE\s+([\d,.]+)\s*Km/i));
  let date=today();
  if(period){const [mm,yy]=period.split("/");date=`${yy}-${mm}-01`}
  return {date,gross,rewards,fee,income,km,period};
}
function parseUber(text){
  const period=match(text,/Weekly Statement\s+(\d{1,2}\s*[A-Za-z]{3},\s*\d{4}\s*\d{1,2}(?:am|pm)\s*-\s*\d{1,2}\s*[A-Za-z]{3},\s*\d{4}\s*\d{1,2}(?:am|pm))/i)
    || match(text,/(\d{1,2}\s*[A-Za-z]{3},\s*\d{4}\s*\d{1,2}(?:am|pm)\s*-\s*\d{1,2}\s*[A-Za-z]{3},\s*\d{4}\s*\d{1,2}(?:am|pm))/i);

  const earnings=num(match(text,/Your earnings\s+\$?\s*([\d,]+\.\d{2})/i));
  const fare=num(match(text,/Breakdown of Your earnings[\s\S]*?Fare\s+\$?\s*([\d,]+\.\d{2})/i));
  const serviceFee=Math.abs(num(match(text,/Service Fee\s+-?\$?\s*([\d,]+\.\d{2})/i)));
  const tips=num(match(text,/Tip\s+\$?\s*([\d,]+\.\d{2})/i));
  const refunds=Math.abs(num(match(text,/Refunds\s*&\s*Expenses\s+-?\$?\s*([\d,]+\.\d{2})/i)));
  const payouts=num(match(text,/Payouts\s+\$?\s*([\d,]+\.\d{2})/i));
  const endingBalance=num(match(text,/Ending balance[\s\S]*?\$?\s*([\d,]+\.\d{2})/i));
  const startingBalance=num(match(text,/Starting balance[\s\S]*?\$?\s*([\d,]+\.\d{2})/i));
  const bookingFeeDeduction=Math.abs(num(match(text,/Booking fee \(deduction\)\s+-?\$?\s*([\d,]+\.\d{2})/i)));
  const bookingFeePayment=num(match(text,/Booking fee \(payment\)\s+\$?\s*([\d,]+\.\d{2})/i));

  let date=today();
  const dm=text.match(/(\d{1,2})\s*([A-Za-z]{3}),\s*(\d{4})/i);
  if(dm){
    const months={Jan:"01",Feb:"02",Mar:"03",Apr:"04",May:"05",Jun:"06",Jul:"07",Aug:"08",Sep:"09",Oct:"10",Nov:"11",Dec:"12"};
    const mm=months[dm[2][0].toUpperCase()+dm[2].slice(1,3).toLowerCase()]||"01";
    date=`${dm[3]}-${mm}-${String(dm[1]).padStart(2,"0")}`;
  }
  return {period,date,earnings,fare,serviceFee,tips,refunds,payouts,endingBalance,startingBalance,bookingFeeDeduction,bookingFeePayment};
}
function reviewStatement(kind,file,text,data){
  const safe=text.slice(0,2500);
  let fields="";
  if(kind==="DiDi"){
    fields=`<div class="form-grid">
      <label>Date<input id="rDate" type="date" value="${data.date}"></label>
      <label>Gross Rider Fares<input id="rAmount" type="number" step="0.01" value="${data.gross||""}"></label>
      <label>Rewards<input id="rRewards" type="number" step="0.01" value="${data.rewards||""}"></label>
      <label>DiDi Service Fee<input id="rFee" type="number" step="0.01" value="${data.fee||""}"></label>
      <label>GST on Sales<input id="rGstSales" type="number" step="0.01" placeholder="Enter from source / review"></label>
      <label>GST Credit on Fee<input id="rGstFee" type="number" step="0.01" placeholder="Enter from tax invoice"></label>
      <label>On-trip km<input id="rKm" type="number" step="0.01" value="${data.km||""}"></label>
    </div>`;
  }else if(kind==="Uber"){
    fields=`<div class="form-grid">
      <label>Statement date<input id="rDate" type="date" value="${data.date||today()}"></label>
      <label>Your earnings<input id="rAmount" type="number" step="0.01" value="${data.earnings||""}"></label>
      <label>Gross Fare<input id="rUberFare" type="number" step="0.01" value="${data.fare||""}"></label>
      <label>Uber Service Fee<input id="rFee" type="number" step="0.01" value="${data.serviceFee||""}"></label>
      <label>Tips<input id="rTips" type="number" step="0.01" value="${data.tips||""}"></label>
      <label>Refunds & Expenses<input id="rRefunds" type="number" step="0.01" value="${data.refunds||""}"></label>
      <label>Payouts<input id="rPayouts" type="number" step="0.01" value="${data.payouts||""}"></label>
      <label>Ending Balance<input id="rEnding" type="number" step="0.01" value="${data.endingBalance||""}"></label>
      <label>GST on Sales<input id="rGstSales" type="number" step="0.01" placeholder="Confirm from Uber tax invoice"></label>
      <label>GST Credit on Fee<input id="rGstFee" type="number" step="0.01" placeholder="Confirm from Uber tax invoice"></label>
    </div>
    <p class="muted">Period: ${data.period||"Not detected"}</p>`;
  }else{
    fields=`<div class="form-grid">
      <label>Date<input id="rDate" type="date" value="${today()}"></label>
      <label>Amount<input id="rAmount" type="number" step="0.01"></label>
      <label>Type<select id="rType"><option value="expense">Expense</option><option value="income">Income</option></select></label>
      <label>GST<input id="rGstSales" type="number" step="0.01"></label>
      <label>Description<input id="rDesc" value="Bank PDF import"></label>
    </div>`;
  }
  openModal(`${kind} PDF Review`,`${fields}<h3>Extracted text</h3><div class="text-preview">${safe.replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]))}</div><div class="form-actions"><button id="cancelReview" class="secondary">Cancel</button><button id="saveReview">Confirm Import</button></div>`);
  $("cancelReview").onclick=closeModal;
  $("saveReview").onclick=async()=>{
    const h=hashText(`${kind}|${file.name}|${text.slice(0,500)}`);
    const existing=await getAll("transactions");
    if(existing.some(x=>x.importHash===h)){alert("This statement appears to have been imported already.");return}
    if(kind==="DiDi"||kind==="Uber"){
      const platform=kind;
      const gstSales=num($("rGstSales").value), fee=num($("rFee").value), gstFee=num($("rGstFee").value);

      let salesAmount=num($("rAmount").value);
      let description=`${kind} PDF - ${file.name}`;

      if(kind==="Uber"){
        const fare=num($("rUberFare")?.value);
        const tips=num($("rTips")?.value);
        salesAmount=(fare>0 ? fare + tips : salesAmount);
        description=`Uber weekly statement - ${file.name}; Your earnings ${$("rAmount").value||"0"}; Payouts ${$("rPayouts")?.value||"0"}`;
      }

      await add("transactions",{date:$("rDate").value,type:"income",platform,description,amount:salesAmount,gst:gstSales,includeG1:true,importHash:h});

      if(fee>0)await add("transactions",{date:$("rDate").value,type:"expense",platform,description:`${kind} platform fee`,amount:fee,gst:gstFee,importHash:h+"-fee"});

      if(kind==="Uber"){
        const refunds=num($("rRefunds")?.value);
        if(refunds>0)await add("transactions",{date:$("rDate").value,type:"expense",platform,description:"Uber refunds & expenses",amount:refunds,gst:0,importHash:h+"-refunds"});
      }
    }else{
      await add("transactions",{date:$("rDate").value,type:$("rType").value,platform:"Bank",description:$("rDesc").value,amount:num($("rAmount").value),gst:num($("rGstSales").value),includeG1:$("rType").value==="income",importHash:h});
    }
    closeModal();await refresh();
  };
}

async function handlePdf(kind,file){
  if(!file)return;
  openModal(`Reading ${kind} PDF`,`<p>Reading <b>${file.name}</b>…</p>`);
  try{
    const text=await readPdfText(file);
    const data=kind==="DiDi"?parseDiDi(text):kind==="Uber"?parseUber(text):{};
    reviewStatement(kind,file,text,data);
  }catch(e){
    openModal(`${kind} PDF`,`<p class="warning">Automatic text extraction could not read this PDF. You can still enter it manually.</p><div class="text-preview">${String(e.message||e)}</div><div class="form-actions"><button id="manualFromPdf">Add Manually</button></div>`);
    $("manualFromPdf").onclick=()=>{closeModal();openManual(kind)};
  }
}
$("uberPdfInput").onchange=e=>handlePdf("Uber",e.target.files[0]);
$("didiPdfInput").onchange=e=>handlePdf("DiDi",e.target.files[0]);
$("bankPdfInput").onchange=e=>handlePdf("Bank",e.target.files[0]);

function openManual(platform="Uber"){
  openModal("Add Transaction",`<div class="form-grid">
    <label>Date<input id="mDate" type="date" value="${today()}"></label>
    <label>Type<select id="mType"><option value="income">Income</option><option value="expense">Expense</option></select></label>
    <label>Platform<select id="mPlatform"><option>Uber</option><option>DiDi</option><option>Bank</option><option>Other</option></select></label>
    <label>Amount<input id="mAmount" type="number" step="0.01"></label>
    <label>GST amount<input id="mGst" type="number" step="0.01"></label>
    <label>Description<input id="mDesc"></label>
  </div><div class="form-actions"><button id="saveManual">Save</button></div>`);
  $("mPlatform").value=platform;
  $("saveManual").onclick=async()=>{await add("transactions",{date:$("mDate").value,type:$("mType").value,platform:$("mPlatform").value,amount:num($("mAmount").value),gst:num($("mGst").value),description:$("mDesc").value,includeG1:$("mType").value==="income"});closeModal();refresh()};
}
$("addManualBtn").onclick=()=>openManual();

$("receiptInput").onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=()=>{
    openModal("Scan Receipt",`<div class="form-grid">
      <label>Receipt preview<img src="${reader.result}" style="width:100%;max-height:220px;object-fit:contain;border-radius:10px;background:#f9fafb"></label>
      <div>
        <label>Date<input id="rcDate" type="date" value="${today()}"></label>
        <label>Vendor<input id="rcVendor"></label>
        <label>Category<select id="rcCategory"><option>Fuel</option><option>Car Wash</option><option>Service</option><option>Tyres</option><option>Parking</option><option>Phone</option><option>Tolls</option><option>Other</option></select></label>
        <label>Total amount<input id="rcAmount" type="number" step="0.01"></label>
        <label>GST amount<input id="rcGst" type="number" step="0.01"></label>
      </div>
    </div><div class="form-actions"><button id="saveReceipt">Save Receipt + Expense</button></div>`);
    $("saveReceipt").onclick=async()=>{
      const rec={date:$("rcDate").value,vendor:$("rcVendor").value,category:$("rcCategory").value,amount:num($("rcAmount").value),gst:num($("rcGst").value),imageData:reader.result};
      await add("receipts",rec);
      await add("transactions",{date:rec.date,type:"expense",platform:"Other",description:`${rec.category}: ${rec.vendor||"Receipt"}`,amount:rec.amount,gst:rec.gst});
      closeModal();refresh();
    };
  };
  reader.readAsDataURL(file);
};

$("monthFilter").value=currentMonth();
$("monthFilter").onchange=()=>{selectedRange="month";document.querySelectorAll(".pill").forEach(b=>b.classList.toggle("active",b.dataset.range==="month"));refresh()};
document.querySelectorAll(".pill").forEach(btn=>btn.onclick=()=>{selectedRange=btn.dataset.range;document.querySelectorAll(".pill").forEach(b=>b.classList.toggle("active",b===btn));refresh()});
$("basInfoBtn").onclick=()=>openModal("GST / BAS fields",`<p><b>G1</b> is calculated from transactions marked as income/sales.</p><p><b>1A</b> is the GST amount you entered or confirmed on income records.</p><p><b>1B</b> is the GST credit amount you entered or confirmed on expense records.</p><p class="warning">The app deliberately does not guess GST treatment for every reward, fee, tip or expense. Review source documents before lodging.</p>`);

$("exportCsvBtn").onclick=async()=>{
  const tx=await getAll("transactions");
  const rows=[["Date","Type","Platform","Description","Amount","GST"],...tx.map(x=>[x.date,x.type,x.platform,x.description,x.amount,x.gst])];
  const esc=v=>`"${String(v??"").replaceAll('"','""')}"`;
  const blob=new Blob([rows.map(r=>r.map(esc).join(",")).join("\r\n")],{type:"text/csv"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="RideLedger_transactions.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};


function pdfEsc(v){return String(v??"").replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)").replace(/[^\x20-\x7E]/g,"?")}
function makePdf(title,rows){
  const c=[];const t=(x,y,s,txt,b=false)=>c.push(`BT /${b?"F2":"F1"} ${s} Tf ${x} ${y} Td (${pdfEsc(txt)}) Tj ET`);
  t(40,800,18,title,true);let y=770;
  for(const r of rows){if(y<60)break;t(40,y,10,r[0],true);t(230,y,10,r[1]||"");y-=18}
  const stream=c.join("\n"),o=[`<< /Type /Catalog /Pages 2 0 R >>`,`<< /Type /Pages /Kids [3 0 R] /Count 1 >>`,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`,`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>`,`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
  let pdf="%PDF-1.4\n",off=[0];for(let i=0;i<o.length;i++){off.push(pdf.length);pdf+=`${i+1} 0 obj\n${o[i]}\nendobj\n`}const xr=pdf.length;pdf+=`xref\n0 ${o.length+1}\n0000000000 65535 f \n`;for(let i=1;i<off.length;i++)pdf+=String(off[i]).padStart(10,"0")+" 00000 n \n";pdf+=`trailer\n<< /Size ${o.length+1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;return new Blob([pdf],{type:"application/pdf"})
}
async function reportData(){
  const tx=rangeTransactions(await getAll("transactions")),p=selectedPeriod();
  const uber=tx.filter(x=>x.type==="income"&&x.platform==="Uber").reduce((a,x)=>a+num(x.amount),0);
  const didi=tx.filter(x=>x.type==="income"&&x.platform==="DiDi").reduce((a,x)=>a+num(x.amount),0);
  const income=tx.filter(x=>x.type==="income").reduce((a,x)=>a+num(x.amount),0);
  const expenses=tx.filter(x=>x.type==="expense").reduce((a,x)=>a+num(x.amount),0);
  const g1=tx.filter(x=>x.type==="income"&&x.includeG1!==false).reduce((a,x)=>a+num(x.amount),0);
  const oneA=tx.filter(x=>x.type==="income").reduce((a,x)=>a+num(x.gst),0),oneB=tx.filter(x=>x.type==="expense").reduce((a,x)=>a+num(x.gst),0);
  return {p,uber,didi,income,expenses,g1,oneA,oneB,gst:oneA-oneB,count:tx.length};
}
async function sharePdf(blob,name){
  const file=new File([blob],name,{type:"application/pdf"});
  try{if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:name});return}}catch(e){}
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
$("downloadPdfBtn").onclick=async()=>{
  const r=await reportData();
  const rows=[["Period",r.p.label],["Uber Gross",money(r.uber)],["DiDi Gross",money(r.didi)],["Total Gross Income",money(r.income)],["Business Expenses",money(r.expenses)],["Net Before GST",money(r.income-r.expenses)],["G1 Total Sales",money(r.g1)],["1A GST on Sales",money(r.oneA)],["1B GST Credits",money(r.oneB)],["Estimated GST Payable",money(r.gst)],["Estimated Take-Home",money(r.income-r.expenses-r.gst)]];
  await sharePdf(makePdf("RideLedger Full Report",rows),`RideLedger_${r.p.label.replace(/\s+/g,"_")}.pdf`)
};
$("accountantPackBtn").onclick=async()=>{
  const r=await reportData();
  const rows=[["Period",r.p.label],["Uber Gross",money(r.uber)],["DiDi Gross",money(r.didi)],["Total Income",money(r.income)],["Total Expenses",money(r.expenses)],["G1",money(r.g1)],["1A",money(r.oneA)],["1B",money(r.oneB)],["Estimated GST Payable",money(r.gst)],["Transaction Count",String(r.count)],["Note","Review against source invoices and statements before lodgment."]];
  await sharePdf(makePdf("RideLedger Accountant Pack",rows),`RideLedger_Accountant_Pack_${r.p.label.replace(/\s+/g,"_")}.pdf`)
};

$("backupBtn").onclick=async()=>{
  const data={version:1,exportedAt:new Date().toISOString(),transactions:await getAll("transactions"),receipts:await getAll("receipts")};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`RideLedger_backup_${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};
$("clearDataBtn").onclick=async()=>{if(!confirm("Delete all RideLedger transactions and receipts from this device?"))return;await clearStore("transactions");await clearStore("receipts");refresh()};

await openDb();
await refresh();
if("serviceWorker" in navigator)navigator.serviceWorker.register("./service-worker.js").catch(()=>{});
