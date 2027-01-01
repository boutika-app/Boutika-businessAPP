import {randomUUID} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {z} from "zod";
import {prisma} from "../../../server/infrastructure/prisma";
import {getAuthenticatedSession} from "../../../server/auth/session";
import {hasThreeDecimalPlaces,hasTwoDecimalPlaces} from "../../../server/domain/money";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const schema=z.object({customerName:z.string().trim().min(2).max(120),customerPhone:z.string().trim().max(40).optional().nullable(),notes:z.string().trim().max(1000).optional().nullable(),validUntil:z.string().datetime().optional().nullable(),items:z.array(z.object({description:z.string().trim().min(1).max(160),quantity:z.number().positive().max(1000000).refine(hasThreeDecimalPlaces),unitPrice:z.number().min(0).max(1e12).refine(hasTwoDecimalPlaces).refine(hasTwoDecimalPlaces)}).strict()).min(1).max(100)}).strict();
export async function GET(request:NextRequest){
 const session=await getAuthenticatedSession();if(!session)return NextResponse.json({error:"Authentification requise."},{status:401});
 if(!session.permissions.includes("sales.read"))return NextResponse.json({error:"Permission insuffisante."},{status:403});
 const q=new URL(request.url).searchParams.get("q")?.trim().slice(0,80)||"";
 const docs=await prisma.proForma.findMany({where:{organizationId:session.company.id,...(q?{OR:[{reference:{contains:q,mode:"insensitive"}},{customerName:{contains:q,mode:"insensitive"}}]}:{})},orderBy:{createdAt:"desc"},take:200,include:{items:true,createdBy:{select:{fullName:true}}}});
 return NextResponse.json({proformas:docs.map(d=>({...d,items:d.items.map(i=>({...i,quantity:Number(i.quantity),unitPrice:Number(i.unitPrice)})),total:d.items.reduce((n,i)=>n+Number(i.quantity)*Number(i.unitPrice),0),createdBy:d.createdBy.fullName}))},{headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 const session=await getAuthenticatedSession();if(!session)return NextResponse.json({error:"Authentification requise."},{status:401});
 if(!session.permissions.includes("sales.write"))return NextResponse.json({error:"Permission insuffisante."},{status:403});
 let input:z.infer<typeof schema>;try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Données du devis invalides."},{status:400})}
 const reference="PRO-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+randomUUID().slice(0,6).toUpperCase();
 try{
  const doc=await prisma.$transaction(async tx=>{
   const created=await tx.proForma.create({data:{organizationId:session.company.id,reference,customerName:input.customerName,customerPhone:input.customerPhone||null,notes:input.notes||null,validUntil:input.validUntil?new Date(input.validUntil):null,createdById:session.user.id,items:{create:input.items.map(i=>({description:i.description,quantity:i.quantity,unitPrice:i.unitPrice}))}},include:{items:true}});
   await tx.auditLog.create({data:{organizationId:session.company.id,actorUserId:session.user.id,action:"PROFORMA_CREATED",resource:"ProForma",resourceId:created.id,metadata:{reference}}});
   return created;
  });
  return NextResponse.json({created:true,proforma:doc},{status:201,headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"Création du devis impossible."},{status:503})}
}
