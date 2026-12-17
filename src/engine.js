const DAY={days:1,weeks:7,months:30.4375,years:365.25};
const canon=u=>String(u||'').toLowerCase().replace(/[µμ]/g,'u').replace(/mcg/g,'ug').replace(/mcmol/g,'umol').replace(/mcl\b/g,'ul').replace(/mciu/g,'uiu')
 .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).replace(/fibrinogen equivalent units|feu|ddu/g,'').replace(/[×^*\s]/g,'').replace(/^x(?=1)/,'')
 .replace(/10e(?=\d)/,'10').replace(/^(k|thou|thousand|10\^?3|th)\/(ul|mm3|cumm|cu\.?mm|mcl)$/,'103/ul').replace(/^10?3\/(mm3|cumm|cu\.?mm)$/,'103/ul').replace(/^(g|giga)\/l$/,u=>u)
 .replace(/^(cells|cell|wbc|leu|leuk)?\/(mm3|cumm|cu\.?mm|ul)$/,'/ul').replace(/^cells\/ul$/,'/ul').replace(/^(m|mil|million|mill)\/(ul|mm3|cumm|cmm)$/,'106/ul').replace(/^106\/(mm3|cumm)$/,'106/ul')
 .replace(/^(gm|gms|gr)(?=[/%])/,'g').replace(/^mg(%|\/100ml|s\/dl)$/,'mg/dl').replace(/^g(%|\/100ml)$/,'g/dl').replace(/^(sec|secs|second|seconds)\.?$/,'s').replace(/^units?\/l$/,'u/l')
 .replace(/^mm(\/1sthr|\/1sthour|\/h|\/hour|inhr|\/1hr|\/1h)$/,'mm/hr').replace(/^ngm?\/ml$/,'ng/ml').replace(/^(\/hpf|perhpf|hpf|cells\/hpf)$/,'/hpf').replace(/^fl\.?$/,'fl').replace(/^mmhg$/,'mmhg').replace(/^vol%$/,'%').replace(/^gm?\/l$/,'g/l');
