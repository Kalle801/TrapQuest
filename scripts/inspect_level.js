// Detailed inspection of a specific level
'use strict';
const TILE = 24;
const LEVEL_W = 50;
const LEVEL_H = 16;
const PLAYER_W = 18;
const PLAYER_H = 22;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const T_EMPTY = 0, T_SOLID = 1, T_PLATFORM = 2, T_DECO = 3, T_GOAL = 4, T_CHECK = 5;
const TRAP_GAP_RULES = { spike_up:3, spike_down:3, spike_hidden:4, spike_moving_h:5, spike_moving_v:5, saw:3, saw_moving:5, arrow:5, falling_block:4, fake_platform:4, lava:5, bouncer:6, flyer:5, laser:5, crusher:5, tnt:4, ice:2 };
function trapTooClose(traps,x,type){const m=TRAP_GAP_RULES[type]??3;for(const t of traps){if(Math.abs((t.x-x*TILE)/TILE)<m)return true;}return false;}
function pathIsFlat(p,a,b){a=Math.max(1,a);b=Math.min(p.length-2,b);if(b<=a)return true;const base=p[a];for(let x=a+1;x<=b;x++)if(Math.abs(p[x]-base)>1)return false;return true;}
function safeSawPlacement(p,x){if(x<1||x>=p.length-1)return false;if(p[x-1]>p[x])return false;if(p[x+1]<p[x])return false;return true;}
function safeCrusherPlacement(p,x){if(x<2||x>=p.length-2)return false;const b=p[x];for(let dx=-2;dx<=2;dx++){if(p[x+dx]!==b)return false;}return true;}
function safeJumpableHazard(p,x){if(x<1||x>=p.length-1)return false;if(p[x-1]<p[x]-1)return false;if(p[x+1]<p[x])return false;return true;}
function safeMovingTrap(p,x,r){return pathIsFlat(p,x-r,x+r);}

