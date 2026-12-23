// WALK DJ 作曲エンジン v6（ジャンル・楽器・音階・リズムの幅を広げた版）
// 流れ: chooseStyle（散歩→ジャンル） → compose（譜面を作る） → refine（整える） → render（音にする） → master（仕上げ）
window.ENG = (() => {
const MODES = { ionian: [0,2,4,5,7,9,11], lydian: [0,2,4,6,7,9,11], mixolydian: [0,2,4,5,7,9,10], dorian: [0,2,3,5,7,9,10], aeolian: [0,2,3,5,7,8,10] };
const MODE_JA={ionian:'メジャー',lydian:'リディアン',mixolydian:'ミクソリディアン',dorian:'ドリアン',aeolian:'マイナー'};
const MAJISH=m=>m==='ionian'||m==='lydian'||m==='mixolydian';
// リディアンとミクソリディアンは、減三和音になる度数を避けた専用の進行を使う
const MODEPROG={lydian:[[0,1,0,1],[0,1,5,4],[0,4,1,0],[0,2,1,0],[5,1,0,0],[0,1,6,0]],mixolydian:[[0,6,3,0],[0,3,6,3],[0,5,6,3],[0,0,6,3],[3,6,0,0],[0,4,3,6]]};
const MODECAD={ionian:[3,4],lydian:[1,4],mixolydian:[3,6],dorian:[3,6],aeolian:[5,6]};
const NAMES = ['C','C#','D','E♭','E','F','F#','G','A♭','A','B♭','B'];
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash(o){let h=2166136261;for(const c of JSON.stringify(o)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
const pick=(r,a)=>a[Math.floor(r()*a.length)];

const INST_JA = {marimba:'マリンバ',musicbox:'オルゴール',accordion:'アコーディオン',trumpet:'ミュートトランペット',organ:'オルガン',eguitar:'エレキギター',koto:'琴',shakuhachi:'尺八',steel:'スチールドラム',clarinet:'クラリネット',harp:'ハープ',banjo:'バンジョー',synbass:'シンセベース',piano:'ピアノ',epiano:'エレピ',ebass:'エレキベース',dbass:'ウッドベース',vibes:'ビブラフォン',kalimba:'カリンバ',pad:'パッド',flute:'フルート',strings:'ストリングス',guitar:'ギター'};
const RANGE = {marimba:[52,81],musicbox:[64,91],accordion:[55,82],trumpet:[58,80],steel:[57,84],clarinet:[55,82],shakuhachi:[60,84],harp:[55,88],piano:[58,86],epiano:[57,82],vibes:[55,79],kalimba:[52,74],flute:[64,91],strings:[57,84]};

function tod(h){
  if(h>=5&&h<=10)return{label:'朝',mode:'ionian',root:62,sky:['#fbe7a6','#f0c15a'],night:false};
  if(h>=11&&h<=16)return{label:'昼',mode:'ionian',root:65,sky:['#cfe6f2','#8fc3dc'],night:false};
  if(h>=17&&h<=20)return{label:'夕方',mode:'dorian',root:57,sky:['#f6b98a','#d9744a'],night:false};
  return{label:'夜',mode:'aeolian',root:64,sky:['#2b3a5c','#141b2e'],night:true};
}

// ===== ジャンル（設計書5章：進み方 × 曲がり具合。アンビエントは止まっている時間が3割以上） =====
// 進行は度数（0が主和音）。4小節×6種類ずつ。
const PROG_MAJ_POP=[[0,4,5,3],[0,5,3,4],[5,3,0,4],[0,3,5,4],[3,4,2,5],[0,2,3,4]];
const PROG_MIN_POP=[[0,5,2,6],[0,3,6,2],[5,6,0,0],[0,6,5,6],[3,6,2,5],[0,2,5,6]];
const STYLES = {
  lofi:     {ja:'ローファイ',      swing:.6,  chord:'epiano', bass:'ebass', bassStyle:'lofi',     lead:'vibes',   voice:'7th',  wet:.2,  tone:4800, vinyl:true, half:true,
             prog:{maj:[[1,4,0,5],[3,2,1,0],[5,1,4,0],[0,5,1,4],[3,4,2,5],[0,3,1,4]],min:[[0,3,6,2],[3,6,0,5],[0,5,3,4],[0,3,4,0],[5,3,0,6],[3,6,2,5]]}},
  jazz:     {ja:'ジャズ',          swing:.64, chord:'epiano', bass:'dbass', bassStyle:'walking',  lead:'vibes',   voice:'7th',  wet:.2,
             prog:{maj:[[1,4,0,0],[5,1,4,0],[2,5,1,4],[0,5,1,4],[3,6,2,5],[0,3,1,4]],min:[[1,4,0,0],[0,3,1,4],[5,1,4,0],[0,5,3,4],[3,6,2,5],[0,6,1,4]]}},
  house:    {ja:'ハウス',          swing:.5,  chord:'piano',  bass:'ebass', bassStyle:'offbeat',  lead:'piano',   voice:'triad',wet:.15, pad:true, duck:true,
             prog:{maj:PROG_MAJ_POP,min:PROG_MIN_POP}},
  acoustic: {ja:'アコースティック', swing:.5,  chord:'guitar', bass:'dbass', bassStyle:'rootfifth',lead:'flute',   voice:'triad',wet:.16,
             prog:{maj:PROG_MAJ_POP,min:PROG_MIN_POP}},
  ambient:  {ja:'アンビエント',    swing:.5,  chord:'pad',    bass:null,    bassStyle:null,       lead:'kalimba', voice:'add9', wet:.45, ostinato:true, half:true,
             prog:{maj:[[0,3,0,3],[0,5,3,0],[3,0,4,0],[0,2,3,0],[5,3,0,0],[0,4,3,0]],min:[[0,5,0,3],[0,3,0,6],[0,6,5,0],[0,2,5,0],[5,0,3,0],[0,6,3,0]]}}
};
// 境目（私の仮の値。あなたの実際の散歩：曲がり3.1回/km、立ち止まり0.11回/10分、むら27%）
const TH={stopRate:.4,vary:40,bend:4,stopPct:30};
function chooseStyle(s,shape){
  const why=[];
  const stopRate=s.stopRate??0,stopPct=s.stopPct??0,bend=s.bend??0;
  if(stopPct>=TH.stopPct){why.push('止まっていた時間が長い（'+stopPct+'%）');return{key:'ambient',reasons:why,axes:{stopRate,bend,stopPct}}}
  const stoppy=stopRate>=TH.stopRate||s.vary>=TH.vary,curvy=bend>=TH.bend;
  why.push(stoppy?(stopRate>=TH.stopRate?'よく立ち止まった（10分に'+stopRate+'回）':'ペースのむらが大きい（'+s.vary+'%）'):'あまり止まらずに歩いた（10分に'+stopRate+'回、むら'+s.vary+'%）');
  why.push(curvy?'道がくねくねしていた（1kmに'+bend+'回曲がった）':'道がまっすぐだった（1kmに'+bend+'回曲がった）');
  const key=stoppy?(curvy?'jazz':'lofi'):(curvy?'acoustic':'house');
  return{key,reasons:why,axes:{stopRate,bend,stopPct}};
}

const mf=m=>440*2**((m-69)/12);
function sn(root,mode,deg){const m=MODES[mode];return root+12*Math.floor(deg/7)+m[((deg%7)+7)%7]}
function snapDeg(d,cd,tones){let best=d,bd=99;for(let k=-2;k<=2;k++)for(const t of tones){const c=cd+t+7*k;const dd=Math.abs(c-d);if(dd<bd||(dd===bd&&c<best)){bd=dd;best=c}}return best}

// ===== メロディの動機（設計書6章：2小節、8分音符単位。[始まり, 長さ, 度数]） =====
// 度数は「その場面の基準の音」からの差。拍の頭は後で和音の音に合わせる。
const MOTIFS=[
  [[0,2,0],[2,1,1],[3,1,2],[4,2,4],[6,2,2],[8,6,1]],          // 上って山を作り、戻る
  [[0,3,4],[3,1,3],[4,2,2],[6,2,1],[8,2,2],[10,2,0],[12,4,-1]], // 高い所から下りる
  [[1,1,0],[2,2,2],[4,2,1],[6,1,2],[7,1,3],[8,4,4],[12,4,2]],   // 裏拍から入って上る
  [[0,2,2],[2,2,1],[4,4,2],[8,1,4],[9,1,3],[10,2,2],[12,4,1]],  // 隣の音を行き来する
  [[0,4,0],[4,2,2],[6,2,4],[8,8,3]],                            // ゆったり上る
  [[0,1,4],[1,1,3],[2,2,2],[4,1,3],[5,1,2],[6,2,1],[8,2,2],[10,2,1],[12,4,0]], // 細かく下りる
  [[0,2,4],[2,2,4],[4,2,5],[6,2,4],[8,4,2],[12,4,3]],           // 同じ音から少し跳ねる
  [[2,2,1],[4,2,2],[6,1,3],[7,1,2],[8,2,1],[10,2,0],[12,4,1]],  // 休んでから動く
  [[0,1,0],[1,1,1],[2,1,2],[3,1,4],[4,4,2],[8,2,1],[10,2,2],[12,4,0]], // 駆け上がる
  [[0,3,2],[3,3,4],[6,2,2],[8,3,1],[11,1,2],[12,4,0]],          // 3+3+2 の区切り
  [[0,2,4],[4,2,2],[8,2,4],[10,2,5],[12,4,4]],                  // 休みを挟んだ呼びかけ
  [[0,2,0],[2,2,4],[4,2,2],[6,2,5],[8,4,4],[12,4,2]],           // 跳んでは戻る
  [[1,1,2],[2,1,1],[3,1,2],[4,4,4],[9,1,2],[10,1,1],[11,1,2],[12,4,0]], // 裏から同じ型を2回
  [[0,6,4],[6,2,2],[8,6,1],[14,2,2]]                            // 長い音で歌う
];
// 答え（2小節）。最後の音は「半分の終わり」なら度数1か4、「完全な終わり」なら0に合わせる
const ANSWERS=[
  [[0,2,2],[2,2,1],[4,4,1],[8,8,'E']],
  [[0,1,3],[1,1,2],[2,2,1],[4,4,2],[8,8,'E']],
  [[0,4,1],[4,2,2],[6,2,1],[8,8,'E']],
  [[0,2,3],[2,2,2],[4,2,1],[6,2,2],[8,8,'E']],
  [[0,2,4],[2,2,2],[4,2,1],[6,2,-1],[8,8,'E']],
  [[2,2,1],[4,2,2],[6,2,1],[8,8,'E']],
  [[0,3,2],[3,3,1],[6,2,2],[8,8,'E']]
];

// ===== 1. 譜面を作る =====
// ===== 細分化（v5）：曲調・ジャンルの中の型・楽器 =====
// 曲調：時間帯を6つに分ける（調の種類、和音の色、音のこもり具合、残響）
function moodOf(h){
  if(h>=4&&h<=6)  return{key:'dawn',   ja:'澄んだ',     band:'早朝',mode:'lydian', color:'add9',tone:6500,wet:.08,group:'day'};
  if(h>=7&&h<=10) return{key:'morning',ja:'明るい',     band:'朝',  mode:'ionian', color:null,  tone:null,wet:0,  group:'day'};
  if(h>=11&&h<=15)return{key:'noon',   ja:'軽やか',     band:'昼',  mode:'mixolydian', color:'triad',tone:null,wet:-.03,group:'day'};
  if(h>=16&&h<=18)return{key:'evening',ja:'少し陰った', band:'夕方',mode:'dorian', color:null,  tone:5200,wet:.03,group:'eve'};
  if(h>=19&&h<=22)return{key:'night',  ja:'しっとり',   band:'夜',  mode:'aeolian',color:'7th', tone:4200,wet:.06,group:'night'};
  return               {key:'late',   ja:'静かで深い', band:'深夜',mode:'aeolian',color:'7th', tone:3200,wet:.12,group:'night'};
}
// ジャンルの中の型：歩く速さ（歩/分）で3つ。p は刻み・ベース・ドラムの型の名前
const SUBS={
  house:{ret:[{p:'deep',   ja:'ディープハウス',  feel:'ゆったり',swing:.55,bassStyle:'deep',  pad:true},
            {p:'house',  ja:'ハウス',          feel:'まっすぐ',swing:.5, bassStyle:'offbeat'},
            {p:'garage', ja:'ガラージ',        feel:'はずむ',  swing:.6, bassStyle:'garage'}],one:[
    {p:'funk',   ja:'ファンク',    feel:'16分のはねるノリ',swing:.5,bassStyle:'funk',chord:'eguitar',voice:'7th',modeMap:{ionian:'mixolydian',lydian:'mixolydian',aeolian:'dorian'},prog:{maj:[[0,0,0,0],[0,0,3,0],[0,6,0,3],[0,0,6,3],[0,3,0,6],[0,0,3,3]],min:[[0,0,0,0],[0,0,3,0],[0,3,0,3],[0,0,6,0],[0,6,3,0],[0,0,3,3]]}},
    {p:'disco',  ja:'ディスコ',    feel:'まっすぐ',swing:.5,bassStyle:'octave',chord:'eguitar',pad:true,harm:true},
    {p:'synthpop',ja:'シンセポップ',feel:'まっすぐ',swing:.5,bassStyle:'eighths',chord:'epiano',bass:'synbass',ostinato:true,ostInst:'marimba',harm:true}]},
  acoustic:{ret:[{p:'folk',   ja:'フォーク',        feel:'半分のノリ',swing:.5,bassStyle:'rootfifth',arp:true,half:true},
            {p:'acpop',  ja:'アコースティック',feel:'まっすぐ',swing:.5, bassStyle:'rootfifth',arp:true},
            {p:'country',ja:'カントリー',      feel:'はずむ',  swing:.56,bassStyle:'country'}],one:[
    {p:'reggae', ja:'レゲエ',      feel:'半分のノリ',swing:.5,bassStyle:'reggae',chord:'organ',bass:'ebass',half:true},
    {p:'celtic', ja:'ケルト',      feel:'3連のノリ',swing:.667,bassStyle:'jig',chord:'harp',harm:true,trip:true},
    {p:'bluegrass',ja:'ブルーグラス',feel:'はずむ',swing:.5,bassStyle:'country',chord:'banjo',arp16:true,pent:'penta',harm:true}]},
  lofi:{ret:[{p:'chill',  ja:'チルホップ',      feel:'半分のノリ',swing:.6,bassStyle:'lofi',half:true},
            {p:'lofi',   ja:'ローファイ',      feel:'半分のノリ',swing:.62,bassStyle:'lofi',half:true},
            {p:'boombap',ja:'ブームバップ',    feel:'はずむ',  swing:.58,bassStyle:'boombap'}],one:[
    {p:'rnb',    ja:'R&B',         feel:'ゆったり',swing:.56,bassStyle:'rnb',chord:'epiano',voice:'7th'},
    {p:'citypop',ja:'シティポップ',feel:'16分のはねるノリ',swing:.5,bassStyle:'citypop',chord:'epiano',voice:'7th',harm:true},
    {p:'ska',    ja:'スカ',        feel:'はずむ',swing:.5,bassStyle:'walking',chord:'eguitar',voice:'triad'}]},
  jazz:{ret:[{p:'ballad', ja:'ジャズバラード',  feel:'ゆったり',swing:.66,bassStyle:'ballad'},
            {p:'swing',  ja:'スウィング',      feel:'スウィング',swing:.64,bassStyle:'walking'},
            {p:'bossa',  ja:'ボサノバ',        feel:'まっすぐ',swing:.5, bassStyle:'bossa',chord:'guitar',voice:'7th'}],one:[
    {p:'blues',  ja:'ブルース',    feel:'3連のノリ',swing:.667,bassStyle:'shuffle',chord:'piano',voice:'7th',pent:'penta',trip:true,modeMap:{ionian:'mixolydian',lydian:'mixolydian',aeolian:'dorian'},prog:{maj:[[0,3,0,0],[3,3,0,0],[0,0,3,3],[0,3,0,4],[4,3,0,0],[0,0,0,3]],min:[[0,3,0,0],[3,3,0,0],[0,0,3,3],[0,3,0,4],[4,3,0,0],[0,0,0,3]]}},
    {p:'latin',  ja:'ラテン',      feel:'まっすぐ',swing:.5,bassStyle:'tumbao',chord:'piano',voice:'triad'},
    {p:'samba',  ja:'サンバ',      feel:'はずむ',swing:.5,bassStyle:'samba',chord:'guitar',voice:'7th',harm:true}]},
  ambient:{ret:[{p:'drone',  ja:'ドローン',        feel:'ゆったり',swing:.5, ostinato:false},
            {p:'ambient',ja:'アンビエント',    feel:'ゆったり',swing:.5},
            {p:'ambient',ja:'アンビエント',    feel:'ゆったり',swing:.5}],one:[
    {p:'wafu',   ja:'和風',        feel:'ゆったり',swing:.5,chord:'koto',lead:'shakuhachi',pent:'yona',ostinato:false},
    {p:'minimal',ja:'ミニマル',    feel:'ゆったり',swing:.5,ostinato:true,ostInst:'marimba',ostBusy:true},
    {p:'minimal',ja:'ミニマル',    feel:'ゆったり',swing:.5,ostinato:true,ostInst:'marimba',ostBusy:true}]}
};
// メロディの楽器：季節（散歩した月）で変える
const SEASON=m=>m>=2&&m<=4?{key:'spring',ja:'春'}:m>=5&&m<=7?{key:'summer',ja:'夏'}:m>=8&&m<=10?{key:'autumn',ja:'秋'}:{key:'winter',ja:'冬'};
const LEADS={house:{spring:'marimba',summer:'steel',autumn:'vibes',winter:'piano'},acoustic:{spring:'flute',summer:'marimba',autumn:'accordion',winter:'clarinet'},
  lofi:{spring:'kalimba',summer:'flute',autumn:'vibes',winter:'musicbox'},jazz:{spring:'clarinet',summer:'flute',autumn:'vibes',winter:'trumpet'},
  ambient:{spring:'harp',summer:'kalimba',autumn:'vibes',winter:'musicbox'}};
const BANDS=[{max:103,ja:'ゆっくりめ'},{max:115,ja:'ふつう'},{max:999,ja:'速め'}];
// 楽器の組み合わせ：時間帯（昼・夕方・夜）で3つ
const INSTSETS={
  house:   {day:{chord:'piano', bass:'ebass',lead:'piano'},  eve:{chord:'epiano',bass:'ebass',lead:'vibes'},  night:{chord:'strings',bass:'ebass',lead:'piano'}},
  acoustic:{day:{chord:'guitar',bass:'dbass',lead:'flute'},  eve:{chord:'guitar',bass:'dbass',lead:'vibes'},  night:{chord:'piano', bass:'dbass',lead:'strings'}},
  lofi:    {day:{chord:'piano', bass:'ebass',lead:'kalimba'},eve:{chord:'epiano',bass:'ebass',lead:'vibes'},  night:{chord:'epiano',bass:'ebass',lead:'flute'}},
  jazz:    {day:{chord:'piano', bass:'dbass',lead:'flute'},  eve:{chord:'epiano',bass:'dbass',lead:'vibes'},  night:{chord:'guitar',bass:'dbass',lead:'vibes'}},
  ambient: {day:{chord:'pad',   bass:null,   lead:'kalimba',ostInst:'piano'},eve:{chord:'strings',bass:null,lead:'vibes',ostInst:'piano'},night:{chord:'pad',bass:null,lead:'piano',ostInst:'kalimba'}}
};

function compose(w){
  const st=fillStats(w),t=tod(st.hour),sty=chooseStyle(st,w.shape),G=STYLES[sty.key];
  // 細分化：曲調（時間帯6つ）× ジャンルの中の型（速さ3つ）× 楽器（時間帯3つ）
  const mood=moodOf(st.hour),band=st.cad<=BANDS[0].max?0:st.cad<=BANDS[1].max?1:2;
  const oneway=w.shape==='oneway',season=SEASON(new Date(w.startISO).getMonth());
  const sub=SUBS[sty.key][oneway?'one':'ret'][band],iset=INSTSETS[sty.key][mood.group];
  const S=Object.assign({},G,iset,{lead:LEADS[sty.key][season.key]},sub);
  S.half=!!sub.half;S.arp=!!sub.arp;
  S.voice=sub.voice||(G.voice==='triad'&&mood.color?mood.color:G.voice);
  const tones=[G.tone,mood.tone].filter(Boolean);S.tone=tones.length?Math.min(...tones):null;
  S.wet=Math.max(.08,G.wet+mood.wet);
  const P=sub.p;
  const bpm=st.cad,beatSec=60/bpm,barSec=4*beatSec;
  // 曲の長さ（設計書4章）：60秒＋散歩の分数×1.5秒、最長3分。8小節単位
  const target=Math.min(180,60+st.min*1.5);
  const bars=Math.max(16,Math.round(target/barSec/8)*8),n=bars/4;
  const seed=hash([w.startISO,w.distM,w.route&&w.route.length,'v6']);const r=rng(seed);
  const mode=(sub.modeMap&&sub.modeMap[mood.mode])||mood.mode,maj=MAJISH(mode);
  // 主音の高さ：歩いた方角（出発点から一番遠い所の向き）で12通り（私の判断）
  const dir=walkDir(w);const root=57+(Math.floor(((dir+15)%360)/30)*7)%12;
  const plist=sub.prog?sub.prog[maj?'maj':'min']:(MODEPROG[mode]||G.prog[maj?'maj':'min']);const pi=Math.floor(r()*plist.length);
  const progA=plist[pi],progB=plist[(pi+1+Math.floor(r()*(plist.length-1)))%plist.length];
  const progA2=[progA[0],progA[1],...plist[(pi+3)%plist.length].slice(2)];
  const cad=MODECAD[mode];
  const lead=S.lead,mA=Math.floor(r()*MOTIFS.length),mB=(mA+1+Math.floor(r()*(MOTIFS.length-1)))%MOTIFS.length;
  const ansA=Math.floor(r()*ANSWERS.length),ansB=(ansA+2)%ANSWERS.length;
  const grooveBase=Math.floor(r()*2);
  const report=[];
  report.push('曲調：'+mood.band+'の散歩なので「'+mood.ja+'」（'+MODE_JA[mode]+'、和音は'+({triad:'3つの音',  '7th':'7の和音',add9:'9度を足した和音'})[S.voice]+'）。主音は歩いた方角（'+dirName(dir)+'）から選んだ');
  report.push('ジャンルの中の型：歩く速さが'+BANDS[band].ja+'（'+st.cad+'歩/分）で、'+(oneway?'片道のコース':'戻ってくるコース')+'なので「'+sub.ja+'」。ノリは'+sub.feel);
  report.push('楽器：伴奏は'+mood.band+'、メロディは'+season.ja+'の散歩に合わせて、'+[S.chord,S.bass,S.lead,S.ostinato?(S.ostInst||'piano'):null].filter(Boolean).map(x=>INST_JA[x]).join('、'));
  report.push('和音の進行：'+Object.keys(STYLES).length+'ジャンルそれぞれ6種類から、この散歩用に主題とサビで別々のものを選んだ');
  report.push('メロディ：14種類の動機から主題とサビ用を選び、場面ごとに散歩のできごとで変化をつけた');

  // --- 散歩の区間 → 場面 ---
  const D=w.series,M=D.spd.length;
  const mv=D.spd.filter((v,i)=>D.stp[i]<20&&v>0),mean=mv.reduce((a,b)=>a+b,0)/Math.max(1,mv.length);
  const ev=D.ele.filter(v=>v!=null),eMin=Math.min(...ev),eMax=Math.max(...ev);
  const stopMin=(w.stopAt||[]).map(s=>Math.floor(s/60));
  const secs=[];
  for(let i=0;i<n;i++){
    const a=Math.floor(i*M/n),b=Math.max(a+1,Math.floor((i+1)*M/n));
    let ds=0,dc=0,es=0,ec=0,x=0,dd=0;
    for(let m=a;m<b&&m<M;m++){if(D.stp[m]<20){ds+=D.spd[m];dc++}if(D.ele[m]!=null){es+=D.ele[m];ec++}x+=D.ew[m];dd+=D.spd[m]}
    const pace=dc&&mean?ds/dc/mean-1:0;
    const elev=ec&&ev.length&&eMax>eMin?((es/ec-eMin)/(eMax-eMin)*2-1)*(st.hill/100):0;
    const pan=dd>0?Math.max(-.5,Math.min(.5,x/dd*.5)):0;
    let type=pace>.06?'fast':pace<-.06?'slow':'mid';
    if(stopMin.some(m=>m>=a&&m<b))type='break';
    if(i===0)type='intro';else if(i===n-1)type='outro';
    secs.push({type,elev,pan,m0:a,m1:b,chorus:false,fill:false,drop:false});
  }

  // --- 整える①：場面の流れ ---
  let blips=0;
  for(let i=1;i<n-1;i++){const p=secs[i-1].type,q=secs[i+1].type,c=secs[i].type;
    if(c!=='break'&&p===q&&c!==p&&p!=='intro'&&p!=='outro'&&p!=='break'){secs[i].type=p;blips++}}
  if(blips)report.push('1区間だけの短い変化を'+blips+'か所ならして、場面が細かく揺れないようにした');
  let dbl=0;for(let i=1;i<n-1;i++)if(secs[i].type==='break'&&secs[i-1].type==='break'){secs[i].type='slow';dbl++}
  if(dbl)report.push('続いた立ち止まりを'+dbl+'か所「ゆっくり」にまとめた');
  if(n>=5&&secs[1].type==='break'){secs[1].type='slow';report.push('歩きはじめ直後の立ち止まりは、曲の頭が途切れないよう「ゆっくり」にした')}
  const from=Math.max(2,Math.ceil(n*.35));let best=null;
  for(let i=from;i<n-1;){if(secs[i].type==='fast'){let j=i;while(j<n-1&&secs[j].type==='fast')j++;if(!best||j-i>best[1]-best[0])best=[i,j];i=j}else i++}
  if(best&&best[1]-best[0]>2)best[1]=best[0]+2;
  if(!best){const c=Math.min(n-2,Math.max(1,Math.round(n*.66)));for(let k=0;k<n;k++){const i=c+(k%2?-1:1)*Math.ceil(k/2);if(i>0&&i<n-1&&secs[i].type!=='break'){best=[i,Math.min(n-1,i+2)];break}}}
  if(best){for(let i=best[0];i<best[1];i++)if(secs[i].type!=='break'&&secs[i].type!=='outro')secs[i].chorus=true;report.push('サビ：散歩の'+secs[best[0]].m0+'〜'+secs[best[1]-1].m1+'分（'+(secs[best[0]].type==='fast'?'いちばん長く速歩きした所':'曲の後半')+'）')}
  const lv=s=>s.type==='intro'||s.type==='outro'?0:s.chorus?2:{fast:2,mid:1,slow:0,break:0}[s.type];
  secs.forEach(s=>s.lvl=lv(s));
  let fills=0,drops=0;
  for(let i=0;i<n-1;i++){const a=secs[i],b=secs[i+1];
    if(b.type==='break'&&a.type!=='intro'){a.drop=true;drops++}
    else if(b.lvl>a.lvl||b.chorus&&!a.chorus||a.type==='break'||a.type==='intro'){a.fill=true;fills++}}
  report.push('場面の変わり目に、フィル（つなぎのドラム）を'+fills+'か所、立ち止まり前の音の引きを'+drops+'か所入れた');

  // --- 和音（小節ごと）：主題は2種類を交互、サビは別の進行 ---
  const chords=[];let verseN=0;
  secs.forEach((s,i)=>{let p;if(s.chorus)p=progB;else if(s.type==='outro')p=[0,cad[0],cad[1],0];else if(s.type==='break')p=[progA[0],progA[0],progA[1],progA[1]];else{p=verseN%2?progA2:progA;verseN++}for(let b=0;b<4;b++)chords.push(p[b])});
  report.push('最後は '+['I','II','III','IV','V','VI','VII'][cad[0]]+'→'+['I','II','III','IV','V','VI','VII'][cad[1]]+'→I の終止で、主音で終わるようにした');

  const ev2=[];
  const E=(si,part,t,dur,m,v)=>ev2.push({si,part,t,dur,m,v});
  const TONES={triad:[0,2,4],'7th':[0,2,4,6],add9:[0,2,4,8]};
  const vt=TONES[S.voice];
  let prevV=null;
  const voice=deg=>{const pcs=vt.map(x=>sn(root,mode,deg+x)%12);const lo=S.chord==='guitar'?48:52,hi=S.chord==='guitar'?71:75;
    const opts=pcs.map(pc=>{const o=[];for(let m=lo;m<=hi;m++)if(m%12===pc)o.push(m);return o});
    let bestV=null,bc=1e9;const rec=(k,acc)=>{if(k===opts.length){const s=[...acc].sort((a,b)=>a-b);if(s[s.length-1]-s[0]>14)return;
      const c=prevV?s.reduce((a,v,i)=>a+Math.abs(v-(prevV[i]??prevV[prevV.length-1])),0):Math.abs(s[0]-60)*2;if(c<bc){bc=c;bestV=s}return}for(const m of opts[k])rec(k+1,[...acc,m])};
    rec(0,[]);prevV=bestV;return bestV};
  const swingT=b=>{const f=b%1;return Math.abs(f-.5)<1e-6?b+(S.swing-.5):b};

  let snapped=0,leaps=0,octs=0,reps=0;const varUsed=new Set();
  const [lo,hi]=RANGE[lead]||[57,84];
  let base0=0;{const mid=(lo+hi)/2-2;let bd=99;for(let d=-7;d<=21;d++){const v=Math.abs(sn(root,mode,d)-mid);if(v<bd){bd=v;base0=d}}}
  let prevMel=null;
  const lastVerse=(()=>{for(let i=n-2;i>0;i--)if(!secs[i].chorus&&secs[i].type!=='break')return i;return -1})();
  secs.forEach((s,si)=>{
    const gv=(grooveBase+si)%2; // 4小節ごとにグルーヴを変える
    for(let b=0;b<4;b++){
      const bar=si*4+b,deg=chords[bar],nextDeg=chords[bar+1]??0,tb=b*4;
      const V=voice(deg);
      const rootB=(()=>{let m=sn(root-24,mode,deg);while(m<28)m+=12;while(m>50)m-=12;return m})();
      const nextB=(()=>{let m=sn(root-24,mode,nextDeg);while(m<28)m+=12;while(m>50)m-=12;return m})();
      const fifthB=rootB+7<=55?rootB+7:rootB-5;
      for(const [q,len,vel] of compPattern(P,s,b,gv))
        V.forEach((m,k)=>E(si,'chord',tb+swingT(q)+(S.chord==='guitar'||S.chord==='koto'||S.chord==='harp'?k*.04:0),len,m,vel));
      if(S.arp&&s.lvl>0&&s.type!=='break'){const arp=gv?[V[0],V[2],V[1],V[2],V[0]+12>74?V[2]:V[0]+12,V[2],V[1],V[2]]:[V[0],V[1],V[2],V[1],V[0]+12>74?V[2]:V[0]+12,V[1],V[2],V[1]];arp.forEach((m,k)=>{if(s.lvl===1&&k%2)return;E(si,'chord',tb+k*.5,s.lvl===1?1.2:.7,m,.42)})}
      if(S.arp16&&s.lvl>0&&s.type!=='break'){const rl=[V[0],V[1],V[2],V[0]+12>79?V[1]:V[0]+12,V[1],V[2],V[0],V[2]];const st=s.lvl===1?.5:.25;for(let k=0;k*st<4;k++)E(si,'chord',tb+k*st,st*1.4,rl[(k+(gv?2:0))%8],k%4===0?.42:.32)}
      if(S.pad&&s.lvl===2)E(si,'pad',tb,4,null,{notes:V.map(m=>m),vel:.35});
      if(sty.key==='ambient')E(si,'pad',tb,4,null,{notes:V.map(m=>m),vel:.25});
      if(S.ostinato&&(s.lvl>0||S.ostBusy)&&s.type!=='break'){const o=[V[0],V[1],V[2],V[1]+12>86?V[1]:V[1]+12];const step=S.ostBusy?.5:s.lvl===1?1:.5;for(let k=0;k*step<4;k++){if(S.ostBusy?(gv?k%8===5:k%8===3):(gv&&k%3===2))continue;E(si,'ost',tb+k*step,step*1.6,o[k%4]+(V[0]<60?12:0),.22+.08*s.lvl)}}
      if(S.bass&&s.type!=='break'&&!(s.type==='intro'&&b<2)){
        for(const [q,len,which,vel] of bassPattern(S.bassStyle,s.lvl,s.type==='outro'&&b===3,gv)){
          let m=which==='r'?rootB:which==='o'?(rootB+12<=55?rootB+12:rootB):which==='f'?fifthB:which==='a'?(nextB>rootB?nextB-1:nextB+1):which==='s'?sn(root-24,mode,deg+2)+(sn(root-24,mode,deg+2)<rootB?12:0):rootB;
          while(m<28)m+=12;while(m>57)m-=12;
          E(si,'bass',tb+swingT(q),len,m,vel);
        }
      }
      if(s.type!=='break'){
        let hits=drumPattern(P,s.lvl,s.type,b,gv);
        if(s.drop&&b===3)hits=hits.filter(h=>h[0]<8);
        if(s.fill&&b===3)hits=hits.filter(h=>h[0]<12).concat(fillPattern(P,gv));
        for(const [step,k,v] of hits)E(si,'drum',swingT(tb+step/4)+(S.half&&(k==='snsoft'||k==='rim')?.03:0),0,k,v);
      }
      if(s.fill&&b===3&&(secs[si+1]?.chorus||secs[si].type==='break'||sty.key==='ambient'))E(si,'swell',tb+4,0,'swell',.5);
    }
    // メロディ（2小節の動機 → 2小節の答え）
    if(s.type==='intro')return;
    const base=base0+Math.round(s.elev*3)+(s.chorus?2:0);
    const chordPcs=cdg=>(S.voice==='7th'?[0,2,4,6]:[0,2,4]).map(x=>sn(root,mode,cdg+x)%12);
    const fit=(m,allowed)=>{const c=[];for(let x=lo;x<=hi;x++)if(allowed.includes(x%12))c.push(x);if(!c.length)return m;
      const ref=prevMel??m;const same=c.filter(x=>x%12===m%12).sort((a,b)=>Math.abs(a-ref)-Math.abs(b-ref));
      let out=same.length&&(prevMel==null||Math.abs(same[0]-ref)<=7)?same[0]:c.sort((a,b)=>Math.abs(a-ref)-Math.abs(b-ref))[0];
      if(out!==m){if(out%12!==m%12)leaps++;else octs++}return out};
    if(s.type==='break'){for(let h=0;h<2;h++){const cdg=chords[si*4+h*2];const m=fit(sn(root,mode,snapDeg(base,cdg,[0,2,4])),chordPcs(cdg).slice(0,3));E(si,'lead',h*8,6,m,.3);prevMel=m}return}
    if(s.type==='outro'){const m=fit(sn(root,mode,base),[root%12]);E(si,'lead',0,8,m,.45);prevMel=m;return}
    // 動機を選び、散歩のできごとで変化をつける（設計書7章の表）
    let mot=MOTIFS[s.chorus?mB:mA].map(x=>[...x]);
    const plain=w.shape==='loop'&&si===lastVerse;
    if(!plain){
      if(w.shape==='outback'&&si>=Math.ceil(n/2)&&!s.chorus){const ds=mot.map(x=>x[2]).reverse();mot=mot.map((x,i)=>[x[0],x[1],ds[i]]);varUsed.add('往復の帰り道は動機を逆からたどる')}
      if(s.type==='fast'&&!s.chorus){const o=[];for(const [a,l,d] of mot){if(l>=2&&l<=4&&a%2===0){o.push([a,1,d],[a+1,l-1,d+1])}else o.push([a,l,d])}mot=o;varUsed.add('速歩きの場面は音を細かくする')}
      if(s.type==='slow'){mot=mot.filter(x=>x[0]%4===0).map((x,i,a)=>[x[0],(a[i+1]?a[i+1][0]:16)-x[0],x[2]]);varUsed.add('ゆっくりの場面は拍の頭の音だけ残す')}
      if(s.type==='mid'&&si%2===0&&!s.chorus){mot=mot.map((x,i)=>i>=mot.length-2?[x[0],x[1],x[2]+(i===mot.length-1?2:1)]:x);varUsed.add('同じ動機の2回目は終わりの音を変える')}
    }else varUsed.add('周回コースの最後は最初の動機をそのまま戻す');
    const full=s.chorus||si%2===0||secs[si+1]?.type==='outro';
    let ans=ANSWERS[s.chorus?ansB:ansA].map(x=>[...x]);
    if(s.type==='slow')ans=ans.filter(x=>x[0]%4===0).map((x,i,a)=>[x[0],(a[i+1]?a[i+1][0]:16)-x[0],x[2]]);
    if(s.drop){ans=ans.slice(0,-1);varUsed.add('立ち止まる直前は終わりの音を休符にする')}
    const phrase=mot.map(([o,l,d])=>[o,l,d]).concat(ans.map(([o,l,d])=>[o+16,l,d]));
    phrase.forEach(([o,l,d0],j)=>{
      const last=j===phrase.length-1,pos=o/2,bar=si*4+Math.floor(pos/4),cdg=chords[bar];
      const endNote=d0==='E';
      let d=base+(endNote?(full?0:(cdg===4||cdg===1?1:4)):d0);
      const strong=o%4===0||last||l>=4;
      if(endNote){d=full?snapDeg(d,cdg,[0]):snapDeg(d,cdg,[0,2,4])}
      else if(strong){const d2=snapDeg(d,cdg,[0,2,4]);if(d2!==d)snapped++;d=d2}
      let m=sn(root,mode,d);
      if(!strong){const ch=chordPcs(cdg);if(ch.some(pc=>((m-pc)%12+12)%12===1)&&l>=2){m=sn(root,mode,d-1);snapped++}}
      const pcsAllowed=strong?(endNote&&full?[m%12]:chordPcs(cdg).slice(0,3)):MODES[mode].map(x=>(root+x)%12);
      m=fit(m,strong?Array.from(new Set([m%12,...pcsAllowed])):pcsAllowed);
      E(si,'lead',swingT(pos),l/2*(last?1:.95),m,(strong?.55:.45)*(s.chorus?1.1:1));prevMel=m;
    });
  });
  const L=ev2.filter(e=>e.part==='lead');for(let i=2;i<L.length;i++){const onB=Math.abs(L[i].t%2)<.02;if(!onB&&L[i].m===L[i-1].m&&L[i].m===L[i-2].m&&L[i].dur<1.5){const pcs=MODES[mode].map(x=>(root+x)%12);let m=L[i].m+1;while(!pcs.includes(m%12))m++;L[i].m=m;reps++}}
  report.push('メロディの変化：'+([...varUsed].join('、')||'なし'));
  report.push('メロディの手直し：拍の頭を和音の音に'+snapped+'か所合わせ、大きすぎる跳躍を'+leaps+'か所、オクターブを前の音に近づけたのを'+octs+'か所、同じ音の連続を'+reps+'か所直した');
  report.push('ドラムと伴奏の型は、4小節ごとに2種類を入れ替えた');
  // 5音音階（ペンタトニック）：使わない2つの音を、隣の音（できれば和音の音）に置きかえる
  if(S.pent){const idx=S.pent==='yona'||maj?[3,6]:[1,5],bad=idx.map(i=>(root+MODES[mode][i])%12),ok=MODES[mode].filter((x,i)=>!idx.includes(i)).map(x=>(root+x)%12);let pn=0;
    for(const e of L){if(!bad.includes(e.m%12))continue;const cdg=chords[e.si*4+Math.min(3,Math.floor(e.t/4))],ch=[0,2,4].map(x=>sn(root,mode,cdg+x)%12);if(ch.includes(e.m%12))continue;
      const c=[-1,1,-2,2].map(d=>e.m+d).filter(m=>ok.includes(m%12));const pick=c.find(m=>ch.includes(m%12))??c[0];if(pick!=null){e.m=pick;pn++}}
    report.push('メロディを5音の音階にした（'+(S.pent==='yona'?'ヨナ抜き':'ペンタトニック')+'。'+pn+'か所を置きかえ）')}
  // 跳躍をならす：7半音を超える跳躍は、後の音をオクターブ動かして縮める（音域の中に収まるときだけ）
  let tamed=0;for(let i=1;i<L.length;i++){const d=L[i].m-L[i-1].m;if(Math.abs(d)>7){const m2=L[i].m-12*Math.sign(d);if(m2>=lo-2&&m2<=hi+2&&Math.abs(m2-L[i-1].m)<Math.abs(d)){L[i].m=m2;tamed++}else{const p2=L[i-1].m+12*Math.sign(d),pp=L[i-2]?.m??p2;if(p2>=lo-2&&p2<=hi+2&&Math.abs(L[i].m-p2)<=7&&Math.abs(p2-pp)<=7){L[i-1].m=p2;tamed++}}}}
  if(tamed)report.push('大きすぎる跳躍を、さらに'+tamed+'か所オクターブを動かして縮めた');
  const fin=L.filter(e=>e.si===n-1);if(fin.length){const f=fin[fin.length-1];if(f.m%12!==root%12){const pv=L[L.indexOf(f)-1]?.m??f.m;let best=f.m,bd=99;for(let m=f.m-12;m<=f.m+12;m++)if(m%12===root%12&&Math.abs(m-pv)<bd){bd=Math.abs(m-pv);best=m}f.m=best;snapped++}}
  // ハモリ：サビのメロディの下に、和音の音でもう1本の線を重ねる
  if(S.harm){let hn=0;for(const e of L){if(!secs[e.si].chorus||e.dur<.45)continue;const cdg=chords[e.si*4+Math.min(3,Math.floor(e.t/4))],ch=[0,2,4].map(x=>sn(root,mode,cdg+x)%12);
      for(let h=e.m-3;h>=e.m-9;h--)if(ch.includes(h%12)){ev2.push({si:e.si,part:'harm',t:e.t,dur:e.dur,m:h,v:e.v*.5});hn++;break}}
    if(hn)report.push('サビのメロディに、下のハモリを'+hn+'音重ねた')}
  return{w,style:sty,S,t:Object.assign({},t,{root,mode}),bpm,beatSec,barSec,bars,n,secs,chords,events:ev2,lead,report,seed,dur:bars*barSec+3,
    motif:[mA,mB],prog:[progA,progB],
    key:NAMES[root%12]+MODE_JA[mode],insts:[...new Set([S.chord,S.bass,lead,(S.pad||sty.key==='ambient')?'pad':null,S.ostinato?(S.ostInst||'piano'):null].filter(Boolean))],genre:sub.ja,parent:G.ja,mood,season:season.ja,course:oneway?'片道のコース':'戻ってくるコース',band:BANDS[band].ja,feel:sub.feel,sub:P};
}
// 保存済みの古い散歩には「曲がり具合」などが無いので、ある情報から補う
function fillStats(w){
  const s=Object.assign({},w.stats),dm=w.durMin||s.min||1;
  if(s.stopRate==null)s.stopRate=+((s.stops||0)/dm*10).toFixed(2);
  if(s.stopPct==null)s.stopPct=Math.round((s.stoppedMin||0)/dm*100);
  if(s.bend==null){const R=w.route||[];let n=0,len=0;for(let i=2;i<R.length;i++){const a=Math.atan2(R[i-1][1]-R[i-2][1],R[i-1][0]-R[i-2][0]),b=Math.atan2(R[i][1]-R[i-1][1],R[i][0]-R[i-1][0]);let d=Math.abs(b-a)*180/Math.PI;if(d>180)d=360-d;if(d>=30)n++}
    for(let i=1;i<R.length;i++)len+=Math.hypot(R[i][0]-R[i-1][0],R[i][1]-R[i-1][1]);s.bend=+(n/Math.max(.1,len/1000)).toFixed(1)}
  return s;
}
// 歩いた方角（度。北が0、東が90）：出発点から一番遠い点の向き
function walkDir(w){const R=w.route||[];let best=null,bd=-1;for(const [x,y] of R){const d=x*x+y*y;if(d>bd){bd=d;best=[x,y]}}if(!best||bd<1)return 0;return (Math.atan2(best[0],best[1])*180/Math.PI+360)%360}
function dirName(d){return['北','北東','東','南東','南','南西','西','北西'][Math.round(d/45)%8]}

// 和音の刻み [拍, 長さ, 強さ]（p：型の名前、gv：4小節ごとに入れ替える2種類）
function compPattern(p,s,b,gv){
  if(s.type==='break')return b%2?[]:[[0,7.5,.3]];
  const L=s.lvl;
  switch(p){
    case 'chill':return L===0?[[0,4,.34]]:L===1?[[0,3.5,.36]]:(gv?[[0,2.5,.38],[3,1,.3]]:[[0,1.5,.38],[2.5,1.5,.32]]);
    case 'lofi':return L===0?[[0,4,.36]]:L===1?(gv?[[0,1.5,.38],[3,1,.3]]:[[0,2.5,.38],[2.5,1.5,.3]]):(gv?[[0,1,.4],[1.5,1,.32],[3,1,.34]]:[[0,1.5,.4],[1.5,1,.32],[2.5,1.5,.36]]);
    case 'boombap':return L===0?[[0,4,.36]]:(gv?[[0,.9,.4],[1.5,.4,.3],[2.5,1.4,.36]]:[[0,1.4,.4],[1.75,.4,.3],[3,.9,.34]]);
    case 'deep':return L===0?[[0,4,.3]]:L===1?[[0,1.5,.36],[2.5,1,.3]]:(gv?[[.5,1,.4],[2.5,1,.38]]:[[0,1.5,.4],[2.5,1,.34],[3.5,.45,.3]]);
    case 'house':return L===0?[[0,4,.3]]:L===1?(gv?[[.5,.45,.42],[1.5,.45,.34],[2.5,.45,.42]]:[[.5,.45,.42],[2.5,.45,.42]]):[[.5,.4,.45],[1.5,.4,.38],[2.5,.4,.45],[3.5,.4,.38]];
    case 'garage':return L===0?[[0,4,.3]]:(gv?[[.5,.4,.42],[1.75,.4,.38],[3,.45,.4]]:[[0,.4,.4],[.75,.4,.36],[2.5,.4,.42],[3.25,.4,.34]]);
    case 'ambient':return b%2?[]:[[0,8,.4]];
    case 'drone':return b%2?[]:[[0,8,.36]];
    case 'ballad':return L===0?[[0,4,.3]]:L===1?[[0,4,.34]]:[[0,2,.36],[2,2,.32]];
    case 'swing':return L===0?[[0,4,.32]]:L===1?(gv?[[.5,1,.36],[2,1.4,.34]]:[[0,1.4,.38],[1.5,.9,.32]]):(gv?[[0,.9,.4],[1.5,.9,.34],[2.5,.9,.32]]:[[0,1.4,.4],[1.5,.9,.34],[3.5,.45,.3]]);
    case 'bossa':return L===0?[[0,4,.34]]:(gv?[[0,.45,.4],[.75,.45,.32],[1.5,.45,.36],[2.5,.45,.34],[3,.45,.36]]:[[0,.45,.4],[1,.45,.32],[1.5,.45,.36],[2.5,.45,.34],[3.25,.45,.32]]);
    case 'folk':case 'acpop':return L===0?[[0,4,.42]]:[];
    case 'country':return L===0?[[0,4,.4]]:[[1,.4,.45],[3,.4,.45]].concat(L===2?[[1.5,.3,.3],[3.5,.3,.3]]:[]);
    case 'funk':return L===0?[[0,2,.34]]:L===1?[[0,.2,.42],[.75,.2,.32],[1.5,.2,.38],[2.75,.2,.34],[3.5,.2,.36]]:(gv?[[0,.2,.44],[.75,.2,.36],[1.25,.15,.3],[2,.2,.4],[2.75,.2,.36],[3.25,.15,.3],[3.5,.2,.38]]:[[0,.2,.44],[.5,.15,.3],[.75,.2,.36],[1.5,.2,.4],[2.25,.15,.3],[2.75,.2,.38],[3.5,.2,.4]]);
    case 'disco':return L===0?[[0,4,.3]]:L===1?[[.5,.3,.4],[1.5,.3,.36],[2.5,.3,.4],[3.5,.3,.36]]:[[0,.2,.4],[.5,.2,.36],[.75,.2,.3],[1.5,.2,.4],[2,.2,.36],[2.5,.2,.36],[2.75,.2,.3],[3.5,.2,.4]];
    case 'synthpop':return L===0?[[0,4,.3]]:L===1?[[0,1.9,.36],[2,1.9,.34]]:[0,.5,1,1.5,2,2.5,3,3.5].map((q,i)=>[q,.4,i%2?.3:.38]);
    case 'reggae':return L===0?[[.5,.3,.36],[2.5,.3,.36]]:[[.5,.25,.42],[1.5,.25,.42],[2.5,.25,.42],[3.5,.25,.42]];
    case 'ska':return L===0?[[.5,.2,.38],[2.5,.2,.38]]:[[.5,.2,.45],[1.5,.2,.45],[2.5,.2,.45],[3.5,.2,.45]];
    case 'celtic':return L===0?[[0,4,.38]]:L===1?[[0,.9,.4],[2,.9,.36]]:[[0,.6,.4],[.667,.3,.3],[1,.6,.36],[2,.6,.4],[2.667,.3,.3],[3,.6,.36]];
    case 'bluegrass':return L===0?[[0,4,.4]]:[];
    case 'rnb':return L===0?[[0,4,.34]]:L===1?[[0,2.4,.38],[2.5,1.4,.3]]:(gv?[[0,.9,.4],[1.5,1.9,.34],[3.5,.45,.28]]:[[0,1.4,.4],[1.75,.6,.3],[2.5,1.4,.34]]);
    case 'citypop':return L===0?[[0,4,.34]]:L===1?[[0,.9,.38],[1.5,.4,.3],[2.5,.9,.34]]:[[0,.4,.4],[.75,.2,.3],[1.5,.4,.36],[2.5,.4,.36],[3,.2,.3],[3.5,.4,.36]];
    case 'blues':return L===0?[[0,4,.34]]:L===1?[[0,.6,.4],[.667,.3,.3],[2,.6,.4],[2.667,.3,.3]]:[0,1,2,3].flatMap(q=>[[q,.6,.4],[q+.667,.3,.3]]);
    case 'latin':return L===0?[[0,4,.34]]:L===1?[[0,.4,.4],[1,.4,.34],[1.5,.4,.36],[2.5,.4,.38],[3.5,.4,.34]]:[[0,.4,.4],[.5,.4,.32],[1.5,.4,.38],[2,.4,.32],[2.5,.4,.38],[3.5,.4,.36]];
    case 'samba':return L===0?[[0,4,.36]]:(gv?[[0,.3,.4],[.75,.3,.34],[1.5,.3,.36],[2.25,.3,.32],[3,.3,.38],[3.5,.3,.34]]:[[0,.4,.4],[.75,.3,.32],[1.5,.4,.36],[2.5,.4,.38],[3.25,.3,.32]]);
    case 'wafu':return L===2?[[0,2,.4],[2,1.8,.3]]:[[0,3.6,.4]];
    case 'minimal':return b%2?[]:[[0,8,.36]];
  }return[[0,4,.35]];
}
// ベースの型 [拍, 長さ, 音(r根音 o上の根音 f五度 a次への経過 s三度), 強さ]
function bassPattern(st,L,final,gv){
  if(final)return[[0,4,'r',.8]];
  switch(st){
    case 'lofi':return L===0?[[0,3.5,'r',.75]]:L===1?(gv?[[0,1.4,'r',.8],[1.5,.9,'f',.6],[3,.9,'r',.65]]:[[0,1.4,'r',.8],[2.5,1.4,'r',.7]]):[[0,.9,'r',.85],[1.5,.45,'o',.6],[2,.9,'f',.75],[3,.45,'r',.65],[3.5,.45,'a',.6]];
    case 'boombap':return L===0?[[0,3.5,'r',.75]]:(gv?[[0,.9,'r',.85],[1.75,.4,'r',.6],[2.5,.9,'f',.75],[3.5,.45,'a',.6]]:[[0,1.4,'r',.85],[1.75,.4,'o',.55],[2.5,1.4,'f',.75]]);
    case 'offbeat':return L===0?[[0,.9,'r',.7],[2,.9,'r',.6]]:L===1?[[.5,.4,'r',.8],[1.5,.4,'r',.75],[2.5,.4,'r',.8],[3.5,.4,'r',.75]]:(gv?[[.5,.4,'r',.85],[1.5,.4,'o',.7],[2.5,.4,'f',.8],[3.5,.4,'o',.7]]:[[.5,.4,'r',.85],[1.5,.4,'o',.7],[2.5,.4,'r',.85],[3.5,.4,'o',.7]]);
    case 'deep':return L===0?[[0,1.9,'r',.7],[2,1.9,'r',.6]]:(gv?[[.5,.9,'r',.8],[2.5,.9,'f',.75]]:[[.5,.9,'r',.8],[1.75,.4,'o',.6],[2.5,.9,'r',.75]]);
    case 'garage':return L===0?[[0,1.9,'r',.7]]:(gv?[[0,.4,'r',.85],[.75,.4,'r',.7],[2.5,.4,'f',.8],[3.25,.4,'o',.65]]:[[0,.6,'r',.85],[1.75,.4,'o',.65],[2.5,.6,'r',.8]]);
    case 'walking':return L===0?[[0,1.9,'r',.75],[2,1.9,'f',.7]]:(gv?[[0,.95,'r',.8],[1,.95,'f',.7],[2,.95,'s',.75],[3,.95,'a',.7]]:[[0,.95,'r',.8],[1,.95,'s',.7],[2,.95,'f',.75],[3,.95,'a',.7]]);
    case 'ballad':return L===0?[[0,3.8,'r',.7]]:[[0,1.9,'r',.75],[2,1.9,gv?'s':'f',.68]];
    case 'bossa':return L===0?[[0,1.9,'r',.7],[2,1.9,'f',.65]]:[[0,1.4,'r',.8],[1.5,.45,'f',.6],[2,1.4,'f',.75],[3.5,.45,'r',.6]];
    case 'rootfifth':return L===0?[[0,3.8,'r',.75]]:L===1?[[0,1.9,'r',.8],[2,1.9,'f',.7]]:(gv?[[0,1.4,'r',.85],[1.5,.45,'f',.6],[2,1.4,'f',.75],[3.5,.45,'a',.6]]:[[0,1.4,'r',.85],[1.5,.45,'r',.6],[2,1.9,'f',.75]]);
    case 'country':return L===0?[[0,1.9,'r',.75],[2,1.9,'f',.7]]:[[0,.9,'r',.85],[2,.9,'f',.75]].concat(L===2?[[3.5,.45,'a',.6]]:[]);
    case 'funk':return L===0?[[0,1.4,'r',.8]]:L===1?[[0,.7,'r',.9],[1.5,.2,'r',.6],[1.75,.2,'o',.6],[2.5,.4,'f',.7],[3.5,.4,'a',.65]]:(gv?[[0,.7,'r',.9],[1.25,.2,'r',.55],[1.5,.4,'o',.7],[2.75,.2,'f',.6],[3,.4,'r',.75],[3.75,.2,'a',.6]]:[[0,.45,'r',.9],[.75,.2,'o',.6],[1.5,.4,'r',.7],[2.25,.2,'f',.65],[2.5,.4,'o',.7],[3.5,.4,'a',.65]]);
    case 'octave':return L===0?[[0,.9,'r',.75],[2,.9,'r',.7]]:[[0,.4,'r',.85],[.5,.4,'o',.7],[1,.4,'r',.8],[1.5,.4,'o',.7],[2,.4,'r',.85],[2.5,.4,'o',.7],[3,.4,gv?'f':'r',.8],[3.5,.4,gv?'a':'o',.7]];
    case 'eighths':return L===0?[[0,3.8,'r',.7]]:[0,.5,1,1.5,2,2.5,3,3.5].map((q,i)=>[q,.4,i===7&&gv?'a':(i===3||i===7)&&L===2?'o':'r',i%2?.7:.82]);
    case 'reggae':return L===0?[[0,1.4,'r',.8]]:(gv?[[0,1.4,'r',.9],[2.5,.45,'f',.7],[3,.9,'s',.75]]:[[0,.9,'r',.9],[1,.45,'r',.7],[1.5,.9,'f',.75],[3,.45,'s',.7],[3.5,.45,'r',.7]]);
    case 'jig':return L===0?[[0,3.8,'r',.7]]:L===1?[[0,1.9,'r',.8],[2,1.9,'f',.7]]:[[0,.9,'r',.85],[1,.9,'f',.7],[2,.9,'r',.8],[3,.6,'f',.7],[3.667,.3,'a',.6]];
    case 'rnb':return L===0?[[0,3.5,'r',.75]]:L===1?[[0,1.9,'r',.85],[2.75,.2,'r',.55],[3,.9,'f',.7]]:[[0,1.4,'r',.85],[1.75,.2,'o',.55],[2.5,.9,'f',.7],[3.5,.45,'a',.6]];
    case 'citypop':return L===0?[[0,1.9,'r',.75]]:L===1?[[0,.9,'r',.85],[1.5,.4,'o',.65],[2,.9,'f',.75],[3.5,.4,'a',.6]]:[[0,.4,'r',.9],[.75,.2,'r',.6],[1,.4,'o',.7],[2,.4,'f',.8],[2.75,.2,'f',.55],[3,.4,'s',.7],[3.5,.4,'a',.65]];
    case 'shuffle':return L===0?[[0,1.9,'r',.75],[2,1.9,'f',.7]]:['r','r','s','s','f','f',gv?'o':'s',gv?'f':'a'].map((x,i)=>[Math.floor(i/2)+(i%2?.667:0),i%2?.3:.6,x,i%2?.6:.8]);
    case 'tumbao':return L===0?[[0,1.9,'r',.75]]:[[0,.9,'r',.8],[1.5,.9,'f',.8],[3,.9,gv?'a':'o',.75]];
    case 'samba':return L===0?[[0,1.9,'r',.75],[2,1.9,'f',.75]]:[[0,.9,'r',.75],[1.5,.4,'r',.6],[2,.9,'f',.85],[3.5,.4,gv?'a':'f',.6]];
  }return[[0,4,'r',.7]];
}
// ドラムの型（16分音符の位置 0〜15）[位置, 音, 強さ]
function drumPattern(p,L,type,b,gv){
  const H=(steps,key,v)=>steps.map(s=>[s,key,v]);
  if(type==='intro'){if(p==='ambient'||p==='drone'||p==='wafu'||p==='minimal')return[];return b<2?[]:H([0,4,8,12],p==='swing'||p==='ballad'?'ride':p==='bossa'?'rim':'shk',.32)}
  switch(p){
    case 'chill':return L===0?[...H([0],'kick',.65),...H([0,8],'hh',.3)]
      :L===1?[...H([0,10],'kick',.8),...H([8],'snsoft',.6),...H([0,4,8,12],'hh',.36)]
      :[...H(gv?[0,7,10]:[0,10],'kick',.85),...H([8],'snsoft',.68),...H([0,2,4,6,8,10,12,14],'hh',.38),...H([15],'rim',.25)];
    case 'lofi':return L===0?[...H([0],'kick',.7),...H([8],'rim',.45),...H([0,4,8,12],'hh',.35)]
      :L===1?[...H(gv?[0,3,10]:[0,10],'kick',.85),...H([8],'snsoft',.62),...H([0,2,4,6,8,10,12,14],'hh',.4),...H(gv?[7,15]:[14],'snsoft',.22)]
      :[...H(gv?[0,7,11]:[0,7,10],'kick',.9),...H([8],'snsoft',.72),...H([15],'rim',.3),...H([0,2,4,6,8,10,12,14],'hh',.45),...H([1,3,5,7,9,11,13,15],'shk',.18)];
    case 'boombap':return L===0?[...H([0,10],'kick',.7),...H([4,12],'rim',.4),...H([0,4,8,12],'hh',.32)]
      :[...H(gv?[0,7,10]:[0,3,10],'kick',.9),...H([4,12],'snsoft',.72),...H([0,2,4,6,8,10,12,14],'hh',.4),...(L===2?[...H([14],'snsoft',.25),...H([1,3,5,7,9,11,13,15],'shk',.15)]:[])];
    case 'house':return L===0?[...H([0,4,8,12],'kick',.65),...H([2,6,10,14],'hh',.3)]
      :L===1?[...H([0,4,8,12],'kick',.9),...H([4,12],'clap',.6),...H([2,6,10,14],'hho',.35),...H(gv?[1,3,5,7,9,11,13,15]:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],'shk',.16)]
      :[...H([0,4,8,12],'kick',.95),...H([4,12],'clap',.7),...H([2,6,10,14],'hho',.42),...H([0,1,3,4,5,7,8,9,11,12,13,15],'hh',.25),...H(gv?[7,14]:[14],'rim',.3)];
    case 'deep':return L===0?[...H([0,4,8,12],'kick',.6)]
      :L===1?[...H([0,4,8,12],'kick',.8),...H([4,12],'rim',.4),...H([2,6,10,14],'hho',.3)]
      :[...H([0,4,8,12],'kick',.88),...H([4,12],'clap',.55),...H([2,6,10,14],'hho',.36),...H(gv?[3,11]:[7,15],'rim',.28),...H([1,5,9,13],'shk',.15)];
    case 'garage':return L===0?[...H([0,10],'kick',.65),...H([2,6,10,14],'hh',.28)]
      :[...H(gv?[0,10]:[0,7,10],'kick',.9),...H([4,12],'clap',.65),...H([0,2,3,6,7,8,10,11,14],'hh',.26),...(L===2?[...H([2,6,10,14],'hho',.3),...H([15],'rim',.3)]:[])];
    case 'ambient':return L===0?[]:L===1?H([0,8],'shk',.2):H(gv?[0,6,8,14]:[0,4,8,12],'shk',.24);
    case 'drone':return L===2?H([0],'shk',.15):[];
    case 'ballad':return L===0?H([0,8],'ride',.24):L===1?[...H([0,4,8,12],'ride',.3),...H([4,12],'hh',.22)]:[...H(gv?[0,4,7,8,12,15]:[0,4,6,8,12,14],'ride',.34),...H([4,12],'hh',.25),...H([0],'kick',.28),...H([12],'rim',.3)];
    case 'swing':return L===0?H([0,4,8,12],'ride',.32):[...H(gv?[0,4,7,8,12,15]:[0,4,6,8,12,14],'ride',.42),...H([4,12],'hh',.3),...(L===2?[...H(gv?[0,11]:[0,10],'kick',.35),...H([12],'rim',.4)]:H([12],'rim',.3))];
    case 'bossa':return L===0?H(gv?[0,6,12]:[0,3,6,10,12],'rim',.3)
      :[...H(gv?[0,3,6,10,12]:[0,3,6,9,12],'rim',.4),...H([0,6,8,14],'kick',.55),...H([0,2,4,6,8,10,12,14],'hh',.26),...(L===2?H([1,3,5,7,9,11,13,15],'shk',.15):[])];
    case 'acpop':return L===0?[...H([0],'cajlo',.6),...H([0,4,8,12],'shk',.3)]:L===1?[...H(gv?[0,6,8]:[0,8],'cajlo',.75),...H([4,12],'cajhi',.6),...H([0,2,4,6,8,10,12,14],'shk',.32)]
      :[...H(gv?[0,3,8,11]:[0,6,8],'cajlo',.8),...H([4,12,14],'cajhi',.65),...H([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],'shk',.25)];
    case 'folk':return L===0?H([0,4,8,12],'shk',.24):L===1?[...H([0],'cajlo',.5),...H([0,2,4,6,8,10,12,14],'shk',.28)]:[...H([0,8],'cajlo',.65),...H([8],'cajhi',.5),...H([0,2,4,6,8,10,12,14],'shk',.3)];
    case 'country':return L===0?[...H([0,8],'cajlo',.55),...H([0,2,4,6,8,10,12,14],'shk',.28)]
      :[...H([0,8],'cajlo',.75),...H([4,12],'cajhi',.65),...H([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],'shk',.3),...(L===2?H(gv?[14]:[6,14],'cajhi',.45):[])];
    case 'funk':return L===0?[...H([0,10],'kick',.7),...H([4,12],'rim',.45),...H([0,2,4,6,8,10,12,14],'hh',.3)]
      :L===1?[...H(gv?[0,7,10]:[0,6,10],'kick',.88),...H([4,12],'sn',.6),...H(gv?[9,15]:[7,15],'snsoft',.18),...H([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],'hh',.26)]
      :[...H(gv?[0,6,10,13]:[0,3,6,10],'kick',.92),...H([4,12],'sn',.68),...H(gv?[2,9,11,15]:[1,7,9,15],'snsoft',.2),...H([0,1,2,3,4,5,7,8,9,10,11,12,13,15],'hh',.28),...H([6,14],'hho',.3)];
    case 'disco':return L===0?[...H([0,4,8,12],'kick',.65),...H([2,6,10,14],'hh',.3)]
      :L===1?[...H([0,4,8,12],'kick',.9),...H([4,12],'clap',.6),...H([0,4,8,12],'hh',.28),...H([2,6,10,14],'hho',.38)]
      :[...H([0,4,8,12],'kick',.95),...H([4,12],'clap',.68),...H([4,12],'tamb',.3),...H([0,1,3,4,5,7,8,9,11,12,13,15],'hh',.24),...H([2,6,10,14],'hho',.42)];
    case 'synthpop':return L===0?[...H([0,8],'kick',.7),...H([0,4,8,12],'hh',.3)]
      :[...H(gv?[0,6,8]:[0,8,10],'kick',.9),...H([4,12],'sn',.62),...(L===2?[...H([4,12],'clap',.4),...H([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],'hh',.24)]:H([0,2,4,6,8,10,12,14],'hh',.32))];
    case 'reggae':return L===0?[...H([8],'rim',.5),...H([0,4,8,12],'hh',.3)]
      :L===1?[...H([8],'kick',.9),...H([8],'rim',.6),...H([0,2,4,6,8,10,12,14],'hh',.34)]
      :[...H([0,8],'kick',.88),...H([8],'sn',.6),...H([0,2,4,6,8,10,12,14],'hh',.36),...H(gv?[14]:[6],'rim',.35)];
    case 'ska':return L===0?[...H([0,8],'kick',.7),...H([2,6,10,14],'hh',.32)]
      :[...H([0,8],'kick',.88),...H([4,12],'sn',.62),...(L===2?H([2,6,10,14],'hho',.4):H([2,6,10,14],'hh',.4)),...H([0,4,8,12],'hh',.24)];
    case 'celtic':{const T3=(q,i)=>q*4+i*4/3,all=[0,1,2,3].flatMap(q=>[T3(q,0),T3(q,1),T3(q,2)]);return L===0?H([0,4,8,12],'tamb',.25)
      :L===1?[...H([0,8],'cajlo',.7),...H([0,4,8,12],'tamb',.3),...H(all,'shk',.18)]
      :[...H(gv?[0,T3(1,2),8,T3(3,2)]:[0,8,T3(2,2)],'cajlo',.78),...H([4,12],'cajhi',.6),...H([0,4,8,12],'tamb',.32),...H(all,'shk',.22)]}
    case 'bluegrass':return L===0?H([4,12],'shk',.3):L===1?[...H([4,12],'cajhi',.5),...H([0,2,4,6,8,10,12,14],'shk',.26)]:[...H([0,8],'cajlo',.65),...H([4,12],'cajhi',.6),...H([0,2,4,6,8,10,12,14],'shk',.3),...H(gv?[14]:[6],'wb',.3)];
    case 'rnb':return L===0?[...H([0],'kick',.7),...H([4,12],'rim',.4),...H([0,4,8,12],'hh',.3)]
      :L===1?[...H(gv?[0,10]:[0,7,10],'kick',.85),...H([4,12],'rim',.55),...H([0,2,4,6,8,10,12,14],'hh',.34),...H([3,11],'hh',.18)]
      :[...H(gv?[0,7,10]:[0,3,10],'kick',.9),...H([4,12],'sn',.55),...H([0,1,2,3,4,5,6,7,8,9,10,11,12,13,15],'hh',.26),...H([14],'hho',.3),...H([4,12],'tamb',.2)];
    case 'citypop':return L===0?[...H([0,8],'kick',.7),...H([4,12],'rim',.45),...H([0,2,4,6,8,10,12,14],'hh',.3)]
      :L===1?[...H(gv?[0,6,8]:[0,8,10],'kick',.88),...H([4,12],'sn',.6),...H([0,2,4,6,8,10,12,14],'hh',.34),...H([4,12],'tamb',.22)]
      :[...H(gv?[0,6,8,14]:[0,7,8,10],'kick',.9),...H([4,12],'sn',.66),...H([0,1,2,3,4,5,7,8,9,10,11,12,13,15],'hh',.26),...H(gv?[14]:[6],'hho',.34),...H([2,6,10,14],'cow',.14)];
    case 'blues':{const T3=(q,i)=>q*4+i*4/3,sh=[0,1,2,3].flatMap(q=>[T3(q,0),T3(q,2)]);return L===0?H([0,4,8,12],'hh',.3)
      :L===1?[...H([0,8],'kick',.8),...H([4,12],'sn',.55),...H(sh,'ride',.36)]
      :[...H(gv?[0,T3(1,2),8]:[0,8,T3(2,2)],'kick',.85),...H([4,12],'sn',.64),...H(sh,'ride',.4),...H([T3(1,1),T3(3,1)],'snsoft',.18)]}
    case 'latin':return L===0?H(b%2?[4,8]:[0,6,12],'clv',.4)
      :[...H(b%2?[4,8]:[0,6,12],'clv',.45),...H([4,12],'cgh',.5),...H([6,14,15],'cgl',.5),...H([0],'kick',.5),...H([0,2,4,6,8,10,12,14],'cab',.22),...(L===2?[...H([0,4,8,12],'cow',.32),...H(gv?[3,11]:[10],'bgh',.35)]:[])];
    case 'samba':return L===0?[...H([4,12],'cgl',.5),...H([0,2,4,6,8,10,12,14],'cab',.22)]
      :[...H([0,8],'kick',.45),...H([4,12],'cgl',.7),...H([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],'cab',.2),...H([4,12],'tamb',.3),...(L===2?[...H(gv?[0,3,6,10,13]:[0,2,5,8,11,14],'agh',.34),...H(gv?[8,15]:[7,12],'agl',.34),...H([2,6,10,14],'tri',.2)]:H([0,3,6,10,13],'wb',.25))];
    case 'wafu':return L===0?[]:L===1?H(b%2?[]:[0],'wb',.3):[...H([0],'cajlo',.5),...H(gv?[10,12]:[12],'wb',.3)];
    case 'minimal':return L===0?[]:L===1?H([0,8],'tri',.2):[...H([0,8],'tri',.22),...H([0,2,4,6,8,10,12,14],'cab',.14)];
  }return[];
}
function fillPattern(p,gv){
  if(p==='ambient'||p==='drone'||p==='wafu'||p==='minimal')return[];
  if(p==='latin'||p==='samba')return[[12,'cgh',.5],[13,'cgh',.5],[14,'cgl',.6],[15,'cgl',.65]];
  if(p==='reggae'||p==='ska'||p==='funk'||p==='citypop'||p==='rnb')return gv?[[12,'sn',.4],[14,'sn',.5],[15,'sn',.6]]:[[12,'sn',.35],[13,'snsoft',.4],[14,'sn',.5],[15,'sn',.6]];
  if(p==='celtic'||p==='bluegrass')return[[12,'cajhi',.5],[13.33,'cajhi',.55],[14.67,'cajlo',.65]];
  if(p==='swing'||p==='ballad'||p==='blues')return gv?[[12,'snsoft',.3],[14,'snsoft',.4],[15,'snsoft',.45]]:[[12,'snsoft',.3],[13.33,'snsoft',.35],[14.67,'snsoft',.45]];
  if(p==='bossa')return[[12,'rim',.4],[13,'rim',.35],[14,'rim',.45],[15,'rim',.5]];
  if(p==='acpop'||p==='folk'||p==='country')return gv?[[12,'cajlo',.55],[13,'cajhi',.5],[14,'cajhi',.6],[15,'cajhi',.7]]:[[12,'cajhi',.5],[13,'cajhi',.55],[14,'cajlo',.6],[15,'cajhi',.7]];
  const s=p==='house'||p==='deep'||p==='garage'||p==='disco'||p==='synthpop'?'clap':'snsoft';return gv?[[12,s,.4],[14,s,.5],[15,s,.65],[12,'kick',.8],[14,'kick',.6]]:[[12,s,.4],[13,s,.45],[14,s,.55],[15,s,.65],[12,'kick',.8]];
}

// ===== 2. 音源 =====
const INST={};let ctxRef=null;
async function load(name,ctx){
  if(INST[name])return INST[name];
  INST[name]=(async()=>{
    const res=await fetch('samples/'+name+'.json');if(!res.ok)throw new Error('音源を読めませんでした（'+name+'）');
    const j=await res.json(),out=[];
    for(const [k,b64] of Object.entries(j.notes)){
      const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
      const buf=await new Promise((ok,ng)=>ctx.decodeAudioData(u.buffer,ok,ng));
      // 音量をそろえる（最初の0.4秒のRMSを0.12に）
      const d=buf.getChannelData(0),nS=Math.min(d.length,Math.floor(buf.sampleRate*1.2));let s=0,pk=0;for(let i=0;i<nS;i++){s+=d[i]*d[i];pk=Math.max(pk,Math.abs(d[i]))}
      const rms=Math.sqrt(s/Math.max(1,nS));let g=name==='kit'?(pk>1e-5?.8/pk:1):(rms>1e-5?.12/rms:1);if(name!=='kit'&&pk*g>.95)g=.95/pk;
      for(let ch=0;ch<buf.numberOfChannels;ch++){const c=buf.getChannelData(ch);for(let i=0;i<c.length;i++)c[i]*=g}
      out.push([isNaN(+k)?k:+k,buf]);
    }
    if(name!=='kit')out.sort((a,b)=>a[0]-b[0]);return out;
  })();
  try{return await INST[name]}catch(e){delete INST[name];throw e}
}

// ===== 3. 音にする（場面ごとに作って合わせる） =====
const BUS={lofi:{chord:.9,bass:1.1,lead:1,pad:.5,drum:1,str:.4,ost:.5},house:{chord:.75,bass:1.15,lead:.85,pad:.5,drum:1.05,str:.4,ost:.5},ambient:{chord:.9,bass:.6,lead:.95,pad:.9,drum:.7,str:.55,ost:.5},
  jazz:{chord:.85,bass:1.2,lead:1,pad:.5,drum:.9,str:.4,ost:.5},acoustic:{chord:.9,bass:1,lead:.95,pad:.5,drum:1,str:.4,ost:.5},cinematic:{chord:.85,bass:1,lead:1,pad:.55,drum:.95,str:.5,ost:.7}};
async function render(sc,rate,onProg){
  const ctx=window.__wdjCtx||new OfflineAudioContext(1,1,rate);
  const names=[...new Set(sc.insts.concat(['kit']))];
  const lib={};for(const n of names)lib[n]=await load(n,ctx);
  const kit=Object.fromEntries(lib.kit);
  const secBeats=16,secLen=secBeats*sc.beatSec,tail=3.2;
  const total=Math.ceil(sc.dur*rate),L=new Float32Array(total),R=new Float32Array(total);
  const r0=rng(sc.seed^5);
  const irLen=Math.floor(rate*(sc.S.wet>.3?3.2:1.8));const irData=[0,1].map(()=>{const d=new Float32Array(irLen);for(let i=0;i<irLen;i++)d[i]=(r0()*2-1)*Math.exp(-4.2*i/irLen)*(i<rate*.01?i/(rate*.01):1);return d});
  const G=BUS[sc.style.key];
  for(let si=0;si<sc.n;si++){
    const sec=sc.secs[si],evs=sc.events.filter(e=>e.si===si);
    const c=new OfflineAudioContext(2,Math.ceil((secLen+tail)*rate),rate);
    const out=c.createGain();out.gain.value=.5;
    let dest=c.destination;
    if(sc.S.tone){const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=sc.S.tone;lp.Q.value=.5;lp.connect(dest);dest=lp}
    out.connect(dest);
    const conv=c.createConvolver();const ir=c.createBuffer(2,irLen,rate);ir.copyToChannel(irData[0],0);ir.copyToChannel(irData[1],1);conv.buffer=ir;conv.normalize=true;
    const wet=c.createGain();wet.gain.value=sc.S.wet;conv.connect(wet);wet.connect(out);
    const bus=(g,send,pan)=>{const n=c.createGain();n.gain.value=g;let o=n;if(pan){const p=c.createStereoPanner();p.pan.value=pan;n.connect(p);o=p}o.connect(out);if(send){const s=c.createGain();s.gain.value=send;o.connect(s);s.connect(conv)}return n};
    const B={chord:bus(G.chord,.6,-.08),bass:bus(G.bass,.05),lead:bus(G.lead,.7,sec.pan),pad:bus(G.pad,.9,.1),drum:bus(G.drum,.18),str:bus(G.str,.9,.15),ost:bus(G.ost,.5,-.15)};
    const B2=c.createGain();B2.gain.value=1;B2.connect(B.drum);
    // ハウスは和音とパッドをキックに合わせてへこませる（サイドチェイン風）
    const duck=sc.S.duck&&sec.lvl>0;
    const sb=sc.beatSec,T=b=>b*sb;
    const play=(set,m,t,dur,vel,dst,att=.005,rel=.35)=>{let best=set[0];for(const x of set)if(Math.abs(x[0]-m)<Math.abs(best[0]-m))best=x;
      const s=c.createBufferSource();s.buffer=best[1];s.playbackRate.value=2**((m-best[0])/12);
      const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vel,t+att);g.gain.setValueAtTime(vel,t+Math.max(att,dur));g.gain.exponentialRampToValueAtTime(.0001,t+dur+rel);
      s.connect(g);g.connect(dst);s.start(t);s.stop(t+dur+rel+.05)};
    const hum=()=>(r0()-.5)*.012;
    for(const e of evs){
      const t=Math.max(0,T(e.t)+(e.part==='drum'&&e.m==='kick'?0:hum())),dur=T(e.dur),vel=(e.v?.vel??e.v)*(.92+.16*r0());
      if(e.part==='chord')play(lib[sc.S.chord],e.m,t,dur,vel,B.chord,sc.S.chord==='pad'||sc.S.chord==='strings'?.25:sc.S.chord==='organ'||sc.S.chord==='accordion'?.015:.004,sc.S.chord==='guitar'||sc.S.chord==='koto'||sc.S.chord==='harp'?.6:sc.S.chord==='organ'||sc.S.chord==='eguitar'?.08:.4);
      else if(e.part==='bass')play(lib[sc.S.bass],e.m,t,dur,vel,B.bass,.004,.12);
      else if(e.part==='lead'||e.part==='harm')play(lib[sc.lead],e.m,t,dur,vel,B.lead,({flute:.03,strings:.06,shakuhachi:.04,clarinet:.02,trumpet:.015,accordion:.02})[sc.lead]||.004,.5);
      else if(e.part==='pad'&&lib.pad)for(const m of e.v.notes)play(lib.pad,m,t,dur,e.v.vel*.6,B.pad,.5,.8);
      else if(e.part==='str'&&lib.strings)play(lib.strings,e.m,t,dur,vel,B.str,.4,.7);
      else if(e.part==='ost'&&lib[sc.S.ostInst||'piano'])play(lib[sc.S.ostInst||'piano'],e.m,t,dur,vel,B.ost,.004,.25);
      else if(e.part==='swell'&&kit.swell){const s=c.createBufferSource();s.buffer=kit.swell;const g=c.createGain();g.gain.value=.5;s.connect(g);g.connect(B.drum);g.connect(conv);const st=Math.max(0,t-kit.swell.duration+.15);s.start(st)}
      else if(e.part==='drum'){
        if(e.m==='kick'){const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(46,t+.09);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vel*1.1,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.42);o.connect(g);g.connect(B2);o.start(t);o.stop(t+.45);
          const ck=c.createOscillator(),cg=c.createGain();ck.type='triangle';ck.frequency.value=1600;cg.gain.setValueAtTime(vel*.12,t);cg.gain.exponentialRampToValueAtTime(.0001,t+.012);ck.connect(cg);cg.connect(B2);ck.start(t);ck.stop(t+.02);
          if(duck)for(const bb of [B.chord,B.pad]){const g0=bb.gain.value;bb.gain.setValueAtTime(g0*.35,t);bb.gain.linearRampToValueAtTime(g0,t+sb*.6)}}
        else{const k=e.m==='hh'&&r0()<.5&&kit.hh2?'hh2':e.m;const buf=kit[k];if(!buf)continue;const s=c.createBufferSource();s.buffer=buf;const g=c.createGain();g.gain.value=vel*(k==='bd'?1.3:k==='ride'?.8:1);s.connect(g);g.connect(B2);s.start(t)}
      }
    }
    if(sc.S.vinyl){const nb=c.createBuffer(1,Math.ceil((secLen+.1)*rate),rate),d=nb.getChannelData(0),q=rng(sc.seed+si);for(let i=0;i<d.length;i++){d[i]=(q()*2-1)*.004;if(q()<.0004)d[i]+=(q()*2-1)*.25}
      const s=c.createBufferSource();s.buffer=nb;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=2500;f.Q.value=.6;s.connect(f);f.connect(out);s.start(0)}
    const buf=await c.startRendering();
    const off=Math.round((.15+si*secLen)*rate),a=buf.getChannelData(0),bb=buf.getChannelData(1);
    for(let i=0;i<a.length&&off+i<total;i++){L[off+i]+=a[i];R[off+i]+=bb[i]}
    if(onProg)onProg(si+1,sc.n);
  }
  return master(L,R,rate);
}

// ===== 4. 仕上げ（マスタリング）：コンプレッサー → 音量そろえ → ソフトクリップ → 終わりのフェード =====
const TARGET_LUFS=-20;
function biq(x,b0,b1,b2,a1,a2){const y=new Float32Array(x.length);let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=b0*x[i]+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v}return y}
function kweight(x,fs){
  // BS.1770 の2段フィルター（任意のサンプリング周波数用の式）
  let f0=1681.974450955533,G=3.999843853973347,Q=.7071752369554196,K=Math.tan(Math.PI*f0/fs),Vh=Math.pow(10,G/20),Vb=Math.pow(Vh,.4996667741545416),a0=1+K/Q+K*K;
  const s1=biq(x,(Vh+Vb*K/Q+K*K)/a0,2*(K*K-Vh)/a0,(Vh-Vb*K/Q+K*K)/a0,2*(K*K-1)/a0,(1-K/Q+K*K)/a0);
  f0=38.13547087602444;Q=.5003270373238773;K=Math.tan(Math.PI*f0/fs);const d=1+K/Q+K*K;
  return biq(s1,1/d,-2/d,1/d,2*(K*K-1)/d,(1-K/Q+K*K)/d);
}
function measureLUFS(L,R,fs){
  const a=kweight(L,fs),b=kweight(R,fs),blk=Math.floor(fs*.4),hop=Math.floor(fs*.1),z=[];
  for(let s=0;s+blk<=a.length;s+=hop){let e=0;for(let i=s;i<s+blk;i++)e+=a[i]*a[i]+b[i]*b[i];z.push(e/blk)}
  const ld=v=>-.691+10*Math.log10(v);let g=z.filter(v=>ld(v)>-70);if(!g.length)return -Infinity;
  const rel=ld(g.reduce((x,y)=>x+y,0)/g.length)-10;g=g.filter(v=>ld(v)>rel);return ld(g.reduce((x,y)=>x+y,0)/g.length);
}
function master(L,R,rate){
  const n=L.length,win=Math.floor(rate*.05);let acc=0;const env=new Float32Array(n);
  for(let i=0;i<n;i++){acc+=L[i]*L[i]+R[i]*R[i];if(i>=win)acc-=L[i-win]*L[i-win]+R[i-win]*R[i-win];env[i]=Math.sqrt(Math.max(0,acc)/(2*Math.min(i+1,win)))}
  let mx=0,sum=0,cnt=0;for(let i=0;i<n;i+=64){mx=Math.max(mx,env[i]);if(env[i]>1e-4){sum+=env[i];cnt++}}
  const avg=cnt?sum/cnt:1,thr=avg*1.4,ratio=3,atk=Math.exp(-1/(rate*.005)),relc=Math.exp(-1/(rate*.15));let g=1;
  for(let i=0;i<n;i++){const e=env[i];const want=e>thr?Math.pow(thr/e,1-1/ratio):1;g=want<g?atk*g+(1-atk)*want:relc*g+(1-relc)*want;L[i]*=g;R[i]*=g}
  // 体感の音量（LUFS、ITU-R BS.1770 の K 特性と 400ms ゲート）を -18 LUFS にそろえ、ピークは -1dB 以下にする
  const lufs=measureLUFS(L,R,rate),gain=isFinite(lufs)?Math.pow(10,(TARGET_LUFS-lufs)/20):1;
  const fo=Math.floor(rate*2.5),fi=Math.floor(rate*.02),ceil=Math.pow(10,-1.2/20),knee=ceil*.8;let peak=0;
  const lim=x=>{const a=Math.abs(x);if(a<=knee)return x;const y=knee+(ceil-knee)*Math.tanh((a-knee)/(ceil-knee));return Math.sign(x)*y};
  for(let i=0;i<n;i++){const f=(i<fi?i/fi:1)*(i>n-fo?(n-i)/fo:1);L[i]=lim(L[i]*gain)*f;R[i]=lim(R[i]*gain)*f;peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]))}
  return{L,R,rate,duration:n/rate,peak,gain};
}

