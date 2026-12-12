import { authorized, sameOrigin } from "../lib/owner-auth.js";
import { notifyWhatsApp } from "../lib/whatsapp.js";
const OWNER=process.env.GITHUB_OWNER||"rumahdigital77-spec";
const REPO=process.env.GITHUB_REPO||"nusatek77-ai-network";
const PROJECT=process.env.VERCEL_PROJECT_ID||"prj_yqOIlKXhkdGW8azKTZoCVc43QDjd";
const TEAM=process.env.VERCEL_TEAM_ID||"team_CUpIKgs4OnUgSYsdKXEFfvOt";
const send=(res,status,data)=>res.status(status).json(data);
async function gh(path,options={}){const r=await fetch("https://api.github.com"+path,{...options,headers:{"Authorization":"Bearer "+process.env.GITHUB_TOKEN,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json",...(options.headers||{})}});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error("GitHub API "+r.status+": "+String(d.message||"request failed").slice(0,160));return d;}
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 if(!["GET","POST"].includes(req.method))return send(res,405,{error:"Method not allowed"});
 if(!authorized(req))return send(res,401,{error:"Owner authorization required"});
 if(req.method==="POST"&&!sameOrigin(req))return send(res,403,{error:"Permintaan harus berasal dari situs NUSATEK."});
 const configured={github:!!process.env.GITHUB_TOKEN,vercel:!!(process.env.VERCEL_TOKEN&&PROJECT&&TEAM),repository:OWNER+"/"+REPO,mode:"preview-only"};
 if(req.method==="GET")return send(res,200,{ok:true,connections:configured,capabilities:{createPullRequest:configured.github,previewDeployment:configured.vercel}});
 try{const b=typeof req.body==="string"?JSON.parse(req.body||"{}"):(req.body||{});
 if(b.action==="create-pr"){if(!configured.github)return send(res,503,{error:"GITHUB_TOKEN belum dikonfigurasi di Vercel."});
 const files=Array.isArray(b.files)?b.files:[];if(!files.length||files.length>15)return send(res,400,{error:"Kirim 1–15 file perubahan."});
 for(const x of files){if(!x||typeof x.path!=="string"||typeof x.content!=="string"||x.content.length>500000||x.path.startsWith("/")||x.path.includes("..")||x.path.startsWith(".github/workflows/")||/(^|\/)\.env($|\.)/.test(x.path)||x.path.includes("node_modules/"))return send(res,400,{error:"Path atau isi file tidak diizinkan."});}
 const base=await gh("/repos/"+OWNER+"/"+REPO+"/git/ref/heads/main");const branch="ai/"+String(b.branch||("apk-builder-"+Date.now())).toLowerCase().replace(/[^a-z0-9-]/g,"-").slice(0,55);
 await gh("/repos/"+OWNER+"/"+REPO+"/git/refs",{method:"POST",body:JSON.stringify({ref:"refs/heads/"+branch,sha:base.object.sha})});
 for(const x of files){let sha;try{sha=(await gh("/repos/"+OWNER+"/"+REPO+"/contents/"+x.path+"?ref="+encodeURIComponent(branch))).sha}catch(e){}await gh("/repos/"+OWNER+"/"+REPO+"/contents/"+x.path,{method:"PUT",body:JSON.stringify({message:String(b.message||"AI proposed code change").slice(0,120),content:Buffer.from(x.content,"utf8").toString("base64"),branch,...(sha?{sha}:{})})});}
 const pr=await gh("/repos/"+OWNER+"/"+REPO+"/pulls",{method:"POST",body:JSON.stringify({title:String(b.title||"AI proposed changes").slice(0,200),body:String(b.body||"Perubahan disiapkan AI NUSATEK 77. Periksa diff dan jalankan tes sebelum merge.").slice(0,4000),head:branch,base:"main",draft:true})});
 await notifyWhatsApp("NUSATEK 77 · GITHUB\nDraft Pull Request #"+pr.number+" dibuat: "+pr.html_url);return send(res,201,{ok:true,branch,pullRequest:{number:pr.number,url:pr.html_url,state:pr.state,draft:pr.draft},productionChanged:false});}
 if(b.action==="preview-deploy"){if(!configured.vercel)return send(res,503,{error:"VERCEL_TOKEN, VERCEL_PROJECT_ID, atau VERCEL_TEAM_ID belum dikonfigurasi."});const ref=String(b.branch||"");if(!/^ai\/[a-z0-9-]{1,60}$/.test(ref))return send(res,400,{error:"Hanya branch ai/* yang boleh dideploy ke Preview."});
 const r=await fetch("https://api.vercel.com/v13/deployments?teamId="+encodeURIComponent(TEAM),{method:"POST",headers:{"Authorization":"Bearer "+process.env.VERCEL_TOKEN,"Content-Type":"application/json"},body:JSON.stringify({name:"nusatek77-ai-network",project:PROJECT,target:"preview",gitSource:{type:"github",org:OWNER,repo:REPO,ref}})});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error("Vercel API "+r.status+": "+String(d.error?.message||"deployment failed").slice(0,160));await notifyWhatsApp("NUSATEK 77 · VERCEL PREVIEW\nDeployment Preview diminta untuk branch "+ref+". Status: "+(d.readyState||"BUILDING")+".");return send(res,202,{ok:true,deploymentId:d.id,url:d.url?"https://"+d.url:null,state:d.readyState||"BUILDING",target:"preview"});}
 return send(res,400,{error:"Action must be create-pr or preview-deploy"});
 }catch(e){console.error("workspace action failed",e?.message||"unknown");return send(res,500,{error:String(e?.message||"Workspace action failed").slice(0,250)});}
}