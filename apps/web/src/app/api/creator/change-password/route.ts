import {createHmac,timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {z} from "zod";
import {prisma} from "../../../../server/infrastructure/prisma";
import {hashPassword,verifyPassword} from "../../../../server/auth/password";
export const runtime="nodejs";
const schema=z.object({currentPassword:z.string().min(1).max(256),newPassword:z.string().min(10).max(256)}).strict();
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 const token=request.cookies.get("boutika_creator")?.value;if(!token)return NextResponse.json({error:"Session expirée."},{status:401});
 const p=token.split(".");if(p.length!==3)return NextResponse.json({error:"Session invalide."},{status:401});const[email,exp,sig]=p;
 if(email!==process.env.DTECH_CREATOR_EMAIL||!/^\\d+$/.test(exp)||Number(exp)<Date.now())return NextResponse.json({error:"Session expirée."},{status:401});
 let input:z.infer<typeof schema>;try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Le nouveau mot de passe doit contenir au moins 10 caractères."},{status:400})}
 const rows=await prisma.$queryRawUnsafe<Array<{passwordHash:string}>>("SELECT \"passwordHash\" FROM \"CreatorAccount\" WHERE \"id\"=$1 LIMIT 1","primary");if(!rows[0])return NextResponse.json({error:"Compte créateur introuvable."},{status:404});
 const expected=createHmac("sha256",rows[0].passwordHash).update(email+"."+exp).digest("hex"),a=Buffer.from(sig),b=Buffer.from(expected);if(a.length!==b.length||!timingSafeEqual(a,b)||!verifyPassword(input.currentPassword,rows[0].passwordHash))return NextResponse.json({error:"Mot de passe actuel incorrect."},{status:401});
 const next=hashPassword(input.newPassword);await prisma.$executeRawUnsafe("UPDATE \"CreatorAccount\" SET \"passwordHash\"=$1,\"updatedAt\"=now() WHERE \"id\"=$2",next,"primary");
 const response=NextResponse.json({updated:true});response.cookies.delete("boutika_creator");return response;
}