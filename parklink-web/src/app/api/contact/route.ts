import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { qrId, alertType, method } = body;

    if (!qrId || !alertType || !method) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // SIMULATION: Simulate network delay (e.g. hitting Twilio or WhatsApp API)
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // In a real implementation:
    // If method === 'phone', trigger Twilio anonymous call proxy
    // If method === 'whatsapp', trigger WhatsApp Business API to send template message

    return NextResponse.json(
      { success: true, message: `Successfully processed ${method} contact for alert ${alertType}.` },
      { status: 200 }
    );
  } catch (error) {
    console.error('API Contact Error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
