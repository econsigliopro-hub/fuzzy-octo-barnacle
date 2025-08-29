// ===== Global State =====
const PAGES = ["page-splash","page-players","page-modes","page-games","page-td","page-purple","page-rps","page-bottle","page-who","page-quiz","page-results"];
const S = {
  players: [], scores: {}, themeIndex: 0, mode: null, turn: 0,
  selectedRB: null, purpleDeck: [], quizIndex: 0, whoIndex: 0,
  shotTimer: null, shotETA: 0
};
const THEMES = ["theme-neon","theme-tropical","theme-gold"];

// ========= Sounds =========
const Sound = (()=>{
  let ctx;
  const ensure = ()=>{ if(!ctx) ctx = new (window.AudioContext||window.webkitAudioContext)(); };
  const tone=(f=660,d=0.08,type="sine",v=0.25)=>{ ensure(); const o=ctx.createOscillator(), g=ctx.createGain(); o.type=type; o.frequency.value=f; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(0.001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(v, ctx.currentTime+0.01); o.start(); o.stop(ctx.currentTime+d); };
  return { click:()=>tone(880,0.05), flip:()=>tone(520,0.07), win:()=>tone(980,0.12,"triangle"), lose:()=>tone(200,0.12,"sawtooth"), timer:()=>tone(440,0.2,"square") };
})();

// ========= Helpers =========
const $ = s=>document.querySelector(s);
const $$ = s=>Array.from(document.querySelectorAll(s));
function showPage(id){
  PAGES.forEach(pid=> $("#"+pid).classList.remove("active"));
  $("#"+id).classList.add("active");
  window.scrollTo({top:0,behavior:"smooth"});
}
const shuffle = a=>{ for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];} return a; };
const curPlayer = ()=> S.players[S.turn]||"";
const nextTurn = ()=>{ if(!S.players.length) return; S.turn=(S.turn+1)%S.players.length; renderTurnHUD(); };

// ========= Confetti =========
const Confetti = (()=>{
  const c=$("#confetti"), ctx=c.getContext("2d"); let W,H,parts=[];
  const resize=()=>{W=c.width=innerWidth;H=c.height=innerHeight}; resize(); addEventListener("resize",resize);
  const burst=(n=120)=>{ for(let i=0;i<n;i++){ parts.push({x:W/2,y:H/3,vx:(Math.random()-0.5)*6,vy:Math.random()*-6-2,g:0.15,r:Math.random()*6+3,a:1,h:Math.random()*360}); } };
  (function loop(){ ctx.clearRect(0,0,W,H); parts=parts.filter(p=>p.a>0); for(const p of parts){ p.vy+=p.g; p.x+=p.vx; p.y+=p.vy; p.a-=0.01; ctx.globalAlpha=p.a; ctx.fillStyle=`hsl(${p.h},100%,60%)`; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill(); } requestAnimationFrame(loop); })();
  return { burst };
})();

