export enum Role {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  PRINCIPAL = 'ADMIN', // Alias for ADMIN
  TEACHER = 'TEACHER',
  STAFF = 'STAFF',
  STUDENT = 'STUDENT',
  PARENT = 'PARENT',
}

export enum Permission {
  // Student Management
  STUDENT_CREATE = 'student:create',
  STUDENT_READ = 'student:read',
  STUDENT_UPDATE = 'student:update',
  STUDENT_DELETE = 'student:delete',

  // Parent Management
  PARENT_CREATE = 'parent:create',
  PARENT_VIEW = 'parent:view',
  PARENT_UPDATE = 'parent:update',
  PARENT_DELETE = 'parent:delete',

  // Fee Management
  FEE_STRUCTURE_CREATE = 'fee_structure:create',
  FEE_STRUCTURE_READ = 'fee_structure:read',
  FEE_STRUCTURE_UPDATE = 'fee_structure:update',
  FEE_STRUCTURE_DELETE = 'fee_structure:delete',
  FEE_ASSIGN = 'fee:assign',
  PAYMENT_APPROVE = 'payment:approve',
  PAYMENT_REJECT = 'payment:reject',
  PAYMENT_VIEW = 'payment:view',

  // Library Management
  BOOK_CREATE = 'book:create',
  BOOK_READ = 'book:read',
  BOOK_UPDATE = 'book:update',
  BOOK_DELETE = 'book:delete',
  BOOK_ISSUE = 'book:issue',
  BOOK_RETURN = 'book:return',
  FINE_MANAGE = 'fine:manage',
  FINE_WAIVE = 'fine:waive',

  // Class Management
  CLASS_CREATE = 'class:create',
  CLASS_READ = 'class:read',
  CLASS_UPDATE = 'class:update',
  CLASS_DELETE = 'class:delete',

  // Teacher Management
  TEACHER_CREATE = 'teacher:create',
  TEACHER_READ = 'teacher:read',
  TEACHER_UPDATE = 'teacher:update',
  TEACHER_DELETE = 'teacher:delete',

  // Staff Management
  STAFF_CREATE = 'staff:create',
  STAFF_READ = 'staff:read',
  STAFF_UPDATE = 'staff:update',
  STAFF_DELETE = 'staff:delete',

  // Attendance Management
  ATTENDANCE_CREATE = 'attendance:create',
  ATTENDANCE_READ = 'attendance:read',
  ATTENDANCE_UPDATE = 'attendance:update',

  // Announcement Management
  ANNOUNCEMENT_CREATE = 'announcement:create',
  ANNOUNCEMENT_READ = 'announcement:read',
  ANNOUNCEMENT_UPDATE = 'announcement:update',
  ANNOUNCEMENT_DELETE = 'announcement:delete',

  // Schedule Management
  SCHEDULE_CREATE = 'schedule:create',
  SCHEDULE_READ = 'schedule:read',
  SCHEDULE_UPDATE = 'schedule:update',
  SCHEDULE_DELETE = 'schedule:delete',
}

// Permission matrix mapping roles to permissions (using string keys to match UserRole values)
export const RolePermissions: Record<string, Permission[]> = {
  SUPER_ADMIN: Object.values(Permission), // All permissions

  ADMIN: [
    Permission.STUDENT_CREATE,
    Permission.STUDENT_READ,
    Permission.STUDENT_UPDATE,
    Permission.STUDENT_DELETE,
    Permission.PARENT_CREATE,
    Permission.PARENT_VIEW,
    Permission.PARENT_UPDATE,
    Permission.PARENT_DELETE,
    Permission.FEE_STRUCTURE_CREATE,
    Permission.FEE_STRUCTURE_READ,
    Permission.FEE_STRUCTURE_UPDATE,
    Permission.FEE_STRUCTURE_DELETE,
    Permission.FEE_ASSIGN,
    Permission.PAYMENT_APPROVE,
    Permission.PAYMENT_REJECT,
    Permission.PAYMENT_VIEW,
    Permission.BOOK_CREATE,
    Permission.BOOK_READ,
    Permission.BOOK_UPDATE,
    Permission.BOOK_DELETE,
    Permission.BOOK_ISSUE,
    Permission.BOOK_RETURN,
    Permission.FINE_MANAGE,
    Permission.FINE_WAIVE,
    Permission.CLASS_CREATE,
    Permission.CLASS_READ,
    Permission.CLASS_UPDATE,
    Permission.CLASS_DELETE,
    Permission.TEACHER_CREATE,
    Permission.TEACHER_READ,
    Permission.TEACHER_UPDATE,
    Permission.TEACHER_DELETE,
    Permission.STAFF_CREATE,
    Permission.STAFF_READ,
    Permission.STAFF_UPDATE,
    Permission.STAFF_DELETE,
    Permission.ATTENDANCE_CREATE,
    Permission.ATTENDANCE_READ,
    Permission.ATTENDANCE_UPDATE,
    Permission.ANNOUNCEMENT_CREATE,
    Permission.ANNOUNCEMENT_READ,
    Permission.ANNOUNCEMENT_UPDATE,
    Permission.ANNOUNCEMENT_DELETE,
    Permission.SCHEDULE_CREATE,
    Permission.SCHEDULE_READ,
    Permission.SCHEDULE_UPDATE,
    Permission.SCHEDULE_DELETE,
  ],

  TEACHER: [
    Permission.STUDENT_READ,
    Permission.ATTENDANCE_CREATE,
    Permission.ATTENDANCE_READ,
    Permission.ATTENDANCE_UPDATE,
    Permission.ANNOUNCEMENT_READ,
    Permission.SCHEDULE_READ,
    Permission.CLASS_READ,
  ],

  STAFF: [
    Permission.STUDENT_READ,
    Permission.FEE_STRUCTURE_READ,
    Permission.PAYMENT_VIEW,
    Permission.BOOK_READ,
    Permission.BOOK_ISSUE,
    Permission.BOOK_RETURN,
    Permission.FINE_MANAGE,
    Permission.ANNOUNCEMENT_READ,
    Permission.SCHEDULE_READ,
  ],

  STUDENT: [
    Permission.ANNOUNCEMENT_READ,
    Permission.SCHEDULE_READ,
    Permission.ATTENDANCE_READ,
    Permission.PAYMENT_VIEW,
    Permission.BOOK_READ,
  ],

  PARENT: [
    Permission.ANNOUNCEMENT_READ,
    Permission.SCHEDULE_READ,
    Permission.ATTENDANCE_READ,
    Permission.PAYMENT_VIEW,
    Permission.BOOK_READ,
  ],
};
