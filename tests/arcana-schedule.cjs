// Discrete-event comparison only. No HTTP. First two calls are prerequisites.
const assert=require('node:assert/strict');
function replay(latency,workers,auto){
 let next=0;
 const end=Array(workers).fill(0), starts=[];
 for(let i=0;i<26;i++){
  if(auto&&i===4)next+=700;
  const k=end.indexOf(Math.min(...end));
  const t=Math.max(next,i<2?Math.max(...end):end[k]);
  starts.push(t);
  next=t+700;
  end[k]=t+latency;
  if(i===1)end.fill(end[k]);
 }
 assert(starts.slice(1).every((x,i)=>x-starts[i]>=700));
 return Math.max(...end);
}
for(const latency of [100,900]){
 for(const auto of [false,true]){
  const serial=replay(latency,1,auto),two=replay(latency,2,auto);
  if(latency===100)assert.equal(serial,two);
  console.log({latency,auto,serial,two});
 }
}
