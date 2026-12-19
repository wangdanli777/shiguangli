const $=id=>document.getElementById(id),esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let S={list:[],draft:null},q=0,big=false,locked=false,autosave,streamRec,rec=null,db,off='';
function setOff(t){off=t;let e=document.querySelector('.offline');if(!e)return;if(!t){e.classList.remove('show');return}e.textContent=t;e.classList.add('show');clearTimeout(setOff.t);setOff.t=setTimeout(()=>e.classList.remove('show'),3600)}
const isApp=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;let promptEv=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEv=e});
function installTip(){
 if(isApp)return;
 let ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
 let d=document.createElement('dialog');d.className='tip';
 d.innerHTML=`<h2>把拾光里放到手机桌面</h2><p class=note>放好以后，点桌面图标就能打开，像 App 一样，不用再找网址。</p><ol>${ios?'<li>点屏幕底部中间的「分享」按钮（方框加向上箭头）</li><li>往下滑，找到并点「添加到主屏幕」</li><li>右上角点「添加」</li>':'<li>点浏览器右上角的菜单（三个点）</li><li>点「添加到主屏幕」或「安装应用」</li><li>点「添加」</li>'}</ol><button class=big id=tok>知道了</button>${promptEv?'<button class=big id=tin>一键装到桌面</button>':''}<button class="wide ghost" id=tno>以后再说</button>`;
 document.body.append(d);d.onclose=()=>d.remove();d.showModal();
 let done=v=>{try{localStorage.setItem('sg.tip','1')}catch{}d.close()};
 d.querySelector('#tok').onclick=()=>done();d.querySelector('#tno').onclick=()=>done();
 let ti=d.querySelector('#tin');if(ti)ti.onclick=async()=>{try{await promptEv.prompt();promptEv=null}catch{}done()};
}
const STYLES=[['我的原话','不用改写，只把句子排整齐。保留口头语和方言。'],['乡土长卷','浓厚的乡土气息，鲜活的人物语言，像一幕乡村年代故事。'],['田野散文','自然、细腻、松弛，从一件小事慢慢说起，带着生活的气息。'],['温情家书','像坐在孩子身边慢慢说，真诚、亲切。'],['岁月纪实','时间线清楚，朴素克制，把重要的人和事讲明白。']];
const ERRAS=['四十年代','五十年代','六十年代','七十年代','八十年代','九十年代','二〇〇〇年后','说不清'];
const MOODS=['心里暖暖的','有点想念','笑着说的','说着说着就哭了','说不清'];
const QS=['小时候，您家院子里种着什么树？','冬天最冷的时候，家里怎么取暖？','第一次领工资，您给自己买了什么？','年轻时，有没有一个后来没能实现的梦想？','您和老伴第一次见面，是在什么地方？','孩子出生那天，您还记得窗外的天气吗？','这辈子吃过最香的一顿饭，是什么？','有没有一个人，您一直想再见一面？','您教会孩子最重要的一件事是什么？','如果重来一次，您还会做同样的选择吗？'];
const FOLLOW=[{re:/母亲|妈妈|娘|父亲|爸爸|爹/,ask:'那时，他们说过一句让您记到今天的话吗？'},{re:/工资|块钱|元|粮票/,ask:'那笔钱，最后是怎么花的？'},{re:/家|院子|屋|村/,ask:'那个地方，有什么声音是您现在还能听见的？'},{re:/孩子|儿子|女儿|孙/,ask:'孩子小时候，有没有哪件事让您笑了很久？'},{re:/车|火车|走|路/,ask:'路上您看到了什么，到现在还记得？'},{re:/饭|菜|面|饺子/,ask:'那顿饭，是谁做的？'},{re:/哭|难|苦|怕/,ask:'那时候，是谁陪在您身边？'}];
function pick(){let a=QS[q%QS.length];return a}
function follow(){let t=S.draft.d||S.draft.voice?'':'',m=FOLLOW.find(x=>x.re.test(S.draft.d||''));let a=m?m.ask:'那一天，还有哪个细节是别人不知道的？';S.draft.follow=a;later();talk();say(a)}
function say(t){if(!window.speechSynthesis)return alert('这个浏览器不支持朗读。');if(speechSynthesis.speaking){speechSynthesis.cancel();return}speechSynthesis.cancel();let u=new SpeechSynthesisUtterance(t);u.lang='zh-CN';u.rate=.88;u.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))alert('没能朗读，请检查手机的中文语音。')};speechSynthesis.speak(u)}
function stop(){window.speechSynthesis?.cancel();if(rec){rec.onresult=rec.onerror=rec.onend=null;try{rec.abort()}catch{}rec=null}}
function io(fn){return new Promise((yes,no)=>{let t=db.transaction('memo','readwrite'),r=fn(t.objectStore('memo'));t.oncomplete=()=>yes(r?.result);t.onabort=t.onerror=()=>no(t.error)})}
function newDraft(kind='story'){return {kind,q,d:'',photo:'',voice:'',era:'',mood:'',to:'',editing:null,follow:'',style:'我的原话'}}
async function init(){
 try{db=await new Promise((yes,no)=>{let r=indexedDB.open('sg-'+new URL('.',location.href).pathname,1);r.onupgradeneeded=()=>r.result.createObjectStore('memo');r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error)});
  let l=await io(s=>s.get('list'));S.list=Array.isArray(l)?l.map((x,i)=>({id:x.id||'old'+i,kind:x.kind||'story',t:x.t||'我的故事',txt:x.txt||'',raw:x.raw||'',pic:x.pic||'',voice:x.voice||'',date:x.date||'',era:x.era||'',mood:x.mood||'',to:x.to||'',fav:!!x.fav,style:STYLES.some(z=>z[0]===x.style)?x.style:'我的原话'})):[];
  S.draft=(await io(s=>s.get('draft3')))||newDraft();if(!STYLES.some(z=>z[0]===S.draft.style))S.draft.style='我的原话';
 }catch{S.draft=newDraft();alert('暂时无法读取本机存储。请退出无痕浏览，或检查手机剩余空间。')}
 home();install();
}
async function persist(){clearTimeout(autosave);try{await io(s=>s.put(S.draft,'draft3'))}catch{if(!persist.warned){persist.warned=1;alert('草稿没能保存，请先复制文字，再检查手机空间。')}}}
function later(){clearTimeout(autosave);autosave=setTimeout(persist,300)}
async function saveList(){locked=true;try{await io(s=>s.put(S.list,'list'));await io(s=>s.delete('draft3'));S.draft=newDraft();return true}catch{alert('保存失败，请勿关闭页面，先检查手机空间。');return false}finally{locked=false}}
async function install(){try{if(!isSecureContext||!navigator.serviceWorker)throw Error();if(!navigator.serviceWorker.controller)await navigator.serviceWorker.register('./sw.js').catch(e=>{throw e});let r=await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(x=>navigator.serviceWorker.addEventListener('controllerchange',x,{once:true}));let c=await caches.open('sg:'+r.scope+':11');for(let f of ['','index.html','app.js','hero.jpg','letter.jpg','talk.jpg','book.jpg','album.jpg','sun-tall.jpg','sun-wide.jpg','bg-talk.jpg','bg-book.jpg','bg-album.jpg','bg-letter.jpg','icon.png','icon-192.png','manifest.json'])if(!await c.match(r.scope+f))throw Error();setOff('已存好 · 断网也能用');if(!isApp&&!localStorage.getItem('sg.tip'))setTimeout(installTip,900)}catch(e){setOff('联网后会自动存好')}}
const I={talk:'M8 6A4 4 0 0 1 16 6V11A4 4 0 0 1 8 11ZM5 10V11A7 7 0 0 0 19 11V10M12 18V22M9 22H15',home:'M3 11L12 3L21 11V21H15V14H9V21H3Z',mic:'M8 6A4 4 0 0 1 16 6V11A4 4 0 0 1 8 11ZM5 10V11A7 7 0 0 0 19 11V10M12 18V22M9 22H15',book:'M12 6Q8 3 2 5V20Q8 18 12 21Q16 18 22 20V5Q16 3 12 6V21',img:'M3 4H21V20H3ZM3 17L9 11L14 16L17 13L21 17M16 8h.5v.5H16Z',pen:'M4 16L16 4L20 8L8 20L3 21ZM13 7L17 11',album:'M3 4H21V20H3ZM3 17L9 11L14 16L17 13L21 17M16 8h.5v.5H16Z',hear:'M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19'};
function ic(n){return `<svg viewBox="0 0 24 24" fill='none' stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${I[n]}"/></svg>`}
function b(t,fn,cls=''){return `<button class="${cls}" onclick="${fn}">${t}</button>`}
function page(html,tab){stop();$('app').innerHTML=`<header><span class=brand>拾光里</span><div class=row>${b('提意见','feedback()','ghost')}${b(big?'小字':'大字',"big=!big;document.documentElement.classList.toggle('big',big);this.textContent=big?'小字':'大字'",'ghost')}</div></header><div class=offline>${off}</div>`+html;
 document.body.style.setProperty('--bg','url('+['sun-tall.jpg','bg-talk.jpg','bg-book.jpg','bg-album.jpg','bg-album.jpg','bg-letter.jpg'][tab??0]+')');$('bar').innerHTML=[['home','今日'],['talk','讲故事'],['book','回忆录'],['album','相册']].map(([f,n],i)=>b(ic(f)+`<small>${n}</small>`,f+'()',i===tab?'on':'')).join('');scrollTo(0,0)}
