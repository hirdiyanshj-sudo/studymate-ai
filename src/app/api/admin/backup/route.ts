import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbRepo } from "@/lib/db";

export async function GET() {
  try {
    await requireAdmin();
    const backup = dbRepo.exportSqliteBackup();
    return NextResponse.json(backup, {
      headers: {
        "Content-Disposition": `attachment; filename="studymate-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin permissions required" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to export database backup" }, { status: 500 });
  }
}
