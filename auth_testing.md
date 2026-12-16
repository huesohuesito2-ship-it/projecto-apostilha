# Auth testing (custom JWT + e-mail OTP codes)

Flow: POST /api/auth/register -> {verification_required:true} (NO token) -> POST /api/auth/verify-email {email, code} -> token+user.
Login of unverified user -> 403 detail "EMAIL_NAO_VERIFICADO" (frontend redirects to /verificar-email?email=).
Forgot: POST /api/auth/forgot-password {email} (always ok) -> POST /api/auth/reset-password {email, code, new_password(min 8)}.
POST /api/auth/resend-code {email}. Cooldown 60s per email+purpose (429), code TTL 10 min, max 5 wrong attempts then code is deleted.
Codes are stored hashed, so tests cannot read them. To set a KNOWN code for an email after requesting one:
  python3 /app/scripts/set_auth_code.py <email> <verify|reset> <6 digits>
(this also resets the cooldown). Real e-mail delivery: managed email (EMERGENT_EMAIL_KEY); if the key is missing in the backend env the e-mail is only logged (mock) in /var/log/supervisor/backend.err.log.
Use @example.com addresses for test users. Admin login: see /app/memory/test_credentials.md (username login, role admin, no email_verified field = treated as verified).
