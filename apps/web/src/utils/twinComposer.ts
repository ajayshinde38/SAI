const TASK_INTENT_RE = /\b(create|generate|write|build|make|export|download|downloadable|give|prepare|draft|produce|design|provide|send|convert|get|need|want|analyze|analyse)\b.*\b(file|files|csv|json|code|script|html|ppt|pptx|powerpoint|presentation|slides|deck|markdown|report|data|python|javascript|typescript|sql)\b/i;

export function shouldUseTwinTaskMode(text: string, hasAttachment: boolean): 'task' | 'reflect' {
  return hasAttachment || TASK_INTENT_RE.test(text) ? 'task' : 'reflect';
}
