import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isPushEndpoint, sendPushNotification, VAPID_PUBLIC_KEY } from "@/lib/pushServer";

async function getUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const user = session.user as typeof session.user & { id: string; role: "ADMIN" };
  return isAdmin(user.role) ? { ...user, id: await dataOwnerOf(user.id) } : null;
}

// GET /api/notifications/subscribe - Returns active subscriptions count & public VAPID key
export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const count = await prisma.pushSubscription.count({ where: { userId: user.id } });
  return NextResponse.json({ count, vapidPublicKey: VAPID_PUBLIC_KEY });
}

// POST /api/notifications/subscribe - Registers or updates a web push subscription
export async function POST(req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const sub = body.subscription;
    if (!isPushEndpoint(sub?.endpoint) || typeof sub?.keys?.p256dh !== "string" || typeof sub?.keys?.auth !== "string") {
      return NextResponse.json({ error: "Invalid subscription payload" }, { status: 400 });
    }

    const pushSub = await prisma.pushSubscription.upsert({
      where: { endpoint: sub.endpoint },
      update: {
        userId: user.id,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
      },
      create: {
        userId: user.id,
        endpoint: sub.endpoint,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
      },
    });

    let testResult = null;
    if (body.test) {
      testResult = await sendPushNotification(
        { endpoint: pushSub.endpoint, p256dh: pushSub.p256dh, auth: pushSub.auth },
        {
          title: "Sarvix Alert",
          body: "Web Push Notifications are active! You will receive recurring bill alerts.",
          tag: "maya-test-alert",
          data: { url: "/expenses" },
        }
      );
    }

    return NextResponse.json({ success: true, subscriptionId: pushSub.id, testResult });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to register subscription" },
      { status: 500 }
    );
  }
}

// DELETE /api/notifications/subscribe - Removes a push subscription
export async function DELETE(req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    if (!body?.endpoint) {
      return NextResponse.json({ error: "Endpoint required" }, { status: 400 });
    }

    await prisma.pushSubscription.deleteMany({
      where: { endpoint: body.endpoint, userId: user.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to remove subscription" },
      { status: 500 }
    );
  }
}