const unitsOf=t=>[t.u,...Object.keys(t.us)];
const findUnit=(t,u)=>{const c=canon(u);return unitsOf(t).find(x=>canon(x)===c)};
const toBase=(t,v,u)=>{if(u===t.u||u==null)return v;const f=t.us[u];return Array.isArray(f)?v*f[0]+f[1]:v*f};
const fromBase=(t,v,u)=>{if(u===t.u||u==null)return v;const f=t.us[u];return Array.isArray(f)?(v-f[1])/f[0]:v/f};
const parseVal=s=>{s=String(s??'').replace(/,(?=\d{3}\b)/g,'').trim();const m=s.match(/^([<>≤≥]=?)?\s*(-?\d*[.,]?\d+)/);return m?{op:(m[1]||'').replace('≤','<').replace('≥','>')[0]||'',n:parseFloat(m[2].replace(',','.'))}:null};
const fmt=v=>{if(v==null||!isFinite(v))return'';const a=Math.abs(v);return String(+(a>=100?v.toFixed(0):a>=10?v.toFixed(1):a>=1?v.toFixed(2):v.toPrecision(2)))};
function bandFor(t,days,sex,pre){
 if(pre){const p=t.b.find(b=>b.s==='P'&&days<b.b);if(p)return{b:p}}
 const pick=s=>{let best=null,bd=1e9;for(const b of t.b){if(b.s==='P'||(b.s&&b.s!==s))continue;const d=days<b.a-.001?b.a-days:days>=b.b?days-b.b+.01:0;if(d<bd){bd=d;best=b}}return{b:best,borrowed:bd>0,gap:bd}};
 if(sex)return pick(sex);
 const m=pick('M'),f=pick('F');
 if(m.b&&f.b&&(m.b.lo!==f.b.lo||m.b.hi!==f.b.hi))return{needSex:1};
 return m;
}
const NOBORROW={lh:1,fsh:1,ohp:1,upcr:1,ucacr:1,igf1:1};
function guessUnit(t,n,band){ // unit whose value sits closest to the range
 const mid=band&&(band.lo!=null&&band.hi!=null?Math.sqrt(Math.max(band.lo,band.hi*.05)*band.hi):band.hi!=null?band.hi*.6:band.lo*1.5);
 if(!mid||!n)return t.u;
 return unitsOf(t).map(u=>[Math.abs(Math.log(Math.max(toBase(t,n,u),1e-9)/mid)),u]).sort((a,b)=>a[0]-b[0])[0][1];
}
const ORDER={H:0,L:0,B:1,U:2,N:3,X:4};
const NEGQ=/^(neg|negative|nil|none|normal|absent|not detected|nd|-|–|0|clear|norm)\b|^[-–]$/i;
function evalRow(r,ctx){
 const t=TESTS[r.id],o={r,t,notes:[],name:t?t.n:r.raw||'Unnamed test'};
 const span=/^\s*\d+\s*(?:-|–|to)\s*(\d+)/i.exec(String(r.v||'')),rp=parseVal(span&&(r.id==='urbc'||r.id==='uwbc')?span[1]:r.v);
 const rng=()=>{const a=parseFloat(r.rl),b=parseFloat(r.rh);return{lo:isFinite(a)?a:null,hi:isFinite(b)?b:null}};
 const own=rng(),ownV=rp&&(own.lo!=null||own.hi!=null)?(own.lo!=null&&rp.n<own.lo?'L':own.hi!=null&&rp.n>own.hi?'H':'N'):null;
 o.own=own;o.ownV=ownV;
 if(t&&t.q){const s=String(r.v||'').trim();if(!s)return{...o,st:'X',why:'No value entered.'};
  const ok=NEGQ.test(s)||(t.tr&&/^(trace|tr|\+\/-|±)/i.test(s));
  return{...o,st:ok?'N':'H',word:ok?'Normal':'Abnormal',shown:s,q:1,rangeTxt:t.tr?'Negative to trace':'Negative',src:'p. '+t.qp}}
 if(!rp)return{...o,st:'X',why:r.v?'“'+r.v+'” is not a number.':'No value entered.'};
 o.n=rp.n;o.op=rp.op;o.shown=String(r.v).trim();
 const useOwn=why=>{if(ownV)return{...o,st:ownV,onlyOwn:1,unit:r.u||'',rangeTxt:rtxt(own.lo,own.hi),lo:own.lo,hi:own.hi,v:rp.n,src:'Report’s own range',notes:[...o.notes,why]};return{...o,st:'X',unit:r.u||'',why}};
 if(!t)return useOwn('The handbook’s tables have no range for this test.');
 if(t.avg){const a=t.avg.find(x=>ctx.days>=x[0]&&ctx.days<x[1]);return{...o,st:'X',unit:'%',info:1,why:a?'The average at this age ('+a[3]+') is '+a[2]+'%. The handbook gives no normal limits for percentages, so use the absolute count.':''}}
 if(!t.b.length)return useOwn('The handbook gives no normal limits for this test.');
 const pick=bandFor(t,ctx.days,ctx.sex,ctx.pre);
 if(pick.needSex)return{...o,st:'X',needSex:1,unit:r.u,why:'The range differs for boys and girls. Choose the sex to interpret this.'};
 const b=pick.b;
 if(pick.borrowed&&NOBORROW[r.id])return useOwn('The handbook has no range for this test at this age.');
 let u=r.u?findUnit(t,r.u):null;
 if(r.u&&!u)return{...o,st:'X',badUnit:1,unit:r.u,why:'The unit “'+r.u+'” is not one this test can convert. Choose the unit in the values list.'};
 if(!u){u=unitsOf(t).length>1?guessUnit(t,rp.n,b):t.u;if(t.u&&unitsOf(t).length>1)o.notes.push('No unit was given. '+u+' is assumed.'),o.warn=1}
 o.unit=u;const v=toBase(t,rp.n,u);o.v=v;o.b=b;o.lo=b.lo;o.hi=b.hi;o.borrowed=pick.borrowed;
 const L=b.lo==null?null:fromBase(t,b.lo,u),Hh=b.hi==null?null:fromBase(t,b.hi,u);
 const tiers=b.t||t.tiers,eps=1e-9+Math.abs(v)*.0005;
 if(tiers){const x=[...tiers].reverse().find(x=>v>=x[0]-1e-9)||tiers[0];o.st=x[1];o.word=x[2];
  if(rp.op){const i=tiers.indexOf(x);if((rp.op==='<'&&i>0)||(rp.op==='>'&&i<tiers.length-1)){o.st='U'}}}
 else{o.st=b.lo!=null&&v<b.lo-eps?'L':b.hi!=null&&v>b.hi+eps?'H':'N';
  if(rp.op==='<'){if(b.lo!=null&&v<=b.lo&&b.lo>0)o.st='L';else if(o.st==='H'||(b.lo>0&&v>b.lo))o.st='U'}
  if(rp.op==='>'){if(b.hi!=null&&v>=b.hi)o.st='H';else if(b.hi!=null||o.st==='L')o.st='U'}}
 if(o.st==='U'&&rp.op==='<'&&own.hi!=null&&rp.n<=own.hi&&!(own.lo>0))return useOwn('Given only as “'+o.shown+'”, too coarse for the handbook’s range ('+rtxt(L,Hh)+'). Normal by the report’s own range.');
 if(o.st==='U')o.why='The result is given only as “'+o.shown+'”, so it can’t be placed against the range.';
 if(r.id==='usg')o.rangeTxt='1.003–1.030';else o.rangeTxt=r.id==='vitd'?'Over '+fmt(L):rtxt(L,Hh,tiers&&r.id!=='a1c'&&r.id!=='glu');o.src=b.l+(/\bp\./.test(b.l)?'':', p. '+(b.pp||b.p));
 if(o.st==='H'&&b.hi>0&&!tiers&&v/b.hi>=1.15)o.mag=(v/b.hi>=10?Math.round(v/b.hi):(v/b.hi).toFixed(1))+' times the upper limit';
 if(o.st==='L'&&b.lo>0&&!tiers&&v/b.lo<=.87)o.mag=Math.round(v/b.lo*100)+'% of the lower limit';
 if(pick.borrowed)o.notes.push('The handbook has no range for this exact age, so the nearest is used: '+b.l+'.');
 if(b.c&&o.st==='H')o.notes.push('The handbook prints only an average and a lower limit. This upper limit is calculated as the same distance above the average.');
 if(t.note&&!(r.id==='plt'&&ctx.days>=182))o.notes.push(t.note);
 const ref=b.hi!=null&&b.lo!=null?Math.sqrt(Math.max(b.lo,b.hi*.05)*b.hi):b.hi??b.lo;
 if(ref&&v>0&&(v/ref>12||v/ref<1/12)){const g=unitsOf(t).find(x=>x!==u&&(q=>q>.2&&q<5)(toBase(t,rp.n,x)/ref));if(g){o.mag='';o.notes.unshift('This value fits '+g+' much better than '+u+'. Check the unit on the report.');o.warn=1}}
 if(pointLost(r,o)){o.mag='';o.warn=1;o.notes.unshift('A decimal point may have been lost when this was read. Check it against the report.')}
 caution(o,ctx);
 if(ownV&&o.st!=='U'&&o.st!=='B'&&ownV!==o.st)o.notes.push('The report’s own range ('+rtxt(own.lo,own.hi)+') gives a different answer. Where a lab prints a range for the child’s age, the handbook advises using it.');
 o.crit=critical(r.id,v,ctx);
 return o;
}
const rtxt=(a,b,strict)=>a!=null&&b!=null?fmt(a)+'–'+fmt(b):b!=null?(strict?'Under ':'Up to ')+fmt(b):a!=null?(strict?'Over ':'')+fmt(a)+(strict?'':' or more'):'';
function caution(o,c){const{id}=o.r,v=o.v,y=c.days/365.25,add=s=>o.notes.push(s);
 if(id==='hco3'&&o.st==='N'&&v<18){add('This is inside the handbook’s wide range for the age, but it is low enough to matter in an unwell child. The handbook defines metabolic acidosis as an arterial bicarbonate under 20. Check the anion gap and a blood gas.');o.look=1}
 if(id==='fer'&&o.st==='N'&&v<(y<5?12:15)){add('Inside the handbook’s range, but the World Health Organization treats ferritin under '+(y<5?12:15)+' ng/mL at this age as iron deficiency.');o.look=1}
 if(id==='tbil'&&c.days<15){add('At this age a single range cannot clear a baby for jaundice. Plot the level on an hour-specific chart using gestation and risk factors (Chapter 18).');o.look=1}
 if(id==='crp'&&o.st==='H'&&v<=10)add('This range is for high-sensitivity CRP. Routine CRP tests usually count results up to 5–10 mg/L as normal.');
 if(id==='k'&&o.st==='H')add('A squeezed heel-prick or hemolyzed sample is a common cause.');
 if(id==='anc'&&o.st==='N'&&v<1.5){add('Inside the age range, but the handbook defines neutropenia as under 1.5.');o.look=1}
 if(id==='alp'&&o.st==='H'&&y<6)add('A well child under 6 with a very high isolated value often has a harmless transient rise. Repeat in 2–3 months.');
 if((id==='ph'||id==='pco2'||id==='po2')&&o.st!=='N')add('This range is for arterial blood in room air. Venous and capillary samples differ.');
 if(id==='cr'&&c.days<4)add('In the first days of life creatinine still reflects the mother’s level.');
}
const CL='common critical limit, not from the handbook';
function critical(id,v,c){const nb=c.days<28;const R={
 na:[[v<125,'Sodium under 125: seizure risk',CL],[v>155,'Sodium over 155: correct slowly',CL]],
 k:[[v>6,'Potassium over 6: get a 12-lead ECG now','p. 311'],[v<2.5,'Potassium under 2.5: weakness and arrhythmia risk','p. 309']],
 ca:[[v<7,'Calcium under 7 mg/dL: tetany and seizure risk',CL],[v>13,'Calcium over 13 mg/dL',CL]],
 ica:[[v<3.2,'Ionized calcium under 0.8 mmol/L',CL],[v>6.4,'Ionized calcium over 1.6 mmol/L',CL]],
 mg:[[v<.7,'Magnesium under 0.7 mg/dL: symptoms likely','p. 313'],[v>4.5,'Magnesium over 4.5 mg/dL: weakness and low blood pressure risk','p. 313']],
 phos:[[v<1,'Phosphorus under 1 mg/dL: muscle, heart and nerve effects','p. 314']],
 hco3:[[v<10,'Bicarbonate under 10: severe acidosis likely',CL]],
 ph:[[v<7.2,'pH under 7.20',CL],[v>7.6,'pH over 7.60',CL]],
 pco2:[[v>65,'PCO2 over 65 mmHg: possible respiratory failure',CL],[v<20,'PCO2 under 20 mmHg',CL]],
 glu:[[v<50,'Glucose under 50 mg/dL: treat now','p. 292'],[v>=300,'Glucose 300 mg/dL or more: check ketones and a gas now',CL]],
 hb:[[v<7,'Hemoglobin under 7 g/dL',CL]],
 plt:[[v<10,'Platelets under 10: risk of severe bleeding','p. 384'],[v>=10&&v<30,'Platelets under 30: bleeding risk rises','p. 384']],
 anc:[[v<.5,'Neutrophils under 0.5: severe neutropenia. Fever is an emergency','p. 379']],
 wbc:[[v>100,'White cells over 100: possible leukemia with hyperleukocytosis',CL],[v>50&&v<=100,'White cells over 50: review the smear today',CL]],
 inr:[[v>3,'INR over 3: bleeding risk',CL]],
 fib:[[v<1,'Fibrinogen under 1 g/L: impaired clotting','p. 389']],
 nh3:[[v>(nb?255:170),'Ammonia over '+(nb?150:100)+' µmol/L: possible metabolic or liver emergency',CL]],
 lact:[[v>36,'Lactate over 4 mmol/L: check for shock',CL]],
 pb:[[v>=70,'Lead 70 or more: admit and start chelation','p. 73'],[v>=45&&v<70,'Lead 45–69: chelation range','p. 73']],
 tbil:[[c.days<15&&v>=15,'Bilirubin 15 mg/dL or more in a newborn: check treatment thresholds now',CL]],
 cwbc:[[v>(c.days<29?16:c.days<61?11:7),'Raised CSF white cells: treat as possible meningitis until excluded','p. 743']]
 }[id];const x=R&&R.find(x=>x[0]);return x?{t:x[1],s:x[2]}:null}
