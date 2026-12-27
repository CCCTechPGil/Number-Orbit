import {rounds,bank} from './questions.mjs';
const $=id=>document.getElementById(id),K='daily-number-arcade.v1';
const dateKey=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dateParts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
const part=k=>Number(dateParts.find(p=>p.type===k).value),day=Math.floor(Date.UTC(part('year'),part('month')-1,part('day'))/86400000);
const displayDate=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',dateStyle:'full'}).format(new Date());$('date').textContent=displayDate;
let saved={};try{saved=JSON.parse(localStorage.getItem(K))||{}}catch{};const today=saved[dateKey]??={};saved[dateKey]=today;for(let k of Object.keys(saved))if(k!==dateKey)delete saved[k];
function save(){try{localStorage.setItem(K,JSON.stringify(saved))}catch{}}
function rng(s){return()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296}}
function shuffle(a,r){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function daily(round){let keys=Object.keys(rounds),i=keys.indexOf(round);let deck=shuffle(bank[round],rng(919417+i*813));let start=(day*3+i*7)%deck.length;return [0,1,2].map(j=>deck[(start+j)%deck.length])}
function normal(v){return String(v).normalize('NFKD').replace(/[^a-zA-Z0-9]/g,'').toLowerCase()}
function format(v){return Number(v).toLocaleString('en-GB')}
function make(tag,text,cls){let el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el}
let curr=null;
function menu(){curr=null;$('play').hidden=true;$('menu').hidden=false;$('cards').replaceChildren();let total=0,complete=0;for(let [id,r] of Object.entries(rounds)){let state=today[id],score=state?.answers?.reduce((a,b)=>a+b.points,0)??0;if(state?.answers?.length===3)complete++;total+=score;let card=make('button',undefined,'card');card.style.setProperty('--round',r.color);card.append(make('span',r.tag,'tag'),make('h2',r.title),make('p',r.desc),make('b',state?.answers?.length===3?'Completed · '+score+' / 300':state?.answers?.length?'Continue · '+state.answers.length+' / 3':'Play today →'));card.onclick=()=>open(id);$('cards').append(card)}$('summary').textContent=complete+' / 5 rounds complete · '+total+' / 1500 points';}
function open(id){curr=id;today[id]??={answers:[]};$('menu').hidden=true;$('play').hidden=false;document.documentElement.style.setProperty('--round',rounds[id].color);$('roundTitle').textContent=rounds[id].title;$('roundDesc').textContent=rounds[id].example;render()}
function render(){let id=curr,r=rounds[id],answers=today[id].answers,qs=daily(id),i=answers.length,b=$('question');b.replaceChildren();$('progress').textContent='Question '+Math.min(i+1,3)+' of 3';$('roundScore').textContent=answers.reduce((a,x)=>a+x.points,0)+' / 300';if(i>=3){b.append(make('h2','Round complete!'),make('p','You scored '+answers.reduce((a,x)=>a+x.points,0)+' of 300 points. Come back tomorrow for a new set.'));let list=make('div',undefined,'review');answers.forEach(a=>list.append(make('p',a.points+' pts · '+a.correct)));b.append(list);let btn=make('button','Back to rounds','primary');btn.onclick=menu;b.append(btn);return}
let q=qs[i],form=make('form'),inputs=[];
function field(label,type='text'){let l=make('label',label);let input=document.createElement('input');input.type=type;input.required=true;if(type==='number'){input.min=0;input.step='any';input.inputMode='decimal'}else{input.autocomplete='off';input.maxLength=100;}l.append(input);form.append(l);inputs.push(input);return input}
if(id==='smash'){b.append(make('p',q[0],'clue'),make('p',q[1],'clue'));field('Your smashed answer')}
if(id==='rhyme'){b.append(make('p',q[0],'clue'),make('p',q[1],'clue'));field('First answer');field('Second answer')}
if(id==='headlines'){b.append(make('p',q[0],'clue'),make('p',q[1],'clue'));field('Missing word')}
if(id==='average'){b.append(make('p',q[0],'clue'));field('Estimate in '+q[2],'number')}
if(id==='geography'){b.append(make('p',q[0],'clue'));let options=shuffle(q.slice(1),rng(day+i*113));for(let option of options){let btn=make('button',option,'choice');btn.onclick=()=>submit([option]);b.append(btn);}return}
let submitBtn=make('button','Check answer','primary');submitBtn.type='submit';form.append(submitBtn);form.onsubmit=event=>{event.preventDefault();submit(inputs.map(x=>x.value))};b.append(form);
function submit(vals){if(curr!==id||today[id].answers.length!==i)return;let points=0,correct='';
if(id==='smash'){correct=q[2].toUpperCase()+' ('+q[3]+')';points=normal(vals[0])===normal(q[2])?100:0}
if(id==='rhyme'){correct=q[2].toUpperCase();points=normal(vals.join(' '))===normal(q[2])?100:0}
if(id==='headlines'){correct=q[2].toUpperCase();points=normal(vals[0])===normal(q[2])?100:0}
if(id==='average'){let num=Number(vals[0]);if(!Number.isFinite(num)||num<0)return;correct=format(q[1])+' '+q[2];points=Math.max(0,Math.round(100*(1-Math.abs(num-q[1])/Math.max(1,q[1]))))}
if(id==='geography'){correct=q[1];points=vals[0]===q[1]?100:0}
today[id].answers.push({points,correct});save();$('roundScore').textContent=today[id].answers.reduce((a,x)=>a+x.points,0)+' / 300';b.replaceChildren(make('h2',points===100?'Correct!':points>0?'Close!':'Not quite.'),make('p',correct,'clue'),make('p','+'+points+' points'));let next=make('button',i===2?'See round results':'Next question','primary');next.onclick=render;b.append(next)}
}
$('back').onclick=menu;menu();
