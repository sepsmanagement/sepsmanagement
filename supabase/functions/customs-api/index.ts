// Authentication is performed here because the project uses ES256 user sessions.
// No user-provided metadata or browser-supplied staff ID is trusted.
import {createClient} from 'npm:@supabase/supabase-js@2.49.8';
import {createHandler} from './handler.mjs';
Deno.serve(createHandler(async(token:string)=>{
 const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_ANON_KEY');if(!url||!key)throw Error('Service not configured.');
 const client=createClient(url,key,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await client.auth.getUser(token);if(error||!user)return null;
 const {data:staff,error:issue}=await client.from('seps_staff').select('active').eq('user_id',user.id).maybeSingle();
 return {userId:user.id,active:!issue&&staff?.active===true};
}));
