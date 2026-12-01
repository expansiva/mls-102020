/// <mls fileReference="_102020_/l2/aura/services/newModuleCore.ts" enhancement="_blank"/>
export const modulePositionCount = (count: number, eligible: boolean): number => count + (eligible ? 1 : 0);

export const hasNs5ControlToken = (description: string): boolean => /\/(?:rebuild\s+all|module|fast)\b/i.test(description);

export const canSubmitNewModule = (description: string, creating: boolean, isNewModule: boolean): boolean =>
    !creating && isNewModule && !!description.trim() && !hasNs5ControlToken(description);

export const newModuleCommand = (description: string): string => `@@newSolution5 ${description.trim()} /fast`;

export const threadTaskId = (taskId: string): string => taskId.replace(/^task(?:\/#?|#)/u, '');

export const newModuleTaskFailure = (task: { status?: string; last_update_log?: string | null } | undefined): string | null => {
    if (task?.status === 'done') return null;
    return task?.last_update_log?.trim() || task?.status || 'failed';
};
