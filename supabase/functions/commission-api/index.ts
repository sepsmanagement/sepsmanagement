import {createClient} from 'npm:@supabase/supabase-js@2.49.8';
import {createHandler} from './handler.mjs';
const fail=(message:string,status:number)=>Object.assign(new Error(message),{status});
Deno.serve(createHandler(async(token:string)=>{
 const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_ANON_KEY');if(!url||!key)throw Error('Service not configured.');
 const client=createClient(url,key,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await client.auth.getUser(token);if(error||!user)return null;
 const {data:staff,error:issue}=await client.from('seps_staff').select('user_id,active,role').eq('user_id',user.id).maybeSingle();if(issue||!staff?.active)return {userId:user.id,active:false};
 const {data:config,error:settingsError}=await client.from('seps_commission_settings').select('config').eq('singleton',true).single();if(settingsError)throw Error('Invoice settings unavailable.');return {userId:user.id,active:true,role:staff.role,settings:config.config};
},async({id,revision,document,actor}:any)=>{
 const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!url||!key)throw Error('Storage unavailable.');const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const patch={invoice_no:document.invoiceNo,voyage:document.voyage,arrival_date:document.arrivalDate,invoice_date:document.invoiceDate,status:document.status,total_cents:document.totals.totalCents,document,updated_by:actor.userId};
 let result;if(id){const {data:previous,error}=await admin.from('seps_commission_invoices').select('id,created_by,revision').eq('id',id).maybeSingle();if(error)throw error;if(!previous)throw fail('Invoice not found.',404);if(previous.created_by!==actor.userId&&actor.role!=='admin')throw fail('Only the invoice creator or an administrator can revise this invoice.',403);if(previous.revision!==revision)throw fail('This invoice was changed by another staff member. Reopen the latest version before saving.',409);result=await admin.from('seps_commission_invoices').update({...patch,revision:revision+1}).eq('id',id).eq('revision',revision).select().maybeSingle();if(!result.error&&!result.data)throw fail('Invoice revision conflict. Reopen the latest version.',409);
 }else result=await admin.from('seps_commission_invoices').insert({...patch,created_by:actor.userId,revision:1}).select().single();
 if(result.error){if(result.error.code==='23505'&&/warehouse/i.test(result.error.message||''))throw fail(result.error.message||'Warehouse rent for this month is already assigned to another invoice. Uncheck the warehouse charge and save again.',409);if(result.error.code==='22023')throw fail(result.error.message,400);if(result.error.code==='23505')throw fail('That invoice number already exists. Open the saved invoice or choose another number.',409);throw result.error;}return result.data;
}));
