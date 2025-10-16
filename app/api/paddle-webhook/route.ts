import { NextRequest, NextResponse } from "next/server";

/**
 * Paddle Webhook Proxy
 *
 * This route proxies Paddle webhook requests to the backend API.
 * This is necessary when using a single ngrok tunnel for both frontend and backend.
 *
 * Paddle sends webhooks to: https://your-ngrok-url/api/paddle-webhook
 * This route forwards them to: http://localhost:1234/api/v1/paddle/webhook
 */
export async function POST(request: NextRequest) {
  try {
    // Get the raw body as text (required for signature verification)
    const body = await request.text();

    // Get the Paddle signature header
    const signature = request.headers.get("paddle-signature");

    if (!signature) {
      console.error("[Paddle Webhook Proxy] Missing Paddle-Signature header");
      return NextResponse.json({ error: "Missing signature" }, { status: 400 });
    }

    // Get backend URL from environment or use default
    const backendUrl =
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:1234";
    const webhookUrl = `${backendUrl}/api/v1/paddle/webhook`;

    console.log(
      "[Paddle Webhook Proxy] Forwarding webhook to backend:",
      webhookUrl
    );

    // Forward the request to the backend
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Paddle-Signature": signature,
      },
      body: body,
    });

    const responseData = await response.text();

    console.log(
      `[Paddle Webhook Proxy] Backend response: ${response.status}`,
      responseData
    );

    // Return the backend's response
    return new NextResponse(responseData, {
      status: response.status,
      headers: {
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("[Paddle Webhook Proxy] Error forwarding webhook:", error);
    return NextResponse.json(
      { error: "Failed to forward webhook" },
      { status: 500 }
    );
  }
}
