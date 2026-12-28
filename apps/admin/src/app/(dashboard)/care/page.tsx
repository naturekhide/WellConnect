"use client";

import { useEffect, useState } from "react";

export default function AdminCarePage() {
    var [resources, setResources] = useState<any[]>([]);
    var [loading, setLoading] = useState(true);
    var [showAdd, setShowAdd] = useState(false);

    var [type, setType] = useState("professional");
    var [name, setName] = useState("");
    var [description, setDescription] = useState("");
    var [phone, setPhone] = useState("");
    var [email, setEmail] = useState("");
    var [url, setUrl] = useState("");
    var [location, setLocation] = useState("");
    var [isVerified, setIsVerified] = useState(true);
    var [saving, setSaving] = useState(false);

    useEffect(function () { load(); }, []);

    var load = async function () {
        try {
            var r = await fetch("/api/care");
            if (r.ok) {
                var data = await r.json();
                setResources(data.resources || []);
            }
        } catch (e) { }
        setLoading(false);
    };

    var handleAdd = async function () {
        if (!name.trim()) return;
        setSaving(true);
        try {
            var r = await fetch("/api/care", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    type,
                    name: name.trim(),
                    description: description.trim() || null,
                    phone: phone.trim() || null,
                    email: email.trim() || null,
                    url: url.trim() || null,
                    location: location.trim() || null,
                    isVerified,
                }),
            });
            if (r.ok) {
                await load();
                setName(""); setDescription(""); setPhone(""); setEmail(""); setUrl(""); setLocation("");
                setShowAdd(false);
            }
        } catch (e) { }
        setSaving(false);
    };

    var toggleVerified = async function (res: any) {
        try {
            var r = await fetch("/api/care", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: res.id, isVerified: !res.isVerified }),
            });
            if (r.ok) {
                setResources(resources.map((x) => x.id === res.id ? { ...x, isVerified: !x.isVerified } : x));
            }
        } catch (e) { }
    };

    var handleDelete = async function (id: string) {
        if (!confirm("Delete this resource?")) return;
        try {
            var r = await fetch("/api/care?id=" + id, { method: "DELETE" });
            if (r.ok) setResources(resources.filter((x) => x.id !== id));
        } catch (e) { }
    };

    var inputStyle: React.CSSProperties = {
        padding: 10,
        borderRadius: 8,
        border: "1px solid #1e293b",
        background: "#0f172a",
        color: "#fff",
        fontSize: 14,
        outline: "none",
    };

    return (
        <div style={{ padding: 24, color: "#fff", background: "#0a0f0d", minHeight: "100vh" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                <div>
                    <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Care Resources</h1>
                    <p style={{ fontSize: 13, color: "#94a3b8", margin: "4px 0 0 0" }}>
                        Manage verified professionals & emergency contacts for WellConnect Care
                    </p>
                </div>
                <button
                    onClick={function () { setShowAdd(!showAdd); }}
                    style={{ background: "#059669", color: "#fff", border: "none", borderRadius: 8, padding: "10px 16px", fontWeight: 600, cursor: "pointer" }}
                >
                    {showAdd ? "Cancel" : "＋ Add Resource"}
                </button>
            </div>

            {showAdd && (
                <div style={{ background: "#132a25", border: "1px solid #1e293b", borderRadius: 16, padding: 24, marginBottom: 24, display: "flex", flexDirection: "column", gap: 10 }}>
                    <select value={type} onChange={(e) => setType(e.target.value)} style={inputStyle}>
                        <option value="professional">Professional</option>
                        <option value="emergency">Emergency</option>
                        <option value="campus">Campus</option>
                    </select>
                    <input placeholder="Name *" value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} />
                    <input placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} style={inputStyle} />
                    <input placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} style={inputStyle} />
                    <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} />
                    <input placeholder="URL" value={url} onChange={(e) => setUrl(e.target.value)} style={inputStyle} />
                    <input placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} style={inputStyle} />
                    <label style={{ display: "flex", alignItems: "center", gap: 8, color: "#94a3b8", fontSize: 13 }}>
                        <input type="checkbox" checked={isVerified} onChange={(e) => setIsVerified(e.target.checked)} />
                        Mark as verified immediately
                    </label>
                    <button onClick={handleAdd} disabled={saving} style={{ background: "#059669", color: "#fff", border: "none", borderRadius: 8, padding: 12, fontWeight: 600, cursor: "pointer" }}>
                        {saving ? "Saving..." : "Save Resource"}
                    </button>
                </div>
            )}

            {loading ? (
                <p style={{ color: "#94a3b8" }}>Loading...</p>
            ) : resources.length === 0 ? (
                <p style={{ color: "#94a3b8" }}>No care resources yet.</p>
            ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {resources.map((res) => (
                        <div key={res.id} style={{ background: "#132a25", border: "1px solid #1e293b", borderRadius: 16, padding: 16, display: "flex", alignItems: "center", gap: 16 }}>
                            <div style={{ flex: 1 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                    <span style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", color: res.type === "emergency" ? "#ef4444" : "#34d399" }}>{res.type}</span>
                                    {res.isVerified && <span style={{ fontSize: 11, background: "#05966933", color: "#34d399", padding: "2px 6px", borderRadius: 4 }}>verified</span>}
                                </div>
                                <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2 }}>{res.name}</div>
                                <div style={{ fontSize: 12, color: "#94a3b8" }}>{res.phone || res.email || res.url || ""}</div>
                            </div>
                            <button onClick={() => toggleVerified(res)} style={{ background: "transparent", border: "1px solid #1e293b", color: "#fff", borderRadius: 8, padding: "6px 10px", fontSize: 12, cursor: "pointer" }}>
                                {res.isVerified ? "Unverify" : "Verify"}
                            </button>
                            <button onClick={() => handleDelete(res.id)} style={{ background: "transparent", border: "none", color: "#ef4444", fontSize: 16, cursor: "pointer" }}>✕</button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}