// ========= Decks (expanded, safe) =========
const CARDS = {
  soft:[
    "Action: Fais un compliment au joueur de gauche.","Vérité: Quel est ton talent caché ?",
    "Action: Danse 5 secondes sur un rythme imaginaire.","Vérité: Ton appli la plus utilisée ?",
    "Action: Fais un check stylé avec {player}.","Vérité: Raconte ta meilleure honte à l’école.",
    "Action: Parle avec une voix grave pendant 10 sec.","Vérité: Ta boisson préférée en soirée ?",
    "Action: Mime ton emoji préféré.","Vérité: Le dernier film que tu as vu ?",
    "Action: Pose une question gentille à {player}.","Vérité: Quel est ton plus beau souvenir récent ?",
    "Action: Fais rire {player} en 8 sec.","Vérité: Quel est ton plat doudou ?",
    "Action: Imite un animateur TV.","Vérité: Une habitude dont tu es fier/fière ?",
    "Action: Sers une boisson à {player}.","Vérité: Quel est ton top 1 série du moment ?",
    "Action: Inventez un cri d’équipe avec {player}.","Vérité: Qui te connaît le mieux ici ?",
    "Action: Prends une photo selfie de groupe.","Vérité: Ton prochain voyage rêvé ?",
    "Action: Frappe dans tes mains à chaque syllabe de ton prénom.","Vérité: Un hobby que tu veux apprendre ?",
    "Action: Fais la statue 5 sec.","Vérité: Quel son te détend le plus ?"
  ],
  hot:[
    "Action: Envoie un emoji 🔥 au groupe (si ok).","Vérité: Ton plus gros crush de célébrité ?",
    "Action: Donne un surnom cool à {player}.","Vérité: Le message le plus gênant jamais envoyé ?",
    "Action: Regarde {player} 8 sec sans rire.","Vérité: As‑tu déjà ghosté quelqu’un ?",
    "Action: Montre ta meilleure pose de selfie.","Vérité: Quelle chanson te met en confiance ?",
    "Action: Parle en ASMR 10 sec.","Vérité: Un DM osé que tu as reçu ? (reste soft)",
    "Action: Complimente la tenue de {player}.","Vérité: Ton ‘green flag’ chez quelqu’un ?",
    "Action: Fais une démarche de modèle 6 sec.","Vérité: Ton pire râteau (en version light) ?",
    "Action: Décris une soirée idéale.","Vérité: Le plus grand risque romantique pris ?",
    "Action: Écris un petit mot mignon à {player}.","Vérité: Quel trait te rend irrésistible ?"
  ],
  spicy:[
    "Action: Imitation d’une star choisie par {player}.","Vérité: Un truc qui te fait rougir ?",
    "Action: Inventez une poignée secrète avec {player}.","Vérité: Une rumeur sur toi qui est fausse ?",
    "Action: Fais un toast pour l’équipe.","Vérité: Une appli que tu devrais moins utiliser ?",
    "Action: Pose dramatique 5 sec.","Vérité: Une manie en soirée ?",
    "Action: Rime sur ‘soirée’ en 10 sec.","Vérité: Ton super‑pouvoir social ?",
    "Action: Compliment ‘effet wahou’ à {player}.","Vérité: Un souvenir gênant récent ?",
    "Action: Fais deviner un mot par mime.","Vérité: Une habitude dont tu te moques de toi‑même ?",
    "Action: Partage un life‑hack de soirée.","Vérité: Une chose que tu veux oser cette année ?"
  ],
  ultra:[
    "Action: Fais une déclaration épique à {player}.","Vérité: La DM la plus culottée reçue (soft) ?",
    "Action: Décris ta ‘pose signature’ photo.","Vérité: Ta pire excuse pour ne pas sortir ?",
    "Action: Pose mannequin au ralenti 6 sec.","Vérité: Ton guilty‑pleasure musical ?",
    "Action: Fais rire {player} en 8 sec.","Vérité: Un secret inoffensif à partager ?",
    "Action: Défi: parle en rimes 10 sec.","Vérité: As‑tu déjà changé d’avis sur quelqu’un ?",
    "Action: Écris une punchline et lis‑la.","Vérité: Quel est ton kiff de soirée numéro 1 ?",
    "Action: Fais un mini‑discours ‘merci à tous’.","Vérité: Ton fail de soirée mémorable (soft)."
  ]
};

const WHO = [
  "…oublierait l’anniversaire d’un proche ?","…commencerait une danse au milieu du salon ?",
  "…deviendrait influenceur le plus vite ?","…organiserait la meilleure surprise‑party ?",
  "…pleurerait devant un dessin animé ?","…ferait une blague au mauvais moment ?",
  "…mangerait l’ananas sur pizza sans hésiter ?","…chanterait en karaoké sans paroles ?",
  "…apprendrait un instrument sur un coup de tête ?","…survivrait le plus longtemps sur une île déserte ?"
];

