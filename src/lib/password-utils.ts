export interface PasswordStrengthResult {
  valid: boolean;
  error?: string;
  checks: {
    minLen: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasDigit: boolean;
    hasSpecial: boolean;
  };
}

export function validateStrongPassword(
  password: string,
  forbiddenTokens: Array<string | undefined | null> = []
): PasswordStrengthResult {
  const pwd = (password || '').trim();
  const checks = {
    minLen: pwd.length >= 8,
    hasUpper: /[A-Z]/.test(pwd),
    hasLower: /[a-z]/.test(pwd),
    hasDigit: /\d/.test(pwd),
    hasSpecial: /[^A-Za-z0-9]/.test(pwd),
  };

  if (!checks.minLen) {
    return { valid: false, error: 'A senha deve ter no mínimo 8 caracteres.', checks };
  }
  if (!checks.hasUpper || !checks.hasLower) {
    return { valid: false, error: 'Inclua letras maiúsculas e minúsculas na senha.', checks };
  }
  if (!checks.hasDigit) {
    return { valid: false, error: 'Inclua pelo menos 1 número na senha.', checks };
  }
  if (!checks.hasSpecial) {
    return { valid: false, error: 'Inclua pelo menos 1 caractere especial (ex: @, #, !, $, %).', checks };
  }

  const pwdDigits = pwd.replace(/\D/g, '');
  for (const token of forbiddenTokens) {
    const clean = (token || '').replace(/\D/g, '');
    if (clean.length >= 6 && (pwdDigits === clean || pwd.toLowerCase().includes(clean))) {
      return {
        valid: false,
        error: 'A senha não pode ser igual ao seu CPF ou data de nascimento.',
        checks,
      };
    }
  }

  return { valid: true, checks };
}

export function generateStrongPassword(prefix = 'Lessa'): string {
  const specials = ['@', '#', '!', '$', '%'];
  const uppers = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lowers = 'abcdefghjkmnpqrstuvwxyz';
  const nums = Math.floor(1000 + Math.random() * 9000);
  const sp = specials[Math.floor(Math.random() * specials.length)];
  const up = uppers[Math.floor(Math.random() * uppers.length)];
  const lo = lowers[Math.floor(Math.random() * lowers.length)];
  return `${prefix}${sp}${nums}${up}${lo}`;
}