const ART={home:['hero.jpg','秋日午后，祖孙俩在窗边翻看旧相册'],talk:['talk.jpg','老爷爷坐在藤椅上，对着手机慢慢讲述往事'],book:['book.jpg','旧木桌上摊开的回忆录、老花镜和热茶'],album:['album.jpg','格纹桌布上的旧相册与老照片'],letter:['letter.jpg','']};
function hero(sub='慢慢说，<br>我在听。',k='home',small='二〇二六年 冬'){return `<section class="hero ${k}"><img src="${ART[k][0]}" alt="${ART[k][1]}"><div class=hint><small>${small}</small><h1>${sub}</h1></div></section>`}
function home(){
 let d=S.draft,has=d&&(d.d||d.voice||d.photo);
 let days=new Set(S.list.map(x=>x.date)).size;
 page(hero()+`
 <section class=paper>
  <div class=row><span class=eyebrow>今日一问</span>${b('换一换','q=(q+1)%QS.length;home()','ghost sm')}</div>
  <h2>${pick()}</h2>
  <p class=note>想不完整也没关系，想起哪儿就说到哪儿。</p>
  ${b(ic('mic')+(has?'接着上次说':'开始讲'),'talk()','big')}
 </section>
 <div class=two>${b(ic('pen')+'写一封家书','letter()')}${b(ic('img')+'看着照片讲',"talk('photo')")}</div>
 <section class=paper soft>
  <div class=row><span class=eyebrow>我的回忆录</span><small class=note>${S.list.length}个故事 · ${S.list.filter(x=>x.pic).length}张照片</small></div>
  ${S.list.length?`<p class=note>已经走过 ${days} 天，慢慢攒成了一本书。</p>`:'<p class=note>第一段回忆，往往从一件小事开始。</p>'}
  ${S.list.slice(0,3).map(r=>card(r)).join('')}
  ${b('翻开我的书','book()','wide')}
 </section>
 <p class=caption>故事只留在这台手机上。记得在回忆录里备份一份。</p>${isApp?'':b('放到手机桌面，点图标就能打开','installTip()','ghost sm')}`,0)}
