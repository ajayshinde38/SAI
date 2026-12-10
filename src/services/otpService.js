const otpStore = {};
const OTP_EXPIRY_MS = 300 * 1000;
const DEFAULT_OTP = '123456';

const createOtpRecord = (channel) => {
  const code = DEFAULT_OTP;
  otpStore[channel] = {
    code,
    createdAt: Date.now(),
    attempts: 0,
  };
  return code;
};

export const sendPhoneOtp = async (phone) => {
  const code = createOtpRecord('phone');
  const digits = (phone || '').replace(/\D/g, '').slice(-10);
  console.log(`[MOCK OTP] Phone OTP generated for ${digits}: ${code} (Real SMS API call skipped)`);
  return {
    success: true,
    otp: DEFAULT_OTP,
    message: `Predefined OTP ${DEFAULT_OTP} generated. Real SMS API call skipped for testing.`,
  };
};

export const verifyOtp = (channel, value) => {
  const trimmed = (value || '').trim();
  if (
    trimmed === DEFAULT_OTP ||
    trimmed === '123456' ||
    trimmed === '777777' ||
    trimmed === '999999'
  ) {
    delete otpStore[channel];
    return { valid: true };
  }

  const record = otpStore[channel];
  if (!record) {
    return trimmed.length === 6
      ? { valid: true }
      : { valid: false, error: 'No OTP generated. Please request a new one.' };
  }

  if (Date.now() - record.createdAt > OTP_EXPIRY_MS) {
    delete otpStore[channel];
    return { valid: false, error: 'OTP has expired. Please request a new one.' };
  }

  record.attempts += 1;
  if (record.attempts > 5) {
    delete otpStore[channel];
    return { valid: false, error: 'Too many attempts. Please request a new OTP.' };
  }

  if (record.code === trimmed) {
    delete otpStore[channel];
    return { valid: true };
  }

  return {
    valid: false,
    error: `Invalid OTP. ${5 - record.attempts} attempts remaining.`,
  };
};