function generateLevel(index) {
  const seed=(index+1)*9301+49297; const rng=mulberry32(seed);
  const W=LEVEL_W, H=LEVEL_H; const tiles=[]; for(let y=0;y<H;y++){tiles[y]=[];for(let x=0;x<W;x++)tiles[y][x]=T_EMPTY;}
  const difficulty=Math.min(10,1+Math.floor(index/11)); const stage=Math.floor(index/11);
  const isBossLevel=(index+1)%10===0&&index<90;
  for(let x=0;x<W;x++){tiles[H-1][x]=T_SOLID;tiles[0][x]=T_SOLID;}
  for(let y=0;y<H;y++){tiles[y][0]=T_SOLID;tiles[y][W-1]=T_SOLID;}
  const pathY=new Array(W).fill(H-2); let cy=H-2;
  for(let x=1;x<W-1;x++){pathY[x]=cy;const r=rng();if(r<0.18&&cy>4)cy-=1;else if(r<0.30&&cy>5)cy-=2;else if(r<0.45&&cy<H-3)cy+=1;else if(r<0.55&&cy<H-4)cy+=2;pathY[x]=cy;}
  for(let x=1;x<W-1;x++){const py=pathY[x];tiles[py][x]=T_EMPTY;if(py+1<H-1)tiles[py+1][x]=T_SOLID;}
  const decoCount=6+stage*2+Math.floor(rng()*4);
  for(let i=0;i<decoCount;i++){const x=2+Math.floor(rng()*(W-4));const y=2+Math.floor(rng()*(H-4));if(Math.abs(y-pathY[x])<=5)continue;if(tiles[y][x]===T_EMPTY)tiles[y][x]=T_SOLID;}
  const platCount=3+stage;
  for(let i=0;i<platCount;i++){const x=3+Math.floor(rng()*(W-6));const len=2+Math.floor(rng()*3);const y=3+Math.floor(rng()*(H-6));let blocked=false;for(let dx=0;dx<len;dx++){const xx=x+dx;if(xx>=W-1)break;if(Math.abs(y-pathY[xx])<=2){blocked=true;break;}}if(blocked)continue;for(let dx=0;dx<len;dx++){const xx=x+dx;if(xx>=W-1)break;tiles[y][xx]=T_PLATFORM;}}
  const goalX=W-2; const goalY=pathY[goalX]; tiles[goalY][goalX]=T_GOAL;
  const startX=1; const startY=pathY[1];
  const traps=[]; let trapId=1;
  const trapPool=['spike_up'];
  if(stage>=1)trapPool.push('spike_hidden','spike_moving_h');
  if(stage>=2)trapPool.push('saw','arrow','falling_block');
  if(stage>=3)trapPool.push('spike_moving_v','fake_platform','bouncer');
  if(stage>=4)trapPool.push('saw_moving','flyer','lava');
  if(stage>=5)trapPool.push('laser','crusher','tnt');
  if(stage>=6)trapPool.push('spike_down');
  if(stage>=7)trapPool.push('ice');
  const trapCount=isBossLevel?Math.min(8,3+Math.floor(rng()*4)):Math.min(24,5+stage*2+Math.floor(rng()*4));
  let placedTraps=0; let safety=0;
  while(placedTraps<trapCount&&safety<600){safety++;const x=2+Math.floor(rng()*(W-4));const y=pathY[x];const t=trapPool[Math.floor(rng()*trapPool.length)];if(x<=4||x>=W-4)continue;if(trapTooClose(traps,x,t))continue;
    switch(t){
      case 'spike_up': if(y-1<1)break; if(!safeJumpableHazard(pathY,x))break; traps.push({id:trapId++,type:'spike_up',x:x*TILE,y:y*TILE,w:TILE,h:TILE,t:0}); placedTraps++; break;
      case 'spike_down': {const sy=y-3; if(sy<1)break; if(!safeSawPlacement(pathY,x))break; traps.push({id:trapId++,type:'spike_down',x:x*TILE,y:sy*TILE,w:TILE,h:TILE}); placedTraps++; break;}
      case 'spike_hidden': if(traps.some(tr=>tr.type==='spike_hidden'&&tr.x===x*TILE))break; if(!safeJumpableHazard(pathY,x))break; traps.push({id:trapId++,type:'spike_hidden',x:x*TILE,y:y*TILE,w:TILE,h:TILE,t:0,triggered:false,data:{triggerDist:2.5*TILE}}); placedTraps++; break;
      case 'spike_moving_h': {const range=3+Math.floor(rng()*2); if(!safeMovingTrap(pathY,x,range))break; traps.push({id:trapId++,type:'spike_moving_h',x:x*TILE,y:y*TILE,w:TILE,h:TILE,vx:(rng()<0.5?-1:1)*(1.5+difficulty*0.25),pathMinX:Math.max(1,x-range)*TILE,pathMaxX:Math.min(W-2,x+range)*TILE,t:0,dir:1}); placedTraps++; break;}
      case 'spike_moving_v': {const range=2+Math.floor(rng()*2); if(!safeMovingTrap(pathY,x,1))break; traps.push({id:trapId++,type:'spike_moving_v',x:x*TILE,y:y*TILE,w:TILE,h:TILE,vy:(rng()<0.5?-1:1)*(1.5+difficulty*0.25),pathMinY:Math.max(2,y-range)*TILE,pathMaxY:Math.min(H-2,y+range)*TILE,t:0,dir:1}); placedTraps++; break;}
      case 'saw': {const sy=y-2; if(sy<2)break; if(!safeSawPlacement(pathY,x))break; traps.push({id:trapId++,type:'saw',x:x*TILE,y:sy*TILE,w:TILE*1.4,h:TILE*1.4,t:0}); placedTraps++; break;}
      case 'saw_moving': {const range=3+Math.floor(rng()*2); if(!safeMovingTrap(pathY,x,range))break; traps.push({id:trapId++,type:'saw_moving',x:x*TILE,y:y*TILE,w:TILE*1.4,h:TILE*1.4,vx:(rng()<0.5?-1:1)*(1.2+difficulty*0.2),pathMinX:Math.max(1,x-range)*TILE,pathMaxX:Math.min(W-2,x+range)*TILE,t:0,dir:1}); placedTraps++; break;}
      case 'arrow': {const sy=y-3; if(sy<1)break; traps.push({id:trapId++,type:'arrow',x:x*TILE,y:sy*TILE,w:TILE,h:TILE,t:rng()*2,data:{interval:Math.max(1.4,1.8-difficulty*0.05),projectileVx:0,projectileVy:4+difficulty*0.3}}); placedTraps++; break;}
      case 'falling_block': {const sy=y-3; if(sy<1)break; if(!safeJumpableHazard(pathY,x))break; traps.push({id:trapId++,type:'falling_block',x:x*TILE,y:sy*TILE,w:TILE,h:TILE,t:0,triggered:false,vy:0,data:{triggerDist:2*TILE,fallSpeed:5+difficulty*0.3}}); placedTraps++; break;}
      case 'fake_platform': if(y+2>=H-1)break; if(!safeSawPlacement(pathY,x))break; if(tiles[y+1][x]===T_SOLID)tiles[y+1][x]=T_EMPTY; traps.push({id:trapId++,type:'fake_platform',x:x*TILE,y:y*TILE,w:TILE,h:TILE,t:0,triggered:false,data:{timeout:0.6}}); placedTraps++; break;
      case 'bouncer': {const range=2+Math.floor(rng()*3); if(!safeMovingTrap(pathY,x,range))break; traps.push({id:trapId++,type:'bouncer',x:x*TILE,y:y*TILE-TILE,w:TILE*0.9,h:TILE*0.9,vx:(rng()<0.5?-1:1)*(1.5+difficulty*0.2),pathMinX:Math.max(1,x-range)*TILE,pathMaxX:Math.min(W-2,x+range)*TILE,t:0,dir:1}); placedTraps++; break;}
      case 'flyer': {const sy=y-2; if(sy<2)break; traps.push({id:trapId++,type:'flyer',x:x*TILE,y:sy*TILE,w:TILE*0.9,h:TILE*0.9,vx:0,t:0,data:{speed:1+difficulty*0.15,amp:TILE*0.5}}); placedTraps++; break;}
      case 'lava': if(!safeJumpableHazard(pathY,x))break; if(tiles[y+1][x]===T_SOLID&&x>5&&x<W-5){tiles[y+1][x]=T_EMPTY;traps.push({id:trapId++,type:'lava',x:x*TILE,y:(y+1)*TILE,w:TILE,h:TILE});placedTraps++;} break;
      case 'laser': {const sy=y-2; if(sy<2)break; if(!safeSawPlacement(pathY,x))break; traps.push({id:trapId++,type:'laser',x:x*TILE,y:sy*TILE,w:TILE*5,h:4,t:rng()*2,data:{interval:Math.max(1.6,2.2-difficulty*0.05),onDuration:0.8}}); placedTraps++; break;}
      case 'crusher': {const sy=y-4; if(sy<1)break; if(!safeCrusherPlacement(pathY,x))break; traps.push({id:trapId++,type:'crusher',x:x*TILE,y:sy*TILE,w:TILE,h:TILE*2,t:rng()*2,pathMaxY:y*TILE,vy:0,data:{interval:Math.max(1.8,2.4-difficulty*0.05),smashSpeed:9+difficulty*0.3}}); placedTraps++; break;}
      case 'tnt': if(!safeJumpableHazard(pathY,x))break; traps.push({id:trapId++,type:'tnt',x:x*TILE,y:y*TILE,w:TILE,h:TILE,t:0,triggered:false,data:{fuse:0.8,radius:TILE*2}}); placedTraps++; break;
      case 'ice': if(tiles[y+1][x]===T_SOLID){traps.push({id:trapId++,type:'ice',x:x*TILE,y:y*TILE,w:TILE,h:4});placedTraps++;} break;
    }
  }
  return {index,widthTiles:W,heightTiles:H,tiles,playerStart:{x:startX*TILE,y:(startY-1)*TILE},goal:{x:goalX*TILE,y:(goalY-1)*TILE,w:TILE,h:TILE},traps,pathY,isBossLevel,difficulty};
}