const QUIZ = [
  {q:"Combien de continents sur Terre ?", a:["5","6","7","8"], c:2},
  {q:"Quel est le symbole chimique de l’Or ?", a:["Au","Ag","Pt","Pb"], c:0},
  {q:"Vitesse de la lumière ~ ?", a:["3×10^8 m/s","3×10^6 m/s","3×10^5 km/s","300 km/s"], c:0},
  {q:"Capitale du Canada ?", a:["Toronto","Vancouver","Ottawa","Montréal"], c:2},
  {q:"Plus grand océan ?", a:["Atlantique","Pacifique","Indien","Arctique"], c:1}
];

// ========= Splash then init =========
window.addEventListener("load", () => {
  setTimeout(()=>{
    showPage("page-players");
    init();
  }, 2000);
});

function init(){
  bindUI();
  renderPlayers();
  initGamesGrid();
}

// ========= Bind UI =========
function bindUI(){
  // Theme buttons
  $("#btnTheme").onclick = cycleTheme;
  $("#btnTheme2").onclick = cycleTheme;
  function cycleTheme(){
    document.body.classList.remove(...THEMES);
    S.themeIndex=(S.themeIndex+1)%THEMES.length;
    document.body.classList.add(THEMES[S.themeIndex]);
    Sound.click();
  }

  // Navigation
  $("[data-back='players']").onclick = ()=> showPage("page-players");
  $("[data-back='modes']").onclick = ()=> showPage("page-modes");
  $("[data-back='games']").onclick = ()=> showPage("page-games");
  $("#btnHome").onclick = ()=> showPage("page-players");

  // Players
  $("#btnAddPlayer").onclick = addPlayer;
  $("#playerName").addEventListener("keydown", e=>{ if(e.key==="Enter") addPlayer(); });
  $("#btnClearPlayers").onclick = ()=>{ S.players=[]; S.scores={}; renderPlayers(); };
  $("#to-modes").onclick = ()=>{
    if(S.players.length<2){ alert("Ajoute au moins 2 joueurs"); return; }
    showPage("page-modes");
  };

  // Modes
  $$(".mode-card").forEach(b=> b.onclick=()=>{
    $$(".mode-card").forEach(x=>x.classList.remove("sel"));
    b.classList.add("sel");
    S.mode = b.dataset.mode;
    $("#to-games").disabled=false;
    Sound.click();
  });
  $("#to-games").onclick = ()=>{ showPage("page-games"); startShotTimer(); };

  // Games grid buttons will be bound in initGamesGrid

  // TD
  $("#tdCard").onclick = drawTruthDare;
  $("#btnNextTD").onclick = drawTruthDare;
  $("#btnRefuseTD").onclick = ()=>{ addScore(curPlayer(), -1); Confetti.burst(); nextTurn(); renderTurnHUD(); };

  // Purple
  $$(".rb-picker .pill").forEach(p=> p.onclick=()=>{
    S.selectedRB = p.dataset.rb;
    $$(".rb-picker .pill").forEach(x=>x.classList.remove("sel"));
    p.classList.add("sel");
    $("#btnDrawPurple").disabled=false;
    Sound.click();
  });
  $("#btnDrawPurple").onclick = drawPurple;

  // RPS
  $$(".rps").forEach(b=> b.onclick=()=> playRPS(b.dataset.move));

  // Bottle
  $("#btnSpin").onclick = spinBottle;

  // Who
  $("#btnNextWho").onclick = ()=>{
    const t = WHO[S.whoIndex++ % WHO.length];
    $("#whoText").textContent = curPlayer()+" "+t;
    addScore(curPlayer(),1);
    nextTurn();
  };

  // Quiz
  $("#btnNextQuiz").onclick = ()=> drawQuiz(true);

  // Results
  $("#btnEndGame").onclick = endGame;
  $("#btnRestart").onclick = ()=>{ S.scores={}; S.turn=0; showPage("page-players"); };
}

