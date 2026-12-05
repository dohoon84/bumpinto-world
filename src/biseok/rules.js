export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const rad=x=>x*Math.PI/180;
export function direction(t,period=3000){const phase=((t%period)+period)%period/period;return phase<.5?-20+80*phase:60-80*phase;}
export function launchSpeed(range,height,angle=45,g=9.81){const a=rad(angle);return Math.sqrt(g*range**2/(2*Math.cos(a)**2*(height+range*Math.tan(a))));}
export function roundResult(player,cpu){return player===cpu?'rematch':player?'player':'cpu';}
export function advanceMatch(wins,player,cpu,winsRequired=2){
 const roundWinner=roundResult(player,cpu);
 if(roundWinner==='rematch')return {wins,roundWinner,matchWinner:null};
 const next={...wins,[roundWinner]:wins[roundWinner]+1};
 return {wins:next,roundWinner,matchWinner:next[roundWinner]>=winsRequired?roundWinner:null};
}
export function aim(dx,dy,width,height){return {power:clamp(dy/(height*.19)*100,0,100),angle:clamp(40+dx/(width*.29)*20,20,60)};}

// Toppling requires sustained tilt and actual ground contact, not displacement.
export function toppleDuration(previous,upY,grounded,dt,minDegrees=75){return grounded&&upY<=Math.cos(rad(minDegrees))?previous+dt:0;}
