import {randomBytes,createHash,timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {z} from "zod";
import {prisma} from "../../../../server/infrastructure/prisma";
export const runtime="nodejs";
const schema=z.object({duration:z.enum(["24h","48h","1y","5y","indefinite"])}).strict();
export async function POST(request:NextRequest){
 const configured=process.env.DTECH_CREATOR_SECRET,provided=request.cookies.get("boutika_creator")?.value;
 if(!configured||!provided)return NextResponse.json({error:"Authentification créateur requise."},{status:401});
 const a=Buffer.from(configured),b=Buffer.from(provided);if(a.length!==b.length||!timingSafeEqual(a,b))return NextResponse.json({error:"Session créateur invalide."},{status:401});
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 let input:z.infer<typeof schema>;try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Durée de licence invalide."},{status:400})}
 const raw="BTA-"+randomBytes(3).toString("hex").toUpperCase()+"-"+randomBytes(3).toString("hex").toUpperCase()+"-"+randomBytes(3).toString("hex").toUpperCase();
 const expiresAt=input.duration==="indefinite"?null:new Date(Date.now()+({"24h":86400000,"48h":172800000,"1y":365*86400000,"5y":5*365*86400000}[input.duration]));
 await prisma.license.create({data:{keyHash:createHash("sha256").update(raw).digest("hex"),status:"PENDING",expiresAt}});
 return NextResponse.json({created:true,licenseKey:raw,duration:input.duration,expiresAt:expiresAt?.toISOString()??null});
}
