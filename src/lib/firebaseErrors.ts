/** Mensaje claro para fallos típicos de Firestore / Auth. */
export function firebaseErrorMessage(
  err: unknown,
  fallback = "Error de Firebase.",
): string {
  const code =
    err && typeof err === "object" && "code" in err
      ? String((err as { code?: string }).code)
      : "";
  const message =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : "";

  if (
    code === "permission-denied" ||
    /permission/i.test(message) ||
    /insufficient permissions/i.test(message)
  ) {
    return "Sin permiso en Firebase. Publica firestore.rules y asegúrate de que tu usuario tenga rol admin.";
  }

  if (code === "failed-precondition" || /index/i.test(message)) {
    return "Falta un índice en Firestore. Abre el enlace del error en la consola del navegador.";
  }

  if (code === "unavailable" || /offline/i.test(message)) {
    return "Firebase no responde. Revisa la conexión.";
  }

  if (code === "unauthenticated") {
    return "Sesión expirada. Vuelve a iniciar sesión.";
  }

  return message ? `${fallback} (${message})` : fallback;
}
