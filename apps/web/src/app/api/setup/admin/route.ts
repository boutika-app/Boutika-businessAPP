import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { hashPassword, hashSessionToken } from "../../../../server/auth/password";

export const runtime = "nodejs";
const schema = z.object({organizationId:z.string().min(1),fullName:z.string().trim().min(2).max(120),username:z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/),password:z.string().min(10).max(200)}).strict();

export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 let input:z.infer<typeof schema>;try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Informations administrateur invalides."},{status:400})}
 const token=randomBytes(32).toString("base64url");
 try{
  const user=await prisma.$transaction(async tx=>{
   const org=await tx.organization.findUnique({where:{id:input.organizationId},include:{licenses:true,users:true}});
   if(!org||org.users.length>0||!org.licenses.some(l=>l.status==="ACTIVE"&&(!l.expiresAt||l.expiresAt>new Date())))throw new Error("SETUP_NOT_ALLOWED");
   const role=await tx.role.create({data:{organizationId:org.id,name:"Administrateur",description:"Accès complet à l’entreprise"}});
   const created=await tx.user.create({data:{organizationId:org.id,fullName:input.fullName,username:input.username,passwordHash:hashPassword(input.password),status:"ACTIVE",roles:{create:{roleId:role.id}}},include:{organization:true}});
   await tx.session.create({data:{userId:created.id,tokenHash:hashSessionToken(token),expiresAt:new Date(Date.now()+30*24*60*60*1000)}});
   await tx.auditLog.create({data:{organizationId:org.id,actorUserId:created.id,action:"ADMIN_CREATED",resource:"User",resourceId:created.id}});
   return created;
  });
  const response=NextResponse.json({authenticated:true,user:{id:user.id,fullName:user.fullName,username:user.username},company:{id:user.organization.id,name:user.organization.name,logoUrl:user.organization.logoUrl}});
  response.cookies.set("boutika_session",token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:30*24*60*60});
  return response;
 }catch(error){const message=error instanceof Error?error.message:"";if(message==="SETUP_NOT_ALLOWED")return NextResponse.json({error:"Configuration déjà terminée ou licence indisponible."},{status:409});if(message.includes("Unique constraint"))return NextResponse.json({error:"Ce nom d’utilisateur est déjà utilisé."},{status:409});return NextResponse.json({error:"Création du compte administrateur impossible."},{status:500})}
}
