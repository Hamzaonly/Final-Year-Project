
# Security Specification for Interview Coach

## Data Invariants
1. A user document at `/users/{userId}` can only be created with an ID matching the authenticated `request.auth.uid`.
2. An interview document must contain a `userId` field that matches `request.auth.uid`.
3. Users can only read interview documents where `userId == request.auth.uid`.

## Dirty Dozen Payloads

### 1. Identity Spoofing (User Profile)
Attempt to create a profile for someone else.
- Path: `/users/other_user_id`
- Payload: `{ "fullName": "Attacker", "email": "attacker@example.com", "createdAt": "2026-05-08T17:00:00Z" }`
- Expected: PERMISSION_DENIED (uid mismatch)

### 2. Forbidden Field Injection (User Profile)
Attempt to inject a 'role' field (not in schema).
- Path: `/users/{my_id}`
- Payload: `{ "fullName": "Me", "email": "me@example.com", "createdAt": "...","role": "admin" }`
- Expected: PERMISSION_DENIED (strict key validation)

### 3. Identity Integrity Violation (Interview)
Attempt to create an interview for a different user.
- Path: `/interviews/new_id`
- Payload: `{ "userId": "victim_uid", "role": "Dev", ... }`
- Expected: PERMISSION_DENIED (userId must match request.auth.uid)

### 4. Shadow Field Injection (Interview)
Attempt to boost the score via a ghost field.
- Path: `/interviews/new_id`
- Payload: `{ ..., "score": 100, "ghost_verified": true }`
- Expected: PERMISSION_DENIED (strict keys)

### 5. PII Leak (User Profile)
Attempt to read another user's profile.
- Path: `/users/other_user_id`
- Expected: PERMISSION_DENIED (ownership check)

### 6. Relational Bypass (Interview)
Attempt to list all interviews.
- Path: `/interviews`
- Expected: PERMISSION_DENIED (secure list query requirement)

### 7. Resource Poisoning (Interview)
Attempt to inject 1MB string into 'role'.
- Path: `/interviews/new_id`
- Payload: `{ "role": "A".repeat(1000000), ... }`
- Expected: PERMISSION_DENIED (size check)

### 8. Timestamp Spoofing (Interview)
Attempt to set a backdated createdAt.
- Path: `/interviews/new_id`
- Payload: `{ "createdAt": "2000-01-01T00:00:00Z", ... }`
- Expected: PERMISSION_DENIED (must use request.time)

### 9. State Shortcut (User Profile update)
Attempt to change email (immutable).
- Path: `/users/{my_id}`
- Payload: `{ "email": "new@example.com" }`
- Expected: PERMISSION_DENIED (immutability check)

### 10. Orphaned Resource (Interview)
Attempt to create interview without valid user profile (optional exist check).
- Path: `/interviews/new_id`
- Expected: PERMISSION_DENIED (exists check)

### 11. Unauthorized Update (Interview)
Attempt to update a completed interview's score.
- Path: `/interviews/{comp_id}`
- Expected: PERMISSION_DENIED (terminal state or immutable fields)

### 12. List Query Scrape
Authenticated user attempts `where('userId', '!=', my_uid)`.
- Expected: PERMISSION_DENIED (rule forces `userId == request.auth.uid`)
