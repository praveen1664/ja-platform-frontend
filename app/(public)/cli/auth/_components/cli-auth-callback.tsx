"use client";

import { useEffect, useRef } from "react";

export function CliAuthCallback({
  accessToken,
  idToken,
  port,
}: {
  accessToken: string;
  idToken: string;
  port: number;
}) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formRef.current?.submit();
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <p>Authenticating CLI...</p>
      <form
        ref={formRef}
        action={`http://localhost:${port}/callback`}
        method="POST"
        className="hidden"
      >
        <input type="hidden" name="access_token" value={accessToken} />
        <input type="hidden" name="id_token" value={idToken} />
      </form>
    </div>
  );
}
