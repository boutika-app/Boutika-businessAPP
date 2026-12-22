import {timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {z} from "zod";
export const runtime="nodejs";
const schema=z.object({secret:z.string().min(1).max(256)}).strict();
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 const configured=process.env.DTECH_CREATOR_SECRET;
 if(!configured)return NextResponse.json({error:"L’accès créateur n’est pas encore configuré côté serveur."},{status:503});
 let input:z.infer<typeof schema>;try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Secret invalide."},{status:400})}
 const a=Buffer.from(input.secret),b=Buffer.from(configured);
 if(a.length!==b.length||!timingSafeEqual(a,b))return NextResponse.json({error:"Secret créateur incorrect."},{status:401});
 const response=NextResponse.json({authenticated:true});
 response.cookies.set("boutika_creator",configured,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/api/creator",maxAge:60*60});
 return response;
}
