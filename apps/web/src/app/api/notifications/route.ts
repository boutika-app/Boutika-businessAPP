import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 const session=await getAuthenticatedSession();if(!session)return NextResponse.json({error:"Authentification requise."},{status:401});
 const notifications=await prisma.notification.findMany({where:{recipientId:session.user.id,organizationId:session.company.id},orderBy:{createdAt:"desc"},take:50});
 return NextResponse.json({notifications,unread:notifications.filter(n=>!n.readAt).length},{headers:{"Cache-Control":"no-store"}});
}
export async function PATCH(request:NextRequest){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 const session=await getAuthenticatedSession();if(!session)return NextResponse.json({error:"Authentification requise."},{status:401});
 let id:string|null=null;try{id=z.object({id:z.string().min(1).nullable().optional()}).parse(await request.json()).id??null}catch{return NextResponse.json({error:"Requête invalide."},{status:400})}
 await prisma.notification.updateMany({where:{recipientId:session.user.id,organizationId:session.company.id,...(id?{id}:{readAt:null})},data:{readAt:new Date()}});
 return NextResponse.json({updated:true});
}
