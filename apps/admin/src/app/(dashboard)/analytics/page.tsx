"use client";

import { useEffect, useState } from "react";

type Analytics = {
    dau: number;
    wau: number;
    mau: number;
    totalUsers: number;
    signupSeries: { date: string; count: number }[];
    postSeries: { date: string; count: number }[];
    topCirclesByMembers: {
        id: string;
        name: string;
        emoji: string | null;
        _count: { members: number; posts: number; messages: number };
    }[];
    postsPerUser: number;
    messagesPerUser: number;
    retentionProxy: number;
};

export default function AnalyticsPage() {
    const [data, setData] = useState<Analytics | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch("/api/analytics")
            .then(r => r.json())
            .then(d => { if (!d.error) setData(d); })
            .catch(() => { })
            .finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="text-gray-500 py-12 text-center">Loading analytics...</div>;
    if (!data) return <div className="text-red-500 py-12 text-center">Failed to load analytics.</div>;

    const maxSignup = Math.max(...data.signupSeries.map(d => d.count), 1);
    const maxPost = Math.max(...data.postSeries.map(d => d.count), 1);
    const maxCircleMembers = Math.max(...data.topCirclesByMembers.map(c => c._count.members), 1);

    return (
        <div>
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-slate-800">Platform Analytics</h1>
                <p className="text-gray-500 mt-1">Growth, engagement, and retention trends.</p>
            </div>

            {/* Top KPI cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
                <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
                    <p className="text-sm text-gray-500 font-medium">Daily Active</p>
                    <p className="text-3xl font-bold text-slate-800 mt-2">{data.dau}</p>
                    <p className="text-xs text-gray-400 mt-1">last 24h</p>
                </div>
                <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
                    <p className="text-sm text-gray-500 font-medium">Weekly Active</p>
                    <p className="text-3xl font-bold text-slate-800 mt-2">{data.wau}</p>
                    <p className="text-xs text-gray-400 mt-1">last 7 days</p>
                </div>
                <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
                    <p className="text-sm text-gray-500 font-medium">Monthly Active</p>
                    <p className="text-3xl font-bold text-slate-800 mt-2">{data.mau}</p>
                    <p className="text-xs text-gray-400 mt-1">last 30 days</p>
                </div>
                <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
                    <p className="text-sm text-gray-500 font-medium">Total Users</p>
                    <p className="text-3xl font-bold text-slate-800 mt-2">{data.totalUsers}</p>
                </div>
            </div>

            {/* Engagement row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
                    <p className="text-sm text-gray-500 font-medium">Posts per user</p>
                    <p className="text-2xl font-bold text-slate-800 mt-2">{data.postsPerUser}</p>
                </div>
                <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
                    <p className="text-sm text-gray-500 font-medium">Messages per user</p>
                    <p className="text-2xl font-bold text-slate-800 mt-2">{data.messagesPerUser}</p>
                </div>
                <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
                    <p className="text-sm text-gray-500 font-medium">7-day retention proxy</p>
                    <p className="text-2xl font-bold text-slate-800 mt-2">{data.retentionProxy}%</p>
                    <p className="text-xs text-gray-400 mt-1">users who posted this week</p>
                </div>
            </div>

            {/* Signup chart (30 days) */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-8">
                <h2 className="text-lg font-bold text-slate-800 mb-4">New Signups (Last 30 Days)</h2>
                <div className="flex items-end gap-1 h-32">
                    {data.signupSeries.map((d, i) => (
                        <div key={i} className="flex-1 relative group flex items-end h-full">
                            {d.count > 0 && (
                                <>
                                    <div className="absolute -top-8 bg-slate-800 text-white text-xs py-1 px-2 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap z-10">
                                        {d.count} on {d.date.slice(5)}
                                    </div>
                                    <div
                                        className="w-full bg-emerald-500 rounded-t hover:bg-emerald-400"
                                        style={{ height: `${(d.count / maxSignup) * 100}%` }}
                                    />
                                </>
                            )}
                        </div>
                    ))}
                </div>
                <div className="flex justify-between text-xs text-gray-400 mt-2">
                    <span>{data.signupSeries[0]?.date.slice(5)}</span>
                    <span>today</span>
                </div>
            </div>

            {/* Post volume chart (14 days) */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-8">
                <h2 className="text-lg font-bold text-slate-800 mb-4">Post Volume (Last 14 Days)</h2>
                <div className="flex items-end gap-2 h-32">
                    {data.postSeries.map((d, i) => (
                        <div key={i} className="flex-1 relative group flex items-end h-full">
                            {d.count > 0 && (
                                <>
                                    <div className="absolute -top-8 bg-slate-800 text-white text-xs py-1 px-2 rounded opacity-0 group-hover:opacity-100 z-10">
                                        {d.count}
                                    </div>
                                    <div
                                        className="w-full bg-purple-500 rounded-t hover:bg-purple-400"
                                        style={{ height: `${(d.count / maxPost) * 100}%` }}
                                    />
                                </>
                            )}
                        </div>
                    ))}
                </div>
                <div className="flex justify-between text-xs text-gray-400 mt-2">
                    <span>{data.postSeries[0]?.date.slice(5)}</span>
                    <span>today</span>
                </div>
            </div>

            {/* Top circles */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-lg font-bold text-slate-800 mb-4">Top Circles by Members</h2>
                {data.topCirclesByMembers.length === 0 ? (
                    <p className="text-gray-500 text-sm">No circles yet.</p>
                ) : (
                    <div className="space-y-4">
                        {data.topCirclesByMembers.map(c => (
                            <div key={c.id}>
                                <div className="flex justify-between text-sm mb-1">
                                    <span className="font-medium text-slate-800">
                                        {c.emoji || "🌿"} {c.name}
                                    </span>
                                    <span className="text-gray-500">
                                        {c._count.members} members · {c._count.posts} posts · {c._count.messages} msgs
                                    </span>
                                </div>
                                <div className="w-full bg-gray-100 rounded-full h-2">
                                    <div
                                        className="bg-emerald-500 h-2 rounded-full"
                                        style={{ width: `${(c._count.members / maxCircleMembers) * 100}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}