function derive(rows,ctx){ // absolute counts from percentages
 const g=id=>rows.find(r=>r.id===id),out=[...rows],w=g('wbc');
 if(w&&parseVal(w.v)){const t=TESTS.wbc,e=evalRow(w,ctx);if(e.v!=null)for(const[p,a]of[['np','anc'],['lp','alc']]){const r=g(p),n=r&&parseVal(r.v);if(n&&!g(a)&&n.n>0&&n.n<=100){const pc=n.n<=1&&/\./.test(r.v)?n.n*100:n.n;out.splice(out.indexOf(r)+1,0,{id:a,v:String(+(e.v*pc/100).toFixed(2)),u:'×10³/µL',calc:n.n+'%'})}}}
 return out}
function patterns(E,ctx){
 const m={};for(const e of E)if(e.r.id&&!(e.r.id in m))m[e.r.id]=e;
 const V=id=>m[id]&&m[id].v!=null&&m[id].st!=='U'?m[id].v:null,S=(id,s)=>!!m[id]&&m[id].st===s&&!m[id].onlyOwn,has=(...a)=>a.every(i=>V(i)!=null),P=[];
 const y=ctx.days/365.25,add=(t,d,n,p,hot)=>P.push({t,d,n,p,hot});
 const hi=id=>S(id,'H'),lo=id=>S(id,'L'),pos=id=>m[id]&&m[id].q&&m[id].st==='H';
 const ref=id=>m[id]&&m[id].hi;
 // anemia
 const hemo=[hi('retic')&&'high reticulocytes',hi('ldh')&&'high LDH',lo('hapto')&&'low haptoglobin',hi('tbil')&&!(has('dbil')&&V('dbil')/V('tbil')>.2)&&'raised indirect bilirubin'].filter(Boolean);
 if(lo('hb')){
  const ironLow=lo('fer')||(m.fer&&V('fer')<(y<5?12:15)),cells=[hi('plt')&&'a high platelet count, which often goes with it'].filter(Boolean);
  if(ironLow)add('Iron deficiency anemia',(lo('mcv')?'Low hemoglobin with small red cells':'Low hemoglobin')+' and ferritin '+fmt(V('fer'))+' ng/mL'+(hi('tibc')?', high TIBC':'')+(lo('fe')?', low iron':'')+(cells.length?', plus '+cells[0]:'')+'.','Ask about cow’s milk intake, diet and blood loss. With oral iron expect reticulocytes to rise within a week and hemoglobin to rise by about 1 g/dL in 4 weeks.','366–373');
  else if(lo('mcv'))add('Microcytic anemia',m.fer?'Small red cells, but ferritin is not low.'+(hi('crp')||hi('esr')?' Inflammation can hide iron deficiency by raising ferritin.':''):'Small red cells with no iron studies on this report.',m.fer?'Consider thalassemia, anemia of chronic disease and lead. Do hemoglobin electrophoresis and a lead level.':'Check ferritin, iron and TIBC. If iron is normal, do hemoglobin electrophoresis and a lead level.','366');
  else if(hi('mcv')&&ctx.days>180)add('Macrocytic anemia','Low hemoglobin with large red cells.','Check reticulocytes, B12, folate, TSH and medicines. Marrow failure is possible if other counts are low.','367');
  else if(m.mcv&&m.mcv.st==='N'&&!hi('retic'))add('Normocytic anemia','Low hemoglobin with normal red cell size'+(m.retic?' and no reticulocyte rise':'')+'.','Think of recent illness, early iron deficiency, chronic disease, kidney disease, blood loss and marrow failure. '+(m.retic?'':'A reticulocyte count is the next test.'),'366');
  else if(!m.mcv)add('Anemia, type not yet clear','Low hemoglobin, with no red cell size on this report.','Get a full blood count with MCV, a reticulocyte count and a smear.','366');
  if(hemo.length>=2||(hemo.length&&hi('retic')&&V('retic')>3))add('Possible hemolysis','Anemia with '+hemo.join(', ')+'.','Do a smear, Coombs test, G6PD assay and hemoglobin electrophoresis. Sickle cell disease, G6PD deficiency, spherocytosis and autoimmune hemolysis are the main causes.','367–370');
  if(V('hb')!=null&&has('rbc','mcv')&&lo('mcv')&&!ironLow){const z=m.mcv.v/V('rbc');if(z<13)add('Mentzer index '+z.toFixed(1),'MCV divided by red cell count is under 13, which leans toward thalassemia trait over iron deficiency.','Confirm with hemoglobin electrophoresis. This index is general practice, not from the handbook.','')}
 }
 const lows=[lo('hb')&&'hemoglobin',(lo('anc')||lo('wbc'))&&'white cells',lo('plt')&&'platelets'].filter(Boolean);
 if(lows.length>=2)add(lows.length===3?'All three blood cell lines are low':'Two blood cell lines are low','Low '+lows.join(' and ')+'.','Get a blood smear today. Consider leukemia, aplastic anemia, severe infection, B12 deficiency and an enlarged spleen. Discuss with hematology.','368, 379–385',1);
 if(lo('hb')&&lo('plt')&&hi('cr'))add('Anemia, low platelets and raised creatinine','This combination raises concern for hemolytic uremic syndrome.','Look for red cell fragments on the smear. Check LDH, urinalysis and blood pressure, and call nephrology.','369, 385',1);
 // acid-base
 const alkMix=V('hco3');
 if(has('na','cl','hco3')){const ag=V('na')-V('cl')-V('hco3'),alb=V('alb'),cor=alb!=null&&alb<3.5?ag+2.5*(4-alb):null,u=cor??ag;
  const acid=V('hco3')<18||lo('hco3')||(V('ph')!=null&&V('ph')<7.35);
  if(u>15&&!(V('hco3')>28&&u<=20))add('Raised anion gap: '+fmt(ag)+(cor?' ('+fmt(cor)+' corrected for albumin)':''),'Usual value is 12 ± 2. Over 15 suggests an anion gap metabolic acidosis.','Check ketones, lactate, glucose and creatinine. Think of ketoacidosis, shock, kidney failure, salicylates, toxic alcohols and metabolic disease.','310–317',u>20);
  else if(acid&&V('hco3')<20)add('Low bicarbonate with a normal anion gap ('+fmt(ag)+')','Points to lost bicarbonate, not added acid.','Diarrhea is the usual cause. If there is none, consider renal tubular acidosis and check urine pH and electrolytes.','315–317')}
 if(has('ph','pco2')){const ph=V('ph'),c=V('pco2'),b=V('hco3')??24*c/Math.pow(10,9-ph),bt=V('hco3')==null?' (bicarbonate calculated as '+fmt(b)+')':'';
  if(ph<7.35){if(b<20&&c<=48){const e=1.5*b+8;add('Metabolic acidosis','pH '+fmt(ph)+' with bicarbonate '+fmt(b)+bt+'. Expected PCO2 is '+fmt(e-2)+'–'+fmt(e+2)+'; measured '+fmt(c)+(c>e+2?': higher than expected, so breathing is not compensating.':c<e-2?': lower than expected, so there is an added respiratory alkalosis.':': appropriate compensation.'),'Find the cause with the anion gap.','310, 315',c>e+2||ph<7.2)}
   else if(c>45)add(b<20?'Mixed respiratory and metabolic acidosis':'Respiratory acidosis','pH '+fmt(ph)+' with PCO2 '+fmt(c)+' mmHg'+bt+'.','Assess airway, breathing effort and conscious level now.','310, 316',1)}
  else if(ph>7.45){if(c<35&&b<=28)add('Respiratory alkalosis','pH '+fmt(ph)+' with PCO2 '+fmt(c)+' mmHg.','Look for hypoxia, sepsis, pain, anxiety and salicylates.','310, 316');else if(b>28)add('Metabolic alkalosis','pH '+fmt(ph)+' with bicarbonate '+fmt(b)+bt+'.','Think of vomiting, gastric suction and diuretics. Urine chloride separates the causes.','310, 316')}}
 if(hi('hco3')&&(lo('cl')||lo('k')))add('Low chloride or potassium with high bicarbonate','Fits loss of stomach acid or diuretic use.',ctx.days<120?'In a vomiting young infant, examine for pyloric stenosis and get an ultrasound.':'Ask about vomiting and diuretics. Check blood pressure and urine chloride.','309, 316');
 if(V('glu')>=200){const ac=(V('hco3')!=null&&V('hco3')<18)||(V('ph')!=null&&V('ph')<7.3),ke=pos('uket');
  if(ac)add('Possible diabetic ketoacidosis','High glucose with '+(V('ph')!=null&&V('ph')<7.3?'pH under 7.30':'bicarbonate under 18')+(ke?' and urine ketones':'')+'.','Treat as an emergency. Confirm ketones and start the local DKA protocol.','265–267',1);
  else if(ke)add('High glucose with ketones','Diabetes is likely and ketoacidosis may be developing.','Get a blood gas now.','261–265',1);
  if(V('na')!=null)add('Sodium corrected for glucose: '+fmt(V('na')+1.6*(V('glu')-100)/100)+' mmol/L','High glucose pulls the measured sodium down by 1.6 for each 100 mg/dL rise.','Use the corrected value to judge water loss.','302')}
 if(lo('na')&&hi('k')&&!(V('glu')>=200))add('Low sodium with high potassium',hi('cr')?'With raised creatinine, kidney failure is the likelier cause. Adrenal insufficiency also fits.':V('glu')!=null&&V('glu')<70?'With low glucose as well, this strongly suggests adrenal insufficiency.':'Suggests adrenal insufficiency, including congenital adrenal hyperplasia in a young infant, or kidney failure.','Check glucose, cortisol, 17-hydroxyprogesterone and creatinine. If adrenal insufficiency is likely and the child is unwell, give stress-dose hydrocortisone without waiting for results.','274–276, 302, 310',1);
 // kidney
 if(has('bun','cr')&&(hi('bun')||hi('cr'))){const q=V('bun')/V('cr');add('BUN/creatinine ratio '+Math.round(q),q>20?'Over 20 suggests dehydration, low kidney perfusion or gut bleeding.':q>=10?'10 to 20 with low urine output suggests a problem within the kidney.':'A low ratio suggests a problem within the kidney, low protein intake or liver disease.','Ratios are less reliable in small children with a low creatinine.','562')}
 if(V('cr')&&ctx.ht){if(y>=1&&y<17){const g=.413*ctx.ht/V('cr');add('Estimated GFR '+Math.round(g)+' mL/min/1.73 m²','Bedside CKiD formula with height '+ctx.ht+' cm. '+(g>=75?'75 or more likely represents normal kidney function.':'Under 75 suggests reduced kidney function.'),'Valid only if creatinine is stable and measured by an enzymatic method.','532',g<30)}}
 if([hi('k'),hi('phos'),hi('uric'),lo('ca')||lo('ica')].filter(Boolean).length>=3)add('Possible tumor lysis','High potassium, phosphorus or uric acid with low calcium.','Get an ECG, check LDH and a blood count, and call oncology.','310–314',1);
 // liver
 if(hi('dbil')||(has('dbil','tbil')&&hi('tbil')&&V('dbil')>=1)){const f=has('tbil','dbil')?V('dbil')/V('tbil'):null;if(V('dbil')>2||(f!=null&&f>.2))add('Direct (conjugated) hyperbilirubinemia',(f!=null?'The direct fraction is '+Math.round(f*100)+'% of the total. ':'')+'The handbook’s limit is over 20% of total or over 2 mg/dL.',y<.5?'In an infant, rule out biliary atresia urgently: check stool color, arrange an ultrasound and refer. Also screen for sepsis and urinary infection.':'Check GGT, INR and hepatitis tests, and arrange a liver ultrasound.','332',y<.5)}
 else if(hi('tbil')&&m.dbil&&ctx.days>=15)add('Indirect hyperbilirubinemia','Bilirubin is up without a matching direct rise.','Check for hemolysis. If the blood count is normal and the child is well, Gilbert syndrome is likely in an older child.','332');
 if((hi('alt')||hi('ast'))){const a=V('alt')!=null?V('alt')/ref('alt'):V('ast')/ref('ast');
  if(V('inr')>1.5||hi('pt')&&a>5)add('Liver injury with impaired clotting','Raised liver enzymes with a long PT or INR.','Give vitamin K, recheck, and assess conscious level. INR above 1.5 with encephalopathy or above 2.0 without defines acute liver failure.','329–331',1);
  else if(m.alp&&ref('alp')){const R=a/(V('alp')/ref('alp'));if(a>=2)add(R>=5?'Hepatocellular pattern':R<=2?'Cholestatic pattern':'Mixed liver pattern',R>=5?'Transaminases are raised far more than alkaline phosphatase.':R<=2?'Alkaline phosphatase is raised as much as the transaminases.':'Transaminases and alkaline phosphatase are both raised.',R>=5?'Check hepatitis serology, acetaminophen level, CK and INR.':'Check GGT and direct bilirubin, and arrange an ultrasound.','329–332')}
  if(hi('ck')||(hi('ast')&&m.alt&&m.alt.st==='N'))add('Enzymes may be coming from muscle or red cells',hi('ck')?'CK is raised with the transaminases.':'AST is high while ALT is normal.','Check CK, LDH and whether the sample was hemolyzed before looking for liver disease.','330')}
 for(const i of['lip','amy'])if(V(i)&&ref(i)&&V(i)>3*ref(i)){add((i==='lip'?'Lipase':'Amylase')+' over 3 times the upper limit','Meets the enzyme criterion for acute pancreatitis. Two of three are needed: typical pain, enzymes, imaging.','Check calcium, triglycerides and liver tests, and arrange an ultrasound.','333',1);break}
 // bone
 const caLow=lo('ca')||lo('ica');
 if(caLow){if(lo('mg'))add('Low calcium with low magnesium','Low magnesium blocks PTH release.','Replace magnesium, or calcium may not correct.','312–313');
  if(hi('phos'))add('Low calcium with high phosphorus',hi('cr')?'With raised creatinine, kidney failure is likely.':'Suggests hypoparathyroidism or PTH resistance.','Check PTH, magnesium and creatinine. DiGeorge syndrome is a key cause in infants.','273, 312')}
 if((hi('alp')&&(caLow||lo('phos')))||(lo('vitd')&&hi('alp')))add('Possible rickets','High alkaline phosphatase with '+[caLow&&'low calcium',lo('phos')&&'low phosphorus',lo('vitd')&&'low vitamin D'].filter(Boolean).join(' and ')+'.','Check vitamin D, PTH and a wrist X-ray.','273, 312–314');
 if(lo('alb')&&ca(V('ca'))&&lo('ca')&&!m.ica){const c=V('ca')+.8*(4-V('alb'));add('Calcium adjusted for albumin: '+fmt(c)+' mg/dL','Low albumin lowers total calcium without changing the active fraction.','Confirm with an ionized calcium. This adjustment is general practice, not from the handbook.','')}
 // thyroid
 if(m.tsh&&(m.ft4||m.tt4)){const f=m.ft4||m.tt4;
  if(hi('tsh')&&f.st==='L')add('Primary hypothyroidism','High TSH with low T4.',y<.25?'In a newborn, start treatment and refer today. Delay harms brain development.':'Check thyroid antibodies, start treatment and refer.','269–271',y<.25);
  else if(hi('tsh')&&f.st==='N')add('Subclinical hypothyroidism','High TSH with normal T4.','Repeat in a few weeks with antibodies. Treatment may not be needed.','269');
  else if(lo('tsh')&&f.st==='H')add('Primary hyperthyroidism','Low TSH with high T4.','Check TSH receptor antibodies and heart rate, and refer.','269–272');
  else if(!hi('tsh')&&f.st==='L')add('Low T4 without a TSH rise','Suggests pituitary hypothyroidism, severe illness or, for total T4, low binding protein.','Check free T4 and cortisol. Treat cortisol deficiency before starting levothyroxine.','269',1)}
 // clotting
 const ptH=hi('pt')||hi('inr'),ap=hi('aptt');
 if(ptH||ap){const fb=V('fib');
  if(lo('plt')&&ptH&&(lo('fib')||hi('dd')))add('Possible DIC','Low platelets and long clotting times with '+[lo('fib')&&'low fibrinogen',hi('dd')&&'high D-dimer'].filter(Boolean).join(' and ')+'.','Treat the cause, usually sepsis, and call hematology.','385, 389–390',1);
  else if(ptH&&ap)add('Long PT and aPTT','Points to the common pathway or several factors.','Consider liver disease, late vitamin K deficiency and DIC. Check fibrinogen, platelets and liver tests, and give vitamin K if deficiency is possible.','390');
  else if(ap&&(m.pt||m.inr))add('Long aPTT with normal PT','Intrinsic pathway.','Exclude heparin in the sample. Then do a mixing study, factors VIII, IX and XI, and von Willebrand tests.','390');
  else if(ptH&&m.aptt)add('Long PT with normal aPTT','Extrinsic pathway.','Consider early vitamin K deficiency, warfarin, mild liver disease and factor VII deficiency.','390')}
 // urine
 if(pos('unit')||pos('ule')||hi('uwbc')){const k=[pos('unit')&&'nitrite',pos('ule')&&'leukocyte esterase',hi('uwbc')&&'white cells'].filter(Boolean);add('Possible urinary tract infection','Urine is positive for '+k.join(', ')+'.','Send a clean culture before antibiotics. '+(y<.25?'In a young infant, also assess for sepsis.':''),'531',y<.25)}
 if((V('upcr')>2||pos('uprot'))&&lo('alb'))add('Protein in urine with low albumin','Suggests nephrotic syndrome, especially with swelling or high cholesterol.','Check urine protein/creatinine, lipids, creatinine, C3, C4 and blood pressure.','555–556',1);
 if((pos('ubld')||hi('urbc'))&&(pos('uprot')||hi('upcr')))add('Blood and protein in urine','Suggests glomerulonephritis.','Check blood pressure, creatinine, C3, C4, ASO and urine microscopy for casts.','555–560');
 if(hi('cwbc')&&(lo('cglu')||hi('cprot')))add('CSF pattern suggests meningitis','Raised white cells with '+[lo('cglu')&&'low glucose',hi('cprot')&&'high protein'].filter(Boolean).join(' and ')+'. Low glucose favors a bacterial or tuberculous cause.','Start antibiotics now if not already given.','743',1);
 return P.sort((a,b)=>(b.hot?1:0)-(a.hot?1:0));
}
const ca=v=>v!=null;
/* ---------- plain-text parser: used when Claude is not available ---------- */
const toks=s=>String(s).toLowerCase().replace(/haem/g,'hem').replace(/leuco/g,'leuko').replace(/[^a-z0-9%#]+/g,' ').trim().split(' ').filter(Boolean);
const OKW=new Set('serum plasma blood venous arterial capillary whole s p b total count level levels conc concentration absolute abs automated auto enzymatic fasting random hs high sensitivity quantitative quant the test result morning am 8 of cells titer titre activity act assay spot dipstick screen sc measured calc calculated random by'.split(' '));
let ALIAS=null;
const lev=(a,b)=>{if(Math.abs(a.length-b.length)>2)return 9;let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=q}return p[b.length]};
function nameId(nm,sec){ // every word must belong to the test name or be a harmless extra, so "mean corpuscular hemoglobin" is never read as hemoglobin
 ALIAS=ALIAS||Object.entries(TESTS).flatMap(([id,t])=>[...t.al,t.n].map(a=>[toks(a),id])).sort((a,b)=>b[0].length-a[0].length||b[0].join('').length-a[0].join('').length);
 const T=toks(nm).slice(0,10);if(!T.length)return null;
 const own=id=>ALIAS.filter(a=>a[1]===id).flatMap(a=>a[0]),pre=sec==='u'?['urine']:sec==='c'?['csf']:null;
 const tryT=(W,fuzzy)=>{for(const[a,id]of ALIAS){if(a.length>W.length)continue;const same=(x,y)=>x===y||(fuzzy&&/^[a-z]{5,}$/.test(y)&&/^[a-z0-9]+$/.test(x)&&lev(x,y)<=(y.length>=9?2:1));
  for(let i=0;i+a.length<=W.length;i++)if(a.every((w,j)=>same(W[i+j],w))){const rest=[...W.slice(0,i),...W.slice(i+a.length)],o=new Set(own(id));if(rest.every(w=>OKW.has(w)||o.has(w)))return id}}return null};
 for(const fz of[0,1]){if(pre){const r=tryT([...pre,...T],fz);if(r&&TESTS[r].g===(sec==='u'?'urine':'csf'))return r}const r=tryT(T,fz);if(r&&!(sec==='u'&&TESTS[r].g!=='urine')&&!(sec==='c'&&TESTS[r].g!=='csf'))return r}
 return null}
function ocrUnit(t,u){ // repair the unit misreads that scans produce, only where this test makes the answer certain
 if(!u||findUnit(t,u))return findUnit(t,u)||u;
 const us=unitsOf(t),h=x=>us.includes(x);let c=String(u).replace(/\s/g,'');
 if(/^[xX×*]?1[0O].{0,3}9\/?[lLI1|]$/.test(c)&&!h('/hpf'))return h('×10⁹/L')?'×10⁹/L':u;
 if(/^[xX×*]?1[0O]\W{0,2}12\/?[lL1I|]$/.test(c))return h('×10¹²/L')?'×10¹²/L':u;
 if(/^[xX×*]?1[0O]\W{0,2}3\/?.?[lL1I|]$/.test(c))return h('×10³/µL')?'×10³/µL':u;
 if(/^[xX×*]?1[0O]\W{0,2}6\/?.?[lL1I|]$/.test(c))return h('×10⁶/µL')?'×10⁶/µL':u;
 if(/^[uU][\/iIl1|]?[lLI1|]$/.test(c)&&h('U/L'))return'U/L';
 c=c.replace(/\/[dD][iI1|l!]$/,'/dL').replace(/\/[iI1|!]$/,'/L').replace(/\/m[iI1|!]$/,'/mL').replace(/^m?mo[iI1|]\//,m=>m.startsWith('mm')?'mmol/':'mol/');
 if(findUnit(t,c))return findUnit(t,c);
 if(/^.{0,3}mol\/L$/i.test(c)&&!/^[mn]mol/i.test(c)&&h('µmol/L')&&!h('pmol/L'))return'µmol/L';
 if(/^.{1,2}g\/dL$/i.test(c)&&!/^mg/i.test(c)&&h('µg/dL')&&!h('mg/dL'))return'µg/dL';
 return u}
const num=x=>parseFloat(String(x).replace(/,(?=\d{3}\b)/g,'').replace(',','.'));
function parseText(src){ // src: text, or lines as {t,c,img} with c = reading confidence 0–100
 const rows=[],skipped=[];let sec='';
 for(const L of Array.isArray(src)?src:String(src).split(/\r?\n/).map(t=>({t}))){
  let line=String(L.t).replace(/[|¦]/g,' ').replace(/\b25[\s(]+(?=OH|hydroxy)/gi,'25-').replace(/\b(\d+)\s*[.]\s+(\d)/g,'$1.$2').replace(/[–—]/g,'-');const hd=!/\d/.test(line);
  if(hd&&/urinalysis|urine\b/i.test(line)){sec='u';if(!/(neg|pos|nil|trace)/i.test(line))continue}else if(hd&&/csf|cerebrospinal/i.test(line)){sec='c';continue}
  else if(hd&&/h(a)?ematology|chemistry|blood count|coagul|liver|renal|kidney|thyroid|electrolyte|lipid|serolog|immunolog|endocrin|iron stud|serum|metabolic/i.test(line)){sec='';if(line.trim().split(/\s+/).length<6)continue}
  const m=line.match(/^\W*(.*?[A-Za-z)%#].*?)[\s:=]+((?:[<>≤≥]\s*)?\d[\d,]*(?:\.\d+)?(?:\s*-\s*\d+(?=\s*\/?hpf))?|neg(?:ative)?|pos(?:itive)?|trace|nil|normal|not detected|[1-4]\+)(?=$|[\s*HL(%])\s*(.*)$/i);
  if(!m)continue;
  if(/\b(age|dob|birth|date|collected|received|reported|phone|tel|page|id|mrn|no|lab|ref|address|street|time|room|ward|patient|name|sample|accession)\b/i.test(m[1])&&!nameId(m[1],sec))continue;
  let nm=m[1].trim(),unit='',rest=m[3].replace(/^\*+/,'').trim();
  const flag=/^(?:H|L|HH|LL|High|Low|\*)\b\s*/i.exec(rest);if(flag&&!/^l\/l/i.test(rest))rest=rest.slice(flag[0].length);
  const rg=rest.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:-|to)\s*(\d[\d,]*(?:\.\d+)?)/),up=!rg&&rest.match(/(?:<|≤|up to|under)\s*(\d[\d.,]*)\s*[)\]]?/i);
  unit=(rest.split(/[([]?\s*(?:\d[\d,]*(?:\.\d+)?\s*(?:-|to)\s*\d|[<≤>≥]\s*\d|up to|under|neg)/i)[0].trim().match(/^\S+(?:\s(?=\^|\/|[³⁹⁶]|10)\S+)*/)||[''])[0].replace(/[,;]+$/,'');
  if(/^[xX×]$/.test(unit)){const q=rest.match(/^[xX×]\s*(\S+)/);unit=q?'x'+q[1]:''}
  let id=nameId(nm,sec);
  if(!id||!unit){const w=nm.split(/\s+/),z=w.at(-1),base=w.slice(0,-1).join(' '),i2=id||nameId(base,sec);if(w.length>1&&i2&&/[\/%]|^(fl|pg|sec|s)$/i.test(z)&&(findUnit(TESTS[i2],z)||findUnit(TESTS[i2],ocrUnit(TESTS[i2],z)))){id=i2;nm=base;if(!unit)unit=z}}
  const val=m[2].replace(/\s/g,'');
  if(id==='np'||id==='lp'){const a=id==='np'?'anc':'alc',u=ocrUnit(TESTS[a],unit);if(findUnit(TESTS[a],u)||(/abs|#/i.test(nm)))id=a}
  else if((id==='anc'||id==='alc'||id==='aec')&&/%/.test(unit))id=id==='anc'?'np':id==='alc'?'lp':null;
  if(!id){if(/^[A-Za-z]/.test(nm)&&nm.length<45&&(unit||rg))skipped.push(nm);continue}
  const t=TESTS[id];if(!t.q&&!/\d/.test(val))continue;if(t.q&&/^\d/.test(val)&&!/\+/.test(val))continue;
  unit=t.q?'':ocrUnit(t,unit);
  if(!t.q&&L.img&&unit&&!findUnit(t,unit)){ // a misread flag such as "E" can sit where the unit should be
   const alt=rest.split(/\d[\d,.]*\s*(?:-|to)\s*\d/)[0].trim().split(/\s+/).slice(1).map(w=>ocrUnit(t,w)).find(w=>findUnit(t,w));if(alt)unit=alt;else if(unit.length<3&&!/%/.test(unit))unit=''}
  rows.push({id,raw:nm,v:val,u:String(unit).slice(0,20),rl:rg?rg[1]:'',rh:rg?rg[2]:up?up[1].replace(/\.$/,''):'',...(L.img?{img:L.img}:{}),...(L.c!=null&&L.c<75?{weak:1}:{}),...(L.img?{scan:1}:{})})}
 const o=tidy(rows);o.skipped=[...new Set(skipped)];return o}
/* two separate readings of the same picture: agreement is trusted, disagreement is flagged */
function mergeReads(A,B){
 const out=[],left=[...B],lost=r=>{const n=parseVal(r.v)?.n,hi=parseFloat(r.rh);return n>=10&&!/\./.test(r.v)&&isFinite(hi)&&n>hi*3&&n/10<=hi*1.6};
 for(const a of A){const i=left.findIndex(b=>b.id===a.id);if(i<0){out.push({...a,weak:a.scan?1:0});continue}
  const b=left.splice(i,1)[0],t=TESTS[a.id],ua=findUnit(t,a.u)!=null&&a.u,ub=findUnit(t,b.u)!=null&&b.u,same=a.v===b.v;
  let r=same?{...a,weak:0}:lost(a)&&!lost(b)?{...b,weak:1}:{...a,weak:1};
  if(!ua&&ub)r.u=b.u;else if(ua)r.u=a.u;if(ua&&ub&&ua!==ub)r.weak=1;if(!r.rh&&b.rh){r.rl=b.rl;r.rh=b.rh}out.push(r)}
 for(const b of left)out.push({...b,weak:b.scan?1:0});
 out.skipped=A.length>=B.length?A.skipped:B.skipped;return out}
const MON='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function oneDate(s){let m;const ok=(y,mo,d)=>{y=+y<100?2000+ +y:+y;return mo>=1&&mo<=12&&d>=1&&d<=31&&y>1920&&y<2100?y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0'):null};
 if(m=s.match(/(\d{4})[-\/.](\d\d?)[-\/.](\d\d?)/))return ok(m[1],+m[2],+m[3]);
 if(m=s.match(/(\d\d?)[-\s\/.]*([a-z]{3})[a-z]*[-\s\/.,]*(\d{4}|\d\d)\b/i)){const k=MON.indexOf(m[2].toLowerCase())+1;if(k)return ok(m[3],k,+m[1])}
 if(m=s.match(/([a-z]{3})[a-z]*\.?\s+(\d\d?),?\s+(\d{4})/i)){const k=MON.indexOf(m[1].toLowerCase())+1;if(k)return ok(m[3],k,+m[2])}
 if(m=s.match(/(\d\d?)[-\/.](\d\d?)[-\/.](\d{4})/)){const a=+m[1],b=+m[2];if(a>12)return ok(m[3],b,a);if(b>12)return ok(m[3],a,b);if(a===b)return ok(m[3],a,b);return'?'}
 return null}
function parseWho(txt){const o={age:null,dob:null,collected:null,sex:null,unsure:false};let m;txt=String(txt);
 if(m=txt.match(/\bage\b[^0-9\n]{0,18}(\d+(?:\.\d+)?)\s*(d(?:ays?)?|w(?:ks?|eeks?)?|m(?:o(?:nths?|s)?|ths?)?|y(?:rs?|ears?)?)\b/i)||txt.match(/\b(\d+(?:\.\d+)?)[\s-]*(days?|weeks?|wks?|months?|mths?|years?|yrs?|y\/?o)(?:[\s-]*old\b|(?=\s*[\/,]?\s*(?:female|male|f|m|boy|girl)\b))/i)){const u=m[2][0].toLowerCase();o.age={value:+m[1],unit:{d:'days',w:'weeks',m:'months',y:'years'}[u]}}
 if(m=txt.match(/(?:\bd\.?\s?o\.?\s?b\b\.?|date of birth|birth ?date|\bborn\b)[^\n0-9a-z]{0,6}([^\n]{6,24})/i)){const d=oneDate(m[1]);if(d==='?')o.unsure=true;else o.dob=d}
 if(m=txt.match(/(?:collected|collection(?: date)?|sample date|specimen date|drawn|date taken)[^\n0-9a-z]{0,6}([^\n]{6,24})/i)){const d=oneDate(m[1]);if(d&&d!=='?')o.collected=d}
 if(m=txt.match(/\bage\s*\/\s*(?:sex|gender)\b[^\n]*?\d\s*[a-z]*[\s\/,.-]+(female|male|f|m)\b/i)||txt.match(/\b(?:sex|gender)\b[^\na-z]{0,6}(female|male|girl|boy|f|m)\b/i)||txt.match(/\b(female|male)\b/i))o.sex=/^(f|g)/i.test(m[1])?'F':'M';
 return o}
function tidy(rows){ // drop repeats, resolve units, catch "urea" reported as the whole molecule
 const seen=new Set(),out=[];
 for(const r of rows){const t=TESTS[r.id];
  if(t&&r.u){const f=findUnit(t,r.u);if(f)r.u=f}
  if(r.id==='bun'&&r.u==='mg/dL'&&/urea/i.test(r.raw||'')&&!/nitrogen|bun/i.test(r.raw))r.u='mg/dL as urea';
  const k=(r.id||r.raw)+'|'+r.v+'|'+canon(r.u);if(seen.has(k))continue;seen.add(k);out.push(r)}
 return out}
/* a scan can drop a decimal point: compare with the printed range, then with the handbook range */
function pointLost(r,e){if(!r.scan||!e||e.v==null||/\./.test(String(r.v)))return false;const n=parseVal(r.v)?.n;if(!n||n<10)return false;
 const lo=parseFloat(r.rl),hi=parseFloat(r.rh),near=(x,a,b)=>x>=(a||0)*.5&&x<=b*1.6;
 if(isFinite(hi)&&hi>0)return n>hi*3&&near(n/10,lo,hi);return e.hi>0&&e.v>e.hi*4&&near(e.v/10,e.lo,e.hi)}