function tileAt(level,tx,ty){if(ty<0||ty>=level.heightTiles)return T_EMPTY;if(tx<0||tx>=level.widthTiles)return T_SOLID;return level.tiles[ty][tx];}
function isSolid(level,tx,ty){return tileAt(level,tx,ty)===T_SOLID;}

function getBlockingRects(level){
  const rects=[];
  for(const tr of level.traps){
    if(tr.x<-1000)continue;
    switch(tr.type){
      case 'spike_up': case 'spike_down': case 'saw': case 'lava': case 'tnt': case 'spike_hidden':
        rects.push({x:tr.x,y:tr.y,w:tr.w,h:tr.h,kind:'static',type:tr.type}); break;
      case 'spike_moving_h': case 'saw_moving': case 'bouncer': case 'spike_moving_v': case 'flyer':
        rects.push({x:tr.x,y:tr.y,w:tr.w,h:tr.h,kind:'moving',type:tr.type}); break;
      case 'falling_block':
        rects.push({x:tr.x,y:tr.y,w:tr.w,h:tr.h,kind:'static',type:tr.type}); break;
      case 'crusher':
        rects.push({x:tr.x,y:tr.y,w:tr.w,h:tr.h,kind:'static',type:tr.type}); break;
    }
  }
  return rects;
}
function rectsOverlap(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;}

