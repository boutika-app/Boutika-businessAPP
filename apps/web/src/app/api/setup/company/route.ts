import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
const demoCatalog = [
 {sku:"QNC-001",name:"Ciment gris 50 kg",category:"Matériaux de construction",unit:"sac",purchasePrice:"28000",sellingPrice:"32000",stockQuantity:"120",minimumStock:"20",imageUrl:"/assets/products/qnc-001.svg"},
 {sku:"QNC-002",name:"Fer à béton Ø 12 mm",category:"Ferraillage",unit:"barre",purchasePrice:"18500",sellingPrice:"22000",stockQuantity:"85",minimumStock:"15",imageUrl:"/assets/products/qnc-002.svg"},
 {sku:"QNC-003",name:"Tôle galvanisée 3 m",category:"Couverture",unit:"pièce",purchasePrice:"26000",sellingPrice:"31000",stockQuantity:"48",minimumStock:"10",imageUrl:"/assets/products/qnc-003.svg"},
 {sku:"QNC-004",name:"Clous de construction",category:"Quincaillerie",unit:"kg",purchasePrice:"4500",sellingPrice:"6000",stockQuantity:"32",minimumStock:"8",imageUrl:"/assets/products/qnc-004.svg"},
 {sku:"QNC-005",name:"Peinture blanche 20 L",category:"Peinture",unit:"seau",purchasePrice:"52000",sellingPrice:"65000",stockQuantity:"18",minimumStock:"4",imageUrl:"/assets/products/qnc-005.svg"},
 {sku:"QNC-006",name:"Tuyau PVC Ø 100 mm",category:"Plomberie",unit:"barre",purchasePrice:"12500",sellingPrice:"16000",stockQuantity:"40",minimumStock:"8",imageUrl:"/assets/products/qnc-006.svg"},
 {sku:"QNC-007",name:"Robinet chromé 1/2 pouce",category:"Plomberie",unit:"pièce",purchasePrice:"8500",sellingPrice:"11500",stockQuantity:"26",minimumStock:"5",imageUrl:"/assets/products/qnc-007.svg"},
 {sku:"QNC-008",name:"Câble électrique 2,5 mm²",category:"Électricité",unit:"rouleau",purchasePrice:"68000",sellingPrice:"82000",stockQuantity:"12",minimumStock:"3",imageUrl:"/assets/products/qnc-008.svg"},
 {sku:"QNC-009",name:"Disque à tronçonner 115 mm",category:"Outillage",unit:"pièce",purchasePrice:"1800",sellingPrice:"2500",stockQuantity:"75",minimumStock:"15",imageUrl:"/assets/products/qnc-009.svg"},
 {sku:"QNC-010",name:"Serrure à cylindre",category:"Serrurerie",unit:"pièce",purchasePrice:"14500",sellingPrice:"19000",stockQuantity:"20",minimumStock:"5",imageUrl:"/assets/products/qnc-010.svg"},
] as const;
const DEMO_BATCH = "BOUTIKA-QUINCAILLERIE-DEMO-V1";
export const runtime="nodejs";
export const maxDuration = 30;
const schema=z.object({licenseKey:z.string().trim().min(8).max(128),deviceKey:z.string().uuid(),name:z.string().trim().min(2).max(120),sector:z.string().trim().min(2).max(100),phone:z.string().trim().min(5).max(40),address:z.string().trim().min(2).max(180),rccm:z.string().trim().max(80).optional().default(""),nationalId:z.string().trim().max(80).optional().default(""),taxNumber:z.string().trim().max(80).optional().default(""),logo:z.string().max(2_800_000).optional().default("")}).strict();
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 let input:z.infer<typeof schema>;try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Informations d’entreprise invalides."},{status:400})}
 if(input.logo&&!/^data:image\/(png|jpeg|webp);base64,/.test(input.logo))return NextResponse.json({error:"Format du logo non accepté."},{status:400});
 try{
  const keyHash=createHash("sha256").update(input.licenseKey.toUpperCase()).digest("hex");
  const company=await prisma.$transaction(async tx=>{
   const license=await tx.license.findUnique({where:{keyHash}});
   if(!license||license.status!=="ACTIVE"||license.setupCompletedAt||license.activationDeviceId!==input.deviceKey||(license.expiresAt&&license.expiresAt<=new Date()))throw new Error("LICENCE_INVALID");
   let organization;
   if(license.organizationId){
    organization=await tx.organization.findUnique({where:{id:license.organizationId},include:{users:{select:{id:true}}}});
    if(!organization||organization.users.length>0)throw new Error("LICENCE_BOUND");
    organization=await tx.organization.update({where:{id:organization.id},data:{name:input.name,sector:input.sector,phone:input.phone,address:input.address,rccm:input.rccm||null,nationalId:input.nationalId||null,taxNumber:input.taxNumber||null,logoUrl:input.logo||null}});
   }else{
    organization=await tx.organization.create({data:{name:input.name,sector:input.sector,phone:input.phone,address:input.address,rccm:input.rccm||null,nationalId:input.nationalId||null,taxNumber:input.taxNumber||null,logoUrl:input.logo||null}});
    const binding=await tx.license.updateMany({where:{id:license.id,status:"ACTIVE",activationDeviceId:input.deviceKey,organizationId:null,OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]},data:{organizationId:organization.id,companyName:input.name,companyPhone:input.phone,companyAddress:input.address}});
    if(binding.count!==1)throw new Error("LICENCE_BOUND");
   }
   const categoryNames = [...new Set(["Général", ...demoCatalog.map((item) => item.category)])];
   await tx.category.createMany({
    data: categoryNames.map((categoryName) => ({
     organizationId: organization.id,
     name: categoryName,
     description: categoryName === "Général" ? "Catégorie par défaut" : null,
     color: "#05635F",
    })),
    skipDuplicates: true,
   });
   const categories = await tx.category.findMany({
    where: { organizationId: organization.id, name: { in: categoryNames } },
    select: { id: true, name: true },
   });
   const categoryIds = new Map(categories.map((category) => [category.name, category.id]));
   await tx.product.createMany({
    data: demoCatalog.map((item) => ({
     ...item,
     organizationId: organization.id,
     categoryId: categoryIds.get(item.category) ?? categoryIds.get("Général")!,
     isDemo: true,
     demoBatch: DEMO_BATCH,
    })),
    skipDuplicates: true,
   });
   const products = await tx.product.findMany({
    where: { organizationId: organization.id, sku: { in: demoCatalog.map((item) => item.sku) } },
    select: { id: true, sku: true },
   });
   const existingInitialMovements = await tx.stockMovement.findMany({
    where: { organizationId: organization.id, type: "INITIAL", isDemo: true, productId: { in: products.map((product) => product.id) } },
    select: { productId: true },
   });
   const initializedProductIds = new Set(existingInitialMovements.map((movement) => movement.productId));
   const productIdsBySku = new Map(products.map((product) => [product.sku, product.id]));
   const initialMovements = demoCatalog
    .filter((item) => {
     const productId = productIdsBySku.get(item.sku);
     return Boolean(productId && !initializedProductIds.has(productId));
    })
    .map((item) => ({
     organizationId: organization.id,
     productId: productIdsBySku.get(item.sku)!,
     type: "INITIAL" as const,
     quantity: item.stockQuantity,
     unitCost: item.purchasePrice,
     note: "Stock initial — démonstration quincaillerie BOUTIKä",
     isDemo: true,
    }));
   if (initialMovements.length) await tx.stockMovement.createMany({ data: initialMovements });

   await tx.device.upsert({where:{deviceKey:input.deviceKey},create:{deviceKey:input.deviceKey,organizationId:organization.id,licenseId:license.id,label:"Appareil principal",lastSeenAt:new Date()},update:{organizationId:organization.id,licenseId:license.id,lastSeenAt:new Date(),revokedAt:null}});
   const stageSaved=await tx.license.updateMany({
    where:{id:license.id,organizationId:organization.id,status:"ACTIVE",activationDeviceId:input.deviceKey,setupCompletedAt:null,OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]},
    data:{companySetupCompletedAt:new Date(),companyName:input.name,companyPhone:input.phone,companyAddress:input.address}
   });
   if(stageSaved.count!==1)throw new Error("LICENCE_SETUP_STAGE_CHANGED");
   await tx.auditLog.create({data:{organizationId:organization.id,action:"COMPANY_PROFILE_COMPLETED",resource:"Organization",resourceId:organization.id,metadata:{licenseId:license.id}}});
   return {id:organization.id,name:organization.name,logoUrl:organization.logoUrl};
  },{isolationLevel:"Serializable",maxWait:10_000,timeout:15_000});
  return NextResponse.json({saved:true,company},{headers:{"Cache-Control":"no-store"}});
 }catch(error){const message=error instanceof Error?error.message:"";console.error("[BOUTIKA_COMPANY_SETUP] Company registration transaction failed",{message,name:error instanceof Error?error.name:"UnknownError"});if(message==="LICENCE_INVALID")return NextResponse.json({error:"Licence non activée sur cet appareil ou expirée."},{status:403});if(message==="LICENCE_SETUP_STAGE_CHANGED")return NextResponse.json({error:"L’étape de configuration de cette licence a changé. Vérifiez la licence puis reprenez la procédure."},{status:409});if(message==="LICENCE_BOUND")return NextResponse.json({error:"Cette licence est déjà associée à une entreprise configurée."},{status:409});return NextResponse.json({error:"Impossible d’enregistrer l’entreprise. Réessayez."},{status:500})}
}
