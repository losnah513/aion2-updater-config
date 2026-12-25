const fs = require('node:fs');
const read = file => fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
const binding = read('app/board/preview.js');

function spliceBlock(source, start, end, replacement) {
  const i=source.indexOf(start), j=source.indexOf(end,i);
  if(i<0 || j<0 || source.lastIndexOf(start)!==i) throw Error('Missing or ambiguous preview block: '+start);
  return source.slice(0,i)+replacement+source.slice(j);
}

// Reuse the PC labels and preview layout without replacing either app's
// character import, carousel, or selected-character rendering.
function arcana(source) {
  const web=read('arcana/js/skillSelector.js');
  const start=' function placeEmpty(empty){', end=' wideScreen.addEventListener';
  const index=web.indexOf(start);
  if(index<0)throw Error('Missing PC preview');
  const preview=web.slice(index,web.indexOf(end,index));
  const body=spliceBlock(preview," host.addEventListener('click',", ' skin.textContent+=',
    binding+" bindAlertServer(document.getElementById('arcanaPublicName'))\n bindPreviewLookup(host,()=>host.hasAttribute('data-empty'),change)\n");
  return spliceBlock(source,start,end,body);
}

function board(source) {
  source=spliceBlock(source,'  const packaged=!!window.KinojoBoardData;', '  function setPreview(',binding);
  source=spliceBlock(source,'    if(packaged){', '    for (const panel of area.querySelectorAll', '');
  source=spliceBlock(source,"      if(packaged)tabSlot.setAttribute", 'tabSlot.textContent=name;', '      ');
  source=spliceBlock(source,"  if(!packaged)$('workspace').addEventListener", '  const refresh=',
    "  bindAlertServer($('character'));\n  bindPreviewLookup(workspace,()=>workspace.classList.contains('empty'),change,top);\n");
  if(!source.includes("$('compare').hidden = packaged;")) throw Error('Packaged controls changed');
  return source.replace("$('compare').hidden = packaged;", "$('compare').hidden = false;");
}

module.exports={arcana,board};
if(require.main===module)process.stdout.write(arcana(fs.readFileSync(0,'utf8')));