function card(r){return b((r.pic?`<img src="${r.pic}" alt="">`:`<span class=ph>${r.kind==='letter'?'家书':'忆'}</span>`)+`<span class=ct><b>${esc(r.t)}</b><small>${esc(r.kind==='letter'?'写给'+esc(r.to||'家人'):r.era||esc(r.date))}${r.fav?' · 珍藏着':''}</small></span><em>›</em>`,"read('"+r.id+"')",'rec')}
function talk(focus){
 let d=S.draft;if(!d||d.kind==='letter'){S.draft=newDraft();d=S.draft}
 page(hero('慢慢说，<br>我在听。','talk','小暖陪您说')+`
 <section class=paper>
  <div class=row><span class=eyebrow>小暖想问</span>${b('听一听','say('+JSON.stringify(d.follow||pick()).replace(/"/g,'&quot;')+')','ghost sm')}</div>
  <h2>${esc(d.follow||pick())}</h2>
  ${b(ic('mic')+(d.voice?'重新录音':'录下我的声音'),"record('talk')",'big')}
  ${d.voice?`<audio controls preload=metadata src="${d.voice}"></audio>`:''}
  <textarea id=w placeholder="也可以打几个字，或者用键盘上的麦克风说……">${esc(d.d)}</textarea>
  <div class=row2>${b('＋ 配一张照片',"$('picfile').click()",'ghost sm')}${b('再问我一句','follow()','ghost sm')}</div>
  ${d.photo?`<img class=shot src="${d.photo}" alt="">`:''}
  <input hidden id=picfile type=file accept="image/*" onchange="loadPic(this)">
 </section>
 <section class=paper>
  <span class=eyebrow>这段回忆，大概是什么时候</span>
  <div class=chips>${ERRAS.map(e=>b(e,"S.draft.era=S.draft.era==='"+e+"'?'':'"+e+"';talk()",d.era===e?'chip on':'chip')).join('')}</div>
  <span class=eyebrow>那时候的心情</span>
  <div class=chips>${MOODS.map(m=>b(m,"S.draft.mood=S.draft.mood==='"+m+"'?'':'"+m+"';talk()",d.mood===m?'chip on':'chip')).join('')}</div>
 </section>
 <section class=paper>
  <span class=eyebrow>想用什么样的文字来讲这段回忆</span>
  <div class=chips>${STYLES.map(([n,desc],i)=>b(n,"S.draft.style=STYLES["+i+"][0];talk()",d.style===STYLES[i][0]?'chip on':'chip')).join('')}</div>
  <p class=note>${esc((STYLES.find(x=>x[0]===d.style)||STYLES[0])[1])}</p>
  <p class=note>现在还没有接入 AI 润色，会先记下您喜欢的文字，文章暂时还是您自己的原话。</p>
 </section>
 ${b('整理成回忆 →','compose()','big')}`,1);
 $('w').oninput=e=>{S.draft.d=e.target.value;S.draft.follow='';later()};
 if(focus==='photo')setTimeout(()=>$('picfile').click(),300)}
