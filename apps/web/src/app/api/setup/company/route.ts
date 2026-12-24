import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
export const runtime="nodejs";
const schema=z.object({licenseKey:z.string().trim().min(8).max(128),deviceKey:z.string().uuid(),name:z.string().trim().min(2).max(120),sector:z.string().trim().min(2).max(100),phone:z.string().trim().min(5).max(40),address:z.string().trim().min(2).max(180),logo:z.string().max(2_800_000).optional().default("")}).strict();
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 let input:z.infer<typeof schema>;try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Informations d’entreprise invalides."},{status:400})}
 if(input.logo&&!/^data:image\/(png|jpeg|webp);base64,/.test(input.logo))return NextResponse.json({error:"Format du logo non accepté."},{status:400});
 try{
  const keyHash=createHash("sha256").update(input.licenseKey.toUpperCase()).digest("hex");
  const company=await prisma.$transaction(async tx=>{
   const license=await tx.license.findUnique({where:{keyHash}});
   if(!license||license.status!=="ACTIVE"||license.activationDeviceId!==input.deviceKey||(license.expiresAt&&license.expiresAt<=new Date()))throw new Error("LICENCE_INVALID");
   let organization;
   if(license.organizationId){
    organization=await tx.organization.findUnique({where:{id:license.organizationId},include:{users:{select:{id:true}}}});
    if(!organization||organization.users.length>0)throw new Error("LICENCE_BOUND");
    organization=await tx.organization.update({where:{id:organization.id},data:{name:input.name,sector:input.sector,phone:input.phone,address:input.address,logoUrl:input.logo||null}});
   }else{
    organization=await tx.organization.create({data:{name:input.name,sector:input.sector,phone:input.phone,address:input.address,logoUrl:input.logo||null}});
    const binding=await tx.license.updateMany({where:{id:license.id,status:"ACTIVE",activationDeviceId:input.deviceKey,organizationId:null,OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]},data:{organizationId:organization.id,companyName:input.name,companyPhone:input.phone,companyAddress:input.address}});
    if(binding.count!==1)throw new Error("LICENCE_BOUND");
   }
   await tx.category.upsert({where:{organizationId_name:{organizationId:organization.id,name:"Général"}},create:{organizationId:organization.id,name:"Général",description:"Catégorie par défaut",color:"#6B4A91"},update:{}});
   await tx.device.upsert({where:{deviceKey:input.deviceKey},create:{deviceKey:input.deviceKey,organizationId:organization.id,licenseId:license.id,label:"Appareil principal",lastSeenAt:new Date()},update:{organizationId:organization.id,licenseId:license.id,lastSeenAt:new Date(),revokedAt:null}});
   await tx.auditLog.create({data:{organizationId:organization.id,action:"COMPANY_PROFILE_COMPLETED",resource:"Organization",resourceId:organization.id,metadata:{licenseId:license.id}}});
   return {id:organization.id,name:organization.name,logoUrl:organization.logoUrl};
  },{isolationLevel:"Serializable"});
  return NextResponse.json({saved:true,company},{headers:{"Cache-Control":"no-store"}});
 }catch(error){const message=error instanceof Error?error.message:"";if(message==="LICENCE_INVALID")return NextResponse.json({error:"Licence non activée sur cet appareil ou expirée."},{status:403});if(message==="LICENCE_BOUND")return NextResponse.json({error:"Cette licence est déjà associée à une entreprise configurée."},{status:409});return NextResponse.json({error:"Impossible d’enregistrer l’entreprise. Réessayez."},{status:500})}
}
