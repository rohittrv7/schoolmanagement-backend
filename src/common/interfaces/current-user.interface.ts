import { UserRole } from '../enums/user-role.enum';

export class CurrentUserPayload {
  id: string;
  email: string;
  role: UserRole;
  schoolId: string;
  dbUrl: string;
  linkedStudentIds?: string[]; // For parent users
}
export class RequestUserPayload {
  id: string;
  email: string;
  role: string;
}
