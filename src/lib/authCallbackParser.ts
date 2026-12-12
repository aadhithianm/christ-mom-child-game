export type ParsedCallbackParams =
  | {
      kind: 'error';
      errorCode: string;
      description: string;
      isExpired: boolean;
    }
  | {
      kind: 'pkce_code';
      code: string;
    }
  | {
      kind: 'otp_token_hash';
      tokenHash: string;
      otpType: 'magiclink' | 'email' | 'signup' | 'recovery';
    }
  | {
      kind: 'implicit_tokens';
      accessToken: string;
      refreshToken: string;
    }
  | {
      kind: 'email_change_token';
      token: string;
    }
  | {
      kind: 'none';
    };

function mergeQuerySegments(search: string, hash: string): URLSearchParams {
  const merged = new URLSearchParams();

  if (search) {
    const cleanSearch = search.startsWith('?') ? search.slice(1) : search;
    for (const [key, value] of new URLSearchParams(cleanSearch).entries()) {
      merged.set(key, value);
    }
  }

  if (hash) {
    // Support HashRouter URLs like "#/auth/callback?code=..." or "#/auth/callback#access_token=..."
    const withoutLeadingHash = hash.startsWith('#') ? hash.slice(1) : hash;
    const segments = withoutLeadingHash.split('#');

    for (const segment of segments) {
      const queryIndex = segment.indexOf('?');
      if (queryIndex >= 0) {
        const queryPart = segment.slice(queryIndex + 1);
        for (const [key, value] of new URLSearchParams(queryPart).entries()) {
          merged.set(key, value);
        }
      } else if (segment.includes('=')) {
        for (const [key, value] of new URLSearchParams(segment).entries()) {
          merged.set(key, value);
        }
      }
    }
  }

  return merged;
}

export function parseAuthCallbackParams(search: string, hash: string): ParsedCallbackParams {
  const params = mergeQuerySegments(search, hash);

  const errorCode = params.get('error_code') ?? params.get('error');
  if (errorCode) {
    const description =
      params.get('error_description') ?? 'The sign-in link could not be verified.';
    const lowerDesc = description.toLowerCase();
    const isExpired =
      errorCode === 'otp_expired' ||
      lowerDesc.includes('expired') ||
      lowerDesc.includes('invalid') ||
      lowerDesc.includes('already been used');

    return {
      kind: 'error',
      errorCode,
      description,
      isExpired,
    };
  }

  const emailChangeToken = params.get('email_change_token');
  if (emailChangeToken) {
    return { kind: 'email_change_token', token: emailChangeToken };
  }

  const code = params.get('code');
  if (code) {
    return { kind: 'pkce_code', code };
  }

  const tokenHash = params.get('token_hash');
  if (tokenHash) {
    const rawType = params.get('type');
    const otpType =
      rawType === 'email' || rawType === 'signup' || rawType === 'recovery' ? rawType : 'magiclink';
    return {
      kind: 'otp_token_hash',
      tokenHash,
      otpType,
    };
  }

  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (accessToken && refreshToken) {
    return {
      kind: 'implicit_tokens',
      accessToken,
      refreshToken,
    };
  }

  return { kind: 'none' };
}
