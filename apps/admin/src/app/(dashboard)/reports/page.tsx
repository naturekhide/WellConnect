"use client";

import { useEffect, useState } from "react";

type Report = {
    id: string;
    reason: string;
    createdAt: string;
    reporter: { name: string; username: string };
    post: { id: string; content: string; imageUrls: string } | null;
    circle: { id: string; name: string } | null;
    message: { content: string } | null;
    directMessage: { id: string; content: string } | null; // 👈 NEW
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

    const handleAction = async (reportId: string, action: "dismiss" | "resolve", postId?: string) => {
        try {
            // If deleting the post
            if (action === "resolve" && postId) {
                await fetch(`/api/posts/${postId}`, { method: "DELETE" });
            }

            // Resolve the report
            await fetch("/api/reports", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ reportId, action })
            });

            // Remove from the UI
            setReports(reports.filter(r => r.id !== reportId));
        } catch (e) {
            alert("Failed to process report");
        }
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

                            {/* What is being reported? */}
                            <div className="bg-gray-50 p-4 rounded-lg mb-4 border border-gray-200">
                                <p className="text-xs text-gray-500 uppercase font-bold mb-2">Reported Content</p>

                                {report.post && (
                                    <div>
                                        <p className="text-slate-800">{report.post.content}</p>
                                        {report.post.imageUrls && report.post.imageUrls !== "[]" && (
                                            <p className="text-xs text-emerald-600 mt-1">📷 Contains Image</p>
                                        )}
                                    </div>
                                )}

                                {report.circle && (
                                    <p className="text-slate-800">Circle: {report.circle.name}</p>
                                )}

                                {report.message && (
                                    <p className="text-slate-800">Message: "{report.message.content}"</p>
                                )}

                                {/* 👇 NEW: DM message content */}
                                {report.directMessage && (
                                    <p className="text-slate-800">
                                        <span className="text-xs text-gray-500 mr-1">DM:</span>
                                        "{report.directMessage.content}"
                                    </p>
                                )}
                            </div>

                            {/* Actions */}
                            <div className="flex gap-3 justify-end">
                                <button
                                    onClick={() => handleAction(report.id, "dismiss")}
                                    className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200"
                                >
                                    Dismiss Report
                                </button>
                                <button
                                    onClick={() => handleAction(report.id, "resolve", report.post?.id)}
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