// ===== 検査用：譜面が音楽のルールを守っているか数える =====
function check(sc){
  const L=sc.events.filter(e=>e.part==='lead').sort((a,b)=>a.si-b.si||a.t-b.t),root=sc.t.root,mode=sc.t.mode;
  let strong=0,strongOk=0,maxLeap=0,leaps7=0;
  for(let i=0;i<L.length;i++){const e=L[i],bar=e.si*4+Math.floor(e.t/4),cd=sc.chords[bar];const ch=[0,2,4,6].map(x=>sn(root,mode,cd+x)%12);
    const onBeat=Math.abs((e.t%2))<.02||Math.abs(e.t%2-2)<.02;if(onBeat){strong++;if(ch.slice(0,sc.S.voice==='7th'?4:3).includes(e.m%12))strongOk++}
    if(i){const d=Math.abs(e.m-L[i-1].m);maxLeap=Math.max(maxLeap,d);if(d>7)leaps7++}}
  const last=L[L.length-1];
  return{notes:L.length,strongBeats:strong,strongChordTone:strong?+(strongOk/strong).toFixed(3):1,maxLeap,leapsOver7:leaps7,lastIsTonic:last?last.m%12===root%12:null,lastChordIsI:sc.chords[sc.chords.length-1]===0};
}
return{measureLUFS,chooseStyle,compose,render,check,tod,STYLES,INST_JA,hash,rng,load,TH,fillStats,SUBS,INSTSETS,moodOf,LEADS};
})();
