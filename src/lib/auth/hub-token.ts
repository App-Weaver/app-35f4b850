import { createRemoteJWKSet, jwtVerify } from "jose";

const firebaseKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

export async function verifyHubToken(token: string) {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (!projectId) return null;

  try {
    const { payload } = await jwtVerify(token, firebaseKeys, {
      algorithms: ["RS256"],
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      requiredClaims: ["sub", "exp", "iat", "auth_time"],
      maxTokenAge: "1h",
    });
    if (
      !payload.sub || payload.sub.length > 128 ||
      payload.aud !== projectId ||
      typeof payload.auth_time !== "number" ||
      payload.auth_time > Date.now() / 1000
    ) return null;

    const email = typeof payload.email === "string" ? payload.email : "";
    return {
      user: {
        id: `firebase:${payload.sub}`,
        email,
        name: typeof payload.name === "string" ? payload.name : email.split("@")[0],
        image: typeof payload.picture === "string" ? payload.picture : null,
        emailVerified: payload.email_verified === true,
      },
      session: { id: `firebase:${payload.sub}`, expiresAt: new Date(payload.exp! * 1000).toISOString() },
    };
  } catch {
    return null;
  }
}
