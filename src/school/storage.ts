// Local practice games (teacher page) keep their own save per user and class so they can never overwrite another save.
export const practiceStorageKey = (uid: string, classroomId: string): string => `math-boss-practice-v1:${uid}:${classroomId}`;
