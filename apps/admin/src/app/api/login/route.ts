import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

export async function POST(request: NextRequest) {
    try {
        console.log("DATABASE_URL starts with:", process.env.DATABASE_URL?.substring(0, 15));
        const { email, password } = await request.json();

        if (!email || !password) {
            return NextResponse.json({ error: "Missing fields" }, { status: 400 });
        }

        const user = await prisma.user.findUnique({
            where: { email },
        });

        if (!user) {
            return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
        }

        // 2. Check if they are Staff (SUPER_ADMIN, ADMIN, or MODERATOR)
        if (user.role !== "SUPER_ADMIN" && user.role !== "ADMIN" && user.role !== "MODERATOR") {
            return NextResponse.json({ error: "Access denied. Staff only." }, { status: 403 });
        }

        // Check password (Ensure bcryptjs is installed: pnpm add bcryptjs)
        const isValid = await bcrypt.compare(password, user.password);

        if (!isValid) {
            return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
        }

        const response = NextResponse.json({ success: true });

        // This cookie is what the middleware checks for!
        response.cookies.set("admin_session", user.id, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24, // 1 day
        });

        return response;

    } catch (error) {
        console.error("Login error:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}