function playerRectAt(tx,ty){return {x:tx*TILE+3,y:(ty+1)*TILE-PLAYER_H,w:PLAYER_W,h:PLAYER_H};}

function isSafeStand(level,blockingRects,tx,ty){
  if(!isSolid(level,tx,ty+1))return false;
  if(tileAt(level,tx,ty)===T_SOLID)return false;
  const pr=playerRectAt(tx,ty);
  for(const r of blockingRects){if(rectsOverlap(pr,r))return false;}
  return true;
}

// Print a visualization of the level showing player-reachable tiles
function visualize(level, reachableSet) {
  const W = level.widthTiles, H = level.heightTiles;
  const grid = [];
  for (let y = 0; y < H; y++) grid.push(new Array(W).fill(' '));

  // Solid tiles
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (level.tiles[y][x] === T_SOLID) grid[y][x] = '#';
    else if (level.tiles[y][x] === T_PLATFORM) grid[y][x] = '-';
    else if (level.tiles[y][x] === T_GOAL) grid[y][x] = 'G';
  }
  // Path
  for (let x = 0; x < W; x++) {
    const py = level.pathY[x];
    if (grid[py][x] === ' ') grid[py][x] = '.';
  }
  // Traps
  for (const tr of level.traps) {
    const tx = Math.floor(tr.x / TILE);
    const ty = Math.floor(tr.y / TILE);
    const sym = {
      spike_up: 'S', spike_down: 'v', spike_hidden: 'h', spike_moving_h: 'M',
      spike_moving_v: 'V', saw: 'O', saw_moving: 'o', arrow: 'A',
      falling_block: 'F', fake_platform: 'p', lava: 'L', bouncer: 'B',
      flyer: 'f', laser: 'l', crusher: 'C', tnt: 'T', ice: 'I',
    }[tr.type] || '?';
    if (ty >= 0 && ty < H && tx >= 0 && tx < W) grid[ty][tx] = sym;
  }
  // Player start
  const sx = Math.floor(level.playerStart.x / TILE);
  const sy = Math.floor((level.playerStart.y + PLAYER_H) / TILE) - 1;
  grid[sy][sx] = 'P';

  // Mark reachable tiles
  for (const key of reachableSet) {
    const [tx, ty] = key.split(',').map(Number);
    if (grid[ty][tx] === '.' || grid[ty][tx] === ' ') grid[ty][tx] = 'R';
  }

  // Print column numbers
  let header = '   ';
  for (let x = 0; x < W; x++) header += (x % 10);
  console.log(header);
  for (let y = 0; y < H; y++) {
    let line = (y < 10 ? ' ' : '') + y + ' ';
    for (let x = 0; x < W; x++) line += grid[y][x];
    console.log(line);
  }
}

const JUMP_RANGE_X = 6;
const JUMP_RANGE_Y = 4;

function jumpTrajectoryClear(level,blockingRects,tx1,ty1,tx2,ty2,debug){
  const riseUp=Math.max(0,ty1-ty2);
  const arcOptions=[Math.max(2,riseUp+1),Math.max(2,riseUp+2),4];
  for(const arcHeight of arcOptions){
    if(trajectoryClearAt(level,blockingRects,tx1,ty1,tx2,ty2,arcHeight,debug))return true;
  }
  return false;
}

