import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    var userId = await getCurrentUserId(request);
    if (!userId) return new Response("Unauthorized", { status: 401 });

    var circleId = params.id;
    var myId = userId as string;

    var responseStream = new ReadableStream({
        start(controller) {
            var encoder = new TextEncoder();
            var lastChecked = new Date();

            var interval = setInterval(async function () {
                try {
                    var newMessages = await prisma.circleMessage.findMany({
                        where: {
                            circleId: circleId,
                            deletedAt: null,
                            createdAt: { gt: lastChecked },
                        },
                        include: {
                            user: { select: { id: true, name: true, username: true, image: true } },
                            replyTo: {
                                include: {
                                    user: { select: { name: true } },
                                },
                            },
                            reactions: true,
                        },
                        orderBy: { createdAt: "asc" },
                    });

                    if (newMessages.length > 0) {
                        lastChecked = new Date(newMessages[newMessages.length - 1].createdAt);

                        var formatted = newMessages.map(function (m: any) {
                            var reactionCounts: any = {};
                            var msgReactions = (m.reactions || []) as any[];

                            msgReactions.forEach((r: any) => {
                                reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1;
                            });

                            var groupedReactions = Object.keys(reactionCounts).map((emoji) => ({
                                emoji,
                                count: reactionCounts[emoji],
                            }));

                            return {
                                id: m.id,
                                content: m.content,
                                createdAt: m.createdAt,
                                isMine: m.userId === myId,
                                user: m.user,
                                replyTo: m.replyTo
                                    ? {
                                        id: m.replyTo.id,
                                        content: m.replyTo.content,
                                        senderName: m.replyTo.user?.name || "User",
                                    }
                                    : null,
                                reactions: groupedReactions,
                            };
                        });

                        var data = `data: ${JSON.stringify(formatted)}\n\n`;
                        controller.enqueue(encoder.encode(data));
                    }
                } catch (e) {
                    console.error("Circle SSE Error:", e);
                }
            }, 1000);

            request.signal.addEventListener("abort", function () {
                clearInterval(interval);
                try { controller.close(); } catch (e) { }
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