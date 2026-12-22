'use strict';
(()=>{
 const client=window.sepsClient,$=id=>document.getElementById(id),endpoint=window.SEPS_CONFIG.url+'/functions/v1/customs-api';let profile=null,loaded=false;
 const status=text=>{$('auth-status').textContent=text;};
 async function staff(){const {data:{user},error}=await client.auth.getUser();if(error||!user)throw Error('Please sign in again.');const {data,error:issue}=await client.from('seps_staff').select('user_id,email,role,active').eq('user_id',user.id).maybeSingle();if(issue||!data?.active)throw Error('Active staff access is required.');return data;}
 window.sepsFetch=async(path,options={})=>{
  if(!profile)throw Error('Sign in to use the customs desk.');
  if(path==='/api/status')return new Response(JSON.stringify({researchConfigured:true,apiKeyRequired:false}));
  const {data:{session}}=await client.auth.getSession();if(!session)throw Error('Session expired. Sign out and sign in again.');
  const route=new URL(path,location.href),action=route.pathname.split('/').pop();
  const headers=new Headers(options.headers);headers.set('Authorization','Bearer '+session.access_token);headers.set('apikey',window.SEPS_CONFIG.publishableKey);
  const response=await fetch(endpoint+'/'+action,{...options,headers});
  if(response.status===401||response.status===403){$('customs-workspace').hidden=true;status('Your access has expired. Reload and sign in again.');$('login').hidden=false;$('login-form').hidden=true;$('forgot').hidden=true;profile=null;}
  return response;
 };
 function script(name){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=name+'?v=20261222-customs-seat-box6-4';s.onload=resolve;s.onerror=()=>reject(Error('Could not load the customs desk. Reload and try again.'));document.body.append(s);});}
 $('login-form').addEventListener('submit',async event=>{event.preventDefault();$('enter').disabled=true;status('Signing in…');try{const {error}=await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error)throw error;profile=await staff();$('password').value='';if(!loaded){for(const file of ['templates.js','vendor/pdf.min.js','vendor/tesseract.min.js','pdf-layout.js','invoice-exclusions.js','product-identity.js','automation.js','goods-review.js','review-navigation.js','visual-products.js','xml-tools.js','app.js','commodity-search.js'])await script(file);loaded=true;window.SepsCustomsVisionStatus?.refresh();}$('signedin-email').textContent=profile.email;$('login').hidden=true;$('customs-workspace').hidden=false;status('');}catch(error){profile=null;await client.auth.signOut({scope:'local'});status(error.message);}finally{$('enter').disabled=false;}});
 $('signout').onclick=async()=>{$('customs-workspace').hidden=true;profile=null;await client.auth.signOut({scope:'local'});location.reload();};
 $('forgot').onclick=async()=>{if(!$('email').value.trim()||!$('email').checkValidity()){status('Enter your work email first.');return;}$('forgot').disabled=true;try{const {error}=await client.auth.resetPasswordForEmail($('email').value.trim(),{redirectTo:new URL('/operations/auth.html',location.origin).href});if(error)throw error;status('If this account exists, a password reset email will arrive shortly.');}catch(e){status(e.message);}finally{$('forgot').disabled=false;}};
 status('Sign in with your invited staff account.');
})();
