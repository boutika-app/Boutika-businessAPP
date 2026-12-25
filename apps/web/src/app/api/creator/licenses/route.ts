import { randomBytes, createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { verifyCreatorSessionToken } from "../../../../server/auth/creator-session";
import { encryptLicenseKey } from "../../../../server/licensing/license-key-crypto";
import { recordCreatorAudit } from "../../../../server/auth/creator-admin";

export const runtime = "nodejs";
const schema = z.object({
  duration: z.enum(["24h", "48h", "1w", "2m", "1y", "2y", "3y", "5y", "indefinite"]),
  organizationId: z.string().trim().min(1).optional(),
  companyName: z.string().trim().min(2).max(140),
  contactName: z.string().trim().min(2).max(120),
  companyPhone: z.string().trim().min(5).max(40),
  companyAddress: z.string().trim().min(2).max(220),
  companyEmail: z.union([z.string().trim().email().max(254), z.literal("")]).optional().default("")
}).strict();

async function authorized(request: NextRequest): Promise<boolean> {
  const email = process.env.DTECH_CREATOR_EMAIL?.trim().toLowerCase();
  const token = request.cookies.get("boutika_creator")?.value;
  if (!email || !token) return false;
  const account = await prisma.creatorAccount.findUnique({ where: { id: "primary" } });
  return Boolean(account && verifyCreatorSessionToken(token, email, account.passwordHash, Date.now(), account.sessionVersion));
}
function unauthorized(){return NextResponse.json({error:"Session créateur expirée. Reconnectez-vous."},{status:401,headers:{"Cache-Control":"no-store"}})}
function addDuration(base:Date,duration:z.infer<typeof schema>["duration"]){
 const date=new Date(base);
 if(duration==="indefinite")return null;
 if(duration==="24h"){date.setHours(date.getHours()+24);return date;}
 if(duration==="48h"){date.setHours(date.getHours()+48);return date;}
 if(duration==="1w"){date.setDate(date.getDate()+7);return date;}
 const months:Record<"2m"|"1y"|"2y"|"3y"|"5y",number>={"2m":2,"1y":12,"2y":24,"3y":36,"5y":60};
 const originalDay=date.getDate();
 date.setDate(1);
 date.setMonth(date.getMonth()+months[duration as keyof typeof months]);
 const lastDay=new Date(date.getFullYear(),date.getMonth()+1,0).getDate();
 date.setDate(Math.min(originalDay,lastDay));
 return date;
}
function expiry(duration:z.infer<typeof schema>["duration"]){return addDuration(new Date(),duration)}
export async function GET(request:NextRequest){
 try{
  if(!(await authorized(request)))return unauthorized();
  const licenses=await prisma.license.findMany({orderBy:{createdAt:"desc"},include:{organization:{select:{id:true,name:true,phone:true,address:true}}}});
  return NextResponse.json({licenses:licenses.map(l=>({id:l.id,status:l.status,companyName:l.companyName||l.organization?.name||"",contactName:l.contactName||"",companyPhone:l.companyPhone||l.organization?.phone||"",companyAddress:l.companyAddress||l.organization?.address||"",companyEmail:l.companyEmail||"",expiresAt:l.expiresAt?.toISOString()||null,createdAt:l.createdAt.toISOString(),activatedAt:l.activatedAt?.toISOString()||null,organizationId:l.organizationId,activationDeviceId:l.activationDeviceId}))},{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"Impossible de charger les licences."},{status:503})}
}
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 try{
  if(!(await authorized(request)))return unauthorized();
  const input=schema.parse(await request.json());
  const raw="BTA-"+randomBytes(16).toString("hex").toUpperCase().match(/.{1,4}/g)!.join("-");
  const expiresAt=expiry(input.duration);
  const encryptedKey=encryptLicenseKey(raw);
  const created=await prisma.$transaction(async tx=>{
   const existing=input.organizationId?await tx.organization.findUnique({where:{id:input.organizationId}}):null;
   if(input.organizationId&&!existing)throw new Error("CREATOR_COMPANY_NOT_FOUND");
   const organization=existing
    ?await tx.organization.update({where:{id:existing.id},data:{name:input.companyName,phone:input.companyPhone,address:input.companyAddress,email:input.companyEmail||null}})
    :await tx.organization.create({data:{name:input.companyName,phone:input.companyPhone,address:input.companyAddress,email:input.companyEmail||null}});
   if(existing)await tx.license.updateMany({where:{organizationId:organization.id},data:{companyName:input.companyName,companyPhone:input.companyPhone,companyAddress:input.companyAddress,companyEmail:input.companyEmail||null}});
   if(existing)await tx.license.updateMany({where:{organizationId:organization.id},data:{companyName:input.companyName,companyPhone:input.companyPhone,companyAddress:input.companyAddress,companyEmail:input.companyEmail||null}});
   const license=await tx.license.create({data:{keyHash:createHash("sha256").update(raw).digest("hex"),...encryptedKey,status:"PENDING",expiresAt,maxDevices:1,organizationId:organization.id,companyName:input.companyName,contactName:input.contactName,companyPhone:input.companyPhone,companyAddress:input.companyAddress,companyEmail:input.companyEmail||null}});
   return {license,organization,reused:Boolean(existing)};
  });
  await recordCreatorAudit(request, process.env.DTECH_CREATOR_EMAIL!.trim().toLowerCase(), "LICENSE_CREATED", "License", created.license.id, { companyName: input.companyName, duration: input.duration, organizationId: created.organization.id });
  if(created.reused)await recordCreatorAudit(request, process.env.DTECH_CREATOR_EMAIL!.trim().toLowerCase(), "COMPANY_UPDATED", "Organization", created.organization.id, { companyName: input.companyName });
  return NextResponse.json({created:true,id:created.license.id,organizationId:created.organization.id,licenseKey:raw,expiresAt:expiresAt?.toISOString()||null},{headers:{"Cache-Control":"no-store"}});
 }catch(error){if(error instanceof z.ZodError)return NextResponse.json({error:"Renseignez correctement les informations de l’entreprise et la durée."},{status:400});if(error instanceof Error&&error.message==="CREATOR_COMPANY_NOT_FOUND")return NextResponse.json({error:"Entreprise sélectionnée introuvable."},{status:404});return NextResponse.json({error:"Émission de licence indisponible. Vérifiez la base de données."},{status:503})}
}
