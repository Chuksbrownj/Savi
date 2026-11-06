import { NextResponse } from "next/server";

export function authError(error: unknown) {
  const message = error instanceof Error ? error.message : "UNAUTHORIZED";
  if (message === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
