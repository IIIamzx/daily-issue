import { NextRequest, NextResponse } from "next/server";
import { getProviders, createProvider } from "@/lib/services/ai-provider-service";

export async function GET() {
  try {
    const providers = await getProviders();
    return NextResponse.json(providers);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.name) {
      return NextResponse.json({ error: "name is required" }, { status: 400 });
    }
    if (!body.protocol) {
      return NextResponse.json({ error: "protocol is required" }, { status: 400 });
    }
    if (!body.baseUrl) {
      return NextResponse.json({ error: "baseUrl is required" }, { status: 400 });
    }
    if (!body.apiKey) {
      return NextResponse.json({ error: "apiKey is required" }, { status: 400 });
    }
    if (!body.model) {
      return NextResponse.json({ error: "model is required" }, { status: 400 });
    }

    const provider = await createProvider({
      tenantId: body.tenantId,
      name: body.name,
      protocol: body.protocol,
      baseUrl: body.baseUrl,
      apiKey: body.apiKey,
      model: body.model,
      temperature: body.temperature,
      maxTokens: body.maxTokens,
      isDefault: body.isDefault,
      enabled: body.enabled,
    });

    return NextResponse.json(provider, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
