import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "../../../../../server/infrastructure/prisma";
import { verifyCreatorSessionToken } from "../../../../../server/auth/creator-session";
export const runtime="nodejs";
async function authorized(request:NextRequest){
 const email=process.env.DTECH_CREATOR_EMAIL?.trim().toLowerCase(),token=request.cookies.get("boutika_creator")?.value;
 if(!email||!token)return false;
 const account=await prisma.creatorAccount.findUnique({where:{id:"primary"}});
 return Boolean(account&&verifyCreatorSessionToken(token,email,account.passwordHash));
}
const schema=z.object({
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
  if(current.status==="REVOKED")return NextResponse.json({error:"Une licence révoquée ne peut pas être réactivée."},{status:409});
  if(input.status==="ACTIVE"&&current.status!=="SUSPENDED"&&current.status!=="ACTIVE")return NextResponse.json({error:"Seule une licence suspendue peut être réactivée."},{status:409});
  const data:Prisma.LicenseUpdateInput={};
  if(input.status)data.status=input.status;
  if(input.extendBy){const now=new Date();const base=current.expiresAt&&current.expiresAt>now?current.expiresAt:now;const days:Record<Exclude<typeof input.extendBy,"indefinite">,number>={"24h":1,"48h":2,"1w":7,"2m":60,"1y":365,"2y":730,"3y":1095,"5y":1825};data.expiresAt=input.extendBy==="indefinite"?null:new Date(base.getTime()+days[input.extendBy]*86400000);if(current.status==="EXPIRED")data.status="ACTIVE";}
  if(input.expiresAt!==undefined){data.expiresAt=input.expiresAt?new Date(input.expiresAt):null;if(current.status==="EXPIRED"&&(!input.expiresAt||new Date(input.expiresAt)>new Date()))data.status="ACTIVE";}
  for(const field of ["companyName","contactName","companyPhone","companyAddress"] as const)if(input[field]!==undefined)data[field]=input[field];
  if(input.companyEmail!==undefined)data.companyEmail=input.companyEmail||null;
  const updated=await prisma.$transaction(async tx=>{const saved=await tx.license.update({where:{id},data});if(saved.organizationId){const orgData:Prisma.OrganizationUpdateInput={};if(input.companyName!==undefined)orgData.name=input.companyName;if(input.companyPhone!==undefined)orgData.phone=input.companyPhone;if(input.companyAddress!==undefined)orgData.address=input.companyAddress;if(Object.keys(orgData).length)await tx.organization.update({where:{id:saved.organizationId},data:orgData});}return saved;});
  return NextResponse.json({updated:true,license:{id:updated.id,status:updated.status,expiresAt:updated.expiresAt?.toISOString()||null,companyName:updated.companyName}},{headers:{"Cache-Control":"no-store"}});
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
  await prisma.license.delete({where:{id}});
  return NextResponse.json({deleted:true});
 }catch{return NextResponse.json({error:"Suppression impossible."},{status:503})}
}
