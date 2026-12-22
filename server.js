const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const GH=+process.env.GHOST_MS||10000;
const PORT=process.env.PORT||3000,KEY=process.env.GIPHY_KEY||'';
const FILES=[['public','index.html'],['index.html'],['mortal_stickman.html'],['public','mortal_stickman.html']].map(p=>path.join(__dirname,...p));
const page=()=>{for(const f of FILES)if(fs.existsSync(f))return fs.readFileSync(f);return Buffer.from('<h1>Game file not found</h1><p>Upload index.html (or mortal_stickman.html) next to server.js.</p>')};
const num=(v,lim)=>Math.max(-lim,Math.min(lim,+v||0));
const ok=c=>/^#[0-9a-f]{6}$/i.test(c||''),ni=(v,n)=>Math.abs(v|0)%n,cleanAv=a=>{a=a||{};return{c:ok(a.c)?a.c:'#222222',ac:ok(a.ac)?a.ac:'#d1101b',hc:ok(a.hc)?a.hc:'#222222',ec:ok(a.ec)?a.ec:'#ff2a1a',h:ni(a.h,5),hat:ni(a.hat,13),e:ni(a.e,12),hr:ni(a.hr,6),fc:ni(a.fc,6),ot:ni(a.ot,5),bk:ni(a.bk,5),au:ni(a.au,5),sc:a.sc?1:0}};
const srv=http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://x');
  if(u.pathname==='/health'){res.end('ok');return}
  if(u.pathname==='/gif'){
    res.setHeader('Content-Type','application/json');res.setHeader('Access-Control-Allow-Origin','*');
    const q=(u.searchParams.get('q')||'').slice(0,60);
    if(!KEY){res.end('{"err":"nokey"}');return}
    try{const r=await fetch('https://api.giphy.com/v1/gifs/'+(q?'search':'trending')+'?api_key='+KEY+'&limit=14&rating=pg-13&q='+encodeURIComponent(q));
      const j=await r.json();res.end(JSON.stringify((j.data||[]).map(d=>({u:d.images.fixed_height.url,t:(d.images.fixed_height_small||d.images.fixed_height).url}))))}
    catch(e){res.end('{"err":"fail"}')}
    return}
  res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-cache');res.end(page());
});
const wss=new WebSocketServer({server:srv,maxPayload:8192});
const rooms=new Map();let nid=1;
const send=(w,o)=>{if(w.readyState===1)w.send(JSON.stringify(o))};
const bcast=(room,o,ex)=>{for(const w of room.m)if(w!==ex)send(w,o)};
const board=room=>[...room.m].map(w=>({id:w.id,name:w.nm,k:w.k,d:w.dth})).sort((a,b)=>b.k-a.k||a.d-b.d);
wss.on('connection',ws=>{
  ws.alive=true;ws.rt=[];ws.k=0;ws.dth=0;
  ws.on('pong',()=>ws.alive=true);
  ws.on('message',raw=>{
    let m;try{m=JSON.parse(raw)}catch{return}
    if(m.t==='join'&&!ws.room){
      const name=String(m.name||'Stick').replace(/[<>]/g,'').slice(0,14)||'Stick',rn=String(m.room||'arena').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,16)||'arena';
      let room=rooms.get(rn);if(!room){room={m:new Set()};rooms.set(rn,room)}
      if(room.m.size>=12){send(ws,{t:'err',m:'Room is full (12 players max)'});ws.close();return}
      ws.cid=String(m.cid||'').slice(0,40);if(ws.cid)for(const w of [...room.m])if(w.cid===ws.cid){room.m.delete(w);bcast(room,{t:'leave',id:w.id});try{w.terminate()}catch(e){}}
      ws.t0=Date.now();ws.id=nid++;ws.nm=name;ws.av=cleanAv(m.av);ws.room=room;ws.rn=rn;
      send(ws,{t:'welcome',id:ws.id,players:[...room.m].map(w=>({id:w.id,name:w.nm,av:w.av})),board:board(room)});
      room.m.add(ws);bcast(room,{t:'join',id:ws.id,name,av:ws.av},ws);bcast(room,{t:'board',b:board(room)});
      return}
    const room=ws.room;if(!room)return;
    if(m.t==='s'){ws.ls=Date.now()}
    if(m.t==='s')bcast(room,{t:'s',id:ws.id,p:Array.isArray(m.p)?m.p.slice(0,22).map(Number):[],w:m.w|0,a:+m.a||0,wf:m.wf<0?-1:1,rv:m.rv?1:0,k:Array.isArray(m.k)?m.k.slice(0,2).map(Number):null,hp:+m.hp||0,d:m.d>0?1:-1,dead:m.dead?1:0},ws);
    else if(m.t==='shot')bcast(room,{t:'shot',k:m.k|0,x:+m.x||0,y:+m.y||0,vx:num(m.vx,40),vy:num(m.vy,40)},ws);
    else if(m.t==='hit'){for(const w of room.m)if(w.id===m.to&&w!==ws)send(w,{t:'hit',from:ws.id,d:Math.min(60,Math.max(0,+m.d||0)),vx:num(m.vx,40),vy:num(m.vy,40)})}
    else if(m.t==='die'){ws.dth++;let by=null;for(const w of room.m)if(w.id===m.by&&w!==ws)by=w;if(by)by.k++;
      bcast(room,{t:'feed',k:by?by.id:0,v:ws.id,kn:by?by.nm:'',vn:ws.nm});bcast(room,{t:'board',b:board(room)})}
    else if(m.t==='chat'){const now=Date.now();ws.rt=ws.rt.filter(t=>now-t<6000);if(ws.rt.length>=6)return;ws.rt.push(now);
      const text=String(m.m||'').replace(/[\u0000-\u001f]/g,'').slice(0,300);if(text)bcast(room,{t:'chat',id:ws.id,name:ws.nm,m:text})}
  });
  ws.on('close',()=>{const room=ws.room;if(!room)return;room.m.delete(ws);bcast(room,{t:'leave',id:ws.id});bcast(room,{t:'board',b:board(room)});if(!room.m.size)rooms.delete(ws.rn)});
});
setInterval(()=>{const now=Date.now();for(const w of wss.clients)if(w.room&&(!w.ls&&now-w.t0>GH||w.ls&&now-w.ls>GH*3))w.terminate()},2000);
setInterval(()=>{for(const w of wss.clients){if(!w.alive){w.terminate();continue}w.alive=false;w.ping()}},10000);
srv.listen(PORT,'0.0.0.0',()=>console.log('Mortal Stickman on port '+PORT));
