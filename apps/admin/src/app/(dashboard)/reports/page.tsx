"use client";

import { useEffect, useState } from "react";

type Report = {
    id: string;
    reason: string;
    createdAt: string;
    reporter: { name: string; username: string };
    post: {
        id: string;
        content: string;
        imageUrls: string;
        author: { name: string; username: string };
    } | null;
    circle: { id: string; name: string } | null;
    message: {
        id: string;
        content: string;
        circleId: string;
        user: { name: string; username: string };
    } | null;
    directMessage: {
        id: string;
        content: string;
        senderId: string;
        receiverId: string;
        sender: { name: string; username: string };
    } | null;
};

export default function ReportsPage() {
    const [reports, setReports] = useState<Report[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchReports = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/reports");
            const data = await res.json();
            if (res.ok) setReports(data.reports);
        } catch (e) { }
        setLoading(false);
    };

    useEffect(() => { fetchReports(); }, []);

    const handleAction = async (report: Report, action: "dismiss" | "resolve") => {
        try {
            // 👇 If resolving, delete the corresponding content first
            if (action === "resolve") {
                if (report.post) {
                    await fetch(`/api/posts/${report.post.id}`, { method: "DELETE" });
                } else if (report.directMessage) {
                    await fetch(`/api/dm/${report.directMessage.senderId}?messageId=${report.directMessage.id}`, { method: "DELETE" });
                } else if (report.message) {
                    await fetch(`/api/circles/${report.message.circleId}/messages/${report.message.id}`, { method: "DELETE" });
                } else if (report.circle) {
                    await fetch(`/api/circles/${report.circle.id}`, { method: "DELETE" });
                }
            }

            // Resolve or dismiss the report
            await fetch("/api/reports", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ reportId: report.id, action }),
            });

            setReports(reports.filter(r => r.id !== report.id));
        } catch (e) {
            alert("Failed to process report");
        }
    };

    // 👇 Helper to render message content (voice / image / text)
    const renderMessageContent = (
        content: string,
        senderName?: string
    ) => {
        if (content.startsWith("🎤 ")) {
            return (
                <div>
                    <p className="text-slate-800">
                        🎤 Voice note{senderName ? <> from <span className="font-semibold">{senderName}</span></> : null}
                    </p>
                    <audio
                        controls
                        src={content.replace("🎤 ", "").split("\n")[0]}
                        className="mt-2 w-full"
                    />
                </div>
            );
        }

        if (
            content.startsWith("🖼️ ") ||
            /https?:\/\/.*\.(jpeg|jpg|gif|png|webp)/i.test(content)
        ) {
            const url = content.replace("🖼️ ", "").split("\n")[0];
            return (
                <div>
                    <p className="text-slate-800">
                        📷 Image{senderName ? <> from <span className="font-semibold">{senderName}</span></> : null}
                    </p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={url}
                        alt="Reported"
                        className="mt-2 max-h-64 rounded-lg border border-gray-200"
                    />
                </div>
            );
        }

        if (content.startsWith("📎 ")) {
            const url = content.replace("📎 ", "").split("\n")[0];
            return (
                <div>
                    <p className="text-slate-800">
                        📄 Document{senderName ? <> from <span className="font-semibold">{senderName}</span></> : null}
                    </p>
                    <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-600 underline text-sm"
                    >
                        Open document
                    </a>
                </div>
            );
        }

        return (
            <p className="text-slate-800">
                {senderName ? (
                    <>
                        <span className="text-xs text-gray-500 mr-1">From</span>
                        <span className="font-semibold mr-1">{senderName}:</span>
                    </>
                ) : null}
                "{content}"
            </p>
        );
    };

    return (
        <div>
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-slate-800">Reported Content</h1>
                <p className="text-gray-500 mt-1">Review and act on reports from the community.</p>
            </div>

            {loading ? (
                <div className="text-center py-12 text-gray-500">Loading reports...</div>
            ) : reports.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-xl shadow-sm border border-gray-100 text-gray-500">
                    No pending reports. The community is happy! 🌿
                </div>
            ) : (
                <div className="space-y-4">
                    {reports.map((report) => (
                        <div key={report.id} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <span className="bg-red-100 text-red-700 text-xs font-bold px-2 py-1 rounded">
                                        {report.reason}
                                    </span>
                                    <p className="text-sm text-gray-500 mt-2">
                                        Reported by <span className="font-semibold">{report.reporter.name}</span> (@{report.reporter.username})
                                    </p>
                                </div>
                                <span className="text-xs text-gray-400">
                                    {new Date(report.createdAt).toLocaleString()}
                                </span>
                            </div>

                            <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
                                <p className="text-xs text-gray-500 uppercase font-bold mb-2">Reported Content</p>

                                {report.post && (
                                    <div>
                                        <p className="text-slate-800">
                                            <span className="text-xs text-gray-500 mr-1">By</span>
                                            <span className="font-semibold mr-1">{report.post.author?.name}:</span>
                                            {report.post.content}
                                        </p>
                                        {report.post.imageUrls && report.post.imageUrls !== "[]" && (
                                            <p className="text-xs text-emerald-600 mt-1">📷 Contains Image</p>
                                        )}
                                    </div>
                                )}

                                {report.circle && (
                                    <p className="text-slate-800">Circle: {report.circle.name}</p>
                                )}

                                {report.message && renderMessageContent(report.message.content, report.message.user?.name)}

                                {report.directMessage && renderMessageContent(report.directMessage.content, report.directMessage.sender?.name)}
                            </div>

                            <div className="flex gap-3 justify-end">
                                <button
                                    onClick={() => handleAction(report, "dismiss")}
                                    className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200"
                                >
                                    Dismiss Report
                                </button>
                                <button
                                    onClick={() => handleAction(report, "resolve")}
                                    className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
                                >
                                    Delete Content & Resolve
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}