'use strict';
(()=>{
 const client=window.sepsClient,$=id=>document.getElementById(id);
 let staff=null,loaded=false;
 const msg=s=>{$('auth-status').textContent=s;};
 async function validateStaff(){
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user)throw Error('Sign in again.');
  const {data:row,error:staffError}=await client.from('seps_staff').select('user_id,email,role,active').eq('user_id',user.id).maybeSingle();
  if(staffError||!row?.active)throw Error('An active SEPS staff account is required.');
  return row;
 }
 function lock(message='Sign in with your invited SEPS staff account.'){
  $('login').hidden=false;$('workspace').hidden=true;
  $('password').value='';msg(message);staff=null;
 }
 function loadScript(src){return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=()=>reject(Error('Could not load PDF reader. Reload this page.'));document.body.append(script);});}
 $('login-form').onsubmit=async event=>{
  event.preventDefault();$('enter').disabled=true;msg('Signing in…');
  try{
   const {error}=await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});
   if(error)throw error;
   staff=await validateStaff();
   if(!loaded){
    await loadScript('../customs/vendor/pdf.min.js');
    globalThis.pdfjsLib.GlobalWorkerOptions.workerSrc=new URL('../customs/vendor/pdf.worker.min.js',location.href).href;
    const app=await import('./app.mjs');app.init();loaded=true;
   }
   $('staff-email').textContent=staff.email;$('login').hidden=true;$('workspace').hidden=false;msg('');$('password').value='';
  }catch(error){lock(error.message);try{await client.auth.signOut({scope:'local'});}catch{}}
  finally{$('enter').disabled=false;}
 };
 $('signout').onclick=async()=>{lock('Signed out.');try{await client.auth.signOut({scope:'local'});}finally{location.reload();}};
 $('forgot').onclick=async()=>{
  if(!$('email').value.trim()||!$('email').checkValidity()){msg('Enter your work email first.');return;}
  $('forgot').disabled=true;
  try{const {error}=await client.auth.resetPasswordForEmail($('email').value.trim(),{redirectTo:new URL('/operations/auth.html',location.origin).href});if(error)throw error;msg('If the account exists, you will receive password reset instructions.');}
  catch(e){msg(e.message);}finally{$('forgot').disabled=false;}
 };
 client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'&&staff)lock('Session ended. Sign in again.');});
 lock();
})();