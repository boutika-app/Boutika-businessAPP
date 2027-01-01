import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../../server/auth/session";
import { hashPassword, verifyPassword } from "../../../../server/auth/password";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  username: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/),
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(6).max(200).optional().or(z.literal("")),
  avatarDataUrl: z.string().max(2_800_000).optional().nullable(),
}).strict();
export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({error:"Authentification requise."},{status:401});
  const user = await prisma.user.findUnique({where:{id:session.user.id},select:{id:true,fullName:true,username:true,email:true,avatarUrl:true}});
  if (!user) return NextResponse.json({error:"Compte introuvable."},{status:404});
  return NextResponse.json({user},{headers:{"Cache-Control":"no-store"}});
}
export async function PATCH(request:NextRequest) {
  if(request.headers.get("origin")!==new URL(request.url).origin) return NextResponse.json({error:"Origine non autorisée."},{status:403});
  const session=await getAuthenticatedSession(); if(!session) return NextResponse.json({error:"Authentification requise."},{status:401});
  let input:z.infer<typeof schema>; try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Informations du compte invalides."},{status:400})}
  const current=await prisma.user.findFirst({where:{id:session.user.id,organizationId:session.company.id},select:{passwordHash:true,fullName:true,username:true,avatarUrl:true}});
  if(!current||!verifyPassword(input.currentPassword,current.passwordHash)) return NextResponse.json({error:"Mot de passe actuel incorrect."},{status:401});
  if(input.avatarDataUrl && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(input.avatarDataUrl)) return NextResponse.json({error:"Photo invalide. Formats acceptés : PNG, JPEG ou WebP."},{status:400});
  if(input.newPassword && input.newPassword.length<6) return NextResponse.json({error:"Le nouveau mot de passe doit contenir au moins 6 caractères."},{status:400});
  try{
    const changed: string[] = [];
    if(input.fullName!==current.fullName) changed.push("nom");
    if(input.username!==current.username) changed.push("identifiant");
    if(input.avatarDataUrl!==undefined && input.avatarDataUrl!==current.avatarUrl) changed.push("photo de profil");
    if(input.newPassword) changed.push("mot de passe");
    const updated=await prisma.$transaction(async tx=>{
      const user=await tx.user.update({where:{id:session.user.id},data:{fullName:input.fullName,username:input.username,...(input.newPassword?{passwordHash:hashPassword(input.newPassword)}:{}),...(input.avatarDataUrl!==undefined?{avatarUrl:input.avatarDataUrl}: {})},select:{id:true,fullName:true,username:true,avatarUrl:true}});
      if(input.newPassword) await tx.session.deleteMany({where:{userId:user.id}});
      if(changed.length){
        const admins=await tx.user.findMany({where:{organizationId:session.company.id,status:"ACTIVE",roles:{some:{role:{name:"Administrateur"}}},id:{not:user.id}},select:{id:true}});
        if(admins.length) await tx.notification.createMany({data:admins.map(admin=>({organizationId:session.company.id,recipientId:admin.id,actorId:user.id,type:"ACCOUNT_UPDATED",title:"Modification d’un compte utilisateur",message:user.fullName+" a modifié : "+changed.join(", ")+"."}))});
        await tx.auditLog.create({data:{organizationId:session.company.id,actorUserId:user.id,action:"ACCOUNT_SELF_UPDATED",resource:"User",resourceId:user.id,metadata:{fields:changed}}});
      }
      return user;
    });
    const response=NextResponse.json({updated:true,user:updated,reauthenticationRequired:Boolean(input.newPassword)});
    response.headers.set("Cache-Control","no-store");
    if(input.newPassword) response.cookies.set("boutika_session","",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",maxAge:0});
    return response;
  }catch(error){
    if(error instanceof Error&&error.message.includes("Unique constraint")) return NextResponse.json({error:"Cet identifiant est déjà utilisé."},{status:409});
    return NextResponse.json({error:"Mise à jour du compte impossible."},{status:503});
  }
}
