"use strict";
const ROOT="https://zfnnznhzgffaynpicxeg.supabase.co", KEY="sb_publishable_2Yjb2V2cR9w446ST0hb5Sg_woSHD5Mm", CLIENT="cec75c2c-0d27-4da1-bb47-5b539bcbe943", CALLBACK="https://chatgpt.com/connector/oauth/iZ0Wr6UzJOJz";
const $=id=>document.getElementById(id), params=new URLSearchParams(location.search);
const values=params.getAll("authorization_id"), id=values.length===1?values[0]:"";
let token=null, details=null, busy=false, done=false, continuation=null;
function status(t){$("status").textContent=t}
function render(){ $("loginButton").disabled=busy||done||!!details||!!continuation||!validId; $("approve").disabled=busy||done||!details||!$("ack").checked; $("deny").disabled=busy||done||!details; $("continue").disabled=busy||done||!continuation; }
const validId=/^[A-Za-z0-9_-]{16,256}$/.test(id);
function callback(value){const u=new URL(value), expected=new URL(CALLBACK);if(u.origin!==expected.origin||u.pathname!==expected.pathname||u.username||u.password||u.hash||!u.searchParams.get("state")||(!u.searchParams.has("code")&&!u.searchParams.has("error")))throw Error("CALLBACK_HOLD");return u.href}
async function request(path,method="GET",body,auth=true){
 const headers={apikey:KEY,"Content-Type":"application/json"};if(auth){if(!token)throw Error("LOGIN_REQUIRED");headers.Authorization="Bearer "+token}
 const r=await fetch(ROOT+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error("HTTP_"+r.status);return r.json();
}
async function run(fn){if(busy||done)return;busy=true;render();try{await fn()}catch(e){token=null;details=null;continuation=null;$("consent").hidden=true;$("resume").hidden=true;$("login").hidden=false;status("요청을 완료하지 못했습니다. ("+(/^(HTTP_\d{3}|[A-Z_]{3,40})$/.test(e.message)?e.message:"NETWORK_HOLD")+") ChatGPT에서 새 연결을 시작하세요. 자동 재시도하지 않습니다.");done=true;}finally{busy=false;render()}}
$("login").addEventListener("submit",e=>{e.preventDefault();if(!validId||busy||done)return;const email=$("email").value.trim(),password=$("password").value;$("password").value="";void run(async()=>{
 status("관리자 확인 중...");
 const session=await request("/auth/v1/token?grant_type=password","POST",{email,password},false);
 if(typeof session.access_token!=="string")throw Error("LOGIN_REQUIRED");token=session.access_token;
 const account=await request("/functions/v1/sns-publisher-linkedin-text-v2","POST",{action:"account_status"});
 if(account.status!=="CONNECTED_RECORD")throw Error("OWNER_HOLD");
 const d=await request("/auth/v1/oauth/authorizations/"+encodeURIComponent(id));
 $("login").hidden=true;
 if(d.redirect_url&&!d.authorization_id){continuation=callback(d.redirect_url);$("resume").hidden=false;status("기존 동의가 확인되었습니다. ChatGPT로 돌아갈 수 있습니다.");return;}
 if(d.authorization_id!==id||d.client?.id!==CLIENT||d.client?.name!=="JOO SNS Publisher MCP"||d.redirect_uri!==CALLBACK)throw Error("CLIENT_HOLD");
 const scopes=String(d.scope||"").trim().split(/\s+/);
 if(!scopes.includes("openid")||scopes.some(s=>!["openid","email","profile","offline_access"].includes(s)))throw Error("SCOPE_HOLD");
 details=d;$("app").textContent=d.client.name;$("scope").textContent=scopes.join(", ");$("account").textContent=String(d.user?.email||email);$("redirect").textContent=CALLBACK;$("consent").hidden=false;status("앱과 권한을 확인하고 직접 승인 또는 거절하세요.");
})});
async function decide(action){if(!details||!token||busy||done||(action==="approve"&&!$("ack").checked))return;void run(async()=>{status("동의 처리 중...");const out=await request("/auth/v1/oauth/authorizations/"+encodeURIComponent(id)+"/consent","POST",{action});const dest=callback(out.redirect_url);done=true;token=null;details=null;location.replace(dest)})}
$("approve").addEventListener("click",()=>void decide("approve"));$("deny").addEventListener("click",()=>void decide("deny"));$("ack").addEventListener("change",render);$("continue").addEventListener("click",()=>{if(!continuation||busy||done)return;done=true;token=null;location.replace(continuation)});
if(!validId){$("login").hidden=true;status("ChatGPT의 플러그인 연결에서 시작하세요. 인증 요청이 없습니다.");}else{$("login").hidden=false;status("기존 AI Studio 관리자 계정으로 로그인하세요.");}render();
