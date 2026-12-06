// Format error API seragam (desain bagian 4): { "error": { "code": "...", "message": "..." } }
export function apiError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status })
}
