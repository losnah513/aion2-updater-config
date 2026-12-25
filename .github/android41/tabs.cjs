const fs=require('fs');
module.exports=function tabs(html){
 if(html.includes('class="tabIcon '))return html;
 const once=(a,b)=>{if(html.split(a).length!==2)throw Error('Unexpected navigation '+a);html=html.replace(a,()=>b)};
 once(',nav button.on):enabled','):enabled');
 once("I(['bell','gem','board'][i])+s",`'<span class="tabIcon tabIcon'+i+'" aria-hidden="true"></span>'+s`);
 once('<body>','<style id="tabArt">'+fs.readFileSync(__dirname+'/tabs.css','utf8').replaceAll('\\r\\n','\\n')+'</style><body>');
 return html;
};
if(require.main===module)process.stdout.write(module.exports(fs.readFileSync(0,'utf8')));
