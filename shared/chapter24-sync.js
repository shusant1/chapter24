/* Chapter24 · personal Google sign-in and safe per-record Firestore sync.
 * Browser storage remains the app's source of truth for offline use.
 * No account/configuration: the existing website works exactly as before.
 * Cloud records are scoped to their owner's Firebase UID by Firestore rules.
 */
(() => {
  'use strict';
  const FIREBASE_VERSION = '13.5.1';
  const SETTINGS = window.CH24_FIREBASE_CONFIG || {};
  const configured = ['apiKey','authDomain','projectId','appId'].every(k =>
    typeof SETTINGS[k] === 'string' && SETTINGS[k].trim() && !/YOUR_|PLACEHOLDER/i.test(SETTINGS[k]));
  const META_PREFIX = 'chapter24_sync_checkpoint_v1_';
  const OWNER_KEY = 'chapter24_sync_owner_uid_v1';
  const MAX_VALUE = 780000; // bytes; leave room for other Firestore document fields
  const sizeOf = text => new TextEncoder().encode(text).length;
  const SKIP = new Set([
    'p30_focus_active_v1', 'p30_focus_signal_v1','p30_focus_signal_handled_v1',
    'p30_focus_sound_enabled_v1','p30_week_view_v1','p30_week_sidebar_v1',
    'p30_week_atmosphere_v1','p30_week_zoom_v1','p30_week_effects_v1',
    'p30_today_view','project30.chapter.shufflebag.v1'
  ]);
  function tracked(key){
    return typeof key==='string' && !SKIP.has(key) && (
      key.startsWith('calendar_day_') ||
      key.startsWith('p30_') ||
      key==='project30.chapter.imported_library.v1'
    );
  }
  const get = key => { try{return localStorage.getItem(key);}catch{return null;} };
  const set = (key,value) => { if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value); };
  const keys = () => {const arr=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(tracked(k))arr.push(k);}}catch{}return arr;};
  const hash = value => {
    if(value===null)return 'null';
    let h=2166136261;
    for(let i=0;i<value.length;i++){h=Math.imul(h^value.charCodeAt(i),16777619);}
    return (h>>>0).toString(36)+':'+value.length;
  };
  const revision = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  const starter = (key,value) => {
    if(value===null)return true;
    if(key==='p30_start_v1')return true;
    try {
      const o=JSON.parse(value);
      if(key.startsWith('p30_day_v1_'))return Array.isArray(o.tasks)&&o.tasks.length===0&&!o.reflection&&!o.priorityId;
      if(key.startsWith('p30_week_v1_'))return Array.isArray(o.blocks)&&o.blocks.length===0;
      if(key==='p30_notes_v1'||key==='p30_routines_v1')return Array.isArray(o)&&!o.length;
    }catch{}
    return false;
  };
  let user=null,auth=null,db=null,authAPI=null,fs=null,unsub=null;
  let ready=false,working=false, stopped=false, pendingUpdate=false, conflictMap=new Map();
  let checkpoint={}, cloud=new Map(), lastError='',lastView='local';
  const inflight=new Set();
  let trigger,layer,body,actions,detail,cloudAccount;
  const status = (label,state) => {
    lastView=label;
    if(trigger){trigger.querySelector('.ch24-sync-label').textContent=label;trigger.dataset.state=state;trigger.setAttribute('aria-label','Chapter24 cloud: '+label);}
  };
  const say = text => {lastError=text;if(detail){detail.textContent=text;detail.hidden=!text;}};
  function openPanel(){layer.hidden=false;renderPanel();}
  function closePanel(){layer.hidden=true;}
  function action(label,handler,kind=''){
    const el=document.createElement('button');el.type='button';el.textContent=label;
    if(kind)el.className='ch24-sync-'+kind;
    el.addEventListener('click',handler);actions.append(el);return el;
  }
  function link(label,url){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;actions.append(a);}
  function renderPanel(){
    if(!actions)return;
    body.textContent='';actions.replaceChildren();
    detail.textContent=lastError;detail.hidden=!lastError;
    if(!configured){
      body.textContent='Your data is still saved on this device. Connect a free Firebase project once to turn on automatic sync.';
      link('Open Firebase setup','https://console.firebase.google.com/');
      action('Download backup',()=>downloadBackup());
      return;
    }
    if(!authAPI){body.textContent='Loading cloud connection…';return;}
    if(!user){
      body.textContent='Sign in with the same Google account on your devices. Chapter24 stays usable without signing in.';
      action('Continue with Google',async()=>{
        try{say('');await authAPI.signInWithPopup(auth,new authAPI.GoogleAuthProvider());}
        catch(e){say(friendlyError(e));renderPanel();}
      },'primary');action('Download backup',()=>downloadBackup());return;
    }
    body.textContent=`Signed in as ${user.email||'Google account'} · ${ready?(conflictMap.size?'Action needed':'Automatic sync on'):'Connecting…'}`;
    if(conflictMap.size){
      const n=conflictMap.size;
      body.textContent=`${n} saved ${n===1?'record differs':'records differ'} between this device and the cloud. Nothing is being overwritten until you choose.`;
      action('Download device backup',()=>downloadBackup());
      action('Use cloud versions',()=>resolveConflicts('cloud'),'primary');
      action('Keep this device’s versions',()=>resolveConflicts('device'));
    } else if(ready){
      action('Download backup',()=>downloadBackup());
      action('Check sync now',()=>scan(true));
    }
    action('Sign out',async()=>{
      if(!confirm('Sign out? Your current data will stay saved in this browser. Use a private device or clear its data if it is shared.'))return;
      stop();await authAPI.signOut(auth);closePanel();
    });
    action('Clear this device & sign out',async()=>{
      if(!confirm('Permanently remove Chapter24 data from THIS browser? Your cloud data remains saved. Make sure it finished syncing first.'))return;
      const previousUid=user.uid;
      stop();await authAPI.signOut(auth);
      for(const key of keys())localStorage.removeItem(key);
      localStorage.removeItem(OWNER_KEY);
      try{localStorage.removeItem(META_PREFIX+previousUid);}catch{}
      location.reload();
    },'danger');
  }
  function friendlyError(e){
    const code=e?.code||'';
    if(code.includes('unauthorized-domain'))return 'Add this website’s host name in Firebase Authentication → Settings → Authorized domains.';
    if(code.includes('popup-closed')||code.includes('cancelled-popup'))return 'Sign-in cancelled. You can try again.';
    if(code.includes('permission-denied'))return 'Cloud access denied. Check your Firestore security rules and Google sign-in setup.';
    if(code.includes('failed-precondition'))return 'Firebase is not ready. Check Firestore setup and your connection.';
    return String(e?.message||'Cloud connection failed. Your device data is safe.').slice(0,280);
  }
  function downloadBackup(){
    const data=Object.fromEntries(keys().map(k=>[k,get(k)]));
    const filename='chapter24-device-backup-'+new Date().toISOString().slice(0,10)+'.json';
    const blob=new Blob([JSON.stringify({app:'Chapter24',exportedAt:new Date().toISOString(),data},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  function readMeta(uid){try{const d=JSON.parse(get(META_PREFIX+uid)||'{}');return d&&typeof d==='object'?d:{}}catch{return {};}}
  function saveMeta(){if(!user)return;try{localStorage.setItem(META_PREFIX+user.uid,JSON.stringify(checkpoint));}catch(e){say('This browser is too full to save the sync checkpoint. Export a backup.');}}
  function noteChange(key,val){
    const before=get(key);
    if(before===val)return;
    try{set(key,val);}catch(e){say('Local storage is full. Cloud data was not applied; free up browser space.');return;}
    // Synthetic storage events notify existing screens in the SAME tab.
    window.dispatchEvent(new StorageEvent('storage',{key,oldValue:before,newValue:val,url:location.href}));
    window.dispatchEvent(new CustomEvent('p30:changed',{detail:{key}}));
    if(key==='p30_notes_v1')window.dispatchEvent(new Event('p30:notes-changed'));
    if(key.startsWith('p30_week_'))window.dispatchEvent(new CustomEvent('p30:week-changed',{detail:{key}}));
    if(key==='p30_focus_history_v1')window.dispatchEvent(new Event('p30:focus-changed'));
  }
  function remoteEntry(snapshot){const d=snapshot.data();return d&&typeof d.key==='string'&&tracked(d.key)?{
    key:d.key, value:d.deleted?null:typeof d.value==='string'?d.value:null,
    rev:typeof d.rev==='string'?d.rev:''
  }:null;}
  function reconcile(){
    if(!user||!ready)return;
    const all=new Set([...keys(),...cloud.keys(),...Object.keys(checkpoint)]);
    for(const k of all){
      if(!tracked(k)||inflight.has(k))continue;
      const remote=cloud.get(k)||null, local=get(k), base=checkpoint[k]||null;
      const remoteValue=remote?remote.value:null;
      if(remote&&remote.value!==null&&sizeOf(remote.value)>MAX_VALUE){say('One cloud record exceeds the supported size. Your device data is unchanged.');continue;}
      if(!base){
        if(!remote){if(local!==null)enqueue(k);continue;}
        if(local===remoteValue||starter(k,local)){
          if(local!==remoteValue)noteChange(k,remoteValue);
          checkpoint[k]={rev:remote.rev,hash:hash(remoteValue)};continue;
        }
        conflictMap.set(k,{local,remote:remoteValue,rev:remote.rev});continue;
      }
      if(remote?.rev===base.rev || (!remote&&!base.rev)){
        if(hash(local)!==base.hash)enqueue(k);
        continue;
      }
      if(hash(local)===base.hash||local===remoteValue){
        if(local!==remoteValue)noteChange(k,remoteValue);
        checkpoint[k]={rev:remote?.rev||'',hash:hash(remoteValue)};
        conflictMap.delete(k);
      }else{
        conflictMap.set(k,{local,remote:remoteValue,rev:remote?.rev||''});
      }
    }
    saveMeta();updateStatus();if(layer&&!layer.hidden)renderPanel();
  }
  function updateStatus(){
    if(!user){status(configured?'Connect':'Local only','local');return;}
    if(conflictMap.size){status('Needs review','conflict');return;}
    if(!navigator.onLine){status('Offline','offline');return;}
    if(!ready){status('Connecting…','pending');return;}
    if(blockedKeys.size){status('Sync issue','error');return;}
    status(working||queue.size?'Syncing…':'Synced',working||queue.size?'pending':'synced');
  }
  const queue=new Set(),blockedKeys=new Set();
  let timer=null;
  function enqueue(key){if(!user||!ready||conflictMap.has(key))return;queue.add(key);updateStatus();
    clearTimeout(timer);timer=setTimeout(flush,1250);}
  async function flush(){
    if(working||!user||!ready||!navigator.onLine||!queue.size)return;
    working=true;updateStatus();
    const uid=user.uid;
    try{
      for(const key of [...queue]){
        if(!user||user.uid!==uid||!ready)break;
        if(conflictMap.has(key)){queue.delete(key);continue;}
        const value=get(key),base=checkpoint[key]||null,existing=cloud.get(key)||null;
        if(base&&base.hash===hash(value)){queue.delete(key);continue;}
        if(value!==null&&sizeOf(value)>MAX_VALUE){
          queue.delete(key);blockedKeys.add(key);say(`“${key}” is too large for one cloud record. It stays saved locally; export a backup.`);continue;
        }
        const ref=fs.doc(db,'users',uid,'entries',encodeURIComponent(key));
        const next=revision();
        try{
          inflight.add(key);
          const result=await fs.runTransaction(db,async tx=>{
            const snap=await tx.get(ref),found=snap.exists()?snap.data():null;
            const currentRev=found?.rev||'';
            const expected=base?.rev||'';
            if(currentRev!==expected){
              // Another tab may already have uploaded the exact same value.
              if(found&&(found.deleted?null:found.value)===value)return {rev:currentRev};
              const conflict=new Error('Changed on another device.');conflict.code='chapter24/conflict';throw conflict;
            }
            tx.set(ref,{key,rev:next,value:value??'',deleted:value===null,updatedAt:fs.serverTimestamp()});
            return {rev:next};
          });
          checkpoint[key]={rev:result.rev,hash:hash(value)};
          cloud.set(key,{key,rev:result.rev,value});
          queue.delete(key);saveMeta();
        }catch(e){
          if(e?.code==='chapter24/conflict'){
            // A different device changed it since we last saw it. Re-read
            // before allowing any overwrite.
            const snap=await fs.getDoc(ref),latest=snap.exists()?remoteEntry(snap):null;
            if(latest)cloud.set(key,latest);else cloud.delete(key);
            conflictMap.set(key,{local:value,remote:latest?.value??null,rev:latest?.rev||''});
            queue.delete(key);say('Two devices changed the same record. Choose which version to keep.');
          }else{
            say(friendlyError(e));
            break; // offline/denied errors: retry after reconnect
          }
        }finally{inflight.delete(key);}
      }
    }finally{working=false;updateStatus();if(!layer.hidden)renderPanel();}
  }
  function scan(force=false){
    if(!user||!ready||stopped)return;
    if(force)say('');
    const all=new Set([...keys(),...Object.keys(checkpoint)]);
    for(const key of all){
      if(!tracked(key)||conflictMap.has(key))continue;
      if(blockedKeys.has(key)) {
        const value=get(key);
        if(value!==null&&sizeOf(value)>MAX_VALUE)continue;
        blockedKeys.delete(key);say('');
      }
      const base=checkpoint[key];
      if(!base){if(get(key)!==null)enqueue(key);}
      else if(hash(get(key))!==base.hash)enqueue(key);
    }
    if(force)flush();
  }
  function resolveConflicts(choice){
    for(const [key,item] of conflictMap){
      if(choice==='cloud')noteChange(key,item.remote);
      checkpoint[key]={rev:item.rev,hash:hash(item.remote)};
      if(choice==='device')enqueue(key); // deferred until conflicts cleared
    }
    conflictMap.clear();saveMeta();
    if(choice==='device')scan(true);
    say('');updateStatus();renderPanel();
  }
  function stop(){
    stopped=true;ready=false;clearTimeout(timer);queue.clear();conflictMap.clear();inflight.clear();blockedKeys.clear();
    if(unsub){unsub();unsub=null;}
  }
  function listen(account){
    stop();stopped=false;user=account;checkpoint=readMeta(user.uid);cloud=new Map();
    const owner=get(OWNER_KEY);
    if(owner&&owner!==user.uid){
      say('This browser was previously connected to another account. To protect that data, sign out and clear this device before switching accounts.');
      status('Account mismatch','error');renderPanel();return;
    }
    localStorage.setItem(OWNER_KEY,user.uid);
    updateStatus();
    // Never declare a cache-only snapshot to be an empty cloud. This avoids
    // accidental first-device uploads while reconnecting from offline.
    unsub=fs.onSnapshot(fs.collection(db,'users',user.uid,'entries'),{includeMetadataChanges:true},snap=>{
      if(stopped||!user||user.uid!==account.uid)return;
      if(snap.metadata.fromCache&&!ready){status('Offline','offline');return;}
      const newCloud=new Map();
      snap.forEach(doc=>{const entry=remoteEntry(doc);if(entry)newCloud.set(entry.key,entry);});
      cloud=newCloud;ready=true;
      reconcile();scan();
    },e=>{say(friendlyError(e));status('Sync error','error');if(!layer.hidden)renderPanel();});
  }
  function mount(){
    const header=document.querySelector('.site-header');if(!header)return;
    trigger=document.createElement('button');trigger.type='button';trigger.className='ch24-sync-trigger';
    trigger.dataset.state='local';trigger.innerHTML='<span class="ch24-sync-dot" aria-hidden="true"></span><span class="ch24-sync-label">Local only</span>';
    header.append(trigger);
    layer=document.createElement('div');layer.className='ch24-sync-layer';layer.hidden=true;
    const modal=document.createElement('section');modal.className='ch24-sync-modal';modal.setAttribute('role','dialog');
    modal.setAttribute('aria-label','Chapter24 cloud sync');modal.setAttribute('aria-modal','true');
    const head=document.createElement('div');head.className='ch24-sync-header';
    const title=document.createElement('h2');title.textContent='Connect devices';
    const close=document.createElement('button');close.type='button';close.className='ch24-sync-exit';close.textContent='×';close.setAttribute('aria-label','Close');
    head.append(title,close);body=document.createElement('p');body.className='ch24-sync-copy';
    actions=document.createElement('div');actions.className='ch24-sync-actions';
    detail=document.createElement('p');detail.className='ch24-sync-info';detail.setAttribute('role','status');detail.hidden=true;
    const hint=document.createElement('p');hint.className='ch24-sync-hint';hint.textContent='Your browser data stays available offline. Running Focus timers remain device-specific.';
    modal.append(head,body,actions,detail,hint);layer.append(modal);document.body.append(layer);
    trigger.addEventListener('click',openPanel);close.addEventListener('click',closePanel);
    layer.addEventListener('click',e=>{if(e.target===layer)closePanel();});
    window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!layer.hidden)closePanel();});
    updateStatus();
  }
  async function start(){
    mount();if(!configured)return;
    try{
      const root=`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
      const [appModule,authModule,firestoreModule]=await Promise.all([
        import(root+'firebase-app.js'),import(root+'firebase-auth.js'),import(root+'firebase-firestore.js')]);
      authAPI=authModule;fs=firestoreModule;
      const app=appModule.initializeApp(SETTINGS);
      auth=authAPI.getAuth(app);db=fs.getFirestore(app);
      authAPI.onAuthStateChanged(auth,account=>{
        if(account)listen(account);
        else{stop();user=null;updateStatus();if(!layer.hidden)renderPanel();}
      },e=>{say(friendlyError(e));status('Sign-in error','error');});
    }catch(e){say(friendlyError(e));status('Setup error','error');}
    if(!layer.hidden)renderPanel();
  }
  window.CH24Sync={tracked,downloadBackup,get status(){return lastView;}};
  window.addEventListener('online',()=>{updateStatus();scan(true);flush();});
  window.addEventListener('offline',updateStatus);
  window.addEventListener('focus',()=>scan());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)scan();});
  window.addEventListener('storage',e=>{if(e.key&&tracked(e.key))scan();});
  setInterval(()=>scan(),1500);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
