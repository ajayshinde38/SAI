const TASK_INTENT_RE = /\b(create|generate|write|build|make|export|download|analyze|analyse)\b.*\b(file|files|csv|json|code|script|html|presentation|slides|deck|markdown|report|data|python|javascript|typescript|sql)\b/i;

export function shouldUseTwinTaskMode(text: string, hasAttachment: boolean): 'task' | 'reflect' {
  return hasAttachment || TASK_INTENT_RE.test(text) ? 'task' : 'reflect';
}