// ========= Players =========
function addPlayer(){
  const name=$("#playerName").value.trim();
  const emoji=$("#playerEmoji").value.trim()||"😀";
  if(!name) return;
  S.players.push(`${emoji} ${name}`);
  S.scores[name]=0;
  $("#playerName").value=""; $("#playerEmoji").value="";
  renderPlayers();
  Sound.click();
}
function renderPlayers(){
  const wrap=$("#playersList"); wrap.innerHTML="";
  S.players.forEach(p=>{
    const pill=document.createElement("div"); pill.className="pill";
    const nm=document.createElement("span"); nm.textContent=p;
    const x=document.createElement("span"); x.textContent="✖"; x.className="x";
    x.onclick=()=>{ S.players=S.players.filter(z=>z!==p); renderPlayers(); };
    pill.append(nm,x); wrap.append(pill);
  });
  renderTurnHUD();
}

// ========= HUD / Scores =========
function renderTurnHUD(){
  $("#turnHud").textContent = S.players.length? `Au tour de: ${curPlayer()}`:"";
  const list = S.players.map(p=>`${p.split(' ').slice(-1)}: ${S.scores[p]??0}`).join(" • ");
  $("#scoreHud").textContent=list;
}

// ========= Games Grid =========
function initGamesGrid(){
  const games=[
    {id:"td",name:"Action / Vérité",emoji:"🎴"},
    {id:"purple",name:"Purple",emoji:"🃏"},
    {id:"rps",name:"Pierre‑Feuille‑Ciseaux",emoji:"✊"},
    {id:"bottle",name:"Bouteille",emoji:"🍾"},
    {id:"who",name:"Qui pourrait…",emoji:"❓"},
    {id:"quiz",name:"Quiz d’équipe",emoji:"🧠"}
  ];
  const grid=$("#gamesGrid"); grid.innerHTML="";
  games.forEach(g=>{
    const b=document.createElement("button");
    b.className="game-card";
    b.innerHTML=`<div class="game-emoji">${g.emoji}</div><div>${g.name}</div>`;
    b.onclick=()=>{
      showPage("page-"+g.id);
      if(g.id==="purple") setupPurple();
      if(g.id==="quiz") drawQuiz(true);
      if(g.id==="td"){ $("#tdCard").classList.remove("flipped"); $("#tdText").textContent=""; }
      Sound.click();
    };
    grid.append(b);
  });
}

// ========= Truth/Dare =========
function drawTruthDare(){
  const deck = CARDS[S.mode||"soft"];
  if(!deck || deck.length===0) return;
  const txt = deck[Math.floor(Math.random()*deck.length)].replaceAll("{player}", randomPlayer());
  $("#tdText").textContent = `${curPlayer()} → ${txt}`;
  $("#tdCard").classList.add("flipped");
  Sound.flip();
  addScore(curPlayer(),1);
  Confetti.burst();
  nextTurn();
  renderTurnHUD();
}

