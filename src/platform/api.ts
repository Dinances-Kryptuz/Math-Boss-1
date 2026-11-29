// Client-facing interface for the platform callables. Implemented by src/cloud/firebaseCloud.ts (the only SDK importer).
import type {
  AdminListReq, AdminSchoolAuthReq, AdminSetLimitsReq, AdminSetStatusReq, AdminSettingsReq, AdminTeacherRow, AuditEntry, PlatformSettings,
  RegisterTeacherReq, TeacherStatusReply,
} from './types';

export const PLATFORM_FUNCTIONS = {
  teacherStatus: 'mbTeacherStatus',
  registerTeacher: 'mbRegisterTeacher',
  adminListTeachers: 'mbAdminListTeachers',
  adminSetTeacherStatus: 'mbAdminSetTeacherStatus',
  adminSetSchoolAuth: 'mbAdminSetSchoolAuth',
  adminSetLimits: 'mbAdminSetLimits',
  adminGetSettings: 'mbAdminGetSettings',
  adminSetSettings: 'mbAdminSetSettings',
  adminAudit: 'mbAdminAudit',
} as const;

export interface PlatformApi {
  myTeacherStatus(): Promise<TeacherStatusReply>;
  registerTeacher(req: RegisterTeacherReq): Promise<TeacherStatusReply>;
  admin: {
    listTeachers(req?: AdminListReq): Promise<{ teachers: AdminTeacherRow[]; truncated: boolean }>;
    setTeacherStatus(req: AdminSetStatusReq): Promise<{ ok: true; status: string }>;
    setSchoolAuthorization(req: AdminSchoolAuthReq): Promise<{ ok: true; enrollmentAuthorized: boolean }>;
    setLimits(req: AdminSetLimitsReq): Promise<{ ok: true }>;
    getSettings(): Promise<PlatformSettings>;
    setSettings(req: AdminSettingsReq): Promise<PlatformSettings>;
    audit(): Promise<AuditEntry[]>;
  };
}
