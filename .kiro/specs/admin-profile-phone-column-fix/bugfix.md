# Bugfix Requirements Document

## Introduction

The `PATCH /api/admin-auth/profile` endpoint crashes with a 500 error when a user with the `STUDENT` role attempts to update their profile and the request body includes a `phone` field. The `updateProfile` method in `AdminAuthService` applies a shared whitelist of updatable fields — including `phone` — uniformly across all user tables. However, the `students` table does not have a `phone` column (it has `parentPhone` instead), causing a `QueryFailedError` at the database level.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a STUDENT user sends a PATCH /api/admin-auth/profile request with a `phone` field in the body THEN the system throws a 500 QueryFailedError: column "phone" of relation "students" does not exist

1.2 WHEN `updateProfile` builds the SET clause THEN the system includes `phone` in the SQL UPDATE against the `students` table regardless of whether that column exists

### Expected Behavior (Correct)

2.1 WHEN a STUDENT user sends a PATCH /api/admin-auth/profile request with a `phone` field THEN the system SHALL silently ignore the `phone` field for the `students` table and only update columns that actually exist on that table

2.2 WHEN `updateProfile` builds the SET clause for the `students` table THEN the system SHALL only include fields from the allowed list that are valid columns for that specific table, preventing any QueryFailedError

### Unchanged Behavior (Regression Prevention)

3.1 WHEN an ADMIN user sends a PATCH /api/admin-auth/profile request with a `phone` field THEN the system SHALL CONTINUE TO update the `phone` column on the `users` table successfully

3.2 WHEN a STAFF user sends a PATCH /api/admin-auth/profile request with a `phone` field THEN the system SHALL CONTINUE TO update the `phone` column on the `staffs` table successfully

3.3 WHEN a TEACHER user sends a PATCH /api/admin-auth/profile request with a `phone` field THEN the system SHALL CONTINUE TO update the `phone` column on the `teachers` table successfully

3.4 WHEN a PARENT user sends a PATCH /api/admin-auth/profile request with a `phone` field THEN the system SHALL CONTINUE TO update the `phone` column on the `parents` table successfully

3.5 WHEN any user sends a PATCH /api/admin-auth/profile request with fields that exist on their respective table (e.g., `name`, `address`, `avatarUrl`) THEN the system SHALL CONTINUE TO update those fields successfully