// ========= Purple =========
function setupPurple(){
  const ranks=["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
  const suits=[{s:"♥",c:"red"},{s:"♦",c:"red"},{s:"♣",c:"black"},{s:"♠",c:"black"}];
  S.purpleDeck=[]; suits.forEach(su=>ranks.forEach(r=>S.purpleDeck.push({r, s:su.s, color:su.c})));
  shuffle(S.purpleDeck);
  $("#purpleDeck").textContent="Paquet mélangé";
  $("#purpleCard").classList.remove("flip");
  $("#purpleCardBack").textContent="";
}
function drawPurple(){
  if(!S.selectedRB){ alert("Choisis Rouge ou Noir"); return; }
  const card = S.purpleDeck.pop();
  if(!card){ setupPurple(); return drawPurple(); }
  $("#purpleCardBack").textContent = `${card.r} ${card.s}`;
  $("#purpleCardBack").style.color = card.color==="red" ? "#c1121f" : "#111";
  $("#purpleCard").classList.add("flip");
  Sound.flip();
  const ok = (S.selectedRB==="red" && card.color==="red") || (S.selectedRB==="black" && card.color==="black");
  if(ok){ addScore(curPlayer(),2); Confetti.burst(); Sound.win(); } else { addScore(curPlayer(),-1); Sound.lose(); }
  nextTurn();
  renderTurnHUD();
}

// ========= RPS =========
function playRPS(move){
  const moves=["rock","paper","scissors"];
  const ai=moves[Math.floor(Math.random()*3)];
  let res="Égalité";
  if(move==="rock"&&ai==="scissors"||move==="paper"&&ai==="rock"||move==="scissors"&&ai==="paper"){ res="Tu gagnes"; addScore(curPlayer(),1); Sound.win(); Confetti.burst(); }
  else if(move!==ai){ res="Tu perds"; addScore(curPlayer(),-1); Sound.lose(); }
  $("#rpsResult").textContent = `${curPlayer()} → ${sym(move)} vs ${sym(ai)} → ${res}`;
  nextTurn();
  renderTurnHUD();
}
const sym = m=> m==="rock"?"✊":m==="paper"?"✋":"✌️";

// ========= Bottle =========
function spinBottle(){
  const rot=360*5 + Math.floor(Math.random()*360);
  $("#bottle").style.transform = `rotate(${rot}deg)`;
  setTimeout(()=>{ addScore(curPlayer(),1); Confetti.burst(); nextTurn(); renderTurnHUD(); },1100);
}

// ========= Who =========
// handled in bindUI()

// ========= Quiz =========
function drawQuiz(first=false){
  if(first) S.quizIndex=0;
  const obj=QUIZ[S.quizIndex++ % QUIZ.length];
  $("#quizQ").textContent=obj.q;
  const wrap=$("#quizChoices"); wrap.innerHTML="";
  obj.a.forEach((t,i)=>{
    const b=document.createElement("button");
    b.textContent=t;
    b.onclick=()=>{
      if(i===obj.c){ addScore(curPlayer(),2); Confetti.burst(); Sound.win(); }
      else { addScore(curPlayer(),-1); Sound.lose(); }
      nextTurn(); renderTurnHUD();
    };
    wrap.append(b);
  });
}

// ========= Shot Timer (shorter: 25–45s) =========
function startShotTimer(){
  stopShotTimer();
  const hud=$("#shotTimerHud");
  const tick=()=>{
    const next= 25000 + Math.floor(Math.random()*20000); // 25-45s
    S.shotETA = Date.now()+next;
    hud.classList.remove("hidden");
    hud.textContent="⏱️ Shot Time bientôt…";
    S.shotTimer = setTimeout(()=>{
      hud.textContent="🍻 SHOT TIME ! Tout le monde boit !";
      Sound.timer(); Confetti.burst();
      setTimeout(()=>{ hud.classList.add("hidden"); }, 2500);
      // relance automatiquement
      tick();
    }, next);
  };
  tick();
}
function stopShotTimer(){
  const hud=$("#shotTimerHud");
  if(S.shotTimer){ clearTimeout(S.shotTimer); S.shotTimer=null; hud.classList.add("hidden"); }
}

// ========= Scores =========
function addScore(player,delta){
  const key = player;
  S.scores[key] = (S.scores[key]||0)+delta;
}

// ========= End Game / Leaderboard =========
function endGame(){
  stopShotTimer();
  const entries = Object.entries(S.scores).map(([k,v])=>({name:k,score:v})).sort((a,b)=>b.score-a.score);
  const wrap=$("#resultsBoard"); wrap.innerHTML="";
  if(entries.length===0){ wrap.innerHTML="<div class='row'><span>Aucun score</span><span>0</span></div>"; }
  entries.forEach((e,i)=>{
    const row=document.createElement("div"); row.className="row";
    const crown = i===0 ? " 👑" : "";
    row.innerHTML = `<span>${i+1}. ${e.name}${crown}</span><span>${e.score}</span>`;
    wrap.append(row);
  });
  showPage("page-results");
  Confetti.burst(200);
}

// ========= Random helper =========
function randomPlayer(){
  if(!S.players.length) return "un joueur";
  return S.players[Math.floor(Math.random()*S.players.length)];
}

// ========= PWA =========
if('serviceWorker' in navigator){
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('./sw.js').catch(()=>{});
  });
}