function letter(){
 let d=S.draft;if(!d||d.kind!=='letter'){S.draft=newDraft('letter');d=S.draft}
 page(hero('写一封<br>家书。','letter','有些话，想留给家人')+`
 <section class=paper>
  <span class=eyebrow>这封信，留给谁</span>
  <div class=chips>${['孩子','孙辈','老伴','全家人'].map(t=>b(t,"S.draft.to='"+t+"';letter()",d.to===t?'chip on':'chip')).join('')}</div>
  ${b(ic('mic')+(d.voice?'重新录音':'把想说的话录下来'),"record('letter')",'big')}
  ${d.voice?`<audio controls preload=metadata src="${d.voice}"></audio>`:''}
  <textarea id=w placeholder="孩子，有些话我一直没机会跟你说……">${esc(d.d)}</textarea>
  <div class=row2>${b('＋ 附一张照片',"$('picfile').click()",'ghost sm')}</div>
  ${d.photo?`<img class=shot src="${d.photo}" alt="">`:''}
  <input hidden id=picfile type=file accept="image/*" onchange="loadPic(this)">
 </section>
 ${b('把这封信收好 →','compose()','big')}
 <p class=caption>家书会单独成章，印在回忆录的最后。</p>`,5);
 $('w').oninput=e=>{S.draft.d=e.target.value;later()}}
async function record(back){
 if(locked||rec)return;let d=S.draft;if(d.voice&&!confirm('重新录音会替换这段原声，继续吗？'))return;
 stop();locked=true;let stream,tick,timer,box=document.createElement('dialog');
 box.className='rec';box.innerHTML=`<p class=eyebrow>正在听</p><h2 id=sec>0 秒</h2><p class=note>说完点下面。最多 3 分钟。</p><button class=big disabled>说完了</button>`;
 box.oncancel=e=>e.preventDefault();document.body.append(box);box.showModal();
 const done=()=>{stream?.getTracks().forEach(t=>t.stop());clearTimeout(timer);clearInterval(tick);box.remove();locked=false;rec=null};
 try{stream=await navigator.mediaDevices.getUserMedia({audio:true});let r=rec=new MediaRecorder(stream),chunks=[],sec=0;
  r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  r.onstop=async()=>{try{box.querySelector('p.note').textContent='正在保存…';let a=new Blob(chunks,{type:(r.mimeType||chunks[0]?.type||'audio/mp4').split(';')[0]});if(!a.size)throw Error();S.draft.voice=await toURL(a);await persist()}catch{alert('录音没能保存，请重试。')}finally{done();back==='talk'?talk():letter()}};
  r.onerror=()=>{if(r.state==='recording')r.stop()};r.start();
  let btn=box.querySelector('button');btn.disabled=false;btn.onclick=()=>{btn.disabled=true;if(r.state==='recording')r.stop()};
  tick=setInterval(()=>{box.querySelector('#sec').textContent=(++sec)+' 秒'},1000);timer=setTimeout(()=>btn.click(),180000);
 }catch{e=>{};done();alert('没法使用麦克风。请在浏览器设置里允许麦克风，或者用文字记录。')}}
