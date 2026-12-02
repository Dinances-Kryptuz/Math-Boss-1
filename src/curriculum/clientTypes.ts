// Shapes exchanged with the question-bank callables (teacher authoring only). Shared with the editor UI; no logic.
import type { Diff, Outline, QuestionInput } from './custom';
export type { Diff, Outline, QuestionInput };
export interface BankQuestion extends QuestionInput {
  id: string;
  v: number;
  status: 'active' | 'archived';
  classrooms: string[];
  createdAt: number;
  updatedAt: number;
}
export interface Bank { outline: Outline; questions: BankQuestion[]; limit: number }
export type SaveQuestionReq =
  | { op: 'create'; question: QuestionInput }
  | { op: 'update'; id: string; baseVersion: number; question: QuestionInput }
  | { op: 'archive' | 'reactivate' | 'duplicate'; id: string }
  | { op: 'assign'; id: string; classrooms: string[] };
export interface PreviewSample {
  source: 'built-in' | 'teacher';
  skillId: string;
  skillName: string;
  unit?: string;
  standards: string | string[];
  difficulty: Diff;
  prompt: string;
  choices: string[] | null;
  answer: string;
  explanation: string;
}
