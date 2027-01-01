import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "../../../../../server/infrastructure/prisma";
import { verifyCreatorSessionToken } from "../../../../../server/auth/creator-session";
import { createCreatorAudit } from "../../../../../server/auth/creator-admin";
export const runtime="nodejs";
async function authorized(request:NextRequest){
 const email=process.env.DTECH_CREATOR_EMAIL?.trim().toLowerCase(),token=request.cookies.get("boutika_creator")?.value;
 if(!email||!token)return false;
 const account=await prisma.creatorAccount.findUnique({where:{id:"primary"}});
 return Boolean(account&&verifyCreatorSessionToken(token,email,account.passwordHash,Date.now(),account.sessionVersion));
}
const schema=z.object({
 maxDevices:z.coerce.number().int().min(1).max(100).optional(),
 status:z.enum(["ACTIVE","SUSPENDED","REVOKED"]).optional(),
 extendBy:z.enum(["24h","48h","1w","2m","1y","2y","3y","5y","indefinite"]).optional(),
 expiresAt:z.union([z.string().datetime(),z.null()]).optional(),
 companyName:z.string().trim().min(2).max(140).optional(),
 contactName:z.string().trim().min(2).max(120).optional(),
 companyPhone:z.string().trim().min(5).max(40).optional(),
 companyAddress:z.string().trim().min(2).max(220).optional(),
 companyEmail:z.union([z.string().trim().email().max(254),z.literal("")]).optional()
}).strict();
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 if(!(await authorized(request)))return NextResponse.json({error:"Session créateur expirée."},{status:401});
 try{
  const {id}=await params,input=schema.parse(await request.json());
  const current=await prisma.license.findUnique({where:{id}});
  if(!current)return NextResponse.json({error:"Licence introuvable."},{status:404});
  if(input.maxDevices!==undefined){const linkedDevices=await prisma.device.count({where:{licenseId:id,revokedAt:null}});if(input.maxDevices<linkedDevices)return NextResponse.json({error:"Cette licence possède déjà "+linkedDevices+" appareil(s) associé(s). Révoquez d’abord un appareil avant de réduire cette limite."},{status:409});}
  if(current.status==="REVOKED")return NextResponse.json({error:"Une licence révoquée ne peut pas être réactivée."},{status:409});
  if(input.status==="ACTIVE"&&current.status!=="SUSPENDED"&&current.status!=="ACTIVE")return NextResponse.json({error:"Seule une licence suspendue peut être réactivée."},{status:409});
  const data:Prisma.LicenseUpdateInput={};
  if(input.maxDevices!==undefined)data.maxDevices=input.maxDevices;
  if(input.status)data.status=input.status;
  if(input.extendBy){
   const now=new Date(),base=current.expiresAt&&current.expiresAt>now?current.expiresAt:now;
   if(input.extendBy==="indefinite")data.expiresAt=null;
   else if(input.extendBy==="24h"||input.extendBy==="48h"){const next=new Date(base);next.setHours(next.getHours()+(input.extendBy==="24h"?24:48));data.expiresAt=next;}
   else if(input.extendBy==="1w"){const next=new Date(base);next.setDate(next.getDate()+7);data.expiresAt=next;}
   else {const months:Record<"2m"|"1y"|"2y"|"3y"|"5y",number>={"2m":2,"1y":12,"2y":24,"3y":36,"5y":60};const next=new Date(base),day=next.getDate();next.setDate(1);next.setMonth(next.getMonth()+months[input.extendBy]);const last=new Date(next.getFullYear(),next.getMonth()+1,0).getDate();next.setDate(Math.min(day,last));data.expiresAt=next;}
   if(current.status==="EXPIRED")data.status="ACTIVE";
  }
  if(input.expiresAt!==undefined){data.expiresAt=input.expiresAt?new Date(input.expiresAt):null;if(current.status==="EXPIRED"&&(!input.expiresAt||new Date(input.expiresAt)>new Date()))data.status="ACTIVE";}
  for(const field of ["companyName","contactName","companyPhone","companyAddress"] as const)if(input[field]!==undefined)data[field]=input[field];
  if(input.companyEmail!==undefined)data.companyEmail=input.companyEmail||null;
  const updated=await prisma.$transaction(async tx=>{
   const saved=await tx.license.update({where:{id},data});
   if(saved.organizationId){
    const orgData:Prisma.OrganizationUpdateInput={};
    if(input.companyName!==undefined)orgData.name=input.companyName;
    if(input.companyPhone!==undefined)orgData.phone=input.companyPhone;
    if(input.companyAddress!==undefined)orgData.address=input.companyAddress;
    if(Object.keys(orgData).length){
     await tx.organization.update({where:{id:saved.organizationId},data:orgData});
     const licenseData:Prisma.LicenseUpdateManyMutationInput={};
     if(input.companyName!==undefined)licenseData.companyName=input.companyName;
     if(input.companyPhone!==undefined)licenseData.companyPhone=input.companyPhone;
     if(input.companyAddress!==undefined)licenseData.companyAddress=input.companyAddress;
     if(input.companyEmail!==undefined)licenseData.companyEmail=input.companyEmail||null;
     if(Object.keys(licenseData).length)await tx.license.updateMany({where:{organizationId:saved.organizationId},data:licenseData});
    }
   }
   await createCreatorAudit(tx, request, process.env.DTECH_CREATOR_EMAIL!.trim().toLowerCase(), "LICENSE_UPDATED", "License", saved.id, { status: saved.status, expiresAt: saved.expiresAt?.toISOString() || null, maxDevices: saved.maxDevices });
   return saved;
  });
  return NextResponse.json({updated:true,license:{id:updated.id,status:updated.status,expiresAt:updated.expiresAt?.toISOString()||null,companyName:updated.companyName,maxDevices:updated.maxDevices}},{headers:{"Cache-Control":"no-store"}});
 }catch(error){if(error instanceof z.ZodError)return NextResponse.json({error:"Informations de modification invalides."},{status:400});return NextResponse.json({error:"Modification impossible."},{status:503})}
}
export async function DELETE(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 if(!(await authorized(request)))return NextResponse.json({error:"Session créateur expirée."},{status:401});
 try{
  const {id}=await params;
  const license=await prisma.license.findUnique({where:{id}});
  if(!license)return NextResponse.json({error:"Licence introuvable."},{status:404});
  if(license.status!=="PENDING"||license.organizationId||license.activatedAt)return NextResponse.json({error:"Suppression refusée : une licence activée ou utilisée doit être révoquée pour conserver sa traçabilité."},{status:409});
  await prisma.$transaction(async tx=>{
   await tx.license.delete({where:{id}});
   await createCreatorAudit(tx, request, process.env.DTECH_CREATOR_EMAIL!.trim().toLowerCase(), "LICENSE_DELETED", "License", id, { companyName: license.companyName || "" });
  });
  return NextResponse.json({deleted:true});
 }catch{return NextResponse.json({error:"Suppression impossible."},{status:503})}
}
