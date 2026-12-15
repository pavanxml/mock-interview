'use client';
import { useState } from 'react';
import { Download, KeyRound } from 'lucide-react';
import { request } from '@/lib/api';
import { Password } from './Fields';

export function RecoveryCode({ code }: { code: string }) {
  return (
    <div className="recovery" role="status">
      <strong>Save your recovery code</strong>
      <p>Keep this private. You’ll need it if you forget your password. It won’t be shown again.</p>
      <code>{code}</code>
      <a
        className="text-link"
        href={
          'data:text/plain;charset=utf-8,' +
          encodeURIComponent('Rock Interviews recovery code\n' + code + '\nKeep this code private.')
        }
        download="rock-interviews-recovery.txt"
      >
        <Download size={16} /> Save code
      </a>
    </div>
  );
}

export function RecoverySettings() {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <form
      className="panel stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const current = new FormData(form).get('recovery-current');
        if (busy || !confirm('Replace your recovery code? Your previous code will stop working.'))
          return;
        setBusy(true);
        setError('');
        try {
          const result = await request<{ recoveryCode: string }>('recovery-code', { current });
          setCode(result.recoveryCode);
          form.reset();
        } catch (ex) {
          setError((ex as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>
        <KeyRound size={18} />
        Account recovery
      </h2>
      {code ? (
        <>
          <RecoveryCode code={code} />
          <button type="button" className="secondary" onClick={() => setCode('')}>
            Hide code
          </button>
        </>
      ) : (
        <>
          <p>Create a replacement if you’ve lost your original recovery code.</p>
          <Password name="recovery-current" label="Confirm your password" />
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          <button disabled={busy} className="secondary">
            <KeyRound size={16} />
            Generate new code
          </button>
        </>
      )}
    </form>
  );
}
