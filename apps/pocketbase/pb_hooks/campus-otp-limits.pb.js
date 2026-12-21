/// <reference path="../pb_data/types.d.ts" />

// Standard OTP requests (activation and lecturer recovery) share the same
// email budget as the existing student recovery endpoint below.
onRecordRequestOTPRequest((e) => {
  function reserveOTP(email) {
    const normalized = String(email || '').trim().toLowerCase();
    if (!normalized) return 0;
    const key = 'campus:otp-request:' + $security.sha256(normalized);
    const now = Date.now();
    let retrySeconds = 0;
    $app.store().setFunc(key, (value) => {
      const last = Number(value || 0);
      if (last > now - 60 * 1000) {
        retrySeconds = Math.max(1, Math.ceil((last + 60 * 1000 - now) / 1000));
        return last;
      }
      return now;
    });
    return retrySeconds;
  }

  const retrySeconds = reserveOTP(e.record ? e.record.getString('email') : e.requestInfo().body.email);
  if (retrySeconds) {
    e.response.header().set('Retry-After', String(retrySeconds));
    throw new TooManyRequestsError('Tunggu ' + retrySeconds + ' detik sebelum meminta kode OTP ulang untuk email ini.');
  }
  e.next();
}, 'users');

// Student recovery uses a server-side REST create on student_resets. Guard
// that request too, sharing the email key with standard PocketBase OTPs.
onRecordCreateRequest((e) => {
  function reserveOTP(email) {
    const normalized = String(email || '').trim().toLowerCase();
    if (!normalized) return 0;
    const key = 'campus:otp-request:' + $security.sha256(normalized);
    const now = Date.now();
    let retrySeconds = 0;
    $app.store().setFunc(key, (value) => {
      const last = Number(value || 0);
      if (last > now - 60 * 1000) {
        retrySeconds = Math.max(1, Math.ceil((last + 60 * 1000 - now) / 1000));
        return last;
      }
      return now;
    });
    return retrySeconds;
  }

  const email = e.record.getString('email');
  const retrySeconds = reserveOTP(email);
  if (retrySeconds) {
    e.response.header().set('Retry-After', String(retrySeconds));
    throw new TooManyRequestsError('Tunggu ' + retrySeconds + ' detik sebelum meminta kode OTP ulang untuk email ini.');
  }
  try {
    e.next();
  } catch (error) {
    if (e.record.getBool('otp_delivery_failed')) {
      const normalized = String(email || '').trim().toLowerCase();
      $app.store().remove('campus:otp-request:' + $security.sha256(normalized));
      // Do not include the mailer's error/cause: it may contain the OTP body.
      throw new ApiError(502, 'Email OTP gagal dikirim. Coba lagi.');
    }
    throw error;
  }
}, 'student_resets');