function toURL(x){return new Promise((y,n)=>{let r=new FileReader();r.onload=()=>y(r.result);r.onerror=n;r.readAsDataURL(x)})}
async function decode(f){let u=URL.createObjectURL(f);try{let a=new Image();a.src=u;await a.decode();return a}finally{URL.revokeObjectURL(u)}}
async function loadPic(el){let f=el.files[0];if(!f)return;try{let im=await decode(f),c=document.createElement('canvas'),r=Math.min(1,1000/Math.max(im.width,im.height));c.width=im.width*r;c.height=im.height*r;c.getContext('2d').drawImage(im,0,0,c.width,c.height);S.draft.photo=c.toDataURL('image/jpeg',.72);await persist();S.draft.kind==='letter'?letter():talk()}catch{alert('这张照片读不出来，请换一张。')}}
function compose(){
 let d=S.draft;if(!d.d.trim()&&!d.voice)return alert('先说几句，或者录一段声音吧。');
 let body=d.d.trim()?(d.txtDraft||d.d.trim().replace(/([。！？；])\s*(?=\S)/g,'$1\n\n')):'';
 let t=d.tt||(d.kind==='letter'?`写给${d.to||'家人'}的信`:(d.d.trim().split(/[，。！？\n]/)[0].slice(0,16)||'我的故事'));
 page(`<h1 class=title>${d.editing?'改一改这段回忆':'看看这样写，好不好'}</h1>
 <section class=paper>
  <label class=eyebrow>题目</label><input id=tt value="${esc(t)}">
  <label class=eyebrow>正文</label><textarea id=tx class=long placeholder="原声已经留好了，想写几句说明也可以。">${esc(body)}</textarea>
  ${d.voice?'<p class=note>原声会一起收进去，随时可以再听。</p>':''}
  ${d.photo?`<img class=shot src="${d.photo}" alt="">`:''}
  <span class=eyebrow>喜欢的文字</span>
  <div class=chips>${STYLES.map(([n,desc],i)=>b(n,"S.draft.style=STYLES["+i+"][0];compose()",(d.style||'我的原话')===STYLES[i][0]?'chip on':'chip')).join('')}</div>
  ${(d.style&&d.style!=='我的原话')?'<p class=note>已记下这个偏好。现在的正文还是您自己的原话，接入 AI 后会按这种文字重新整理。</p>':''}
 </section>
 <div class=two>${b('念给我听',"say($('tx').value||'原声已经留在故事里了。')")}${b('回到原话',d.kind==='letter'?'letter()':'talk()')}</div>
 ${b(d.editing?'保存修改':'收进我的书',"saveStory()",'big')}`,1);
 $('tt').oninput=e=>{S.draft.tt=e.target.value;later()};$('tx').oninput=e=>{S.draft.txtDraft=e.target.value;later()}}
async function saveStory(){
 let d=S.draft,t=$('tt').value.trim()||'我的故事',txt=$('tx').value.trim();
 if(!txt&&!d.voice&&!d.photo)return alert('写一点，或者留一段声音吧。');
 let today=new Date().toLocaleDateString('zh-CN');
 if(d.editing){let i=S.list.findIndex(x=>x.id===d.editing);if(i>-1){let old=S.list[i],id=d.editing;let edited={...old,t,txt,voice:d.voice,pic:d.photo,era:d.era||old.era,mood:d.mood||old.mood,to:d.to||old.to,style:d.style||old.style||'我的原话'};S.list=[edited,...S.list.filter(x=>x.id!==id)];if(await saveList())read(id)}return}
 let r={id:'s'+Date.now(),kind:d.kind,t,txt,raw:d.d,pic:d.photo,voice:d.voice,date:today,era:d.era,mood:d.mood,to:d.to,fav:false,style:d.style||'我的原话'};
 S.list=[r,...S.list];if(await saveList()){navigator.storage?.persist?.().catch(()=>{});read(r.id);autoRead(r)}}