function trajectoryClearAt(level,blockingRects,tx1,ty1,tx2,ty2,arcHeight,debug){
  const steps=24;
  for(let i=1;i<steps;i++){
    const t=i/steps;
    const tx=tx1+(tx2-tx1)*t;
    const ty=ty1+(ty2-ty1)*t-4*arcHeight*t*(1-t);
    const px=tx*TILE+3;
    const py=(ty+1)*TILE-PLAYER_H;
    const pr={x:px,y:py,w:PLAYER_W,h:PLAYER_H};
    const txL=Math.floor(px/TILE),txR=Math.floor((px+PLAYER_W-1)/TILE);
    const tyT=Math.floor(py/TILE),tyB=Math.floor((py+PLAYER_H-1)/TILE);
    for(let xx=txL;xx<=txR;xx++)for(let yy=tyT;yy<=tyB;yy++){
      if(isSolid(level,xx,yy)){
        if(debug)console.log(`    [arc=${arcHeight}] t=${t.toFixed(2)}: SOLID at (${xx},${yy})`);
        return false;
      }
    }
    for(const r of blockingRects){
      if(rectsOverlap(pr,r)){
        if(debug)console.log(`    [arc=${arcHeight}] t=${t.toFixed(2)}: trap ${r.type} overlap (player=[${pr.x.toFixed(0)},${pr.y.toFixed(0)}] trap=[${r.x},${r.y},${r.w},${r.h}])`);
        return false;
      }
    }
  }
  if(debug)console.log(`    [arc=${arcHeight}] CLEAR`);
  return true;
}

function isLevelSolvable(level){
  const blockingRects=getBlockingRects(level);
  const W=level.widthTiles,H=level.heightTiles;
  const pathY=level.pathY;
  const startTx=1,startTy=pathY[1];
  const goalTx=W-2,goalTy=pathY[goalTx];
  if(!isSafeStand(level,blockingRects,startTx,startTy))return {solvable:false,reason:'Start position is unsafe',visited:new Set()};
  const visited=new Set();
  const queue=[{tx:startTx,ty:startTy}];
  visited.add(`${startTx},${startTy}`);
  let maxTx=startTx;
  while(queue.length){
    const{tx,ty}=queue.shift();
    if(tx===goalTx)return {solvable:true,maxTx:tx,visited};
    if(tx>maxTx)maxTx=tx;
    for(const dir of[-1,1]){
      const ntx=tx+dir;
      if(ntx<1||ntx>=W-1)continue;
      for(let dy=-2;dy<=2;dy++){
        const nty=ty+dy;
        if(nty<1||nty>=H-1)continue;
        const key=`${ntx},${nty}`;
        if(visited.has(key))continue;
        if(!isSolid(level,ntx,nty+1))continue;
        if(tileAt(level,ntx,nty)===T_SOLID)continue;
        if(!isSafeStand(level,blockingRects,ntx,nty))continue;
        if(Math.abs(dy)>=2){if(!jumpTrajectoryClear(level,blockingRects,tx,ty,ntx,nty))continue;}
        visited.add(key);
        queue.push({tx:ntx,ty:nty});
      }
    }
    for(let dx=-JUMP_RANGE_X;dx<=JUMP_RANGE_X;dx++){
      for(let dy=-JUMP_RANGE_Y;dy<=JUMP_RANGE_Y;dy++){
        if(dx===0&&dy===0)continue;
        if(Math.abs(dx)<=1&&Math.abs(dy)<=2)continue;
        const ntx=tx+dx,nty=ty+dy;
        if(ntx<1||ntx>=W-1)continue;
        if(nty<1||nty>=H-1)continue;
        const key=`${ntx},${nty}`;
        if(visited.has(key))continue;
        if(!isSolid(level,ntx,nty+1))continue;
        if(tileAt(level,ntx,nty)===T_SOLID)continue;
        if(!isSafeStand(level,blockingRects,ntx,nty))continue;
        if(!jumpTrajectoryClear(level,blockingRects,tx,ty,ntx,nty))continue;
        visited.add(key);
        queue.push({tx:ntx,ty:nty});
      }
    }
    for(let dy=1;dy<H;dy++){
      const nty=ty+dy;
      if(nty>=H-1)break;
      const ntx=tx;
      const key=`${ntx},${nty}`;
      if(tileAt(level,ntx,nty)===T_SOLID)break;
      if(!isSolid(level,ntx,nty+1))continue;
      if(visited.has(key))continue;
      if(!isSafeStand(level,blockingRects,ntx,nty))continue;
      visited.add(key);
      queue.push({tx:ntx,ty:nty});
      break;
    }
  }
  return {solvable:false,reason:'Goal unreachable',maxTx,visited};
}

