export function recordAudit(db, { actor, action, entityType, entityId, details = {} }) {
  db.prepare(`
    INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, entity_type, entity_id, details)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    actor?.id ?? null,
    actor?.full_name ?? 'System',
    actor?.role ?? 'system',
    action,
    entityType,
    String(entityId),
    JSON.stringify(details)
  );
}

export function createNotification(db, { userId, title, message, type = 'info' }) {
  db.prepare(`
    INSERT INTO notifications (user_id, title, message, type)
    VALUES (?, ?, ?, ?)
  `).run(userId, title, message, type);
}
