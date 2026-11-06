import { NextResponse } from "next/server";
export const badRequest = (message: string, details?: unknown) => NextResponse.json({ error: message, details }, { status: 400 });
export const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });
export const forbidden = () => NextResponse.json({ error: "Forbidden" }, { status: 403 });
