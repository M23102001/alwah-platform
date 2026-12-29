export async function logAudit(
  db: D1Database,
  user: { id?: number | null; name?: string | null; role?: string | null } | null | undefined,
  action: string,
  targetType: string,
  targetId: string | number | null = '',
  details = ''
): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_type, target_id, details)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        user?.id ?? null,
        (user?.name ?? '').slice(0, 120),
        (user?.role ?? 'guest').slice(0, 32),
        action.slice(0, 64),
        targetType.slice(0, 64),
        targetId === null ? '' : String(targetId).slice(0, 64),
        details.slice(0, 500)
      )
      .run();
  } catch {
    // Non-blocking audit logging
  }
}
