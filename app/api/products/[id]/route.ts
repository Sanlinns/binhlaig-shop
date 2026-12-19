
import { NextResponse } from "next/server";

import {
  getPOSSession,
  springRequest,
  verifyPOSOrigin,
  POSApiError,
} from "@/lib/pos/server";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

const headers = {
  "Cache-Control": "no-store",
};

/* ========================================
   DELETE PRODUCT
======================================== */

export async function DELETE(
  request: Request,
  context: Context
) {
  let productId: number | null = null;

  let submitted = false;

  let stage = "NEXT_ROUTE";

  console.log("[Product Delete Route] Request received");

  try {
    /* ====================================
       VALIDATE PRODUCT ID
    ==================================== */

    const { id } = await context.params;

    productId = Number(id);

    console.log("[Product Delete Request]", {
      id,
      productId,
    });

    if (
      !/^[1-9]\d*$/.test(id) ||
      !Number.isSafeInteger(productId) ||
      productId <= 0
    ) {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_PRODUCT_ID",
          message: "Product ID မမှန်ပါ။",
        },
        {
          status: 400,
          headers,
        }
      );
    }

    /* ====================================
       VERIFY ORIGIN
    ==================================== */

    stage = "VERIFY_ORIGIN";

    verifyPOSOrigin(request);

    /* ====================================
       AUTHENTICATION
    ==================================== */

    stage = "AUTHENTICATION";

    const { token } =
      await getPOSSession();

    /* ====================================
       SPRING BOOT DELETE
    ==================================== */

    stage = "SPRING_DELETE";

    const endpoint =
      `/api/products/${productId}`;

    console.log("[Product Delete Spring Request]", {
      endpoint,
      method: "DELETE",
      productId,
    });

    submitted = true;

    const result = await springRequest(
      endpoint,
      token,
      {
        method: "DELETE",
      }
    );

    /*
      Existing Spring Boot ProductController
      returns void.

      Expected response:
      HTTP 200 with empty body
      or HTTP 204 No Content.

      springRequest parses empty body as null.
    */

    if (result !== null) {
      throw new POSApiError(
        "Product Delete Response ကို အတည်မပြုနိုင်ပါ။",
        502,
        "INVALID_PRODUCT_DELETE_RESPONSE"
      );
    }

    /* ====================================
       SUCCESS
    ==================================== */

    console.log("[Product Delete Success]", {
      productId,
    });

    return NextResponse.json(
      {
        ok: true,

        code: "PRODUCT_DELETED",

        productId,

        message:
          "ကုန်ပစ္စည်း ဖျက်သိမ်းပြီးပါပြီ။",
      },
      {
        status: 200,
        headers,
      }
    );

  } catch (error) {

    const status =
      error instanceof POSApiError
        ? error.status
        : 500;

    const code =
      error instanceof POSApiError
        ? error.code
        : "PRODUCT_DELETE_FAILED";

    const message =
      error instanceof Error
        ? error.message
        : "ကုန်ပစ္စည်း ဖျက်သိမ်း၍ မရပါ။";

    const uncertain =
      submitted && status >= 500;

    console.error("[Product Delete Error]", {
      productId,

      stage,

      status,

      code,

      message,

      uncertain,
    });

    return NextResponse.json(
      {
        ok: false,

        code,

        message,

        stage,

        productId,

        uncertain,
      },
      {
        status,
        headers,
      }
    );
  }
}


const editable = ["product_name","sku","barcode","category","product_price"] as const;
type EditKey = typeof editable[number];
type SpringRow = Partial<Record<EditKey, string | number | null>> & {
  id?: number; product_type?: string | null; product_discount?: number | null;
};
function editError(message:string, status:number) {
  return NextResponse.json({ok:false,message},{status,headers});
}
export async function PUT(request:Request, context:Context) {
  let sent=false;
  try {
    verifyPOSOrigin(request);
    const {id}=await context.params;
    if(!/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(Number(id)))
      return editError("Product ID မမှန်ပါ။",400);
    const {token}=await getPOSSession();
    if(!request.headers.get("content-type")?.startsWith("application/json"))
      return editError("Request ပုံစံ မှားနေပါသည်။",415);
    const raw=await request.text();
    if(raw.length>8192)return editError("အချက်အလက် ရှည်လွန်းပါသည်။",413);
    const input=JSON.parse(raw) as {original?:Record<string,unknown>;changes?:Record<string,unknown>};
    const changes=input?.changes;
    const original=input?.original;
    const keys=Object.keys(changes??{}) as EditKey[];
    if(!original||!changes||!keys.length||keys.some(k=>!editable.includes(k)))
      return editError("ပြင်ဆင်မည့် အချက်အလက် မမှန်ပါ။",400);
    const path="/api/products/"+id;
    const current=await springRequest(path,token) as SpringRow | null;
    if(!current||String(current.id)!==id) return editError("ပစ္စည်းကို ပြန်စစ်ပေးပါ။",502);
    const form=new FormData();
    for(const key of keys){
      const value=changes[key];
      if(typeof value!=="string")return editError("အချက်အလက် မမှန်ပါ။",400);
      const v=value.trim();
      const old=String(current[key]??(key==="product_price"?0:"")).trim();
      if(old!==original[key])return editError("အချက်အလက် ပြောင်းထားပါသည်။ စာမျက်နှာကို ပြန်ဖွင့်ပြီး စစ်ဆေးပါ။",409);
      if(v.length>(key==="product_name"?255:64)||(!v&&(key==="product_name"||key==="sku")))
        return editError("အမည်၊ SKU နှင့် စာလုံးအရေအတွက် ပြန်စစ်ပါ။",400);
      if(key==="product_price" && (!/^\d{1,10}(?:\.\d{1,2})?$/.test(v)||Number(v)<=0||Number(v)<Number(current.product_discount??0)))
        return editError("ရောင်းစျေးကို ပြန်စစ်ပါ။ ဒဿမနှစ်နေရာအထိသာ ထည့်ပါ။",400);
      form.set(key,v);
    }
    // Spring defaults omitted product_type to OTHER. Preserve the stored type.
    if(!current.product_type)return editError("Product Type မသိရသေး၍ သိမ်းမရပါ။",409);
    form.set("product_type",current.product_type);
    sent=true;
    const saved=await springRequest(path,token,{method:"PUT",body:form}) as SpringRow | null;
    if(!saved||String(saved.id)!==id || keys.some(k=>k==="product_price"
      ? Number(saved[k])!==Number(form.get(k))
      : String(saved[k]??"").trim()!==form.get(k)))
      return editError("သိမ်းပြီးကြောင်း အတည်မပြုနိုင်ပါ။ စာရင်းပြန်စစ်ပါ။",502);
    return NextResponse.json({ok:true},{headers});
  }catch(e){
    const status=e instanceof POSApiError?e.status:e instanceof SyntaxError&&!sent?400:500;
    return editError(sent&&status>=500?"သိမ်းပြီးမပြီး မသေချာပါ။ ထပ်မသိမ်းမီ စာရင်းပြန်စစ်ပါ။":
      status===401?"အကောင့် ပြန်ဝင်ပေးပါ။":status===403?"ပြင်ဆင်ခွင့် မရှိပါ။":
      status===404?"ပစ္စည်း မတွေ့ပါ။":status===409||status===400?"SKU၊ Barcode နှင့် ထည့်ထားသောအချက်အလက်များ ပြန်စစ်ပါ။":"ပစ္စည်း ပြင်ဆင်၍ မရပါ။",status);
  }
}
