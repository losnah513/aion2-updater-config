const assert=require('node:assert/strict');
const fs=require('node:fs');
const dir=__dirname+'/../daevanion/data/';
const boards=require(dir+'boards.json');
let checked=0;
for(const file of fs.readdirSync(dir).filter(x=>x.endsWith('.json')&&x!=='boards.json')){
  const data=require(dir+file);
  assert.equal(data.modes.length,2);
  for(const {paths,picks} of data.modes){
    const costs=paths.map((list,i)=>{
      const board=boards[i];
      const byId=new Map(board.nodes.map(n=>[n.p,n]));
      const neighbors=new Map(board.nodes.map(n=>[n.p,[]]));
      for(const [x,y] of board.links){
        neighbors.get(x).push(y);neighbors.get(y).push(x);
      }
      return list.map(value=>{
        const seen=new Set([113]);
        let cost=0;
        for(const p of Buffer.from(value,'base64')){
          assert(!seen.has(p)&&neighbors.get(p).some(q=>seen.has(q)));
          cost+=byId.get(p).cost;
          seen.add(p);
        }
        return cost;
      });
    });
    assert.equal(picks.length,838);
    picks.forEach((indices,budget)=>{
      assert.equal(indices.length,5);
      assert.equal(indices.reduce((v,k,i)=>v+costs[i][k],0),budget);
      checked++;
    });
  }
}
assert.equal(checked,15084);
console.log('Verified',checked,'Daevanion plans');
