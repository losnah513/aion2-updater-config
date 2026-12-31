'use strict';
// The anonymous home uses a static illustration. Exercise the member campaign
// template separately without creating a session or loading any member RPC.
module.exports=async page=>{
 await page.waitForSelector('.kinojo-page-content .guest-home .guest-image img');
 await page.evaluate(()=>{
  const guest=document.querySelector('.guest-home');
  const tpl=document.getElementById('memberHome');
  if(!tpl||guest.querySelectorAll('a').length!==3||document.querySelector('#kinojo-main-banner-image'))throw Error('Unexpected guest home');
  guest.replaceWith(tpl.content.cloneNode(true));
  window.dispatchEvent(new Event('kinojo:member-banner'));
 });
};