function find(id){return S.list.find(x=>x.id===id)}
function narrationText(r){return r.txt?r.t+'。'+r.txt:(r.t||'这段回忆里，留着您自己的声音。')}
function autoRead(r){let t=narrationText(r);if(!window.speechSynthesis)return;try{say(t)}catch(e){}}
function read(id){let r=find(id);if(!r)return book();
 page(`<div class=row>${b('‹ 我的书','book()','ghost sm')}${b(r.fav?'已珍藏':'珍藏起来',"fav('"+id+"')",'ghost sm')}</div>
 <small class=caption>${esc(r.kind==='letter'?'家书 · 写给'+(r.to||'家人'):(r.era||r.date))}${r.mood?'　'+esc(r.mood):''}${r.style&&r.style!=='我的原话'?'　'+esc(r.style):''}</small>
 <h1 class=title>${esc(r.t)}</h1>
 ${r.pic?`<img class=shot src="${r.pic}" alt="">`:''}
 ${r.voice?`<audio controls preload=metadata src="${r.voice}"></audio><p class=caption>这是您当时的声音。</p>`:''}
 <article>${esc(r.txt).replaceAll('\n','<br>')}</article>
 ${r.raw?`<details><summary>看看我当时的原话</summary><p class=note>${esc(r.raw).replaceAll('\n','<br>')}</p></details>`:''}
 <div class=two>${b(ic('hear')+'念给我听',"say(narrationText(find('"+id+"')))")}${b('改一改',"editStory('"+id+"')")}</div>
 ${b('再讲一段','talk()','big')}
 ${b('删掉这一篇',"del('"+id+"')",'ghost sm danger')}`,2)}
