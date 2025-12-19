{/* <script> */}
// finger_main_move.js
/* ========= ユーティリティ ========= */
const dist = (a,b)=>Math.hypot(a.x-b.x, a.y-b.y);
const now  = ()=>performance.now();

/* ========= DOM ========= */
const video  = document.getElementById("video");
const cursor = document.getElementById("cursor");

/* ========= カメラ ========= */
navigator.mediaDevices.getUserMedia({
  video:{ width:640, height:480, frameRate:30 }
}).then(s=> video.srcObject = s);

/* ========= カーソル状態 ========= */
let cx = innerWidth/2, cy = innerHeight/2;
let tx = cx, ty = cy;

/* 調整パラメータ */
const SMOOTH = 0.22;
const GAIN   = 1.15;
const DEAD   = 1;

/* ========= 状態 ========= */
let dragging = false;
let invisible = false;
let lastToggle = 0;

/* ========= 拍手 ========= */
let clap = false;
let clapCount = 0;
let lastClap = 0;

/* ========= MediaPipe ========= */
const hands = new Hands({
  locateFile: f =>
    `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4/${f}`
});

hands.setOptions({
  maxNumHands: 2,
  modelComplexity: 1,
  minDetectionConfidence: 0.7,
  minTrackingConfidence: 0.7,
  selfieMode: true
});

/* ========= メイン ========= */
hands.onResults(res=>{
  if(!res.multiHandLandmarks?.length) return;

  /* ===== 拍手クリック ===== */
  if(res.multiHandLandmarks.length === 2){
    const d = dist(
      res.multiHandLandmarks[0][0],
      res.multiHandLandmarks[1][0]
    );

    if(d < 0.08 && !clap) clap = true;

    if(d >= 0.08 && clap){
      clap = false;
      const t = now();
      if(t - lastClap > 800) clapCount = 0;
      clapCount++;
      lastClap = t;

      const el = document.elementFromPoint(cx, cy);
      if(clapCount === 2){
        el?.dispatchEvent(new MouseEvent("click",{bubbles:true}));
      }
      if(clapCount === 4){
        el?.dispatchEvent(new MouseEvent("dblclick",{bubbles:true}));
        clapCount = 0;
      }
    }
  }

  /* ===== 片手操作 ===== */
  const lm = res.multiHandLandmarks[0];
  if(!lm[8]) return;

  /* 絶対座標 */
  tx = lm[8].x * innerWidth;
  ty = lm[8].y * innerHeight;

  /* 速度依存補正 */
  const vx = Math.abs(tx - cx);
  const vy = Math.abs(ty - cy);
  const speed = Math.min(3, (vx + vy) / 40);

  cx += (tx - cx) * SMOOTH * (1 + speed * 0.4) * GAIN;
  cy += (ty - cy) * SMOOTH * (1 + speed * 0.4) * GAIN;

  /* ジッター除去 */
  if(Math.abs(tx - cx) < DEAD) cx = tx;
  if(Math.abs(ty - cy) < DEAD) cy = ty;

  cx = Math.max(0, Math.min(innerWidth , cx));
  cy = Math.max(0, Math.min(innerHeight, cy));

  cursor.style.left = cx + "px";
  cursor.style.top  = cy + "px";

  const el = document.elementFromPoint(cx, cy);

  /* ===== ピンチドラッグ ===== */
  const pinch = dist(lm[4], lm[8]) < 0.04;

  if(pinch && !dragging){
    dragging = true;
    el?.dispatchEvent(new MouseEvent("mousedown",{bubbles:true}));
  }
  if(!pinch && dragging){
    dragging = false;
    el?.dispatchEvent(new MouseEvent("mouseup",{bubbles:true}));
  }

  /* ===== カーソル不可視トグル（誤爆防止） ===== */
  if(dist(lm[4], lm[12]) < 0.03){
    const t = now();
    if(t - lastToggle > 800){
      invisible = !invisible;
      cursor.classList.toggle("hidden", invisible);
      lastToggle = t;
    }
  }
});

/* ========= カメラ ========= */
const cam = new Camera(video,{
  onFrame: async ()=> hands.send({image: video}),
  width:640,
  height:480
});

cam.start();
// </script>