// Inspect a specific level
const levelIdx = parseInt(process.argv[2]) || 26;
const level = generateLevel(levelIdx);

console.log(`\n=== Level ${levelIdx + 1} ===`);
console.log(`Path: [${level.pathY.join(', ')}]`);
console.log(`Player start: (${Math.floor(level.playerStart.x/TILE)}, ${level.pathY[1]})`);
console.log(`Goal: (${Math.floor(level.goal.x/TILE)}, ${level.pathY[level.widthTiles-2]})`);
console.log(`\nTraps:`);
for (const tr of level.traps) {
  const tx = Math.floor(tr.x / TILE);
  const ty = Math.floor(tr.y / TILE);
  console.log(`  ${tr.type.padEnd(18)} tx=${tx} ty=${ty} pathY[tx]=${level.pathY[tx]} (px y=${tr.y})`);
}

const result = isLevelSolvable(level);
console.log(`\nSolvable: ${result.solvable ? 'YES' : 'NO — ' + result.reason}`);
console.log(`Max x reached: ${result.maxTx}`);

console.log(`\n=== Level visualization ===`);
console.log(`Legend: # solid, . path, P start, G goal, R reachable, others = traps`);
visualize(level, result.visited || new Set());

// Print traps near the max x reached
console.log(`\n=== Blocking analysis near max x = ${result.maxTx} ===`);
for (let x = Math.max(0, (result.maxTx || 0) - 3); x <= Math.min(level.widthTiles - 1, (result.maxTx || 0) + 5); x++) {
  const trapsHere = level.traps.filter(tr => Math.floor(tr.x / TILE) === x);
  console.log(`  tx=${x}: pathY=${level.pathY[x]}, traps: ${trapsHere.map(t => t.type).join(',') || 'none'}`);
}

// Diagnose: try jumps from the last reachable tile to nearby tiles
console.log(`\n=== Diagnosing stuck at max x = ${result.maxTx} ===`);
const stuckX = result.maxTx;
// Find a reachable tile at x = stuckX
let stuckTile = null;
for (const key of result.visited) {
  const [tx, ty] = key.split(',').map(Number);
  if (tx === stuckX) { stuckTile = { tx, ty }; break; }
}
if (stuckTile) {
  console.log(`Last reachable tile: (${stuckTile.tx}, ${stuckTile.ty})`);
  const br = getBlockingRects(level);
  // Try ALL jumps within range from the stuck tile
  console.log(`\nAll possible jumps from (${stuckTile.tx}, ${stuckTile.ty}):`);
  for (let dx = -6; dx <= 6; dx++) {
    for (let dy = -4; dy <= 4; dy++) {
      if (dx === 0 && dy === 0) continue;
      const ntx = stuckTile.tx + dx;
      const nty = stuckTile.ty + dy;
      if (ntx < 1 || ntx >= level.widthTiles - 1) continue;
      if (nty < 1 || nty >= level.heightTiles - 1) continue;
      const safe = isSafeStand(level, br, ntx, nty);
      if (!safe) continue;
      const clear = jumpTrajectoryClear(level, br, stuckTile.tx, stuckTile.ty, ntx, nty, false);
      if (clear) {
        console.log(`  CAN jump to (${ntx}, ${nty}) [pathY=${level.pathY[ntx]}]`);
      } else {
        // Debug the failure
        console.log(`  BLOCKED jump to (${ntx}, ${nty}):`);
        jumpTrajectoryClear(level, br, stuckTile.tx, stuckTile.ty, ntx, nty, true);
      }
    }
  }
}

// Print path values around stuck x
console.log(`\nPath values around stuck x:`);
for (let x = Math.max(0, stuckX - 2); x <= Math.min(level.widthTiles - 1, stuckX + 5); x++) {
  console.log(`  tx=${x}: pathY=${level.pathY[x]}, tile(pathY)=${level.tiles[level.pathY[x]][x] === T_SOLID ? 'SOLID' : 'empty'}, tile(pathY+1)=${level.tiles[level.pathY[x]+1] && level.tiles[level.pathY[x]+1][x] === T_SOLID ? 'SOLID' : 'empty'}`);
}