function fav(id){let r=find(id);S.list.find(x=>x.id===id).fav=!r.fav;io(s=>s.put(S.list,'list'));read(id)}
function editStory(id){let r=find(id);S.draft={kind:r.kind,q:0,d:r.raw||'',txtDraft:r.txt,photo:r.pic,voice:r.voice,era:r.era,mood:r.mood,to:r.to,tt:r.t,editing:id,follow:'',style:r.style||'我的原话'};compose()}
async function del(id){if(confirm('确定删掉这一篇？照片和原声也会一起删掉。')){S.list=S.list.filter(x=>x.id!==id);if(await saveList())book()}}
function book(){
 let g={};S.list.forEach(r=>{let k=r.kind==='letter'?'家书':(r.era||'还没来得及标年代');(g[k]=g[k]||[]).push(r)});
 let order=ERRAS.filter(e=>g[e]).concat(['还没来得及标年代','家书'].filter(e=>g[e]));
 page(hero(esc(S.list[0]?.to?'写给家人的信':'走过的那些年'),'book','私人珍藏 · 慢慢读')+`
 <div class=stats>${[['故事',S.list.length],['照片',S.list.filter(x=>x.pic).length],['原声',S.list.filter(x=>x.voice).length],['珍藏',S.list.filter(x=>x.fav).length]].map(([k,v])=>`<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
 ${S.list.length?order.map(k=>`<h2 class=chap>${k}<small>${g[k].length}篇</small></h2>`+g[k].map(card).join('')).join(''):`<section class=paper><h2>还是一本空白的书</h2><p class=note>不必从头写起。从今天想起的那一件小事开始就好。</p>${b('写下第一篇','talk()','big')}</section>`}
 <section class=paper soft><span class=eyebrow>备份</span><p class=note>把书里的故事、照片和原声，存一份到手机「文件」里。</p><div class=two>${b('导出备份','backup()')}${b('从备份恢复',"$('rf').click()")}</div><input hidden id=rf type=file accept=".json,application/json" onchange="restore(this.files[0]);this.value=''"></section>
 <p class=caption>照片和声音只留在这台手机里，不会自动上传。</p>`,2)}
function backup(){if(!S.list.length)return alert('书里还没有故事。');let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'shiguang2',list:S.list})],{type:'application/json'}));a.download='拾光里-我的书-'+new Date().toLocaleDateString('zh-CN').replaceAll('/','-')+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
async function restore(f){if(!f)return;try{let z=JSON.parse(await f.text());if(!Array.isArray(z.list))throw Error();let add=[];for(let r of z.list){if(!r||typeof r.t!=='string'||typeof r.txt!=='string')throw Error();let s={id:'r'+Math.random().toString(36).slice(2),kind:r.kind==='letter'?'letter':'story',t:r.t,txt:r.txt,raw:typeof r.raw==='string'?r.raw:'',pic:/^data:image\/jpeg;base64,/.test(r.pic||'')?r.pic:'',voice:/^data:audio\//.test(r.voice||'')?r.voice:'',date:String(r.date||''),era:ERRAS.includes(r.era)?r.era:'',mood:MOODS.includes(r.mood)?r.mood:'',to:String(r.to||''),fav:!!r.fav,style:STYLES.some(z=>z[0]===r.style)?r.style:'我的原话'};if(!S.list.some(x=>x.t===s.t&&x.txt===s.txt&&x.date===s.date&&(x.pic||'')===(s.pic||'')))add.push(s)}if(!add.length)return alert('备份里的故事都已经在这本书里了。');if(!confirm('找到 '+add.length+' 篇新故事，加进书里？原有的故事不会变。'))return;S.list=[...add,...S.list];if(await saveList())book()}catch{alert('这个文件读不出来，请选拾光里导出的备份。')}}
function album(){let pics=S.list.filter(x=>x.pic);
 page(hero('一张照片，<br>一段日子。','album','光阴相册')+`
 ${b(ic('img')+'挑一张照片，讲讲它',"talk('photo')",'big')}
 ${pics.length?`<div class=grid>${pics.map(r=>b(`<img src="${r.pic}" alt=""><span>${esc(r.t)}</span>`,"read('"+r.id+"')",'tile')).join('')}</div>`:`<section class=paper><p class=note>相册还是空的。拍一张老照片，或者从相册里选一张，故事就会多一段画面。</p></section>`}`,3)}
function feedback(){
 let a=document.createElement('dialog');a.className='fb';a.innerHTML=`<div class=row><h2>用得顺手吗？</h2>${b('先不说','this.closest(\'dialog\').close()','ghost sm')}</div>
 <p class=note>写不写都行，几句话就很宝贵。只分享下面的答案，不带故事和照片。</p>
 <form>${[['用起来感觉','很顺手','有点难','还没用成'],['想再讲一个吗','想','再看看','暂时不想'],['会想给家人做一本吗','会','不好说','不会']].map(([t,...o],i)=>`<p class=eyebrow>${t}</p><div class=chips>${o.map(v=>`<label class=chip><input type=radio name=q${i} value="${v}">${v}</label>`).join('')}</div>`).join('')}
 <p class=eyebrow>想改哪里，或者想加点什么</p><textarea name=note maxlength=400 placeholder="比如：字还是有点小 / 想让女儿也帮我写一段"></textarea>
 <button class=big>发给邀请我的人</button><button type=button class="wide ghost" id=cp>先复制，回到微信再发</button>
 <p class=note id=st role=status></p><textarea readonly hidden id=o></textarea></form>`;
 document.body.append(a);a.onclose=()=>a.remove();a.showModal();
 let f=a.querySelector('form');
 async function go(copy){let v=new FormData(f),st=$('st');if(!v.get('q0')&&!v.get('q1')&&!v.get('note').trim())return st.textContent='选一个，或者写一句话吧。';
  let txt=`拾光里 · 试用感受\n操作：${v.get('q0')||'未选'}\n再讲：${v.get('q1')||'未选'}\n给家人做书：${v.get('q2')||'未选'}\n想说的：${v.get('note').trim()||'无'}`;
  if(!copy&&navigator.share){try{await navigator.share({text:txt});return}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(txt);st.textContent='复制好了，回微信粘贴发给邀请您的人就行。'}catch{let o=$('o');o.hidden=false;o.value=txt;o.select();st.textContent='长按下面这段文字复制。';o.scrollIntoView()}}
 f.onsubmit=e=>{e.preventDefault();go(0)};$('cp').onclick=()=>go(1)}
document.addEventListener('input',e=>{if(e.target.tagName==='TEXTAREA'&&!e.target.name)later()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(streamRec?.state==='recording')streamRec.stop();if(db)persist()}});
init()
