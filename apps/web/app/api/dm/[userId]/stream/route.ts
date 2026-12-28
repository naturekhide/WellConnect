import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: { userId: string } }) {
    var userId = await getCurrentUserId(request);
    if (!userId) return new Response("Unauthorized", { status: 401 });

    var otherId = params.userId;
    var myId = userId as string;

    var responseStream = new ReadableStream({
        start(controller) {
            var encoder = new TextEncoder();
            var lastChecked = new Date();

            var interval = setInterval(async function () {
                try {
                    var newMessages = await prisma.directMessage.findMany({
                        where: {
                            OR: [
                                { senderId: myId, receiverId: otherId },
                                { senderId: otherId, receiverId: myId },
                            ],
                            deletedAt: null,
                            createdAt: { gt: lastChecked },
                        },
                        include: {
                            sender: { select: { id: true, name: true, username: true, image: true } },
                        },
                        orderBy: { createdAt: "asc" },
                    });

                    if (newMessages.length > 0) {
                        lastChecked = new Date(newMessages[newMessages.length - 1].createdAt);

                        var formatted = newMessages.map(function (m: any) {
                            return {
                                id: m.id,
                                content: m.content,
                                createdAt: m.createdAt,
                                readAt: m.readAt,
                                isMine: m.senderId === myId,
                                sender: m.sender,
                                senderId: m.senderId,
                                replyTo: null,
                                reactions: [],
                            };
                        });

                        var data = `data: ${JSON.stringify(formatted)}\n\n`;
                        controller.enqueue(encoder.encode(data));
                    }
                } catch (e) {
                    console.error("SSE Error:", e);
                }
            }, 1000);

            request.signal.addEventListener("abort", function () {
                clearInterval(interval);
                try {
                    controller.close();
                } catch (e) { }
            });
        },
    });

    return new Response(responseStream, {
        headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
        },
    });
}